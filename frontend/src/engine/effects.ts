import type { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { effectMesh } from "./effectMesh";
import { ease, type Motion } from "./choreography";
import type { Beat } from "../battle/presentation";

const tint = {
  AETHERBLADE: Color3.FromHexString("#43ffe4"),
  STORMLANCE: Color3.FromHexString("#83bcff"),
  EARTHCLEAVER: Color3.FromHexString("#ffab43"),
};
const core = Color3.FromHexString("#faffea");
const stone = Color3.FromHexString("#a27857");
const tau = 2 * Math.PI;
const particles = Array.from({ length: 30 }, (_, i) => {
  const angle = i * 2.4;
  return { x: Math.cos(angle), y: Math.sin(angle), speed: 0.55 + (i * 0.618 % 1), size: 0.06 + i % 5 * 0.024 };
});

type Anchors = { base: Vector3; tip: Vector3 };

export function effects(scene: Scene) {
  const batch = effectMesh(scene);
  const trail = Array.from({ length: 18 }, () => ({ base: new Vector3(), tip: new Vector3(), time: 0 }));
  const impact = new Vector3(), start = new Vector3(), end = new Vector3();
  const inner = new Vector3(), outer = new Vector3();
  let current: Beat | undefined;
  let count = 0;
  let struck = false;

  function ribbon(m: Motion, { base, tip }: Anchors, color: Color3, low: boolean) {
    const lifetime = m.swift ? 98 : m.signature ? 182 : 142;
    if (m.release >= -0.12 && m.after < lifetime * 0.75) {
      const pair = trail.pop()!;
      pair.tip.copyFrom(tip);
      pair.base.copyFrom(base);
      pair.time = m.elapsed;
      trail.unshift(pair);
      count = Math.min(count + 1, low ? 8 : trail.length);
    }
    const intensity = m.swift ? 0.58 : m.signature ? 0.96 : 0.8;
    for (let i = 1; i < count; i++) {
      const a = trail[i-1], b = trail[i];
      const fade = intensity * ease(1 - (m.elapsed - b.time) / lifetime);
      if (!fade) break;
      if (Vector3.DistanceSquared(a.tip, b.tip) < 0.0016) continue;
      batch.quad(a.base, a.tip, b.tip, b.base, color, 0, fade * 0.57, fade * 0.49, 0);
      batch.line(a.tip, b.tip, 0.032, color, fade);
      batch.line(a.tip, b.tip, 0.012, core, fade);
      if (m.signature && !low) {
        Vector3.LerpToRef(a.base, a.tip, 0.78, inner);
        Vector3.LerpToRef(b.base, b.tip, 0.78, outer);
        batch.line(inner, outer, 0.013, color, fade * 0.75);
      }
    }
  }

  function charge(m: Motion, { base, tip }: Anchors, color: Color3, low: boolean) {
    const strength = ease(m.load) * (1 - ease(m.after / 136));
    if (strength <= 0) return;
    batch.line(base, tip, 0.088, color, 0, strength * 0.72);
    batch.line(base, tip, 0.024, core, strength * 0.26, strength);
    if (m.beat.weapon === "STORMLANCE") {
      for (let branch = 0; branch < (low || m.swift ? 1 : m.signature ? 3 : 2); branch++) {
        // Travel along the shaft, from the grip toward the measured point.
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          Vector3.LerpToRef(base, tip, u * 2.4 - 1.4, end);
          const angle = i * 13.7 + branch * 4 + m.elapsed * 0.029;
          const radius = Math.sin(Math.PI * u) * (0.15 + 0.07 * branch);
          end.y += Math.cos(angle * 1.7) * radius;
          end.z -= Math.sin(angle) * radius + 0.075;
          if (i) {
            batch.line(start, end, 0.043, color, strength * 0.46);
            batch.line(start, end, 0.015, core, strength);
          }
          start.copyFrom(end);
        }
      }
    }
    if (!m.signature) return;
    for (let i = 0; i < (low ? 6 : 14); i++) {
      const f = (i / 14 + m.elapsed / 460) % 1;
      const angle = tau * f + i * 2.4;
      Vector3.LerpToRef(base, tip, f, start);
      batch.shard(start.x + Math.cos(angle) * 0.3, start.y + Math.sin(angle) * 0.29, start.z - 0.12,
        0.024, 0.064, 0.37, color, strength * Math.sin(Math.PI * f));
    }
  }

  function quake(m: Motion, color: Color3, low: boolean) {
    const age = m.after / (m.signature ? 475 : 315);
    if (age >= 1) return;
    const fade = 1 - ease(age);
    const radius = (0.28 + (1 - (1 - age) ** 2) * 2) * m.power;
    const segments = low ? 24 : 48;
    for (let i = 0; i <= segments; i++) {
      const a = tau * i / segments;
      const x = Math.cos(a), z = Math.sin(a);
      end.set(impact.x + radius * x, 0.066, impact.z + radius * z);
      outer.set(end.x - 0.23 * x, 0.061, end.z - 0.23 * z);
      if (i) {
        batch.quad(start, end, outer, inner, color, fade, fade, 0, 0);
        if (m.signature) batch.line(start, end, 0.018, core, fade);
      }
      start.copyFrom(end);
      inner.copyFrom(outer);
    }
    for (let i = 0; i < (low ? 7 : 16); i++) {
      const p = particles[i];
      const x = impact.x + radius * p.x * p.speed, z = impact.z + radius * p.y;
      const height = 4 * age * (1 - age) * p.speed * m.power;
      batch.shard(x, height, z, p.size * p.x, p.size * p.y, 0.68, stone, fade);
      batch.shard(x, height * 0.3, z, 0.34, 0.19 * p.y, 0.65, color, fade * 0.24);
    }
  }

  function burst(m: Motion, color: Color3, low: boolean) {
    const age = m.after / (m.swift ? 240 : m.signature ? 395 : 315);
    if (age >= 1) return;
    const fade = 1 - ease(age);
    const size = 0.72 * m.power * (1 - ease(age * 2));
    batch.shard(impact.x, impact.y, impact.z, size, 0, 0.09, core, fade);
    batch.shard(impact.x, impact.y, impact.z, size * 0.32, size, 0.11, core, fade);
    const sparks = low ? 8 : m.swift ? 12 : m.signature ? particles.length : 21;
    for (let i = 0; i < sparks; i++) {
      const p = particles[i];
      const travel = (0.13 + age * 1.48) * p.speed * m.power;
      const x = impact.x + p.x * travel, y = impact.y + p.y * travel - age * age * 0.62;
      const length = p.size * fade * (m.signature ? 1.8 : 1);
      batch.shard(x, y, impact.z, p.x * length, p.y * length, 0.24, i % 3 ? color : core, fade);
      if (m.beat.weapon === "STORMLANCE" && i % 4 === 0) {
        start.set(impact.x, impact.y, impact.z);
        inner.set(x - p.x * 0.39, y + p.x * 0.19, impact.z);
        end.set(x + p.x * 0.24, y + p.y * 0.35, impact.z);
        batch.line(start, inner, 0.019, color, fade);
        batch.line(inner, end, 0.014, core, fade, 0);
      }
    }
  }

  return (m: Motion | undefined, anchors: Anchors | undefined, low: boolean) => {
    if (m?.beat !== current) {
      current = m?.beat;
      count = 0;
      struck = false;
    }
    if (m && anchors) {
      const color = tint[m.beat.weapon];
      ribbon(m, anchors, color, low);
      charge(m, anchors, color, low);
      if (m.beat.event.hit && m.after >= 0) {
        if (!struck) {
          impact.copyFrom(anchors.tip);
          impact.z = Math.min(-0.58, impact.z);
          struck = true;
        }
        if (m.beat.weapon === "EARTHCLEAVER") quake(m, color, low);
        burst(m, color, low);
      }
    }
    batch.flush();
  };
}
