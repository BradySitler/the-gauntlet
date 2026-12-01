import { isGM, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";

export async function GET() {
  if (!(await isGM())) return unauthorized();
  return Response.json(await getStore().listAccounts());
}

/** Unlink an account from its roster name (e.g. someone claimed the wrong name). */
export async function POST(req: Request) {
  if (!(await isGM())) return unauthorized();
  const { id } = await req.json().catch(() => ({}));
  await getStore().linkAccount(String(id), null);
  return Response.json(await getStore().listAccounts());
}
