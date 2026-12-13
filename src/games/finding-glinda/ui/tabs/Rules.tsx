"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { HangingFolders, Sheet } from "../props";
import { RULES, type RuleItem, type RuleSection } from "../../rules";

/** Rules tab: the desk drawer slides open toward you, full of hanging folders, one per rules section. */
export default function Rules() {
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<RuleSection | null>(null);

  // Drawer pulls out, then the folder tabs pop up one after another.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const inside = root.current!.querySelector<HTMLElement>("[data-inside]")!;
        const tl = gsap
          .timeline()
          .from("[data-drawer]", { y: () => -inside.offsetHeight, duration: 0.7, ease: "power2.out" })
          .from("[data-folder]", { y: 18, autoAlpha: 0, duration: 0.25, stagger: 0.07, ease: "back.out(2)" })
          .set("[data-drawer]", { clearProps: "transform" });
        return enqueue(tl, 0);
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <main ref={root} className="mx-auto w-full max-w-3xl px-3 py-5 pb-10 sm:px-6">
      {/* The desk's front edge: the drawer slides out from under it. */}
      <div className="relative z-10 h-4 rounded-t-sm bg-gradient-to-b from-[#3a2217] to-[#24150d] shadow-[0_8px_14px_rgba(0,0,0,.7)]" />
      <div className="overflow-hidden">
        <div data-drawer>
          <div
            data-inside
            className="rounded-b-sm border-x-[14px] border-[#2c190f] bg-[#1b100b] px-3 pt-4 pb-6 shadow-[inset_0_14px_24px_rgba(0,0,0,.85),inset_0_-6px_12px_rgba(0,0,0,.6)] sm:px-6"
          >
            {/* Metal rails the folders hang from. */}
            <div className="relative">
              <span aria-hidden className="absolute inset-y-0 left-0 w-1 rounded bg-gradient-to-b from-[#8d8a85] to-[#4b4945]" />
              <span aria-hidden className="absolute inset-y-0 right-0 w-1 rounded bg-gradient-to-b from-[#8d8a85] to-[#4b4945]" />
              <div className="px-3 sm:px-5">
                <HangingFolders items={RULES.map((r, i) => ({ key: r.id, tab: `§ ${String(i + 1).padStart(2, "0")} ${r.title}`, title: r.title, sub: r.blurb, onOpen: () => setOpen(r) }))} />
              </div>
            </div>
          </div>
          {/* Drawer front, with a brass pull and a typed label card. */}
          <div className="wood relative flex h-16 items-center justify-center rounded-b-md border-t border-black/40 shadow-[0_20px_30px_-12px_rgba(0,0,0,.9)] sm:h-20">
            <span className="font-type absolute top-2 left-1/2 -translate-x-1/2 bg-paper px-3 py-0.5 text-[11px] tracking-[0.3em] text-ink uppercase shadow">The Rules</span>
            <span aria-hidden className="mt-6 h-3 w-28 rounded-full bg-gradient-to-b from-[#f0cf7f] via-[#b98d3e] to-[#6e5121] shadow-[0_3px_4px_rgba(0,0,0,.6)]" />
          </div>
        </div>
      </div>
      <p className="font-type mt-4 text-center text-sm text-muted">Pull out a folder to read that section.</p>

      {open && (
        <Sheet label={`Rules: ${open.title}`} onClose={() => setOpen(null)}>
          <div className="font-type text-xs tracking-[0.25em] text-ink/60 uppercase">§ {open.title}</div>
          <p className="font-type mt-1 text-xl leading-snug sm:text-2xl">{open.blurb}</p>
          <div className="mt-4 border-t border-dashed border-ink/25 pt-4">
            <Items items={open.items} />
          </div>
        </Sheet>
      )}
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
