"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "./gsap";
import { DeskAir, FRAME, PHOTO, Photo, RoomAir, ambience } from "./Desk";

const KEY = "glinda-intro-seen";

/** True once the opening scene has finished (or won't play) this visit. */
export function introDone() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!sessionStorage.getItem(KEY);
  } catch {
    return true;
  }
}

/*
 * The folder's cover in the "closed" photo and the inside of the cover in the "open" photo, in
 * photo pixels (1448×1086). The cover is lifted out of the closed photo and swung over on its
 * spine, landing exactly on the inside page of the open photo.
 */
const W = 1448;
const H = 1086;
const COVER = { x: 455, y: 297, w: 640, h: 678 };
const INSIDE = { x: 180, y: 270, w: 555, h: 645 };
const pct = (n: number, of: number) => `${(n / of) * 100}%`;
/** CSS background that shows just one rectangle of a photo, stretched to fill its element. */
const crop = (src: string, r: { x: number; y: number; w: number; h: number }) => ({
  backgroundImage: `url(${src})`,
  backgroundSize: `${(W / r.w) * 100}% ${(H / r.h) * 100}%`,
  backgroundPosition: `${(r.x / (W - r.w)) * 100}% ${(r.y / (H - r.h)) * 100}%`,
});

/**
 * Opening scene, once per visit: the bulb stutters on over the detective's office, he sits down,
 * looks down at the desk, and opens the confidential case file. On a big screen the open file
 * is the Home tab; it carries straight on from here.
 */
export default function Intro() {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
      return !sessionStorage.getItem(KEY);
    } catch {
      return false;
    }
  });
  const ref = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);

  // Hand off to the Home tab as soon as the scene starts fading, not after.
  const handOff = () => {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    window.dispatchEvent(new Event("glinda-intro-done"));
  };
  const done = () => {
    handOff();
    setShow(false);
  };

  useGSAP(
    () => {
      if (!show) return;
      ambience();
      gsap.set("[data-card]", { transformOrigin: "0% 50%" });
      const t = gsap.timeline({ onComplete: done });
      tl.current = t;
      t
        // Lights up: the bulb stutters on.
        .fromTo("[data-black]", { autoAlpha: 1 }, { autoAlpha: 0.55, duration: 0.07, ease: "none" }, 0.3)
        .to("[data-black]", { autoAlpha: 0.95, duration: 0.09, ease: "none" })
        .to("[data-black]", { autoAlpha: 0, duration: 0.9, ease: "power2.out" }, "+=0.15")
        // He sits down: the view sinks and settles.
        .fromTo("[data-room]", { y: "-6%", scale: 1.08 }, { y: 0, scale: 1, duration: 1.6, ease: "power2.inOut" }, "<")
        // He looks down: the room swings up out of view and the desk top swings up into it.
        .addLabel("down", "+=0.3")
        .fromTo("[data-room]", { filter: "blur(0px) brightness(1)" }, { y: "-42%", scale: 1.3, filter: "blur(10px) brightness(0.6)", duration: 1.2, ease: "power2.in", immediateRender: false }, "down")
        .to("[data-room]", { autoAlpha: 0, duration: 0.5, ease: "none" }, "down+=0.75")
        .fromTo(
          "[data-closed]",
          { autoAlpha: 0, y: "38%", scale: 1.3, filter: "blur(10px) brightness(0.6)" },
          { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px) brightness(1)", duration: 1.3, ease: "power2.out" },
          "down+=0.7",
        )
        // A beat on the closed file, then he opens it: the cover swings over on its spine while
        // he slides the file across to the middle of the desk.
        .set("[data-card]", { autoAlpha: 1 }, "+=0.5")
        .addLabel("open")
        .to("[data-card]", { rotationY: -180, xPercent: ((INSIDE.x + INSIDE.w - COVER.x) / COVER.w) * 100, yPercent: ((INSIDE.y + INSIDE.h / 2 - (COVER.y + COVER.h / 2)) / COVER.h) * 100, scaleX: INSIDE.w / COVER.w, scaleY: INSIDE.h / COVER.h, duration: 1.05, ease: "power2.inOut" }, "open")
        .fromTo("[data-front]", { filter: "brightness(1)" }, { filter: "brightness(1.25)", duration: 0.5, ease: "power1.in", immediateRender: false }, "open")
        .fromTo("[data-back]", { filter: "brightness(1.25)" }, { filter: "brightness(1)", duration: 0.5, ease: "power1.out" }, "open+=0.55")
        .to("[data-open]", { autoAlpha: 1, duration: 0.3, ease: "none" }, "open+=0.3")
        .set("[data-card]", { autoAlpha: 0 })
        .call(handOff, undefined, "+=0.15")
        .to(ref.current, { autoAlpha: 0, duration: 0.45, ease: "none" });
    },
    { scope: ref, dependencies: [show] },
  );

  if (!show) return null;
  return (
    <div
      ref={ref}
      className="fixed inset-0 z-[60] overflow-hidden bg-[#050304] select-none"
      role="presentation"
      onClick={() => tl.current?.progress(1)}
    >
      <div className={`absolute top-1/2 left-1/2 -translate-1/2 ${FRAME}`} style={{ perspective: 2200 }}>
        <Photo data-closed src={PHOTO.closed} className="invisible">
          <DeskAir />
        </Photo>
        <Photo data-open src={PHOTO.open} className="invisible" />
        {/* The cover, lifted out of the closed photo; its back is the inside page of the open one */}
        <div
          data-card
          className="invisible absolute"
          style={{ left: pct(COVER.x, W), top: pct(COVER.y, H), width: pct(COVER.w, W), height: pct(COVER.h, H), transformStyle: "preserve-3d" }}
        >
          <div data-front className="absolute inset-0" style={{ ...crop(PHOTO.closed, COVER), backfaceVisibility: "hidden" }} />
          <div data-back className="absolute inset-0" style={{ ...crop(PHOTO.open, INSIDE), backfaceVisibility: "hidden", transform: "rotateY(180deg)" }} />
        </div>
        <Photo data-room src={PHOTO.room}>
          <RoomAir />
        </Photo>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_40%,transparent_50%,rgba(0,0,0,.55))]" />
      <div data-black className="absolute inset-0 bg-black" />

      <button
        className="absolute right-4 bottom-4 font-mono text-[11px] tracking-widest text-[#8a7480] uppercase hover:text-paper"
        onClick={(e) => {
          e.stopPropagation();
          tl.current?.progress(1);
        }}
      >
        Skip ›
      </button>
    </div>
  );
}
