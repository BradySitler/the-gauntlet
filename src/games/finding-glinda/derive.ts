import type { GlindaEvent, Player, Round } from "./types";
import { daysInMonth, endOfDay, monthKey, monthLabel, parseMonthKey, sameDay, zonedParts, zonedTime } from "@/lib/time";

/** Shown in place of whoever has Glinda while that's still a secret. */
export const UNKNOWN = "Unknown";

export type CustodySpan = {
  holders: string[];
  from: string;
  to: string | null; // null = still has her
  ms: number;
  /** Photo from the hide that ended this span: where this holder found her. */
  photoUrl: string | null;
};

export type RoundSummary = {
  key: string;
  label: string;
  round: Round;
  events: GlindaEvent[];
  sightings: GlindaEvent[];
  custody: CustodySpan[];
  totals: { name: string; ms: number }[];
  finalHolders: string[];
  isCurrent: boolean;
};

/** Kept for older imports. */
export type MonthSummary = RoundSummary;

export type Phase = "upcoming" | "active" | "overtime" | "grace" | "idle";

export type GameState = {
  now: string;
  phase: Phase;
  month: string;
  monthLabel: string;
  startsAt: string;
  overtimeAt: string;
  monthEndAt: string;
  graceEndsAt: string;
  inOvertime: boolean;
  /** Current holder(s). [UNKNOWN] while it's a secret. */
  holders: string[];
  holderSince: string | null;
  /** True while the current holder is hidden from players. */
  secret: boolean;
  /** Who had her last that we can name (the hider, while the holder is secret). */
  lastSeenWith: string | null;
  /** The entry that gave her to the current holder (who hid her, where). */
  lastChange: GlindaEvent | null;
  /** The most recent entry with a photo (parade photos excluded). */
  lastPhoto: GlindaEvent | null;
  /** During the grace period: the newest parade photo of the final holder. */
  paradePhoto: GlindaEvent | null;
  /** The countdown in the third timer: daily photo deadline, or the grace period after a game ends. */
  deadline: { label: "Photo due" | "Grace Period"; dueAt: string } | null;
  current: RoundSummary;
  archive: { key: string; label: string; finalHolders: string[]; sightingCount: number }[];
  roster: { name: string; active: boolean; findsMonth: number; findsAll: number; hasHer: boolean }[];
};

const changesHolder = (e: GlindaEvent) => e.type !== "note" && e.holders.length > 0;
const t = (iso: string) => new Date(iso).getTime();

export function holdersAt(events: GlindaEvent[], at: Date): { holders: string[]; since: string | null; event: GlindaEvent | null } {
  let holders: string[] = [];
  let since: string | null = null;
  let event: GlindaEvent | null = null;
  for (const e of events) {
    if (new Date(e.occurredAt) > at) break;
    if (changesHolder(e)) {
      holders = e.holders;
      since = e.occurredAt;
      event = e;
    }
  }
  return { holders, since, event };
}

/* ---------------- rounds ---------------- */

/** The default game for a calendar month: Overtime 7 PM on the last day, grace period to the end of the next day. */
export function defaultRound(key: string): Round {
  const { year, month } = parseMonthKey(key);
  const last = daysInMonth(year, month);
  const end = zonedTime(year, month, last, 23, 59, 59);
  const next = zonedParts(new Date(end.getTime() + 2000));
  return {
    id: key,
    name: monthLabel(key),
    startsAt: zonedTime(year, month, 1, 0, 0, 0).toISOString(),
    overtimeAt: zonedTime(year, month, last, 19, 0, 0).toISOString(),
    endsAt: end.toISOString(),
    graceEndsAt: zonedTime(next.year, next.month, next.day, 23, 59, 59).toISOString(),
    stored: false,
  };
}

/** GM-created games, plus a calendar-month game for any month with activity that no GM game covers. */
export function effectiveRounds(stored: Round[], events: GlindaEvent[], now: Date): Round[] {
  const rounds = [...stored];
  const months = new Set(events.map((e) => monthKey(new Date(e.occurredAt))));
  months.add(monthKey(now));
  for (const key of [...months].sort()) {
    const d = defaultRound(key);
    // The month's game picks up after the previous game's grace period, so grace always shows and a new round always follows.
    let start = t(d.startsAt);
    let blocked = false;
    for (const r of [...rounds].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
      if (t(r.startsAt) > t(d.endsAt) || t(r.graceEndsAt) < start) continue;
      if (t(r.startsAt) <= start) start = Math.max(start, t(r.graceEndsAt) + 1000);
      else blocked = true; // a GM game starts later this month; leave the gap alone
    }
    if (!blocked && start < t(d.overtimeAt)) rounds.push({ ...d, startsAt: new Date(start).toISOString() });
  }
  return rounds.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

function pickCurrent(rounds: Round[], now: Date): { round: Round; phase: Phase } {
  const n = now.getTime();
  const live = rounds.filter((r) => t(r.startsAt) <= n && n <= t(r.graceEndsAt)).pop();
  if (live) {
    const phase: Phase = n > t(live.endsAt) ? "grace" : n >= t(live.overtimeAt) ? "overtime" : "active";
    return { round: live, phase };
  }
  const next = rounds.find((r) => t(r.startsAt) > n);
  if (next) return { round: next, phase: "upcoming" };
  return { round: rounds[rounds.length - 1], phase: "idle" };
}

/* ---------------- secrecy ---------------- */

/**
 * Hides whose things Glinda is in. While a game is running, the newest hide's holder is replaced
 * with UNKNOWN. It's revealed once that person hides her (the next entry), she's tagged or set by
 * the GM, or the game ends. Hide spots and notes are always removed for players.
 */
export function maskEvents(rawEvents: GlindaEvent[], rounds: Round[], now: Date): GlindaEvent[] {
  // Where she was hidden (spot + note) is for the GM only.
  const events = rawEvents.map((e) => (e.type === "hide" ? { ...e, location: null, note: null } : e));
  const n = now.getTime();
  const latest = [...events].reverse().find((e) => changesHolder(e) && t(e.occurredAt) <= n);
  if (!latest || latest.type !== "hide") return events;
  const round = rounds.find((r) => t(r.startsAt) <= t(latest.occurredAt) && t(latest.occurredAt) <= t(r.endsAt));
  if (!round || n > t(round.endsAt)) return events;
  return events.map((e) => (e.id === latest.id ? { ...e, holders: [UNKNOWN] } : e));
}

/* ---------------- summaries ---------------- */

export function summarizeRound(events: GlindaEvent[], round: Round, now: Date, isCurrent: boolean): RoundSummary {
  const start = new Date(round.startsAt);
  const end = new Date(round.endsAt);
  const inRound = events.filter((e) => {
    const x = t(e.occurredAt);
    return x >= start.getTime() && x <= t(round.graceEndsAt) && x <= now.getTime();
  });
  const stop = now < end ? now : end;

  // Whoever had her going into the game starts the chain.
  const carried = holdersAt(events, new Date(start.getTime() - 1));
  const custody: CustodySpan[] = [];
  let cur: { holders: string[]; from: Date } | null = carried.holders.length ? { holders: carried.holders, from: start } : null;
  for (const e of inRound) {
    if (!changesHolder(e) || new Date(e.occurredAt) > end) continue;
    const x = new Date(e.occurredAt);
    if (cur) custody.push({ holders: cur.holders, from: cur.from.toISOString(), to: e.occurredAt, ms: x.getTime() - cur.from.getTime(), photoUrl: e.type === "hide" ? e.photoUrl : null });
    cur = { holders: e.holders, from: x };
  }
  if (cur && cur.from <= stop) {
    const live = now < end && now >= start;
    custody.push({ holders: cur.holders, from: cur.from.toISOString(), to: live ? null : end.toISOString(), ms: stop.getTime() - cur.from.getTime(), photoUrl: null });
  }
  const chain = custody.filter((c) => c.ms > 0 || c.to === null);

  const totalsMap = new Map<string, number>();
  for (const c of chain) for (const h of c.holders) totalsMap.set(h, (totalsMap.get(h) ?? 0) + c.ms);
  const totals = [...totalsMap.entries()].map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms);

  return {
    key: round.id,
    label: round.name,
    round,
    events: inRound,
    sightings: inRound.filter((e) => e.type === "hide" || e.type === "tag").reverse(),
    custody: chain,
    totals,
    finalHolders: holdersAt(events, stop).holders,
    isCurrent,
  };
}

export function deriveState(rawEvents: GlindaEvent[], players: Player[], storedRounds: Round[], now = new Date(), opts: { reveal?: boolean } = {}): GameState {
  const rounds = effectiveRounds(storedRounds, rawEvents, now);
  const events = opts.reveal ? rawEvents : maskEvents(rawEvents, rounds, now);
  const { round, phase } = pickCurrent(rounds, now);
  const current = summarizeRound(events, round, now, true);
  const { holders, since, event: lastChange } = holdersAt(events, now);
  const secret = holders.includes(UNKNOWN);

  let deadline: GameState["deadline"] = null;
  if (phase === "grace") deadline = { label: "Grace Period", dueAt: round.graceEndsAt };
  else if (phase === "active" || phase === "overtime") {
    let due = endOfDay(now);
    // Last day of the game: the photo is due within the hour of hiding her.
    if (lastChange?.type === "hide" && sameDay(new Date(lastChange.occurredAt), new Date(round.endsAt)) && sameDay(now, new Date(round.endsAt))) {
      const hour = new Date(t(lastChange.occurredAt) + 3600_000);
      if (hour > now) due = hour;
    }
    deadline = { label: "Photo due", dueAt: due.toISOString() };
  }

  const archive = rounds
    .filter((r) => r.id !== round.id && t(r.endsAt) < now.getTime())
    .reverse()
    .map((r) => {
      const s = summarizeRound(events, r, now, false);
      return { key: r.id, label: r.name, finalHolders: s.finalHolders, sightingCount: s.sightings.length };
    });

  const finds = (name: string, list: GlindaEvent[]) => list.filter((e) => e.type === "hide" && e.holders.includes(name)).length;
  const names = new Set(players.map((p) => p.name));
  const roster = [
    ...players,
    ...[...new Set(events.flatMap((e) => e.holders))]
      .filter((n) => !names.has(n) && n !== UNKNOWN)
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
    phase,
    month: round.id,
    monthLabel: round.name,
    startsAt: round.startsAt,
    overtimeAt: round.overtimeAt,
    monthEndAt: round.endsAt,
    graceEndsAt: round.graceEndsAt,
    inOvertime: phase === "overtime",
    holders,
    holderSince: since,
    secret,
    lastSeenWith: secret ? (lastChange?.actor ?? null) : (holders[0] ?? null),
    lastChange,
    lastPhoto: [...events].reverse().find((e) => e.photoUrl && e.type !== "parade" && t(e.occurredAt) <= now.getTime()) ?? null,
    paradePhoto: phase === "grace" ? ([...events].reverse().find((e) => e.type === "parade" && t(e.occurredAt) > t(round.endsAt)) ?? null) : null,
    deadline,
    current,
    archive,
    roster,
  };
}

/** Summary for one case file, with the same secrecy rules as the live board. */
export function caseFile(rawEvents: GlindaEvent[], storedRounds: Round[], key: string, now = new Date(), opts: { reveal?: boolean } = {}) {
  const rounds = effectiveRounds(storedRounds, rawEvents, now);
  const round = rounds.find((r) => r.id === key) ?? (/^\d{4}-\d{2}$/.test(key) ? defaultRound(key) : null);
  if (!round) return null;
  const events = opts.reveal ? rawEvents : maskEvents(rawEvents, rounds, now);
  return summarizeRound(events, round, now, pickCurrent(rounds, now).round.id === key);
}
