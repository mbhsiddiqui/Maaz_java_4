"use client";

import { useSoundscape } from "@/settings/soundscape";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { BattleSession } from "./session";

const Context = createContext<BattleSession | null>(null);

export function BattleProvider({ children }: { children: React.ReactNode }) {
  const [session] = useState(() => new BattleSession());
  const { duel, expired } = useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  const path = usePathname();
  const event = duel?.queue[0];
  useSoundscape(path === "/arena" ? duel?.battle.id : undefined, event ? null : duel?.battle.winner);
  useEffect(() => {
    if (event && path !== "/arena") session.advance(event, true);
  }, [session, event, path]);
  const active = duel?.battle.turn === "PLAYER" && !expired;
  useEffect(() => {
    if (!active) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
  return <Context.Provider value={session}>{children}</Context.Provider>;
}

export function useBattle() {
  const session = useContext(Context);
  if (!session) throw Error("Missing battle session");
  const state = useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  return { session, ...state };
}
