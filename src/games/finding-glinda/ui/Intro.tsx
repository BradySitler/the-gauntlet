"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "./gsap";
import { Atmosphere, OfficePhoto, SPOT, ambience } from "./Desk";

const KEY = "glinda-intro-seen";

/** True once the opening scene has finished (or won't play) this visit. */
export function introDone() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!sessionStorage.getItem(KEY);
  } catch {
    return true;
  }
}

/**
 * Opening scene, once per visit: the lights come up on the detective's office, he sits down,
 * looks down at the confidential folder on his desk and opens it, which becomes the Home tab.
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
      const cam = "[data-cam]";
      gsap.set(cam, { transformOrigin: `${SPOT.folder.x}% ${SPOT.folder.y}%` });
      const t = gsap.timeline({ onComplete: done });
      tl.current = t;
      t
        // Lights up: the bulb stutters on.
        .fromTo("[data-black]", { autoAlpha: 1 }, { autoAlpha: 0.55, duration: 0.07, ease: "none" }, 0.3)
        .to("[data-black]", { autoAlpha: 0.95, duration: 0.09, ease: "none" })
        .to("[data-black]", { autoAlpha: 0, duration: 0.9, ease: "power2.out" }, "+=0.15")
        // He sits down: the view sinks and settles.
        .fromTo(cam, { y: "-6%", scale: 1.08 }, { y: 0, scale: 1, duration: 1.6, ease: "power2.inOut" }, "<")
        // Then looks down at the folder in front of him.
        .to(cam, { scale: 3.4, duration: 1.5, ease: "power3.inOut" }, "+=0.35")
        .to("[data-vignette]", { autoAlpha: 0, duration: 0.6, ease: "none" }, "<0.6")
        // Close enough: the real folder takes over and flips open.
        .fromTo("[data-folder]", { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: "power1.out" }, "-=0.3")
        .to("[data-cover]", { rotationY: -170, duration: 0.85, ease: "power3.inOut" }, "+=0.1")
        .call(handOff, undefined, "-=0.3")
        .to(ref.current, { autoAlpha: 0, duration: 0.35, ease: "none" }, "-=0.3");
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
      <OfficePhoto>
        <Atmosphere />
      </OfficePhoto>
      <div data-vignette className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_40%,transparent_45%,rgba(0,0,0,.6))]" />

      {/* The confidential folder, up close: its cover opens on the Home tab */}
      <div data-folder className="invisible absolute inset-0 grid place-items-center" style={{ perspective: 1400 }}>
        <div className="relative h-[min(82vh,720px)] w-[min(94vw,1100px)]">
          <div className="sheet absolute inset-3 p-6 sm:p-10">
            <div className="font-mono text-xs tracking-[0.3em] text-muted">SUBJECT: GLINDA</div>
            <div className="font-type ink mt-3 text-3xl sm:text-5xl">Finding Glinda</div>
          </div>
          <div data-cover className="manila absolute inset-0 origin-left" style={{ backfaceVisibility: "hidden" }}>
            <div className="ink-stamp stamp absolute top-1/2 left-1/2 -translate-1/2 rotate-[-3deg] !border-[3px] !px-4 text-3xl !tracking-[0.12em] sm:text-5xl">
              Confidential
            </div>
          </div>
        </div>
      </div>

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
