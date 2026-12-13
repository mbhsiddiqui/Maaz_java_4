import { test, expect, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";

declare global {
  interface Window { framesByCanvas: Map<HTMLCanvasElement, number[]> }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.framesByCanvas = new Map();
    const clear = WebGL2RenderingContext.prototype.clear;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      if (this.canvas instanceof HTMLCanvasElement && mask & this.COLOR_BUFFER_BIT) {
        const times = window.framesByCanvas.get(this.canvas) ?? [];
        times.push(performance.now());
        window.framesByCanvas.set(this.canvas, times);
      }
      clear.call(this, mask);
    };
  });
});

function frames(page: Page) {
  return page.evaluate(() => Array.from(window.framesByCanvas.values(), times => times.length));
}
async function waitFrames(page: Page, count = 8) {
  await page.evaluate(async n => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, count);
}

test("local model, real WebGL frames, animation and resizing", async ({ page, browser }) => {
  const model = page.waitForResponse("**/art/heartstone.gltf");
  await page.goto("/");
  expect((await model).ok()).toBe(true);
  const canvas = page.locator('canvas[data-state="ready"]');
  await expect(canvas).toBeVisible();
  const before = await canvas.screenshot();
  await waitFrames(page, 90);
  expect(await canvas.screenshot()).not.toEqual(before);
  const metrics = await canvas.evaluate(c => {
    if (!(c instanceof HTMLCanvasElement)) throw Error("Missing canvas");
    const gl = c.getContext("webgl2")!;
    const times = window.framesByCanvas.get(c)!.slice(-90);
    const elapsed = times.at(-1)! - times[0];
    return {
      renderer: gl.getExtension("WEBGL_debug_renderer_info") && gl.getParameter(37446),
      version: gl.getParameter(gl.VERSION), width: c.width, height: c.height,
      frames: times.length, elapsed, fps: (times.length - 1) * 1000 / elapsed,
    };
  });
  expect(metrics.frames).toBe(90);
  expect(metrics.version).toContain("WebGL 2");
  await writeFile("evidence/performance.json", JSON.stringify({ browser: browser.version(), ...metrics }, null, 2));
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => canvas.evaluate(c => Number(c.getAttribute("width")))).toBeLessThan(metrics.width);
  await expect(canvas).toBeVisible();
});

test("scene stops on navigation and returns with one active loop", async ({ page }) => {
  await page.goto("/");
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('canvas[data-state="ready"]')).toHaveCount(1);
    await waitFrames(page);
    const current = await frames(page);
    const old = await page.locator("canvas").elementHandle();
    await page.getByText("New Game").click();
    await expect(page.getByText(/Arena online/)).toBeVisible();
    expect(await old?.evaluate(c => c.dataset.state)).toBe("disposed");
    const paused = await frames(page);
    await waitFrames(page);
    expect(await frames(page)).toEqual(paused);
    expect(paused.length).toBe(current.length);
    await page.getByText("Return to menu").click();
    await expect(page.locator('canvas[data-state="ready"]')).toHaveCount(1);
    await waitFrames(page);
    const a = await frames(page);
    await waitFrames(page, 20);
    const deltas = (await frames(page)).map((v, index) => v - a[index]);
    expect(deltas.filter(n => n > 0)).toHaveLength(1);
    expect(Math.max(...deltas)).toBeLessThanOrEqual(25);
  }
});

test("visibility changes stop and resume rendering", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('canvas[data-state="ready"]')).toBeVisible();
  const visibility = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, "hidden", { configurable: true, value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await visibility(true);
  const paused = await frames(page);
  await waitFrames(page);
  expect(await frames(page)).toEqual(paused);
  await visibility(false);
  await waitFrames(page);
  expect((await frames(page))[0]).toBeGreaterThan(paused[0]);
});

test("reduced motion draws once and stops until resized", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const canvas = page.locator('canvas[data-state="ready"]');
  await expect(canvas).toBeVisible();
  await waitFrames(page);
  const still = await frames(page);
  expect(still[0]).toBeGreaterThan(0);
  await waitFrames(page, 15);
  expect(await frames(page)).toEqual(still);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect.poll(async () => (await frames(page))[0]).toBeGreaterThan(still[0]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await waitFrames(page);
  const moving = await frames(page);
  await waitFrames(page);
  expect((await frames(page))[0]).toBeGreaterThan(moving[0]);
  await page.getByText("Settings").click();
  await page.getByLabel("Reduced motion").check();
  await waitFrames(page);
  const frozen = await frames(page);
  await waitFrames(page);
  expect(await frames(page)).toEqual(frozen);
});

for (const failure of ["no WebGL", "missing model", "lost context"]) {
  test(`static menu survives ${failure}`, async ({ page }) => {
    if (failure === "no WebGL") {
      await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = new Proxy(get, {
          apply(target, self, args) {
            return args[0] === "webgl2" ? null : Reflect.apply(target, self, args);
          },
        });
      });
    } else if (failure === "missing model") {
      await page.route("**/art/heartstone.gltf", route => route.abort());
    }
    await page.goto("/");
    if (failure === "lost context") {
      await page.locator('canvas[data-state="ready"]').evaluate(c => {
        if (!(c instanceof HTMLCanvasElement)) throw Error("Missing canvas");
        c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
      });
    }
    await expect(page.locator("canvas")).toHaveAttribute("data-state", "fallback");
    await expect(page.locator(".still")).toBeVisible();
    if (failure === "no WebGL") await page.screenshot({ path: "evidence/fallback.png" });
    await page.getByText("Settings").click();
    await page.getByLabel("Close").click();
    await page.getByRole("link", { name: "New Game" }).click();
    await expect(page.getByRole("status")).toContainText("Arena online");
  });
}
