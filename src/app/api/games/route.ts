import { currentAccount } from "@/lib/player-auth";
import { getStore } from "@/lib/store";
import { cleanCode } from "@/lib/session";
import { parseRound } from "@/games/finding-glinda/rounds";

/** Create a new game. The creator becomes its Game Master. */
export async function POST(req: Request) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Log in first" }, { status: 401 });
  const store = getStore();
  if (await store.getMembership(account.id)) return Response.json({ error: "Leave your current game first" }, { status: 409 });
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) return Response.json({ error: "Name your game" }, { status: 400 });
  const code = cleanCode(body.code);
  if (typeof code !== "string") return Response.json(code, { status: 400 });
  const round = body.round ? parseRound(body.round) : null;
  if (typeof round === "string") return Response.json({ error: round }, { status: 400 });
  if (await store.getGameByCode(code)) return Response.json({ error: "That game code is taken. Try another." }, { status: 409 });

  const game = await store.createGame(name, code);
  await store.addMember({ accountId: account.id, gameId: game.id, role: "gm", playerName: null });
  if (round) await store.game(game.id).addRound(round);
  return Response.json({ game: { name: game.name, code: game.code, role: "gm" } });
}
