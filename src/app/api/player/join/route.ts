import { getStore } from "@/lib/store";
import { currentAccount } from "@/lib/player-auth";

/** A signed-in player joins the game with the GM's code, as an existing roster name or a new one. */
export async function POST(req: Request) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Sign in first" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const store = getStore();
  const code = await store.getSetting("game_code");
  if (!code) return Response.json({ error: "The Game Master hasn't set a game code yet" }, { status: 400 });
  if (String(body.code ?? "").trim().toLowerCase() !== code.toLowerCase()) return Response.json({ error: "That game code doesn't match" }, { status: 403 });

  const name = String(body.name ?? "").trim().slice(0, 40);
  if (!name) return Response.json({ error: "Pick your name" }, { status: 400 });
  const players = await store.listPlayers();
  const existing = players.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existing?.email && existing.email !== account.email) {
    return Response.json({ error: `${existing.name} is already claimed by another account. Ask the Game Master if that's wrong.` }, { status: 409 });
  }
  if (!existing) await store.addPlayer(name);
  else if (!existing.active) await store.setPlayerActive(existing.id, true);
  const finalName = existing?.name ?? name;
  await store.linkAccount(account.id, finalName);
  return Response.json({ account: { email: account.email, playerName: finalName } });
}

/** Roster names a new player can claim (no codes or emails exposed). */
export async function GET() {
  const players = await getStore().listPlayers();
  return Response.json({ open: players.filter((p) => p.active && !p.email).map((p) => p.name) });
}
