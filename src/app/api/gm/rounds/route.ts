import { isGM, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { effectiveRounds } from "@/games/finding-glinda/derive";
import type { NewRound } from "@/games/finding-glinda/types";

function parse(b: Record<string, unknown>): NewRound | string {
  const name = String(b.name ?? "").trim().slice(0, 60);
  if (!name) return "Name the game";
  const dates: Record<string, Date> = {};
  for (const k of ["startsAt", "overtimeAt", "endsAt", "graceEndsAt"]) {
    const d = new Date(String(b[k] ?? ""));
    if (isNaN(d.getTime())) return `Missing ${k}`;
    dates[k] = d;
  }
  if (!(dates.startsAt < dates.endsAt)) return "The game has to end after it starts";
  if (dates.overtimeAt < dates.startsAt || dates.overtimeAt > dates.endsAt) return "Overtime has to start during the game";
  if (dates.graceEndsAt < dates.endsAt) return "The grace period has to end after the game ends";
  return {
    name,
    startsAt: dates.startsAt.toISOString(),
    overtimeAt: dates.overtimeAt.toISOString(),
    endsAt: dates.endsAt.toISOString(),
    graceEndsAt: dates.graceEndsAt.toISOString(),
  };
}

export async function GET() {
  if (!(await isGM())) return unauthorized();
  const store = getStore();
  const [stored, events] = await Promise.all([store.listRounds(), store.listEvents()]);
  return Response.json(effectiveRounds(stored, events, new Date()).reverse());
}

export async function POST(req: Request) {
  if (!(await isGM())) return unauthorized();
  const p = parse(await req.json().catch(() => ({})));
  if (typeof p === "string") return Response.json({ error: p }, { status: 400 });
  return Response.json(await getStore().addRound(p));
}

export async function PATCH(req: Request) {
  if (!(await isGM())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const p = parse(body);
  if (typeof p === "string") return Response.json({ error: p }, { status: 400 });
  await getStore().updateRound(String(body.id), p);
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await isGM())) return unauthorized();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  await getStore().deleteRound(id);
  return Response.json({ ok: true });
}
