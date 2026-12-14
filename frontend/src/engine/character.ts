import type { Scene } from "@babylonjs/core/scene";
import type { Outfit } from "@/character/creation";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { palettes } from "@/character/appearance";
import { combatRig } from "./rig";
import type { Motion } from "./choreography";
import { readAsset } from "./assets";
import { championAsset, equipped } from "./manifest";

// Feet at the origin, facing -Z. Providers own proportions, materials and any rig or sockets.
type Pose = {
  x: number;
  yaw: number;
  lean: number;
  attack?: Motion;
  recoil?: number;
  fall?: number;
  victory?: number;
  progress: number;
};
type Model = {
  dress(outfit: Outfit): void;
  pose(frame: Pose): void;
  anchors: ReturnType<typeof combatRig>["anchors"];
  dispose(): void;
};
type ModelProvider = (scene: Scene, signal: AbortSignal) => Promise<Model>;

// A scene shares immutable geometry and textures. Each actor has its own linked bones,
// clip targets and dyed materials. Babylon releases the detached library with its scene.
const libraries = new WeakMap<Scene, ReturnType<typeof readAsset>>();

export const loadCharacter: ModelProvider = async (scene, signal) => {
  signal.throwIfAborted();
  const pending = libraries.get(scene) ?? readAsset(scene, signal, championAsset.path);
  libraries.set(scene, pending);
  const library = await pending;
  signal.throwIfAborted();
  const actor = library.instantiateModelsToScene(name => name, false, { doNotInstantiate: true });
  const root = new TransformNode("Champion", scene);
  const pivot = new TransformNode("Forward", scene);
  pivot.parent = root;
  pivot.rotation.y = Math.PI;
  for (const node of actor.rootNodes) node.parent = pivot;
  const socket = root.getDescendants().find(node => node.name === championAsset.socket);
  if (actor.skeletons.length !== 1 || !(socket instanceof TransformNode) || socket.parent?.name !== "hand_r") throw Error("Invalid rig");
  const dyes = new Map<string, PBRMaterial>();
  const parts = root.getChildMeshes().filter(mesh => mesh.getTotalVertices()).map(mesh => {
    const [group, material] = mesh.name.split(".");
    if (["Weave", "Sash", "Dye"].includes(material)) {
      const source = mesh.material;
      if (!(source instanceof PBRMaterial)) throw Error("Missing costume material");
      const dye = dyes.get(material) ?? source.clone(material);
      dyes.set(material, dye);
      mesh.material = dye;
    } else if (material.endsWith("Skin") && mesh.material instanceof PBRMaterial) {
      const { skin } = championAsset.species[group as Outfit["species"]];
      mesh.material.albedoColor.set(skin[0], skin[1], skin[2]);
    }
    // Bind-pose bounds don't include the stance or forward movement.
    if (mesh.skeleton) mesh.alwaysSelectAsActiveMesh = true;
    return { group, mesh };
  });
  function clip(name: string) {
    const group = actor.animationGroups.find(item => item.name === name);
    if (!group?.targetedAnimations.length) throw Error("Missing character motion");
    group.start(true);
    group.pause();
    return group;
  }
  const idle = clip(championAsset.clips.idle);
  const movement = clip(championAsset.clips.movement);
  const slump = clip(championAsset.clips.defeated);
  const rig = combatRig(root, socket);
  const model: Model = {
    anchors: rig.anchors,
    dress(outfit) {
      const { width, height, depth } = championAsset.species[outfit.species];
      pivot.scaling.set(width, height, depth).scaleInPlace(2.45);
      const palette = palettes[outfit.cosmetic];
      for (const [name, dye] of dyes) {
        const color = Color3.FromHexString(name === "Dye" ? palette.accent : palette.cloth).toLinearSpace();
        dye.albedoColor = color.scale(name === "Weave" ? 1.85 : 1.15);
        if (name === "Dye") dye.emissiveColor = color.scale(0.7);
      }
      for (const { group, mesh } of parts) mesh.setEnabled(equipped(group, outfit));
    },
    pose({ x, yaw, lean, attack, progress, recoil = 0, fall = 0, victory = 0 }) {
      root.position.x = x;
      root.rotation.set(0, yaw, lean);
      const motion = attack ? movement : fall ? slump : idle;
      const phase = attack ? attack.advance * 0.5 : fall || progress;
      motion.goToFrame(motion.from + (motion.to - motion.from) * phase);
      if (attack) rig.attack(attack);
      else rig.react(recoil, fall);
      if (victory) rig.salute(victory);
    },
    dispose() {
      if (root.isDisposed()) return;
      signal.removeEventListener("abort", model.dispose);
      actor.dispose();
      root.dispose();
      for (const dye of dyes.values()) dye.dispose();
    },
  };
  signal.addEventListener("abort", model.dispose, { once: true });
  return model;
};
