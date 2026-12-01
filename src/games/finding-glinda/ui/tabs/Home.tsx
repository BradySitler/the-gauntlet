"use client";
import { useRef } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { useGame } from "../GameProvider";
import { GlindaMark, names } from "../bits";
import { fmtDateTime, fmtDuration } from "@/lib/time";
import type { GameState } from "../../derive";

export default function Home() {
  const { state, now, error } = useGame();
  const root = useRef<HTMLDivElement>(null);
  const ready = !!state;

  // Entrance: files slide onto the desk, then the timeline cards deal in.
  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline()
          .from("[data-file]", { x: -40, autoAlpha: 0, rotation: -1.5, duration: 0.7, ease: "power3.out" })
          .from("[data-exhibit]", { y: -60, autoAlpha: 0, rotation: -9, duration: 0.9, ease: "back.out(1.3)" }, "-=0.45")
          .from("[data-card]", { y: 24, autoAlpha: 0, rotation: () => gsap.utils.random(-3, 3), stagger: 0.08, duration: 0.5 }, "-=0.6");
        gsap.to("[data-float]", { y: -8, rotation: 2, duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: -1 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  return (
    <main
      ref={root}
      className="mx-auto grid h-[calc(100dvh-86px)] min-h-[550px] w-full max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-5 md:min-h-[540px] md:grid-cols-[1fr_1.1fr] md:grid-rows-[auto_1fr] md:gap-6"
    >
      <SubjectFile state={state} now={now} offline={!!error} />
      <Exhibit state={state} />
      <Timeline state={state} now={now} />
    </main>
  );
}

/* ---------------- The subject file: who has Glinda ---------------- */

function stampText(s: GameState | null, offline: boolean) {
  if (offline) return "No signal";
  if (!s) return "Pending";
  if (s.holders.length === 0) return "Unassigned";
  if (s.inOvertime) return "Overtime";
  if (s.photoDue) return "Photo owed";
  return "Active";
}

function transfer(s: GameState) {
  const e = s.lastChange;
  if (!e) return "—";
  if (e.type === "hide") return `Hidden by ${e.actor ?? "unknown"}${e.location ? `, ${e.location.toLowerCase()}` : ""}`;
  if (e.type === "tag") return `Tagged by ${e.actor ?? "unknown"} (Overtime)`;
  return e.note ? `GM ruling: ${e.note}` : "Assigned by the Game Master";
}

function SubjectFile({ state, now, offline }: { state: GameState | null; now: number; offline: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const holder = state ? names(state.holders) : "";
  const stamp = stampText(state, offline);

  // The custodian's name is typed out letter by letter whenever it changes.
  useGSAP(
    () => {
      if (!holder) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline()
          .from("[data-char]", { autoAlpha: 0, duration: 0.01, stagger: 0.07, ease: "none" })
          .fromTo("[data-caret]", { autoAlpha: 1 }, { autoAlpha: 0, repeat: 5, yoyo: true, duration: 0.35, ease: "steps(1)" });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [holder], revertOnUpdate: true },
  );

  // Rubber stamp slams down when the status changes.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline({ delay: 0.5 })
          .fromTo("[data-stamp]", { scale: 2.6, autoAlpha: 0, rotation: -4 }, { scale: 1, autoAlpha: 0.9, rotation: -12, duration: 0.28, ease: "power4.in" })
          .to(ref.current, { x: 2, duration: 0.05, repeat: 3, yoyo: true, ease: "none", clearProps: "x" });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [stamp], revertOnUpdate: true },
  );

  const held = state?.holderSince && now ? now - new Date(state.holderSince).getTime() : null;
  const caseNo = state ? `${state.month.replace("-", "")}-GL` : "------";

  return (
    <section ref={ref} data-file className="folder relative mt-3 p-4 pt-5 sm:p-6 sm:pt-7" aria-live="polite">
      <div className="absolute -top-3 left-0 rounded-t-md border border-b-0 border-[#4a2c43] bg-[#2a1725] px-3 py-0.5">
        <span className="kicker !text-pink-soft">Case No. {caseNo}</span>
      </div>
      <div data-stamp className="stamp pointer-events-none absolute top-4 right-4 rotate-[-12deg] text-lg sm:text-xl">
        {stamp}
      </div>

      <div className="kicker">Subject: Glinda<span className="hidden sm:inline"> · Status report</span></div>

      <div className="mt-2 sm:mt-3">
        <div className="kicker !text-[10px]">Current custodian</div>
        <div className="typed-line flex items-end pb-1">
          <span className="font-type truncate text-[2.1rem] leading-tight text-text sm:text-5xl" aria-label={holder || "Unknown"}>
            {(holder || "Unknown").split("").map((c, i) => (
              <span key={i} data-char aria-hidden>
                {c}
              </span>
            ))}
          </span>
          <span data-caret aria-hidden className="mb-1.5 ml-0.5 inline-block h-8 w-[3px] bg-pink-soft sm:h-10" />
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:mt-4 sm:gap-y-3">
        <div>
          <dt className="kicker !text-[10px]">In custody for</dt>
          <dd className="num typed-line mt-0.5 pb-0.5 text-base font-bold sm:text-lg">{held !== null ? fmtDuration(held) : "—"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="kicker !text-[10px]">Since</dt>
          <dd className="typed-line mt-0.5 truncate pb-0.5 text-base sm:text-lg">{state?.holderSince ? fmtDateTime(state.holderSince) : "—"}</dd>
        </div>
        <div className="col-span-2 min-w-0">
          <dt className="kicker !text-[10px]">Last transfer</dt>
          <dd className="typed-line mt-0.5 truncate pb-0.5">{state ? transfer(state) : "—"}</dd>
        </div>
      </dl>
    </section>
  );
}

/* ---------------- Exhibit A: the last photo ---------------- */

function Exhibit({ state }: { state: GameState | null }) {
  const ref = useRef<HTMLElement>(null);
  const photo = state?.lastPhoto ?? null;

  // A new photo "develops": it fades up from dark like a Polaroid.
  useGSAP(
    () => {
      if (!photo) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap.fromTo(
          "[data-photo]",
          { filter: "brightness(0) sepia(1)", autoAlpha: 0.6 },
          { filter: "brightness(1) sepia(0.15)", autoAlpha: 1, duration: 2.2, ease: "power2.out", delay: 0.6 },
        );
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [photo?.id ?? ""], revertOnUpdate: true },
  );

  return (
    <section ref={ref} className="relative flex min-h-[130px] items-stretch justify-center md:col-start-2 md:row-span-2 md:row-start-1 md:min-h-0">
      <figure data-exhibit className="paper relative flex h-full w-full max-w-[540px] rotate-[-1.5deg] flex-col p-3 pb-2 sm:p-4 sm:pb-3">
        <span className="tape -top-3 left-6 rotate-[-6deg]" aria-hidden />
        <span className="tape -top-3 right-6 rotate-[5deg]" aria-hidden />
        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#1a1016]">
          {photo?.photoUrl ? (
            <a href={photo.photoUrl} target="_blank" rel="noreferrer" aria-label="Open the full photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                data-photo
                src={photo.photoUrl}
                alt={`Glinda found in ${names(photo.holders)}'s things`}
                className="absolute inset-0 h-full w-full object-cover"
                style={{ filter: "sepia(0.15)" }}
              />
            </a>
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_55%,rgba(122,52,100,.45),transparent_65%)]">
              <div data-float>
                <GlindaMark className="h-32 w-32 sm:h-44 sm:w-44" />
              </div>
            </div>
          )}
          <span className="font-type absolute top-2 left-2 bg-paper/90 px-2 py-0.5 text-xs tracking-widest text-ink">EXHIBIT A</span>
        </div>
        <figcaption className="mt-2 min-w-0 px-1">
          {photo ? (
            <>
              <div className="font-type truncate text-lg leading-tight sm:text-xl">
                {photo.type === "tag" ? `Tagged: ${names(photo.holders)}` : `Found in ${names(photo.holders)}'s things`}
              </div>
              <div className="flex justify-between gap-2 text-xs text-ink/70">
                <span className="truncate">
                  {[photo.location && photo.type !== "tag" ? photo.location : null, photo.actor ? `by ${photo.actor}` : null].filter(Boolean).join(" · ")}
                </span>
                <span className="shrink-0">{fmtDateTime(photo.occurredAt)}</span>
              </div>
            </>
          ) : (
            <div className="font-type text-base">No photographs on file. She is already in someone&apos;s bag.</div>
          )}
        </figcaption>
      </figure>
    </section>
  );
}

/* ---------------- Timeline cards ---------------- */

function split(targetIso: string, now: number) {
  const ms = Math.max(0, new Date(targetIso).getTime() - now);
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, done: ms === 0 };
}

function Timeline({ state, now }: { state: GameState | null; now: number }) {
  const due = state?.photoDue;
  return (
    <section className="grid grid-cols-3 gap-2 sm:gap-3 md:col-start-1 md:row-start-2 md:grid-cols-1 md:grid-rows-3">
      <Card
        label={state?.inOvertime ? "Overtime ends" : "Overtime in"}
        target={state?.inOvertime ? state.monthEndAt : state?.overtimeAt}
        sub={state ? (state.inOvertime ? "Tag until midnight" : fmtDateTime(state.overtimeAt)) : ""}
        now={now}
        hot={state?.inOvertime}
      />
      <Card label="Case closes" target={state?.monthEndAt} sub={state ? fmtDateTime(state.monthEndAt) : ""} now={now} />
      {due ? (
        <Card label={`Photo due · ${due.hiddenBy ?? "hider"}`} target={due.dueAt} sub={`By ${fmtDateTime(due.dueAt)}`} now={now} hot />
      ) : (
        <div data-card className="folder flex flex-col justify-between p-3 md:flex-row md:items-center md:px-5">
          <div className="contents md:block">
            <div className="kicker order-1 !text-[10px] leading-tight md:!text-xs">Photo deadline</div>
            <div className="order-4 mt-1 hidden text-[10px] leading-tight text-muted sm:block md:text-sm">Hide today, send by 11:59 PM</div>
          </div>
          <div className="font-type order-2 mt-1 text-base leading-tight text-pink-soft md:text-2xl">None owed</div>
        </div>
      )}
    </section>
  );
}

function Card({ label, target, sub, now, hot }: { label: string; target?: string; sub: string; now: number; hot?: boolean }) {
  const t = target && now ? split(target, now) : null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const big = t ? (t.d > 0 ? `${t.d}d ${pad(t.h)}h` : `${pad(t.h)}:${pad(t.m)}`) : "--";
  const small = t ? (t.d > 0 ? `${pad(t.m)}m ${pad(t.s)}s` : `${pad(t.s)}s`) : "";
  return (
    <div data-card className={`folder flex flex-col justify-between p-3 md:flex-row md:items-center md:px-5 ${hot ? "glow" : ""}`}>
      <div className="contents md:block md:min-w-0">
        <div className="kicker order-1 truncate !text-[10px] leading-tight md:!text-xs">{label}</div>
        <div className="order-4 mt-1 hidden truncate text-[10px] leading-tight text-muted sm:block md:text-sm">{sub}</div>
      </div>
      <div className="contents md:block md:text-right">
        <div className={`font-type order-2 mt-1 text-xl leading-none sm:text-2xl md:mt-0 md:text-5xl ${hot ? "text-pink-soft" : ""} ${t?.done ? "text-danger" : ""}`}>
          {t?.done ? "Now" : big}
        </div>
        <div className="num order-3 mt-1 text-[11px] text-muted md:text-sm">{t?.done ? "" : small}</div>
      </div>
    </div>
  );
}
