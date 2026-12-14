import { palettes } from "./appearance";
import type { Outfit } from "./creation";

export function Portrait({ species }: Pick<Outfit, "species">) {
  return <svg viewBox="0 0 80 80" aria-hidden="true">
    <image href={`/art/arena/${species.toLowerCase()}.webp`} width="80" height="80" />
  </svg>;
}

const designs = {
  AETHERBLADE: "M15 40 16 32 44 4 44 15 19 40ZM9 29 24 44M7 46l9-9",
  STORMLANCE: "M6 47 39 14M22 20l10 1L45 5l-2 14-12 6-2 8M11 37l5 5",
  EARTHCLEAVER: "M8 45 40 11M15 5Q19 19 29 18L16 31Q4 24 5 13ZM46 37Q32 34 33 24L20 37Q27 49 38 47Z",
  WINDWOVEN: "M7 14 17 5l9 8 9-8 10 9-8 9 3 22H12l3-22ZM14 15l24 22m0-22L14 37",
  RUNEMAIL: "M3 23 7 10l10-5 9 8 9-8 10 5 4 13-10 3v19H13V26ZM13 20l13 6 13-6M13 28l13 6 13-6M13 36l13 6 13-6",
  AETHERPLATE: "M3 25 4 11l13-6 9 9 9-9 13 6 1 14-10-2-3 19-10 5-10-5-3-19ZM14 12l12 9 12-9M26 21v19m-10-16 10 8 10-8",
};
export function Emblem({ id }: { id: keyof typeof designs }) {
  return <svg viewBox="0 0 52 52" fill="#223348" stroke="currentColor" strokeWidth="2.4"
    strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={designs[id]}/></svg>;
}

export function Illustration({ outfit }: { outfit: Outfit }) {
  return <div className="illustration" aria-hidden="true">
    <div style={{ backgroundColor: palettes[outfit.cosmetic].cloth }}><Portrait species={outfit.species} /></div>
    <Emblem id={outfit.weapon} /><Emblem id={outfit.armour} />
  </div>;
}
