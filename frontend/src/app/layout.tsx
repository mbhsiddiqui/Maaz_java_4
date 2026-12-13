import type { Metadata } from "next";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/eb-garamond/latin-500.css";
import { CharacterSession } from "@/character/CharacterSession";
import { BattleProvider } from "@/battle/BattleProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Echoes of Aether · The Arena",
  description: "Enter the mountain sanctuary of Echoes of Aether, a turn-based fantasy duel.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><CharacterSession><BattleProvider>{children}</BattleProvider></CharacterSession></body></html>;
}
