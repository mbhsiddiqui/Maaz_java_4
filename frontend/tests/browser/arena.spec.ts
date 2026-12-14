import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";
import { character, update, type BattleUpdate } from "../../src/lib/api/contracts";
import { timings } from "../../src/battle/presentation";
import { frames, observe, waitFrames } from "./rendering";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const canvas = ".battleground canvas";
const attacks = ["Swift Strike", "Crushing Blow", "Signature Strike"];
const requests = new WeakMap<Page, string[]>();
const errors = new WeakMap<Page, string[]>();
const actions = "**/battles/*/actions";
const creation = "**/api/v1/battles";
const results = "dialog.results";

test.beforeEach(({ page }) => {
  const writes: string[] = [], problems: string[] = [];
  requests.set(page, writes);
  errors.set(page, problems);
  page.on("request", r => { if (r.method() === "POST") writes.push(new URL(r.url()).pathname); });
  page.on("pageerror", e => problems.push(e.message));
  page.on("console", m => {
    if (m.type() === "error" || /hydration|did not match/i.test(m.text())) problems.push(m.text());
  });
});

test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

async function shot(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()?.width);
  await page.screenshot({ path: "evidence/arena-" + name + ".png", fullPage: true });
}

async function confirm(page: Page, choices: string[] = []) {
  await page.goto("/");
  await page.getByText("New Game").click();
  await page.getByRole("textbox").fill("Aurelia");
  for (const name of choices) await page.getByRole("radio", { name, exact: true }).check();
  const response = page.waitForResponse("**/api/v1/characters");
  await button(page, "Generate attributes").click();
  const sheet = character.parse(await (await response).json());
  await button(page, "Confirm character").click();
  await expect(button(page, "Enter Arena")).toBeVisible();
  expect(requests.get(page)).toEqual(["/api/v1/characters"]);
  return sheet;
}

async function start(page: Page, choices?: string[]) {
  const sheet = await confirm(page, choices);
  const received = page.waitForResponse(creation);
  await button(page, "Enter Arena").evaluate(b => { (b as HTMLElement).click(); (b as HTMLElement).click(); });
  const response = await received;
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON()).toEqual({ characterId: sheet.id });
  const { battle, events } = update.parse(await response.json());
  expect(battle.player.attributes).toEqual(sheet.attributes);
  expect(battle.player.loadout).toEqual(sheet.loadout);
  expect(battle.player.cosmetic).toBe(sheet.cosmetic);
  expect(events).toEqual([]);
  await expect(page).toHaveURL(/\/arena$/);
  await expect(page.getByText(/You strike first/)).toBeVisible();
  expect(requests.get(page)).toHaveLength(2);
  await verifyHud(page, battle);
  return battle;
}

async function verifyHud(page: Page, battle: BattleUpdate["battle"]) {
  for (const [i, f] of [battle.player, battle.enemy].entries()) {
    const hud = page.locator(".fighter").nth(i);
    await expect(hud.locator("h2")).toHaveText(f.name);
    await expect(hud).toContainText(f.health + " / " + f.attributes.maxHealth + " HP");
    await expect(hud).toContainText("Strength " + f.attributes.strength);
    await expect(hud).toContainText("Dexterity " + f.attributes.dexterity);
    await expect(hud).toContainText("Protection " + f.protection);
    for (const item of Object.values(f.loadout)) await expect(hud).toContainText(new RegExp(item, "i"));
  }
}

async function access(page: Page) {
  const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
}

async function finish(page: Page) {
  for (let i = 0; i < 60; i++) {
    const strike = button(page, attacks[i % 3]);
    await expect(strike).toBeEnabled();
    const received = page.waitForResponse(actions);
    await strike.press("Enter");
    const response = await received;
    expect(response.status()).toBe(200);
    const { events, battle } = update.parse(await response.json());
    expect(response.request().postDataJSON()).toMatchObject({
      attackId: ["SWIFT_STRIKE", "CRUSHING_BLOW", "SIGNATURE_STRIKE"][i % 3], expectedRevision: battle.revision - 1,
    });
    expect(events.map(e => e.actor)).toEqual(battle.winner === "PLAYER" ? ["PLAYER"] : ["PLAYER", "ENEMY"]);
    await expect(page.locator(".chronicle li")).toHaveCount(battle.turnsResolved);
    await verifyHud(page, battle);
    if (battle.winner) {
      await expect(page.locator(results)).toBeVisible();
      const title = battle.winner === "PLAYER" ? "Victory" : "Defeat";
      await expect(page.locator("#result-title")).toHaveText(title);
      await expect(page.locator(".attacks button:disabled")).toHaveCount(3);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(page.viewportSize()!.height);
      await shot(page, "live-" + title.toLowerCase());
      return battle;
    }
  }
  throw Error("Battle did not finish within safety bound");
}

async function rematch(page: Page, prior: BattleUpdate["battle"]) {
  const received = page.waitForResponse("**/battles/*/rematch");
  const count = requests.get(page)!.length;
  await button(page, "Rematch").evaluate(b => { (b as HTMLElement).click(); (b as HTMLElement).click(); });
  const response = await received;
  expect(response.url()).toContain(prior.id);
  const { battle, events } = update.parse(await response.json());
  expect(battle.id).not.toBe(prior.id);
  expect(battle.revision).toBe(0);
  expect(battle.player.loadout).toEqual(prior.player.loadout);
  expect(battle.turn).toBe("PLAYER");
  expect(events).toHaveLength(0);
  await expect(page.locator(results)).toHaveCount(0);
  await expect(page.getByRole("log")).toContainText("first strike");
  await verifyHud(page, battle);
  expect(requests.get(page)).toHaveLength(count + 1);
  return battle;
}

test("live Edge duel, ordered presentation, repeated rematches, frame timing and cleanup", async ({ page, browser }) => {
  test.setTimeout(100000);
  await observe(page);
  await start(page, ["Orc", "Ember", "Earthcleaver", "Aetherplate Armour"]);
  const stage = page.locator(canvas);
  await expect(stage).toHaveAttribute("data-state", "ready");
  await waitFrames(page, 105);
  const metrics = await stage.evaluate(c => {
    if (!(c instanceof HTMLCanvasElement)) throw Error("Missing arena");
    const gl = c.getContext("webgl2")!;
    const times = window.framesByCanvas.get(c)!.slice(-90);
    const elapsed = times.at(-1)! - times[0];
    return { renderer: gl.getExtension("WEBGL_debug_renderer_info") && gl.getParameter(37446),
      version: gl.getParameter(gl.VERSION), width: c.width, height: c.height, frames: times.length,
      elapsed, fps: (times.length - 1) * 1000 / elapsed };
  });
  expect(metrics.frames).toBe(90);
  expect(metrics.version).toContain("WebGL 2");
  await writeFile("evidence/arena-performance.json", JSON.stringify({ browser: browser.version(), ...metrics }, null, 2));
  await shot(page, "introduction");
  await access(page);
  const first = page.waitForResponse(actions);
  await button(page, "Swift Strike").press("1");
  const { events, battle: opening } = update.parse(await (await first).json());
  await expect(page.locator(".impact")).toHaveAttribute("data-target", "ENEMY");
  await page.keyboard.press("2");
  await waitFrames(page, 12);
  await shot(page, "player");
  if (events.length > 1) {
    await expect(page.locator(".impact")).toHaveAttribute("data-target", "PLAYER");
    await waitFrames(page, 12);
    await shot(page, "retaliation");
  }
  await expect(page.locator(".impact")).toHaveCount(0);
  expect(requests.get(page)).toHaveLength(3);
  await shot(page, "chronicle");
  if (events.at(-1)?.winner) await page.keyboard.press("Escape");
  await button(page, "Settings").click();
  await page.keyboard.press("1");
  await page.getByLabel("Reduced motion").check();
  await page.keyboard.press("Escape");
  await expect(button(page, "Settings")).toBeFocused();
  expect(requests.get(page)).toHaveLength(3);
  if (events.at(-1)?.winner) {
    await page.getByRole("button", { name: /View results/ }).click();
    await rematch(page, opening);
  }
  const end = await finish(page);
  await access(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /View results/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await rematch(page, end);
  await expect(stage).toHaveAttribute("data-state", "ready");
  await shot(page, "rematch");
  await rematch(page, await finish(page));
  await expect(stage).toHaveAttribute("data-state", "ready");
  await waitFrames(page);
  const prior = await frames(page);
  await waitFrames(page, 12);
  expect(await frames(page)).toEqual(prior);
  await button(page, "Settings").click();
  await page.getByLabel("Reduced motion").uncheck();
  await page.keyboard.press("Escape");
  await waitFrames(page, 10);
  const running = await frames(page);
  expect(running.slice(0, -1)).toEqual(prior.slice(0, -1));
  expect(running.at(-1)!).toBeGreaterThan(prior.at(-1)!);
  await button(page, "Settings").click();
  await page.getByLabel("Reduced motion").check();
  await page.keyboard.press("Escape");
  await finish(page);
  await button(page, "Create New Character").click();
  await expect(page.getByRole("textbox")).toHaveValue("");
  await expect(stage).toHaveCount(0);
  // A freshly downloaded preview can paint its first static frame during this check.
  // Track all retired canvases throughout loading, then require the whole page to stay still.
  const retired = await frames(page);
  await expect(page.locator(".model canvas")).toHaveAttribute("data-state", "ready");
  expect((await frames(page)).slice(0, retired.length)).toEqual(retired);
  await waitFrames(page);
  const after = await frames(page);
  await waitFrames(page);
  expect(await frames(page)).toEqual(after);
  await page.getByRole("textbox").fill("Eira");
  await button(page, "Generate attributes").click();
  await button(page, "Confirm character").click();
  await button(page, "Enter Arena").click();
  await expect(page.locator(".fighter h2").first()).toHaveText("Eira");
});

for (const [width, height, label] of [[768, 1024, "tablet"], [390, 844, "mobile"]] as const) {
  test(label + " live arena and confirmed exit", async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, ["Elf", "Tide", "Stormlance", "Runemail Armour"]);
    await expect(page.locator(canvas)).toHaveAttribute("data-state", "ready");
    await shot(page, label);
    for (const attack of attacks) await expect(button(page, attack)).toBeInViewport({ ratio: 1 });
    page.once("dialog", d => d.dismiss());
    await page.locator(".arena-bar > button").click();
    await expect(page.locator(canvas)).toBeVisible();
    const response = page.waitForResponse(actions);
    await button(page, attacks[2]).click();
    await expect(page.locator(".impact")).toBeVisible();
    await button(page, "Skip").click();
    await expect(page.locator(".impact")).toHaveCount(0);
    const { battle } = update.parse(await (await response).json());
    if (battle.winner) await rematch(page, battle);
    await shot(page, label + "-active");
    page.once("dialog", d => d.accept());
    await page.locator(".arena-bar > button").click();
    await expect(page.getByText("New Game")).toBeVisible();
  });
}

test("live fallback plays through rematch and returns to menu without WebGL", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === "webgl2" ? null : Reflect.apply(get, this, [type, ...args]);
      },
    });
  });
  await start(page);
  await expect(page.locator(canvas)).toHaveAttribute("data-state", "fallback");
  await expect(page.locator(".portraits")).toBeVisible();
  await shot(page, "fallback");
  await rematch(page, await finish(page));
  await finish(page);
  await button(page, "Return to Main Menu").click();
  await expect(page.getByText("New Game")).toBeVisible();
});

function expectedHttpError(page: Page, status: number) {
  const log = errors.get(page)!;
  const at = log.findIndex(message => message.includes(String(status)) && message.includes("Failed to load resource"));
  if (at >= 0) log.splice(at, 1);
}

test("lost battle creation preserves confirmation and requires a separate intentional start", async ({ page }) => {
  const sheet = await confirm(page);
  await page.route(creation, async route => {
    const actual = await route.fetch();
    expect(actual.status()).toBe(201);
    await route.fulfill({ status: 504, json: {} });
  }, { times: 1 });
  await button(page, "Enter Arena").click();
  await expect(page.locator("main").getByRole("alert")).toContainText("separate duel");
  expectedHttpError(page, 504);
  await shot(page, "uncertain-entry");
  page.once("dialog", d => d.dismiss());
  await button(page, "Start separate duel").click();
  expect(requests.get(page)).toHaveLength(2);
  page.once("dialog", d => d.accept());
  const created = page.waitForResponse(creation);
  await button(page, "Start separate duel").click();
  expect((await created).request().postDataJSON()).toEqual({ characterId: sheet.id });
  await expect(page.locator(".duel-hud")).toBeVisible();
  expect(requests.get(page)).toHaveLength(3);
});

test("a lost live action response retries the same receipt, even across browser back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  const bodies: string[] = [];
  let actual: BattleUpdate | undefined;
  await page.route(actions, async route => {
    bodies.push(route.request().postData()!);
    if (bodies.length > 1) return route.continue();
    const response = await route.fetch();
    actual = update.parse(await response.json());
    await route.fulfill({ status: 504, json: {} });
  });
  await button(page, "Crushing Blow").evaluate(b => { (b as HTMLElement).click(); (b as HTMLElement).click(); });
  await expect(page.locator("main").getByRole("alert")).toContainText("timed out");
  expectedHttpError(page, 504);
  await shot(page, "retry");
  await page.goBack();
  await page.getByText("Resume duel").click();
  await expect(button(page, "Swift Strike")).toBeDisabled();
  await page.keyboard.press("1");
  expect(bodies).toHaveLength(1);
  const latest = page.waitForResponse("**/battles/*");
  await button(page, "Retry same strike").click();
  expect(update.parse(await (await latest).json())).toEqual(actual);
  expect(bodies).toEqual([bodies[0], bodies[0]]);
  await expect(page.locator(".chronicle li")).toHaveCount(actual!.events.length);
  await verifyHud(page, actual!.battle);
});

test("real stale revision recovers the other command via GET", async ({ page }) => {
  const initial = await start(page);
  await page.route(actions, async route => {
    const response = await route.fetch({ postData: {
      actionId: crypto.randomUUID(), expectedRevision: initial.revision, attackId: "SWIFT_STRIKE",
    } });
    expect(response.status()).toBe(200);
    await route.continue();
  }, { times: 1 });
  const latest = page.waitForResponse("**/battles/*");
  await button(page, "Signature Strike").click();
  const actual = update.parse(await (await latest).json());
  expect(actual.battle.revision).toBe(1);
  await expect(page.locator(".chronicle li").first()).toContainText("Swift Strike");
  await expect(page.locator(".impact")).toHaveCount(0);
  await verifyHud(page, actual.battle);
  expectedHttpError(page, 409);
  expect(requests.get(page)).toHaveLength(3);
});

test("rate limit and missing character after restart preserve the draft", async ({ page }) => {
  await confirm(page);
  await page.route(creation, route => route.fulfill({ status: 429, headers: { "Retry-After": "12" },
    json: { code: "RATE_LIMITED", message: "Wait" } }), { times: 1 });
  await button(page, "Enter Arena").click();
  await expect(page.locator("main").getByRole("alert")).toContainText("12 seconds");
  expectedHttpError(page, 429);
  await page.route(creation, route => route.fulfill({ status: 404,
    json: { code: "SESSION_NOT_FOUND", message: "Missing" } }), { times: 1 });
  await button(page, "Enter Arena").click();
  await expect(page.locator("main").getByRole("alert")).toContainText("expired");
  await expect(page.getByRole("textbox")).toHaveValue("Aurelia");
  await expect(button(page, "Generate attributes")).toBeEnabled();
  expectedHttpError(page, 404);
});

test("expired battle locks combat and allows a new identity", async ({ page }) => {
  await start(page);
  await page.route(actions, route => route.fulfill({ status: 404,
    json: { code: "SESSION_NOT_FOUND", message: "Expired" } }));
  await button(page, "Swift Strike").click();
  await expect(page.locator("main").getByRole("alert")).toContainText("server restarted");
  expectedHttpError(page, 404);
  await expect(button(page, "Swift Strike")).toBeDisabled();
  await button(page, "Create New Character").click();
  await expect(page.getByRole("textbox")).toHaveValue("");
});

test("reload and direct navigation do not manufacture a battle", async ({ page }) => {
  await start(page);
  page.once("dialog", d => d.accept());
  await page.reload();
  await expect(page.getByText("No duel in this tab")).toBeVisible();
  await page.goto("/arena");
  await page.getByRole("link", { name: "Character creation" }).click();
  await expect(page.getByRole("textbox")).toHaveValue("");
  expect(requests.get(page)).toHaveLength(2);
});

test("WebGL context loss during a strike retains the same duel and resolves the queue", async ({ page }) => {
  await start(page);
  await expect(page.locator(canvas)).toHaveAttribute("data-state", "ready");
  const received = page.waitForResponse(actions);
  await button(page, "Swift Strike").click();
  await expect(page.locator(".impact")).toBeVisible();
  await page.locator(canvas).evaluate(c =>
    (c as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(page.locator(".portraits")).toBeVisible();
  const actual = update.parse(await (await received).json());
  await expect(page.locator(".impact")).toHaveCount(0);
  await verifyHud(page, actual.battle);
  expect(requests.get(page)).toHaveLength(3);
  if (!actual.battle.winner) await expect(button(page, "Swift Strike")).toBeEnabled();
});

// Controlled F02 responses after a live entry. GET only retains the last exchange.
for (const victory of [true, false]) {
  test("fixture: Windwoven miss at zero and " + (victory ? "player knockout" : "enemy victory"), async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route(creation, async route => {
      const response = await route.fetch();
      const { battle } = update.parse(await response.json());
      await route.fulfill({ response, json: { battle: { ...battle, enemy: { ...battle.player, name: "Adversary" } }, events: [] } });
    });
    const initial = await start(page);
    const id = initial.id;
    const player = { ...initial.player, health: 30, protection: -1 };
    const enemy = { ...player, name: "Adversary" };
    const miss = { id: id + ":101", sequence: 101, actor: "PLAYER", target: "ENEMY", attack: "SWIFT_STRIKE",
      hit: false, damage: 0, healthBefore: 30, healthAfter: 30, protectionBefore: 0, protectionAfter: -1,
      phaseAfter: "ENEMY_TURN", nextTurn: "ENEMY", winner: null };
    const answer = { ...miss, id: id + ":102", sequence: 102, actor: "ENEMY", target: "PLAYER",
      attack: "CRUSHING_BLOW", phaseAfter: "PLAYER_TURN", nextTurn: "PLAYER" };
    const battle = { ...initial, player, enemy, revision: 51, turnsResolved: 102 };
    await page.route("**/battles/" + id, route => route.fulfill({ json: { battle, events: [miss, answer] } }));
    await page.route(actions, route => route.fulfill({ status: 409, json: {
      code: "STALE_REVISION", message: "Stale", battle,
    } }), { times: 1 });
    await button(page, "Swift Strike").click();
    await expect(page.getByRole("log")).toContainText("Miss · Protection 0 → -1");
    await expect(page.locator(".fighter").last()).toContainText("Protection -1");
    await expect(page.getByText(/Some earlier turns/)).toBeVisible();
    expectedHttpError(page, 409);
    const winner = victory ? "PLAYER" : "ENEMY";
    const phase = winner + "_WON";
    const turnsResolved = victory ? 103 : 104;
    const lethal = { ...(victory ? miss : answer), id: id + ":" + turnsResolved, sequence: turnsResolved,
      hit: true, damage: 30, healthAfter: 0, protectionBefore: -1, protectionAfter: -8,
      phaseAfter: phase, nextTurn: null, winner };
    const events = victory ? [lethal] : [{ ...miss, id: id + ":103", sequence: 103,
      protectionBefore: -1, protectionAfter: -2 }, lethal];
    const final = { ...battle, revision: 52, turnsResolved, phase, winner, turn: null, availableAttacks: [],
      player: victory ? player : { ...player, health: 0, protection: -8 },
      enemy: victory ? { ...enemy, health: 0, protection: -8 } : { ...enemy, protection: -2 } };
    await page.route(actions, route => route.fulfill({ json: { battle: final, events } }));
    await button(page, "Swift Strike").click();
    await expect(page.locator("#result-title")).toHaveText(victory ? "Victory" : "Defeat");
    await expect(page.locator(".chronicle li")).toHaveCount(victory ? 3 : 4);
    await expect(page.locator(".chronicle li").last()).toContainText("Hit for 30 HP");
    await expect(page.locator(".attacks button:disabled")).toHaveCount(3);
    await page.keyboard.press("Escape");
    await page.keyboard.press("3");
    expect(requests.get(page)).toHaveLength(4);
  });
}

// Test-only F02 exchange after a genuine Java loadout. This never changes the API or its RNG.
function scripted(battle: BattleUpdate["battle"], attack: BattleUpdate["events"][number]["attack"], lethal: boolean) {
  const { enemy, player } = battle;
  const strike: BattleUpdate["events"][number] = {
    id: battle.id + ":" + (battle.turnsResolved + 1), sequence: battle.turnsResolved + 1,
    actor: "PLAYER", target: "ENEMY", attack, hit: true, damage: lethal ? enemy.health : 10,
    healthBefore: enemy.health, healthAfter: lethal ? 0 : enemy.health - 10,
    protectionBefore: enemy.protection, protectionAfter: enemy.protection - 1,
    phaseAfter: lethal ? "PLAYER_WON" : "ENEMY_TURN", nextTurn: lethal ? null : "ENEMY", winner: lethal ? "PLAYER" : null,
  };
  const reply: typeof strike = {
    id: battle.id + ":" + (strike.sequence + 1), sequence: strike.sequence + 1,
    actor: "ENEMY", target: "PLAYER", attack: "SWIFT_STRIKE", hit: false, damage: 0,
    healthBefore: player.health, healthAfter: player.health,
    protectionBefore: player.protection, protectionAfter: player.protection - 1,
    phaseAfter: "PLAYER_TURN", nextTurn: "PLAYER", winner: null,
  };
  const events = lethal ? [strike] : [strike, reply];
  return update.parse({ events, battle: {
    ...battle, revision: battle.revision + 1, turnsResolved: battle.turnsResolved + events.length,
    player: lethal ? player : { ...player, protection: reply.protectionAfter },
    enemy: { ...enemy, health: strike.healthAfter, protection: strike.protectionAfter },
    ...(lethal && { phase: "PLAYER_WON", winner: "PLAYER", turn: null, availableAttacks: [] }),
  } });
}

for (const choices of [["Human", "Aetherblade"], ["Elf", "Stormlance"], ["Orc", "Earthcleaver"]]) {
  test(choices[1] + " times all three contacts, retaliation and knockout against the live rig", async ({ page }) => {
    await page.clock.install();
    let battle = await start(page, choices);
    await expect(page.locator(canvas)).toHaveAttribute("data-state", "ready");
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
    await page.route(actions, async route => {
      const response = scripted(battle, route.request().postDataJSON().attackId, battle.revision === 2);
      battle = response.battle;
      await route.fulfill({ json: response });
    });
    const impact = page.locator(".impact");
    const log = page.getByRole("log");
    for (const [index, attack] of battle.availableAttacks.entries()) {
      const before = battle;
      const time = timings[battle.player.loadout.weapon][attack];
      await button(page, attacks[index]).evaluate(b => {
        if (!(b instanceof HTMLButtonElement)) throw Error("Missing attack control");
        b.click();
        b.click();
      });
      await expect(impact).toHaveAttribute("data-target", "ENEMY");
      await page.clock.runFor(time.contact - 20);
      await expect(impact).toBeHidden();
      await expect(log.locator("li[data-actor]")).toHaveCount(before.turnsResolved);
      await verifyHud(page, before);
      await page.clock.runFor(44);
      await expect(impact).toHaveAttribute("data-hit", "true");
      await expect(log.locator("li[data-actor]")).toHaveCount(before.turnsResolved + 1);
      await verifyHud(page, { ...battle, player: before.player });
      await expect(page.locator(canvas)).toHaveAttribute("data-state", "ready");
      await expect(page.locator(results)).toHaveCount(0);
      await page.clock.runFor(time.duration - time.contact + 1);
      if (!battle.winner) {
        const ai = timings[battle.enemy.loadout.weapon].SWIFT_STRIKE;
        await expect(impact).toHaveAttribute("data-target", "PLAYER");
        await expect(impact).toBeHidden();
        await page.clock.runFor(ai.contact);
        await expect(impact).toHaveAttribute("data-hit", "false");
        await expect(impact).toContainText("Miss");
        await verifyHud(page, battle);
        await page.clock.runFor(ai.duration - ai.contact);
      }
      await expect(impact).toHaveCount(0);
    }
    await expect(page.locator("#result-title")).toHaveText("Victory");
    await expect(page.locator(".chronicle li[data-actor]")).toHaveCount(5);
    expect(requests.get(page)).toHaveLength(5);
  });
}

test("a renderer upload failure before knockout contact cannot strand results or replay an attack", async ({ page }) => {
  const initial = await start(page, ["Elf", "Stormlance"]);
  await expect(page.locator(canvas)).toHaveAttribute("data-state", "ready");
  await page.route(actions, route => route.fulfill({ json: scripted(initial, "SIGNATURE_STRIKE", true) }));
  await page.locator(canvas).evaluate(c => {
    const gl = (c as HTMLCanvasElement).getContext("webgl2")!;
    // Throw only on the dynamic vertex data path. The arena is otherwise fully initialized.
    const upload = gl.bufferSubData;
    gl.bufferSubData = function (this: WebGL2RenderingContext, ...args: unknown[]) {
      if (document.querySelector(".impact") && args[0] === gl.ARRAY_BUFFER) throw Error("Interrupted effects");
      return Reflect.apply(upload, this, args);
    };
  });
  await button(page, "Signature Strike").click();
  await expect(page.locator(canvas)).toHaveAttribute("data-state", "fallback");
  await expect(page.locator(".portraits")).toBeVisible();
  await expect(page.locator("#result-title")).toHaveText("Victory");
  await expect(page.locator(".chronicle li")).toHaveCount(1);
  expect(requests.get(page)).toHaveLength(3);
});

test("low quality reuses effect buffers and releases them on interrupted playback and rematch", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("aether.settings.v1", '{"quality":"Low"}'));
  const initial = await start(page, ["Orc", "Earthcleaver"]);
  const stage = page.locator(canvas);
  await expect(stage).toHaveAttribute("data-state", "ready");
  const counts = await stage.evaluateHandle(c => {
    const gl = (c as HTMLCanvasElement).getContext("webgl2")!;
    const live = new Set<WebGLBuffer>();
    const upload = gl.bufferSubData, remove = gl.deleteBuffer;
    const counters = { uploads: 0, buffers: 0 };
    gl.bufferSubData = function (this: WebGL2RenderingContext, ...args: unknown[]) {
      if (args[0] === gl.ARRAY_BUFFER) {
        live.add(gl.getParameter(gl.ARRAY_BUFFER_BINDING));
        counters.buffers = live.size;
        counters.uploads++;
      }
      return Reflect.apply(upload, this, args);
    };
    gl.deleteBuffer = buffer => {
      if (buffer) live.delete(buffer);
      counters.buffers = live.size;
      remove.call(gl, buffer);
    };
    return counters;
  });
  const final = scripted(initial, "SIGNATURE_STRIKE", true);
  await page.route(actions, route => route.fulfill({ json: final }));
  await page.route("**/battles/*/rematch", route => route.fulfill({
    json: { battle: { ...initial, id: crypto.randomUUID() }, events: [] },
  }));
  await button(page, "Signature Strike").click();
  await expect.poll(async () => (await counts.jsonValue()).uploads).toBeGreaterThan(8);
  expect((await counts.jsonValue()).buffers).toBe(2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#result-title")).toHaveText("Victory");
  const stopped = await counts.jsonValue();
  await waitFrames(page);
  expect(await counts.jsonValue()).toEqual(stopped);
  await rematch(page, final.battle);
  await expect(stage).toHaveAttribute("data-state", "ready");
  expect((await counts.jsonValue()).buffers).toBe(0);
  await expect(page.locator(".impact")).toHaveCount(0);
  await counts.dispose();
});

test("audio retries after a blocked context and replaces the menu loop on entry", async ({ page }) => {
  await page.addInitScript(() => {
    const Original = AudioContext;
    let blocked = true;
    window.AudioContext = class extends Original {
      constructor() {
        if (blocked) {
          blocked = false;
          document.body.dataset.blocked = "yes";
          throw new Error("Audio unavailable");
        }
        super();
      }
    };
    const start = AudioBufferSourceNode.prototype.start;
    const active = new Set<AudioBufferSourceNode>();
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (!this.loop) return;
      active.add(this);
      const report = () => { document.body.dataset.loops = String(active.size); };
      report();
      this.addEventListener("ended", () => { active.delete(this); report(); });
      document.body.dataset.track = this.buffer!.duration > 30 ? "menu" : "battle";
    };
  });
  await confirm(page, ["Orc"]);
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-blocked", "yes");
  await expect(body).toHaveAttribute("data-track", "menu");
  await button(page, "Enter Arena").click();
  await expect(body).toHaveAttribute("data-track", "battle");
  await button(page, "Swift Strike").click();
  await expect(body).toHaveAttribute("data-loops", "1");
  await expect(page.locator(".impact").first()).toBeVisible();
});
