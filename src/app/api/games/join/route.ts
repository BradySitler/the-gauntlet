import { currentAccount } from "@/lib/player-auth";
import { getStore } from "@/lib/store";

/** Roster names that are free to claim in the game with this code. */
export async function GET(req: Request) {
  if (!(await currentAccount())) return Response.json({ error: "Log in first" }, { status: 401 });
  const code = new URL(req.url).searchParams.get("code") ?? "";
  const game = code ? await getStore().getGameByCode(code) : null;
  if (!game) return Response.json({ game: null, open: [] });
  const players = await getStore().game(game.id).listPlayers();
  return Response.json({ game: game.name, open: players.filter((p) => p.active && !p.email).map((p) => p.name) });
}

/** Join a game as a player, as an existing roster name or a new one. */
export async function POST(req: Request) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Log in first" }, { status: 401 });
  const store = getStore();
  if (await store.getMembership(account.id)) return Response.json({ error: "You're already in a game" }, { status: 409 });
  const body = await req.json().catch(() => ({}));
  const game = await store.getGameByCode(String(body.code ?? "").trim());
  if (!game) return Response.json({ error: "No game has that code" }, { status: 404 });

  const name = String(body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  if (!name) return Response.json({ error: "Enter your name" }, { status: 400 });
  const gs = store.game(game.id);
  const existing = (await gs.listPlayers()).find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existing?.email) return Response.json({ error: `${existing.name} is already taken in this game. Ask the Game Master if that's wrong.` }, { status: 409 });
  const finalName = existing?.name ?? name;
  await gs.addPlayer(finalName); // adds, or puts a removed player back in
  await store.addMember({ accountId: account.id, gameId: game.id, role: "player", playerName: finalName });
  return Response.json({ game: { name: game.name, role: "player", playerName: finalName } });
}
