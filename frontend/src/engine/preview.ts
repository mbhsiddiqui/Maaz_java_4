import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { court } from "./court";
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
    camera.setTarget(new Vector3(0, 2.42, 0));
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const [[shadow], figure] = await Promise.all([court(scene, signal, false), loadCharacter(scene, signal)]);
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
      const halfHeight = Math.max(3.01, 2.18 / aspect);
      camera.orthoTop = halfHeight;
      camera.orthoBottom = -halfHeight;
      camera.orthoRight = halfHeight * aspect;
      camera.orthoLeft = -halfHeight * aspect;
      shadow.rotation.y = yaw * Math.PI / 180;
      figure.pose({ x: 0, yaw: shadow.rotation.y, lean: 0,
        state: "idle", progress: seconds % 3.6 / 3.6 });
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
