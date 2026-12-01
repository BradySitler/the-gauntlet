import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type {
  Account,
  Game,
  GlindaEvent,
  HideRequest,
  Membership,
  NewEvent,
  NewRequest,
  NewRound,
  Player,
  RequestStatus,
  Role,
  Round,
} from "@/games/finding-glinda/types";

/** Everything inside one game. */
export interface GameStore {
  listPlayers(): Promise<Player[]>;
  addPlayer(name: string): Promise<void>;
  setPlayerActive(id: string, active: boolean): Promise<void>;

  listEvents(): Promise<GlindaEvent[]>;
  addEvent(e: NewEvent): Promise<GlindaEvent>;
  updateEvent(id: string, patch: Partial<NewEvent>): Promise<void>;
  deleteEvent(id: string): Promise<void>;

  listRounds(): Promise<Round[]>;
  addRound(r: NewRound): Promise<Round>;
  updateRound(id: string, patch: Partial<NewRound>): Promise<void>;
  deleteRound(id: string): Promise<void>;

  listRequests(): Promise<HideRequest[]>;
  addRequest(r: NewRequest): Promise<HideRequest>;
  decideRequest(id: string, status: RequestStatus, gmNote: string | null, eventId: string | null): Promise<void>;

  listMembers(): Promise<Membership[]>;
}

/** The data from before games were separate (single shared game). */
export type LegacyData = { code: string | null; players: Player[]; events: GlindaEvent[]; rounds: Round[]; requests: HideRequest[] };

export interface Store {
  getAccountByEmail(email: string): Promise<(Account & { passwordHash: string | null }) | null>;
  getAccount(id: string): Promise<Account | null>;
  createAccount(email: string, passwordHash: string): Promise<Account>;

  getGame(id: string): Promise<Game | null>;
  getGameByCode(code: string): Promise<Game | null>;
  createGame(name: string, code: string): Promise<Game>;
  updateGame(id: string, patch: { name?: string; code?: string }): Promise<void>;

  getMembership(accountId: string): Promise<Membership | null>;
  addMember(m: Membership): Promise<void>;
  removeMember(accountId: string): Promise<void>;

  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string | null): Promise<void>;
  /** Sets the key if it isn't set yet. True only for the one caller that set it. */
  claimSetting(key: string, value?: string): Promise<boolean>;

  legacy(): Promise<LegacyData>;
  game(id: string): GameStore;
}

/* ---------- Postgres (Neon) store, used when DATABASE_URL is set ---------- */

type Row = Record<string, unknown>;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function rowToEvent(r: Row): GlindaEvent {
  return {
    id: String(r.id),
    type: r.type as GlindaEvent["type"],
    holders: (r.holders as string[]) ?? [],
    actor: (r.actor as string) ?? null,
    location: (r.location as string) ?? null,
    photoUrl: (r.photo_url as string) ?? null,
    note: (r.note as string) ?? null,
    occurredAt: iso(r.occurred_at)!,
    createdAt: iso(r.created_at)!,
  };
}
const rowToAccount = (r: Row): Account => ({ id: String(r.id), email: String(r.email), createdAt: iso(r.created_at)! });
const rowToGame = (r: Row): Game => ({ id: String(r.id), name: String(r.name), code: String(r.code), createdAt: iso(r.created_at)! });
const rowToMember = (r: Row): Membership => ({
  accountId: String(r.account_id),
  gameId: String(r.game_id),
  role: r.role as Role,
  playerName: (r.player_name as string) ?? null,
  ...(r.email ? { email: String(r.email) } : {}),
});
const rowToPlayer = (r: Row): Player => ({ id: String(r.id), name: String(r.name), active: Boolean(r.active), sort: Number(r.sort), email: (r.email as string) ?? null });
function rowToRound(r: Row): Round {
  return {
    id: String(r.id),
    name: String(r.name),
    startsAt: iso(r.starts_at)!,
    overtimeAt: iso(r.overtime_at)!,
    endsAt: iso(r.ends_at)!,
    graceEndsAt: iso(r.grace_ends_at)!,
    stored: true,
  };
}
function rowToRequest(r: Row): HideRequest {
  return {
    id: String(r.id),
    submitter: String(r.submitter),
    holders: (r.holders as string[]) ?? [],
    hiddenAt: iso(r.hidden_at)!,
    location: (r.location as string) ?? null,
    note: (r.note as string) ?? null,
    photoUrl: String(r.photo_url),
    status: r.status as RequestStatus,
    gmNote: (r.gm_note as string) ?? null,
    eventId: (r.event_id as string) ?? null,
    createdAt: iso(r.created_at)!,
    decidedAt: iso(r.decided_at),
  };
}

type Sql = NeonQueryFunction<false, false>;

class PgStore implements Store {
  private sql: Sql;
  private ready: Promise<void> | null = null;
  constructor(url: string) {
    this.sql = neon(url);
  }
  init() {
    if (!this.ready) {
      const sql = this.sql;
      this.ready = (async () => {
        // Accounts are shared with the old single-game version; the fg_* tables are per game.
        await sql`CREATE TABLE IF NOT EXISTS glinda_accounts (
          id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT, player_name TEXT UNIQUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await sql`CREATE TABLE IF NOT EXISTS glinda_settings (key TEXT PRIMARY KEY, value TEXT)`;
        await sql`CREATE TABLE IF NOT EXISTS fg_games (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await sql`CREATE UNIQUE INDEX IF NOT EXISTS fg_games_code ON fg_games (lower(code))`;
        await sql`CREATE TABLE IF NOT EXISTS fg_members (
          account_id TEXT PRIMARY KEY, game_id TEXT NOT NULL, role TEXT NOT NULL, player_name TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await sql`CREATE TABLE IF NOT EXISTS fg_players (
          id TEXT PRIMARY KEY, game_id TEXT NOT NULL, name TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, sort INT NOT NULL DEFAULT 0,
          UNIQUE (game_id, name))`;
        await sql`CREATE TABLE IF NOT EXISTS fg_events (
          id TEXT PRIMARY KEY, game_id TEXT NOT NULL, type TEXT NOT NULL, holders JSONB NOT NULL DEFAULT '[]',
          actor TEXT, location TEXT, photo_url TEXT, note TEXT,
          occurred_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await sql`CREATE TABLE IF NOT EXISTS fg_rounds (
          id TEXT PRIMARY KEY, game_id TEXT NOT NULL, name TEXT NOT NULL, starts_at TIMESTAMPTZ NOT NULL, overtime_at TIMESTAMPTZ NOT NULL,
          ends_at TIMESTAMPTZ NOT NULL, grace_ends_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await sql`CREATE TABLE IF NOT EXISTS fg_requests (
          id TEXT PRIMARY KEY, game_id TEXT NOT NULL, submitter TEXT NOT NULL, holders JSONB NOT NULL DEFAULT '[]', hidden_at TIMESTAMPTZ NOT NULL,
          location TEXT, note TEXT, photo_url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', gm_note TEXT,
          event_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), decided_at TIMESTAMPTZ)`;
      })().catch((e) => {
        this.ready = null;
        throw e;
      });
    }
    return this.ready;
  }

  async getAccountByEmail(email: string) {
    await this.init();
    const r = (await this.sql`SELECT * FROM glinda_accounts WHERE email = ${email}`)[0];
    return r ? { ...rowToAccount(r), passwordHash: (r.password_hash as string) ?? null } : null;
  }
  async getAccount(id: string) {
    await this.init();
    const r = (await this.sql`SELECT * FROM glinda_accounts WHERE id = ${id}`)[0];
    return r ? rowToAccount(r) : null;
  }
  async createAccount(email: string, passwordHash: string) {
    await this.init();
    return rowToAccount((await this.sql`INSERT INTO glinda_accounts (id, email, password_hash) VALUES (${randomUUID()}, ${email}, ${passwordHash}) RETURNING *`)[0]);
  }

  async getGame(id: string) {
    await this.init();
    const r = (await this.sql`SELECT * FROM fg_games WHERE id = ${id}`)[0];
    return r ? rowToGame(r) : null;
  }
  async getGameByCode(code: string) {
    await this.init();
    const r = (await this.sql`SELECT * FROM fg_games WHERE lower(code) = lower(${code})`)[0];
    return r ? rowToGame(r) : null;
  }
  async createGame(name: string, code: string) {
    await this.init();
    return rowToGame((await this.sql`INSERT INTO fg_games (id, name, code) VALUES (${randomUUID()}, ${name}, ${code}) RETURNING *`)[0]);
  }
  async updateGame(id: string, patch: { name?: string; code?: string }) {
    await this.init();
    if (patch.name !== undefined) await this.sql`UPDATE fg_games SET name = ${patch.name} WHERE id = ${id}`;
    if (patch.code !== undefined) await this.sql`UPDATE fg_games SET code = ${patch.code} WHERE id = ${id}`;
  }

  async getMembership(accountId: string) {
    await this.init();
    const r = (await this.sql`SELECT * FROM fg_members WHERE account_id = ${accountId}`)[0];
    return r ? rowToMember(r) : null;
  }
  async addMember(m: Membership) {
    await this.init();
    await this.sql`INSERT INTO fg_members (account_id, game_id, role, player_name) VALUES (${m.accountId}, ${m.gameId}, ${m.role}, ${m.playerName})`;
  }
  async removeMember(accountId: string) {
    await this.init();
    await this.sql`DELETE FROM fg_members WHERE account_id = ${accountId}`;
  }

  async getSetting(key: string) {
    await this.init();
    const r = (await this.sql`SELECT value FROM glinda_settings WHERE key = ${key}`)[0];
    return r ? ((r.value as string) ?? null) : null;
  }
  async setSetting(key: string, value: string | null) {
    await this.init();
    await this.sql`INSERT INTO glinda_settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO UPDATE SET value = ${value}`;
  }
  async claimSetting(key: string, value = new Date().toISOString()) {
    await this.init();
    return (await this.sql`INSERT INTO glinda_settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO NOTHING RETURNING key`).length > 0;
  }

  async legacy(): Promise<LegacyData> {
    await this.init();
    const exists = async (t: string) => Boolean((await this.sql`SELECT to_regclass(${t}) AS t`)[0].t);
    const all = async (t: string) => ((await exists(t)) ? await this.sql.query(`SELECT * FROM ${t}`) : []);
    return {
      code: await this.getSetting("game_code"),
      players: (await all("glinda_players")).map(rowToPlayer),
      events: (await all("glinda_events")).map(rowToEvent),
      rounds: (await all("glinda_rounds")).map(rowToRound),
      requests: (await all("glinda_requests")).map(rowToRequest),
    };
  }

  game(gameId: string): GameStore {
    const sql = this.sql;
    const init = () => this.init();
    return {
      async listPlayers() {
        await init();
        const rows = await sql`SELECT p.*, a.email FROM fg_players p
          LEFT JOIN fg_members m ON m.game_id = p.game_id AND m.player_name = p.name
          LEFT JOIN glinda_accounts a ON a.id = m.account_id
          WHERE p.game_id = ${gameId} ORDER BY p.sort, p.name`;
        return rows.map(rowToPlayer);
      },
      async addPlayer(name) {
        await init();
        await sql`INSERT INTO fg_players (id, game_id, name, sort)
          VALUES (${randomUUID()}, ${gameId}, ${name}, (SELECT coalesce(max(sort), 0) + 1 FROM fg_players WHERE game_id = ${gameId}))
          ON CONFLICT (game_id, name) DO UPDATE SET active = TRUE`;
      },
      async setPlayerActive(id, active) {
        await init();
        await sql`UPDATE fg_players SET active = ${active} WHERE id = ${id} AND game_id = ${gameId}`;
      },

      async listEvents() {
        await init();
        return (await sql`SELECT * FROM fg_events WHERE game_id = ${gameId} ORDER BY occurred_at, created_at`).map(rowToEvent);
      },
      async addEvent(e) {
        await init();
        const rows = await sql`INSERT INTO fg_events (id, game_id, type, holders, actor, location, photo_url, note, occurred_at)
          VALUES (${randomUUID()}, ${gameId}, ${e.type}, ${JSON.stringify(e.holders)}::jsonb, ${e.actor}, ${e.location}, ${e.photoUrl}, ${e.note}, ${e.occurredAt})
          RETURNING *`;
        return rowToEvent(rows[0]);
      },
      async updateEvent(id, patch) {
        await init();
        const cur = (await sql`SELECT * FROM fg_events WHERE id = ${id} AND game_id = ${gameId}`)[0];
        if (!cur) return;
        const e = { ...rowToEvent(cur), ...patch };
        await sql`UPDATE fg_events SET type = ${e.type}, holders = ${JSON.stringify(e.holders)}::jsonb,
          actor = ${e.actor}, location = ${e.location}, photo_url = ${e.photoUrl}, note = ${e.note}, occurred_at = ${e.occurredAt}
          WHERE id = ${id} AND game_id = ${gameId}`;
      },
      async deleteEvent(id) {
        await init();
        await sql`DELETE FROM fg_events WHERE id = ${id} AND game_id = ${gameId}`;
      },

      async listRounds() {
        await init();
        return (await sql`SELECT * FROM fg_rounds WHERE game_id = ${gameId} ORDER BY starts_at`).map(rowToRound);
      },
      async addRound(r) {
        await init();
        const rows = await sql`INSERT INTO fg_rounds (id, game_id, name, starts_at, overtime_at, ends_at, grace_ends_at)
          VALUES (${randomUUID()}, ${gameId}, ${r.name}, ${r.startsAt}, ${r.overtimeAt}, ${r.endsAt}, ${r.graceEndsAt}) RETURNING *`;
        return rowToRound(rows[0]);
      },
      async updateRound(id, patch) {
        await init();
        const cur = (await sql`SELECT * FROM fg_rounds WHERE id = ${id} AND game_id = ${gameId}`)[0];
        if (!cur) return;
        const r = { ...rowToRound(cur), ...patch };
        await sql`UPDATE fg_rounds SET name = ${r.name}, starts_at = ${r.startsAt}, overtime_at = ${r.overtimeAt},
          ends_at = ${r.endsAt}, grace_ends_at = ${r.graceEndsAt} WHERE id = ${id} AND game_id = ${gameId}`;
      },
      async deleteRound(id) {
        await init();
        await sql`DELETE FROM fg_rounds WHERE id = ${id} AND game_id = ${gameId}`;
      },

      async listRequests() {
        await init();
        return (await sql`SELECT * FROM fg_requests WHERE game_id = ${gameId} ORDER BY created_at DESC`).map(rowToRequest);
      },
      async addRequest(r) {
        await init();
        const rows = await sql`INSERT INTO fg_requests (id, game_id, submitter, holders, hidden_at, location, note, photo_url)
          VALUES (${randomUUID()}, ${gameId}, ${r.submitter}, ${JSON.stringify(r.holders)}::jsonb, ${r.hiddenAt}, ${r.location}, ${r.note}, ${r.photoUrl})
          RETURNING *`;
        return rowToRequest(rows[0]);
      },
      async decideRequest(id, status, gmNote, eventId) {
        await init();
        await sql`UPDATE fg_requests SET status = ${status}, gm_note = ${gmNote}, event_id = ${eventId}, decided_at = now()
          WHERE id = ${id} AND game_id = ${gameId}`;
      },

      async listMembers() {
        await init();
        const rows = await sql`SELECT m.*, a.email FROM fg_members m JOIN glinda_accounts a ON a.id = m.account_id
          WHERE m.game_id = ${gameId} ORDER BY m.created_at`;
        return rows.map(rowToMember);
      },
    };
  }
}

/* ---------- JSON file store, for local development without a database ---------- */

type Scoped<T> = T & { gameId: string };
type FileAccount = Account & { passwordHash: string | null };
type FileData = {
  accounts: FileAccount[];
  games: Game[];
  members: (Membership & { createdAt: string })[];
  players: Scoped<Player>[];
  events: Scoped<GlindaEvent>[];
  rounds: Scoped<Round>[];
  requests: Scoped<HideRequest>[];
  settings: Record<string, string | null>;
};

function strip<T extends { gameId: string }>(x: T): Omit<T, "gameId"> {
  const { gameId: _g, ...rest } = x;
  void _g;
  return rest;
}

class FileStore implements Store {
  private file = path.join(process.cwd(), ".data", "games.json");
  private legacyFile = path.join(process.cwd(), ".data", "db.json");
  private async read(): Promise<FileData> {
    let d: Partial<FileData> = {};
    try {
      d = JSON.parse(await fs.readFile(this.file, "utf8"));
    } catch {}
    return { accounts: [], games: [], members: [], players: [], events: [], rounds: [], requests: [], settings: {}, ...d };
  }
  private async write(d: FileData) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 2));
  }
  private async edit<T>(fn: (d: FileData) => T): Promise<T> {
    const d = await this.read();
    const out = fn(d);
    await this.write(d);
    return out;
  }

  async getAccountByEmail(email: string) {
    return (await this.read()).accounts.find((a) => a.email === email) ?? null;
  }
  async getAccount(id: string) {
    const a = (await this.read()).accounts.find((x) => x.id === id);
    return a ? { id: a.id, email: a.email, createdAt: a.createdAt } : null;
  }
  async createAccount(email: string, passwordHash: string) {
    return this.edit((d) => {
      if (d.accounts.some((a) => a.email === email)) throw new Error("duplicate key");
      const a = { id: randomUUID(), email, createdAt: new Date().toISOString(), passwordHash };
      d.accounts.push(a);
      return { id: a.id, email, createdAt: a.createdAt };
    });
  }

  async getGame(id: string) {
    return (await this.read()).games.find((g) => g.id === id) ?? null;
  }
  async getGameByCode(code: string) {
    return (await this.read()).games.find((g) => g.code.toLowerCase() === code.toLowerCase()) ?? null;
  }
  async createGame(name: string, code: string) {
    return this.edit((d) => {
      if (d.games.some((g) => g.code.toLowerCase() === code.toLowerCase())) throw new Error("duplicate key");
      const g = { id: randomUUID(), name, code, createdAt: new Date().toISOString() };
      d.games.push(g);
      return g;
    });
  }
  async updateGame(id: string, patch: { name?: string; code?: string }) {
    await this.edit((d) => {
      if (patch.code && d.games.some((g) => g.id !== id && g.code.toLowerCase() === patch.code!.toLowerCase())) throw new Error("duplicate key");
      const g = d.games.find((x) => x.id === id);
      if (g) Object.assign(g, patch);
    });
  }

  async getMembership(accountId: string) {
    const m = (await this.read()).members.find((x) => x.accountId === accountId);
    return m ? { accountId: m.accountId, gameId: m.gameId, role: m.role, playerName: m.playerName } : null;
  }
  async addMember(m: Membership) {
    await this.edit((d) => {
      if (d.members.some((x) => x.accountId === m.accountId)) throw new Error("duplicate key");
      d.members.push({ ...m, createdAt: new Date().toISOString() });
    });
  }
  async removeMember(accountId: string) {
    await this.edit((d) => {
      d.members = d.members.filter((x) => x.accountId !== accountId);
    });
  }

  async getSetting(key: string) {
    return (await this.read()).settings[key] ?? null;
  }
  async setSetting(key: string, value: string | null) {
    await this.edit((d) => {
      d.settings[key] = value;
    });
  }
  async claimSetting(key: string, value = new Date().toISOString()) {
    return this.edit((d) => {
      if (d.settings[key] != null) return false;
      d.settings[key] = value;
      return true;
    });
  }

  async legacy(): Promise<LegacyData> {
    try {
      const d = JSON.parse(await fs.readFile(this.legacyFile, "utf8"));
      return { code: d.settings?.game_code ?? null, players: d.players ?? [], events: d.events ?? [], rounds: d.rounds ?? [], requests: d.requests ?? [] };
    } catch {
      return { code: null, players: [], events: [], rounds: [], requests: [] };
    }
  }

  game(gameId: string): GameStore {
    const read = () => this.read();
    const edit = <T,>(fn: (d: FileData) => T) => this.edit(fn);
    const mine = <T extends { gameId: string }>(list: T[]) => list.filter((x) => x.gameId === gameId);
    return {
      async listPlayers() {
        const d = await read();
        return mine(d.players)
          .sort((a, b) => a.sort - b.sort)
          .map((p) => {
            const m = d.members.find((x) => x.gameId === gameId && x.playerName === p.name);
            return { ...strip(p), email: m ? (d.accounts.find((a) => a.id === m.accountId)?.email ?? null) : null };
          });
      },
      async addPlayer(name) {
        await edit((d) => {
          const list = mine(d.players);
          const existing = list.find((p) => p.name.toLowerCase() === name.toLowerCase());
          if (existing) existing.active = true;
          else d.players.push({ id: randomUUID(), gameId, name, active: true, sort: Math.max(0, ...list.map((p) => p.sort)) + 1 });
        });
      },
      async setPlayerActive(id, active) {
        await edit((d) => {
          const p = mine(d.players).find((x) => x.id === id);
          if (p) p.active = active;
        });
      },

      async listEvents() {
        return mine((await read()).events)
          .map(strip)
          .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.createdAt.localeCompare(b.createdAt));
      },
      async addEvent(e) {
        const ev = { ...e, id: randomUUID(), createdAt: new Date().toISOString() };
        await edit((d) => d.events.push({ ...ev, gameId }));
        return ev;
      },
      async updateEvent(id, patch) {
        await edit((d) => {
          const e = mine(d.events).find((x) => x.id === id);
          if (e) Object.assign(e, patch);
        });
      },
      async deleteEvent(id) {
        await edit((d) => {
          d.events = d.events.filter((x) => !(x.id === id && x.gameId === gameId));
        });
      },

      async listRounds() {
        return mine((await read()).rounds)
          .map(strip)
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      },
      async addRound(r) {
        const round: Round = { ...r, id: randomUUID(), stored: true };
        await edit((d) => d.rounds.push({ ...round, gameId }));
        return round;
      },
      async updateRound(id, patch) {
        await edit((d) => {
          const r = mine(d.rounds).find((x) => x.id === id);
          if (r) Object.assign(r, patch);
        });
      },
      async deleteRound(id) {
        await edit((d) => {
          d.rounds = d.rounds.filter((x) => !(x.id === id && x.gameId === gameId));
        });
      },

      async listRequests() {
        return mine((await read()).requests)
          .map(strip)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async addRequest(r) {
        const req: HideRequest = { ...r, id: randomUUID(), status: "pending", gmNote: null, eventId: null, createdAt: new Date().toISOString(), decidedAt: null };
        await edit((d) => d.requests.push({ ...req, gameId }));
        return req;
      },
      async decideRequest(id, status, gmNote, eventId) {
        await edit((d) => {
          const r = mine(d.requests).find((x) => x.id === id);
          if (r) Object.assign(r, { status, gmNote, eventId, decidedAt: new Date().toISOString() });
        });
      },

      async listMembers() {
        const d = await read();
        return mine(d.members).map((m) => ({
          accountId: m.accountId,
          gameId: m.gameId,
          role: m.role,
          playerName: m.playerName,
          email: d.accounts.find((a) => a.id === m.accountId)?.email,
        }));
      },
    };
  }
}

let store: Store | null = null;
export function getStore(): Store {
  if (!store) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    store = url ? new PgStore(url) : new FileStore();
  }
  return store;
}
