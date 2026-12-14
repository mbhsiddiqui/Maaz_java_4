import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { court } from "./court";
import { loadCharacter } from "./character";
import { mountScene, type Display } from "./lifecycle";
import type { Outfit } from "@/character/creation";
import type { Side } from "@/battle/exchange";

export type Cue = { actor: Side; hit: boolean; duration: number };
export type Tableau = { player: Outfit; enemy: Outfit; cue?: Cue; winner: Side | null };

export function mountArena(canvas: HTMLCanvasElement, initial: Tableau, display: Display) {
  let frame = initial;
  let started = performance.now();
  const instance = mountScene(canvas, async (scene, signal) => {
    scene.clearColor = new Color4(0, 0, 0, 0);
    const camera = new FreeCamera("Duel", new Vector3(0, 5.45, -15), scene);
    camera.setTarget(new Vector3(0, 2.21, 0));
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const [shadows, ...models] = await Promise.all([
      court(scene, signal, true), loadCharacter(scene, signal), loadCharacter(scene, signal),
    ]);
    signal.throwIfAborted();
    models[0].dress(frame.player);
    models[1].dress(frame.enemy);
    return seconds => {
      const engine = scene.getEngine();
      const aspect = engine.getRenderWidth() / engine.getRenderHeight();
      const halfHeight = Math.max(3.45, 5.25 / aspect);
      const halfWidth = aspect * halfHeight;
      camera.orthoTop = halfHeight;
      camera.orthoBottom = -halfHeight;
      camera.orthoRight = halfWidth;
      camera.orthoLeft = -halfWidth;
      const cue = display.reduced ? undefined : frame.cue;
      const progress = cue ? Math.min(1, (performance.now() - started) / cue.duration) : 0;
      const distance = Math.min(4.42, halfWidth * 0.46);
      models.forEach((model, index) => {
        const side = index ? "ENEMY" : "PLAYER";
        const direction = index ? -1 : 1;
        const attacking = cue?.actor === side;
        const defeated = frame.winner !== null && frame.winner !== side;
        const swing = Math.sin(progress * Math.PI);
        const recoil = Math.sin(Math.max(0, progress - 0.4) / 0.6 * Math.PI);
        const yaw = -direction * 1.11;
        const x = direction * (-distance + (attacking ? swing * 1.45 : -recoil * 0.32));
        const lean = defeated ? 0 : attacking ? -swing * 0.045 : recoil * 0.096;
        model.pose({ state: defeated ? "defeated" : !cue ? "idle" : attacking ? "attack" : cue.hit ? "hit" : "evade",
          progress: cue ? progress : (seconds + index) % 3.6 / 3.6, x, yaw,
          lean: direction * lean + Math.sin(seconds * 1.7 + index) * 0.008 });
        shadows[index].position.x = x;
        shadows[index].rotation.y = yaw;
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
