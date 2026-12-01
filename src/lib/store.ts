import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { GlindaEvent, NewEvent, Player } from "@/games/finding-glinda/types";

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
  listEvents(): Promise<GlindaEvent[]>;
  addEvent(e: NewEvent): Promise<GlindaEvent>;
  updateEvent(id: string, patch: Partial<NewEvent>): Promise<void>;
  deleteEvent(id: string): Promise<void>;
}

/* ---------- Postgres (Neon) store, used when DATABASE_URL is set ---------- */

type Row = Record<string, unknown>;

function rowToEvent(r: Row): GlindaEvent {
  return {
    id: String(r.id),
    type: r.type as GlindaEvent["type"],
    holders: (r.holders as string[]) ?? [],
    actor: (r.actor as string) ?? null,
    location: (r.location as string) ?? null,
    photoUrl: (r.photo_url as string) ?? null,
    note: (r.note as string) ?? null,
    occurredAt: new Date(r.occurred_at as string).toISOString(),
    createdAt: new Date(r.created_at as string).toISOString(),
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
        await this.sql`CREATE TABLE IF NOT EXISTS glinda_events (
          id TEXT PRIMARY KEY, type TEXT NOT NULL, holders JSONB NOT NULL DEFAULT '[]',
          actor TEXT, location TEXT, photo_url TEXT, note TEXT,
          occurred_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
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
    const rows = await this.sql`SELECT * FROM glinda_players ORDER BY sort, name`;
    return rows.map((r) => ({ id: String(r.id), name: String(r.name), active: Boolean(r.active), sort: Number(r.sort) }));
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
}

/* ---------- JSON file store, for local development without a database ---------- */

type FileData = { players: Player[]; events: GlindaEvent[] };

class FileStore implements Store {
  private file = path.join(process.cwd(), ".data", "db.json");
  private async read(): Promise<FileData> {
    try {
      return JSON.parse(await fs.readFile(this.file, "utf8"));
    } catch {
      const data: FileData = {
        players: DEFAULT_PLAYERS.map((name, i) => ({ id: randomUUID(), name, active: true, sort: i })),
        events: [],
      };
      await this.write(data);
      return data;
    }
  }
  private async write(d: FileData) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 2));
  }
  async listPlayers() {
    return (await this.read()).players.sort((a, b) => a.sort - b.sort);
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
}

let store: Store | null = null;
export function getStore(): Store {
  if (!store) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    store = url ? new PgStore(url) : new FileStore();
  }
  return store;
}
