"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { signOut, useSession } from "./Session";
import LeaveGame from "./LeaveGame";
import Intro from "./Intro";
import Desk from "./Desk";
import { gsap, useGSAP, FULL } from "./gsap";
import { useGame } from "./GameProvider";
import { holdStage, openStage } from "./stage";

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
      <Desk />
      <header className="sticky top-0 z-30 border-b border-black/60 bg-[#0b0705]/85 shadow-[0_6px_20px_rgba(0,0,0,.6)] backdrop-blur">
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
            onClick={(e) => {
              if (on || !files.go || e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              files.go(t.href);
            }}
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

/** Set by RoutedContent: tab links call it to close, slide and swap the case file. */
const files: { go: ((href: string) => void) | null } = { go: null };

const tabIndex = (path: string) => {
  const t = activeTab(path);
  return t ? TABS.findIndex((x) => x.href === t) : TABS.length;
};
const tabLabel = (path: string) => TABS.find((x) => x.href === activeTab(path))?.label ?? "Case file";

function RoutedContent({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState(() => tabLabel(path));
  const busy = useRef(false);
  const incoming = useRef<number | null>(null); // direction of a file being dragged in
  const prev = useRef(tabIndex(path));

  // 1. Close the current file (tab name on the front), 2. slide it off, 3. swap the page.
  useEffect(() => {
    const wrap = wrapRef.current;
    const cover = wrap?.querySelector("[data-cover]");
    files.go = (href) => {
      if (busy.current || !wrap || !cover) return;
      if (!window.matchMedia(FULL).matches) return router.push(href);
      const dir = tabIndex(href) > tabIndex(path) ? 1 : -1;
      busy.current = true;
      holdStage();
      setLabel(tabLabel(path));
      window.scrollTo({ top: 0 });
      gsap
        .timeline({
          onComplete: () => {
            incoming.current = dir;
            setLabel(tabLabel(href));
            router.push(href);
          },
        })
        // The current tab fades out first, then the empty file closes and slides away.
        .to(wrap.querySelector("[data-page]"), { autoAlpha: 0, duration: 0.25, ease: "none" })
        .set(cover, { autoAlpha: 1, rotationY: -178 })
        .to(cover, { rotationY: 0, duration: 0.38, ease: "power2.inOut" })
        .to(wrap, { xPercent: -dir * 115, rotation: -dir * 4, duration: 0.38, ease: "power2.in" }, "+=0.05");
    };
    return () => {
      files.go = null;
    };
  }, [path, router]);

  // 3. Drag the next file in from the other side, then open it.
  useGSAP(
    () => {
      const idx = tabIndex(path);
      const from = prev.current;
      prev.current = idx;
      const dir = incoming.current ?? (idx === from ? 0 : idx > from ? 1 : -1);
      incoming.current = null;
      if (!dir) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        // The page stays hidden until the file is open, then its own animations take over.
        gsap
          .timeline({
            onComplete: () => {
              busy.current = false;
              openStage();
            },
          })
          .set("[data-cover]", { autoAlpha: 1, rotationY: 0 })
          .set("[data-page]", { autoAlpha: 0 })
          .fromTo(wrapRef.current, { xPercent: dir * 115, rotation: dir * 3 }, { xPercent: 0, rotation: 0, duration: 0.5, ease: "power3.out" })
          .to("[data-cover]", { rotationY: -178, duration: 0.42, ease: "power2.inOut" }, "+=0.05")
          // The tab's own animations start as the cover swings clear, with no pause.
          .to("[data-page]", { autoAlpha: 1, duration: 0.15, ease: "none" }, "-=0.15")
          .call(openStage, undefined, "<")
          .set("[data-cover]", { autoAlpha: 0 })
          .set(wrapRef.current, { clearProps: "transform" });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        busy.current = false;
        openStage();
      });
      return () => mm.revert();
    },
    { dependencies: [path], scope: wrapRef },
  );

  return (
    <div className="flex flex-1 flex-col [overflow-x:clip]" style={{ perspective: 1400 }}>
      <div ref={wrapRef} className="relative flex flex-1 flex-col" style={{ transformOrigin: "50% 100%", transformStyle: "preserve-3d" }}>
        <div data-page className="flex flex-1 flex-col">
          {children}
        </div>
        {/* Front cover of the case file: closes over the page with the tab's name on it */}
        <div
          data-cover
          aria-hidden
          className="pointer-events-none invisible absolute inset-x-0 top-0 z-20 h-[calc(100dvh-5.75rem)] origin-left rounded-[2px_8px_8px_2px] border border-pink-soft/40 bg-gradient-to-br from-[#5a2c4c] via-[#43213a] to-[#2a1525] shadow-[0_30px_60px_-10px_rgba(0,0,0,.9)]"
          style={{ backfaceVisibility: "hidden" }}
        >
          <span className="absolute top-3 left-4 rounded-sm border border-pink-soft/40 px-2 py-0.5 font-mono text-[10px] tracking-[0.3em] text-pink-soft">CASE FILE</span>
          <div className="absolute inset-x-0 top-[38%] text-center">
            <div className="font-type text-4xl tracking-[0.2em] text-paper sm:text-6xl">{label.toUpperCase()}</div>
            <div className="mt-3 font-mono text-[10px] tracking-[0.4em] text-pink-soft">CONFIDENTIAL · FINDING GLINDA</div>
          </div>
          <div className="stamp absolute right-6 bottom-10 rotate-[-12deg] text-base">Classified</div>
        </div>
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
