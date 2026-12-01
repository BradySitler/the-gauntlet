import { currentAccount, endSession } from "@/lib/player-auth";
import { getStore } from "@/lib/store";

/** Who's signed in, and which game they're in (if any). */
export async function GET() {
  const a = await currentAccount();
  if (!a) return Response.json({ account: null, game: null });
  const store = getStore();
  const m = await store.getMembership(a.id);
  const g = m ? await store.getGame(m.gameId) : null;
  return Response.json({
    account: { email: a.email },
    game: m && g ? { name: g.name, role: m.role, playerName: m.playerName, ...(m.role === "gm" ? { code: g.code } : {}) } : null,
  });
}

export async function DELETE() {
  await endSession();
  return Response.json({ account: null, game: null });
}
