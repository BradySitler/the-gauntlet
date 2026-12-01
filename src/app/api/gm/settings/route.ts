import { isGM, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export async function GET() {
  if (!(await isGM())) return unauthorized();
  return Response.json({ gameCode: await getStore().getSetting("game_code") });
}

export async function POST(req: Request) {
  if (!(await isGM())) return unauthorized();
  const { gameCode } = await req.json().catch(() => ({}));
  const code = String(gameCode ?? "").trim();
  if (code.length > 10) return Response.json({ error: "Game codes can be up to 10 characters" }, { status: 400 });
  if (code && !/^[A-Za-z0-9_-]+$/.test(code)) return Response.json({ error: "Use letters, numbers, - or _ only" }, { status: 400 });
  await getStore().setSetting("game_code", code || null);
  return Response.json({ gameCode: code || null });
}
