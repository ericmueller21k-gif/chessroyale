import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";

/** MOCK-UP: with reduced motion nothing on a Mythic board's border runs; without it, something does (so the check can fail). */
for (const id of ["fire-and-ice", "fire-in-ice", "starlight", "firefly-garden", "colosseum", "crown-jewels"])
  test(`still ${id}`, async ({ browser }) => {
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion });
      const page = await ctx.newPage();
      await page.goto(`/?scene=mythic-board&board=${id}&theme=dark&ply=20`);
      await expect(page.locator(".board-area .hb-board piece").first()).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(".board-area .mb")).toHaveCount(1);
      await page.waitForTimeout(400);
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && ((a.effect as KeyframeEffect).target as Element | null)?.closest(".hb")).length);
      if (reducedMotion === "reduce") expect(running).toBe(0);
      else expect(running).toBeGreaterThan(0);
      if (reducedMotion === "reduce" && process.env.STILLS_OUT) await page.screenshot({ path: `${process.env.STILLS_OUT}/page--${id}.png` });
      await ctx.close();
    }
  });
