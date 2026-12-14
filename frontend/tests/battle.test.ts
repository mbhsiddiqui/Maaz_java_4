import { effectFor } from "../src/settings/effects.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "../src/lib/api/client.ts";
import type { BattleUpdate, Catalog } from "../src/lib/api/contracts.ts";
import { BattleSession } from "../src/battle/session.ts";
import { begin, present, timings, visibleExchange, type Cue, type Weapon } from "../src/battle/presentation.ts";
import { framing, sample, strokes } from "../src/engine/choreography.ts";
import { describe, tally, verifyChange, verifyEntry, type Strike } from "../src/battle/exchange.ts";

const range = { min: 1, max: 200 };
const data: Catalog = {
  species: [{ id: "HUMAN", name: "Human", strength: range, maxHealth: range, dexterity: range }],
  weapons: [], cosmetics: ["ASH"],
  armour: [{ id: "WINDWOVEN", name: "Windwoven Armour", initialProtection: 50, dexterityRating: 10 }],
  attacks: [
    { id: "SWIFT_STRIKE", name: "Swift Strike", thresholdIncrease: 2 },
    { id: "CRUSHING_BLOW", name: "Crushing Blow", thresholdIncrease: 4 },
    { id: "SIGNATURE_STRIKE", name: "Signature Strike", thresholdIncrease: 6 },
  ],
};
const id = crypto.randomUUID();
const player = {
  name: "Lina", cosmetic: "ASH", loadout: { species: "HUMAN", weapon: "AETHERBLADE", armour: "WINDWOVEN" },
  attributes: { strength: 99, maxHealth: 100, dexterity: 70 }, protection: 50, health: 100,
} as const;
const enemy = { ...player, name: "Adversary" };
const sheet = { ...player, id: crypto.randomUUID() };
const start: BattleUpdate = {
  battle: { id, revision: 0, phase: "PLAYER_TURN", winner: null, turn: "PLAYER", turnsResolved: 0,
    player, enemy, availableAttacks: data.attacks.map(option => option.id) }, events: [],
};
const miss: Strike = { id: id + ":1", sequence: 1, actor: "PLAYER", target: "ENEMY", attack: "SWIFT_STRIKE",
  hit: false, damage: 0, healthBefore: 100, healthAfter: 100, protectionBefore: 50, protectionAfter: 49,
  phaseAfter: "ENEMY_TURN", nextTurn: "ENEMY", winner: null };
const retaliation: Strike = { ...miss, id: id + ":2", sequence: 2, actor: "ENEMY", target: "PLAYER",
  attack: "SIGNATURE_STRIKE", hit: true, damage: 60, healthAfter: 40, protectionAfter: 43,
  phaseAfter: "PLAYER_TURN", nextTurn: "PLAYER" };
const exchange: BattleUpdate = {
  battle: { ...start.battle, revision: 1, turnsResolved: 2,
    player: { ...player, health: 40, protection: 43 }, enemy: { ...enemy, protection: 49 } },
  events: [miss, retaliation],
};
const win: BattleUpdate = {
  battle: { ...start.battle, revision: 1, turnsResolved: 1, turn: null, winner: "PLAYER",
    phase: "PLAYER_WON", availableAttacks: [], enemy: { ...enemy, health: 0, protection: 39 } },
  events: [{ ...miss, hit: true, damage: 100, healthAfter: 0, protectionAfter: 39,
    phaseAfter: "PLAYER_WON", nextTurn: null, winner: "PLAYER" }],
};

function enter(session: BattleSession) {
  return session.enter({ characterId: sheet.id }, { sheet, expiresAt: Date.now() + 60000 }, data);
}
const conflict = (code: string) => Response.json({ code, message: "Rejected" }, { status: 409 });
const setup = (transport: typeof fetch) => new BattleSession(createClient(async (url, init) =>
  url === "/api/v1/battles" ? Response.json(start, { status: 201 }) : transport(url, init)));

test("only the issued ID starts one battle, even with synchronous repeat input", async () => {
  const calls: unknown[] = [];
  const session = new BattleSession(createClient(async (_, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return Response.json(start, { status: 201 });
  }));
  await Promise.all([enter(session), enter(session)]);
  await enter(session);
  assert.deepEqual(calls, [{ characterId: sheet.id }]);
  assert.deepEqual(session.snapshot().duel?.battle, start.battle);
});

test("a lost creation response is uncertain and never auto-retried", async () => {
  let calls = 0;
  const session = new BattleSession(createClient(async () => { calls++; throw Error(); }));
  await enter(session);
  await session.retry();
  assert.equal(session.snapshot().uncertain, true);
  assert.equal(calls, 1);
});

test("reject mismatched sheets, non-fresh gear and invalid initial state", () => {
  for (const change of [{ player: enemy }, { enemy: { ...enemy, protection: -2 } }, { turnsResolved: 5 }]) {
    assert.throws(() => verifyEntry({ battle: { ...start.battle, ...change }, events: [] }, data, sheet));
  }
});

test("reject foreign or inconsistent revisions, changed loadouts and out-of-order events", () => {
  for (const update of [
    { ...exchange, events: [retaliation, miss] },
    { ...exchange, events: [miss] },
    { ...exchange, battle: { ...exchange.battle, id: crypto.randomUUID() } },
    { ...exchange, battle: { ...exchange.battle, revision: 3 } },
    { ...exchange, battle: { ...exchange.battle, enemy: { ...enemy, cosmetic: "EMBER" as const } } },
    { ...exchange, events: [miss, { ...retaliation, healthBefore: 10 }] },
  ]) assert.throws(() => verifyChange(update, data, start.battle, false, miss.attack));
});

test("player-first presentation locks until retaliation and ignores stale timers", async () => {
  let calls = 0;
  const session = setup(async () => { calls++; return Response.json(exchange); });
  await enter(session);
  await Promise.all([session.strike(miss.attack), session.strike("CRUSHING_BLOW")]);
  const duel = session.snapshot().duel!;
  assert.deepEqual(duel.queue, [miss, retaliation]);
  assert.deepEqual(duel.battle, exchange.battle);
  session.advance(duel.queue[0]);
  session.advance(duel.queue[0]);
  await session.strike(miss.attack);
  assert.deepEqual(session.snapshot().duel?.queue, [retaliation]);
  session.advance(duel.queue[1]);
  assert.deepEqual(session.snapshot().duel?.queue, []);
  assert.equal(calls, 1);
});

test("miss wear and signed protection survive narration, summaries count actual HP lost", () => {
  assert.match(describe({ ...miss, protectionBefore: 0, protectionAfter: -1 }, data), /Miss · Protection 0 → -1/);
  assert.deepEqual(tally(exchange.events, "PLAYER"), { hits: 0, misses: 1, damage: 0 });
  assert.deepEqual(tally(exchange.events, "ENEMY"), { hits: 1, misses: 0, damage: 60 });
});

test("ambiguous action keeps one receipt, then checks latest state without duplicate playback", async () => {
  const bodies: string[] = [];
  const session = setup(async (_, init) => {
    if (!init?.body) return Response.json(exchange);
    bodies.push(String(init.body));
    return bodies.length === 1 ? new Response(null, { status: 504 }) : Response.json(exchange);
  });
  await enter(session);
  await session.strike(miss.attack);
  await session.strike("CRUSHING_BLOW");
  await Promise.all([session.retry(), session.retry()]);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
  assert.deepEqual(session.snapshot().duel?.log, exchange.events);
});

for (const code of ["STALE_REVISION", "ACTION_ID_CONFLICT", "BATTLE_FINISHED"]) {
  test(code + " fetches the current update and never resends the write", async () => {
    const commands: string[] = [];
    const session = setup(async (_, init) => {
      commands.push(init?.method ?? "GET");
      return init?.method ? conflict(code) : Response.json(win);
    });
    await enter(session);
    await session.strike(miss.attack);
    assert.deepEqual(commands, ["POST", "GET"]);
    assert.deepEqual(session.snapshot().duel?.log, win.events);
  });
}

test("late success after leaving cannot overwrite a new duel", async () => {
  const deferred = Promise.withResolvers<Response>();
  const session = setup(() => deferred.promise);
  await enter(session);
  const request = session.strike(miss.attack);
  session.leave();
  await enter(session);
  deferred.resolve(Response.json(exchange));
  await request;
  assert.deepEqual(session.snapshot().duel?.battle, start.battle);
});

test("knockout forbids further actions, rematch replaces the entire state once", async () => {
  const successor = { ...start.battle, id: crypto.randomUUID(), player: {
    ...player, attributes: { ...player.attributes, strength: 120 },
  } };
  const requests: string[] = [];
  const session = setup(async url => {
    requests.push(String(url));
    return Response.json(requests.length === 1 ? win : { battle: successor, events: [] });
  });
  await enter(session);
  await session.rematch();
  await session.strike(miss.attack);
  const { queue } = session.snapshot().duel!;
  assert.equal(queue.length, 1);
  session.advance(queue[0], true);
  await session.strike(miss.attack);
  await Promise.all([session.rematch(), session.rematch()]);
  assert.deepEqual(requests, ["/api/v1/battles/" + id + "/actions", "/api/v1/battles/" + id + "/rematch"]);
  assert.deepEqual(session.snapshot().duel, { battle: successor, catalog: data, log: [], queue: [] });
});

test("an accepted receipt survives a failed GET and a stale read without another write", async () => {
  let reads = 0, writes = 0;
  const session = setup(async (_, init) => {
    if (init?.method) return ++writes === 1 ? new Response(null, { status: 503 }) : Response.json(exchange);
    if (++reads === 1) throw Error("Connection lost");
    return Response.json(reads === 2 ? start : exchange);
  });
  await enter(session);
  await session.strike(miss.attack);
  await session.retry();
  assert.equal(session.snapshot().retry?.kind, "refresh");
  await session.retry();
  assert.equal(session.snapshot().retry?.kind, "refresh");
  await session.retry();
  assert.equal(writes, 2);
  assert.equal(reads, 3);
  assert.deepEqual(session.snapshot().duel?.log, exchange.events);
});

test("a retained receipt and a later GET keep both exchanges and present the latest", async () => {
  const next = { battle: { ...exchange.battle, turnsResolved: 4, revision: 2,
    player: { ...exchange.battle.player, protection: 42 }, enemy: { ...enemy, protection: 48 } },
    events: [{ ...miss, id: id + ":3", sequence: 3, protectionBefore: 49, protectionAfter: 48 },
      { ...retaliation, id: id + ":4", sequence: 4, hit: false, damage: 0, healthBefore: 40,
        protectionBefore: 43, protectionAfter: 42 }] };
  let writes = 0;
  const session = setup(async (_, init) => {
    if (!init?.method) return Response.json(next);
    return ++writes === 1 ? new Response(null, { status: 504 }) : Response.json(exchange);
  });
  await enter(session);
  await session.strike(miss.attack);
  await session.retry();
  assert.deepEqual(session.snapshot().duel?.battle, next.battle);
  assert.deepEqual(session.snapshot().duel?.queue, next.events);
  assert.deepEqual(session.snapshot().duel?.log, [...exchange.events, ...next.events]);
});

test("a malformed success status cannot issue an arena entry", async () => {
  const session = new BattleSession(createClient(async () => Response.json(start)));
  await enter(session);
  assert.equal(session.snapshot().uncertain, true);
  assert.equal(session.snapshot().duel, undefined);
});

test("rematch recovery addresses the same finished battle, including an advanced successor", async () => {
  const predecessor = "/api/v1/battles/" + id + "/rematch";
  let attempts = 0;
  const successor = crypto.randomUUID();
  const session = setup(async url => {
    if (String(url).endsWith("actions")) return Response.json(win);
    assert.equal(url, predecessor);
    if (++attempts === 1) throw Error("Lost rematch");
    return Response.json({
      battle: { ...exchange.battle, id: successor },
      events: exchange.events.map(e => ({ ...e, id: successor + ":" + e.sequence })),
    });
  });
  await enter(session);
  await session.strike(miss.attack);
  session.advance(session.snapshot().duel!.queue[0], true);
  await session.rematch();
  await session.rematch();
  assert.equal(attempts, 1);
  await session.retry();
  assert.equal(attempts, 2);
  assert.equal(session.snapshot().duel?.battle.id, successor);
  assert.equal(session.snapshot().duel?.log.length, 2);
});

test("all nine strokes have distinct skeletal paths, reach contact and restore the camera", () => {
  const paths = new Set<string>();
  for (const weapon of Object.keys(strokes) as Weapon[]) {
    const equipped = { ...player, loadout: { ...player.loadout, weapon } };
    for (const { id: attack } of data.attacks) {
      const beat = begin({ ...start.battle, enemy: equipped }, { ...retaliation, attack }, 0);
      assert.equal(beat.weapon, weapon);
      assert.ok(beat.swing < beat.contact && beat.contact < beat.duration);
      const wind = sample(beat, beat.swing);
      assert.equal(wind.wind, 1);
      assert.equal(wind.recoil, 0);
      assert.equal(!!wind.stroke.coil, attack === "SIGNATURE_STRIKE");
      paths.add(JSON.stringify([wind.stroke.wind, wind.stroke.contact, wind.stroke.follow]));
      assert.equal(sample(beat, beat.contact).advance, 1);
      assert.ok(sample(beat, beat.contact + 85).recoil > 0.9);
      const restored = framing(sample(beat, beat.duration));
      assert.equal(Math.hypot(restored.x, restored.y), 0);
      assert.equal(restored.zoom, 1);
      assert.ok(framing(sample(beat, beat.contact)).x < 0);
      assert.ok(framing(sample(beat, beat.contact)).zoom <= 1.05);
    }
  }
  assert.equal(paths.size, 9);
});

test("HUD holds both before-values, then reveals signed wear and retaliation in server order", async () => {
  const session = setup(async () => Response.json(exchange));
  await enter(session);
  await session.strike("SWIFT_STRIKE");
  const state = () => session.snapshot().duel!;
  const visible = () => visibleExchange(state().log, state().queue, state().contacted);
  const first = state().beat!;
  assert.equal(first.weapon, "AETHERBLADE");
  assert.equal(first.event.actor, "PLAYER");
  assert.deepEqual(visible(), { player: retaliation, enemy: miss, shown: [] });
  assert.equal(state().battle.player.health, 40);
  session.reveal(first.event);
  assert.equal(state().beat, first);
  assert.deepEqual(visible(), { player: retaliation, enemy: undefined, shown: [miss] });
  session.advance(first.event);
  const second = state().beat!;
  assert.equal(second.event.actor, "ENEMY");
  session.reveal(first.event);
  assert.equal(visible().player?.healthBefore, 100);
  assert.equal(session.strike("SIGNATURE_STRIKE"), undefined);
  session.reveal(second.event);
  assert.deepEqual(visible().shown, exchange.events);
  assert.equal(visible().player, undefined);
  session.advance(second.event);
  assert.equal(state().beat, undefined);
  const signed = { ...miss, protectionBefore: -1, protectionAfter: -2 };
  assert.equal(visibleExchange([signed], [signed]).enemy?.protectionBefore, -1);
  assert.equal(visibleExchange([signed], [signed], true).shown[0].protectionAfter, -2);
});

test("miss emits no hit or terminal cues and resubscribing cannot replay contact", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const beat = begin(start.battle, miss);
  const cues: Cue[] = [];
  let reveals = 0, completions = 0;
  const play = () => present(beat, () => reveals++, () => completions++, false, cue => cues.push(cue));
  const cancel = play();
  now = beat.contact + 5;
  t.mock.timers.tick(now);
  assert.deepEqual(cues, ["prepare", "swing", "miss"]);
  cancel();
  play();
  t.mock.timers.tick(beat.duration - now);
  assert.equal(reveals, 1);
  assert.equal(completions, 1);
  assert.deepEqual(cues, ["prepare", "swing", "miss"]);
  const motion = sample(beat, now + 80);
  assert.equal(motion.recoil, 0);
  assert.equal(motion.fall, 0);
});

test("a throwing cue listener cannot delay a terminal signature, even with no animation frames", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(performance, "now", () => 0);
  const beat = begin(win.battle, { ...win.events[0], attack: "SIGNATURE_STRIKE" });
  const cues: string[] = [];
  present(beat, () => cues.push("reveal"), skip => cues.push(skip ? "skip" : "done"), false, cue => {
    cues.push(cue);
    throw new Error("Unavailable feedback");
  });
  t.mock.timers.tick(beat.contact - 1);
  assert.deepEqual(cues, ["prepare", "signature", "swing"]);
  t.mock.timers.tick(1);
  assert.deepEqual(cues.slice(-2), ["impact", "reveal"]);
  t.mock.timers.tick(beat.duration - beat.contact);
  assert.deepEqual(cues.slice(-3), ["defeat", "victory", "done"]);
  assert.equal(sample(beat, beat.duration).fall, 1);
  assert.deepEqual(framing(sample(beat, beat.duration)), framing());
});

test("cancellation silences future callbacks and reduced motion drains immediately", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const beat = begin(start.battle, retaliation);
  const calls: (string | boolean)[] = [];
  const play = (reduced: boolean) => present(beat, () => calls.push("contact"),
    skip => calls.push(skip), reduced, cue => calls.push(cue));
  const cancel = play(false);
  t.mock.timers.tick(12);
  cancel();
  play(true);
  t.mock.timers.tick(timings.AETHERBLADE.SIGNATURE_STRIKE.duration * 2);
  assert.deepEqual(calls, ["prepare", true]);
});

test("F07 contact, weapon and knockout cues map to one player outcome", () => {
  const beat = begin(start.battle, miss);
  assert.equal(effectFor("miss", beat), "miss");
  assert.equal(effectFor("impact", begin(start.battle, retaliation)), "impact");
  const elements = new Set<string | null>();
  for (const weapon of Object.keys(timings) as Weapon[]) {
    assert.equal(effectFor("swing", { ...beat, weapon }), weapon);
    elements.add(effectFor("signature", { ...beat, weapon }));
  }
  assert.equal(elements.size, 3);
  for (const winner of ["ENEMY", "PLAYER"] as const) {
    const end = begin(start.battle, { ...win.events[0], winner });
    assert.deepEqual([effectFor("defeat", end), effectFor("victory", end)].filter(Boolean),
      [winner === "ENEMY" ? "defeat" : "victory"]);
  }
});
