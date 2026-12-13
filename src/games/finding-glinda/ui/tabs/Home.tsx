"use client";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { useGame } from "../GameProvider";
import { GlindaMark, names } from "../bits";
import Shuffle from "@/components/react-bits/Shuffle";
import { fmtDateTime, fmtDuration } from "@/lib/time";
import type { GameState } from "../../derive";
import { api } from "../Session";
import { shrinkPhoto } from "../shrink";
import { enqueue } from "../stage";

// Set once the photo has slammed down, so the develop can start right then.
let photoDown = false;
const PHOTO_DOWN = "glinda-photo-down";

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
        // The photo slams down first, then each file slides in from the left, top to bottom.
        const tl = gsap
          .timeline()
          .from("[data-exhibit]", { scale: 1.7, y: -40, rotation: -12, duration: 0.32, ease: "power3.in" })
          .from("[data-exhibit]", { autoAlpha: 0, duration: 0.06, ease: "none" }, "<")
          .call(() => {
            photoDown = true;
            window.dispatchEvent(new Event(PHOTO_DOWN));
          })
          .to(root.current, { x: 5, duration: 0.05, yoyo: true, repeat: 3, ease: "none" })
          .from("[data-file], [data-card]", { x: () => -window.innerWidth, rotation: -4, duration: 0.6, stagger: 0.14, ease: "power3.out" }, "+=0.05")
          .set(root.current, { clearProps: "transform" });
        gsap.to("[data-float]", { y: -8, rotation: 2, duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: -1 });
        const drop = enqueue(tl, 0);
        return () => {
          drop();
          photoDown = false;
        };
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  return (
    <>
      {/* On bigger screens the files lie on the desk, tipped away from you */}
      <div className="md:perspective-[1600px]">
        <div className="md:origin-bottom md:rotate-x-[14deg]">
          <main
            ref={root}
            style={{ visibility: ready ? undefined : "hidden" }}
            className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-4 pb-8 sm:gap-4 sm:px-6 sm:py-5 md:h-[calc(100dvh-86px)] md:pb-5 md:min-h-[540px] md:grid-cols-[1fr_1.1fr] md:grid-rows-[auto_1fr] md:gap-6"
          >
            <SubjectFile state={state} now={now} offline={!!error} />
            <Exhibit state={state} />
            <Timeline state={state} now={now} />
          </main>
        </div>
      </div>
      {state?.phase === "grace" && state.current.finalHolders.length > 0 && <FinalReveal round={state.month} holder={names(state.current.finalHolders)} />}
    </>
  );
}

/* ---------------- The subject file: who has Glinda ---------------- */

function stampText(s: GameState | null, offline: boolean) {
  if (offline) return "No signal";
  if (!s) return "Pending";
  if (s.phase === "grace" || s.phase === "idle") return "Case closed";
  if (s.phase === "upcoming") return "Pending";
  if (s.holders.length === 0) return "Unassigned";
  if (s.inOvertime) return "Overtime";
  if (s.secret) return "At large";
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
  const holder = state ? names(state.phase === "grace" ? state.current.finalHolders : state.holders) : "";
  const stamp = stampText(state, offline);
  const closed = state?.phase === "grace";

  // The custodian's name is typed out letter by letter whenever it changes.
  useGSAP(
    () => {
      if (!holder || closed) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          // Letters take no room until typed, so the cursor rides along at the end of the word.
          .from("[data-char]", { display: "none", duration: 0.01, stagger: 0.09, ease: "none" })
          .fromTo("[data-caret]", { autoAlpha: 1 }, { autoAlpha: 0, repeat: 5, yoyo: true, duration: 0.35, ease: "steps(1)" });
        return enqueue(tl, 2);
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
        const tl = gsap
          .timeline()
          .fromTo("[data-stamp]", { scale: 2.6, autoAlpha: 0, rotation: -4 }, { scale: 1, autoAlpha: 0.9, rotation: -12, duration: 0.28, ease: "power4.in" })
          .to("[data-stamp]", { x: 2, duration: 0.05, repeat: 3, yoyo: true, ease: "none" });
        return enqueue(tl, 1);
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [stamp], revertOnUpdate: true },
  );

  const held = state?.holderSince && now ? now - new Date(state.holderSince).getTime() : null;
  const caseNo = state ? (/^\d{4}-\d{2}$/.test(state.month) ? `${state.month.replace("-", "")}-GL` : state.month.slice(0, 6).toUpperCase()) : "------";

  return (
    <section ref={ref} data-file className="manila relative mt-4 p-2 sm:p-3" aria-live="polite">
      {/* Folder tab with a typed label stuck on it */}
      <div className="manila absolute -top-4 left-0 h-6 w-44 !rounded-b-none !shadow-none px-2 pt-1">
        <span className="sheet block px-1.5 font-mono text-[10px] font-bold tracking-[0.16em] uppercase !shadow-none">Case No. {caseNo}</span>
      </div>
      <PaperClip className="absolute -top-4 left-[58%] z-10 h-12 rotate-[6deg] sm:h-14" />
      <div className="sheet relative rotate-[-0.5deg] p-4 pt-5 sm:p-6 sm:pt-6">
      <div data-stamp className="stamp ink-stamp pointer-events-none absolute top-4 right-4 rotate-[-12deg] text-lg sm:text-xl">
        {stamp}
      </div>

      <div className="kicker">Subject: Glinda<span className="hidden sm:inline"> · Status report</span></div>

      <div className="mt-2 sm:mt-3">
        <div className="kicker !text-[10px]">{closed ? "Final holder" : "Current custodian"}
          {!closed && state?.secret && <span className="hidden sm:inline"> · identity unknown</span>}</div>
        <div className="typed-line flex items-end pb-1">
          {closed ? (
            <Shuffle
              key={holder}
              text={holder}
              tag="span"
              textAlign="left"
              className="font-type truncate !normal-case leading-tight text-pink-soft"
              style={{ fontSize: "clamp(2.1rem, 6vw, 3rem)" }}
              shuffleDirection="up"
              shuffleTimes={3}
              duration={0.45}
              stagger={0.06}
              triggerOnHover={false}
              triggerOnce
              rootMargin="0px"
              scrambleCharset="ABCDEFGHIJKLMNOPQRSTUVWXYZ?#"
            />
          ) : (
            <>
              <span className={`font-type ink truncate text-[2.1rem] leading-tight sm:text-5xl ${state?.secret ? "text-pink-soft" : "text-text"}`} aria-label={holder || "Unknown"}>
                {(holder || "Unknown").split("").map((c, i) => (
                  <span key={i} data-char aria-hidden>
                    {c}
                  </span>
                ))}
              </span>
              <span data-caret aria-hidden className="mb-1.5 ml-0.5 inline-block h-8 w-[3px] bg-text sm:h-10" />
            </>
          )}
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:mt-4 sm:gap-y-3">
        <div>
          <dt className="kicker !text-[10px]">{closed ? "Held at the end for" : "In custody for"}</dt>
          <dd className="num typed-line mt-0.5 pb-0.5 text-base font-bold sm:text-lg">
            {held !== null ? fmtDuration(closed && state ? new Date(state.monthEndAt).getTime() - new Date(state.holderSince!).getTime() : held) : "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="kicker !text-[10px]">{state?.secret ? "Last seen with" : "Since"}</dt>
          <dd className="typed-line mt-0.5 truncate pb-0.5 text-base sm:text-lg">
            {state?.secret ? (state.lastSeenWith ?? "—") : state?.holderSince ? fmtDateTime(state.holderSince) : "—"}
          </dd>
        </div>
        <div className="col-span-2 min-w-0">
          <dt className="kicker !text-[10px]">{state?.secret ? "Hidden" : "Last transfer"}</dt>
          <dd className="typed-line mt-0.5 truncate pb-0.5">
            {state?.secret && state.holderSince ? `${fmtDateTime(state.holderSince)}${state.lastChange?.location ? ` · ${state.lastChange.location}` : ""}` : state ? transfer(state) : "—"}
          </dd>
        </div>
      </dl>
      </div>
    </section>
  );
}

/** A steel paper clip, seen from above, holding the report to the folder. */
function PaperClip({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 64" className={className} aria-hidden style={{ filter: "drop-shadow(2px 3px 1.5px rgba(0,0,0,.55))" }}>
      <defs>
        <linearGradient id="clip-steel" x1="0" x2="1">
          <stop offset="0" stopColor="#8d8d92" />
          <stop offset=".45" stopColor="#f2f2f5" />
          <stop offset="1" stopColor="#77777d" />
        </linearGradient>
      </defs>
      <path d="M8 50 V12 a5 5 0 0 1 10 0 V54 a8 8 0 0 1 -16 0 V18" fill="none" stroke="url(#clip-steel)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/* ---------------- Exhibit A: the last photo ---------------- */

function Exhibit({ state }: { state: GameState | null }) {
  const ref = useRef<HTMLElement>(null);
  const grace = state?.phase === "grace";
  // During the grace period the exhibit is the parade photo (or a drop box for one).
  const photo = grace ? state.paradePhoto : (state?.lastPhoto ?? null);
  const loser = grace ? names(state.current.finalHolders) : "";

  // A new photo "develops": it fades up from dark like a Polaroid, starting as soon as it lands
  // and running alongside whatever comes next.
  useGSAP(
    () => {
      if (!photo) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tw = gsap.fromTo(
          "[data-photo]",
          { filter: "brightness(0) sepia(1)", autoAlpha: 0.6 },
          { filter: "brightness(1) sepia(0.15)", autoAlpha: 1, duration: 2.2, ease: "power2.out", paused: true },
        );
        const play = () => tw.play();
        if (photoDown) play();
        window.addEventListener(PHOTO_DOWN, play);
        return () => window.removeEventListener(PHOTO_DOWN, play);
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [photo?.id ?? ""], revertOnUpdate: true },
  );

  return (
    <section ref={ref} className="relative flex min-h-[130px] items-stretch justify-center md:col-start-2 md:row-span-2 md:row-start-1 md:min-h-0">
      <figure data-exhibit className="paper cast relative flex h-full w-full max-w-[540px] rotate-[-1.5deg] flex-col p-3 pb-2 sm:p-4 sm:pb-3">
        <span className="tape -top-3 left-6 rotate-[-6deg]" aria-hidden />
        <span className="tape -top-3 right-6 rotate-[5deg]" aria-hidden />
        <div className="glare relative min-h-[240px] flex-1 overflow-hidden bg-[#1a1016] md:min-h-0">
          {photo?.photoUrl ? (
            <a href={photo.photoUrl} target="_blank" rel="noreferrer" aria-label="Open the full photo" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                data-photo
                src={photo.photoUrl}
                alt={photo.actor ? `Where ${photo.actor} found Glinda` : "Last photo of Glinda"}
                className="block max-h-[75svh] w-full object-contain md:absolute md:inset-0 md:h-full md:max-h-none md:object-cover"
                style={{ filter: "sepia(0.15)" }}
              />
            </a>
          ) : grace ? (
            <ParadeDrop label={`Snap ${loser} parading her around`} big />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_55%,rgba(122,52,100,.45),transparent_65%)]">
              <div data-float>
                <GlindaMark className="h-32 w-32 sm:h-44 sm:w-44" />
              </div>
            </div>
          )}
          <span className="font-type pointer-events-none absolute top-2 left-2 bg-paper/90 px-2 py-0.5 text-xs tracking-widest text-ink">EXHIBIT A</span>
          {grace && photo && <ParadeDrop label="Add a photo" />}
        </div>
        <figcaption className="mt-2 min-w-0 px-1">
          {photo ? (
            <>
              <div className="font-type truncate text-lg leading-tight sm:text-xl">
                {photo.type === "parade"
                  ? `${loser} on parade`
                  : photo.type === "tag"
                  ? `Tagged: ${names(photo.holders)}`
                  : photo.type === "hide" && photo.actor
                    ? `Where ${photo.actor} found her`
                    : "Last seen here"}
              </div>
              <div className="flex justify-between gap-2 text-xs text-ink/70">
                <span className="truncate">
                  {(photo.type === "tag" || photo.type === "parade") && photo.actor ? `by ${photo.actor}` : ""}
                </span>
                <span className="shrink-0">{fmtDateTime(photo.occurredAt)}</span>
              </div>
            </>
          ) : (
            <div className="font-type text-base">
              {grace ? `Grace period: anyone can post a photo of ${loser} carrying her.` : "No photographs on file. She is already in someone's bag."}
            </div>
          )}
        </figcaption>
      </figure>
    </section>
  );
}

/** Photo drop box for the grace-period parade. */
function ParadeDrop({ label, big }: { label: string; big?: boolean }) {
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <label
      className={
        big
          ? "absolute inset-0 grid cursor-pointer place-items-center border-2 border-dashed border-pink-soft/50 bg-[radial-gradient(circle_at_50%_55%,rgba(122,52,100,.35),transparent_70%)] p-4 text-center"
          : "btn absolute right-2 bottom-2 cursor-pointer !px-3 !py-1.5 text-xs"
      }
    >
      <span>
        {big && <span className="font-type block text-4xl text-pink-soft">+</span>}
        <span className={big ? "font-type block text-lg text-paper" : ""}>{busy ? "Uploading…" : label}</span>
        {big && <span className="mt-1 block text-xs text-muted">Tap to take or choose a photo</span>}
        {err && <span className="mt-1 block text-xs text-danger">{err}</span>}
      </span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          setErr(null);
          try {
            const fd = new FormData();
            fd.append("photo", await shrinkPhoto(f));
            await api("/api/parade", { method: "POST", body: fd });
            await refresh();
          } catch (x) {
            setErr(x instanceof Error ? x.message : "Upload failed");
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}

/* ---------------- Timeline cards ---------------- */

function split(targetIso: string, now: number) {
  const ms = Math.max(0, new Date(targetIso).getTime() - now);
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, done: ms === 0 };
}

function Timeline({ state, now }: { state: GameState | null; now: number }) {
  const phase = state?.phase;
  const over = phase === "grace" || phase === "idle";
  const first =
    phase === "upcoming"
      ? { label: "Game starts", target: state?.startsAt, sub: state ? fmtDateTime(state.startsAt) : "" }
      : phase === "overtime"
        ? { label: "Overtime ends", target: state?.monthEndAt, sub: "Tag until the case closes", hot: true }
        : { label: "Overtime in", target: over ? undefined : state?.overtimeAt, sub: state ? fmtDateTime(state.overtimeAt) : "", done: over };
  const dl = state?.deadline;
  return (
    <section className="grid grid-cols-1 grid-rows-3 gap-2 sm:gap-3 md:col-start-1 md:row-start-2">
      <Card {...first} now={now} tilt={-0.6} />
      <Card label="Case closes" target={over ? undefined : state?.monthEndAt} sub={state ? fmtDateTime(state.monthEndAt) : ""} now={now} done={over} tilt={0.5} />
      {dl ? (
        <Card
          label={dl.label}
          target={dl.dueAt}
          sub={dl.label === "Grace Period" ? `No hiding until ${fmtDateTime(dl.dueAt)}` : `Hid her today? Send it by ${fmtDateTime(dl.dueAt)}`}
          now={now}
          hot={dl.label === "Grace Period"}
          tilt={-0.3}
        />
      ) : (
        <Card label="Photo due" sub="No game running" now={now} done />
      )}
    </section>
  );
}

/** One timer: label on the left, days/hours/minutes/seconds on a single line on the right. */
function Card({ label, target, sub, now, hot, done, tilt = 0 }: { label: string; target?: string; sub: string; now: number; hot?: boolean; done?: boolean; tilt?: number }) {
  const t = target && now ? split(target, now) : null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const parts: [string, string][] = t ? [...(t.d > 0 ? [[String(t.d), "d"] as [string, string]] : []), [pad(t.h), "h"], [pad(t.m), "m"], [pad(t.s), "s"]] : [];
  return (
    <div data-card className={`index-card flex min-w-0 items-center justify-between gap-3 px-3 py-2 sm:px-5 sm:py-3 ${hot ? "outline-2 outline-offset-[-5px] outline-[#6b2a58]/60" : ""}`} style={{ rotate: `${tilt}deg` }}>
      <div className="min-w-0">
        <div className="kicker truncate !text-[10px] leading-tight sm:!text-xs">{label}</div>
        <div className="mt-0.5 truncate text-[11px] leading-tight text-muted sm:text-sm">{sub}</div>
      </div>
      <div className={`font-type ink shrink-0 text-right leading-none whitespace-nowrap ${hot ? "text-pink-soft" : ""}`} aria-label={label}>
        {done || t?.done ? (
          <span className="text-lg text-muted sm:text-2xl">{done ? "Closed" : "Now"}</span>
        ) : t ? (
          parts.map(([v, u]) => (
            <span key={u} className="ml-1.5 first:ml-0 sm:ml-2.5">
              <span className="text-[1.35rem] sm:text-3xl md:text-[2rem]">{v}</span>
              <span className="ml-px text-[11px] text-muted sm:text-sm">{u}</span>
            </span>
          ))
        ) : (
          <span className="text-lg text-muted">--</span>
        )}
      </div>
    </div>
  );
}

/* ---------------- End of game: the big reveal ---------------- */

function FinalReveal({ round, holder }: { round: string; holder: string }) {
  const key = `glinda-reveal-${round}`;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Show once per game on each device (falls back to showing it if storage is blocked).
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(key) === "1";
    } catch {}
    if (!seen) {
      const id = setTimeout(() => setOpen(true), 400);
      return () => clearTimeout(id);
    }
  }, [key]);

  useGSAP(
    () => {
      if (!open) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .from("[data-veil]", { autoAlpha: 0, duration: 0.5 })
          .from("[data-dossier]", { y: 80, rotation: 6, autoAlpha: 0, duration: 0.8, ease: "back.out(1.4)" }, "-=0.1")
          .fromTo("[data-closed]", { scale: 3, autoAlpha: 0, rotation: 0 }, { scale: 1, autoAlpha: 0.95, rotation: -14, duration: 0.3, ease: "power4.in" }, "+=1.6")
          .to("[data-dossier]", { x: 3, duration: 0.05, repeat: 5, yoyo: true, ease: "none" });
        return enqueue(tl, 4);
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [open] },
  );

  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setOpen(false);
  };

  return (
    <div ref={ref} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={`Case closed. The final holder is ${holder}`} onClick={close}>
      <div data-veil className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
      <div data-dossier className="folder relative w-full max-w-md p-6 pt-8 text-center sm:p-10">
        <div className="absolute -top-3 left-0 rounded-t-md border border-b-0 border-[#4a2c43] bg-[#2a1725] px-3 py-0.5">
          <span className="kicker !text-pink-soft">Final report</span>
        </div>
        <div className="kicker">The case is closed. Glinda was last in the custody of</div>
        <div className="mt-5 min-h-[3.5rem]">
          <Shuffle
            text={holder}
            tag="span"
            textAlign="center"
            className="font-type !normal-case text-paper"
            style={{ fontSize: "clamp(2.4rem, 10vw, 3.75rem)" }}
            shuffleDirection="up"
            shuffleTimes={4}
            duration={0.5}
            stagger={0.08}
            animationMode="random"
            triggerOnHover={false}
            triggerOnce
            rootMargin="0px"
            scrambleCharset="ABCDEFGHIJKLMNOPQRSTUVWXYZ?#"
          />
        </div>
        <p className="mt-5 text-sm text-muted">They carry her around for the first school day. No hiding until the grace period ends.</p>
        <div data-closed className="stamp pointer-events-none absolute -top-4 right-3 bg-panel text-base sm:text-xl">Case closed</div>
        <button className="btn mt-6" onClick={close}>
          Close the file
        </button>
      </div>
    </div>
  );
}
