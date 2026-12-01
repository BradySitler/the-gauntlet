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
            <Link href="/gm" className="ml-auto shrink-0 rounded-sm border border-pink-soft/50 bg-pink/40 px-2 py-1 whitespace-nowrap text-[10px] font-bold tracking-[0.14em] text-paper uppercase hover:bg-pink">
              GM page
            </Link>
          ) : (
          <Link href="/report" className="ml-auto shrink-0 rounded-sm border border-pink-soft/50 bg-pink/40 px-2 py-1 whitespace-nowrap text-[10px] font-bold tracking-[0.14em] text-paper uppercase hover:bg-pink">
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
  const mainRef = useRef<HTMLDivElement>(null);
  // Each tab's content eases in when you switch to it.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap.fromTo(mainRef.current, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, clearProps: "transform" });
      });
      return () => mm.revert();
    },
    { dependencies: [path], revertOnUpdate: true },
  );
  return (
    <div ref={mainRef} className="flex flex-1 flex-col">
      {children}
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
