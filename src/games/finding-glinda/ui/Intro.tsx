"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "./gsap";

const KEY = "glinda-intro-seen";

/** True once the opening scene has finished (or won't play) this visit. */
export function introDone() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!sessionStorage.getItem(KEY);
  } catch {
    return true;
  }
}
const FILES = [
  { x: -46, y: 14, r: -14, label: "CASE 0419" },
  { x: 38, y: 22, r: 11, label: "CASE 0377" },
  { x: -18, y: -18, r: 7, label: "CASE 0502" },
  { x: 30, y: -10, r: -8, label: "CASE 0288" },
];

/**
 * Opening scene, once per visit: a dark office under a swinging bulb, someone behind the camera
 * tosses case files onto the desk and opens the top one, which becomes the Home tab.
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
      gsap.utils.toArray<HTMLElement>("[data-file]").forEach((el, i) => {
        const f = FILES[i];
        gsap.set(el, { xPercent: -50, yPercent: -50, x: f.x, y: f.y, rotation: f.r });
      });
      gsap.set("[data-top]", { xPercent: -50, yPercent: -50, rotation: -4 });
      // The bulb keeps swinging on its cord the whole time.
      gsap.fromTo("[data-lamp]", { rotation: 7 }, { rotation: -7, duration: 1.6, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.to("[data-glow]", { opacity: 0.82, duration: 0.07, repeat: 5, yoyo: true, delay: 0.3, ease: "none" });

      const t = gsap.timeline({ defaults: { ease: "power2.in" }, onComplete: done });
      tl.current = t;
      t.from("[data-room]", { opacity: 0, duration: 0.6, ease: "none" })
        .from("[data-desk]", { yPercent: 25, opacity: 0, duration: 0.6, ease: "power2.out" }, "<0.1")
        // Thrown from behind the camera: big and blurry, then they slap down on the desk.
        .from("[data-file]", { y: "90vh", scale: 2.6, rotation: (i: number) => (i % 2 ? 40 : -35), filter: "blur(6px)", duration: 0.55, stagger: 0.09 }, "+=0.15")
        .from("[data-top]", { y: "90vh", scale: 2.8, rotation: -30, filter: "blur(6px)", duration: 0.6 }, "-=0.25")
        .to("[data-scene]", { y: 6, duration: 0.05, yoyo: true, repeat: 3, ease: "none" })
        .to("[data-glow]", { opacity: 0.7, duration: 0.05, yoyo: true, repeat: 3, ease: "none" }, "<")
        // Straighten the top file and open it.
        .to("[data-top]", { rotation: 0, duration: 0.45, ease: "power2.inOut" }, "+=0.25")
        .to("[data-cover]", { rotationY: -165, duration: 0.8, ease: "power3.inOut" })
        .to("[data-file], [data-desk], [data-lamp]", { opacity: 0, duration: 0.5, ease: "none" }, "-=0.2")
        // Lean in: the open file fills the screen, then gives way to the real Home tab.
        .to("[data-top]", { y: () => -window.innerHeight * 0.36, scale: () => Math.max(window.innerWidth / 240, window.innerHeight / 170) * 1.15, duration: 0.9, ease: "power2.inOut" }, "<")
        .call(handOff)
        .to(ref.current, { opacity: 0, duration: 0.3, ease: "none" });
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
      <div data-scene className="absolute inset-0">
        <div data-room className="absolute inset-0">
          {/* Pool of light from the bulb */}
          <div
            data-glow
            className="absolute inset-0"
            style={{ background: "radial-gradient(ellipse 55% 45% at 50% 62%, rgba(255,214,150,.22), rgba(122,52,100,.08) 55%, transparent 75%)" }}
          />
          {/* Cord + bulb, swinging from the ceiling */}
          <div data-lamp className="absolute top-0 left-1/2 h-[34vh] w-0 origin-top">
            <div className="absolute top-0 left-[-1px] h-full w-[2px] bg-[#2b2226]" />
            <div className="absolute bottom-[-6px] left-[-12px] h-4 w-6 rounded-t-sm bg-[#3a3032]" />
            <div
              className="absolute bottom-[-30px] left-[-11px] h-7 w-[22px] rounded-full"
              style={{ background: "radial-gradient(circle at 50% 40%, #fff8e0, #ffd27a 45%, #d98a2b 80%)", boxShadow: "0 0 40px 18px rgba(255,200,120,.45), 0 0 140px 60px rgba(255,190,110,.15)" }}
            />
          </div>
        </div>

        {/* The desk */}
        <div
          data-desk
          className="absolute right-[-10%] bottom-0 left-[-10%] h-[46vh]"
          style={{
            clipPath: "polygon(14% 0, 86% 0, 100% 100%, 0 100%)",
            background:
              "radial-gradient(ellipse 50% 70% at 50% 10%, rgba(255,200,130,.25), transparent 70%), repeating-linear-gradient(92deg, #2a1810 0 14px, #32200f 14px 22px, #26160d 22px 40px), #2a1810",
          }}
        />

        {/* Case files land in the middle of the desk */}
        <div className="absolute bottom-[14vh] left-1/2 h-0 w-0">
          {FILES.map((f, i) => (
            <div
              key={i}
              data-file
              className="absolute h-[150px] w-[210px] rounded-[2px_6px_6px_6px] border border-[#4a2c43] bg-gradient-to-b from-[#3a2033] to-[#241420] shadow-[0_20px_30px_-10px_rgba(0,0,0,.9)] sm:h-[190px] sm:w-[260px]"
            >
              <span className="absolute -top-3 left-3 rounded-t-sm border border-b-0 border-[#4a2c43] bg-[#3a2033] px-2 font-mono text-[9px] tracking-widest text-[#c98fb8]">
                {f.label}
              </span>
            </div>
          ))}
          {/* Top file: this one opens into the Home tab */}
          <div data-top className="absolute">
            <div className="relative h-[170px] w-[240px] sm:h-[210px] sm:w-[300px]" style={{ perspective: 800 }}>
              {/* Inside page */}
              <div className="paper absolute inset-0 p-3 text-[#241820]">
                <div className="font-type text-[10px] tracking-[0.25em] opacity-70">SUBJECT: GLINDA</div>
                <div className="font-type mt-2 text-xl">Finding Glinda</div>
                <div className="mt-2 space-y-1.5">
                  <div className="h-1.5 w-4/5 bg-[#241820]/20" />
                  <div className="h-1.5 w-3/5 bg-[#241820]/20" />
                  <div className="h-1.5 w-2/3 bg-[#241820]/20" />
                </div>
                <div className="stamp absolute right-3 bottom-3 rotate-[-10deg] !text-[10px] !text-[#572649]">Classified</div>
              </div>
              {/* Cover, hinged on the left */}
              <div
                data-cover
                className="absolute inset-0 origin-left rounded-[2px_6px_6px_6px] border border-[#5a3452] bg-gradient-to-b from-[#5a2c4c] to-[#3a1c31] shadow-[0_24px_40px_-12px_rgba(0,0,0,.95)]"
                style={{ backfaceVisibility: "hidden" }}
              >
                <span className="absolute -top-3 left-3 rounded-t-sm border border-b-0 border-[#5a3452] bg-[#5a2c4c] px-2 font-mono text-[9px] tracking-widest text-paper">
                  CASE FILE
                </span>
                <div className="font-type absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-lg tracking-[0.3em] text-paper/90">FINDING GLINDA</div>
                <div className="absolute right-3 bottom-2 font-mono text-[9px] tracking-widest text-[#c98fb8]">CONFIDENTIAL</div>
              </div>
            </div>
          </div>
        </div>
      </div>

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
