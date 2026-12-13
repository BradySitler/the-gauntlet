"use client";
import { useRef, type ReactNode } from "react";
import { gsap, useGSAP, FULL } from "./gsap";
import { enqueue } from "./stage";

/**
 * Three photos of the same office, all 1448×1086: the room from the chair, then looking straight
 * down at the desk with the case file closed, then open. Spots below are in percent of the photo.
 */
export const PHOTO = { room: "/desk/office.webp", closed: "/desk/closed.webp", open: "/desk/open.webp" };
export const SPOT = {
  bulb: { x: 51.1, y: 13.6 }, // room
  roomAsh: { x: 13.6, y: 85.5 }, // room
  ash: { x: 7.6, y: 68 }, // desk from above
};
/** Home on a big, wide screen is the open case file itself; smaller screens stack the papers. */
export const SCENE = "(min-width: 1100px) and (min-aspect-ratio: 5/4) and (min-height: 600px)";

/**
 * A 4:3 frame the size of the photos, covering the screen (capped on very wide screens so the
 * desk still fits top to bottom). Anything inside it placed in percent stays on the same spot of
 * the photo at any screen size, and `cqw` units scale with it.
 */
export const FRAME = "aspect-[1448/1086] w-[min(max(100vw,133.34vh),190vh)] [container-type:inline-size]";

export function Photo({ src, children, className = "", ...rest }: { src: string; children?: ReactNode; className?: string; [k: `data-${string}`]: unknown }) {
  return (
    <div {...rest} className={`absolute inset-0 bg-cover ${className}`} style={{ backgroundImage: `url(${src})` }}>
      {children}
    </div>
  );
}

/** Warm glow around the hanging bulb and smoke off the ashtray, in the room photo. */
export function RoomAir() {
  return (
    <>
      <div
        data-bulb
        className="absolute h-[60%] w-[60%] -translate-1/2 rounded-full mix-blend-screen"
        style={{ left: `${SPOT.bulb.x}%`, top: `${SPOT.bulb.y}%`, background: "radial-gradient(circle, rgba(255,200,120,.35), rgba(255,170,90,.08) 35%, transparent 65%)" }}
      />
      <svg viewBox="0 0 100 160" className="absolute w-[6%] -translate-x-1/2 -translate-y-full overflow-visible blur-[2px]" style={{ left: `${SPOT.roomAsh.x}%`, top: `${SPOT.roomAsh.y}%` }}>
        {["M50 155 C40 120 66 100 44 70 C26 46 64 30 50 0", "M50 155 C60 125 30 104 52 76 C70 52 36 32 54 4", "M48 155 C34 118 62 96 48 62"].map((d) => (
          <path key={d} data-wisp d={d} fill="none" stroke="rgba(220,215,210,.4)" strokeWidth="3" strokeLinecap="round" />
        ))}
      </svg>
    </>
  );
}

/** Seen from straight above, cigarette smoke drifts up at you as soft haze off the ashtray. */
export function DeskAir() {
  return (
    <div className="absolute h-0 w-0" style={{ left: `${SPOT.ash.x}%`, top: `${SPOT.ash.y}%` }}>
      {[0, 1, 2].map((i) => (
        <span key={i} data-haze className="absolute h-[9cqw] w-[9cqw] -translate-1/2 rounded-full bg-[radial-gradient(circle,rgba(225,220,215,.32),transparent_65%)] blur-[6px]" />
      ))}
    </div>
  );
}

/** Never-ending ambience: smoke curls and drifts, the bulb flickers now and then. Call inside matchMedia(FULL). */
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
  gsap.utils.toArray<HTMLElement>("[data-haze]").forEach((h, i) => {
    gsap.set(h, { autoAlpha: 0 });
    gsap.to(h, {
      keyframes: { scale: [0.5, 1.8], x: [0, 30 + i * 12], y: [0, -40 - i * 10], autoAlpha: [0, 0.9, 0.5, 0], easeEach: "none" },
      duration: 4.5 + i,
      delay: i * 1.5,
      repeat: -1,
      ease: "sine.out",
    });
  });
  gsap.to("[data-bulb]", { opacity: 0.75, duration: 0.07, repeat: -1, repeatDelay: 3.2, yoyo: true, ease: "none" });
  gsap.to("[data-flicker]", { opacity: 0.18, duration: 0.07, repeat: -1, repeatDelay: 4.1, yoyo: true, ease: "none" });
}

/**
 * What's under every tab: the detective's desk seen from above, out of focus, so the papers on
 * top are the only thing sharp. On a big screen Home covers it with the open case file itself.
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
      <div className={`absolute top-1/2 left-1/2 -translate-1/2 ${FRAME}`}>
        <Photo src={PHOTO.closed} className="scale-[1.06] blur-[2px] brightness-[.75]">
          <DeskAir />
        </Photo>
      </div>
      {/* The bulb's light falls off toward the edges of the view */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_40%,transparent_45%,rgba(0,0,0,.65))]" />
      <div data-flicker className="absolute inset-0 bg-black opacity-0" />
      <div data-dark className="invisible absolute inset-0 bg-black" />
    </div>
  );
}
