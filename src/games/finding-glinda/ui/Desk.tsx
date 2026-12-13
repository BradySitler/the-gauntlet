"use client";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { gsap, useGSAP, FULL } from "./gsap";
import { enqueue } from "./stage";

/* Spots in the office photo (percent of its width/height), so overlays line up with it. */
export const SPOT = {
  bulb: { x: 51.1, y: 13.6 },
  ashtray: { x: 13.6, y: 85.5 },
  folder: { x: 54.5, y: 90 },
};

/**
 * The office photo, sized like `object-fit: cover` but as a box with the photo's own 4:3 shape,
 * so anything placed inside it in percent stays on the same spot of the photo at any screen size.
 */
export function OfficePhoto({ children, className = "", style }: { children?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className="absolute top-1/2 left-1/2 aspect-[1448/1086] w-[max(100vw,133.3vh)] -translate-1/2">
      {/* The "camera": scale or move this to look around the room */}
      <div data-cam className={`absolute inset-0 bg-[url(/desk/office.webp)] bg-cover ${className}`} style={style}>
        {children}
      </div>
    </div>
  );
}

/** Warm glow around the bulb and smoke off the ashtray, placed on the photo. */
export function Atmosphere() {
  return (
    <>
      <div
        data-bulb
        className="absolute h-[60%] w-[60%] -translate-1/2 rounded-full mix-blend-screen"
        style={{ left: `${SPOT.bulb.x}%`, top: `${SPOT.bulb.y}%`, background: "radial-gradient(circle, rgba(255,200,120,.35), rgba(255,170,90,.08) 35%, transparent 65%)" }}
      />
      <svg viewBox="0 0 100 160" className="absolute w-[6%] -translate-x-1/2 -translate-y-full overflow-visible blur-[2px]" style={{ left: `${SPOT.ashtray.x}%`, top: `${SPOT.ashtray.y}%` }}>
        {["M50 155 C40 120 66 100 44 70 C26 46 64 30 50 0", "M50 155 C60 125 30 104 52 76 C70 52 36 32 54 4", "M48 155 C34 118 62 96 48 62"].map((d) => (
          <path key={d} data-wisp d={d} fill="none" stroke="rgba(220,215,210,.4)" strokeWidth="3" strokeLinecap="round" />
        ))}
      </svg>
    </>
  );
}

/** Never-ending ambience: the bulb flickers now and then, smoke curls up. Call inside matchMedia(FULL). */
export function ambience() {
  gsap.utils.toArray<SVGPathElement>("[data-wisp]").forEach((p, i) => {
    gsap.set(p, { autoAlpha: 0 });
    gsap.to(p, {
      keyframes: { y: [10, -60], scaleX: [0.8, 1.5], autoAlpha: [0, 0.6, 0.35, 0], easeEach: "none" },
      duration: 3.6 + (i % 3) * 0.7,
      delay: i * 1.2,
      repeat: -1,
      ease: "sine.out",
    });
  });
  gsap.to("[data-bulb]", { opacity: 0.75, duration: 0.07, repeat: -1, repeatDelay: 3.2, yoyo: true, ease: "none" });
}

/**
 * The detective's desk, from his chair, looking down past the bulb at the files in front of him.
 * Sits behind every tab: the photo is pushed in on the desk top and slightly out of focus, so the
 * case files laid on top are the only thing sharp.
 */
export default function Desk() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        ambience();
        // The bulb buzzes on (once per page load), then the case files come in.
        const tl = gsap
          .timeline()
          .fromTo("[data-dark]", { autoAlpha: 1 }, { autoAlpha: 0.6, duration: 0.06, ease: "none" })
          .to("[data-dark]", { autoAlpha: 1, duration: 0.08, ease: "none" })
          .to("[data-dark]", { autoAlpha: 0, duration: 0.5, ease: "power2.out" }, "+=0.12");
        return enqueue(tl, -1);
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#070504] select-none">
      <OfficePhoto className="scale-[1.04] blur-[1.5px] brightness-[.8] [@media(min-aspect-ratio:3/2)]:translate-y-[70px]">
        <Atmosphere />
      </OfficePhoto>
      {/* Dark room: the light falls off toward the edges of the view */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_40%,transparent_45%,rgba(0,0,0,.65))]" />
      <div data-dark className="invisible absolute inset-0 bg-black" />
    </div>
  );
}
