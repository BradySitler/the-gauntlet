"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import type { MonthSummary } from "../derive";
import { names, caseNo } from "./bits";
import { useNow } from "./hooks";
import { gsap, useGSAP, FULL } from "./gsap";
import { enqueue } from "./stage";
import { EvidenceDesk } from "./tabs/Sightings";

/** One closed month: the folder (already stamped CASE CLOSED) flips open onto that month's evidence and custody log. */
export default function CaseFile({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const [data, setData] = useState<MonthSummary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const now = useNow();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fetch(`/api/month/${key}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [key]);

  useGSAP(
    () => {
      if (!data) return;
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        const tl = gsap
          .timeline()
          .set("[data-closedcover]", { autoAlpha: 1, rotationY: 0 })
          .to("[data-closedcover]", { rotationY: -178, duration: 0.6, ease: "power2.inOut", delay: 0.3 })
          .set("[data-closedcover]", { autoAlpha: 0 });
        return enqueue(tl, -1);
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [!!data] },
  );

  return (
    <div ref={root} className="relative" style={{ perspective: 1400 }}>
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <Link href="/cases" className="font-type text-sm text-muted hover:text-text">← Back in the box</Link>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-type text-3xl sm:text-4xl">{data?.label ?? key}</h1>
          <span className="stamp rotate-[-6deg] text-sm">Case closed</span>
        </div>
        {data && (
          <p className="font-type mt-1 text-muted">
            Final holder: <span className="text-text">{names(data.finalHolders)}</span> · Case #{caseNo(key)}
          </p>
        )}
        {err && <p className="mt-4 text-danger">Couldn&apos;t load this month ({err}).</p>}
      </div>
      {data && <EvidenceDesk summary={data} now={now} title="Evidence" />}

      {/* The closed folder's cover, swung open once the month has loaded */}
      <div
        data-closedcover
        aria-hidden
        className="pointer-events-none invisible absolute inset-x-0 top-0 z-20 h-[calc(100dvh-6rem)] origin-left rounded-[2px_8px_8px_2px] border border-pink-soft/40 bg-gradient-to-br from-[#5a2c4c] via-[#43213a] to-[#2a1525] shadow-[0_30px_60px_-10px_rgba(0,0,0,.9)]"
        style={{ backfaceVisibility: "hidden" }}
      >
        <div className="absolute inset-x-0 top-[38%] text-center">
          <div className="font-type text-4xl tracking-[0.15em] text-paper sm:text-6xl">{(data?.label ?? key).toUpperCase()}</div>
          <div className="mt-3 font-mono text-[10px] tracking-[0.4em] text-pink-soft">CONFIDENTIAL · FINDING GLINDA</div>
        </div>
        <div className="stamp absolute right-6 bottom-10 rotate-[-12deg] text-xl">Case closed</div>
      </div>
    </div>
  );
}
