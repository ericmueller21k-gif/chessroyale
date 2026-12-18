import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import base from "../../playwright.config.ts";

/**
 * The landing page's slides and stills (Dec 3; scripts/reel/landing-slides.ts) under the e2e's own local server. One worker, no retries.
 *   npx playwright test -c scripts/reel/landing.config.ts [-g crowd|duel|squads|boss|town|whole|stills] [--project dark|light]
 */
export default defineConfig({
  ...base,
  testDir: ".",
  testMatch: /landing-slides\.ts$/,
  retries: 0,
  workers: 1,
  timeout: 300_000,
  // (One scene at a time: the recorder takes screenshots back to back, and two at once would each get half the frames.)
  fullyParallel: false,
  webServer: {
    ...(base.webServer as object),
    cwd: resolve(import.meta.dirname, "../.."),
  } as typeof base.webServer,
  // (PW_CHROMIUM=/path/to/chrome where Playwright's own browser isn't installed.)
  projects: (["dark", "light"] as const).map((name) => ({
    name,
    use: { browserName: "chromium" as const, colorScheme: name, launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {} },
  })),
});
