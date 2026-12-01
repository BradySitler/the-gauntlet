"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap, useGSAP, FULL } from "./gsap";
import { api, useSession } from "./Session";

const PHRASE = "Leave Game";

/** Typed confirmation before leaving the game. On success the player lands on the New Game screen. */
export default function LeaveGame({ onClose }: { onClose: () => void }) {
  const { session, reload } = useSession();
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const ok = text.trim().toLowerCase() === PHRASE.toLowerCase();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(FULL, () => {
        gsap.from("[data-backdrop]", { autoAlpha: 0, duration: 0.2 });
        gsap.from("[data-card]", { y: 20, scale: 0.97, autoAlpha: 0, duration: 0.3, ease: "power3.out" });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return createPortal(
    <div ref={ref} className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="leave-title">
      <div data-backdrop className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <form
        data-card
        className="folder relative w-full max-w-sm space-y-4 p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ok) return;
          setBusy(true);
          setErr(null);
          try {
            await api("/api/games/leave", { method: "POST", body: JSON.stringify({ confirm: text }) });
            router.push("/");
            await reload();
          } catch (x) {
            setErr(x instanceof Error ? x.message : "Failed");
            setBusy(false);
          }
        }}
      >
        <div className="kicker">Leave {session.game?.name ?? "game"}</div>
        <p id="leave-title" className="font-type text-xl leading-snug">
          Are you sure you want to leave this game? Type &ldquo;{PHRASE}&rdquo; if yes
        </p>
        {session.game?.role === "gm" && (
          <p className="text-sm text-danger">You&apos;re the Game Master. If you leave, nobody can approve hides or change this game.</p>
        )}
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={PHRASE} autoFocus autoComplete="off" aria-label={`Type ${PHRASE} to confirm`} />
        {err && <p className="text-sm text-danger">{err}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
            Stay
          </button>
          <button className="btn flex-1 !bg-danger" disabled={!ok || busy}>
            {busy ? "Leaving…" : "Leave game"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
