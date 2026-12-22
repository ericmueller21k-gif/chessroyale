import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";

/** The Battle Tower's clerk in his lobby (PR #1618): his word on your first visit, then as he sends you up, at every size. STILLS_OUT, STILLS_SIZES, STILLS_THEME. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
const say = (p: Page) => p.evaluate(() => ((window as any).__towerClerkSay?.() ?? null) as string | null);
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`clerk on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await viewportContext(browser, v)).newPage();
    const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
    await page.goto("/town?debug&pace=quick&sky=day");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    const room = page.locator("canvas.town-shop-canvas");
    await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
    await expect.poll(() => say(page), { timeout: 20_000, intervals: [60] }).not.toBeNull();
    await page.waitForTimeout(350);
    const first = await say(page);
    await shot("clerk-first");
    const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
    let taps = 0;
    // (Null: nowhere on him takes a tap, something of the page's covers all of him.)
    if (!(await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null))) {
      await page.waitForTimeout(6000);
      const free = await page.evaluate(() => !!(window as any).__shopAt?.("keeper"));
      console.log(v.id, "| the clerk can't be tapped as you come in; after 6 s he", free ? "can" : "still can't");
      await shot("clerk-covered");
      if (!free) return;
    }
    await expect(async () => {
      if (await clerk.isVisible()) return;
      const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
      const cv = xy && (await room.boundingBox());
      expect(cv).toBeTruthy();
      const [x, y] = [cv!.x + xy.x, cv!.y + xy.y];
      const over = await page.evaluate(([a, b]) => { const e = document.elementFromPoint(a!, b!) as HTMLElement | null; return e ? `${e.tagName}.${e.className}` : null; }, [x, y]);
      if (!taps++) console.log(v.id, "clerk at", Math.round(x), Math.round(y), "under the tap:", over);
      await page.mouse.click(x, y);
      await expect(clerk).toBeVisible({ timeout: 4000 });
    }).toPass({ timeout: 20_000 });
    await shot("clerk-card");
    await clerk.getByRole("button", { name: "Start", exact: true }).click();
    await expect.poll(() => say(page), { timeout: 15_000, intervals: [30] }).not.toBe(null);
    await expect.poll(() => say(page), { timeout: 15_000, intervals: [30] }).not.toBe(first);
    await page.waitForTimeout(150);
    console.log(v.id, "|", first, "|", await say(page));
    await shot("clerk-up");
    await page.context().close();
  });
