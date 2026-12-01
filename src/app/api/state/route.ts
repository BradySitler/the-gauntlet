import { getStore } from "@/lib/store";
import { deriveState } from "@/games/finding-glinda/derive";
import { connection } from "next/server";

export async function GET() {
  await connection();
  const store = getStore();
  const [events, players] = await Promise.all([store.listEvents(), store.listPlayers()]);
  return Response.json(deriveState(events, players), { headers: { "Cache-Control": "no-store" } });
}
