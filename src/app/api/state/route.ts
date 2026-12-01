import { deriveState } from "@/games/finding-glinda/derive";
import { gameContext } from "@/lib/session";
import { after, connection } from "next/server";
import { announceRoundEnds } from "@/lib/groupme";

export async function GET(req: Request) {
  await connection();
  const ctx = await gameContext();
  if (ctx instanceof Response) return ctx;
  const { store } = ctx;
  const [events, players, rounds] = await Promise.all([store.listEvents(), store.listPlayers(), store.listRounds()]);
  after(() => announceRoundEnds(ctx.game.id, events, rounds));
  // The GM sees who really has her; everyone else sees "Unknown" while it's a secret.
  const reveal = new URL(req.url).searchParams.get("gm") === "1" && ctx.membership.role === "gm";
  const publicPlayers = players.map(({ email: _e, ...p }) => (void _e, p));
  return Response.json(deriveState(events, publicPlayers, rounds, new Date(), { reveal }), { headers: { "Cache-Control": "no-store" } });
}
