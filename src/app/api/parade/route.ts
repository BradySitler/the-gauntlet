import { deriveState } from "@/games/finding-glinda/derive";
import { gameContext } from "@/lib/session";
import { savePhoto } from "@/lib/photos";

/** During the grace period, anyone in the game can post a photo of the final holder parading Glinda. */
export async function POST(req: Request) {
  const ctx = await gameContext();
  if (ctx instanceof Response) return ctx;
  const { store, membership } = ctx;
  const [events, players, rounds] = await Promise.all([store.listEvents(), store.listPlayers(), store.listRounds()]);
  if (deriveState(events, players, rounds).phase !== "grace") return Response.json({ error: "Parade photos are only for the grace period" }, { status: 400 });
  const file = (await req.formData()).get("photo");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Add a photo" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: "Photo is over 4 MB" }, { status: 413 });
  try {
    const photoUrl = await savePhoto(file);
    const e = await store.addEvent({ type: "parade", holders: [], actor: membership.playerName ?? "the GM", location: null, photoUrl, note: null, occurredAt: new Date().toISOString() });
    return Response.json(e);
  } catch (err) {
    console.error("Parade photo failed", err);
    return Response.json({ error: `Couldn't save the photo: ${err instanceof Error ? err.message : String(err)}` }, { status: 500 });
  }
}
