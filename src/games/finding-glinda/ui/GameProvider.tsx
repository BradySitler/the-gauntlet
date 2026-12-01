"use client";
import { createContext, useContext, type ReactNode } from "react";
import { useGameState, useNow } from "./hooks";
import type { GameState } from "../derive";

type Ctx = { state: GameState | null; error: string | null; now: number; refresh: () => Promise<void> };
const GameCtx = createContext<Ctx>({ state: null, error: null, now: 0, refresh: async () => {} });

/** One live connection shared by every tab, so switching tabs never reloads the data. */
export function GameProvider({ children }: { children: ReactNode }) {
  const { state, error, refresh } = useGameState();
  const now = useNow();
  return <GameCtx.Provider value={{ state, error, now, refresh }}>{children}</GameCtx.Provider>;
}

export const useGame = () => useContext(GameCtx);
