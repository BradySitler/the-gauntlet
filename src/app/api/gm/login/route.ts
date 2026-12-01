import { checkPassword, isGM, signIn, signOut } from "@/lib/auth";

export async function GET() {
  return Response.json({ gm: await isGM() });
}

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({ password: "" }));
  if (!checkPassword(String(password ?? ""))) return Response.json({ error: "Wrong password" }, { status: 401 });
  await signIn();
  return Response.json({ gm: true });
}

export async function DELETE() {
  await signOut();
  return Response.json({ gm: false });
}
