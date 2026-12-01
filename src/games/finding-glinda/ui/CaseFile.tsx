"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import type { MonthSummary } from "../derive";
import { Sightings, Custody, Notes } from "./MonthParts";
import { Section, names } from "./bits";
import { useNow } from "./hooks";

export default function CaseFile({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const [data, setData] = useState<MonthSummary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const now = useNow();
  useEffect(() => {
    fetch(`/api/month/${key}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [key]);

  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/#archive" className="text-sm text-muted hover:text-text">← Back to the case board</Link>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <div className="kicker">Case #{key.replace("-", "")} {"//"} Filed</div>
        <h1 className="mt-2 text-4xl font-black sm:text-5xl">{data?.label ?? key}</h1>
        {data && (
          <p className="mt-2 text-muted">
            Final holder: <span className="font-semibold text-text">{names(data.finalHolders)}</span> · {data.sightings.length} sightings
          </p>
        )}
        {err && <p className="mt-4 text-danger">Couldn&apos;t load this month ({err}).</p>}
      </div>
      {data && (
        <>
          <Section id="sightings" num="01" kicker="Evidence" title="Sightings">
            <Sightings events={data.sightings} />
          </Section>
          <Section id="custody" num="02" kicker="Holder history" title="Chain of Custody">
            <Custody summary={data} now={now} />
          </Section>
          {data.events.some((e) => e.type === "note" || e.type === "set") && (
            <Section id="log" num="03" kicker="Rulings & notes" title="Game Master Log">
              <Notes events={data.events} />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
