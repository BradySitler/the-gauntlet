"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Account, GlindaEvent, HideRequest, Player, Round } from "../types";
import { defaultRound } from "../derive";
import { LOCATION_SUGGESTIONS } from "../rules";
import { useGameState } from "./hooks";
import { shrinkPhoto } from "./shrink";
import { Avatar, names } from "./bits";
import { fmtDateTime, fromLocalInput, monthKey, toLocalInput } from "@/lib/time";

type Tab = "requests" | "find" | "tag" | "set" | "note" | "entries" | "games" | "players";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

async function uploadPhoto(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("photo", await shrinkPhoto(file));
  const { url } = await api<{ url: string }>("/api/gm/upload", { method: "POST", body: fd });
  return url;
}

export default function GMConsole() {
  const [gm, setGm] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ gm: boolean }>("/api/gm/login").then((r) => setGm(r.gm)).catch(() => setGm(false));
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 sm:px-6">
      <header className="flex h-14 items-center gap-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-pink text-sm font-black text-paper">G</span>
          <span className="text-sm font-bold tracking-[0.2em]">GAME MASTER</span>
        </Link>
        {gm && (
          <button
            className="btn btn-ghost ml-auto !px-3 !py-1.5 text-xs"
            onClick={async () => {
              await api("/api/gm/login", { method: "DELETE" });
              setGm(false);
            }}
          >
            Sign out
          </button>
        )}
      </header>
      {gm === null && <p className="mt-10 text-muted">Checking…</p>}
      {gm === false && <Login onDone={() => setGm(true)} />}
      {gm && <Console />}
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel mx-auto mt-16 max-w-sm p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          await api("/api/gm/login", { method: "POST", body: JSON.stringify({ password: pw }) });
          onDone();
        } catch (e) {
          setErr(e instanceof Error ? e.message : "Failed");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="kicker">Restricted</div>
      <h1 className="mt-1 text-2xl font-bold">Game Master sign-in</h1>
      <label className="mt-5 block text-sm text-muted" htmlFor="pw">Password</label>
      <input id="pw" type="password" className="field mt-1" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      <button className="btn mt-4 w-full" disabled={busy || !pw}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

function Console() {
  const { state, refresh } = useGameState(15000, "/api/state?gm=1");
  const [tab, setTab] = useState<Tab>("requests");
  const [requests, setRequests] = useState<HideRequest[]>([]);
  const loadRequests = useCallback(() => api<HideRequest[]>("/api/gm/requests").then(setRequests).catch(() => {}), []);
  useEffect(() => {
    loadRequests();
    const id = setInterval(loadRequests, 20000);
    return () => clearInterval(id);
  }, [loadRequests]);
  const pending = requests.filter((r) => r.status === "pending").length;
  const [players, setPlayers] = useState<Player[]>([]);
  const [entries, setEntries] = useState<GlindaEvent[]>([]);
  const [flash, setFlash] = useState<string | null>(null);

  const loadPlayers = useCallback(() => api<Player[]>("/api/gm/players").then(setPlayers).catch(() => {}), []);
  const loadEntries = useCallback(() => api<GlindaEvent[]>("/api/gm/events").then(setEntries).catch(() => {}), []);
  useEffect(() => {
    loadPlayers();
    loadEntries();
  }, [loadPlayers, loadEntries]);

  const done = (msg: string) => {
    setFlash(msg);
    refresh();
    loadEntries();
    setTimeout(() => setFlash(null), 4000);
  };

  const active = players.filter((p) => p.active).map((p) => p.name);
  const tabs: [Tab, string][] = [
    ["requests", pending ? `Requests (${pending})` : "Requests"],
    ["find", "She was found"],
    ["tag", "Overtime tag"],
    ["set", "Set holder"],
    ["note", "Note"],
    ["entries", "Entries"],
    ["games", "Games"],
    ["players", "Players"],
  ];

  return (
    <div>
      <div className="panel mt-4 flex items-center gap-3 p-4">
        <Avatar name={state?.holders[0] ?? "?"} hot />
        <div>
          <div className="kicker">Has her now{state?.secret === false && state.lastChange?.type === "hide" && state.phase !== "grace" ? " · players see Unknown" : ""}</div>
          <div className="text-xl font-bold">{state ? names(state.holders) : "…"}</div>
        </div>
        {state?.inOvertime && <span className="ml-auto rounded bg-pink px-2 py-1 text-xs font-bold text-paper">OVERTIME</span>}
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {tabs.map(([t, l]) => (
          <button key={t} className="chip shrink-0" data-on={tab === t} onClick={() => setTab(t)}>
            {l}
          </button>
        ))}
      </div>

      {flash && <div className="mt-4 rounded-lg border border-pink-deep bg-pink/10 p-3 text-sm">{flash}</div>}

      <div className="mt-4">
        {tab === "requests" && (
          <Requests
            requests={requests}
            onDone={(m) => {
              loadRequests();
              done(m);
            }}
          />
        )}
        {tab === "games" && <Games onDone={done} />}
        {tab === "find" && <FindForm players={active} current={state?.holders ?? []} onDone={done} />}
        {tab === "tag" && <TagForm players={active} current={state?.holders ?? []} entries={entries} inOvertime={!!state?.inOvertime} onDone={done} />}
        {tab === "set" && <SetForm players={active} onDone={done} />}
        {tab === "note" && <NoteForm onDone={done} />}
        {tab === "entries" && <Entries entries={entries} onChange={() => done("Saved.")} />}
        {tab === "players" && (
          <div className="space-y-4">
            <GameCode />
            <Players players={players} setPlayers={setPlayers} />
            <Accounts />
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- shared form bits ---------------- */

function PlayerChips({ players, value, onChange, max = 1 }: { players: string[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {players.map((p) => {
        const on = value.includes(p);
        return (
          <button
            type="button"
            key={p}
            className="chip"
            data-on={on}
            onClick={() => {
              if (on) onChange(value.filter((v) => v !== p));
              else if (max === 1) onChange([p]);
              else if (value.length < max) onChange([...value, p]);
            }}
          >
            {p}
          </button>
        );
      })}
    </div>
  );
}

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-2">
      <div className="text-sm font-semibold">{children}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

function WhenField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label hint="Defaults to now. Change it to log something that already happened.">When</Label>
      <input type="datetime-local" className="field" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function PhotoField({ file, onChange }: { file: File | null; onChange: (f: File | null) => void }) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  return (
    <div>
      <Label hint="Optional. You can add it later from Entries.">Photo proof</Label>
      <label className="panel flex cursor-pointer items-center gap-3 p-3">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-16 w-16 rounded-md object-cover" />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-md bg-panel-2 text-2xl">📷</span>
        )}
        <span className="text-sm text-muted">{file ? file.name : "Take or choose a photo"}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      </label>
      {file && <button type="button" className="mt-1 text-xs text-muted underline" onClick={() => onChange(null)}>Remove photo</button>}
    </div>
  );
}

function useSubmit(onDone: (m: string) => void) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setErr(null);
    try {
      onDone(await fn());
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, err, run };
}

const nowInput = () => toLocalInput(new Date());

function Warn({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{children}</div>;
}

/* ---------------- forms ---------------- */

function FindForm({ players, current, onDone }: { players: string[]; current: string[]; onDone: (m: string) => void }) {
  const [holders, setHolders] = useState<string[]>([]);
  const [actor, setActor] = useState<string>("");
  const [location, setLocation] = useState("");
  const [when, setWhen] = useState(nowInput);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const { busy, err, run } = useSubmit(onDone);
  const hider = actor || (current.length === 1 ? current[0] : "");

  return (
    <form
      className="panel space-y-5 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const photoUrl = file ? await uploadPhoto(file) : null;
          await api("/api/gm/events", {
            method: "POST",
            body: JSON.stringify({ type: "hide", holders, actor: hider || null, location, note, photoUrl, occurredAt: fromLocalInput(when).toISOString() }),
          });
          setHolders([]);
          setActor("");
          setLocation("");
          setFile(null);
          setNote("");
          setWhen(nowInput());
          return `Logged: Glinda found in ${names(holders)}'s things.`;
        });
      }}
    >
      <div>
        <Label hint="Pick two if she was in a shared or common spot (both people's stuff).">Found in whose things?</Label>
        <PlayerChips players={players} value={holders} onChange={setHolders} max={2} />
      </div>
      <div>
        <Label>Hidden by</Label>
        <select className="field" value={hider} onChange={(e) => setActor(e.target.value)}>
          <option value="">Unknown</option>
          {players.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>
      {hider && holders.includes(hider) && <Warn>{hider} is listed as both the hider and the finder. Double-check that.</Warn>}
      <div>
        <Label hint="Outside spots (porches, doors, hallways, balconies) don't count.">Where was she?</Label>
        <input className="field" list="locs" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Backpack main pocket" />
        <datalist id="locs">
          {LOCATION_SUGGESTIONS.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </div>
      <WhenField value={when} onChange={setWhen} />
      <PhotoField file={file} onChange={setFile} />
      <div>
        <Label>Note (optional)</Label>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || holders.length === 0}>{busy ? "Saving…" : "Log the find"}</button>
    </form>
  );
}

function TagForm({ players, current, entries, inOvertime, onDone }: { players: string[]; current: string[]; entries: GlindaEvent[]; inOvertime: boolean; onDone: (m: string) => void }) {
  const [tagged, setTagged] = useState<string[]>([]);
  const [actor, setActor] = useState("");
  const [when, setWhen] = useState(nowInput);
  const [file, setFile] = useState<File | null>(null);
  const { busy, err, run } = useSubmit(onDone);
  const tagger = actor || (current.length === 1 ? current[0] : "");

  // No tag backs: the person who passed her to the tagger can't be tagged back.
  const prev = useMemo(() => {
    const changes = entries.filter((e) => e.type !== "note" && e.holders.length).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    const i = changes.findIndex((e) => e.holders.includes(tagger));
    return i >= 0 && i + 1 < changes.length ? changes[i + 1].holders : [];
  }, [entries, tagger]);
  const tagBack = tagged.some((t) => prev.includes(t));

  return (
    <form
      className="panel space-y-5 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const photoUrl = file ? await uploadPhoto(file) : null;
          await api("/api/gm/events", {
            method: "POST",
            body: JSON.stringify({ type: "tag", holders: tagged, actor: tagger || null, photoUrl, location: "Overtime tag", occurredAt: fromLocalInput(when).toISOString() }),
          });
          setTagged([]);
          setActor("");
          setFile(null);
          setWhen(nowInput());
          return `Logged: ${tagger || "Someone"} tagged ${names(tagged)}.`;
        });
      }}
    >
      {!inOvertime && <Warn>Overtime isn&apos;t live right now. Tags only count from 7:00 PM on the last day. You can still log one for a past month by changing the time.</Warn>}
      <div>
        <Label>Tagged by</Label>
        <select className="field" value={tagger} onChange={(e) => setActor(e.target.value)}>
          <option value="">Unknown</option>
          {players.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>
      <div>
        <Label>Who got tagged?</Label>
        <PlayerChips players={players.filter((p) => p !== tagger)} value={tagged} onChange={setTagged} />
      </div>
      {tagBack && <Warn>No tag backs: {names(tagged)} passed her to {tagger}. That only counts if she was hidden without them seeing.</Warn>}
      <WhenField value={when} onChange={setWhen} />
      <PhotoField file={file} onChange={setFile} />
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || tagged.length === 0}>{busy ? "Saving…" : "Log the tag"}</button>
    </form>
  );
}

function SetForm({ players, onDone }: { players: string[]; onDone: (m: string) => void }) {
  const [holders, setHolders] = useState<string[]>([]);
  const [when, setWhen] = useState(nowInput);
  const [note, setNote] = useState("");
  const { busy, err, run } = useSubmit(onDone);
  return (
    <form
      className="panel space-y-5 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/api/gm/events", { method: "POST", body: JSON.stringify({ type: "set", holders, note, occurredAt: fromLocalInput(when).toISOString() }) });
          setHolders([]);
          setNote("");
          return `Holder set to ${names(holders)}.`;
        });
      }}
    >
      <p className="text-sm text-muted">Use this to start a month, fix a mistake, or set who had her when you enter past months.</p>
      <div>
        <Label>Who has her?</Label>
        <PlayerChips players={players} value={holders} onChange={setHolders} max={2} />
      </div>
      <WhenField value={when} onChange={setWhen} />
      <div>
        <Label>Reason (optional, shown in the GM log)</Label>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Starting the month" />
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || holders.length === 0}>{busy ? "Saving…" : "Set holder"}</button>
    </form>
  );
}

function NoteForm({ onDone }: { onDone: (m: string) => void }) {
  const [note, setNote] = useState("");
  const [when, setWhen] = useState(nowInput);
  const { busy, err, run } = useSubmit(onDone);
  return (
    <form
      className="panel space-y-5 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/api/gm/events", { method: "POST", body: JSON.stringify({ type: "note", note, occurredAt: fromLocalInput(when).toISOString() }) });
          setNote("");
          return "Note posted to the GM log.";
        });
      }}
    >
      <div>
        <Label hint="Rulings, punishments, forgotten carry days. Everyone can see these.">Note</Label>
        <textarea className="field min-h-28" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Wren forgot to carry Glinda. One more day added." />
      </div>
      <WhenField value={when} onChange={setWhen} />
      {err && <p className="text-sm text-danger">{err}</p>}
      <button className="btn w-full" disabled={busy || !note.trim()}>{busy ? "Saving…" : "Post note"}</button>
    </form>
  );
}

/* ---------------- entries ---------------- */

const TYPE_LABEL: Record<GlindaEvent["type"], string> = { hide: "Find", tag: "Tag", set: "Holder set", note: "Note" };

function Entries({ entries, onChange }: { entries: GlindaEvent[]; onChange: () => void }) {
  if (entries.length === 0) return <p className="text-muted">Nothing logged yet.</p>;
  return (
    <ul className="space-y-2">
      {entries.map((e) => (
        <Entry key={e.id} e={e} onChange={onChange} />
      ))}
    </ul>
  );
}

function Entry({ e, onChange }: { e: GlindaEvent; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [when, setWhen] = useState(() => toLocalInput(new Date(e.occurredAt)));
  const [location, setLocation] = useState(e.location ?? "");
  const [note, setNote] = useState(e.note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/gm/events", { method: "PATCH", body: JSON.stringify({ id: e.id, ...body }) });
      setEditing(false);
      onChange();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="panel p-3">
      <div className="flex items-start gap-3">
        {e.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={e.photoUrl} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
        ) : (
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-md bg-panel-2 text-xs text-muted">{TYPE_LABEL[e.type]}</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="kicker">{TYPE_LABEL[e.type]} · {fmtDateTime(e.occurredAt)}</div>
          <div className="font-semibold">
            {e.type === "note" ? e.note : names(e.holders)}
            {e.actor && <span className="font-normal text-muted"> · by {e.actor}</span>}
          </div>
          {e.location && e.type !== "tag" && <div className="text-sm text-muted">{e.location}</div>}
          {e.note && e.type !== "note" && <div className="text-sm text-muted">{e.note}</div>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {e.type !== "note" && (
          <label className="btn btn-ghost cursor-pointer !px-3 !py-1.5 text-xs">
            {e.photoUrl ? "Replace photo" : "Add photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (ev) => {
                const f = ev.target.files?.[0];
                if (!f) return;
                setBusy(true);
                try {
                  await patch({ photoUrl: await uploadPhoto(f) });
                } catch (x) {
                  setErr(x instanceof Error ? x.message : "Upload failed");
                  setBusy(false);
                }
              }}
            />
          </label>
        )}
        <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setEditing((v) => !v)}>{editing ? "Cancel" : "Edit"}</button>
        {!confirm ? (
          <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setConfirm(true)}>Delete</button>
        ) : (
          <>
            <button
              className="btn !bg-danger !px-3 !py-1.5 text-xs"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await api(`/api/gm/events?id=${encodeURIComponent(e.id)}`, { method: "DELETE" }).catch(() => {});
                onChange();
              }}
            >
              Yes, delete
            </button>
            <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setConfirm(false)}>Keep</button>
          </>
        )}
        {busy && <span className="self-center text-xs text-muted">Saving…</span>}
      </div>
      {editing && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          <WhenField value={when} onChange={setWhen} />
          {e.type === "hide" && (
            <div>
              <Label>Where</Label>
              <input className="field" value={location} onChange={(x) => setLocation(x.target.value)} />
            </div>
          )}
          <div>
            <Label>Note</Label>
            <input className="field" value={note} onChange={(x) => setNote(x.target.value)} />
          </div>
          <button className="btn" disabled={busy} onClick={() => patch({ occurredAt: fromLocalInput(when).toISOString(), location, note })}>
            Save changes
          </button>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </li>
  );
}

/* ---------------- players ---------------- */

function Players({ players, setPlayers }: { players: Player[]; setPlayers: (p: Player[]) => void }) {
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const post = async (body: Record<string, unknown>) => {
    setErr(null);
    try {
      setPlayers(await api<Player[]>("/api/gm/players", { method: "POST", body: JSON.stringify(body) }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    }
  };
  return (
    <div className="panel p-5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          post({ name });
          setName("");
        }}
      >
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a player" />
        <button className="btn shrink-0" disabled={!name.trim()}>Add</button>
      </form>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      <ul className="mt-4 divide-y divide-line">
        {players.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={p.name} size={32} />
            <span className={p.active ? "" : "text-muted line-through"}>{p.name}</span>
            <button className="btn btn-ghost ml-auto !px-3 !py-1.5 text-xs" onClick={() => post({ id: p.id, active: !p.active })}>
              {p.active ? "Remove from game" : "Add back"}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">Removed players keep their history, they just stop showing in the roster and pickers.</p>
    </div>
  );
}

/* ---------------- requests ---------------- */

const STATUS_LABEL: Record<HideRequest["status"], string> = { pending: "Waiting on you", accepted: "Accepted", rejected: "Rejected" };

function Requests({ requests, onDone }: { requests: HideRequest[]; onDone: (m: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const pending = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending");
  return (
    <div className="space-y-3">
      {pending.length === 0 && <p className="panel p-4 text-sm text-muted">No hide reports waiting. Players file them from “File a report” on the site.</p>}
      {pending.map((r) => (
        <RequestCard key={r.id} r={r} onDone={onDone} />
      ))}
      {decided.length > 0 && (
        <button className="text-xs text-muted underline" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Hide past reports" : `Show past reports (${decided.length})`}
        </button>
      )}
      {showAll && decided.map((r) => <RequestCard key={r.id} r={r} onDone={onDone} />)}
    </div>
  );
}

function RequestCard({ r, onDone }: { r: HideRequest; onDone: (m: string) => void }) {
  const [note, setNote] = useState("");
  const { busy, err, run } = useSubmit(onDone);
  const decide = (action: "accept" | "reject") =>
    run(async () => {
      await api("/api/gm/requests", { method: "POST", body: JSON.stringify({ id: r.id, action, gmNote: note }) });
      return action === "accept" ? `Accepted. Glinda is now with ${names(r.holders)} (players see Unknown).` : `Rejected ${r.submitter}'s report.`;
    });
  return (
    <div className="panel p-4">
      <div className="flex gap-3">
        <a href={r.photoUrl} target="_blank" rel="noreferrer" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={r.photoUrl} alt="Where she was hidden" className="h-24 w-24 rounded-md object-cover" />
        </a>
        <div className="min-w-0 flex-1 text-sm">
          <div className="kicker">{STATUS_LABEL[r.status]} · filed {fmtDateTime(r.createdAt)}</div>
          <div className="mt-1 font-semibold">
            {r.submitter} hid her in {names(r.holders)}&apos;s things
          </div>
          <div className="text-muted">Hidden {fmtDateTime(r.hiddenAt)}</div>
          {r.location && <div className="text-muted">Spot: {r.location}</div>}
          {r.note && <div className="text-muted">“{r.note}”</div>}
          {r.gmNote && <div className="mt-1 text-pink-soft">GM: {r.gmNote}</div>}
        </div>
      </div>
      {r.status === "pending" && (
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to the player (optional)" />
          <div className="flex gap-2">
            <button className="btn flex-1" disabled={busy} onClick={() => decide("accept")}>Accept</button>
            <button className="btn btn-ghost flex-1" disabled={busy} onClick={() => decide("reject")}>Reject</button>
          </div>
          {err && <p className="text-sm text-danger">{err}</p>}
        </div>
      )}
    </div>
  );
}

/* ---------------- games (rounds) ---------------- */

type RoundForm = { name: string; startsAt: string; overtimeAt: string; endsAt: string; graceEndsAt: string };

const toForm = (r: Pick<Round, "name" | "startsAt" | "overtimeAt" | "endsAt" | "graceEndsAt">): RoundForm => ({
  name: r.name,
  startsAt: toLocalInput(new Date(r.startsAt)),
  overtimeAt: toLocalInput(new Date(r.overtimeAt)),
  endsAt: toLocalInput(new Date(r.endsAt)),
  graceEndsAt: toLocalInput(new Date(r.graceEndsAt)),
});

const fromForm = (f: RoundForm) => ({
  name: f.name,
  startsAt: fromLocalInput(f.startsAt).toISOString(),
  overtimeAt: fromLocalInput(f.overtimeAt).toISOString(),
  endsAt: fromLocalInput(f.endsAt).toISOString(),
  graceEndsAt: fromLocalInput(f.graceEndsAt).toISOString(),
});

function RoundFields({ f, set }: { f: RoundForm; set: (f: RoundForm) => void }) {
  const field = (k: keyof RoundForm, label: string, hint?: string) => (
    <div>
      <Label hint={hint}>{label}</Label>
      <input type="datetime-local" className="field" value={f[k]} onChange={(e) => set({ ...f, [k]: e.target.value })} />
    </div>
  );
  return (
    <div className="space-y-4">
      <div>
        <Label>Name</Label>
        <input className="field" value={f.name} maxLength={60} onChange={(e) => set({ ...f, name: e.target.value })} placeholder="December 2026" />
      </div>
      {field("startsAt", "Starts")}
      {field("overtimeAt", "Overtime starts", "Tags count from here until the end.")}
      {field("endsAt", "Game ends", "Whoever has her now is the final holder.")}
      {field("graceEndsAt", "Grace period ends", "The “Grace Period” timer counts down to this. Then it goes back to “Photo due”.")}
    </div>
  );
}

function Games({ onDone }: { onDone: (m: string) => void }) {
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const load = useCallback(() => api<Round[]>("/api/gm/rounds").then(setRounds).catch(() => setRounds([])), []);
  useEffect(() => {
    load();
  }, [load]);
  const [form, setForm] = useState<RoundForm>(() => toForm(defaultRound(monthKey(new Date()))));
  const { busy, err, run } = useSubmit((m) => {
    load();
    onDone(m);
  });

  return (
    <div className="space-y-4">
      <form
        className="panel space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api("/api/gm/rounds", { method: "POST", body: JSON.stringify(fromForm(form)) });
            return `Game “${form.name}” created.`;
          });
        }}
      >
        <div>
          <div className="text-lg font-bold">New game</div>
          <p className="text-sm text-muted">Without a game set, each calendar month runs on its own: Overtime 7 PM on the last day, grace period until the end of the next day.</p>
        </div>
        <RoundFields f={form} set={setForm} />
        {err && <p className="text-sm text-danger">{err}</p>}
        <button className="btn w-full" disabled={busy || !form.name.trim()}>{busy ? "Saving…" : "Create game"}</button>
      </form>
      <div className="kicker">All games</div>
      {rounds === null && <p className="text-sm text-muted">Loading…</p>}
      <ul className="space-y-2">
        {rounds?.map((r) => (
          <RoundRow key={r.id} r={r} onDone={(m) => { load(); onDone(m); }} />
        ))}
      </ul>
    </div>
  );
}

function RoundRow({ r, onDone }: { r: Round; onDone: (m: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [f, setF] = useState(() => toForm(r));
  const { busy, err, run } = useSubmit(onDone);
  return (
    <li className="panel p-3 text-sm">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{r.name} {!r.stored && <span className="text-xs font-normal text-muted">(automatic month)</span>}</div>
          <div className="text-muted">{fmtDateTime(r.startsAt)} → {fmtDateTime(r.endsAt)}</div>
          <div className="text-xs text-muted">Overtime {fmtDateTime(r.overtimeAt)} · grace until {fmtDateTime(r.graceEndsAt)}</div>
        </div>
        {r.stored ? (
          <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setEditing((v) => !v)}>{editing ? "Cancel" : "Edit"}</button>
        ) : (
          <button
            className="btn btn-ghost !px-3 !py-1.5 text-xs"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("/api/gm/rounds", { method: "POST", body: JSON.stringify(fromForm(toForm(r))) });
                return `Saved “${r.name}” as a game you can edit.`;
              })
            }
          >
            Customize
          </button>
        )}
      </div>
      {editing && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          <RoundFields f={f} set={setF} />
          <div className="flex gap-2">
            <button
              className="btn flex-1"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("/api/gm/rounds", { method: "PATCH", body: JSON.stringify({ id: r.id, ...fromForm(f) }) });
                  setEditing(false);
                  return "Game updated.";
                })
              }
            >
              Save
            </button>
            {!confirm ? (
              <button className="btn btn-ghost" onClick={() => setConfirm(true)}>Delete</button>
            ) : (
              <button
                className="btn !bg-danger"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api(`/api/gm/rounds?id=${encodeURIComponent(r.id)}`, { method: "DELETE" });
                    return "Game deleted. Its entries are kept.";
                  })
                }
              >
                Yes, delete
              </button>
            )}
          </div>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </li>
  );
}

/* ---------------- game code + accounts ---------------- */

function GameCode() {
  const [code, setCode] = useState("");
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<{ gameCode: string | null }>("/api/gm/settings")
      .then((r) => {
        setSaved(r.gameCode);
        setCode(r.gameCode ?? "");
      })
      .catch(() => setSaved(null));
  }, []);
  return (
    <form
      className="panel p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        try {
          const r = await api<{ gameCode: string | null }>("/api/gm/settings", { method: "POST", body: JSON.stringify({ gameCode: code }) });
          setSaved(r.gameCode);
        } catch (x) {
          setErr(x instanceof Error ? x.message : "Failed");
        }
      }}
    >
      <Label hint="Players enter this after signing up to join your game. Up to 10 letters or numbers. Leave it blank to stop new people joining.">Game code</Label>
      <div className="flex gap-2">
        <input className="field font-mono" value={code} maxLength={10} onChange={(e) => setCode(e.target.value.replace(/[^A-Za-z0-9_-]/g, ""))} placeholder="GLINDA" />
        <button className="btn shrink-0" disabled={code === (saved ?? "")}>Save</button>
      </div>
      <p className="mt-2 text-xs text-muted">{saved === undefined ? "Loading…" : saved ? `Current code: ${saved}` : "No code set, so nobody can join yet."}</p>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </form>
  );
}

function Accounts() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  useEffect(() => {
    api<Account[]>("/api/gm/accounts").then(setAccounts).catch(() => setAccounts([]));
  }, []);
  if (!accounts?.length) return null;
  return (
    <div className="panel p-5">
      <Label hint="Everyone who signed up. Unlink someone who picked the wrong name; they can join again with the code.">Accounts</Label>
      <ul className="divide-y divide-line text-sm">
        {accounts.map((a) => (
          <li key={a.id} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{a.playerName ?? <span className="text-muted">Not joined yet</span>}</div>
              <div className="truncate text-xs text-muted">{a.email}</div>
            </div>
            {a.playerName && (
              <button
                className="btn btn-ghost !px-3 !py-1.5 text-xs"
                onClick={async () => setAccounts(await api<Account[]>("/api/gm/accounts", { method: "POST", body: JSON.stringify({ id: a.id }) }))}
              >
                Unlink
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
