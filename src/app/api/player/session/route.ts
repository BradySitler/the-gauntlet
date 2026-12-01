import { currentAccount, endSession } from "@/lib/player-auth";

export async function GET() {
  const a = await currentAccount();
  return Response.json({ account: a ? { email: a.email, playerName: a.playerName } : null });
}

export async function DELETE() {
  await endSession();
  return Response.json({ account: null });
}
