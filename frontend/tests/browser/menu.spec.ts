import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const seen: string[] = [];
  errors.set(page, seen);
  page.on("pageerror", error => seen.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" || /hydration|did not match/i.test(message.text())) seen.push(message.text());
  });
});
test.afterEach(({ page }) => { expect(errors.get(page)).toEqual([]); });

async function menu(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Echoes of Aether" })).toBeVisible();
  await expect(page.locator('canvas[data-state="ready"]')).toHaveCount(1);
}
async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
}

for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 640], [1024, 768]]) {
  test(`menu fits at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await menu(page);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const label of ["New Game", "How to Play", "Settings", "Credits"]) {
      await expect(page.getByText(label, { exact: true })).toBeInViewport();
    }
    await page.screenshot({ path: `evidence/menu-${width}.png`, fullPage: true });
  });
}

test("keyboard, modal focus, live health and catalog", async ({ page }) => {
  await menu(page);
  await audit(page);
  await page.keyboard.press("Tab");
  const start = page.getByRole("link", { name: "New Game" });
  await expect(start).toBeFocused();
  expect(await start.evaluate(el => getComputedStyle(el).outlineStyle)).toBe("solid");
  for (const name of ["How to Play", "Settings", "Credits"]) {
    await page.keyboard.press("Tab");
    const button = page.getByRole("button", { name });
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    await expect(page.getByLabel("Close")).toBeFocused();
    if (name === "Settings") {
      await audit(page);
      await page.screenshot({ path: "evidence/settings.png" });
    }
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  }
  const health = page.waitForResponse("**/api/v1/health");
  const catalog = page.waitForResponse("**/api/v1/catalog");
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/create$/);
  expect(await (await health).json()).toEqual({ status: "UP" });
  expect((await (await catalog).json()).species).toHaveLength(3);
  await expect(page.getByRole("status")).toContainText("Human · Orc · Elf");
  await expect(page.getByRole("heading", { name: "Character creation" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Character name" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate attributes" })).toBeEnabled();
  await expect(page.locator(".model canvas[data-state=ready]")).toBeVisible();
  await audit(page);
  await page.screenshot({ path: "evidence/create.png" });
  await page.getByRole("link", { name: "Return to menu" }).click();
  await expect(start).toBeVisible();
});

test("settings persist, lower resolution and mute the test", async ({ page }) => {
  await menu(page);
  const width = () => page.locator("canvas").evaluate(c => Number(c.getAttribute("width")));
  const high = await width();
  await page.getByText("Settings").click();
  await page.getByLabel("Graphics quality").selectOption("Low");
  await expect.poll(width).toBeLessThan(high);
  await page.getByLabel("Master volume").press("Home");
  await page.getByLabel("Music volume").press("End");
  await page.getByLabel("Sound effects").press("ArrowLeft");
  await page.getByRole("checkbox", { name: "Mute" }).check();
  await page.getByLabel("Reduced motion").check();
  await page.reload();
  await expect(page.getByRole("button", { name: "Unmute sound" })).toBeVisible();
  await page.getByText("Settings").click();
  await expect(page.getByLabel("Master volume")).toHaveValue("0");
  await expect(page.getByLabel("Music volume")).toHaveValue("100");
  await expect(page.getByLabel("Sound effects")).toHaveValue("74");
  await expect(page.getByLabel("Reduced motion")).toBeChecked();
  await expect(page.getByLabel("Graphics quality")).toHaveValue("Low");
  await expect(page.getByText("Test sound")).toBeDisabled();
});

test("blocked storage still allows settings", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
    get() { throw new DOMException("Blocked", "SecurityError"); },
  }));
  await menu(page);
  await page.getByText("Settings").click();
  await page.getByLabel("Music volume").press("Home");
  await expect(page.getByText(/Storage unavailable/)).toBeVisible();
  await expect(page.getByLabel("Music volume")).toHaveValue("0");
});

test("catalog validation failure recovers without a page reload", async ({ page }) => {
  await page.route("**/api/v1/catalog", route => route.fulfill({ json: { species: [] } }));
  await page.goto("/create");
  await expect(page.getByRole("status")).toContainText("Catalog failed");
  await page.unroute("**/api/v1/catalog");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("status")).toContainText("Arena online");
});

test("gateway restricts paths, methods, origin, size and JSON", async ({ request }) => {
  expect((await request.get("/api/v1/private")).status()).toBe(404);
  expect((await request.post("/api/v1/health")).status()).toBe(405);
  expect((await request.get("/api/v1/characters")).status()).toBe(405);
  expect((await request.post("/api/v1/characters", { data: {}, headers: { Origin: "https://example.org" } })).status()).toBe(403);
  expect((await request.post("/api/v1/characters", { data: { name: "x".repeat(4096) } })).status()).toBe(413);
  expect((await request.post("/api/v1/characters", { data: "not-json" })).status()).toBe(415);
});

test("Audio V2 plays a non-silent buffer only after input and releases the context", async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const samples = this.buffer?.getChannelData(0);
      if (samples?.some(sample => Math.abs(sample) > 0.05)) {
        document.body.dataset.audio = this.context.state;
        this.context.addEventListener("statechange", () => { document.body.dataset.audio = this.context.state; });
        this.addEventListener("ended", () => { document.body.dataset.ended = "yes"; });
      }
      original.apply(this, args);
    };
  });
  await menu(page);
  await page.getByText("Settings").click();
  await expect(page.locator("body")).not.toHaveAttribute("data-audio");
  await page.getByText("Test sound").click();
  await expect(page.locator("body")).toHaveAttribute("data-audio", "running");
  await expect(page.getByRole("status")).toHaveText("Chime played.");
  await expect(page.locator("body")).toHaveAttribute("data-ended", "yes");
  await expect(page.locator("body")).toHaveAttribute("data-audio", "closed");
});
