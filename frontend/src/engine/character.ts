import type { Scene } from "@babylonjs/core/scene";
import type { Outfit } from "@/character/creation";
import { champion } from "./champion";

// Feet at the origin, facing -Z. Providers own proportions, materials and any rig or sockets.
type Pose = {
  x: number;
  yaw: number;
  lean: number;
  state: "idle" | "attack" | "hit" | "evade" | "defeated";
  progress: number;
};
type Model = {
  dress(outfit: Outfit): void;
  pose(frame: Pose): void;
  dispose(): void;
};
type ModelProvider = (scene: Scene, signal: AbortSignal) => Promise<Model>;

export const loadCharacter: ModelProvider = async (scene, signal) => {
  signal.throwIfAborted();
  const { root, dress } = champion(scene);
  const model: Model = {
    dress,
    pose({ x, yaw, lean, state }) {
      root.position.x = x;
      root.rotation.set(0, yaw, lean);
      root.position.y = state === "defeated" ? -0.4 : 0;
    },
    dispose() { root.dispose(false, true); },
  };
  signal.addEventListener("abort", model.dispose, { once: true });
  return model;
};
