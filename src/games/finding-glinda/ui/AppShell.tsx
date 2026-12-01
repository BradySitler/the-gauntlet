"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useRef, useState, type ReactNode } from "react";
import { signOut, useSession } from "./Session";
import LeaveGame from "./LeaveGame";
import Intro from "./Intro";
import { gsap, useGSAP, FULL } from "./gsap";
import { useGame } from "./GameProvider";

export const TABS = [
  { href: "/", label: "Home" },
  { href: "/rules", label: "Rules" },
  { href: "/sightings", label: "Sightings" },
  { href: "/players", label: "Players" },
  { href: "/cases", label: "Case Files" },
] as const;

function activeTab(path: string) {
  if (path === "/") return "/";
  return TABS.find((t) => t.href !== "/" && path.startsWith(t.href))?.href ?? null;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { state } = useGame();
  const { session, reload } = useSession();
  const gm = session.game?.role === "gm";
  return (
    <div className="flex min-h-dvh flex-col">
      <Intro />
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="font-type grid h-7 w-7 place-items-center rounded-sm border border-pink-soft/50 bg-pink text-base text-paper">G</span>
            <span className="leading-none">
              <span className="font-type block text-sm whitespace-nowrap tracking-[0.1em] sm:text-base sm:tracking-[0.18em]">FINDING GLINDA</span>
              <span className="kicker block !text-[9px] whitespace-nowrap !tracking-[0.2em] sm:!tracking-[0.3em]">Case file · Classified</span>
            </span>
          </Link>
          {state?.inOvertime && (
            <span className="stamp !px-1.5 !py-0 text-[10px]">OVERTIME</span>
          )}
          {gm ? (
            <Link href="/gm" className="ml-auto shrink-0 rounded-sm border border-pink-soft/50 bg-pink/40 px-1.5 py-1 whitespace-nowrap text-[10px] font-bold tracking-[0.06em] sm:px-2 sm:tracking-[0.14em] text-paper uppercase hover:bg-pink">
              GM page
            </Link>
          ) : (
          <Link href="/report" className="ml-auto shrink-0 rounded-sm border border-pink-soft/50 bg-pink/40 px-1.5 py-1 whitespace-nowrap text-[10px] font-bold tracking-[0.06em] sm:px-2 sm:tracking-[0.14em] text-paper uppercase hover:bg-pink">
            File a report
          </Link>
          )}
          <button
            className="shrink-0 text-xs whitespace-nowrap text-muted underline hover:text-text"
            onClick={async () => {
              await signOut();
              await reload();
            }}
          >
            Sign out
          </button>
        </div>
        <Suspense fallback={<TabBar current={null} />}>
          <RoutedTabBar />
        </Suspense>
      </header>
      <Suspense fallback={<div className="flex flex-1 flex-col">{children}</div>}>
        <RoutedContent>{children}</RoutedContent>
      </Suspense>
    </div>
  );
}

function RoutedTabBar() {
  return <TabBar current={activeTab(usePathname())} />;
}

function TabBar({ current }: { current: string | null }) {
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  // Slide the pink underline to the active tab.
  useGSAP(
    () => {
      const nav = navRef.current;
      const bar = barRef.current;
      const link = current ? nav?.querySelector<HTMLElement>(`[data-tab="${current}"]`) : null;
      if (!nav || !bar) return;
      if (!link) {
        gsap.set(bar, { autoAlpha: 0 });
        return;
      }
      const place = (animate: boolean) => {
        const vars = { x: link.offsetLeft, scaleX: link.offsetWidth, autoAlpha: 1 };
        if (animate) gsap.to(bar, { ...vars, duration: 0.45, ease: "power3.inOut" });
        else gsap.set(bar, vars);
      };
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      place(!first.current && !reduced);
      link.scrollIntoView({ block: "nearest", inline: "center", behavior: first.current ? "auto" : "smooth" });
      first.current = false;
      const onResize = () => place(false);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    },
    { dependencies: [current], scope: navRef },
  );

  return (
    <nav ref={navRef} className="relative mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 sm:px-4 [scrollbar-width:none]" aria-label="Sections">
      {TABS.map((t) => {
        const on = t.href === current;
        return (
          <Link
            key={t.href}
            href={t.href}
            data-tab={t.href}
            aria-current={on ? "page" : undefined}
            className={`shrink-0 px-3 py-2.5 text-xs font-bold tracking-[0.14em] uppercase transition-colors ${on ? "text-text" : "text-muted hover:text-text"}`}
          >
            {t.label}
          </Link>
        );
      })}
      <LeaveTab />
      <span
        ref={barRef}
        aria-hidden
        className="invisible absolute bottom-0 left-0 h-[2px] w-px origin-left rounded-full bg-pink-soft"
        style={{ boxShadow: "0 0 12px rgba(122,52,100,.8)" }}
      />
    </nav>
  );
}

function RoutedContent({ children }: { children: ReactNode }) {
  const path = usePathname();
  const wrapRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const prev = useRef<number | null>(null);
  // Switching tabs swipes through the files: the old file slides off one way, the new one slides in from the other.
  useGSAP(
    () => {
      const t = activeTab(path);
      const idx = t ? TABS.findIndex((x) => x.href === t) : TABS.length;
      const from = prev.current;
      prev.current = idx;
      if (from === null || from === idx) return; // first load: the opening scene handles it
      const dir = idx > from ? 1 : -1;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .fromTo("[data-outgoing]", { autoAlpha: 1, xPercent: 0, rotation: 0 }, { autoAlpha: 0, xPercent: -dir * 105, rotation: -dir * 7, duration: 0.45, ease: "power2.in" }, 0)
          .fromTo(mainRef.current, { xPercent: dir * 70, rotation: dir * 5, autoAlpha: 0.4 }, { xPercent: 0, rotation: 0, autoAlpha: 1, duration: 0.6, clearProps: "transform,opacity,visibility" }, 0.12);
      });
      return () => mm.revert();
    },
    { dependencies: [path], scope: wrapRef },
  );
  return (
    <div ref={wrapRef} className="relative flex flex-1 flex-col [overflow-x:clip]">
      <div ref={mainRef} className="flex flex-1 flex-col" style={{ transformOrigin: "50% 100%" }}>
        {children}
      </div>
      {/* Stand-in for the file being swiped away */}
      <div
        data-outgoing
        aria-hidden
        className="pointer-events-none invisible absolute inset-x-3 top-4 bottom-0 origin-bottom rounded-[2px_8px_0_0] border border-pink-soft/40 bg-gradient-to-b from-[#4a2440] to-[#21121c] shadow-[0_30px_60px_-10px_rgba(0,0,0,.9)] sm:inset-x-6"
      >
        <span className="absolute -top-3 left-4 rounded-t-sm border border-b-0 border-pink-soft/40 bg-[#4a2440] px-3 py-0.5 font-mono text-[9px] tracking-widest text-pink-soft">CASE FILE</span>
      </div>
    </div>
  );
}

function LeaveTab() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 px-3 py-2.5 text-xs font-bold tracking-[0.14em] text-muted uppercase transition-colors hover:text-danger"
      >
        Leave game
      </button>
      {open && <LeaveGame onClose={() => setOpen(false)} />}
    </>
  );
}
