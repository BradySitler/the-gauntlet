import { gmContext } from "@/lib/session";

export async function GET() {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  return Response.json(await ctx.store.listPlayers());
}

export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const body = await req.json();
  const store = ctx.store;
  if (body.id) await store.setPlayerActive(String(body.id), Boolean(body.active));
  else if (typeof body.name === "string" && body.name.trim()) await store.addPlayer(body.name.trim().slice(0, 40));
  else return Response.json({ error: "Name required" }, { status: 400 });
  return Response.json(await store.listPlayers());
}
