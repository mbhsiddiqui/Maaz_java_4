import { faces, palettes } from "./appearance";
import type { Outfit } from "./creation";

export function Portrait({ species }: Pick<Outfit, "species">) {
  const { skin, hair } = faces[species];
  const orc = species === "ORC";
  const elf = species === "ELF";
  return <svg viewBox="0 0 80 76" fill={skin} aria-hidden="true">
    <path d="M7 74 13 60 31 51H49L67 60 73 74" fill="#324863"/>
    <path d="m13 61 27 10 27-10M31 49l-3 9 12 9 12-9-3-9" stroke="#f9cd81" strokeWidth="2" fill="#604738"/>
    <path fill={hair} d={elf ? "M18 62 20 22Q40-8 60 22L65 63 47 55H33Z" : "M18 36 18 18 30 5 50 6 62 22 61 40Z"}/>
    {orc && <path fill="#b35f40" d="m27 18 6-16 7 5 7-5 6 16Z"/>}
    <path d={elf ? "M25 31 2 18 24 47H56L78 18 56 31" : "M24 32 12 27 23 45H57L68 27 55 32"}/>
    <path d={orc ? "M18 33 25 19H55L62 33 61 53 49 61H31L19 53Z" : "M21 30 30 16H50L59 30 55 48 40 60 25 48Z"}/>
    <path d="m40 31 5 13-5 2-5-2Z" fill="#392635" opacity=".4"/>
    <path d="m25 32 10 3m10 0 10-3M29 37h6m10 0h6M34 50h12" stroke="#242032" strokeWidth="2.8"/>
    {orc && <path fill="#fff6ce" d="m26 44 7 9h-6Zm28 0-7 9h6Z"/>}
    {elf && <path d="m20 19 20 9 20-9m-24 7 4-6 4 6-4 5Z" stroke="#a65a1b" fill="#f7de9b" strokeWidth="2"/>}
    {species === "HUMAN" && <path fill={hair} d="M18 36Q14 23 24 14L42 6 61 15 57 32 45 20 34 28 36 22Z"/>}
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
