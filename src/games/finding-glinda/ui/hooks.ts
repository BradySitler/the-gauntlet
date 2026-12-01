"use client";
import { useCallback, useEffect, useState } from "react";
import type { GameState } from "../derive";

/** Polls the game state so every phone stays live. */
export function useGameState(intervalMs = 8000, url = "/api/state") {
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Offline");
    }
  }, [url]);

  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      refresh();
      clearInterval(id);
      id = setInterval(refresh, intervalMs);
    };
    const onVis = () => (document.visibilityState === "visible" ? start() : clearInterval(id));
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh, intervalMs]);

  return { state, error, refresh };
}

/** Re-renders once a second for countdowns. */
export function useNow() {
  // Starts at 0 so the page can prerender; the real clock kicks in on mount.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}

export function countdown(targetIso: string, now: number) {
  if (!now) return { d: 0, text: "--:--:--", done: false };
  let s = Math.max(0, Math.floor((new Date(targetIso).getTime() - now) / 1000));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { d, text: `${d > 0 ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(sec)}`, done: new Date(targetIso).getTime() <= now };
}
