import { getStore } from "@/lib/store";
import { caseFile } from "@/games/finding-glinda/derive";
import { connection } from "next/server";

export async function GET(_req: Request, ctx: RouteContext<"/api/month/[key]">) {
  await connection();
  const { key } = await ctx.params;
  const store = getStore();
  const [events, rounds] = await Promise.all([store.listEvents(), store.listRounds()]);
  const summary = caseFile(events, rounds, key);
  if (!summary) return Response.json({ error: "No such case file" }, { status: 404 });
  return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
}
