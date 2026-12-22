import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { test, townTap } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A town bot's 1 v 1: the "Loading the bot…" card, held up by never answering the bot's files, with the black pawn (you play White), then
 * with the white one. botcard-<b|w>--<size>.png. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const [side, n] of [["b", 0.3], ["w", 0.7]] as const)
    test(`bot card ${side} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(150_000);
      const page = await (await viewportContext(browser, v)).newPage();
      await page.route("**/engine/maia/**", () => {});
      await page.goto("/town?debug");
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const i = 3;
      const card = page.getByRole("dialog", { name: /\(bot\)$/ });
      await expect(async () => {
        await page.evaluate((i) => (window as any).__townCall(i), i);
        await page.waitForTimeout(2500);
        await townTap(page, "bot", i);
        await expect(card).toBeVisible({ timeout: 4000 });
      }).toPass({ timeout: 60_000 });
      await page.evaluate((n) => { Math.random = () => n; }, n);
      await card.getByRole("button", { name: "Play", exact: true }).click();
      await expect(page.locator(".boss-loading-icon")).toBeVisible({ timeout: 40_000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/botcard-${side}--${v.id}.png`, scale: "css" });
    });
