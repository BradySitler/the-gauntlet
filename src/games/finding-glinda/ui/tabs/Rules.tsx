"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { QUICK_RULES, RULES, type RuleItem } from "../../rules";

const TILT = [-2.5, 1.5, -1, 2];

/** Rules tab: deadline notes taped to the desk, then the rulebook in a folder with one tab per section. */
export default function Rules() {
  const [tab, setTab] = useState(RULES[0].id);
  const active = RULES.find((r) => r.id === tab)!;
  const root = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // Entrance: the deadline notes slap down one by one, the folder slides in, then the sheet's lines appear.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .from("[data-head]", { y: -12, autoAlpha: 0, duration: 0.3 })
          .from("[data-note]", { scale: 1.5, y: -30, rotation: (i: number) => TILT[i] * 4, autoAlpha: 0, duration: 0.28, stagger: 0.12, ease: "power3.in" })
          .from("[data-folder]", { y: 60, autoAlpha: 0, duration: 0.5 }, "+=0.05")
          .from("[data-line]", { x: -10, autoAlpha: 0, duration: 0.25, stagger: 0.05 });
        return enqueue(tl, 0);
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  // Switching sections: the new sheet slides into the folder, then its lines appear.
  useGSAP(
    () => {
      if (first.current) return void (first.current = false);
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .from("[data-sheet]", { x: 40, rotation: 1.5, autoAlpha: 0, duration: 0.35 })
          .from("[data-line]", { x: -10, autoAlpha: 0, duration: 0.2, stagger: 0.04 });
        return enqueue(tl, 1);
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [tab], revertOnUpdate: true },
  );

  return (
    <main ref={root} className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-5 pb-10 sm:px-6 md:grid-cols-[0.9fr_1.1fr] md:gap-8">
      <div>
        <div data-head>
          <div className="kicker">Form R-1 · Standing orders</div>
          <h1 className="font-type mt-1 text-4xl sm:text-5xl">The Rules</h1>
          <p className="mt-2 text-sm text-muted">Read them. Know them. Ignorance will not save you from the Game Master.</p>
        </div>

        {/* Deadline notes taped to the desk */}
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6">
          {QUICK_RULES.map((q, i) => (
            <div key={q.time} data-note className="paper relative px-3 pt-4 pb-3" style={{ rotate: `${TILT[i]}deg` }}>
              <span className="tape -top-3 left-1/2 w-16 -translate-x-1/2 rotate-[-4deg]" aria-hidden />
              <div className="font-type text-2xl leading-none text-[#572649] sm:text-3xl">{q.time}</div>
              <div className="mt-2 text-xs leading-snug text-ink/80 sm:text-sm">{q.text}</div>
            </div>
          ))}
        </div>
      </div>

      {/* The rulebook: one folder tab per section */}
      <div data-folder className="min-w-0">
        <div className="flex gap-1 overflow-x-auto pl-2 [scrollbar-width:none]" role="tablist" aria-label="Rule sections">
          {RULES.map((r) => {
            const on = r.id === tab;
            return (
              <button
                key={r.id}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(r.id)}
                className={`font-type relative shrink-0 rounded-t-md border border-b-0 px-3 py-1.5 text-xs tracking-widest uppercase sm:text-sm ${
                  on ? "-mb-px border-[#4a2c43] bg-[#2a1725] text-pink-soft" : "border-[#3a2233] bg-[#160c13] text-muted hover:text-text"
                }`}
              >
                {r.title}
              </button>
            );
          })}
        </div>
        <div className="folder p-3 sm:p-5">
          <article data-sheet key={tab} className="paper relative px-4 py-5 sm:px-7 sm:py-7" role="tabpanel">
            <div data-line className="flex items-start justify-between gap-3">
              <div className="font-type pt-1 text-xs tracking-[0.25em] text-ink/60 uppercase">§ {active.title}</div>
              <div className="stamp shrink-0 rotate-[-8deg] !text-[10px] !text-[#572649] sm:!text-xs" aria-hidden>
                Official
              </div>
            </div>
            <p data-line className="font-type mt-1 text-lg leading-snug sm:text-xl">{active.blurb}</p>
            <div className="mt-4 border-t border-dashed border-ink/25 pt-4">
              <Items items={active.items} />
            </div>
          </article>
        </div>
      </div>
    </main>
  );
}

function Items({ items, depth = 0 }: { items: RuleItem[]; depth?: number }) {
  return (
    <ol className={depth === 0 ? "space-y-4" : "mt-2 space-y-2 border-l border-dashed border-ink/30 pl-3 sm:pl-4"}>
      {items.map((it, i) => (
        <li key={i} data-line={depth === 0 ? "" : undefined} className="flex gap-3">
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
