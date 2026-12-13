import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { loadCharacter } from "./character";
import { mountScene, type Display } from "./lifecycle";
import type { Outfit } from "@/character/creation";
import type { Side } from "@/battle/exchange";

export type Cue = { actor: Side; hit: boolean; duration: number };
export type Tableau = { player: Outfit; enemy: Outfit; cue?: Cue; winner: Side | null };

function platform(scene: Scene) {
  function surface(name: string, hex: string, luminous = false) {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.FromHexString(hex);
    material.specularColor = Color3.Black();
    if (luminous) {
      material.disableLighting = true;
      material.emissiveColor = material.diffuseColor;
    }
    return material;
  }
  const slate = surface("Basalt", "#283449");
  const brass = surface("Bronze", "#dbb371");
  const light = surface("Inlay", "#69efe3", true);
  const dark = surface("Grout", "#0c1828");
  for (const [diameter, y, material] of [[16.4, -0.47, dark], [16, -0.25, slate]] as const) {
    const stone = CreateCylinder("Dais", { diameter, height: 0.5, tessellation: 72 }, scene);
    stone.position.y = y;
    stone.material = material;
  }
  for (const diameter of [16.25, 15.6, 14.4, 14.2, 12.8, 3.6, 3.2, 2.7]) {
    const ring = CreateTorus("Circle", { diameter, thickness: 0.045, tessellation: 80 }, scene);
    ring.position.y = diameter > 16 ? -0.26 : 0.009;
    ring.material = diameter === 14.2 || diameter === 3.2 ? light : brass;
  }
  const marks: Mesh[] = [], seams: Mesh[] = [];
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI / 16;
    const mark = CreateBox("Rune", { width: 0.12, height: 0.018, depth: 0.37 }, scene);
    mark.rotation.y = angle + Math.PI / 4;
    mark.position.set(7.5 * Math.sin(angle), 0.017, 7.5 * Math.cos(angle));
    marks.push(mark);
    if (i % 2) continue;
    const seam = CreateBox("Joint", { width: 0.032, height: 0.01, depth: 5.25 }, scene);
    seam.rotation.y = angle;
    seam.position.set(4.45 * Math.sin(angle), 0.004, 4.45 * Math.cos(angle));
    seams.push(seam);
  }
  Mesh.MergeMeshes(marks)!.material = light;
  Mesh.MergeMeshes(seams)!.material = dark;
  return [-1, 1].map(() => {
    const shadow = CreateCylinder("Contact", { diameter: 2.4, height: 0.012, tessellation: 24 }, scene);
    shadow.position.y = 0.013;
    shadow.scaling.z = 0.59;
    shadow.material = dark;
    return shadow;
  });
}

export function mountArena(canvas: HTMLCanvasElement, initial: Tableau, display: Display) {
  let frame = initial;
  let started = performance.now();
  const instance = mountScene(canvas, async (scene, signal) => {
    scene.clearColor = new Color4(0, 0, 0, 0);
    const camera = new FreeCamera("Duel", new Vector3(0, 5.9, -15), scene);
    camera.setTarget(new Vector3(0, 2.25, 0));
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const ambient = new HemisphericLight("Twilight", Vector3.Up(), scene);
    ambient.groundColor = new Color3(0.42, 0.47, 0.62);
    ambient.intensity = 0.83;
    const sun = new DirectionalLight("Sunset", new Vector3(0.3, -0.8, 1), scene);
    sun.diffuse = new Color3(1, 0.83, 0.67);
    const rim = new DirectionalLight("Aether", new Vector3(-0.35, 0.1, -1), scene);
    rim.diffuse = new Color3(0.28, 0.91, 1);
    rim.intensity = 1.5;
    const shadows = platform(scene);
    const models = await Promise.all([loadCharacter(scene, signal), loadCharacter(scene, signal)]);
    signal.throwIfAborted();
    models[0].dress(frame.player);
    models[1].dress(frame.enemy);
    return seconds => {
      const engine = scene.getEngine();
      const aspect = engine.getRenderWidth() / engine.getRenderHeight();
      const halfHeight = Math.max(3.65, 6.1 / aspect);
      const halfWidth = aspect * halfHeight;
      camera.orthoTop = halfHeight;
      camera.orthoBottom = -halfHeight;
      camera.orthoRight = halfWidth;
      camera.orthoLeft = -halfWidth;
      const cue = display.reduced ? undefined : frame.cue;
      const progress = cue ? Math.min(1, (performance.now() - started) / cue.duration) : 0;
      const distance = Math.min(4.95, halfWidth * 0.47);
      models.forEach((model, index) => {
        const side = index ? "ENEMY" : "PLAYER";
        const direction = index ? -1 : 1;
        const attacking = cue?.actor === side;
        const defeated = frame.winner !== null && frame.winner !== side;
        const swing = Math.sin(progress * Math.PI);
        const recoil = Math.sin(Math.max(0, progress - 0.4) / 0.6 * Math.PI);
        const x = direction * (-distance + (attacking ? swing * 1.45 : -recoil * 0.32));
        const lean = defeated ? 0.67 : attacking ? -swing * 0.19 : recoil * 0.16;
        model.pose({ state: defeated ? "defeated" : !cue ? "idle" : attacking ? "attack" : cue.hit ? "hit" : "evade",
          progress, x, yaw: -direction * 0.86, lean: direction * lean + Math.sin(seconds * 1.7 + index) * 0.008 });
        shadows[index].position.x = x;
      });
    };
  }, display);
  return {
    dispose: instance.dispose,
    update(next: Tableau, options: Display) {
      if (frame.cue !== next.cue) started = performance.now();
      frame = next;
      if (display.reduced !== options.reduced || display.quality !== options.quality) {
        display = options;
        instance.configure(display);
      } else instance.refresh();
    },
  };
}
