import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "../src/lib/api/client.ts";
import { arenaEntry, characterRequest, initialDraft, matches, normalizeName, roster, validSheet,
  type Draft, type Sheet } from "../src/character/creation.ts";

const range = { min: 1, max: 9 };
const data = roster.parse({
  species: ["HUMAN", "ORC", "ELF"].map(id => ({ id, name: id, strength: range, maxHealth: range, dexterity: range })),
  weapons: ["AETHERBLADE", "STORMLANCE", "EARTHCLEAVER"].map(id => ({
    id, name: id, baseDamage: 7, dexterityRating: 2, baseHitThreshold: 3, maxHitRoll: 20,
  })),
  armour: ["WINDWOVEN", "RUNEMAIL", "AETHERPLATE"].map(id => ({ id, name: id, dexterityRating: 3, initialProtection: 6 })),
  attacks: [{ id: "SWIFT_STRIKE", name: "Swift Strike", thresholdIncrease: 1 }],
  cosmetics: ["TIDE", "EMBER", "ASH"],
});
const draft: Draft = { ...initialDraft(data), name: "Íris" };
const sheet: Sheet = {
  id: crypto.randomUUID(), name: draft.name, cosmetic: draft.cosmetic,
  loadout: { species: draft.species, weapon: draft.weapon, armour: draft.armour },
  attributes: { strength: 4, maxHealth: 8, dexterity: 3 },
};

test("Unicode spaces are trimmed and length counts code points", () => {
  assert.equal(normalizeName("　 Íris 雪 "), "Íris 雪");
  assert.equal(normalizeName("🌒".repeat(24)), "🌒".repeat(24));
  assert.equal(normalizeName("🌒".repeat(25)), null);
  assert.equal(normalizeName("一"), "一");
});

test("rejects empty, control, unpaired surrogate and line separator input before trimming", () => {
  for (const value of ["", "  ", "\tLio", "A\n", "A\u007f", "A\u009f", "A\u2028", "A\u2029", "\ud800"]) {
    assert.equal(normalizeName(value), null);
  }
});

test("roster disallows missing or duplicate options", () => {
  assert.equal(roster.safeParse({ ...data, weapons: data.weapons.slice(1) }).success, false);
  assert.equal(roster.safeParse({ ...data, cosmetics: ["ASH", "ASH", "TIDE"] }).success, false);
  assert.equal(characterRequest(draft, { ...data, armour: [] }), null);
});

test("all 27 catalog loadouts can be submitted without derived stats", () => {
  let checked = 0;
  for (const species of data.species) for (const weapon of data.weapons) for (const armour of data.armour) {
    const selected = { ...draft, name: " Íris ", species: species.id, weapon: weapon.id, armour: armour.id,
      attributes: { strength: 999 }, id: "forged" };
    assert.deepEqual(characterRequest(selected, data), { name: "Íris", species: species.id,
      weapon: weapon.id, armour: armour.id, cosmetic: "TIDE" });
    checked++;
  }
  assert.equal(checked, 27);
});

test("any changed identity or loadout prevents confirming an old sheet", () => {
  for (const changed of [{ name: "Other" }, { species: "ORC" }, { cosmetic: "ASH" },
    { weapon: "STORMLANCE" }, { armour: "RUNEMAIL" }] as const) {
    const request = { ...draft, ...changed };
    assert.equal(matches(sheet, request), false);
    assert.equal(arenaEntry({ sheet, expiresAt: 9 }, request, 1), null);
  }
});

test("server sheet must match both request and catalog ranges", () => {
  assert.ok(validSheet(sheet, draft, data));
  assert.equal(validSheet({ ...sheet, cosmetic: "ASH" }, draft, data), false);
  assert.equal(validSheet({ ...sheet, attributes: { ...sheet.attributes, strength: 99 } }, draft, data), false);
});

test("handoff contains only the issued reference and rejects expiry at the boundary", () => {
  const issued = { sheet, expiresAt: 100 };
  assert.deepEqual(arenaEntry(issued, draft, 99), { characterId: sheet.id });
  assert.equal(arenaEntry(issued, draft, 100), null);
});

test("client posts only the selected contract once and rejects an invalid reference", async () => {
  let count = 0;
  const client = createClient(async (path, options) => {
    count++;
    assert.equal(path, "/api/v1/characters");
    assert.equal(options?.method, "POST");
    assert.deepEqual(JSON.parse(String(options.body)), draft);
    return Response.json({ ...sheet, id: "invalid" }, { status: 201 });
  });
  await assert.rejects(client.createCharacter(draft), { code: "INVALID_RESPONSE" });
  assert.equal(count, 1);
});
