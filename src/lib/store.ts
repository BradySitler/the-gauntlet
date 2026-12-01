import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Account, GlindaEvent, HideRequest, NewEvent, NewRequest, NewRound, Player, RequestStatus, Round } from "@/games/finding-glinda/types";

export const DEFAULT_PLAYERS = [
  "Natalie P",
  "Natalie O",
  "Dalton",
  "Owen",
  "Reese",
  "Meghan",
  "Bryan",
  "Julianna",
  "Millie",
  "Grace",
  "Wren",
  "Walker",
];

export interface Store {
  listPlayers(): Promise<Player[]>;
  addPlayer(name: string): Promise<void>;
  setPlayerActive(id: string, active: boolean): Promise<void>;

  getAccountByEmail(email: string): Promise<(Account & { passwordHash: string | null }) | null>;
  getAccount(id: string): Promise<Account | null>;
  createAccount(email: string, passwordHash: string | null): Promise<Account>;
  setPassword(id: string, passwordHash: string): Promise<void>;
  linkAccount(id: string, playerName: string | null): Promise<void>;
  listAccounts(): Promise<Account[]>;

  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string | null): Promise<void>;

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

function rowToAccount(r: Row): Account {
  return { id: String(r.id), email: String(r.email), playerName: (r.player_name as string) ?? null, createdAt: iso(r.created_at)! };
}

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

class PgStore implements Store {
  private sql: NeonQueryFunction<false, false>;
  private ready: Promise<void> | null = null;
  constructor(url: string) {
    this.sql = neon(url);
  }
  private init() {
    if (!this.ready) {
      this.ready = (async () => {
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_players (
          id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, sort INT NOT NULL DEFAULT 0)`;
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_accounts (
          id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT, player_name TEXT UNIQUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_settings (key TEXT PRIMARY KEY, value TEXT)`;
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_events (
          id TEXT PRIMARY KEY, type TEXT NOT NULL, holders JSONB NOT NULL DEFAULT '[]',
          actor TEXT, location TEXT, photo_url TEXT, note TEXT,
          occurred_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_rounds (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, starts_at TIMESTAMPTZ NOT NULL, overtime_at TIMESTAMPTZ NOT NULL,
          ends_at TIMESTAMPTZ NOT NULL, grace_ends_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_requests (
          id TEXT PRIMARY KEY, submitter TEXT NOT NULL, holders JSONB NOT NULL DEFAULT '[]', hidden_at TIMESTAMPTZ NOT NULL,
          location TEXT, note TEXT, photo_url TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', gm_note TEXT,
          event_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), decided_at TIMESTAMPTZ)`;
        const rows = await this.sql`SELECT count(*)::int AS n FROM glinda_players`;
        if ((rows[0] as Row).n === 0) {
          for (const [i, name] of DEFAULT_PLAYERS.entries()) {
            await this.sql`INSERT INTO glinda_players (id, name, sort) VALUES (${randomUUID()}, ${name}, ${i}) ON CONFLICT DO NOTHING`;
          }
        }
      })().catch((e) => {
        this.ready = null;
        throw e;
      });
    }
    return this.ready;
  }

  async listPlayers() {
    await this.init();
    const rows = await this.sql`SELECT p.id, p.name, p.active, p.sort, a.email FROM glinda_players p
      LEFT JOIN glinda_accounts a ON a.player_name = p.name ORDER BY p.sort, p.name`;
    return rows.map((r) => ({ id: String(r.id), name: String(r.name), active: Boolean(r.active), sort: Number(r.sort), email: (r.email as string) ?? null }));
  }
  async addPlayer(name: string) {
    await this.init();
    await this.sql`INSERT INTO glinda_players (id, name, sort)
      VALUES (${randomUUID()}, ${name}, (SELECT coalesce(max(sort), 0) + 1 FROM glinda_players))
      ON CONFLICT (name) DO UPDATE SET active = TRUE`;
  }
  async setPlayerActive(id: string, active: boolean) {
    await this.init();
    await this.sql`UPDATE glinda_players SET active = ${active} WHERE id = ${id}`;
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
  async createAccount(email: string, passwordHash: string | null) {
    await this.init();
    const rows = await this.sql`INSERT INTO glinda_accounts (id, email, password_hash) VALUES (${randomUUID()}, ${email}, ${passwordHash}) RETURNING *`;
    return rowToAccount(rows[0]);
  }
  async setPassword(id: string, passwordHash: string) {
    await this.init();
    await this.sql`UPDATE glinda_accounts SET password_hash = ${passwordHash} WHERE id = ${id}`;
  }
  async linkAccount(id: string, playerName: string | null) {
    await this.init();
    await this.sql`UPDATE glinda_accounts SET player_name = ${playerName} WHERE id = ${id}`;
  }
  async listAccounts() {
    await this.init();
    return (await this.sql`SELECT * FROM glinda_accounts ORDER BY created_at`).map(rowToAccount);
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

  async listEvents() {
    await this.init();
    const rows = await this.sql`SELECT * FROM glinda_events ORDER BY occurred_at, created_at`;
    return rows.map(rowToEvent);
  }
  async addEvent(e: NewEvent) {
    await this.init();
    const rows = await this.sql`INSERT INTO glinda_events (id, type, holders, actor, location, photo_url, note, occurred_at)
      VALUES (${randomUUID()}, ${e.type}, ${JSON.stringify(e.holders)}::jsonb, ${e.actor}, ${e.location}, ${e.photoUrl}, ${e.note}, ${e.occurredAt})
      RETURNING *`;
    return rowToEvent(rows[0]);
  }
  async updateEvent(id: string, patch: Partial<NewEvent>) {
    await this.init();
    const cur = (await this.sql`SELECT * FROM glinda_events WHERE id = ${id}`)[0];
    if (!cur) return;
    const e = { ...rowToEvent(cur), ...patch };
    await this.sql`UPDATE glinda_events SET type = ${e.type}, holders = ${JSON.stringify(e.holders)}::jsonb,
      actor = ${e.actor}, location = ${e.location}, photo_url = ${e.photoUrl}, note = ${e.note}, occurred_at = ${e.occurredAt}
      WHERE id = ${id}`;
  }
  async deleteEvent(id: string) {
    await this.init();
    await this.sql`DELETE FROM glinda_events WHERE id = ${id}`;
  }

  async listRounds() {
    await this.init();
    return (await this.sql`SELECT * FROM glinda_rounds ORDER BY starts_at`).map(rowToRound);
  }
  async addRound(r: NewRound) {
    await this.init();
    const rows = await this.sql`INSERT INTO glinda_rounds (id, name, starts_at, overtime_at, ends_at, grace_ends_at)
      VALUES (${randomUUID()}, ${r.name}, ${r.startsAt}, ${r.overtimeAt}, ${r.endsAt}, ${r.graceEndsAt}) RETURNING *`;
    return rowToRound(rows[0]);
  }
  async updateRound(id: string, patch: Partial<NewRound>) {
    await this.init();
    const cur = (await this.sql`SELECT * FROM glinda_rounds WHERE id = ${id}`)[0];
    if (!cur) return;
    const r = { ...rowToRound(cur), ...patch };
    await this.sql`UPDATE glinda_rounds SET name = ${r.name}, starts_at = ${r.startsAt}, overtime_at = ${r.overtimeAt},
      ends_at = ${r.endsAt}, grace_ends_at = ${r.graceEndsAt} WHERE id = ${id}`;
  }
  async deleteRound(id: string) {
    await this.init();
    await this.sql`DELETE FROM glinda_rounds WHERE id = ${id}`;
  }

  async listRequests() {
    await this.init();
    return (await this.sql`SELECT * FROM glinda_requests ORDER BY created_at DESC`).map(rowToRequest);
  }
  async addRequest(r: NewRequest) {
    await this.init();
    const rows = await this.sql`INSERT INTO glinda_requests (id, submitter, holders, hidden_at, location, note, photo_url)
      VALUES (${randomUUID()}, ${r.submitter}, ${JSON.stringify(r.holders)}::jsonb, ${r.hiddenAt}, ${r.location}, ${r.note}, ${r.photoUrl})
      RETURNING *`;
    return rowToRequest(rows[0]);
  }
  async decideRequest(id: string, status: RequestStatus, gmNote: string | null, eventId: string | null) {
    await this.init();
    await this.sql`UPDATE glinda_requests SET status = ${status}, gm_note = ${gmNote}, event_id = ${eventId}, decided_at = now() WHERE id = ${id}`;
  }
}

/* ---------- JSON file store, for local development without a database ---------- */

type FileAccount = Account & { passwordHash: string | null };
type FileData = {
  players: Player[];
  events: GlindaEvent[];
  rounds?: Round[];
  requests?: HideRequest[];
  accounts?: FileAccount[];
  settings?: Record<string, string | null>;
};

class FileStore implements Store {
  private file = path.join(process.cwd(), ".data", "db.json");
  private async read(): Promise<Required<FileData>> {
    let d: FileData;
    try {
      d = JSON.parse(await fs.readFile(this.file, "utf8"));
    } catch {
      d = {
        players: DEFAULT_PLAYERS.map((name, i) => ({ id: randomUUID(), name, active: true, sort: i })),
        events: [],
      };
      await this.write(d);
    }
    return { rounds: [], requests: [], accounts: [], settings: {}, ...d };
  }
  private async write(d: FileData) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 2));
  }
  async listPlayers() {
    const d = await this.read();
    return d.players
      .sort((a, b) => a.sort - b.sort)
      .map((p) => ({ ...p, email: d.accounts.find((a) => a.playerName === p.name)?.email ?? null }));
  }
  async addPlayer(name: string) {
    const d = await this.read();
    const existing = d.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (existing) existing.active = true;
    else d.players.push({ id: randomUUID(), name, active: true, sort: Math.max(0, ...d.players.map((p) => p.sort)) + 1 });
    await this.write(d);
  }
  async setPlayerActive(id: string, active: boolean) {
    const d = await this.read();
    const p = d.players.find((x) => x.id === id);
    if (p) p.active = active;
    await this.write(d);
  }
  async getAccountByEmail(email: string) {
    return (await this.read()).accounts.find((a) => a.email === email) ?? null;
  }
  async getAccount(id: string) {
    const a = (await this.read()).accounts.find((x) => x.id === id);
    if (!a) return null;
    const { passwordHash: _omit, ...rest } = a;
    void _omit;
    return rest;
  }
  async createAccount(email: string, passwordHash: string | null) {
    const d = await this.read();
    if (d.accounts.some((a) => a.email === email)) throw new Error("duplicate key");
    const a: FileAccount = { id: randomUUID(), email, playerName: null, createdAt: new Date().toISOString(), passwordHash };
    d.accounts.push(a);
    await this.write(d);
    const { passwordHash: _omit, ...rest } = a;
    void _omit;
    return rest;
  }
  async setPassword(id: string, passwordHash: string) {
    const d = await this.read();
    const a = d.accounts.find((x) => x.id === id);
    if (a) a.passwordHash = passwordHash;
    await this.write(d);
  }
  async linkAccount(id: string, playerName: string | null) {
    const d = await this.read();
    if (playerName && d.accounts.some((a) => a.playerName === playerName && a.id !== id)) throw new Error("duplicate key");
    const a = d.accounts.find((x) => x.id === id);
    if (a) a.playerName = playerName;
    await this.write(d);
  }
  async listAccounts() {
    return (await this.read()).accounts.map(({ passwordHash: _omit, ...a }) => (void _omit, a));
  }
  async getSetting(key: string) {
    return (await this.read()).settings[key] ?? null;
  }
  async setSetting(key: string, value: string | null) {
    const d = await this.read();
    d.settings[key] = value;
    await this.write(d);
  }

  async listEvents() {
    return (await this.read()).events.sort(
      (a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.createdAt.localeCompare(b.createdAt),
    );
  }
  async addEvent(e: NewEvent) {
    const d = await this.read();
    const ev: GlindaEvent = { ...e, id: randomUUID(), createdAt: new Date().toISOString() };
    d.events.push(ev);
    await this.write(d);
    return ev;
  }
  async updateEvent(id: string, patch: Partial<NewEvent>) {
    const d = await this.read();
    const i = d.events.findIndex((x) => x.id === id);
    if (i >= 0) d.events[i] = { ...d.events[i], ...patch };
    await this.write(d);
  }
  async deleteEvent(id: string) {
    const d = await this.read();
    d.events = d.events.filter((x) => x.id !== id);
    await this.write(d);
  }

  async listRounds() {
    return (await this.read()).rounds.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  async addRound(r: NewRound) {
    const d = await this.read();
    const round: Round = { ...r, id: randomUUID(), stored: true };
    d.rounds.push(round);
    await this.write(d);
    return round;
  }
  async updateRound(id: string, patch: Partial<NewRound>) {
    const d = await this.read();
    const i = d.rounds.findIndex((x) => x.id === id);
    if (i >= 0) d.rounds[i] = { ...d.rounds[i], ...patch };
    await this.write(d);
  }
  async deleteRound(id: string) {
    const d = await this.read();
    d.rounds = d.rounds.filter((x) => x.id !== id);
    await this.write(d);
  }

  async listRequests() {
    return (await this.read()).requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async addRequest(r: NewRequest) {
    const d = await this.read();
    const req: HideRequest = { ...r, id: randomUUID(), status: "pending", gmNote: null, eventId: null, createdAt: new Date().toISOString(), decidedAt: null };
    d.requests.push(req);
    await this.write(d);
    return req;
  }
  async decideRequest(id: string, status: RequestStatus, gmNote: string | null, eventId: string | null) {
    const d = await this.read();
    const r = d.requests.find((x) => x.id === id);
    if (r) Object.assign(r, { status, gmNote, eventId, decidedAt: new Date().toISOString() });
    await this.write(d);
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
