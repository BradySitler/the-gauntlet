import { getStore } from "@/lib/store";
import { hashPassword, normalizeEmail, startSession } from "@/lib/player-auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? "");
  if (!email) return Response.json({ error: "Enter a valid email address" }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Use a password of at least 8 characters" }, { status: 400 });
  const store = getStore();
  if (await store.getAccountByEmail(email)) return Response.json({ error: "That email already has an account. Sign in instead." }, { status: 409 });
  const a = await store.createAccount(email, await hashPassword(password));
  await startSession(a.id);
  return Response.json({ account: { email: a.email, playerName: a.playerName } });
}
