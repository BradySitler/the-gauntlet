"use client";
import { useRef } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { useGame } from "../GameProvider";
import { Avatar, GlindaMark, names } from "../bits";
import { fmtDateTime, fmtDuration, fmtLong } from "@/lib/time";
import type { GameState } from "../../derive";

export default function Home() {
  const { state, now, error } = useGame();
  const root = useRef<HTMLDivElement>(null);
  const ready = !!state;

  // Entrance: cards rise in one after another once the live data arrives.
  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline()
          .from("[data-card]", { y: 28, autoAlpha: 0, duration: 0.7, stagger: 0.09 })
          .from("[data-timer]", { y: 16, autoAlpha: 0, stagger: 0.07, duration: 0.5 }, "-=0.45");
        // Glinda floats while she waits for a photo.
        gsap.to("[data-float]", { y: -10, rotation: 3, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1 });
        // Soft breathing glow around the status card.
        gsap.to("[data-glow]", { autoAlpha: 0.35, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  return (
    <main ref={root} className="mx-auto grid h-[calc(100dvh-90px)] min-h-[540px] w-full max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-5 md:min-h-[520px] md:grid-cols-[1fr_1.15fr] md:grid-rows-[auto_1fr]">
      <StatusCard state={state} now={now} offline={!!error} />
      <PhotoCard state={state} />
      <Timers state={state} now={now} />
    </main>
  );
}

/* ---------------- Glinda's status ---------------- */

function statusLabel(s: GameState | null) {
  if (!s) return "Locating…";
  if (s.holders.length === 0) return "Not in play yet";
  if (s.inOvertime) return "Overtime · tags are live";
  if (s.photoDue) return "Freshly hidden · photo owed";
  return "In someone's things";
}

function howShe(s: GameState) {
  const e = s.lastChange;
  if (!e) return null;
  if (e.type === "hide") return `Hidden by ${e.actor ?? "someone"}${e.location ? ` · ${e.location}` : ""}`;
  if (e.type === "tag") return `Tagged by ${e.actor ?? "someone"} in Overtime`;
  return e.note ? `GM: ${e.note}` : "Set by the Game Master";
}

function StatusCard({ state, now, offline }: { state: GameState | null; now: number; offline: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const key = state?.holders.join("|") ?? "";

  // When Glinda changes hands, the old name slides out and the new one slides up.
  useGSAP(
    () => {
      if (!key) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap.fromTo("[data-name]", { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7, ease: "back.out(1.4)" });
        gsap.fromTo("[data-avatar]", { scale: 0.4, rotation: -20 }, { scale: 1, rotation: 0, duration: 0.8, ease: "elastic.out(1, 0.55)" });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [key], revertOnUpdate: true },
  );

  const held = state?.holderSince && now ? now - new Date(state.holderSince).getTime() : null;

  return (
    <section ref={ref} data-card className="panel relative overflow-hidden p-4 sm:p-5 md:row-span-1" aria-live="polite">
      <div data-glow aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-pink opacity-20 blur-3xl" />
      <div className="relative flex items-center gap-2">
        <span className="live-dot" />
        <span className="kicker">Glinda&apos;s status</span>
        <span className="ml-auto rounded-full border border-pink-deep bg-pink/15 px-2.5 py-0.5 text-[11px] font-semibold text-pink-soft">{offline ? "Reconnecting…" : statusLabel(state)}</span>
      </div>

      <div className="relative mt-3 flex items-center gap-4">
        <div data-avatar>
          <Avatar name={state?.holders[0] ?? "?"} size={60} hot />
        </div>
        <div className="min-w-0">
          <div className="kicker">She&apos;s with</div>
          <div className="overflow-hidden">
            <div data-name className="truncate text-4xl leading-tight font-black tracking-tight sm:text-5xl">
              {state ? names(state.holders) : "…"}
            </div>
          </div>
        </div>
        <span className="ml-auto self-start text-2xl text-gold" aria-hidden>♛</span>
      </div>

      {state && state.holders.length > 0 && (
        <dl className="relative mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
          <div>
            <dt className="kicker">Held for</dt>
            <dd className="num mt-0.5 text-lg font-semibold">{held !== null ? fmtDuration(held) : "—"}</dd>
          </div>
          <div className="min-w-0">
            <dt className="kicker">Since</dt>
            <dd className="mt-0.5 truncate">{state.holderSince ? fmtDateTime(state.holderSince) : "—"}</dd>
          </div>
          {howShe(state) && <dd className="col-span-2 truncate text-muted">{howShe(state)}</dd>}
        </dl>
      )}
    </section>
  );
}

/* ---------------- Last photo ---------------- */

function PhotoCard({ state }: { state: GameState | null }) {
  const ref = useRef<HTMLElement>(null);
  const photo = state?.lastPhoto ?? null;

  // New photo: wipe it in from the top with a slow settle.
  useGSAP(
    () => {
      if (!photo) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline()
          .fromTo("[data-photo]", { clipPath: "inset(0% 0% 100% 0%)", scale: 1.12 }, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 1.1, ease: "power4.out" })
          .from("[data-caption] > *", { y: 12, autoAlpha: 0, stagger: 0.06, duration: 0.4 }, "-=0.6");
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [photo?.id ?? ""], revertOnUpdate: true },
  );

  return (
    <section
      ref={ref}
      data-card
      className="panel scanlines relative min-h-[150px] overflow-hidden md:col-start-2 md:row-span-2 md:row-start-1 md:min-h-0"
      style={{ boxShadow: "0 0 60px -24px rgba(224,37,122,.7)" }}
    >
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1">
        <span className="live-dot" />
        <span className="kicker !text-text">Last photo sent</span>
      </div>
      {photo?.photoUrl ? (
        <a href={photo.photoUrl} target="_blank" rel="noreferrer" className="absolute inset-0" aria-label="Open the full photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-photo src={photo.photoUrl} alt={`Glinda found in ${names(photo.holders)}'s things`} className="h-full w-full object-cover" />
        </a>
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_55%,rgba(224,37,122,.35),transparent_60%)]">
          <div data-float>
            <GlindaMark className="h-40 w-40 drop-shadow-[0_0_30px_rgba(224,37,122,.6)] sm:h-52 sm:w-52" />
          </div>
        </div>
      )}
      <div data-caption className="pointer-events-none absolute right-0 bottom-0 left-0 z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-10">
        {photo ? (
          <>
            <div className="text-lg font-bold">
              {photo.type === "tag" ? `Tagged: ${names(photo.holders)}` : `Found in ${names(photo.holders)}'s things`}
            </div>
            <div className="text-sm text-muted">
              {[photo.location && photo.type !== "tag" ? photo.location : null, photo.actor ? `by ${photo.actor}` : null].filter(Boolean).join(" · ")}
            </div>
            <div className="kicker mt-1 !text-pink-soft">{fmtLong(photo.occurredAt)}</div>
          </>
        ) : (
          <div className="kicker !text-text">No photos yet · she is already in someone&apos;s bag</div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Time trackers ---------------- */

function split(targetIso: string, now: number) {
  const ms = Math.max(0, new Date(targetIso).getTime() - now);
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, done: ms === 0 };
}

function Timers({ state, now }: { state: GameState | null; now: number }) {
  const due = state?.photoDue;
  return (
    <section data-card className="grid grid-cols-3 gap-2 sm:gap-3 md:col-start-1 md:row-start-2 md:grid-cols-1 md:grid-rows-3">
      <Timer
        label={state?.inOvertime ? "Overtime is live" : "Overtime in"}
        target={state?.inOvertime ? state.monthEndAt : state?.overtimeAt}
        sub={state ? (state.inOvertime ? "Tag until midnight" : fmtDateTime(state.overtimeAt)) : ""}
        now={now}
        hot={state?.inOvertime}
      />
      <Timer label="Month ends" target={state?.monthEndAt} sub={state ? fmtDateTime(state.monthEndAt) : ""} now={now} />
      {due ? (
        <Timer label={`Photo from ${due.hiddenBy ?? "hider"}`} target={due.dueAt} sub={`Due ${fmtDateTime(due.dueAt)}`} now={now} hot />
      ) : (
        <div data-timer className="panel flex flex-col justify-between p-3 md:flex-row md:items-center md:px-5">
          <div className="contents md:block">
            <div className="kicker order-1 !text-[10px] leading-tight md:!text-xs">Photo deadline</div>
            <div className="order-4 mt-1 text-[10px] leading-tight text-muted md:text-sm">Hide today, send by 11:59 PM</div>
          </div>
          <div className="order-2 mt-1 text-sm font-semibold text-pink-soft md:text-2xl">None owed</div>
        </div>
      )}
    </section>
  );
}

function Timer({ label, target, sub, now, hot }: { label: string; target?: string; sub: string; now: number; hot?: boolean }) {
  const t = target && now ? split(target, now) : null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const big = t ? (t.d > 0 ? `${t.d}d ${pad(t.h)}h` : `${pad(t.h)}:${pad(t.m)}`) : "--";
  const small = t ? (t.d > 0 ? `${pad(t.m)}m ${pad(t.s)}s` : `${pad(t.s)}s`) : "";
  return (
    <div data-timer className={`panel flex flex-col justify-between p-3 md:flex-row md:items-center md:px-5 ${hot ? "glow" : ""}`}>
      <div className="contents md:block md:min-w-0">
        <div className="kicker order-1 truncate !text-[10px] leading-tight md:!text-xs">{label}</div>
        <div className="order-4 mt-1 truncate text-[10px] leading-tight text-muted md:text-sm">{sub}</div>
      </div>
      <div className="contents md:block md:text-right">
        <div className={`num order-2 mt-1 text-xl leading-none font-bold sm:text-2xl md:mt-0 md:text-5xl ${hot ? "text-pink-soft" : ""} ${t?.done ? "text-danger" : ""}`}>
          {t?.done ? "Now" : big}
        </div>
        <div className="num order-3 mt-1 text-[11px] text-muted md:text-sm">{t?.done ? "" : small}</div>
      </div>
    </div>
  );
}
