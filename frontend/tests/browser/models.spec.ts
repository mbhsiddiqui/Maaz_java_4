import { test, expect, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { championAsset, equipped } from "../../src/engine/manifest";
import type { Outfit } from "../../src/character/creation";
import { readGlb } from "../art";
import { frames, observe, waitFrames } from "./rendering";

const champions = readGlb(championAsset.path);
const preview = ".model canvas";
const ready = '[data-state="ready"]';
const pick = (page: Page, name: string) => page.getByRole("radio", { name, exact: true }).check();
const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const names = {
  HUMAN: "Human", ELF: "Elf", ORC: "Orc",
  AETHERBLADE: "Aetherblade", STORMLANCE: "Stormlance", EARTHCLEAVER: "Earthcleaver",
  AETHERPLATE: "Aetherplate Armour", RUNEMAIL: "Runemail Armour", WINDWOVEN: "Windwoven Armour",
  ASH: "Ash", EMBER: "Ember", TIDE: "Tide",
};

declare global {
  interface Window { drawn: number; rigs: Map<WebGLTexture, number[]> }
}

async function countDraws(page: Page) {
  // Observe actual submitted triangles and Babylon's 65-joint matrix textures.
  await page.addInitScript(() => {
    window.rigs = new Map();
    const api = WebGL2RenderingContext.prototype;
    const { clear, drawElements, bindTexture, texImage2D } = api;
    api.clear = function (mask) {
      if (mask & this.COLOR_BUFFER_BIT) window.drawn = 0;
      return clear.call(this, mask);
    };
    api.drawElements = function (mode, count, type, offset) {
      if (mode === this.TRIANGLES) window.drawn += count / 3;
      return drawElements.call(this, mode, count, type, offset);
    };
    let bound: WebGLTexture | null = null;
    api.bindTexture = function (target, texture) {
      if (target === this.TEXTURE_2D) bound = texture;
      return bindTexture.call(this, target, texture);
    };
    api.texImage2D = function (this: WebGL2RenderingContext, ...args: unknown[]) {
      const matrices = args[8];
      if (bound && args[3] === 4 * (65 + 1) && args[4] === 1 && matrices instanceof Float32Array) {
        window.rigs.set(bound, Array.from(matrices));
      }
      return Reflect.apply(texImage2D, this, args);
    };
  });
}

test("all 81 real preview configurations submit the selected meshes and distinct palettes", async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await countDraws(page);
  const faults: string[] = [];
  page.on("console", m => { if (m.type() === "error" || /GL_INVALID|hydration/i.test(m.text())) faults.push(m.text()); });
  await page.goto("/create");
  const canvas = page.locator(preview + ready);
  await expect(canvas).toBeVisible();
  const plinth = readGlb("/art/arena/plinth.glb").triangles();
  const unique = new Set<string>();
  for (const species of ["HUMAN", "ORC", "ELF"] as const) {
    await pick(page, names[species]);
    for (const armour of ["WINDWOVEN", "RUNEMAIL", "AETHERPLATE"] as const) {
      await pick(page, names[armour]);
      for (const weapon of ["AETHERBLADE", "STORMLANCE", "EARTHCLEAVER"] as const) {
        await pick(page, names[weapon]);
        for (const cosmetic of ["ASH", "EMBER", "TIDE"] as const) {
          await pick(page, names[cosmetic]);
          const outfit: Outfit = { species, armour, weapon, cosmetic };
          const count = champions.triangles(group => equipped(group, outfit));
          await expect.poll(() => page.evaluate(() => window.drawn)).toBe(count + plinth + 6);
          const image = await canvas.screenshot();
          unique.add(createHash("sha256").update(image).digest("hex"));
        }
      }
    }
  }
  expect(unique.size).toBe(81);
  expect(faults).toEqual([]);
});

test("loading is cancellable and the last selection wins without a second download", async ({ page }) => {
  await observe(page);
  await countDraws(page);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  const hold = Promise.withResolvers<void>();
  let loads = 0;
  await page.route("**/champions.glb", async route => {
    loads++;
    await hold.promise;
    await route.fulfill({ body: champions.bytes });
  });
  await page.goto("/create");
  await expect.poll(() => loads).toBe(1);
  const old = await page.locator(preview).elementHandle();
  await page.getByText("Return to menu").click();
  await expect(page.getByText("New Game")).toBeVisible();
  expect(await old?.evaluate(el => el.dataset.state)).toBe("disposed");
  await page.getByText("New Game").click();
  await expect.poll(() => loads).toBe(2);
  for (const name of ["Orc", "Ember", "Earthcleaver", "Elf", "Runemail Armour"]) await pick(page, name);
  hold.resolve();
  await expect(page.locator(preview + ready)).toBeVisible();
  await waitFrames(page);
  const final: Outfit = { species: "ELF", cosmetic: "EMBER", weapon: "EARTHCLEAVER", armour: "RUNEMAIL" };
  const triangles = champions.triangles(group => equipped(group, final));
  expect(await page.evaluate(() => window.drawn)).toBe(triangles + readGlb("/art/arena/plinth.glb").triangles() + 6);
  const before = await frames(page);
  await waitFrames(page);
  const after = await frames(page);
  expect(after.slice(0, -1)).toEqual(before.slice(0, -1));
  expect(after.at(-1)!).toBeGreaterThan(before.at(-1)!);
  expect(await old?.evaluate(el => el.dataset.state)).toBe("disposed");
  expect(loads).toBe(2);
  expect(errors).toEqual([]);
});

for (const fault of ["missing model", "corrupt embedded texture", "interrupted motion"] as const) {
  test(fault + " returns to portraits without generating a character", async ({ page }) => {
    const posts: string[] = [];
    page.on("request", r => { if (r.method() === "POST") posts.push(r.url()); });
    await page.route("**/champions.glb", async route => {
      if (fault === "missing model") return route.fulfill({ status: 404 });
      const file = readGlb(championAsset.path);
      if (fault === "corrupt embedded texture") file.chunk(file.data.images[0].bufferView).fill(0);
      else file.bytes.write("Lost!", file.bytes.indexOf('"Press"') + 1);
      await route.fulfill({ body: file.bytes });
    });
    await page.goto("/create");
    await expect(page.locator(preview)).toHaveAttribute("data-state", "fallback", { timeout: 19000 });
    await pick(page, "Elf");
    await expect(page.locator(".illustration")).toBeVisible();
    await expect(page.locator(".illustration image")).toHaveAttribute("href", "/art/arena/elf.webp");
    expect(posts).toEqual([]);
  });
}

for (const [kind, weapon, armour] of [["Human", "Aetherblade", "Windwoven Armour"],
  ["Orc", "Earthcleaver", "Aetherplate Armour"], ["Elf", "Stormlance", "Runemail Armour"]]) {
  test(kind + " shares one arena asset, with two rigs and a live strike", async ({ page }) => {
    await countDraws(page);
    const faults: string[] = [];
    page.on("pageerror", e => faults.push(e.message));
    page.on("console", m => { if (m.type() === "error" || /GL_INVALID|hydration/i.test(m.text())) faults.push(m.text()); });
    let loads = 0;
    page.on("request", r => { if (r.url().endsWith(championAsset.path)) loads++; });
    await page.goto("/create");
    await page.getByRole("textbox").fill("Ciel");
    for (const name of [kind, weapon, armour, kind === "Elf" ? "Tide" : "Ember"]) await pick(page, name);
    await expect(page.locator(preview + ready)).toBeVisible();
    await click(page, "Generate attributes");
    await click(page, "Confirm character");
    await click(page, "Enter Arena");
    const stage = page.locator(".battleground canvas" + ready);
    await expect(stage).toBeVisible();
    // Count only live updates after the preview and loader have finished.
    await page.evaluate(() => window.rigs.clear());
    await waitFrames(page);
    expect(loads).toBe(2);
    const wrist = champions.data.skins[0].joints.findIndex(i => champions.data.nodes[i].name === "hand_r");
    const hands = () => page.evaluate(index => Array.from(window.rigs.values(),
      pose => pose.slice(index * 16, index * 16 + 16)), wrist);
    const rest = await hands();
    expect(rest).toHaveLength(2);
    expect(rest[0]).not.toEqual(rest[1]);
    const response = page.waitForResponse("**/actions");
    await click(page, "Swift Strike");
    await response;
    await expect(page.locator(".impact")).toHaveAttribute("data-target", "ENEMY");
    await waitFrames(page, 18);
    const moved = await hands();
    expect(moved).toHaveLength(2);
    const distances = moved.map((matrix, i) => Math.hypot(...matrix.map((v, j) => v - rest[i][j])));
    expect(Math.max(...distances)).toBeGreaterThan(0.4);
    expect(Math.min(...distances)).toBeLessThan(0.4);
    await writeFile("evidence/press-" + kind + ".png", await page.screenshot());
    await expect(page.locator(".impact")).toHaveCount(0);
    expect(faults).toEqual([]);
  });
}
