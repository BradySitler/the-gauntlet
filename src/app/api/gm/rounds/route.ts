import { gmContext } from "@/lib/session";
import { effectiveRounds } from "@/games/finding-glinda/derive";
import { parseRound as parse } from "@/games/finding-glinda/rounds";

export async function GET() {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const store = ctx.store;
  const [stored, events] = await Promise.all([store.listRounds(), store.listEvents()]);
  return Response.json(effectiveRounds(stored, events, new Date()).reverse());
}

export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const p = parse(await req.json().catch(() => ({})));
  if (typeof p === "string") return Response.json({ error: p }, { status: 400 });
  return Response.json(await ctx.store.addRound(p));
}

export async function PATCH(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const body = await req.json().catch(() => ({}));
  const p = parse(body);
  if (typeof p === "string") return Response.json({ error: p }, { status: 400 });
  await ctx.store.updateRound(String(body.id), p);
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  await ctx.store.deleteRound(id);
  return Response.json({ ok: true });
}
