"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { gsap, useGSAP, FULL } from "./gsap";
import { defaultRound } from "../derive";
import { fromLocalInput, monthKey, toLocalInput } from "@/lib/time";

export type SessionGame = { name: string; role: "gm" | "player"; playerName: string | null; code?: string };
export type Session = { account: { email: string } | null; game: SessionGame | null };

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

type Ctx = { session: Session; reload: () => Promise<void> };
const SessionCtx = createContext<Ctx>({ session: { account: null, game: null }, reload: async () => {} });
export const useSession = () => useContext(SessionCtx);

/** Loads who is signed in. Without a session it shows the log-in screen; without a game, the New Game screen. */
export function SessionGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const router = useRouter();
  const [loginKey, setLoginKey] = useState(0);
  const reload = useCallback(
    () => api<Session>("/api/player/session").then(setSession, () => setSession({ account: null, game: null })),
    [],
  );
  useEffect(() => {
    api<Session>("/api/player/session").then(setSession, () => setSession({ account: null, game: null }));
  }, []);

  if (!session) return <Shell><p className="font-type mt-16 text-center text-muted">Pulling your file…</p></Shell>;
  // Logging in, creating or joining always lands on Home.
  const home = () => (router.push("/"), reload());
  // "Sign in" resets the form to log-in mode (it may be on "create account").
  if (!session.account) return <Shell onSignIn={() => setLoginKey((k) => k + 1)}><Login key={loginKey} onDone={home} /></Shell>;
  if (!session.game) return <Shell email={session.account.email} onSignOut={reload}><NewGame onDone={home} /></Shell>;
  return <SessionCtx.Provider value={{ session, reload }}>{children}</SessionCtx.Provider>;
}

export async function signOut() {
  await api("/api/player/session", { method: "DELETE" });
}

/* ---------------- frame for the screens before the game ---------------- */

function Shell({ children, email, onSignOut, onSignIn }: { children: ReactNode; email?: string; onSignOut?: () => void; onSignIn?: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-4">
          <span className="font-type grid h-7 w-7 place-items-center rounded-sm border border-pink-soft/50 bg-pink text-base text-paper">G</span>
          <span className="leading-none">
            <span className="font-type block text-base tracking-[0.18em]">FINDING GLINDA</span>
            <span className="kicker block !text-[9px] !tracking-[0.3em]">Case file · Classified</span>
          </span>
          {email && onSignOut && (
            <button
              className="ml-auto text-xs text-muted underline hover:text-text"
              onClick={async () => {
                await signOut();
                onSignOut();
              }}
            >
              Sign out
            </button>
          )}
          {onSignIn && (
            <button className="btn ml-auto !px-3 !py-1.5 text-xs" onClick={onSignIn}>
              Sign in
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
        {email && <p className="mb-3 truncate text-xs text-muted">Signed in as {email}</p>}
        {children}
      </main>
    </div>
  );
}

function useEnter(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap.from("[data-sheet]", { y: 24, autoAlpha: 0, rotation: -0.8, duration: 0.55, stagger: 0.08 });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [dep], revertOnUpdate: true },
  );
  return ref;
}

function useBusy() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  return { busy, err, run };
}

/* ---------------- log in / sign up ---------------- */

function Login({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, err, run } = useBusy();
  const ref = useEnter(null);
  return (
    <div ref={ref}>
      <div data-sheet>
        <div className="kicker">Restricted · Authorized personnel only</div>
        <h1 className="font-type mt-1 text-3xl">{mode === "login" ? "Log in" : "Create your account"}</h1>
        <p className="mt-1 text-sm text-muted">Use your email and a password.</p>
      </div>
      <form
        data-sheet
        className="folder mt-5 space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api(`/api/player/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
            onDone();
          });
        }}
      >
        <div>
          <label className="kicker" htmlFor="em">Email</label>
          <input id="em" type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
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
        <button className="btn w-full" disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Log in" : "Create account"}</button>
        <p className="text-center text-sm text-muted">
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button type="button" className="text-pink-soft underline" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? "Create an account" : "Log in"}
          </button>
        </p>
      </form>
    </div>
  );
}

/* ---------------- the New Game screen ---------------- */

function NewGame({ onDone }: { onDone: () => void }) {
  const [pick, setPick] = useState<"create" | "join" | "claim" | null>(null);
  const ref = useEnter(pick);
  return (
    <div ref={ref}>
      <div data-sheet>
        <div className="kicker">New game</div>
        <h1 className="font-type mt-1 text-3xl">You&apos;re not on a case yet.</h1>
      </div>
      {!pick && (
        <div className="mt-5 grid gap-3">
          <button data-sheet className="folder p-5 text-left transition-[filter] hover:brightness-110" onClick={() => setPick("create")}>
            <div className="font-type text-xl">Create New Game as GM</div>
            <p className="mt-1 text-sm text-muted">Run the game: pick a game code, set the dates, approve hides.</p>
          </button>
          <button data-sheet className="folder p-5 text-left transition-[filter] hover:brightness-110" onClick={() => setPick("join")}>
            <div className="font-type text-xl">Join Game as Player</div>
            <p className="mt-1 text-sm text-muted">Enter the game code from your Game Master.</p>
          </button>
          <button data-sheet className="mt-2 text-xs text-muted underline" onClick={() => setPick("claim")}>
            Run the original Finding Glinda game? Bring it over
          </button>
        </div>
      )}
      {pick && (
        <div data-sheet className="mt-5">
          <button className="mb-3 text-xs text-muted underline" onClick={() => setPick(null)}>
            ← Back
          </button>
          {pick === "create" && <CreateGame onDone={onDone} />}
          {pick === "join" && <JoinGame onDone={onDone} />}
          {pick === "claim" && <ClaimGame onDone={onDone} />}
        </div>
      )}
    </div>
  );
}

function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      id="code"
      className="field font-type mt-1 tracking-[0.3em] uppercase"
      maxLength={10}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^A-Za-z0-9_-]/g, ""))}
      autoComplete="off"
      required
    />
  );
}

function CreateGame({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("Finding Glinda");
  const [code, setCode] = useState("");
  const [round, setRound] = useState(() => {
    const r = defaultRound(monthKey(new Date()));
    return { name: r.name, startsAt: toLocalInput(new Date(r.startsAt)), overtimeAt: toLocalInput(new Date(r.overtimeAt)), endsAt: toLocalInput(new Date(r.endsAt)), graceEndsAt: toLocalInput(new Date(r.graceEndsAt)) };
  });
  const { busy, err, run } = useBusy();
  const date = (k: "startsAt" | "overtimeAt" | "endsAt" | "graceEndsAt", label: string, hint?: string) => (
    <div>
      <label className="kicker" htmlFor={k}>{label}</label>
      <input id={k} type="datetime-local" className="field mt-1" value={round[k]} onChange={(e) => setRound({ ...round, [k]: e.target.value })} required />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
  return (
    <form
      className="folder space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const iso = (v: string) => fromLocalInput(v).toISOString();
          await api("/api/games", {
            method: "POST",
            body: JSON.stringify({
              name,
              code,
              round: { name: round.name, startsAt: iso(round.startsAt), overtimeAt: iso(round.overtimeAt), endsAt: iso(round.endsAt), graceEndsAt: iso(round.graceEndsAt) },
            }),
          });
          onDone();
        });
      }}
    >
      <div className="font-type text-xl">Create New Game as GM</div>
      <div>
        <label className="kicker" htmlFor="gname">Game name</label>
        <input id="gname" className="field mt-1" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div>
        <label className="kicker" htmlFor="code">Game code</label>
        <CodeInput value={code} onChange={setCode} />
        <p className="mt-1 text-xs text-muted">Up to 10 letters or numbers. Players type this to join.</p>
      </div>
      <div className="border-t border-line pt-4">
        <div className="kicker">First round</div>
        <p className="mb-3 text-xs text-muted">Filled in with this month. After it, each month runs on its own unless you set the next round in the GM page.</p>
        <div className="space-y-3">
          <div>
            <label className="kicker" htmlFor="rname">Round name</label>
            <input id="rname" className="field mt-1" value={round.name} maxLength={60} onChange={(e) => setRound({ ...round, name: e.target.value })} required />
          </div>
          {date("startsAt", "Starts")}
          {date("overtimeAt", "Overtime starts")}
          {date("endsAt", "Round ends")}
          {date("graceEndsAt", "Grace period ends", "The “Grace Period” timer counts down to this.")}
        </div>
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || !name.trim() || !code}>{busy ? "Opening the case…" : "Create game"}</button>
    </form>
  );
}

function JoinGame({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [found, setFound] = useState<{ game: string | null; open: string[] } | null>(null);
  const [name, setName] = useState("");
  const [custom, setCustom] = useState(false);
  const { busy, err, run } = useBusy();

  // Look the code up as it's typed so the player can pick their name.
  useEffect(() => {
    if (code.length < 2) return;
    const t = setTimeout(() => {
      api<{ game: string | null; open: string[] }>(`/api/games/join?code=${encodeURIComponent(code)}`).then(setFound).catch(() => setFound(null));
    }, 350);
    return () => clearTimeout(t);
  }, [code]);
  const game = code.length >= 2 ? found : null;

  return (
    <form
      className="folder space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/api/games/join", { method: "POST", body: JSON.stringify({ code, name }) });
          onDone();
        });
      }}
    >
      <div className="font-type text-xl">Join Game as Player</div>
      <div>
        <label className="kicker" htmlFor="code">Game code</label>
        <CodeInput value={code} onChange={setCode} />
        <p className="mt-1 text-xs text-muted">{game?.game ? `Found: ${game.game}` : game && code.length >= 2 ? "No game with that code yet." : "Get it from your Game Master."}</p>
      </div>
      {game?.game && (
        <div>
          <div className="kicker mb-2">Which player are you?</div>
          {!custom && game.open.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {game.open.map((n) => (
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
              {game.open.length > 0 && (
                <button type="button" className="mt-1 text-xs text-muted underline" onClick={() => (setCustom(false), setName(""))}>
                  Back to the list
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || !game?.game || !name.trim()}>{busy ? "Checking…" : "Join game"}</button>
    </form>
  );
}

function ClaimGame({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const { busy, err, run } = useBusy();
  return (
    <form
      className="folder space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/api/games/claim", { method: "POST", body: JSON.stringify({ password }) });
          onDone();
        });
      }}
    >
      <div className="font-type text-xl">Bring over the original game</div>
      <p className="text-sm text-muted">
        For the owner only. Enter the old Game Master password to copy the players, entries and rounds from before into a game you run. Works once.
      </p>
      <input type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Old GM password" required />
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || !password}>{busy ? "Copying the file…" : "Bring it over"}</button>
    </form>
  );
}
