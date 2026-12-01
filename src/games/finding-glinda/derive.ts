import type { GlindaEvent, Player } from "./types";
import { monthBounds, monthKey, monthLabel, sameDay, endOfDay } from "@/lib/time";

export type CustodySpan = {
  holders: string[];
  from: string;
  to: string | null; // null = still has her
  ms: number;
};

export type MonthSummary = {
  key: string;
  label: string;
  events: GlindaEvent[];
  sightings: GlindaEvent[];
  custody: CustodySpan[];
  totals: { name: string; ms: number }[];
  finalHolders: string[];
  isCurrent: boolean;
};

export type GameState = {
  now: string;
  month: string;
  monthLabel: string;
  overtimeAt: string;
  monthEndAt: string;
  inOvertime: boolean;
  holders: string[];
  holderSince: string | null;
  /** The entry that gave her to the current holder (who hid her, where). */
  lastChange: GlindaEvent | null;
  /** The most recent entry with a photo, from any month. */
  lastPhoto: GlindaEvent | null;
  photoDue: { hiddenAt: string; dueAt: string; hiddenBy: string | null; holders: string[] } | null;
  current: MonthSummary;
  archive: { key: string; label: string; finalHolders: string[]; sightingCount: number }[];
  roster: { name: string; active: boolean; findsMonth: number; findsAll: number; hasHer: boolean }[];
  feed: GlindaEvent[];
};

const changesHolder = (e: GlindaEvent) => e.type !== "note" && e.holders.length > 0;

export function holdersAt(events: GlindaEvent[], at: Date): { holders: string[]; since: string | null } {
  let holders: string[] = [];
  let since: string | null = null;
  for (const e of events) {
    if (new Date(e.occurredAt) > at) break;
    if (changesHolder(e)) {
      holders = e.holders;
      since = e.occurredAt;
    }
  }
  return { holders, since };
}

export function summarizeMonth(events: GlindaEvent[], key: string, now: Date): MonthSummary {
  const { start, end } = monthBounds(key);
  const isCurrent = monthKey(now) === key;
  const inMonth = events.filter((e) => {
    const t = new Date(e.occurredAt);
    return t >= start && t <= end;
  });
  const stop = isCurrent ? now : end;

  // Whoever had her going into the month starts the chain.
  const carried = holdersAt(events, new Date(start.getTime() - 1));
  const custody: CustodySpan[] = [];
  let cur: { holders: string[]; from: Date } | null = carried.holders.length
    ? { holders: carried.holders, from: start }
    : null;
  for (const e of inMonth) {
    if (!changesHolder(e)) continue;
    const t = new Date(e.occurredAt);
    if (cur) custody.push({ holders: cur.holders, from: cur.from.toISOString(), to: e.occurredAt, ms: t.getTime() - cur.from.getTime() });
    cur = { holders: e.holders, from: t };
  }
  if (cur && cur.from <= stop) {
    custody.push({
      holders: cur.holders,
      from: cur.from.toISOString(),
      to: isCurrent ? null : end.toISOString(),
      ms: stop.getTime() - cur.from.getTime(),
    });
  }
  // Drop zero-length spans (an event exactly at month start replacing the carry-over).
  const chain = custody.filter((c) => c.ms > 0 || c.to === null);

  const totalsMap = new Map<string, number>();
  for (const c of chain) for (const h of c.holders) totalsMap.set(h, (totalsMap.get(h) ?? 0) + c.ms);
  const totals = [...totalsMap.entries()].map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms);

  return {
    key,
    label: monthLabel(key),
    events: inMonth,
    sightings: inMonth.filter((e) => e.type === "hide" || e.type === "tag").reverse(),
    custody: chain,
    totals,
    finalHolders: holdersAt(events, stop).holders,
    isCurrent,
  };
}

export function deriveState(events: GlindaEvent[], players: Player[], now = new Date()): GameState {
  const key = monthKey(now);
  const { overtime, end } = monthBounds(key);
  const current = summarizeMonth(events, key, now);
  const { holders, since } = holdersAt(events, now);

  // Photo deadline: the most recent hide today. Last day = within the hour.
  let photoDue: GameState["photoDue"] = null;
  const lastHide = [...events].reverse().find((e) => e.type === "hide" && new Date(e.occurredAt) <= now);
  if (lastHide && !lastHide.photoUrl && sameDay(new Date(lastHide.occurredAt), now)) {
    const hiddenAt = new Date(lastHide.occurredAt);
    const lastDay = monthKey(hiddenAt) === key && sameDay(hiddenAt, end);
    const due = lastDay ? new Date(hiddenAt.getTime() + 3600_000) : endOfDay(hiddenAt);
    photoDue = { hiddenAt: lastHide.occurredAt, dueAt: due.toISOString(), hiddenBy: lastHide.actor, holders: lastHide.holders };
  }

  // Archive: every earlier month that has any activity, newest first.
  const keys = new Set(events.map((e) => monthKey(new Date(e.occurredAt))));
  keys.delete(key);
  const archive = [...keys]
    .filter((k) => k < key)
    .sort()
    .reverse()
    .map((k) => {
      const s = summarizeMonth(events, k, now);
      return { key: s.key, label: s.label, finalHolders: s.finalHolders, sightingCount: s.sightings.length };
    });

  const finds = (name: string, list: GlindaEvent[]) =>
    list.filter((e) => e.type === "hide" && e.holders.includes(name)).length;
  const names = new Set(players.map((p) => p.name));
  const roster = [
    ...players,
    // Anyone who held her but isn't on the roster still shows up.
    ...[...new Set(events.flatMap((e) => e.holders))]
      .filter((n) => !names.has(n))
      .map((n, i) => ({ id: n, name: n, active: false, sort: 1000 + i })),
  ]
    .filter((p) => p.active || holders.includes(p.name))
    .map((p) => ({
      name: p.name,
      active: p.active,
      findsMonth: finds(p.name, current.events),
      findsAll: finds(p.name, events),
      hasHer: holders.includes(p.name),
    }));

  return {
    now: now.toISOString(),
    month: key,
    monthLabel: current.label,
    overtimeAt: overtime.toISOString(),
    monthEndAt: end.toISOString(),
    inOvertime: now >= overtime && now <= end,
    holders,
    holderSince: since,
    lastChange: [...events].reverse().find((e) => changesHolder(e) && new Date(e.occurredAt) <= now) ?? null,
    lastPhoto: [...events].reverse().find((e) => e.photoUrl && new Date(e.occurredAt) <= now) ?? null,
    photoDue,
    current,
    archive,
    roster,
    feed: [...events].reverse().slice(0, 30),
  };
}

