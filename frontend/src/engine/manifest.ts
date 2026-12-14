import type { Outfit } from "@/character/creation";

// Group prefixes and sockets are the contract with tools/art, not part of a battle snapshot.
export const championAsset = {
  path: "/art/arena/champions.glb",
  socket: "Grip",
  clips: { idle: "Watch", movement: "Press", defeated: "Yield" },
  species: {
    HUMAN: { width: 1, height: 1, depth: 1, skin: [1.32, 1.22, 1.16] },
    ORC: { width: 1.22, height: 1.045, depth: 1.14, skin: [0.33, 1.22, 0.59] },
    ELF: { width: 0.9, height: 1.04, depth: 0.93, skin: [1.72, 1.81, 1.9] },
  } satisfies Record<Outfit["species"], { width: number; height: number; depth: number; skin: number[] }>,
} as const;

export function equipped(group: string, outfit: Outfit) {
  return group === "Base" || group === outfit.species || group === outfit.armour ||
    group === outfit.weapon || (group === "Greaves" && outfit.armour === "RUNEMAIL");
}
