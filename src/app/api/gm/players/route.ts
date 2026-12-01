import { isGM, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export async function GET() {
  if (!(await isGM())) return unauthorized();
  return Response.json(await getStore().listPlayers());
}

export async function POST(req: Request) {
  if (!(await isGM())) return unauthorized();
  const body = await req.json();
  const store = getStore();
  if (body.id) await store.setPlayerActive(String(body.id), Boolean(body.active));
  else if (typeof body.name === "string" && body.name.trim()) await store.addPlayer(body.name.trim().slice(0, 40));
  else return Response.json({ error: "Name required" }, { status: 400 });
  return Response.json(await store.listPlayers());
}
