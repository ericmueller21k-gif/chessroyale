import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import base from "../../playwright.config.ts";

/**
 * The landing page's slides and stills (Dec 3; scripts/reel/landing-slides.ts) under the e2e's own local server. One worker, no retries.
 *   npx playwright test -c scripts/reel/landing.config.ts [-g squads|stills]
 */
export default defineConfig({
  ...base,
  testDir: ".",
  testMatch: /landing-slides\.ts$/,
  retries: 0,
  workers: 1,
  timeout: 300_000,
  webServer: {
    ...(base.webServer as object),
    cwd: resolve(import.meta.dirname, "../.."),
  } as typeof base.webServer,
  // (PW_CHROMIUM=/path/to/chrome where Playwright's own browser isn't installed.)
  projects: [{ name: "slides", use: { browserName: "chromium", launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {} } }],
});
