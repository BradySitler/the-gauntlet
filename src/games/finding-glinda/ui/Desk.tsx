"use client";
import { useRef } from "react";
import { gsap, useGSAP, FULL } from "./gsap";
import { enqueue } from "./stage";

/* eslint-disable @next/next/no-img-element */

/**
 * The detective's desk, seen from his chair: walnut top, plum leather blotter, a banker's lamp
 * just out of frame at the upper left (every shadow falls down and to the right), coffee, an ashtray, a pen
 * and a magnifying glass. Sits behind every tab; the case files are laid on top of it.
 */
export default function Desk() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        // Steam off the coffee and smoke off the cigarette never stop.
        gsap.utils.toArray<SVGPathElement>("[data-wisp]").forEach((p, i) => {
          gsap.set(p, { autoAlpha: 0 });
          gsap.to(p, {
            keyframes: { y: [10, -70], scaleX: [0.8, 1.4], autoAlpha: [0, 0.55, 0.35, 0], easeEach: "none" },
            duration: 3.4 + (i % 3) * 0.6,
            delay: i * 1.1,
            repeat: -1,
            ease: "sine.out",
          });
        });
        gsap.to("[data-ember]", { opacity: 0.45, scale: 0.85, duration: 1.3, ease: "sine.inOut", yoyo: true, repeat: -1 });
        // The lamp clicks on (once per page load), then the case files come in.
        const tl = gsap
          .timeline()
          .fromTo("[data-dark]", { autoAlpha: 1 }, { autoAlpha: 0.65, duration: 0.06, ease: "none" })
          .to("[data-dark]", { autoAlpha: 1, duration: 0.08, ease: "none" })
          .to("[data-dark]", { autoAlpha: 0, duration: 0.5, ease: "power2.out" }, "+=0.12");
        return enqueue(tl, -1);
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0b0705] select-none">
      <div className="absolute inset-0 bg-[url(/desk/desk.webp)] bg-cover bg-center" />

      {/* Leather blotter the files rest on */}
      <div className="desk-blotter absolute top-[104px] bottom-3 left-1/2 hidden w-[min(76rem,calc(100vw-2rem))] -translate-x-1/2 md:block" />

      {/* Coffee, with steam */}
      <div className="absolute top-[18%] right-[-60px] w-[230px] rotate-[-18deg] max-md:top-[78%] max-md:right-[-120px] max-md:opacity-80">
        <img src="/desk/mug.webp" alt="" className="w-full" />
        <svg viewBox="0 0 100 120" className="absolute top-[-55%] left-[10%] w-[60%] overflow-visible blur-[3px]">
          {["M50 110 C30 85 70 70 48 45 C30 25 60 15 52 0", "M42 110 C60 88 26 72 46 50 C62 30 38 18 46 2", "M56 110 C40 90 72 66 54 44"].map((d) => (
            <path key={d} data-wisp d={d} fill="none" stroke="rgba(240,230,220,.5)" strokeWidth="7" strokeLinecap="round" />
          ))}
        </svg>
      </div>

      {/* Ashtray with a lit cigarette */}
      <div className="absolute bottom-[6%] left-[-40px] hidden w-[300px] rotate-[8deg] lg:block">
        <img src="/desk/ashtray.webp" alt="" className="w-full" />
        <span data-ember className="absolute top-[48%] left-[37.5%] h-3 w-3 -translate-1/2 rounded-full bg-[#ff7a2a] shadow-[0_0_14px_6px_rgba(255,110,30,.55)]" />
        <svg viewBox="0 0 100 160" className="absolute top-[-110%] left-[18%] w-[40%] overflow-visible blur-[2px]">
          {["M50 155 C40 120 66 100 44 70 C26 46 64 30 50 0", "M50 155 C60 125 30 104 52 76 C70 52 36 32 54 4"].map((d) => (
            <path key={d} data-wisp d={d} fill="none" stroke="rgba(210,210,215,.45)" strokeWidth="3" strokeLinecap="round" />
          ))}
        </svg>
      </div>

      <img src="/desk/pen.webp" alt="" className="absolute right-[4%] bottom-[5%] hidden w-[340px] rotate-[-28deg] lg:block" />
      <img src="/desk/magnifier.webp" alt="" className="absolute right-[-50px] bottom-[26%] hidden w-[300px] rotate-[200deg] xl:block" />

      {/* Lamp light: warm pool up top-left, falling off into a dark room */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_75%_at_38%_30%,rgba(255,190,110,.16),transparent_60%),radial-gradient(130%_120%_at_40%_35%,transparent_45%,rgba(0,0,0,.78))]" />
      <div data-dark className="invisible absolute inset-0 bg-black" />
    </div>
  );
}
