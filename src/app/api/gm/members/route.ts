import { getStore } from "@/lib/store";
import { gmContext } from "@/lib/session";

/** Accounts in this game: the GM and every player who joined. */
export async function GET() {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  return Response.json(await ctx.store.listMembers());
}

/** Remove a player's account from the game (their roster name and history stay). */
export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const { accountId } = await req.json().catch(() => ({}));
  const m = (await ctx.store.listMembers()).find((x) => x.accountId === accountId);
  if (!m) return Response.json({ error: "Not in this game" }, { status: 404 });
  if (m.role === "gm") return Response.json({ error: "You can't remove the Game Master" }, { status: 400 });
  await getStore().removeMember(m.accountId);
  return Response.json(await ctx.store.listMembers());
}
