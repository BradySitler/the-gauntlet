import "server-only";
import webpush, { type PushSubscription } from "web-push";
import { getStore } from "./store";
import type { Membership } from "@/games/finding-glinda/types";

type Saved = { accountId: string; sub: PushSubscription };
const subsKey = (gameId: string) => `push_subs:${gameId}`;

/** The site's push keys, made and saved on first use so nobody has to set them in Vercel. */
export async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const store = getStore();
  await store.claimSetting("vapid_keys", JSON.stringify(webpush.generateVAPIDKeys()));
  return JSON.parse((await store.getSetting("vapid_keys"))!);
}

async function load(gameId: string): Promise<Saved[]> {
  return JSON.parse((await getStore().getSetting(subsKey(gameId))) ?? "[]");
}
const save = (gameId: string, list: Saved[]) => getStore().setSetting(subsKey(gameId), JSON.stringify(list));

// shortcut: one JSON list per game, last write wins if two devices subscribe in the same instant; move to a table if many GMs.
export async function addSubscription(gameId: string, accountId: string, sub: PushSubscription) {
  const list = (await load(gameId)).filter((s) => s.sub.endpoint !== sub.endpoint);
  await save(gameId, [...list, { accountId, sub }]);
}

export async function removeSubscription(gameId: string, endpoint: string) {
  await save(gameId, (await load(gameId)).filter((s) => s.sub.endpoint !== endpoint));
}

/** Pushes to every device of this game's current GMs. Drops devices the push service says are gone. Never throws. */
export async function pushToGMs(gameId: string, members: Membership[], title: string, body: string) {
  try {
    const gms = new Set(members.filter((m) => m.role === "gm").map((m) => m.accountId));
    const list = await load(gameId);
    const targets = list.filter((s) => gms.has(s.accountId));
    if (targets.length === 0) return;
    const { publicKey, privateKey } = await vapidKeys();
    const options = { vapidDetails: { subject: "https://the-gauntlet-dun.vercel.app", publicKey, privateKey } };
    const gone = new Set<string>();
    await Promise.all(
      targets.map((s) =>
        webpush.sendNotification(s.sub, JSON.stringify({ title, body, url: "/gm" }), options).catch((err: { statusCode?: number }) => {
          if (err.statusCode === 404 || err.statusCode === 410) gone.add(s.sub.endpoint);
          else console.error("Push failed", err);
        }),
      ),
    );
    if (gone.size) await save(gameId, (await load(gameId)).filter((s) => !gone.has(s.sub.endpoint)));
  } catch (err) {
    console.error("Push failed", err);
  }
}
