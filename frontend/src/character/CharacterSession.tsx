"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ApiError, createClient } from "@/lib/api/client";
import type { Catalog } from "@/lib/api/contracts";
import {
  arenaEntry, characterRequest, lifetimeMs, matches, validSheet,
  type ArenaEntry, type Draft, type Issued,
} from "./creation";

const service = createClient();
const expired = "Your character reference expired. Your choices are still here. Generate again to continue.";

function creationError(error: unknown) {
  if (!(error instanceof ApiError)) return "Creation failed. Check your connection and try again.";
  switch (error.code) {
    case "INVALID_REQUEST": return "The server rejected these choices. Check your name and equipment.";
    case "CAPACITY_REACHED": return "The arena is full. Please try again later.";
    case "RATE_LIMITED": return error.retryAfter
      ? `Too many requests. Try again in ${error.retryAfter} seconds.` : "Please wait before trying again.";
    case "TIMEOUT": return "Creation timed out. Nothing was confirmed. You can try again.";
    case "OFFLINE": return "Arena server unavailable. Reconnect and try again.";
    case "SESSION_NOT_FOUND": return expired;
    default: return "Could not verify the character. Please try again.";
  }
}

type Stage = { step: "edit" | "pending" } | { step: "review"; issued: Issued }
  | { step: "confirmed"; issued: Issued; entry: ArenaEntry };

function useSessionState() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [stage, setStage] = useState<Stage>({ step: "edit" });
  const [error, setError] = useState("");
  // One identity, at most one sheet per catalog loadout. Never store UUIDs on disk.
  const [history, setHistory] = useState<Issued[]>([]);
  const pending = useRef(false);
  const current = "issued" in stage ? stage.issued : null;

  function invalidate() {
    setHistory([]);
    setStage({ step: "edit" });
    setError(expired);
  }

  useEffect(() => {
    if (!current) return;
    function check() {
      if (current && current.expiresAt <= Date.now()) invalidate();
    }
    const timer = window.setTimeout(check, Math.max(0, current.expiresAt - Date.now()));
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [current]);

  function edit(next: Draft) {
    if (pending.current || stage.step !== "edit") return;
    setDraft(next);
    setError("");
  }

  async function generate(input: Draft, data: Catalog) {
    if (pending.current || stage.step !== "edit") return;
    const request = characterRequest(input, data);
    if (!request) {
      setError("Check your name and select a species, palette, weapon and wardgear.");
      return;
    }
    const start = Date.now();
    setError("");
    setDraft(request);
    const prior = history.find(item => matches(item.sheet, request));
    if (prior) {
      if (!arenaEntry(prior, request, start)) return invalidate();
      setStage({ step: "review", issued: prior });
      return;
    }
    pending.current = true;
    setStage({ step: "pending" });
    try {
      const sheet = await service.createCharacter(request);
      if (!validSheet(sheet, request, data)) throw new ApiError("INVALID_RESPONSE", "Mismatched sheet");
      const issued = { sheet, expiresAt: start + lifetimeMs };
      setHistory(previous => [...previous, issued]);
      setStage({ step: "review", issued });
    } catch (error) {
      setStage({ step: "edit" });
      setError(creationError(error));
    } finally {
      pending.current = false;
    }
  }

  function confirm() {
    if (stage.step !== "review" || !draft) return;
    const entry = arenaEntry(stage.issued, draft, Date.now());
    if (!entry) return invalidate();
    setStage({ ...stage, step: "confirmed", entry });
  }

  return {
    draft, stage, error, edit, generate, confirm, invalidate,
    locked: history.length > 0,
    reusable: draft && history.some(item => matches(item.sheet, draft)),
    revise: () => { if (stage.step === "review") setStage({ step: "edit" }); },
    newIdentity: () => {
      if (pending.current) return;
      setError("");
      setHistory([]);
      setDraft(null);
      setStage({ step: "edit" });
    },
  };
}

const Session = createContext<ReturnType<typeof useSessionState> | null>(null);

export function CharacterSession({ children }: { children: React.ReactNode }) {
  const state = useSessionState();
  return <Session.Provider value={state}>{children}</Session.Provider>;
}

export function useCharacter() {
  const session = useContext(Session);
  if (!session) throw Error("Missing character session");
  return session;
}
