import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { effects } from "./effects";
import { court } from "./court";
import { loadCharacter } from "./character";
import { mountScene, type Display } from "./lifecycle";
import { championAsset } from "./manifest";
import { framing, sample } from "./choreography";
import type { Outfit } from "@/character/creation";
import type { Side } from "@/battle/exchange";
import type { Beat } from "@/battle/presentation";

export type Tableau = { player: Outfit; enemy: Outfit; beat?: Beat; winner: Side | null };

export function mountArena(canvas: HTMLCanvasElement, initial: Tableau, display: Display) {
  let frame = initial;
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
    const paint = effects(scene);
    const proportions = [frame.player, frame.enemy].map(outfit => championAsset.species[outfit.species]);
    return seconds => {
      const engine = scene.getEngine();
      const aspect = engine.getRenderWidth() / engine.getRenderHeight();
      const height = Math.max(3.45, 5.25 / aspect);
      const distance = Math.max(3.05, Math.min(4.42, height * aspect * 0.46));
      const beat = display.reduced ? undefined : frame.beat;
      const motion = beat && sample(beat, performance.now() - beat.started);
      const view = framing(motion);
      const halfHeight = height / view.zoom;
      const halfWidth = aspect * halfHeight;
      camera.orthoTop = halfHeight + view.y;
      camera.orthoBottom = -halfHeight + view.y;
      camera.orthoRight = halfWidth + view.x;
      camera.orthoLeft = -halfWidth + view.x;
      const actor = beat?.event.actor === "ENEMY" ? 1 : 0;
      models.forEach((model, index) => {
        const side = index ? "ENEMY" : "PLAYER";
        const direction = index ? -1 : 1;
        const attack = index === actor ? motion : undefined;
        const target = index !== actor ? motion : undefined;
        const fall = frame.winner && frame.winner !== side ? 1 : target?.fall ?? 0;
        const victory = frame.winner === side ? 1 : attack?.beat.event.winner ? attack.recover : 0;
        const recoil = target ? target.recoil * target.power : 0;
        const approach = attack?.advance ?? 0;
        const yaw = -direction * (1.11 + approach * 0.38);
        // Fit the step to the shot and the scaled prop. No game range or collision query.
        const stride = attack ? Math.max(0, distance * 2 - attack.stroke.reach * proportions[index].depth
          - (attack.beat.event.hit ? 0.32 : 1.16)) : 0;
        const x = direction * (-distance + approach * stride);
        model.pose({ attack, recoil, fall, victory, x, yaw,
          progress: (seconds + index) % 3.6 / 3.6,
          lean: direction * recoil * 0.063 + (1 - fall) * Math.sin(seconds * 1.7 + index) * 0.008 });
        shadows[index].position.x = x;
        shadows[index].rotation.y = yaw;
      });
      paint(motion, beat && models[actor].anchors(beat.weapon), display.quality === "Low");
    };
  }, display);
  return {
    dispose: instance.dispose,
    update(next: Tableau, options: Display) {
      frame = next;
      if (display.reduced !== options.reduced || display.quality !== options.quality) {
        display = options;
        instance.configure(display);
      } else instance.refresh();
    },
  };
}
