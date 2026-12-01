import type { NewRound } from "./types";

/** Validates a game round from the GM. Returns an error message string when it is bad. */
export function parseRound(b: Record<string, unknown>): NewRound | string {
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
