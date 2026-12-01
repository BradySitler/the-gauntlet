import { timingSafeEqual } from "crypto";
import { currentAccount } from "@/lib/player-auth";
import { getStore } from "@/lib/store";

/**
 * One time: the owner (who knows GM_PASSWORD) brings the game from before games were separate
 * into a new game and becomes its GM. The old tables are only read, never changed.
 */
export async function POST(req: Request) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Log in first" }, { status: 401 });
  const store = getStore();
  if (await store.getMembership(account.id)) return Response.json({ error: "Leave your current game first" }, { status: 409 });
  const { password } = await req.json().catch(() => ({}));
  const want = Buffer.from(process.env.GM_PASSWORD || "");
  const got = Buffer.from(String(password ?? ""));
  if (!want.length || want.length !== got.length || !timingSafeEqual(want, got)) return Response.json({ error: "Wrong password" }, { status: 401 });
  if (await store.getSetting("legacy_claimed")) return Response.json({ error: "The original game was already brought over" }, { status: 409 });

  const old = await store.legacy();
  let code = (old.code || "GLINDA").slice(0, 10);
  if (await store.getGameByCode(code)) code = `GLINDA${Math.floor(Math.random() * 9000 + 1000)}`;
  const game = await store.createGame("Finding Glinda", code);
  const gs = store.game(game.id);
  for (const p of [...old.players].sort((a, b) => a.sort - b.sort)) {
    await gs.addPlayer(p.name);
    if (!p.active) {
      const added = (await gs.listPlayers()).find((x) => x.name === p.name);
      if (added) await gs.setPlayerActive(added.id, false);
    }
  }
  for (const e of old.events) {
    const { id: _i, createdAt: _c, ...rest } = e;
    void _i, void _c;
    await gs.addEvent(rest);
  }
  for (const r of old.rounds) await gs.addRound({ name: r.name, startsAt: r.startsAt, overtimeAt: r.overtimeAt, endsAt: r.endsAt, graceEndsAt: r.graceEndsAt });
  for (const r of old.requests.filter((x) => x.status === "pending")) {
    await gs.addRequest({ submitter: r.submitter, holders: r.holders, hiddenAt: r.hiddenAt, location: r.location, note: r.note, photoUrl: r.photoUrl });
  }
  await store.addMember({ accountId: account.id, gameId: game.id, role: "gm", playerName: null });
  await store.setSetting("legacy_claimed", game.id);
  return Response.json({ game: { name: game.name, code: game.code, role: "gm" }, imported: { players: old.players.length, entries: old.events.length } });
}
