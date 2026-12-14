import assert from "node:assert/strict";
import test from "node:test";
import { statSync } from "node:fs";
import { championAsset, equipped } from "../src/engine/manifest.ts";
import { readGlb } from "./art.ts";
import type { Outfit } from "../src/character/creation.ts";

const { data, bytes, chunk, triangles } = readGlb(championAsset.path);
const find = (name: string) => data.nodes.findIndex(n => n.name === name);
const weapons = ["AETHERBLADE", "STORMLANCE", "EARTHCLEAVER"] as const;
const armour = ["WINDWOVEN", "RUNEMAIL", "AETHERPLATE"] as const;
const species = ["HUMAN", "ORC", "ELF"] as const;

test("scene roots, embedded textures, portraits and arena payload", () => {
  for (const kind of species) assert.ok(statSync("public/art/arena/" + kind.toLowerCase() + ".webp").size > 1000);
  const court = readGlb("/art/arena/court.glb");
  assert.ok(court.bytes.length + bytes.length < 15_000_000);
  for (const asset of [readGlb(championAsset.path), court, readGlb("/art/arena/plinth.glb")]) {
    const reached = new Set<number>();
    function walk(index: number) {
      assert.ok(!reached.has(index));
      reached.add(index);
      asset.data.nodes[index].children?.forEach(walk);
    }
    asset.data.scenes[0].nodes.forEach(walk);
    assert.equal(reached.size, asset.data.nodes.length);
    assert.ok(asset.data.images.length);
    for (const img of asset.data.images) assert.equal(asset.chunk(img.bufferView).readUInt16BE(), 0xffd8);
  }
});

test("81 loadouts select the intended head, plates, dye surfaces and grip children", () => {
  const socket = find(championAsset.socket);
  assert.ok(data.nodes[find("hand_r")].children?.includes(socket));
  for (const kind of species) for (const weapon of weapons) for (const gear of armour) {
    for (const cosmetic of ["ASH", "TIDE", "EMBER"] as const) {
      const outfit: Outfit = { species: kind, weapon, armour: gear, cosmetic };
      const active = (g: string) => equipped(g, outfit);
      const groups = new Set(data.meshes.map(m => m.name.split(".")[0]).filter(active));
      assert.deepEqual([...groups].sort(), ["Base", kind, weapon, gear, ...(gear === "RUNEMAIL" ? ["Greaves"] : [])].sort());
      const selected = data.meshes.filter(m => active(m.name.split(".")[0]));
      for (const material of ["Weave", "Sash", "Dye", kind + "Skin", "Iris", "Heart"]) {
        assert.ok(selected.some(m => data.materials[m.primitives[0].material].name === material));
      }
      for (const mesh of selected) {
        const index = find(mesh.name);
        if (mesh.name.startsWith(weapon + ".")) assert.ok(data.nodes[socket].children?.includes(index));
        else assert.equal(data.nodes[index].skin, 0);
      }
      assert.ok(triangles(active) > 30_000 && triangles(active) < 60_000);
    }
  }
});

test("skin indices and normalized weights cover all bound vertices", () => {
  const skin = data.skins[0];
  assert.equal(skin.joints.length, 65);
  assert.equal(data.accessors[skin.inverseBindMatrices].count, skin.joints.length);
  for (const node of data.nodes.filter(n => n.skin === 0)) {
    const { JOINTS_0, WEIGHTS_0, POSITION } = data.meshes[node.mesh!].primitives[0].attributes;
    const joints = chunk(data.accessors[JOINTS_0].bufferView);
    const weights = chunk(data.accessors[WEIGHTS_0].bufferView);
    assert.equal(joints.length, data.accessors[POSITION].count * 4);
    for (let i = 0; i < joints.length; i += 4) {
      let sum = 0;
      for (let k = i; k < i + 4; k++) {
        assert.ok(joints[k] < skin.joints.length);
        sum += weights.readFloatLE(k * 4);
      }
      assert.ok(Math.abs(1 - sum) < 0.00001);
    }
  }
});

test("interruptible clips reset all channels and move the wrist relative to the arm", () => {
  const channels = data.animations.map(a => a.channels.map(c => c.target));
  for (const name of Object.values(championAsset.clips)) {
    const clip = data.animations.find(a => a.name === name)!;
    assert.deepEqual(clip.channels.map(c => c.target), channels[0]);
    if (name === championAsset.clips.defeated) continue;
    for (const joint of ["spine_03", "upperarm_r", "lowerarm_r", "hand_r"]) {
      const track = clip.channels.find(c => c.target.node === find(joint))!;
      const keys = data.accessors[clip.samplers[track.sampler].output];
      const bytes = chunk(keys.bufferView);
      assert.ok(keys.count >= 3);
      assert.ok(!bytes.subarray(0, 16).equals(bytes.subarray(16, 32)));
    }
  }
});
