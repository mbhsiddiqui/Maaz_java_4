import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { mountScene, type Display } from "./lifecycle";
import { loadCharacter } from "./character";
import type { Outfit } from "@/character/creation";

export function mountPreview(canvas: HTMLCanvasElement, initial: Outfit, display: Display) {
  let yaw = 0;
  let outfit = initial;
  let dress: ((next: Outfit) => void) | undefined;
  const instance = mountScene(canvas, async (scene, signal) => {
    scene.clearColor = new Color4(0, 0, 0, 0);
    const camera = new FreeCamera("Portrait", new Vector3(0, 3.85, -12), scene);
    camera.setTarget(new Vector3(0, 2.22, 0));
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const sky = new HemisphericLight("Dawn", Vector3.Up(), scene);
    sky.groundColor = new Color3(0.43, 0.47, 0.62);
    sky.intensity = 0.77;
    const key = new DirectionalLight("Sun", new Vector3(0.5, -0.6, 0.8), scene);
    key.diffuse = new Color3(1, 0.88, 0.72);
    key.intensity = 0.82;
    const rim = new DirectionalLight("Aether", new Vector3(-0.6, 0.18, -1), scene);
    rim.diffuse = new Color3(0.23, 0.92, 1);
    rim.intensity = 1.32;

    const stone = new StandardMaterial("Slate", scene);
    stone.diffuseColor = Color3.FromHexString("#263348");
    const brass = new StandardMaterial("Brass", scene);
    brass.diffuseColor = Color3.FromHexString("#d59842");
    const seal = new StandardMaterial("Light", scene);
    seal.disableLighting = true;
    seal.emissiveColor = Color3.FromHexString("#5deedf");
    for (const [diameter, y] of [[3.93, -0.23], [3.65, -0.07]]) {
      const disc = CreateCylinder("Pedestal", { diameter, height: 0.16, tessellation: 48 }, scene);
      disc.material = stone;
      disc.position.y = y;
    }
    for (const [diameter, y] of [[3.9, -0.19], [3.64, -0.04], [3.29, 0.014], [2.95, 0.014]]) {
      const ring = CreateTorus("Inlay", { diameter, thickness: 0.029, tessellation: 64 }, scene);
      ring.position.y = y;
      ring.material = diameter === 3.29 ? seal : brass;
    }
    const figure = await loadCharacter(scene, signal);
    signal.throwIfAborted();
    figure.dress(outfit);
    dress = next => {
      figure.dress(next);
      // A newly enabled material can compile after a static frame.
      if (display.reduced) scene.executeWhenReady(() => instance.refresh());
    };
    signal.addEventListener("abort", () => { dress = undefined; }, { once: true });
    return seconds => {
      const engine = scene.getEngine();
      const aspect = engine.getRenderWidth() / engine.getRenderHeight();
      const halfHeight = Math.max(2.87, 2.34 / aspect);
      camera.orthoTop = halfHeight;
      camera.orthoBottom = -halfHeight;
      camera.orthoRight = halfHeight * aspect;
      camera.orthoLeft = -halfHeight * aspect;
      figure.pose({ x: 0, yaw: yaw * Math.PI / 180, lean: 0.006 * Math.sin(seconds * 1.6),
        state: "idle", progress: 0 });
    };
  }, display);

  return {
    dispose: instance.dispose,
    configure(next: Display) {
      display = next;
      instance.configure(next);
    },
    update(next: Outfit) {
      outfit = next;
      dress?.(next);
      instance.refresh();
    },
    rotate(angle: number) {
      yaw = angle;
      instance.refresh();
    },
  };
}
