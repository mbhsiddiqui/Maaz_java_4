import type { BattleUpdate, Catalog } from "../lib/api/contracts.ts";
import type { Sheet, Outfit } from "../character/creation.ts";
import { ApiError } from "../lib/api/client.ts";

export type Battle = BattleUpdate["battle"];
export type Fighter = Battle["player"];
export type Strike = BattleUpdate["events"][number];
export type Attack = Strike["attack"];
export type Side = Strike["actor"];

export function outfit({ loadout, cosmetic }: Fighter): Outfit {
  return { ...loadout, cosmetic };
}

function sameChampion(fighter: Fighter, issued: Sheet | Fighter, freshRoll = false) {
  return fighter.name === issued.name && fighter.cosmetic === issued.cosmetic &&
    fighter.loadout.weapon === issued.loadout.weapon && fighter.loadout.armour === issued.loadout.armour &&
    fighter.loadout.species === issued.loadout.species && (freshRoll ||
      (["strength", "dexterity", "maxHealth"] as const).every(stat => fighter.attributes[stat] === issued.attributes[stat]));
}

function requireValid(condition: boolean) {
  if (!condition) throw new ApiError("INVALID_RESPONSE", "Inconsistent battle update.");
}

// Validate relationships across the decoded F02 fields. Never simulate a strike.
function verifyUpdate({ battle: b, events }: BattleUpdate, catalog: Catalog) {
  const active = b.phase === "PLAYER_TURN";
  requireValid(b.turn === (active ? "PLAYER" : null) &&
    b.winner === (active ? null : b.phase === "PLAYER_WON" ? "PLAYER" : "ENEMY"));
  requireValid(new Set(catalog.attacks.map(a => a.id)).size === 3 && catalog.attacks.length === 3 &&
    b.availableAttacks.length === (active ? 3 : 0) && new Set(b.availableAttacks).size === b.availableAttacks.length);
  for (const fighter of [b.player, b.enemy]) {
    const ranges = catalog.species.find(s => s.id === fighter.loadout.species);
    requireValid(!!ranges && (["strength", "dexterity", "maxHealth"] as const).every(stat =>
      fighter.attributes[stat] >= ranges[stat].min && fighter.attributes[stat] <= ranges[stat].max));
    requireValid(fighter.health <= fighter.attributes.maxHealth);
    if (!b.revision) requireValid(fighter.health === fighter.attributes.maxHealth &&
      fighter.protection === catalog.armour.find(a => a.id === fighter.loadout.armour)?.initialProtection);
  }
  if (!b.revision) return requireValid(active && !b.turnsResolved && !events.length);
  const knockout = b.phase === "PLAYER_WON";
  requireValid(events.length === (knockout ? 1 : 2) && b.turnsResolved === b.revision * 2 - (knockout ? 1 : 0));
  for (const [i, event] of events.entries()) {
    const last = i === events.length - 1;
    const target = i ? b.player : b.enemy;
    requireValid(event.actor === (i ? "ENEMY" : "PLAYER") && event.target === (i ? "PLAYER" : "ENEMY") &&
      event.sequence === b.turnsResolved - events.length + 1 + i && event.id === b.id + ":" + event.sequence &&
      (event.hit || event.damage === 0) && event.healthAfter === target.health && event.protectionAfter === target.protection &&
      event.phaseAfter === (last ? b.phase : "ENEMY_TURN") && event.nextTurn === (last ? b.turn : "ENEMY") &&
      event.winner === (last ? b.winner : null));
  }
}

export function verifyEntry(update: BattleUpdate, catalog: Catalog, sheet: Sheet) {
  verifyUpdate(update, catalog);
  requireValid(update.battle.revision === 0 && sameChampion(update.battle.player, sheet));
}

export function verifyChange(update: BattleUpdate, catalog: Catalog, previous: Battle, rematch: boolean, attack?: Attack) {
  verifyUpdate(update, catalog);
  const { battle, events } = update;
  requireValid(sameChampion(battle.player, previous.player, rematch));
  if (rematch) return requireValid(battle.id !== previous.id);
  requireValid(battle.id === previous.id && battle.revision >= previous.revision &&
    sameChampion(battle.enemy, previous.enemy));
  if (attack) requireValid(battle.revision === previous.revision + 1 && events[0]?.attack === attack);
  if (battle.revision === previous.revision) {
    requireValid(battle.phase === previous.phase && battle.turnsResolved === previous.turnsResolved &&
      battle.player.health === previous.player.health && battle.enemy.health === previous.enemy.health &&
      battle.player.protection === previous.player.protection && battle.enemy.protection === previous.enemy.protection);
  } else if (battle.revision === previous.revision + 1) {
    requireValid(events[0].sequence === previous.turnsResolved + 1);
    for (const event of events) {
      const target = event.target === "PLAYER" ? previous.player : previous.enemy;
      requireValid(event.healthBefore === target.health && event.protectionBefore === target.protection);
    }
  }
}

export function describe(event: Strike, data: Catalog) {
  const actor = event.actor === "PLAYER" ? "You" : "Adversary";
  const name = data.attacks.find(a => a.id === event.attack)!.name;
  const wear = event.protectionAfter === event.protectionBefore ? "" :
    ` · Protection ${event.protectionBefore} → ${event.protectionAfter}`;
  const result = event.winner ? (event.winner === "PLAYER" ? " · Victory" : " · Defeat") : "";
  return `${actor} · ${name} · ${event.hit ? "Hit for " + event.damage + " HP" : "Miss"}${wear}${result}`;
}

export function tally(log: Strike[], actor: Side) {
  const attacks = log.filter(event => event.actor === actor);
  return {
    hits: attacks.filter(event => event.hit).length,
    misses: attacks.filter(event => !event.hit).length,
    damage: attacks.reduce((sum, event) => sum + event.damage, 0),
  };
}
