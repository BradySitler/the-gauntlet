"use client";
// Temporary versions of the other tabs, reusing the earlier design until each one is redesigned.
import Link from "next/link";
import { useGame } from "../GameProvider";
import { RulesSection } from "../Rules";
import { Sightings, Custody, Notes } from "../MonthParts";
import { Avatar, Section, names } from "../bits";

export function RulesTab() {
  return <RulesSection />;
}

export function SightingsTab() {
  const { state, now } = useGame();
  return (
    <>
      <Section id="sightings" num="01" kicker={`Evidence board · ${state?.monthLabel ?? "this month"}`} title="Glinda Sightings" blurb="Every confirmed find, with the photo proof. The most recent is first.">
        {state && <Sightings events={state.current.sightings} />}
      </Section>
      <Section id="custody" num="02" kicker="Holder history" title="Chain of Custody" blurb="Everyone who has held her this month, and for how long.">
        {state && <Custody summary={state.current} now={now} />}
      </Section>
      {state && state.current.events.some((e) => e.type === "note" || e.type === "set") && (
        <Section id="log" num="03" kicker="Rulings & notes" title="Game Master Log">
          <Notes events={state.current.events} />
        </Section>
      )}
    </>
  );
}

export function PlayersTab() {
  const { state } = useGame();
  return (
    <Section id="players" num="01" kicker="The roster" title="The Players" blurb="Only their things are fair game. Everyone else is off limits.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {state?.roster.map((p, i) => (
          <div key={p.name} className={`panel p-4 ${p.hasHer ? "glow" : ""}`}>
            <div className="flex items-center justify-between">
              <span className="kicker">#{String(i + 1).padStart(2, "0")}</span>
              {p.hasHer && <span className="rounded-full bg-pink px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#1a0612]">HAS HER</span>}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={p.name} size={36} hot={p.hasHer} />
              <div className="min-w-0 truncate text-lg font-semibold">{p.name}</div>
            </div>
            <div className="mt-3 text-xs text-muted">
              <span className="num text-text">{p.findsMonth}</span> {p.findsMonth === 1 ? "find" : "finds"} this month
              <br />
              <span className="num text-text">{p.findsAll}</span> all time
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function CasesTab() {
  const { state } = useGame();
  return (
    <Section id="archive" num="01" kicker="Month archive" title="Case Files" blurb="Every filed month: who held her, where she was hidden, and the pictures to prove it.">
      {state && state.archive.length === 0 && <p className="text-muted">No past months yet. They show up here once a month has entries.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {state?.archive.map((a) => (
          <Link key={a.key} href={`/cases/${a.key}`} className="panel block p-5 transition hover:border-pink-deep">
            <div className="kicker">Case #{a.key.replace("-", "")}</div>
            <div className="mt-1 text-xl font-bold">{a.label}</div>
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-muted">Final holder</span>
              <span className="font-semibold">{names(a.finalHolders)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Sightings</span>
              <span className="num">{a.sightingCount}</span>
            </div>
            <div className="mt-3 text-sm text-pink">Open file →</div>
          </Link>
        ))}
      </div>
    </Section>
  );
}
