"use client";
// Desk objects shared by more than one tab.
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { gsap, useGSAP, FULL } from "./gsap";

export type FolderItem = { key: string; tab: string; title: string; sub?: string; href?: string; onOpen?: () => void };

/**
 * Hanging file folders seen from above: each is a strip with a plum tab sticking up, staggered
 * left to right like a real drawer. Used by the Rules drawer and the Case Files box.
 */
export function HangingFolders({ items }: { items: FolderItem[] }) {
  return (
    <ul className="space-y-[-6px]">
      {items.map((it, i) => {
        const body = (
          <>
            <span
              className="font-type absolute -top-[22px] rounded-t-md border border-b-0 border-pink-soft/40 bg-pink px-3 pt-1 pb-0.5 text-[11px] tracking-[0.18em] whitespace-nowrap text-paper uppercase"
              style={{ left: `${6 + ((i * 23) % 60)}%` }}
            >
              {it.tab}
            </span>
            <span className="font-type block truncate text-lg text-ink sm:text-xl">{it.title}</span>
            {it.sub && <span className="block truncate text-sm text-ink/65">{it.sub}</span>}
          </>
        );
        const cls =
          "relative mt-7 block w-full rounded-[2px_2px_4px_4px] border-t-4 border-[#c9b48c] bg-gradient-to-b from-[#e2d2b0] to-[#cdb88f] px-4 pt-3 pb-4 text-left shadow-[0_-2px_0_rgba(0,0,0,.35),0_10px_18px_-10px_rgba(0,0,0,.9)] transition-transform duration-200 hover:-translate-y-1.5 focus-visible:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-pink-soft";
        return (
          <li key={it.key} data-folder>
            {it.href ? (
              <Link href={it.href} className={cls}>
                {body}
              </Link>
            ) : (
              <button type="button" onClick={it.onOpen} className={cls}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A paper sheet pulled out onto the desk, over everything, until it is put back. */
export function Sheet({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline()
          .from("[data-veil]", { autoAlpha: 0, duration: 0.25, ease: "none" })
          .from("[data-sheet]", { y: 260, rotation: 3, autoAlpha: 0, duration: 0.5, ease: "power3.out" }, "<0.05");
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-40 overflow-y-auto">
      <div data-veil className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative mx-auto flex min-h-full max-w-2xl items-start px-3 py-6 sm:items-center sm:py-12">
        <div data-sheet className="paper relative w-full rotate-[-0.6deg] px-5 pt-6 pb-6 sm:px-9 sm:pt-9">
          <button type="button" onClick={onClose} className="font-type absolute top-2 right-3 text-sm text-ink/60 underline hover:text-ink">
            Put it back
          </button>
          {children}
        </div>
      </div>
    </div>
  );
}

/** A steel paper clip holding the subject card to the file. */
export function PaperClip({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 48" className={`pointer-events-none drop-shadow-[1px_2px_1px_rgba(0,0,0,.6)] ${className}`} aria-hidden>
      <path d="M6 14 V38 a4 4 0 0 0 8 0 V8 a6 6 0 0 0 -12 0 V36" fill="none" stroke="#b9b4ad" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
