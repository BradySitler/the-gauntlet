"use client";
import { useRef } from "react";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { useGame } from "../GameProvider";
import { HangingFolders } from "../props";
import { names, caseNo } from "../bits";

/** Case Files tab: a bankers box of closed months. The lid comes off and the month folders stand up. */
export default function Cases() {
  const { state } = useGame();
  const root = useRef<HTMLElement>(null);
  const ready = !!state;

  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .set("[data-lid]", { autoAlpha: 1 })
          .to("[data-lid]", { y: -36, rotation: -4, duration: 0.35, ease: "power2.out" })
          .to("[data-lid]", { x: () => window.innerWidth, rotation: 8, duration: 0.45, ease: "power2.in" })
          .set("[data-lid]", { autoAlpha: 0 })
          .from("[data-folder]", { y: 24, autoAlpha: 0, duration: 0.25, stagger: 0.07, ease: "back.out(2)" });
        return enqueue(tl, 0);
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  if (!state) return null;
  return (
    <main ref={root} className="mx-auto w-full max-w-3xl px-3 py-6 pb-10 sm:px-6">
      <div className="relative">
        {/* Inside of the box */}
        <div className="kraft rounded-t-sm border-x-[10px] border-t-[10px] border-[#6b4c2c] p-3 pb-6 shadow-[inset_0_16px_26px_rgba(0,0,0,.6)] sm:p-6">
          {state.archive.length === 0 ? (
            <p className="font-type paper mx-auto my-6 w-fit rotate-[-1deg] px-4 py-2 text-center text-sm">No closed cases yet. Each month is filed here once it ends.</p>
          ) : (
            <HangingFolders
              items={state.archive.map((a) => ({
                key: a.key,
                tab: `${a.label} · Closed`,
                title: `Final holder: ${names(a.finalHolders)}`,
                sub: `${a.sightingCount} ${a.sightingCount === 1 ? "sighting" : "sightings"} · Case #${caseNo(a.key)}`,
                href: `/cases/${a.key}`,
              }))}
            />
          )}
        </div>
        {/* Front of the box with its stenciled label and hand hole */}
        <div className="kraft relative flex h-20 items-center justify-center rounded-b-md border-t-2 border-black/30 shadow-[0_24px_36px_-14px_rgba(0,0,0,.95)]">
          <span className="font-type text-2xl tracking-[0.35em] text-[#2a1a0e]/80 sm:text-3xl">CASE FILES</span>
          <span aria-hidden className="absolute bottom-3 left-1/2 h-3 w-20 -translate-x-1/2 rounded-full bg-[#2a1a0e]/70" />
        </div>
        {/* The lid, sitting on the box until it is lifted off */}
        <div data-lid aria-hidden className="kraft invisible absolute -inset-x-2 -top-2 bottom-16 rounded-md border-2 border-black/30 shadow-[0_20px_30px_-10px_rgba(0,0,0,.9)]">
          <span className="font-type absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-[#2a1a0e]/60 px-4 py-1 tracking-[0.3em] text-[#2a1a0e]/70">ARCHIVE</span>
        </div>
      </div>
    </main>
  );
}
