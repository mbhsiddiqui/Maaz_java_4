import { useEffect } from "react";
import type { CueListener } from "../battle/presentation";
import type { Track, createPlayer } from "./audio";
import { effectFor } from "./effects";
import { readPreferences, type Preferences } from "./preferences";

let player: Awaited<ReturnType<typeof createPlayer>> | undefined;
let output: AudioContext | undefined;
let lifetime: AbortController | undefined;
let track: Track = "sanctuary";
let prefs: Preferences;
let duelId: string | undefined;

function release() {
  lifetime?.abort();
  if (output && output.state !== "closed") void output.close().catch(() => {});
  lifetime = output = player = undefined;
}

export function applySettings(next: Preferences) {
  prefs = next;
  try { player?.update(track, prefs); } catch { release(); }
}

export function playEffect(name: string, pitch = 0) {
  if (document.hidden) return;
  try { player?.play(name, pitch); } catch { release(); }
}

function result(won: boolean) {
  if (track !== "arena") return;
  track = null;
  applySettings(prefs);
  playEffect(won ? "victory" : "defeat");
}

export const soundCue: CueListener = (cue, beat) => {
  const sound = effectFor(cue, beat);
  if (!sound) return;
  if (sound === "victory" || sound === "defeat") return result(sound === "victory");
  const pitch = { SWIFT_STRIKE: 280, CRUSHING_BLOW: -430, SIGNATURE_STRIKE: 0 };
  playEffect(sound, cue === "swing" ? pitch[beat.event.attack] : 0);
};

async function activate(event: Event) {
  if (document.hidden || (event.target instanceof Element && event.target.closest("[data-quiet]"))) return;
  if (output?.state === "closed") release();
  if (output) {
    if (output.state !== "running") void output.resume().catch(() => {});
    applySettings(prefs);
    return;
  }
  const controller = lifetime = new AbortController();
  try {
    const context = output = new AudioContext();
    const [, audio] = await Promise.all([context.resume(), import("./audio")]);
    const ready = await audio.createPlayer(context, controller.signal);
    if (controller.signal.aborted) return;
    player = ready;
    applySettings(prefs);
  } catch {
    if (lifetime === controller) release();
  }
}

// One owner across App Router transitions, independent of the canvas.
export function useSoundscape(id?: string, winner?: string | null) {
  useEffect(() => {
    prefs = readPreferences();
    function visibility() {
      if (document.hidden) {
        try { player?.stopEffects(); } catch { release(); }
        void output?.suspend().catch(() => {});
      } else void output?.resume().catch(() => {});
    }
    document.addEventListener("click", activate, true);
    document.addEventListener("keydown", activate, true);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", release);
    return () => {
      document.removeEventListener("click", activate, true);
      document.removeEventListener("keydown", activate, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", release);
      release();
    };
  }, []);

  useEffect(() => {
    if (duelId !== id) {
      duelId = id;
      try { player?.stopEffects(); } catch { release(); }
      track = id ? "arena" : "sanctuary";
      applySettings(prefs);
      if (id && !winner) playEffect("start");
    }
    // Skipped and reduced-motion exchanges have no timed result cue.
    if (id && winner) result(winner === "PLAYER");
  }, [id, winner]);
}
