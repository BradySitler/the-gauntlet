"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { GlindaEvent, Player } from "../types";
import { LOCATION_SUGGESTIONS } from "../rules";
import { useGameState } from "./hooks";
import { Avatar, names } from "./bits";
import { fmtDateTime, fromLocalInput, toLocalInput } from "@/lib/time";

type Tab = "find" | "tag" | "set" | "note" | "entries" | "players";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: init?.body instanceof FormData ? undefined : { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

async function uploadPhoto(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("photo", await shrink(file));
  const { url } = await api<{ url: string }>("/api/gm/upload", { method: "POST", body: fd });
  return url;
}

/** Downscale big phone photos before upload so they stay quick and under the size limit. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 900_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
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
          <span className="grid h-7 w-7 place-items-center rounded-md bg-pink text-sm font-black text-[#1a0612]">G</span>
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
  const { state, refresh } = useGameState(15000);
  const [tab, setTab] = useState<Tab>("find");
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
    ["find", "She was found"],
    ["tag", "Overtime tag"],
    ["set", "Set holder"],
    ["note", "Note"],
    ["entries", "Entries"],
    ["players", "Players"],
  ];

  return (
    <div>
      <div className="panel mt-4 flex items-center gap-3 p-4">
        <Avatar name={state?.holders[0] ?? "?"} hot />
        <div>
          <div className="kicker">Has her now</div>
          <div className="text-xl font-bold">{state ? names(state.holders) : "…"}</div>
        </div>
        {state?.inOvertime && <span className="ml-auto rounded bg-pink px-2 py-1 text-xs font-bold text-[#1a0612]">OVERTIME</span>}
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
        {tab === "find" && <FindForm players={active} current={state?.holders ?? []} onDone={done} />}
        {tab === "tag" && <TagForm players={active} current={state?.holders ?? []} entries={entries} inOvertime={!!state?.inOvertime} onDone={done} />}
        {tab === "set" && <SetForm players={active} onDone={done} />}
        {tab === "note" && <NoteForm onDone={done} />}
        {tab === "entries" && <Entries entries={entries} onChange={() => done("Saved.")} />}
        {tab === "players" && <Players players={players} setPlayers={setPlayers} />}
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
