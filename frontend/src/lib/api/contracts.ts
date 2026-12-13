import { z } from "zod";

const species = z.enum(["HUMAN", "ORC", "ELF"]);
const weapon = z.enum(["AETHERBLADE", "STORMLANCE", "EARTHCLEAVER"]);
const armour = z.enum(["WINDWOVEN", "RUNEMAIL", "AETHERPLATE"]);
const cosmetic = z.enum(["ASH", "EMBER", "TIDE"]);
const attack = z.enum(["SWIFT_STRIKE", "CRUSHING_BLOW", "SIGNATURE_STRIKE"]);
const side = z.enum(["PLAYER", "ENEMY"]);
const phase = z.enum(["PLAYER_TURN", "PLAYER_WON", "ENEMY_WON"]);
const name = z.string().trim().min(1);
const integer = z.int();
const count = integer.nonnegative();
const range = z.object({ min: count, max: count }).refine(r => r.min <= r.max);

export const health = z.object({ status: z.literal("UP") });
export const catalog = z.object({
  species: z.array(z.object({
    id: species, name, maxHealth: range, strength: range, dexterity: range,
  })).min(1),
  weapons: z.array(z.object({
    id: weapon, name, baseDamage: integer, dexterityRating: integer,
    baseHitThreshold: integer, maxHitRoll: integer.positive(),
  })).min(1),
  armour: z.array(z.object({
    id: armour, name, initialProtection: integer, dexterityRating: integer,
  })).min(1),
  attacks: z.array(z.object({ id: attack, name, thresholdIncrease: integer })).min(1),
  cosmetics: z.array(cosmetic).min(1),
});

const loadout = z.object({ species, weapon, armour });
const attributes = z.object({ maxHealth: count, strength: integer, dexterity: integer });
// Preserve Java’s exact character name, including non-whitespace Unicode format characters.
const profile = z.object({ name: z.string().min(1).refine(value => /\P{White_Space}/u.test(value)), cosmetic, loadout, attributes });
export const character = profile.extend({ id: z.uuid() });
const fighter = profile.extend({ health: count, protection: integer });
const battle = z.object({
  id: z.uuid(), revision: count, phase, turn: side.nullable(), winner: side.nullable(),
  turnsResolved: count, player: fighter, enemy: fighter, availableAttacks: z.array(attack),
});
const event = z.object({
  id: z.string().min(1), sequence: integer.positive(), actor: side, target: side, attack,
  hit: z.boolean(), damage: count, healthBefore: count, healthAfter: count,
  protectionBefore: integer, protectionAfter: integer,
  phaseAfter: phase.or(z.literal("ENEMY_TURN")), nextTurn: side.nullable(), winner: side.nullable(),
});
export const update = z.object({ battle, events: z.array(event) });
export const failure = z.object({
  code: z.string().min(1), message: z.string(), battle: battle.optional(),
});

export type Catalog = z.infer<typeof catalog>;
export type CharacterRequest = z.infer<typeof loadout> & {
  name: string;
  cosmetic?: z.infer<typeof cosmetic> | null;
};
export type ActionRequest = {
  actionId: string;
  expectedRevision: number;
  attackId: z.infer<typeof attack>;
};
export type BattleUpdate = z.infer<typeof update>;
