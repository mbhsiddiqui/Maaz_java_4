import type { Outfit } from "./creation";

export const palettes = {
  ASH: { name: "Ash", cloth: "#505b83", accent: "#b6c9fa" },
  EMBER: { name: "Ember", cloth: "#9c3025", accent: "#ffa05c" },
  TIDE: { name: "Tide", cloth: "#097b7f", accent: "#6fffe1" },
} satisfies Record<Outfit["cosmetic"], { name: string; cloth: string; accent: string }>;

export const faces = {
  HUMAN: { skin: "#d49063", hair: "#4b291f", width: 1, height: 1 },
  ORC: { skin: "#78a15b", hair: "#221d27", width: 1.21, height: 1.015 },
  ELF: { skin: "#edb890", hair: "#f1d79d", width: 0.86, height: 1.07 },
} satisfies Record<Outfit["species"], { skin: string; hair: string; width: number; height: number }>;
