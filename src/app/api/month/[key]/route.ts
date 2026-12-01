import { caseFile } from "@/games/finding-glinda/derive";
import { gameContext } from "@/lib/session";
import { connection } from "next/server";

export async function GET(_req: Request, ctx: RouteContext<"/api/month/[key]">) {
  await connection();
  const { key } = await ctx.params;
  const g = await gameContext();
  if (g instanceof Response) return g;
  const [events, rounds] = await Promise.all([g.store.listEvents(), g.store.listRounds()]);
  const summary = caseFile(events, rounds, key);
  if (!summary) return Response.json({ error: "No such case file" }, { status: 404 });
  return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
}
