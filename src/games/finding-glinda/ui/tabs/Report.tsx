"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { api, useSession } from "../Session";
import { useGame } from "../GameProvider";
import { gsap, useGSAP, FULL } from "../gsap";
import { enqueue } from "../stage";
import { shrinkPhoto } from "../shrink";
import { fromLocalInput, toLocalInput } from "@/lib/time";

export default function Report() {
  const { session } = useSession();
  const me = session.game?.playerName ?? null;
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        return enqueue(gsap.from("[data-sheet]", { y: 30, autoAlpha: 0, rotation: -1, duration: 0.6 }));
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <main ref={root} className="mx-auto w-full max-w-xl px-3 py-5 sm:px-6">
      <div className="kicker">Form G-1 · Field report</div>
      <h1 className="font-type mt-1 text-3xl sm:text-4xl">File a report</h1>
      <p className="mt-1 text-sm text-muted">Hid Glinda? Send the Game Master the evidence. Once it&apos;s approved, she goes on the board as Unknown.</p>
      <div data-sheet className="mt-4">
        {me ? (
          <ReportForm me={me} />
        ) : (
          <p className="folder p-5 text-sm">
            You&apos;re the Game Master, so you log hides yourself on the <Link href="/gm" className="text-pink-soft underline">GM page</Link>.
          </p>
        )}
      </div>
    </main>
  );
}

/* ---------------- the hide request ---------------- */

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
            if (!file) return setErr("Add the picture of where you found her");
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
            } catch (x) {
              setErr(x instanceof Error ? x.message : "Failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          {blocked && <p className="rounded border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{blocked}</p>}
          <div>
            <div className="font-type mb-1 block text-base">Picture of where you found her</div>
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
            <label className="font-type block text-base" htmlFor="when">When did you hide her?</label>
            <input id="when" type="datetime-local" className="field mt-1" value={when} onChange={(e) => setWhen(e.target.value)} required />
          </div>
          <div>
            <label className="font-type block text-base" htmlFor="loc">Where Exactly?</label>
            <p className="mb-2 text-xs text-muted">Tap whose things she&apos;s in (two for a shared spot), then describe the spot. Only the GM sees this.</p>
            <div className="mb-2 flex flex-wrap gap-2">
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
            <input id="loc" className="field" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Backpack, front pocket" maxLength={120} />
          </div>
          <div>
            <label className="font-type block text-base" htmlFor="note">Notes for the GM? (Optional)</label>
            <input id="note" className="field mt-1" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </div>
          {err && <p className="text-sm text-danger">{err}</p>}
          <button className="btn w-full" disabled={busy || holders.length === 0 || !file}>{busy ? "Sending…" : "Send to the Game Master"}</button>
        </form>
      )}

    </div>
  );
}
