import type { Outfit } from "../character/creation.ts";
import type { Attack, Battle, Strike } from "./exchange.ts";

export type Weapon = Outfit["weapon"];
type Timing = { swing: number; contact: number; duration: number };

// Milliseconds from the start of a single server event. Recovery is part of duration.
export const timings = {
  AETHERBLADE: {
    SWIFT_STRIKE: { swing: 125, contact: 265, duration: 610 },
    CRUSHING_BLOW: { swing: 315, contact: 490, duration: 890 },
    SIGNATURE_STRIKE: { swing: 405, contact: 615, duration: 1130 },
  },
  STORMLANCE: {
    SWIFT_STRIKE: { swing: 115, contact: 255, duration: 580 },
    CRUSHING_BLOW: { swing: 280, contact: 455, duration: 840 },
    SIGNATURE_STRIKE: { swing: 395, contact: 580, duration: 1060 },
  },
  EARTHCLEAVER: {
    SWIFT_STRIKE: { swing: 155, contact: 300, duration: 650 },
    CRUSHING_BLOW: { swing: 355, contact: 565, duration: 990 },
    SIGNATURE_STRIKE: { swing: 470, contact: 710, duration: 1290 },
  },
} satisfies Record<Weapon, Record<Attack, Timing>>;

export type Beat = Timing & { event: Strike; weapon: Weapon; started: number };

export function begin(battle: Battle, event: Strike, started = performance.now()): Beat {
  const weapon = (event.actor === "PLAYER" ? battle.player : battle.enemy).loadout.weapon;
  return { event, weapon, started, ...timings[weapon][event.attack] };
}

export type Cue = "prepare" | "signature" | "swing" | "impact" | "miss" | "defeat" | "victory";
export type CueListener = (cue: Cue, beat: Beat) => void;

// The identity of the queue head survives route effects and React re-subscription.
const delivered = new WeakMap<Beat, Set<Cue>>();

export function present(beat: Beat, reveal: () => void, finish: (skip: boolean) => void,
  reduced: boolean, listen?: CueListener) {
  if (reduced) {
    finish(true);
    return () => {};
  }
  const sent = delivered.get(beat) ?? new Set<Cue>();
  delivered.set(beat, sent);
  const timers: ReturnType<typeof setTimeout>[] = [];
  let closed = false;
  function cancel() {
    closed = true;
    timers.forEach(clearTimeout);
  }
  function at(offset: number, run: () => void) {
    timers.push(setTimeout(() => {
      if (!closed) run();
    }, Math.max(0, beat.started + offset - performance.now())));
  }
  function emit(cue: Cue) {
    if (sent.has(cue)) return;
    sent.add(cue);
    try { listen?.(cue, beat); } catch { /* Optional feedback cannot own the clock. */ }
  }
  at(0, () => emit("prepare"));
  if (beat.event.attack === "SIGNATURE_STRIKE") at(beat.swing / 2, () => emit("signature"));
  at(beat.swing, () => emit("swing"));
  at(beat.contact, () => {
    if (sent.has("impact") || sent.has("miss")) return;
    emit(beat.event.hit ? "impact" : "miss");
    reveal();
  });
  if (beat.event.winner) {
    at(beat.contact + 85, () => emit("defeat"));
    at(beat.duration - 115, () => emit("victory"));
  }
  // No dependence on animation frames, asset loading or completion callbacks.
  at(beat.duration, () => { cancel(); finish(false); });
  return cancel;
}

export function visibleExchange(log: Strike[], queue: Strike[], contacted = false) {
  const hidden = contacted ? queue.slice(1) : queue;
  return {
    shown: hidden.length ? log.slice(0, -hidden.length) : log,
    player: hidden.find(e => e.target === "PLAYER"),
    enemy: hidden.find(e => e.target === "ENEMY"),
  };
}
