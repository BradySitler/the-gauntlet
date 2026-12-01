import { gmContext } from "@/lib/session";
import { addSubscription, removeSubscription, vapidKeys } from "@/lib/push";

/** The public key the GM's browser needs to subscribe. */
export async function GET() {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  return Response.json({ publicKey: (await vapidKeys()).publicKey });
}

/** Save this device so it gets a notification for each hide request. */
export async function POST(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const sub = await req.json().catch(() => null);
  if (typeof sub?.endpoint !== "string" || !sub.endpoint.startsWith("https://") || typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string")
    return Response.json({ error: "Bad subscription" }, { status: 400 });
  await addSubscription(ctx.game.id, ctx.account.id, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await gmContext();
  if (ctx instanceof Response) return ctx;
  const { endpoint } = await req.json().catch(() => ({}));
  if (typeof endpoint === "string") await removeSubscription(ctx.game.id, endpoint);
  return Response.json({ ok: true });
}
