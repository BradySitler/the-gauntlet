import { getStore } from "@/lib/store";
import { gameContext } from "@/lib/session";

/** Leave your game. Requires typing "Leave Game". The player's history stays in the game's records. */
export async function POST(req: Request) {
  const ctx = await gameContext();
  if (ctx instanceof Response) return ctx;
  const { confirm } = await req.json().catch(() => ({}));
  if (String(confirm ?? "").trim().toLowerCase() !== "leave game") return Response.json({ error: 'Type "Leave Game" to confirm' }, { status: 400 });
  const { membership, store } = ctx;
  if (membership.playerName) {
    const p = (await store.listPlayers()).find((x) => x.name === membership.playerName);
    if (p) await store.setPlayerActive(p.id, false);
  }
  await getStore().removeMember(membership.accountId);
  return Response.json({ ok: true });
}
