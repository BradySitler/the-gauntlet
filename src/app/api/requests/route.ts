import { gameContext } from "@/lib/session";
import { savePhoto } from "@/lib/photos";
import { emailGMs, hideRequestEmail } from "@/lib/email";
import { pushToGMs } from "@/lib/push";
import { after } from "next/server";

/** File a hide request: photo, when she was hidden, and whose things. */
export async function POST(req: Request) {
  const ctx = await gameContext();
  if (ctx instanceof Response) return ctx;
  const me = ctx.membership.playerName;
  if (!me) return Response.json({ error: "Only players file hide reports. The GM logs hides from the GM page." }, { status: 403 });
  const form = await req.formData();
  const store = ctx.store;
  const players = (await store.listPlayers()).filter((p) => p.active).map((p) => p.name);

  const holders = form.getAll("holders").map(String).filter((h) => players.includes(h)).slice(0, 2);
  if (holders.length === 0) return Response.json({ error: "Pick whose things she's hidden in" }, { status: 400 });
  if (holders.includes(me)) return Response.json({ error: "You can't hide her in your own things" }, { status: 400 });
  const hiddenAt = new Date(String(form.get("hiddenAt") ?? ""));
  if (isNaN(hiddenAt.getTime())) return Response.json({ error: "Enter when you hid her" }, { status: 400 });
  if (hiddenAt.getTime() > Date.now() + 5 * 60_000) return Response.json({ error: "That time is in the future" }, { status: 400 });
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Add the picture of where you found her" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: "Photo is over 4 MB" }, { status: 413 });

  const txt = (k: string) => {
    const v = String(form.get(k) ?? "").trim();
    return v ? v.slice(0, 300) : null;
  };
  try {
    const photoUrl = await savePhoto(file);
    const r = await store.addRequest({ submitter: me, holders, hiddenAt: hiddenAt.toISOString(), location: txt("location"), note: txt("note"), photoUrl });
    const { subject, text } = hideRequestEmail(ctx.game.name);
    after(async () => {
      const members = await store.listMembers();
      await Promise.all([emailGMs(members, subject, text), pushToGMs(ctx.game.id, members, "Hide request", `A player filed a hide request in ${ctx.game.name}.`)]);
    });
    return Response.json(r);
  } catch (e) {
    console.error("Request failed", e);
    return Response.json({ error: `Couldn't send the request: ${e instanceof Error ? e.message : String(e)}` }, { status: 500 });
  }
}
