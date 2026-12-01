"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { RULES, type RuleItem } from "../../rules";

const TILT = [-2, 1.5, 1, -1.5];
const PIN_X = [0.3, 0.7, 0.35, 0.65]; // where on each sheet the pin goes, so the string zigzags

const CORK = [
  "radial-gradient(circle at 30% 40%, rgba(0,0,0,.10) 1px, transparent 2px) 0 0/7px 7px",
  "radial-gradient(circle at 70% 60%, rgba(255,240,210,.08) 1px, transparent 2px) 0 0/11px 11px",
  "radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(40,20,5,.45))",
  "linear-gradient(135deg, #b78856, #9a6a40)",
].join(", ");

type Pt = { x: number; y: number };

/** Rules tab: a corkboard with each section pinned up and tied together with red string. */
export default function Rules() {
  const board = useRef<HTMLDivElement>(null);
  const [pts, setPts] = useState<Pt[]>([]);

  // Pin spots come from layout offsets (not screen boxes) so page transforms don't throw them off.
  useLayoutEffect(() => {
    const el = board.current!;
    const measure = () =>
      setPts(
        [...el.querySelectorAll<HTMLElement>("[data-note]")].map((n, i) => ({
          x: n.offsetLeft + n.offsetWidth * PIN_X[i % PIN_X.length],
          y: n.offsetTop + 14,
        })),
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Walk up to the board, then pin each section and run the string to it.
  const ready = pts.length > 0;
  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const notes = gsap.utils.toArray<HTMLElement>("[data-note]");
        const pins = gsap.utils.toArray<HTMLElement>("[data-pin]");
        const strings = gsap.utils.toArray<SVGPathElement>("[data-string]");
        const tl = gsap.timeline().from("[data-board]", { autoAlpha: 0, scale: 0.86, filter: "blur(6px)", duration: 0.9, ease: "power2.out" });
        notes.forEach((n, i) => {
          tl.from(n, { y: -50, scale: 1.08, autoAlpha: 0, duration: 0.35, ease: "power2.in" }).from(pins[i], {
            scale: 0,
            autoAlpha: 0,
            duration: 0.2,
            ease: "back.out(3)",
          });
          if (i > 0) tl.fromTo(strings[i - 1], { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: "power1.inOut" });
        });
        return enqueue(tl, 0);
      });
      return () => mm.revert();
    },
    { scope: board, dependencies: [ready] },
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-3 py-5 pb-10 sm:px-6">
      <div
        ref={board}
        data-board
        className="relative rounded-md border-[10px] border-[#3b2416] p-4 pt-5 shadow-[inset_0_0_30px_rgba(0,0,0,.45),0_30px_60px_-20px_rgba(0,0,0,.9)] sm:p-8"
        style={{ background: CORK }}
      >
        <h1 className="font-type mx-auto mb-7 w-fit rotate-[-1deg] bg-paper px-4 py-1 text-center text-2xl tracking-[0.2em] text-ink uppercase shadow-md sm:text-3xl">
          The Rules
        </h1>

        {/* Red string between the pins, tucked behind the sheets so it never covers the text */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {pts.slice(1).map((p, i) => {
            const a = pts[i];
            const sag = Math.min(70, Math.hypot(p.x - a.x, p.y - a.y) * 0.12);
            return (
              <path
                key={i}
                data-string
                d={`M${a.x} ${a.y} Q${(a.x + p.x) / 2} ${(a.y + p.y) / 2 + sag} ${p.x} ${p.y}`}
                pathLength={1}
                strokeDasharray={1}
                fill="none"
                stroke="#b3202a"
                strokeWidth={2.5}
                strokeLinecap="round"
                style={{ filter: "drop-shadow(0 3px 2px rgba(0,0,0,.45))" }}
              />
            );
          })}
        </svg>
        <div className="grid items-start gap-9 md:grid-cols-2 md:gap-x-10 md:gap-y-12">
          {RULES.map((r, i) => (
            <article key={r.id} data-note className="paper px-4 pt-7 pb-5 sm:px-6" style={{ rotate: `${TILT[i % TILT.length]}deg` }}>
              <div className="font-type text-xs tracking-[0.25em] text-ink/60 uppercase">§ {r.title}</div>
              <p className="font-type mt-1 text-lg leading-snug sm:text-xl">{r.blurb}</p>
              <div className="mt-3 border-t border-dashed border-ink/25 pt-3">
                <Items items={r.items} />
              </div>
            </article>
          ))}
        </div>

        {pts.map((p, i) => (
          <span
            key={i}
            data-pin
            aria-hidden
            className="absolute -mt-2.5 -ml-2.5 h-5 w-5 rounded-full"
            style={{ left: p.x, top: p.y, background: "radial-gradient(circle at 35% 30%, #ff9a9a, #c0182a 55%, #6d0a14)", boxShadow: "2px 4px 4px rgba(0,0,0,.5)" }}
          />
        ))}
      </div>
    </main>
  );
}

function Items({ items, depth = 0 }: { items: RuleItem[]; depth?: number }) {
  return (
    <ol className={depth === 0 ? "space-y-3" : "mt-2 space-y-2 border-l border-dashed border-ink/30 pl-3 sm:pl-4"}>
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          {depth === 0 && <span className="font-type pt-0.5 text-sm text-[#572649]">{String(i + 1).padStart(2, "0")}</span>}
          <div className={`min-w-0 ${depth === 0 ? "text-[15px] leading-relaxed" : "text-sm leading-relaxed text-ink/75"}`}>
            <span className={depth === 1 && it.sub ? "font-bold text-ink" : ""}>{it.text}</span>
            {it.sub && <Items items={it.sub} depth={depth + 1} />}
          </div>
        </li>
      ))}
    </ol>
  );
}
