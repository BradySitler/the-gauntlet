"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { useGame } from "../GameProvider";
import { useSession } from "../Session";
import { Avatar } from "../bits";
import { PaperClip } from "../props";

/** Players tab: a Rolodex with one card per player. Flip through with the arrows, a swipe, or the name index. */
export default function Players() {
  const { state } = useGame();
  const { session } = useSession();
  const roster = state?.roster ?? [];
  const me = session.game?.playerName;
  const [idx, setIdx] = useState<number | null>(null); // null = open on your own card
  const root = useRef<HTMLElement>(null);
  const flipping = useRef(false);
  const swipe = useRef<number | null>(null);
  const n = roster.length;
  const pick = idx ?? Math.max(0, roster.findIndex((p) => p.name === me));
  const at = n ? ((pick % n) + n) % n : 0;
  const ready = n > 0;

  // Opening: the Rolodex spins through every card, then settles on yours.
  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .set("[data-card]", { autoAlpha: 0 })
          .fromTo("[data-spin]", { rotationX: 0, autoAlpha: 1 }, { rotationX: -180, duration: 0.07, repeat: Math.min(n, 14) - 1, ease: "none" })
          .set("[data-spin]", { autoAlpha: 0 })
          .fromTo("[data-card]", { rotationX: 70, autoAlpha: 1 }, { rotationX: 0, duration: 0.3, ease: "back.out(1.6)" });
        return enqueue(tl, 0);
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  const go = (to: number) => {
    if (flipping.current || !n || to === at) return;
    const forward = to > at;
    if (!window.matchMedia(FULL).matches) return setIdx(to);
    flipping.current = true;
    // The card flips over the spine, the next one falls into place.
    gsap.to("[data-card]", {
      rotationX: forward ? -90 : 90,
      duration: 0.16,
      ease: "power1.in",
      onComplete: () => {
        setIdx(to);
        requestAnimationFrame(() =>
          gsap.fromTo(
            "[data-card]",
            { rotationX: forward ? 90 : -90 },
            { rotationX: 0, duration: 0.2, ease: "power1.out", onComplete: () => void (flipping.current = false) },
          ),
        );
      },
    });
  };

  if (!ready) return null;
  const p = roster[at];
  const peek = [1, 2].map((k) => roster[(at + k) % n]).filter((x) => x !== p);

  return (
    <main ref={root} className="mx-auto flex w-full max-w-xl flex-col items-center px-3 py-6 pb-10 sm:px-6">
      <h1 className="font-type mb-5 rotate-[-1deg] bg-paper px-3 py-0.5 text-lg tracking-[0.2em] text-ink uppercase shadow-md sm:text-xl">The Players</h1>

      <div
        className="relative w-full max-w-md"
        style={{ perspective: 900 }}
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipe.current === null) return;
          const dx = e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 40) go(dx < 0 ? at + 1 : at - 1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(at + 1);
          if (e.key === "ArrowLeft") go(at - 1);
        }}
        tabIndex={0}
        aria-roledescription="Rolodex"
        aria-label={`Player ${at + 1} of ${n}: ${p.name}. Use the arrow keys to flip.`}
      >
        {/* Tabs of the next cards peeking up behind */}
        {peek.map((q, k) => (
          <div key={q.name} aria-hidden className="paper absolute inset-x-0 top-0 h-24 rounded-md !shadow-md" style={{ transform: `translateY(${-(k + 1) * 12}px) scale(${1 - (k + 1) * 0.03})`, zIndex: -k - 1, filter: `brightness(${0.85 - k * 0.12})` }}>
            <span className="font-type absolute top-0 text-[11px] tracking-widest text-ink/60 uppercase" style={{ left: `${40 + k * 25}%` }}>{q.name}</span>
          </div>
        ))}

        {/* Blank card backs that flick past while the Rolodex spins */}
        <div data-spin aria-hidden className="paper invisible absolute inset-0 rounded-md" style={{ transformOrigin: "50% 100%" }} />

        <article data-card className="paper relative rounded-md px-5 pt-8 pb-10 sm:px-7" style={{ transformOrigin: "50% 100%" }}>
          <span className="font-type absolute -top-3 left-4 rounded-t-md bg-pink px-3 py-0.5 text-[11px] tracking-[0.2em] text-paper uppercase">
            #{String(at + 1).padStart(2, "0")} · {p.name.split(" ")[0]}
          </span>
          {p.hasHer && <span className="stamp absolute top-4 right-4 rotate-[-10deg] !text-[#572649] !mix-blend-normal">In custody</span>}
          <div className="flex items-center gap-4">
            <div className="relative bg-white p-1.5 pb-4 shadow-md rotate-[-3deg]">
              <PaperClip className="absolute -top-4 left-2 h-10 w-4" />
              <Avatar name={p.name} size={64} hot={p.hasHer} />
            </div>
            <div className="min-w-0">
              <div className="font-type truncate text-3xl sm:text-4xl">{p.name}</div>
              <div className="font-type text-xs tracking-[0.2em] text-ink/60 uppercase">{p.hasHer ? "Has her now" : "Clear"}</div>
            </div>
          </div>
          <dl className="font-type mt-5 grid grid-cols-2 gap-4 text-sm">
            <div className="border-b border-dashed border-ink/30 pb-1">
              <dt className="text-[10px] tracking-[0.2em] text-ink/60 uppercase">Finds this month</dt>
              <dd className="num text-2xl">{p.findsMonth}</dd>
            </div>
            <div className="border-b border-dashed border-ink/30 pb-1">
              <dt className="text-[10px] tracking-[0.2em] text-ink/60 uppercase">Finds all time</dt>
              <dd className="num text-2xl">{p.findsAll}</dd>
            </div>
          </dl>
          {/* The two slots the card hangs on */}
          <span aria-hidden className="absolute bottom-2 left-[30%] h-3 w-8 rounded-full bg-[#1b100b]/80" />
          <span aria-hidden className="absolute right-[30%] bottom-2 h-3 w-8 rounded-full bg-[#1b100b]/80" />
        </article>

        {/* The spine and base */}
        <div aria-hidden className="relative mx-auto -mt-3 h-4 w-[110%] -translate-x-[4.5%] rounded-full bg-gradient-to-b from-[#dad7d2] via-[#8e8b86] to-[#4b4945] shadow-[0_6px_10px_rgba(0,0,0,.7)]" />
        <div aria-hidden className="mx-auto h-6 w-3/4 rounded-b-xl bg-gradient-to-b from-[#2a1a12] to-[#140c08] shadow-[0_14px_24px_-6px_rgba(0,0,0,.9)]" />
      </div>

      <div className="mt-5 flex items-center gap-4">
        <button type="button" className="btn-ghost btn font-type !px-3 !py-1.5" onClick={() => go(at - 1)} aria-label="Previous player">
          ◀
        </button>
        <span className="num text-sm text-muted">
          {at + 1} / {n}
        </span>
        <button type="button" className="btn-ghost btn font-type !px-3 !py-1.5" onClick={() => go(at + 1)} aria-label="Next player">
          ▶
        </button>
      </div>

      {/* Index of names to jump straight to a card */}
      <ul className="mt-5 flex flex-wrap justify-center gap-1.5">
        {roster.map((q, i) => (
          <li key={q.name}>
            <button type="button" onClick={() => go(i)} aria-current={i === at ? "true" : undefined} className={`font-type rounded-sm border px-2 py-0.5 text-xs ${i === at ? "border-pink-soft bg-pink text-paper" : "border-line text-muted hover:text-text"}`}>
              {q.name}
              {q.hasHer && " •"}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
