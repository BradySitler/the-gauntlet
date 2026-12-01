import { getStore } from "@/lib/store";
import { deriveState } from "@/games/finding-glinda/derive";
import { isGM } from "@/lib/auth";
import { connection } from "next/server";

export async function GET(req: Request) {
  await connection();
  const store = getStore();
  const [events, players, rounds] = await Promise.all([store.listEvents(), store.listPlayers(), store.listRounds()]);
  // The GM sees who really has her; everyone else sees "Unknown" while it's a secret.
  const reveal = new URL(req.url).searchParams.get("gm") === "1" && (await isGM());
  const publicPlayers = players.map(({ email: _e, ...p }) => (void _e, p));
  return Response.json(deriveState(events, publicPlayers, rounds, new Date(), { reveal }), { headers: { "Cache-Control": "no-store" } });
}
