import { getStore } from "@/lib/store";
import { summarizeMonth } from "@/games/finding-glinda/derive";
import { connection } from "next/server";

export async function GET(_req: Request, ctx: RouteContext<"/api/month/[key]">) {
  await connection();
  const { key } = await ctx.params;
  if (!/^\d{4}-\d{2}$/.test(key)) return Response.json({ error: "Bad month" }, { status: 400 });
  const events = await getStore().listEvents();
  return Response.json(summarizeMonth(events, key, new Date()), { headers: { "Cache-Control": "no-store" } });
}
