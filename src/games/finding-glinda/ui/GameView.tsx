"use client";
import Link from "next/link";
import { useState } from "react";
import { useGameState, useNow, countdown } from "./hooks";
import { Avatar, GlindaMark, Section, names } from "./bits";
import { RulesSection } from "./Rules";
import { Sightings, Custody, Notes } from "./MonthParts";
import { fmtDateTime, fmtLong } from "@/lib/time";

export default function GameView() {
  const { state, error } = useGameState();
  const now = useNow();
  const [menu, setMenu] = useState(false);

  const nav = [
    ["#rules", "Rules"],
    ["#sightings", "Sightings"],
    ["#custody", "Custody"],
    ["#players", "Players"],
    ["#archive", "Archive"],
  ];

  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-pink text-sm font-black text-[#1a0612]">G</span>
            <span className="text-sm font-bold tracking-[0.2em]">FINDING GLINDA</span>
          </a>
          <nav className="ml-auto hidden items-center gap-5 text-sm text-muted md:flex">
            {nav.map(([h, l]) => (
              <a key={h} href={h} className="hover:text-text">{l}</a>
            ))}
          </nav>
          <Link href="/gm" className="btn-ghost btn ml-auto !px-3 !py-1.5 text-xs md:ml-4">Game Master</Link>
          <button className="btn-ghost btn !px-2.5 !py-1.5 md:hidden" onClick={() => setMenu((m) => !m)} aria-label="Menu">☰</button>
        </div>
        {menu && (
          <nav className="flex flex-col border-t border-line px-4 py-2 md:hidden">
            {nav.map(([h, l]) => (
              <a key={h} href={h} onClick={() => setMenu(false)} className="py-2 text-muted">{l}</a>
            ))}
          </nav>
        )}
      </header>

      <main id="top">
        {/* HERO */}
        <section className="mx-auto grid max-w-6xl gap-6 px-4 pt-10 pb-6 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-14">
          <div>
            <div className="kicker flex items-center gap-2">
              <span className="live-dot" /> Case file {"//"} {state?.inOvertime ? "Overtime" : "Active"}
            </div>
            <h1 className="mt-3 text-5xl leading-[0.95] font-black tracking-tight sm:text-7xl">
              FINDING
              <br />
              <span className="text-pink" style={{ textShadow: "0 0 30px rgba(255,79,163,.5)" }}>GLINDA</span>
            </h1>
            <p className="mt-4 max-w-md text-muted">
              She is small. She is pink. She wants to be in your things. Find her, photograph her, and pass her on before the month runs out.
            </p>

            <div className="panel mt-6 flex items-center gap-4 p-4">
              <Avatar name={state?.holders[0] ?? "?"} size={52} hot />
              <div className="min-w-0">
                <div className="kicker">Last known holder</div>
                <div className="truncate text-2xl font-bold">{state ? names(state.holders) : "…"}</div>
                {state?.holderSince && <div className="text-xs text-muted">since {fmtLong(state.holderSince)}</div>}
              </div>
              <span className="ml-auto text-2xl text-gold" aria-hidden>♛</span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <Timer label={state?.inOvertime ? "Overtime is live" : "Overtime begins in"} target={state?.overtimeAt} now={now} hot={state?.inOvertime} />
              <Timer label="Month ends in" target={state?.monthEndAt} now={now} />
            </div>

            <PhotoDeadline state={state} now={now} />
            {error && <p className="mt-3 text-sm text-danger">Can&apos;t reach the server ({error}). Retrying…</p>}
          </div>

          <HeroCam state={state} />
        </section>

        <RulesSection />

        <Section id="sightings" num="05" kicker={`Evidence board · ${state?.monthLabel ?? "this month"}`} title="Glinda Sightings" blurb="Every confirmed find, with the photo proof. The most recent is first.">
          {state && <Sightings events={state.current.sightings} />}
        </Section>

        <Section id="custody" num="06" kicker="Holder history" title="Chain of Custody" blurb="Everyone who has held her this month, and for how long.">
          {state && <Custody summary={state.current} now={now} />}
        </Section>

        {state && state.current.events.some((e) => e.type === "note" || e.type === "set") && (
          <Section id="log" num="06b" kicker="Rulings & notes" title="Game Master Log">
            <Notes events={state.current.events} />
          </Section>
        )}

        <Section id="players" num="07" kicker="The roster" title="The Players" blurb={`${state?.roster.filter((r) => r.active).length ?? ""} people. Only their things are fair game. Everyone else is off limits.`}>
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

        <Section id="archive" num="08" kicker="Month archive" title="Case Files" blurb="Every filed month, open to read: who held her, where she was hidden, and the pictures to prove it.">
          {state && state.archive.length === 0 && <p className="text-muted">No past months yet. They show up here once a month has entries.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {state?.archive.map((a) => (
              <Link key={a.key} href={`/case/${a.key}`} className="panel block p-5 transition hover:border-pink-deep">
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

        <footer className="mx-auto max-w-6xl px-4 pt-4 pb-16 text-center sm:px-6">
          <p className="kicker">Times shown in America/New York · Updates live</p>
        </footer>
      </main>
    </div>
  );
}

function Timer({ label, target, now, hot }: { label: string; target?: string; now: number; hot?: boolean }) {
  const c = target ? countdown(target, now) : null;
  return (
    <div className={`panel p-4 ${hot ? "glow" : ""}`}>
      <div className="kicker">{label}</div>
      <div className={`num mt-1 text-2xl font-bold sm:text-3xl ${hot ? "text-pink" : ""}`}>{c ? c.text : "--:--:--"}</div>
      {target && <div className="mt-1 text-[11px] text-muted">{fmtLong(target)}</div>}
    </div>
  );
}

function PhotoDeadline({ state, now }: { state: ReturnType<typeof useGameState>["state"]; now: number }) {
  const due = state?.photoDue;
  if (!due) {
    return (
      <div className="panel mt-3 p-4">
        <div className="kicker">Photo deadline</div>
        <div className="mt-1 text-sm text-muted">No photo owed right now. Hid her today? Send the pic by 11:59 PM.</div>
      </div>
    );
  }
  const c = countdown(due.dueAt, now);
  return (
    <div className="panel glow mt-3 p-4">
      <div className="kicker">Photo owed{due.hiddenBy ? ` by ${due.hiddenBy}` : ""}</div>
      <div className={`num mt-1 text-3xl font-bold ${c.done ? "text-danger" : "text-pink"}`}>{c.done ? "OVERDUE" : c.text}</div>
      <div className="mt-1 text-xs text-muted">
        Hidden in {names(due.holders)}&apos;s things at {fmtDateTime(due.hiddenAt)}. Due {fmtDateTime(due.dueAt)}.
      </div>
    </div>
  );
}

function HeroCam({ state }: { state: ReturnType<typeof useGameState>["state"] }) {
  const latest = state?.current.sightings.find((s) => s.photoUrl);
  return (
    <div className="panel scanlines relative min-h-[320px] overflow-hidden" style={{ boxShadow: "0 0 60px -20px rgba(255,79,163,.6)" }}>
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1">
        <span className="live-dot" />
        <span className="kicker !text-text">REC · Cam 04</span>
      </div>
      {latest?.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={latest.photoUrl} alt={`Glinda found in ${names(latest.holders)}'s things`} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_60%,rgba(255,79,163,.35),transparent_60%)]">
          <GlindaMark className="h-48 w-48 drop-shadow-[0_0_30px_rgba(255,79,163,.6)]" />
        </div>
      )}
      <div className="absolute right-0 bottom-0 left-0 z-10 bg-gradient-to-t from-black/80 to-transparent p-4">
        <div className="kicker !text-text">
          {latest ? `Last seen: ${latest.location ?? "somewhere"} · ${fmtDateTime(latest.occurredAt)}` : "She is already in someone's bag"}
        </div>
      </div>
    </div>
  );
}
