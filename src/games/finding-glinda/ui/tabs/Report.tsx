"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HideRequest } from "../../types";
import { useGame } from "../GameProvider";
import { gsap, useGSAP, FULL } from "../gsap";
import { shrinkPhoto } from "../shrink";
import { fmtDateTime, fromLocalInput, toLocalInput } from "@/lib/time";

type Session = { email: string; playerName: string | null } | null;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

export default function Report() {
  const [session, setSession] = useState<Session | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api<{ account: Session }>("/api/player/session").then((r) => setSession(r.account)).catch(() => setSession(null));
  }, []);

  const step = session === undefined ? "loading" : !session ? "auth" : !session.playerName ? "join" : "report";
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap.from("[data-sheet]", { y: 30, autoAlpha: 0, rotation: -1, duration: 0.6 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [step] },
  );

  return (
    <main ref={root} className="mx-auto w-full max-w-xl px-3 py-5 sm:px-6">
      <div className="kicker">Form G-1 · Field report</div>
      <h1 className="font-type mt-1 text-3xl sm:text-4xl">File a report</h1>
      <p className="mt-1 text-sm text-muted">Hid Glinda? Send the Game Master the evidence. Once it&apos;s approved, she goes on the board as Unknown.</p>

      {session && (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span className="truncate">
            Signed in as {session.email}
            {session.playerName ? ` · playing as ${session.playerName}` : ""}
          </span>
          <button
            className="ml-auto shrink-0 underline hover:text-text"
            onClick={async () => {
              await api("/api/player/session", { method: "DELETE" });
              setSession(null);
            }}
          >
            Sign out
          </button>
        </div>
      )}

      <div data-sheet className="mt-4">
        {step === "loading" && <p className="text-muted">Pulling your file…</p>}
        {step === "auth" && <Auth onDone={setSession} />}
        {step === "join" && <Join onDone={setSession} />}
        {step === "report" && session?.playerName && <ReportForm me={session.playerName} />}
      </div>
    </main>
  );
}

/* ---------------- sign up / sign in ---------------- */

function Auth({ onDone }: { onDone: (s: Session) => void }) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="folder space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          const r = await api<{ account: Session }>(`/api/player/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
          onDone(r.account);
        } catch (x) {
          setErr(x instanceof Error ? x.message : "Failed");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex gap-2">
        <button type="button" className="chip" data-on={mode === "signup"} onClick={() => setMode("signup")}>
          New player
        </button>
        <button type="button" className="chip" data-on={mode === "login"} onClick={() => setMode("login")}>
          I have an account
        </button>
      </div>
      <div>
        <label className="kicker" htmlFor="em">Email</label>
        <input id="em" type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </div>
      <div>
        <label className="kicker" htmlFor="pw">Password</label>
        <input
          id="pw"
          type="password"
          className="field mt-1"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          minLength={mode === "signup" ? 8 : undefined}
          required
        />
        {mode === "signup" && <p className="mt-1 text-xs text-muted">At least 8 characters.</p>}
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? "One moment…" : mode === "signup" ? "Create my player" : "Sign in"}</button>
    </form>
  );
}

/* ---------------- join with the game code ---------------- */

function Join({ onDone }: { onDone: (s: Session) => void }) {
  const [code, setCode] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [custom, setCustom] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ open: string[] }>("/api/player/join").then((r) => setOpen(r.open)).catch(() => {});
  }, []);
  return (
    <form
      className="folder space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          const r = await api<{ account: Session }>("/api/player/join", { method: "POST", body: JSON.stringify({ code, name }) });
          onDone(r.account);
        } catch (x) {
          setErr(x instanceof Error ? x.message : "Failed");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label className="kicker" htmlFor="code">Game code</label>
        <input id="code" className="field font-type mt-1 tracking-[0.3em] uppercase" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required />
        <p className="mt-1 text-xs text-muted">Get it from your Game Master.</p>
      </div>
      <div>
        <div className="kicker mb-2">Which player are you?</div>
        {!custom ? (
          <div className="flex flex-wrap gap-2">
            {open.map((n) => (
              <button type="button" key={n} className="chip" data-on={name === n} onClick={() => setName(n)}>
                {n}
              </button>
            ))}
            <button type="button" className="chip" onClick={() => (setCustom(true), setName(""))}>
              I&apos;m not listed
            </button>
          </div>
        ) : (
          <div>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Your name as friends know it" />
            <button type="button" className="mt-1 text-xs text-muted underline" onClick={() => (setCustom(false), setName(""))}>
              Back to the list
            </button>
          </div>
        )}
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || !code || !name.trim()}>{busy ? "Checking…" : "Join the game"}</button>
    </form>
  );
}

/* ---------------- the hide request ---------------- */

const STATUS_LABEL: Record<HideRequest["status"], string> = { pending: "With the GM", accepted: "Approved", rejected: "Rejected" };

function ReportForm({ me }: { me: string }) {
  const { state } = useGame();
  const players = useMemo(() => (state?.roster ?? []).filter((p) => p.active && p.name !== me).map((p) => p.name), [state, me]);
  const [holders, setHolders] = useState<string[]>([]);
  const [when, setWhen] = useState(() => toLocalInput(new Date()));
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [mine, setMine] = useState<HideRequest[]>([]);
  const load = useCallback(() => api<HideRequest[]>("/api/requests").then(setMine).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);

  const blocked = state?.phase === "grace" ? "Grace period: no hiding until it ends." : state?.phase === "upcoming" ? "The next game hasn't started yet." : null;

  return (
    <div className="space-y-5">
      {sent ? (
        <div className="paper relative rotate-[-0.6deg] p-5">
          <div className="stamp absolute top-4 right-4 rotate-[-10deg] !text-[#572649]">Filed</div>
          <div className="font-type text-2xl">Report received.</div>
          <p className="mt-1 text-sm">The Game Master will review it. Once it&apos;s approved, the board shows Glinda as Unknown with your photo.</p>
          <button className="btn mt-4" onClick={() => setSent(false)}>
            File another
          </button>
        </div>
      ) : (
        <form
          className="folder space-y-5 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!file) return setErr("Add the photo of where she is");
            setBusy(true);
            setErr(null);
            try {
              const fd = new FormData();
              holders.forEach((h) => fd.append("holders", h));
              fd.append("hiddenAt", fromLocalInput(when).toISOString());
              fd.append("location", location);
              fd.append("note", note);
              fd.append("photo", await shrinkPhoto(file));
              await api("/api/requests", { method: "POST", body: fd });
              setHolders([]);
              setLocation("");
              setNote("");
              setFile(null);
              setWhen(toLocalInput(new Date()));
              setSent(true);
              load();
            } catch (x) {
              setErr(x instanceof Error ? x.message : "Failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          {blocked && <p className="rounded border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{blocked}</p>}
          <div>
            <div className="kicker">Whose things is she in?</div>
            <p className="mb-2 text-xs text-muted">Pick two if it&apos;s a shared or common spot.</p>
            <div className="flex flex-wrap gap-2">
              {players.map((p) => {
                const on = holders.includes(p);
                return (
                  <button
                    type="button"
                    key={p}
                    className="chip"
                    data-on={on}
                    onClick={() => setHolders(on ? holders.filter((h) => h !== p) : holders.length < 2 ? [...holders, p] : holders)}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="kicker" htmlFor="when">When did you hide her?</label>
            <input id="when" type="datetime-local" className="field mt-1" value={when} onChange={(e) => setWhen(e.target.value)} required />
          </div>
          <div>
            <div className="kicker mb-1">Photo of where she is</div>
            <label className="paper flex cursor-pointer items-center gap-3 p-3">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="h-20 w-20 object-cover" />
              ) : (
                <span className="font-type grid h-20 w-20 place-items-center border border-dashed border-ink/40 text-xs">PHOTO</span>
              )}
              <span className="text-sm">{file ? file.name : "Take or choose a photo"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div>
            <label className="kicker" htmlFor="loc">Where exactly? (only the GM sees this until she&apos;s found)</label>
            <input id="loc" className="field mt-1" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Backpack, front pocket" maxLength={120} />
          </div>
          <div>
            <label className="kicker" htmlFor="note">Note for the GM (optional)</label>
            <input id="note" className="field mt-1" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </div>
          {err && <p className="text-sm text-danger">{err}</p>}
          <button className="btn w-full" disabled={busy || holders.length === 0 || !file}>{busy ? "Sending…" : "Send to the Game Master"}</button>
        </form>
      )}

      {mine.length > 0 && (
        <section>
          <div className="kicker mb-2">Your reports</div>
          <ul className="space-y-2">
            {mine.map((r) => (
              <li key={r.id} className="folder flex items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.photoUrl} alt="" className="h-12 w-12 shrink-0 object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">In {r.holders.join(" & ")}&apos;s things</div>
                  <div className="text-xs text-muted">Hidden {fmtDateTime(r.hiddenAt)}</div>
                  {r.gmNote && <div className="text-xs text-muted">GM: {r.gmNote}</div>}
                </div>
                <span className={`stamp shrink-0 !text-[10px] ${r.status === "rejected" ? "!text-danger" : ""}`}>{STATUS_LABEL[r.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
