import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF";
import type { BuildScene } from "./lifecycle";

export const sanctuary: BuildScene = async (scene, signal) => {
  scene.clearColor = new Color4(0, 0, 0, 0);
  const camera = new FreeCamera("Balcony", new Vector3(0, 5.8, -15), scene);
  camera.setTarget(new Vector3(0, 1.95, 0));
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.orthoLeft = camera.orthoBottom = -4.5;
  camera.orthoRight = camera.orthoTop = 4.5;
  const sky = new HemisphericLight("Sky", Vector3.Up(), scene);
  sky.diffuse = new Color3(0.62, 0.84, 1);
  const moon = new DirectionalLight("Moon", new Vector3(0.6, -1, 0.7), scene);
  moon.intensity = 0.68;

  function material(name: string, color: string, luminous = false) {
    const result = new StandardMaterial(name, scene);
    result.specularColor = Color3.Black();
    result.diffuseColor = Color3.FromHexString(color);
    if (luminous) {
      result.emissiveColor = result.diffuseColor;
      result.disableLighting = true;
    }
    return result;
  }
  const stones = ["#263341", "#1e2938", "#32404d", "#283848"].map(c => material(c, c));
  const gold = material("Inlay", "#bc9155");
  const teal = material("Aether", "#62fff2", true);

  function disk(diameter: number, top: number, height: number, surface: StandardMaterial) {
    const base = CreateCylinder("Dais", { diameter, height, tessellation: 64 }, scene);
    base.position.y = top - height / 2;
    base.material = surface;
  }
  disk(8.55, -0.29, 0.32, stones[1]);
  disk(8.1, -0.12, 0.26, stones[0]);
  const segments = 24;
  for (let i = 0; i < segments; i++) {
    const slab = CreateCylinder("Flagstone", {
      diameter: 8.2, height: 0.21, tessellation: 4, arc: 0.989 / segments, enclose: true,
    }, scene);
    slab.position.y = -0.1 + Math.sin(i * 71) * 0.013;
    slab.rotation.y = i * 2 * Math.PI / segments;
    slab.material = stones[i % stones.length];
  }
  disk(5.95, 0.05, 0.14, stones[1]);
  disk(3.55, 0.15, 0.16, stones[2]);
  disk(2.05, 0.26, 0.14, stones[0]);

  for (const [diameter, y, thickness] of [
    [8.15, -0.16, 0.033], [7.85, 0.031, 0.019], [6.51, 0.03, 0.03], [6.23, 0.035, 0.016],
    [5.85, 0.06, 0.02], [4.7, 0.06, 0.027], [3.49, 0.153, 0.023], [2.06, 0.21, 0.044],
  ]) {
    const ring = CreateTorus("Seal", { diameter, thickness, tessellation: 80 }, scene);
    ring.material = diameter === 6.51 || diameter === 2.06 ? teal : gold;
    ring.position.y = y;
  }

  const response = await fetch("/art/heartstone.gltf", { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!response.ok) throw Error("Heartstone missing");
  const source = await response.text();
  signal.throwIfAborted();
  // The crystal uses our own StandardMaterial. Loading the discarded PBR material
  // would start async texture work that can outlive a quick trip through the menu.
  const { meshes } = await ImportMeshAsync("data:" + source, scene, {
    pluginExtension: ".gltf",
    pluginOptions: { gltf: { skipMaterials: true } },
  });
  signal.throwIfAborted();
  const stone = meshes.find(mesh => mesh.name === "Heartstone" && mesh.getTotalVertices() > 0);
  if (!stone) throw Error("Empty Heartstone");
  const crystal = material("Prism", "#ffffff");
  crystal.backFaceCulling = false;
  crystal.emissiveColor = new Color3(0.025, 0.12, 0.14);
  stone.material = crystal;
  const root = meshes[0];
  root.position.y = 2.46;
  root.rotationQuaternion = null;
  const splinters = Array.from({ length: 8 }, (_, i) => {
    const shard = stone.clone("Shard", null);
    if (!shard) throw Error("Shard unavailable");
    const scale = [0.21, 0.09, 0.14, 0.064][i % 4];
    shard.parent = null;
    shard.scaling.setAll(scale);
    shard.rotation.z = i % 2 === 0 ? -0.28 : 0.36;
    shard.position.x = (i < 4 ? -1 : 1) * (0.85 + i % 4 * 0.16);
    return shard;
  });

  return seconds => {
    root.rotation.y = seconds * 0.32 + 0.28;
    root.position.y = 2.46 + Math.sin(seconds * 1.25) * 0.082;
    splinters.forEach((shard, i) => {
      shard.position.y = 1.93 + (i % 4) * 0.44 + Math.sin(seconds + i) * 0.16;
      shard.rotation.y = seconds * 0.4 + i;
    });
  };
};
