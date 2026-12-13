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

type Edge = "left" | "right" | "top" | "bottom";

/** Each tab is an object with its own spot at the edge of the desk: it comes in from there and is pushed back there. */
export const TABS = [
  { href: "/", label: "Home", edge: "left" },
  { href: "/rules", label: "Rules", edge: "bottom" },
  { href: "/sightings", label: "Sightings", edge: "right" },
  { href: "/players", label: "Players", edge: "right" },
  { href: "/cases", label: "Case Files", edge: "top" },
] as const satisfies readonly { href: string; label: string; edge: Edge }[];

function activeTab(path: string) {
  if (path === "/") return "/";
  return TABS.find((t) => t.href !== "/" && path.startsWith(t.href))?.href ?? null;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { state } = useGame();
  const { session, reload } = useSession();
  const gm = session.game?.role === "gm";
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(2.75rem+env(safe-area-inset-bottom))]">
      <Intro />
      <Desk />
      <header className="sticky top-0 z-30 border-b border-black/60 bg-[#0b0705]/70 shadow-[0_6px_20px_rgba(0,0,0,.6)] backdrop-blur">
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
      </header>
      <Suspense fallback={<div className="flex flex-1 flex-col">{children}</div>}>
        <RoutedContent>{children}</RoutedContent>
      </Suspense>
      <Suspense fallback={<TabBar current={null} />}>
        <RoutedTabBar />
      </Suspense>
    </div>
  );
}

function RoutedTabBar() {
  return <TabBar current={activeTab(usePathname())} />;
}

/** Plum folder tabs sticking out from under the desk blotter; the open one sits raised. */
function TabBar({ current }: { current: string | null }) {
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current?.querySelector(`[data-tab="${current}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current]);

  return (
    <nav
      ref={navRef}
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-start gap-1 overflow-x-auto border-t border-[#4a2c43] bg-[#120a0f]/95 px-2 pt-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur [scrollbar-width:none] sm:justify-center sm:gap-2"
    >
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
            className={`font-type shrink-0 rounded-t-md border border-b-0 px-3.5 pt-1.5 pb-2 text-xs tracking-[0.14em] uppercase transition-[transform,background-color,color] duration-300 ${
              on
                ? "-translate-y-1 border-pink-soft/60 bg-pink text-paper shadow-[0_-6px_16px_-6px_rgba(122,52,100,.9)]"
                : "border-[#4a2c43] bg-[#2a1725] text-muted hover:-translate-y-0.5 hover:text-text"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
      <LeaveTab />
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
const tabEdge = (path: string): Edge => TABS.find((x) => x.href === activeTab(path))?.edge ?? "right";
// Only Home is a case file with a front cover; the other tabs open their own object (drawer, box, Rolodex...).
const hasCover = (path: string) => path === "/";

/** Where an object sits when it has been pushed off the desk toward its edge. */
function offDesk(edge: Edge, el: HTMLElement) {
  const w = window.innerWidth * 1.15;
  if (edge === "left") return { x: -w, y: 0, rotation: -4 };
  if (edge === "right") return { x: w, y: 0, rotation: 4 };
  if (edge === "bottom") return { x: 0, y: window.innerHeight, rotation: 1.5 };
  return { x: 0, y: -(el.offsetHeight + 120), rotation: -1.5 };
}

function RoutedContent({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState(() => tabLabel(path));
  const busy = useRef(false);
  const incoming = useRef(false); // a tab swap just pushed the old object away
  const prev = useRef(tabIndex(path));

  // Push the current object off the desk toward its own edge (Home closes its cover first), then swap the page.
  useEffect(() => {
    const wrap = wrapRef.current;
    const cover = wrap?.querySelector("[data-cover]");
    files.go = (href) => {
      if (busy.current || !wrap || !cover) return;
      if (!window.matchMedia(FULL).matches) return router.push(href);
      busy.current = true;
      holdStage();
      setLabel(tabLabel(path));
      window.scrollTo({ top: 0 });
      const tl = gsap.timeline({
        onComplete: () => {
          incoming.current = true;
          setLabel(tabLabel(href));
          router.push(href);
        },
      });
      if (hasCover(path))
        tl.to(wrap.querySelector("[data-page]"), { autoAlpha: 0, duration: 0.25, ease: "none" })
          .set(cover, { autoAlpha: 1, rotationY: -178 })
          .to(cover, { rotationY: 0, duration: 0.38, ease: "power2.inOut" });
      tl.to(wrap, { ...offDesk(tabEdge(path), wrap), duration: 0.38, ease: "power2.in" }, "+=0.05");
    };
    return () => {
      files.go = null;
    };
  }, [path, router]);

  // Pull the next object in from its own edge, then open it (Home's cover; other tabs open themselves).
  useGSAP(
    () => {
      const idx = tabIndex(path);
      const moved = incoming.current || idx !== prev.current;
      prev.current = idx;
      incoming.current = false;
      if (!moved) return;
      const wrap = wrapRef.current!;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        // The page stays hidden until the file is open, then its own animations take over.
        const done = () => {
          busy.current = false;
          openStage();
        };
        const tl = gsap.timeline({ onComplete: done });
        if (hasCover(path)) tl.set("[data-cover]", { autoAlpha: 1, rotationY: 0 }).set("[data-page]", { autoAlpha: 0 });
        else tl.set("[data-cover]", { autoAlpha: 0 }).set("[data-page]", { autoAlpha: 1 });
        tl.fromTo(wrap, offDesk(tabEdge(path), wrap), { x: 0, y: 0, rotation: 0, duration: 0.5, ease: "power3.out" });
        if (hasCover(path))
          tl.to("[data-cover]", { rotationY: -178, duration: 0.42, ease: "power2.inOut" }, "+=0.05")
            // The tab's own animations start as the cover swings clear, with no pause.
            .to("[data-page]", { autoAlpha: 1, duration: 0.15, ease: "none" }, "-=0.15")
            .call(openStage, undefined, "<")
            .set("[data-cover]", { autoAlpha: 0 });
        tl.set(wrap, { clearProps: "transform" });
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
          className="pointer-events-none invisible absolute inset-x-0 top-0 z-20 h-[calc(100dvh-6rem)] origin-left rounded-[2px_8px_8px_2px] border border-pink-soft/40 bg-gradient-to-br from-[#5a2c4c] via-[#43213a] to-[#2a1525] shadow-[0_30px_60px_-10px_rgba(0,0,0,.9)]"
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
        className="font-type shrink-0 px-3 pt-1.5 pb-2 text-xs tracking-[0.14em] text-muted uppercase transition-colors hover:text-danger"
      >
        Leave game
      </button>
      {open && <LeaveGame onClose={() => setOpen(false)} />}
    </>
  );
}
