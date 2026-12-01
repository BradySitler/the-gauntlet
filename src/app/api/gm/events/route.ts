import { gmContext } from "@/lib/session";
import type { EventType, NewEvent } from "@/games/finding-glinda/types";

const TYPES: EventType[] = ["hide", "tag", "set", "note"];
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 500) : null);

function parse(body: Record<string, unknown>, partial = false): Partial<NewEvent> | string {
  const out: Partial<NewEvent> = {};
  if (body.type !== undefined) {
    if (!TYPES.includes(body.type as EventType)) return "Unknown entry type";
    out.type = body.type as EventType;
  } else if (!partial) return "Entry type required";
  if (body.holders !== undefined) {
    if (!Array.isArray(body.holders)) return "Holders must be a list";
    out.holders = body.holders.map(String).filter(Boolean).slice(0, 4);
  }
  for (const k of ["actor", "location", "photoUrl", "note"] as const) if (body[k] !== undefined) out[k] = str(body[k]);
  if (body.occurredAt !== undefined) {
    const d = new Date(String(body.occurredAt));
    if (isNaN(d.getTime())) return "Bad date";
    out.occurredAt = d.toISOString();
  } else if (!partial) out.occurredAt = new Date().toISOString();
  if (!partial) {
    if (out.type !== "note" && !(out.holders?.length)) return "Pick who has Glinda";
    if (out.type === "note" && !out.note) return "Write the note";
  }
  return out;
}

export async function GET() {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  return Response.json((await ctx.store.listEvents()).reverse());
}

export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const p = parse(await req.json());
  if (typeof p === "string") return Response.json({ error: p }, { status: 400 });
  try {
  const e = await ctx.store.addEvent({
    type: p.type!,
    holders: p.type === "note" ? [] : p.holders ?? [],
    actor: p.actor ?? null,
    location: p.location ?? null,
    photoUrl: p.photoUrl ?? null,
    note: p.note ?? null,
    occurredAt: p.occurredAt!,
  });
  return Response.json(e);
  } catch (err) {
    console.error("Saving entry failed", err);
    return Response.json({ error: `Saving failed: ${err instanceof Error ? err.message : String(err)}` }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const body = await req.json();
  if (!body.id) return Response.json({ error: "id required" }, { status: 400 });
  const p = parse(body, true);
  if (typeof p === "string") return Response.json({ error: p }, { status: 400 });
  await ctx.store.updateEvent(String(body.id), p);
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  await ctx.store.deleteEvent(id);
  return Response.json({ ok: true });
}
