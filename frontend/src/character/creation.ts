import { z } from "zod";
import { catalog, character, type Catalog } from "../lib/api/contracts.ts";

export type Sheet = z.infer<typeof character>;
export type Outfit = Sheet["loadout"] & Pick<Sheet, "cosmetic">;
export type Draft = Outfit & { name: string };
export type Issued = { sheet: Sheet; expiresAt: number };
export type ArenaEntry = Readonly<{ characterId: string }>;

export const lifetimeMs = 60 * 60 * 1000; // F02 default. The server can expire the reference sooner.
export const nameLimit = 24;

export function normalizeName(value: string) {
  // Check the original string, including controls that trimming would otherwise hide.
  if (/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value)) return null;
  const name = value.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, "");
  return name && Array.from(name).length <= nameLimit ? name : null;
}

// Java ships a fixed roster. Reject incomplete responses before offering defaults.
export const roster = catalog.refine(data => {
  const groups = [data.species, data.weapons, data.armour];
  return groups.every(items => items.length === 3 && new Set(items.map(item => item.id)).size === 3)
    && data.cosmetics.length === 3 && new Set(data.cosmetics).size === 3;
});

export function initialDraft(data: Catalog): Draft {
  return { name: "", species: data.species[0].id, weapon: data.weapons[0].id,
    armour: data.armour[0].id, cosmetic: data.cosmetics[0] };
}

export function characterRequest(draft: Draft, data: Catalog): Draft | null {
  const { species, cosmetic, weapon, armour } = draft;
  const name = normalizeName(draft.name);
  if (!name || !data.species.some(s => s.id === species) || !data.cosmetics.includes(cosmetic)
    || !data.weapons.some(w => w.id === weapon) || !data.armour.some(a => a.id === armour)) return null;
  return { name, species, cosmetic, weapon, armour };
}

export function matches(sheet: Sheet, request: Draft) {
  return sheet.name === request.name && sheet.cosmetic === request.cosmetic &&
    sheet.loadout.species === request.species && sheet.loadout.weapon === request.weapon &&
    sheet.loadout.armour === request.armour;
}

export function validSheet(sheet: Sheet, request: Draft, data: Catalog) {
  const species = data.species.find(s => s.id === request.species);
  return species && matches(sheet, request) && (["maxHealth", "strength", "dexterity"] as const)
    .every(key => sheet.attributes[key] >= species[key].min && sheet.attributes[key] <= species[key].max);
}

export function arenaEntry(issued: Issued, request: Draft, now: number): ArenaEntry | null {
  if (now >= issued.expiresAt || !matches(issued.sheet, request)) return null;
  return { characterId: issued.sheet.id };
}
