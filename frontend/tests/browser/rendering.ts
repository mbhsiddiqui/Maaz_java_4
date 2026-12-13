import type { Page } from "@playwright/test";

declare global {
  interface Window { framesByCanvas: Map<HTMLCanvasElement, number[]> }
}

export async function observe(page: Page) {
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
}

export function frames(page: Page) {
  return page.evaluate(() => Array.from(window.framesByCanvas.values(), times => times.length));
}
export async function waitFrames(page: Page, count = 8) {
  await page.evaluate(async n => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, count);
}
