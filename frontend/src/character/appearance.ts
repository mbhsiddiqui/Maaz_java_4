import type { Outfit } from "./creation";

export const palettes = {
  ASH: { name: "Ash", cloth: "#505b83", accent: "#b6c9fa" },
  EMBER: { name: "Ember", cloth: "#9c3025", accent: "#ffa05c" },
  TIDE: { name: "Tide", cloth: "#097b7f", accent: "#6fffe1" },
} satisfies Record<Outfit["cosmetic"], { name: string; cloth: string; accent: string }>;
