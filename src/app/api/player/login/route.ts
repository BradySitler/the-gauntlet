import { getStore } from "@/lib/store";
import { checkPassword, normalizeEmail, startSession } from "@/lib/player-auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const a = email ? await getStore().getAccountByEmail(email) : null;
  if (!a || !(await checkPassword(String(body.password ?? ""), a.passwordHash))) {
    return Response.json({ error: "Wrong email or password" }, { status: 401 });
  }
  await startSession(a.id);
  return Response.json({ account: { email: a.email, playerName: a.playerName } });
}
