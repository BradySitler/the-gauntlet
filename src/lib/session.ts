import "server-only";
import { currentAccount } from "./player-auth";
import { getStore, type GameStore } from "./store";
import type { Account, Game, Membership } from "@/games/finding-glinda/types";

export type Ctx = { account: Account; membership: Membership; game: Game; store: GameStore };

/** The signed-in account and its game, or a Response explaining what's missing. */
export async function gameContext(): Promise<Ctx | Response> {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Log in first" }, { status: 401 });
  const store = getStore();
  const membership = await store.getMembership(account.id);
  const game = membership ? await store.getGame(membership.gameId) : null;
  if (!membership || !game) return Response.json({ error: "You're not in a game" }, { status: 403 });
  return { account, membership, game, store: store.game(game.id) };
}

export async function gmContext(): Promise<Ctx | Response> {
  const ctx = await gameContext();
  if (ctx instanceof Response) return ctx;
  if (ctx.membership.role !== "gm") return Response.json({ error: "Only the Game Master can do that" }, { status: 403 });
  return ctx;
}

/** Game codes: up to 10 letters, numbers, - or _. */
export function cleanCode(v: unknown): string | { error: string } {
  const code = String(v ?? "").trim();
  if (!code) return { error: "Enter a game code" };
  if (code.length > 10) return { error: "Game codes can be up to 10 characters" };
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return { error: "Use letters, numbers, - or _ only" };
  return code;
}
