"use client";
import type { GlindaEvent } from "../types";
import type { MonthSummary } from "../derive";
import { Avatar, GlindaMark, names } from "./bits";
import { fmtDateTime, fmtDuration } from "@/lib/time";

export function Sightings({ events }: { events: GlindaEvent[] }) {
  if (events.length === 0) return <p className="text-muted">No sightings yet this month. She&apos;s out there.</p>;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {events.map((e) => (
        <figure key={e.id} className="panel overflow-hidden">
          <div className="relative aspect-[4/5] bg-panel-2">
            {e.photoUrl ? (
              <a href={e.photoUrl} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.photoUrl} alt={`Glinda in ${names(e.holders)}'s things`} className="h-full w-full object-cover" loading="lazy" />
              </a>
            ) : (
              <div className="grid h-full place-items-center">
                <GlindaMark className="h-20 w-20 opacity-50" />
                <span className="kicker absolute bottom-3">Photo pending</span>
              </div>
            )}
            {e.type === "tag" && <span className="absolute top-2 left-2 rounded bg-pink px-1.5 py-0.5 text-[10px] font-bold text-paper">OVERTIME TAG</span>}
          </div>
          <figcaption className="p-3">
            <div className="truncate font-semibold">{names(e.holders)}</div>
            <div className="kicker mt-0.5 truncate">{e.type === "tag" ? "Tagged" : "Hidden"} by {e.actor ?? "unknown"}</div>
            {e.location && <div className="mt-1 truncate text-sm text-muted">{e.location}</div>}
            <div className="num mt-1 text-[11px] text-muted">{fmtDateTime(e.occurredAt).toUpperCase()}</div>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function Custody({ summary, now }: { summary: MonthSummary; now: number }) {
  if (summary.custody.length === 0) return <p className="text-muted">Nobody has held her this month yet.</p>;
  const max = Math.max(...summary.totals.map((t) => t.ms), 1);
  const parade = summary.events.filter((e) => e.type === "parade" && e.photoUrl);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <ol className="space-y-2">
        {summary.custody.map((c, i) => {
          const live = c.to === null;
          const ms = live ? (now ? now - new Date(c.from).getTime() : c.ms) : c.ms;
          return (
            <li key={i} className={`panel flex items-center gap-3 p-3 ${live ? "glow" : ""}`}>
              <span className="num w-6 text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
              {c.photoUrl ? (
                <a href={c.photoUrl} target="_blank" rel="noreferrer" className="shrink-0" aria-label={`Where ${names(c.holders)} found her`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.photoUrl} alt="" className="h-11 w-11 rounded-sm object-cover" loading="lazy" />
                </a>
              ) : (
                <Avatar name={c.holders[0]} size={34} hot={live} />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{names(c.holders)}</div>
                {c.photoUrl && <div className="text-[11px] text-muted">Photo: where {names(c.holders)} found her</div>}
                <div className="num text-[11px] text-muted">
                  {fmtDateTime(c.from).toUpperCase()} → {live ? "NOW" : fmtDateTime(c.to!).toUpperCase()}
                </div>
              </div>
              <div className="text-right">
                <div className="num font-semibold">{fmtDuration(ms)}</div>
                {live && <div className="text-[10px] font-bold tracking-widest text-pink">HAS HER NOW</div>}
              </div>
            </li>
          );
        })}
        {parade.length > 0 && (
          <li className="panel p-3">
            <div className="flex items-center gap-3">
              <span className="num w-6 text-xs text-muted">{String(summary.custody.length + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{names(summary.finalHolders)} on parade</div>
                <div className="num text-[11px] text-muted">GRACE PERIOD · {parade.length} PHOTO{parade.length === 1 ? "" : "S"}</div>
              </div>
            </div>
            <div className="mt-2 flex gap-2 overflow-x-auto pl-9">
              {parade.map((e) => (
                <a key={e.id} href={e.photoUrl!} target="_blank" rel="noreferrer" className="shrink-0" title={e.actor ? `by ${e.actor}` : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.photoUrl!} alt={`Parade photo${e.actor ? ` by ${e.actor}` : ""}`} className="h-16 w-16 rounded-sm object-cover" loading="lazy" />
                </a>
              ))}
            </div>
          </li>
        )}
      </ol>
      <div className="panel h-fit p-4">
        <div className="kicker mb-3">Total time held</div>
        <ul className="space-y-3">
          {summary.totals.map((t) => (
            <li key={t.name}>
              <div className="flex justify-between text-sm">
                <span>{t.name}</span>
                <span className="num text-muted">{fmtDuration(t.ms)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-panel-2">
                <div className="h-full rounded bg-pink" style={{ width: `${Math.max(3, (t.ms / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Notes({ events }: { events: GlindaEvent[] }) {
  const notes = events.filter((e) => e.type === "note" || e.type === "set");
  if (notes.length === 0) return null;
  return (
    <ul className="space-y-2">
      {[...notes].reverse().map((n) => (
        <li key={n.id} className="panel p-3 text-sm">
          <div className="kicker">{fmtDateTime(n.occurredAt)} · {n.type === "set" ? `Holder set to ${names(n.holders)}` : "GM note"}</div>
          {n.note && <div className="mt-1">{n.note}</div>}
        </li>
      ))}
    </ul>
  );
}
