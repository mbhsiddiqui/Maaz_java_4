import { observe, waitFrames } from "./rendering";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";
import { catalog, character } from "../../src/lib/api/contracts";
import { storageKey } from "../../src/settings/preferences";

const posts = new WeakMap<Page, string[]>();
const errors = new WeakMap<Page, string[]>();
const model = ".model canvas";
const ready = model + '[data-state="ready"]';
const nameField = (page: Page) => page.getByRole("textbox", { name: "Character name" });
const radio = (page: Page, name: string) => page.getByRole("radio", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const create = (page: Page) => button(page, "Generate attributes");
const confirm = (page: Page) => button(page, "Confirm character");

test.beforeEach(async ({ page }) => {
  const writes: string[] = [];
  const problems: string[] = [];
  posts.set(page, writes);
  errors.set(page, problems);
  page.on("request", request => {
    if (request.method() === "POST") writes.push(new URL(request.url()).pathname);
  });
  page.on("pageerror", error => problems.push(error.stack ?? error.message));
  page.on("console", message => {
    if (message.type() === "error" || /hydration|did not match/i.test(message.text())) problems.push(message.text());
  });
});

test.afterEach(({ page }) => {
  expect(posts.get(page)?.filter(path => path !== "/api/v1/characters")).toEqual([]);
  expect(errors.get(page)).toEqual([]);
});

async function open(page: Page, webgl = true) {
  const response = page.waitForResponse("**/api/v1/catalog");
  await page.goto("/create");
  const data = catalog.parse(await (await response).json());
  await expect(nameField(page)).toBeVisible();
  await expect(page.locator(model)).toHaveAttribute("data-state", webgl ? "ready" : "fallback");
  await page.evaluate(() => document.fonts.ready);
  return data;
}

async function choose(page: Page, ...items: string[]) {
  for (const name of items) {
    const option = radio(page, name);
    await option.check();
    await expect(option).toBeChecked();
  }
}

async function issue(page: Page) {
  const received = page.waitForResponse("**/api/v1/characters");
  await create(page).click();
  const response = await received;
  expect(response.status()).toBe(201);
  const sheet = character.parse(await response.json());
  await expect(confirm(page)).toBeVisible();
  await expect(page.locator(".hero-name")).toHaveText(sheet.name);
  await expect(page.locator(".attributes dd")).toHaveText(
    [sheet.attributes.maxHealth, sheet.attributes.strength, sheet.attributes.dexterity].map(String));
  return { sheet, request: response.request().postDataJSON() };
}

async function shot(page: Page, filename: string, fullPage = false) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()?.width);
  await page.screenshot({ path: "evidence/character-" + filename + ".png", fullPage });
}

test("live catalog choices, ranges and all three silhouettes on a single canvas", async ({ page }) => {
  const data = await open(page);
  const first = await page.locator(ready).elementHandle();
  await nameField(page).fill("Rowan");
  for (const [i, kind] of ["Human", "Orc", "Elf"].entries()) {
    const w = data.weapons[[0, 2, 1][i]];
    const a = data.armour[[0, 2, 1][i]];
    const s = data.species.find(item => item.name === kind)!;
    await choose(page, kind, ["Ash", "Ember", "Tide"][i], w.name, a.name);
    await expect(page.locator(".attributes dd")).toHaveText(
      [s.maxHealth, s.strength, s.dexterity].map(r => r.min + "–" + r.max));
    await expect(page.getByText(w.baseDamage + " base damage", { exact: true })).toBeVisible();
    await expect(page.getByText(a.initialProtection + " protection", { exact: true })).toBeVisible();
    await expect(page.locator(".equipment")).toContainText("Base threshold " + w.baseHitThreshold);
    await expect(page.locator(".equipment")).toContainText("Dexterity rating " + a.dexterityRating);
    await expect(page.locator(ready)).toHaveCount(1);
    await waitFrames(page, 6);
    await shot(page, kind.toLowerCase());
  }
  expect(await first?.evaluate(c => c === document.querySelector(".model canvas"))).toBe(true);
  expect(posts.get(page)).toHaveLength(0);
});

test("real sheet, explicit confirmation and in-memory handoff survive a menu trip", async ({ page }) => {
  await open(page);
  await nameField(page).fill("　Éloïse 星  ");
  await choose(page, "Elf", "Tide", "Stormlance", "Runemail Armour");
  const { sheet, request } = await issue(page);
  expect(request).toEqual({ name: "Éloïse 星", species: "ELF", weapon: "STORMLANCE", armour: "RUNEMAIL", cosmetic: "TIDE" });
  expect(sheet.name).toBe(request.name);
  expect(sheet.loadout).toEqual({ species: request.species, weapon: request.weapon, armour: request.armour });
  expect(sheet.cosmetic).toBe(request.cosmetic);
  await expect(page.locator(".identity dd").first()).toHaveText("Elf");
  await expect(page.locator(".review-item")).toHaveText(["Stormlance", "Runemail Armour"]);
  await shot(page, "review");
  const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map(v => v.id)).toEqual([]);
  // Observe after the engine's ResizeObserver. A resized buffer must be painted
  // in the same delivery, before the next animation frame.
  await page.locator(ready).evaluate(c => {
    if (!(c instanceof HTMLCanvasElement)) throw Error("Missing canvas");
    const gl = c.getContext("webgl2")!;
    let painted = c.height;
    const clear = gl.clear.bind(gl);
    gl.clear = mask => {
      clear(mask);
      if (mask & gl.COLOR_BUFFER_BIT) painted = c.height;
    };
    const previous = c.height;
    const observer = new ResizeObserver(() => {
      if (c.height === previous) return;
      c.dataset.repainted = String(painted === c.height);
      observer.disconnect();
    });
    observer.observe(c);
  });
  await confirm(page).click();
  await expect(page.getByText("Character confirmed")).toBeFocused();
  await expect(page.locator(ready)).toHaveAttribute("data-repainted", "true");
  await expect(page.getByText(/No duel has started/)).toBeVisible();
  await shot(page, "confirmed");
  await page.getByText("Return to menu").click();
  await page.getByText("New Game").click();
  await expect(page.locator(".hero-name")).toHaveText(sheet.name);
  await expect(page.getByText("Character confirmed")).toBeVisible();
  expect(page.url()).not.toContain(sheet.id);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(sheet.id);
  expect(posts.get(page)).toHaveLength(1);
  page.once("dialog", dialog => dialog.accept());
  await button(page, "Create another character").click();
  await expect(nameField(page)).toHaveValue("");
  await expect(radio(page, "Ash")).toBeEnabled();
});

test("fast returns while the menu model initializes keep the confirmed character", async ({ page }) => {
  await open(page);
  await nameField(page).fill("Sylvan");
  await issue(page);
  await confirm(page).click();
  for (let visit = 0; visit < 6; visit++) {
    const modelLoad = page.waitForResponse("**/art/heartstone.gltf");
    await page.getByText("Return to menu").click();
    await modelLoad;
    await waitFrames(page, visit);
    await page.getByText("New Game").click();
    await expect(page.getByText("Character confirmed")).toBeVisible();
    await expect(page.locator(ready)).toBeVisible();
  }
  await waitFrames(page, 20);
  expect(posts.get(page)).toHaveLength(1);
});

test("pending gate, invalidated loadout and returning to a prior roll", async ({ page }) => {
  await open(page);
  await nameField(page).fill("Fenn");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/v1/characters", async route => { await gate; await route.continue(); });
  await create(page).click();
  await expect(button(page, "Generating…")).toBeDisabled();
  await expect(radio(page, "Orc")).toBeDisabled();
  await page.locator("form").evaluate(form => {
    if (form instanceof HTMLFormElement) { form.requestSubmit(); form.requestSubmit(); }
  });
  release();
  await expect(confirm(page)).toBeEnabled();
  const initial = await page.locator(".attributes dd").allTextContents();
  expect(posts.get(page)).toHaveLength(1);
  await button(page, "Change loadout").click();
  await expect(radio(page, "Ember")).toBeDisabled();
  await choose(page, "Orc", "Aetherplate Armour", "Earthcleaver");
  await expect(confirm(page)).toHaveCount(0);
  await expect(page.getByText("Attribute ranges")).toBeVisible();
  const { sheet } = await issue(page);
  expect(sheet.loadout).toEqual({ species: "ORC", weapon: "EARTHCLEAVER", armour: "AETHERPLATE" });
  await button(page, "Change loadout").click();
  await choose(page, "Human", "Windwoven Armour", "Aetherblade");
  await button(page, "Review character").click();
  await expect(page.locator(".attributes dd")).toHaveText(initial);
  await confirm(page).click();
  expect(posts.get(page)).toHaveLength(2);
});

test("keyboard validation, native radio arrows and preserving a draft", async ({ page }) => {
  await open(page);
  await nameField(page).focus();
  await page.keyboard.press("Enter");
  await expect(nameField(page)).toBeFocused();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await shot(page, "validation");
  await nameField(page).fill("🌙".repeat(25));
  await page.keyboard.press("Enter");
  await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
  await nameField(page).fill("星".repeat(24));
  await page.keyboard.press("Tab");
  await expect(radio(page, "Human")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(radio(page, "Orc")).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(radio(page, "Ember")).toBeChecked();
  await page.getByText("Return to menu").click();
  await page.getByText("New Game").click();
  await expect(nameField(page)).toHaveValue("星".repeat(24));
  await expect(radio(page, "Orc")).toBeChecked();
  expect(posts.get(page)).toHaveLength(0);
  await issue(page);
});

test("a mismatched server response is rejected without a silent retry", async ({ page }) => {
  await open(page);
  await nameField(page).fill("Mira");
  await page.route("**/api/v1/characters", async route => {
    const response = await route.fetch();
    const actual = character.parse(await response.json());
    await route.fulfill({ response, json: { ...actual, cosmetic: "TIDE" } });
  }, { times: 1 });
  await create(page).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Could not verify");
  await expect(confirm(page)).toHaveCount(0);
  await expect(nameField(page)).toHaveValue("Mira");
  expect(posts.get(page)).toHaveLength(1);
  await issue(page);
});

test("server outage leaves selections available for explicit retry", async ({ page }) => {
  await open(page);
  await nameField(page).fill("Lark");
  await choose(page, "Elf", "Tide");
  await page.route("**/api/v1/characters", route => route.fulfill({ status: 503, json: {} }), { times: 1 });
  await create(page).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("unavailable");
  await expect(radio(page, "Elf")).toBeChecked();
  await expect(confirm(page)).toHaveCount(0);
  const log = errors.get(page)!;
  const expected = log.findIndex(message => message.includes("503") && message.includes("Failed to load resource"));
  if (expected >= 0) log.splice(expected, 1);
  await shot(page, "retry");
  await issue(page);
  expect(posts.get(page)).toHaveLength(2);
});

test("an expired reference cannot be confirmed", async ({ page }) => {
  await open(page);
  await nameField(page).fill("Elm");
  await issue(page);
  await page.evaluate(() => {
    const future = Date.now() + 3601000;
    Date.now = () => future;
  });
  await confirm(page).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("expired");
  await expect(nameField(page)).toHaveValue("Elm");
  await expect(page.getByText("Character confirmed")).toHaveCount(0);
  expect(posts.get(page)).toHaveLength(1);
});

test("complete creation and confirmation without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, self, args) {
        return args[0] === "webgl2" ? null : Reflect.apply(target, self, args);
      },
    });
  });
  await open(page, false);
  await expect(page.getByRole("group", { name: "Rotate character" })).toHaveCount(0);
  await choose(page, "Orc", "Ember", "Earthcleaver", "Aetherplate Armour");
  await nameField(page).fill("Kora");
  await expect(page.locator(".flat-caption")).toContainText("Orc · Ember · Earthcleaver · Aetherplate Armour");
  await shot(page, "fallback");
  await issue(page);
  await confirm(page).click();
  await expect(page.getByText("Character confirmed")).toBeVisible();
});

test("reduced motion, low quality, equipment, palette and keyboard rotation redraw on demand", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(key => localStorage.setItem(key, '{"quality":"Low"}'), storageKey);
  await observe(page);
  await open(page);
  const canvas = page.locator(ready);
  expect(await canvas.evaluate(c => Number(c.getAttribute("width")) / c.clientWidth)).toBeLessThan(0.8);
  const count = () => page.evaluate(() => Array.from(window.framesByCanvas.values())[0].length);
  await waitFrames(page);
  const frozen = await count();
  await waitFrames(page);
  expect(await count()).toBe(frozen);
  let prior = await canvas.screenshot();
  for (const item of ["Tide", "Aetherplate Armour", "Earthcleaver", "Orc"]) {
    await choose(page, item);
    await waitFrames(page);
    const image = await canvas.screenshot();
    expect(image.equals(prior)).toBe(false);
    prior = image;
  }
  await button(page, "Rotate right").press("Enter");
  await waitFrames(page);
  expect((await canvas.screenshot()).equals(prior)).toBe(false);
  await button(page, "Reset view").press("Space");
  await expect(page.getByText("0 degrees", { exact: true })).toBeAttached();
  await waitFrames(page);
  expect((await canvas.screenshot()).equals(prior)).toBe(true);
  await button(page, "Rotate left").click();
  await expect(page.getByText("330 degrees")).toBeAttached();
});

test("rapid swaps keep one WebGL canvas, record frame times and recover from context loss", async ({ page, browser }) => {
  await observe(page);
  await open(page);
  const canvas = page.locator(ready);
  const handle = await canvas.elementHandle();
  for (let i = 0; i < 3; i++) {
    await choose(page, "Orc", "Ember", "Earthcleaver", "Aetherplate Armour", "Elf", "Tide", "Stormlance", "Runemail Armour");
  }
  await expect(page.getByText("Elf · Tide · Stormlance · Runemail Armour", { exact: true })).toBeAttached();
  await waitFrames(page, 100);
  const metrics = await handle!.evaluate(c => {
    if (!(c instanceof HTMLCanvasElement)) throw Error("Missing canvas");
    const gl = c.getContext("webgl2")!;
    const times = window.framesByCanvas.get(c)!.slice(-90);
    const elapsed = times.at(-1)! - times[0];
    return { renderer: gl.getExtension("WEBGL_debug_renderer_info") && gl.getParameter(37446),
      version: gl.getParameter(gl.VERSION), width: c.width, height: c.height, frames: times.length,
      canvases: window.framesByCanvas.size, elapsed, fps: (times.length - 1) * 1000 / elapsed };
  });
  expect(metrics.frames).toBe(90);
  expect(metrics.canvases).toBe(1);
  expect(metrics.version).toContain("WebGL 2");
  await writeFile("evidence/character-performance.json", JSON.stringify({ browser: browser.version(), ...metrics }, null, 2));
  await canvas.evaluate(c => {
    if (c instanceof HTMLCanvasElement) c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(page.locator(".flat-caption")).toBeVisible();
  await nameField(page).fill("Sage");
  await issue(page);
});

for (const [width, height, label] of [[768, 1024, "tablet"], [390, 844, "mobile"]] as const) {
  test(`${label} layout, loadout and review`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await nameField(page).fill("Aurelia");
    await choose(page, "Elf", "Tide", "Stormlance", "Runemail Armour");
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, label);
    await expect(page.locator(ready)).toBeInViewport();
    await issue(page);
    await shot(page, label + "-review", true);
    await confirm(page).click();
    await expect(page.getByText("Character confirmed")).toBeVisible();
  });
}
