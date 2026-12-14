import { mkdirSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// Timing reports may be written before the first screenshot on a clean checkout.
mkdirSync("evidence", { recursive: true });

export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  retries: 0,
  use: {
    browserName: "chromium",
    channel: "msedge",
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
  },
});
