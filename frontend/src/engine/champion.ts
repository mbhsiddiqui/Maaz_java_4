import type { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import { palettes, faces } from "@/character/appearance";
import type { Outfit } from "@/character/creation";

// Coordinates are in model units from the feet. The character faces negative Z.
export function champion(scene: Scene) {
  const root = new TransformNode("Champion", scene);
  function surface(name: string, hex: string, shine = 0.08) {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.FromHexString(hex);
    material.specularColor = Color3.White().scale(shine);
    material.specularPower = 28;
    return material;
  }
  const skin = surface("Skin", faces.HUMAN.skin);
  const hair = surface("Hair", faces.HUMAN.hair);
  const cloth = surface("Mantle", palettes.ASH.cloth);
  const gem = surface("Crystal", palettes.ASH.accent);
  const navy = surface("Undercoat", "#172238");
  const leather = surface("Leather", "#512f26");
  const gold = surface("Gold", "#e2a64d", 0.55);
  const iron = surface("Iron", "#425a76", 0.42);
  const silver = surface("Silver", "#aec7d9", 0.6);
  const ivory = surface("Ivory", "#fff2bf");
  const dark = surface("Ink", "#171322");

  // Batch the facets of each switchable part by material once, before parenting.
  const batches = new Map<StandardMaterial, Mesh[]>();
  function part(mesh: Mesh, mat: StandardMaterial, x: number, y: number, z: number, tilt: number) {
    mesh.position.set(x, y, z);
    mesh.rotation.z = tilt;
    const group = batches.get(mat) ?? [];
    group.push(mesh);
    batches.set(mat, group);
    return mesh;
  }
  function finish(name: string) {
    const group = new TransformNode(name, scene);
    group.parent = root;
    for (const [material, meshes] of batches) {
      const piece = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes);
      if (!piece) throw Error("Could not assemble model");
      piece.material = material;
      piece.parent = group;
    }
    batches.clear();
    return group;
  }
  function block(m: StandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    return part(CreateBox("Block", { width: w, height: h, depth: d }, scene), m, x, y, z, tilt);
  }
  function oval(m: StandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    return part(CreateIcoSphere("Facet", {
      radiusX: w / 2, radiusY: h / 2, radiusZ: d / 2, subdivisions: 2, flat: true,
    }, scene), m, x, y, z, tilt);
  }
  function taper(m: StandardMaterial, x: number, y: number, z: number, top: number, base: number, h: number, depth = 1, tilt = 0) {
    const mesh = CreateCylinder("Bevel", { diameterTop: top, diameterBottom: base, height: h, tessellation: 8 }, scene);
    mesh.scaling.z = depth;
    return part(mesh, m, x, y, z, tilt);
  }
  const sides = [-1, 1];
  for (const s of sides) {
    const x = s * 0.32;
    taper(navy, x, 1.32, 0, 0.5, 0.36, 1.06, 1, s * 0.09);
    taper(leather, x * 1.16, 0.59, 0, 0.42, 0.32, 0.8);
    oval(leather, x * 1.2, 0.175, -0.11, 0.49, 0.39, 0.76);
    taper(dark, x * 1.2, 0.075, -0.11, 0.47, 0.48, 0.13, 1.48);
    taper(gold, x * 1.16, 0.9, 0, 0.45, 0.44, 0.07);
    oval(iron, x * 1.12, 0.98, -0.14, 0.42, 0.41, 0.24);
    taper(cloth, s * 0.71, 2.71, 0, 0.46, 0.36, 0.8, 1, s * 0.26);
    taper(leather, s * 0.87, 2.13, -0.08, 0.39, 0.3, 0.63, 1, s * 0.17);
    taper(gold, s * 0.91, 1.92, -0.09, 0.35, 0.34, 0.08);
    oval(leather, s * 0.94, 1.7, -0.15, 0.39, 0.45, 0.45);
    block(cloth, s * 0.4, 1.95, 0.48, 0.84, 2.65, 0.12, s * 0.09).rotation.x = -0.14;
    block(gold, s * 0.814, 1.95, 0.48, 0.045, 2.65, 0.14, s * 0.09).rotation.x = -0.14;
  }
  taper(navy, 0, 2.59, 0, 1.34, 0.83, 1.19, 0.59);
  taper(cloth, 0, 1.79, 0, 1.02, 1.32, 0.65, 0.7);
  taper(leather, 0, 2.08, 0, 1.08, 1.06, 0.2, 0.68);
  block(gold, 0, 2.08, -0.384, 0.22, 0.22, 0.06, Math.PI / 4);
  taper(skin, 0, 3.35, 0, 0.48, 0.49, 0.42);
  taper(cloth, 0, 3.25, 0, 0.84, 1.33, 0.24, 0.78);
  block(gold, 0, 3.16, -0.49, 0.29, 0.29, 0.08, Math.PI / 4);
  block(gem, 0, 3.16, -0.55, 0.2, 0.2, 0.08, Math.PI / 4);

  oval(skin, 0, 3.86, 0, 1.02, 1.12, 0.99);
  taper(skin, 0, 3.64, -0.09, 0.938, 0.59, 0.53, 0.89);
  oval(hair, 0, 4.16, 0.065, 1.13, 0.83, 1.04);
  for (const s of sides) {
    oval(hair, s * 0.45, 3.99, 0, 0.21, 0.66, 0.67);
    oval(ivory, s * 0.189, 3.86, -0.432, 0.211, 0.111, 0.069, s * 0.14);
    oval(dark, s * 0.175, 3.86, -0.459, 0.091, 0.115, 0.054);
    block(dark, s * 0.19, 3.964, -0.445, 0.263, 0.053, 0.052, s * 0.19);
  }
  oval(skin, 0, 3.738, -0.48, 0.14, 0.21, 0.133);
  block(leather, 0, 3.56, -0.47, 0.205, 0.028, 0.04);
  finish("Figure");

  oval(hair, -0.13, 4.26, -0.32, 0.86, 0.42, 0.42, 0.31);
  oval(hair, 0.3, 4.235, -0.32, 0.49, 0.39, 0.38, -0.51);
  for (const s of sides) oval(skin, s * 0.47, 3.8, 0, 0.19, 0.27, 0.17);
  const human = finish("Human");
  oval(skin, 0, 3.54, -0.28, 0.86, 0.43, 0.55);
  block(dark, 0, 3.61, -0.552, 0.45, 0.033, 0.03);
  for (const s of sides) {
    taper(ivory, s * 0.24, 3.68, -0.523, 0, 0.127, 0.266, 1, -s * 0.21);
    taper(skin, s * 0.524, 3.85, 0, 0, 0.25, 0.46, 1, -s * 0.99);
    oval(cloth, s * 0.11, 4.53, 0, 0.24, 0.48, 0.66);
  }
  const orc = finish("Orc");
  for (const s of sides) {
    taper(skin, s * 0.58, 3.934, 0, 0, 0.23, 0.616, 0.71, -s * 0.98);
    oval(gold, s * 0.551, 3.76, -0.06, 0.084, 0.155, 0.08);
    oval(hair, s * 0.41, 3.66, 0.21, 0.36, 1.48, 0.64, s * 0.1);
    block(gold, s * 0.242, 4.14, -0.438, 0.53, 0.055, 0.09, s * 0.22);
  }
  block(gem, 0, 4.1, -0.49, 0.13, 0.13, 0.05, Math.PI / 4);
  const elf = finish("Elf");

  for (const s of sides) {
    oval(leather, s * 0.68, 3.025, 0, 0.51, 0.39, 0.67);
    block(gold, s * 0.25, 2.655, -0.365, 0.05, 1.08, 0.065, -s * 0.57);
  }
  const light = finish("Windwoven");
  for (let row = 0; row < 4; row++) {
    taper(iron, 0, 2.3 + row * 0.217, 0, 1.07 + row * 0.09, 1.18 + row * 0.09, 0.203, 0.65);
    block(gem, 0, 2.31 + row * 0.2, -0.46, 0.09, 0.09, 0.06, Math.PI / 4);
  }
  for (const s of sides) taper(iron, 0.71 * s, 3, 0, 0.4, 0.69, 0.39);
  const mail = finish("Runemail");
  taper(silver, 0, 2.64, 0, 1.48, 1.02, 0.9, 0.68);
  for (const s of sides) {
    taper(silver, 0.737 * s, 3.12, 0, 0.42, 0.91, 0.48, 1, -s * 0.15);
    taper(gold, 0.74 * s, 2.885, 0, 0.9, 0.95, 0.078);
    taper(iron, 0.74 * s, 2.727, 0, 0.59, 0.78, 0.22);
    block(gold, s * 0.21, 2.62, -0.448, 0.059, 0.77, 0.07, -s * 0.52);
    taper(silver, s * 0.375, 0.56, 0, 0.45, 0.34, 0.595);
  }
  const plate = finish("Aetherplate");

  const weapons = regalia();
  const species = { HUMAN: human, ORC: orc, ELF: elf };
  const suits = { WINDWOVEN: light, RUNEMAIL: mail, AETHERPLATE: plate };

  return {
    root,
    dress({ species: id, cosmetic, armour, weapon }: Outfit) {
      const face = faces[id];
      skin.diffuseColor = Color3.FromHexString(face.skin);
      hair.diffuseColor = Color3.FromHexString(face.hair);
      cloth.diffuseColor = Color3.FromHexString(palettes[cosmetic].cloth);
      gem.diffuseColor = Color3.FromHexString(palettes[cosmetic].accent);
      gem.emissiveColor = gem.diffuseColor.scale(0.52);
      root.scaling.set(face.width, face.height, 1);
      for (const [key, node] of Object.entries(species)) node.setEnabled(key === id);
      for (const [key, node] of Object.entries(suits)) node.setEnabled(key === armour);
      for (const [key, node] of Object.entries(weapons)) node.setEnabled(key === weapon);
    },
  };

  function regalia() {
    const x = 0.97, z = -0.33;
    taper(leather, x, 1.73, z, 0.105, 0.105, 0.98);
    oval(gold, x, 1.24, z, 0.174, 0.174, 0.174);
    block(gold, x, 2.06, z, 0.78, 0.088, 0.16);
    taper(silver, x, 2.84, z, 0.201, 0.334, 1.48, 0.47);
    taper(silver, x, 3.802, z, 0, 0.201, 0.46, 0.47);
    block(gem, x, 2.81, z - 0.071, 0.053, 1.42, 0.045);
    block(gem, x, 2.07, z - 0.091, 0.17, 0.17, 0.1, Math.PI / 4);
    const blade = finish("Aetherblade");
    taper(iron, x, 1.954, z, 0.088, 0.088, 3.62);
    for (const y of [0.226, 2.18, 3.5]) taper(gold, x, y, z, 0.166, 0.166, 0.16);
    taper(gem, x, 4.01, z, 0, 0.35, 1.15, 0.68);
    for (const s of sides) taper(silver, x + s * 0.17, 3.786, z, 0, 0.156, 0.69, 1, -s * 0.38);
    const lance = finish("Stormlance");
    taper(leather, x, 1.916, z, 0.113, 0.113, 2.8);
    for (const s of sides) {
      block(iron, x + s * 0.24, 2.978, z, 0.48, 0.531, 0.178, s * 0.22);
      block(silver, x + s * 0.452, 3.055, z, 0.173, 0.84, 0.122, s * 0.08);
    }
    block(gold, x, 2.98, z - 0.04, 0.348, 0.348, 0.179, Math.PI / 4);
    block(gem, x, 2.98, z - 0.122, 0.19, 0.19, 0.119, Math.PI / 4);
    const axe = finish("Earthcleaver");
    for (const node of [blade, lance, axe]) {
      node.rotation.z = -0.19;
      node.position.set(-0.304, 0.21, -0.09);
    }
    return { AETHERBLADE: blade, STORMLANCE: lance, EARTHCLEAVER: axe };
  }
}
