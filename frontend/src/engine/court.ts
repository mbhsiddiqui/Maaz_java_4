import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import { Scene } from "@babylonjs/core/scene";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Constants } from "@babylonjs/core/Engines/constants";
import { readAsset } from "./assets";

function falloff(scene: Scene, luminous: boolean) {
  const size = 128;
  const radius = size / 2;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot(i % size - radius, Math.floor(i / size) - radius) / radius;
    const alpha = Math.max(0, 1 - r) ** (luminous ? 3 : 1.6);
    data.set([255, 255, 255, Math.round(255 * alpha)], i * 4);
  }
  const mask = RawTexture.CreateRGBATexture(data, size, size, scene, false);
  mask.hasAlpha = true;
  const material = new StandardMaterial(luminous ? "Embers" : "Contact", scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.FromHexString(luminous ? "#ff8425" : "#01030c");
  material.diffuseTexture = mask;
  material.useAlphaFromDiffuseTexture = true;
  if (luminous) material.alphaMode = Constants.ALPHA_ADD;
  return material;
}

export async function court(scene: Scene, signal: AbortSignal, arena: boolean) {
  const sky = new HemisphericLight("Dawn", Vector3.Up(), scene);
  sky.groundColor = new Color3(0.32, 0.37, 0.56);
  sky.intensity = 1.02;
  const key = new DirectionalLight("Sun", new Vector3(0.48, -0.78, 0.8), scene);
  key.diffuse = new Color3(1, 0.85, 0.71);
  key.intensity = 2.37;
  const rim = new DirectionalLight("Aether", new Vector3(-0.6, -0.12, -1), scene);
  rim.diffuse = new Color3(0.28, 0.83, 1);
  rim.intensity = 3.25;

  const stone = await readAsset(scene, signal, arena ? "/art/arena/court.glb" : "/art/arena/plinth.glb");
  signal.throwIfAborted();
  stone.addAllToScene();
  const forward = new TransformNode("Court orientation", scene);
  forward.rotation.y = Math.PI;
  for (const node of stone.rootNodes) node.parent = forward;
  if (arena) {
    scene.fogMode = Scene.FOGMODE_LINEAR;
    scene.fogColor = Color3.FromHexString("#17384c");
    scene.fogStart = 17.1;
    scene.fogEnd = 31;
    const fire = falloff(scene, true);
    for (const side of [-1, 1]) {
      for (const [x, y, z] of [[6.38, 1.17, 2.37], [1.68, 0.92, 5.32]]) {
        const light = CreatePlane("Firelight", { size: 3.8 }, scene);
        light.material = fire;
        light.position.set(side * x, y, z - 0.46);
      }
    }
  }
  const contact = falloff(scene, false);
  return Array.from({ length: arena ? 2 : 1 }, () => {
    const root = new TransformNode("Footing", scene);
    for (const side of [0, -1, 1]) {
      const patch = CreateGround("Shadow", { width: side ? 1.28 : 3.7, height: side ? 1.62 : 2.3 }, scene);
      patch.parent = root;
      patch.position.set(side * 0.61, 0.03, -side * 0.45);
      patch.material = contact;
    }
    return root;
  });
}
