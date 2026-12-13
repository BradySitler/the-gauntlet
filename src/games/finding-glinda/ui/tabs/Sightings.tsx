"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { useGame } from "../GameProvider";
import { GlindaMark, names } from "../bits";
import { Sheet } from "../props";
import type { GlindaEvent } from "../../types";
import type { MonthSummary } from "../../derive";
import { fmtDateTime, fmtDuration } from "@/lib/time";

const TILT = [-1.5, 1, -0.5, 1.5, -1, 0.5];

/** Sightings tab: each find sealed in an evidence bag on the blotter, with the custody log on a clipboard. */
export default function SightingsTab() {
  const { state, now } = useGame();
  if (!state) return null;
  return <EvidenceDesk summary={state.current} now={now} title={`Evidence · ${state.monthLabel}`} />;
}

/** Shared with the closed case files. */
export function EvidenceDesk({ summary, now, title, order = 0 }: { summary: MonthSummary; now: number; title: string; order?: number }) {
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<GlindaEvent | null>(null);
  const count = summary.sightings.length;

  // Bags drop onto the blotter (newest lands last, on top), the clipboard slides in, the log types itself, then the newest bag is stamped.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .from([...root.current!.querySelectorAll("[data-bag]")].reverse(), { y: -40, scale: 1.08, autoAlpha: 0, duration: 0.3, stagger: 0.12, ease: "power3.in" })
          .from("[data-clipboard]", { x: () => window.innerWidth * 0.6, rotation: 6, duration: 0.55, ease: "power3.out" })
          .from("[data-logline]", { clipPath: "inset(0 100% 0 0)", duration: 0.35, stagger: 0.15, ease: "steps(14)" });
        if (count) tl.fromTo("[data-evstamp]", { scale: 2.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 0.9, duration: 0.25, ease: "power4.in" });
        return enqueue(tl, order);
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [count] },
  );

  return (
    <main ref={root} className="mx-auto grid w-full max-w-6xl items-start gap-6 px-3 py-5 pb-10 sm:px-6 lg:grid-cols-[1.5fr_1fr]">
      <section aria-label="Sightings">
        <h1 className="font-type mb-4 w-fit rotate-[-1deg] bg-paper px-3 py-0.5 text-lg tracking-[0.2em] text-ink uppercase shadow-md sm:text-xl">{title}</h1>
        {count === 0 ? (
          <p className="font-type text-muted">No evidence bagged yet. She&apos;s out there.</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {summary.sightings.map((e, i) => (
              <Bag key={e.id} e={e} tilt={TILT[i % TILT.length]} stamp={i === 0} onOpen={() => setOpen(e)} />
            ))}
          </div>
        )}
      </section>
      <CustodyLog summary={summary} now={now} />

      {open && (
        <Sheet label="Evidence photo" onClose={() => setOpen(null)}>
          <OpenBag e={open} />
        </Sheet>
      )}
    </main>
  );
}

function Label({ e }: { e: GlindaEvent }) {
  return (
    <div className="paper font-type px-2.5 py-1.5 text-[12px] leading-snug !shadow-none">
      <div className="flex justify-between gap-2 border-b border-ink/20 pb-0.5 text-[10px] tracking-[0.2em] text-ink/60">
        <span>EVIDENCE</span>
        <span>{e.type === "tag" ? "OVERTIME TAG" : "SIGHTING"}</span>
      </div>
      <div className="mt-1 truncate">In: {names(e.holders)}</div>
      <div className="truncate">{e.type === "tag" ? "Tagged" : "Bagged"} by: {e.actor ?? "unknown"}</div>
      {e.location && <div className="truncate">Where: {e.location}</div>}
      <div className="num text-[11px] text-ink/70">{fmtDateTime(e.occurredAt).toUpperCase()}</div>
    </div>
  );
}

function Bag({ e, tilt, stamp, onOpen }: { e: GlindaEvent; tilt: number; stamp: boolean; onOpen: () => void }) {
  return (
    <button type="button" data-bag onClick={onOpen} className="bag block w-full p-2 pt-4 text-left transition-transform hover:-translate-y-1" style={{ rotate: `${tilt}deg` }} aria-label={`Open evidence: ${names(e.holders)}`}>
      {/* Red zip seal across the top of the bag */}
      <span aria-hidden className="absolute inset-x-2 top-1.5 h-1.5 rounded-sm bg-[#a3212b]/85" />
      <div className="relative overflow-hidden bg-[#1a1016]">
        {e.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={e.photoUrl} alt={`Glinda in ${names(e.holders)}'s things`} loading="lazy" className="block max-h-[70svh] w-full object-contain sm:aspect-[4/5] sm:max-h-none sm:object-cover" />
        ) : (
          <div className="grid aspect-[4/5] place-items-center">
            <GlindaMark className="h-20 w-20 opacity-50" />
            <span className="kicker absolute bottom-3">Photo pending</span>
          </div>
        )}
      </div>
      <div className="relative mt-2">
        <Label e={e} />
        {stamp && <span data-evstamp className="stamp pointer-events-none absolute right-2 -bottom-2 rotate-[-10deg] bg-[#1a1016]/60 text-xs">Newest</span>}
      </div>
    </button>
  );
}

function OpenBag({ e }: { e: GlindaEvent }) {
  const ref = useRef<HTMLDivElement>(null);
  // The seal peels open, then the photo slides out of the bag.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline({ delay: 0.35 })
          .to("[data-seal]", { scaleX: 0, transformOrigin: "100% 50%", duration: 0.4, ease: "power2.in" })
          .from("[data-out]", { y: 40, autoAlpha: 0, duration: 0.45 });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref}>
      <span data-seal aria-hidden className="mb-3 block h-2 rounded-sm bg-[#a3212b]" />
      <div data-out>
        {e.photoUrl ? (
          <a href={e.photoUrl} target="_blank" rel="noreferrer" aria-label="Open the full photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.photoUrl} alt={`Glinda in ${names(e.holders)}'s things`} className="mx-auto block max-h-[70svh] w-auto max-w-full object-contain shadow-lg" />
          </a>
        ) : (
          <GlindaMark className="mx-auto h-32 w-32 opacity-60" />
        )}
        <div className="mt-4">
          <Label e={e} />
        </div>
      </div>
    </div>
  );
}

/** The chain of custody, typed on a form on a clipboard, each line signed in plum ink. */
export function CustodyLog({ summary, now }: { summary: MonthSummary; now: number }) {
  const parade = summary.events.filter((e) => e.type === "parade" && e.photoUrl);
  const notes = summary.events.filter((e) => e.type === "note" || e.type === "set");
  return (
    <aside data-clipboard className="kraft relative rounded-lg p-3 pt-9 shadow-[0_24px_40px_-16px_rgba(0,0,0,.95)] sm:p-4 sm:pt-10 lg:sticky lg:top-16">
      {/* The steel clip */}
      <span aria-hidden className="absolute top-2 left-1/2 h-7 w-28 -translate-x-1/2 rounded-md bg-gradient-to-b from-[#d6d3ce] via-[#9b9893] to-[#6a6864] shadow-[0_3px_5px_rgba(0,0,0,.5)]" />
      <div className="paper px-3 py-4 sm:px-4">
        <div className="font-type border-b-2 border-ink/70 pb-1 text-center text-sm tracking-[0.25em] uppercase">Chain of custody</div>
        {summary.custody.length === 0 ? (
          <p className="font-type mt-3 text-sm text-ink/70">Nobody has held her yet.</p>
        ) : (
          <ol className="mt-2">
            {summary.custody.map((c, i) => {
              const live = c.to === null;
              const ms = live ? (now ? now - new Date(c.from).getTime() : c.ms) : c.ms;
              return (
                <li key={i} data-logline className="font-type grid grid-cols-[1.6rem_1fr_auto] items-baseline gap-x-2 border-b border-dashed border-ink/25 py-1.5 text-[13px]">
                  <span className="text-ink/50">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] text-[#572649] italic">{names(c.holders)}</span>
                    <span className="num block text-[10.5px] text-ink/60">
                      {fmtDateTime(c.from).toUpperCase()} → {live ? "NOW" : fmtDateTime(c.to!).toUpperCase()}
                    </span>
                    {c.photoUrl && (
                      <a href={c.photoUrl} target="_blank" rel="noreferrer" className="text-[11px] text-ink/70 underline">
                        photo on file
                      </a>
                    )}
                  </span>
                  <span className="num text-right">
                    {fmtDuration(ms)}
                    {live && <span className="block text-[9px] tracking-widest text-[#572649]">HAS HER</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {summary.totals.length > 0 && (
          <div className="mt-4">
            <div className="font-type text-xs tracking-[0.2em] text-ink/60 uppercase">Total time held</div>
            <ul className="mt-1 space-y-1">
              {summary.totals.map((t) => (
                <li key={t.name} data-logline className="font-type flex justify-between text-[13px]">
                  <span>{t.name}</span>
                  <span className="num text-ink/70">{fmtDuration(t.ms)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {parade.length > 0 && (
          <div className="mt-4">
            <div className="font-type text-xs tracking-[0.2em] text-ink/60 uppercase">{names(summary.finalHolders)} on parade</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {parade.map((e, i) => (
                <a key={e.id} href={e.photoUrl!} target="_blank" rel="noreferrer" className="bg-white p-1 pb-3 shadow" style={{ rotate: `${TILT[i % TILT.length] * 2}deg` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.photoUrl!} alt={`Parade photo${e.actor ? ` by ${e.actor}` : ""}`} className="h-16 w-16 object-cover" loading="lazy" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {notes.length > 0 && (
        <div className="paper mt-3 rotate-[0.8deg] px-3 py-3 sm:px-4">
          <div className="font-type text-xs tracking-[0.2em] text-ink/60 uppercase">Memo from the Game Master</div>
          <ul className="mt-1 space-y-2">
            {[...notes].reverse().map((n) => (
              <li key={n.id} className="text-[13px]">
                <div className="num text-[10.5px] text-ink/60">
                  {fmtDateTime(n.occurredAt).toUpperCase()} · {n.type === "set" ? `Holder set to ${names(n.holders)}` : "Note"}
                </div>
                {n.note && <div>{n.note}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
