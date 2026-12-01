import { getStore } from "@/lib/store";
import { cleanCode, gmContext } from "@/lib/session";

export async function GET() {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  return Response.json({ name: ctx.game.name, gameCode: ctx.game.code });
}

/** Rename the game or change its join code. */
export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const body = await req.json().catch(() => ({}));
  const patch: { name?: string; code?: string } = {};
  if (body.name !== undefined) {
    const name = String(body.name).trim().slice(0, 60);
    if (!name) return Response.json({ error: "Name your game" }, { status: 400 });
    patch.name = name;
  }
  if (body.gameCode !== undefined) {
    const code = cleanCode(body.gameCode);
    if (typeof code !== "string") return Response.json(code, { status: 400 });
    const other = await getStore().getGameByCode(code);
    if (other && other.id !== ctx.game.id) return Response.json({ error: "That game code is taken. Try another." }, { status: 409 });
    patch.code = code;
  }
  await getStore().updateGame(ctx.game.id, patch);
  const g = await getStore().getGame(ctx.game.id);
  return Response.json({ name: g?.name, gameCode: g?.code });
}
