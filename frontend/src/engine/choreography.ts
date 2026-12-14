import type { Attack } from "../battle/exchange.ts";
import type { Beat, Weapon } from "../battle/presentation.ts";

// Absolute directions in the authored +Z forward rig, in degrees. Paired yaw/elevation
// for upper arm, forearm and cutting axis, then roll around the last axis.
export type Guard = readonly [number, number, number, number, number, number, number];
type Stroke = { coil?: Guard; wind: Guard; contact: Guard; follow: Guard; reach: number };

export const strokes: Record<Weapon, Record<Attack, Stroke>> = {
  AETHERBLADE: {
    SWIFT_STRIKE: {
      wind: [-65, -26, -38, 12, -72, 47, -20],
      contact: [-16, -17, 15, -18, 9, 3, -30],
      follow: [31, -35, 51, -19, 72, -14, -30], reach: 4.26,
    },
    CRUSHING_BLOW: {
      wind: [-30, 11, -8, 63, -19, 148, -64],
      contact: [-10, 1, 9, -27, 12, -5, -65],
      follow: [5, -44, 17, -35, 28, -22, -56], reach: 4.29,
    },
    SIGNATURE_STRIKE: {
      coil: [7, -57, 39, -27, 45, -16, -14],
      wind: [-72, -3, -35, 26, -88, 60, -22],
      contact: [-12, -25, 17, -12, 7, 10, -18],
      follow: [36, -12, 62, 8, 94, 33, 14], reach: 4.22,
    },
  },
  STORMLANCE: {
    SWIFT_STRIKE: {
      wind: [-53, -65, -4, -5, -12, 12, 0],
      contact: [-14, -19, 5, -9, 4, 2, 0],
      follow: [-15, -18, 10, -6, 6, 3, 0], reach: 4.38,
    },
    CRUSHING_BLOW: {
      wind: [-76, -35, -10, 19, -18, 1, -18],
      contact: [-16, -8, 3, -28, 4, -6, -15],
      follow: [-6, -20, 12, -29, 7, -10, -15], reach: 4.28,
    },
    SIGNATURE_STRIKE: {
      coil: [-42, -19, -3, 31, -29, 56, 5],
      wind: [-87, -63, -6, -16, -21, 16, 9],
      contact: [-13, -30, 4, 2, 4, 12, 0],
      follow: [-8, -22, 12, 12, 6, 17, 0], reach: 4.25,
    },
  },
  EARTHCLEAVER: {
    SWIFT_STRIKE: {
      wind: [-72, -34, -35, -9, -78, 12, 0],
      contact: [-23, -22, 18, -19, 13, 9, -17],
      follow: [21, -30, 48, -24, 69, 2, -23], reach: 3.14,
    },
    CRUSHING_BLOW: {
      wind: [-35, 15, -19, 67, -22, 144, -79],
      contact: [-12, 6, 10, -22, 13, 12, -79],
      follow: [0, -46, 10, -40, 22, -32, -70], reach: 3.13,
    },
    SIGNATURE_STRIKE: {
      coil: [-65, -60, -34, -27, -48, 6, -32],
      wind: [-41, 35, -15, 79, -37, 165, -74],
      contact: [-18, -4, 15, -21, 8, 5, -73],
      follow: [14, -57, 25, -37, 31, -29, -60], reach: 3.12,
    },
  },
};

export function ease(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export function sample(beat: Beat, elapsed: number) {
  const { event, weapon, swing, contact, duration } = beat;
  const after = elapsed - contact;
  const recovery = after / (duration - contact);
  const signature = event.attack === "SIGNATURE_STRIKE";
  const swift = event.attack === "SWIFT_STRIKE";
  const power = swift ? 0.56 : signature ? 1.18 : 1;
  const load = elapsed / swing;
  const release = (elapsed - swing) / (contact - swing);
  const drive = ease((elapsed - swing * 0.82) / (contact - swing * 0.82));
  const retreat = ease((recovery - (swift ? 0.19 : 0.32)) / (swift ? 0.81 : 0.68));
  const advance = drive - retreat;
  const follow = ease(recovery / (swift ? 0.34 : 0.41));
  const recover = ease((recovery - 0.36) / 0.64);
  const recoil = event.hit ? ease(after / 93) * (1 - ease((recovery - 0.27) / 0.66)) : 0;
  const fall = event.winner ? ease((recovery - 0.14) / 0.76) : 0;
  return {
    beat, elapsed, after, power, signature, swift, load, release, advance, drive, retreat, follow, recover,
    recoil, fall, wind: ease(load) * (1 - ease(release)),
    stroke: strokes[weapon][event.attack],
  };
}

export type Motion = ReturnType<typeof sample>;

// Absolute offsets, never integrate deltas. A skipped, hidden or reduced frame has no residual transform.
export function framing(m?: Motion) {
  if (!m) return { zoom: 1, x: 0, y: 0 };
  const { beat, signature, advance, power, recoil, after, fall } = m;
  const direction = beat.event.actor === "PLAYER" ? 1 : -1;
  const highGuard = beat.weapon !== "STORMLANCE" && !m.swift;
  const lift = highGuard ? ease(m.load) * (1 - ease((m.release - 0.32) / 1.54)) : 0;
  const impulse = recoil * power * Math.exp(-Math.max(0, after) / 110);
  return {
    zoom: 1 - 0.07 * lift + advance * (signature ? 0.045 : 0.018) + 0.022 * fall * (1 - m.recover),
    x: direction * (advance * 0.19 + impulse * 0.12 - 0.23 * fall * (1 - m.recover)),
    y: impulse * Math.sin(after * 0.045) * 0.105 + lift * 0.32,
  };
}
