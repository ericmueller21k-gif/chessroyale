import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { asAdmin, asSignedIn, localSql, pageAccountId, tapInTown, test } from "../../e2e/helpers.ts";
import { playQuiet } from "../../e2e/boss-battle.ts";
import { KEY_SIZES } from "../key-sizes.mjs";

/**
 * Tower shop v2, phase C (Dec 7): at every key size, through the real town and server, a floor carrying a Crystal Ball and an Extra Pawn:
 * the God King's menu (the ball live, "Shows the 3 best moves."), the ball used (its three arrows and numbers on the board, "⚡ Top 3",
 * the chip "Used"), then the floor won by the admins' Win this match with 2 best moves counted: the result's stack and its line
 * ("2 of them came from best moves."). `STILLS_OUT`; `npx playwright test -c scripts/screen-stills tower-crystal`.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/tower-crystal");
mkdirSync(OUT, { recursive: true });
type Size = (typeof KEY_SIZES)[number];
const ctx = (browser: Browser, s: Size) => browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
const room = (page: Page) => page.locator("canvas.town-shop-canvas");
const floorNow = (page: Page) => page.evaluate(() => (window as any).__towerFloor?.() ?? null);

async function intoTower(page: Page) {
  await page.goto("/town?debug&pace=quick&sky=day");
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
}

async function clerk(page: Page) {
  const card = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv).toBeTruthy();
    await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

for (const s of KEY_SIZES) {
  test(`the Crystal Ball and best moves at ${s.name} ${s.width}x${s.height}`, async ({ browser }) => {
    const c = await ctx(browser, s);
    const page = await c.newPage();
    await asAdmin(page);
    await asSignedIn(page, "crystal");
    // (At 900 x 700 the town chat's log covers the tower's door: walked in at 1366 x 768, then the window made 900 x 700.)
    const small = s.width === 900;
    if (small) await page.setViewportSize({ width: 1366, height: 768 });
    await intoTower(page);
    const uid = await pageAccountId(page);
    for (const item of ["crystal-ball", "extra-pawn"]) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid, item);
    const card = await clerk(page);
    await card.getByRole("button", { name: /^(Start|Continue)/ }).first().click();
    await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 30_000 }).toBe(1);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 90_000 }).toBe("play");
    if (small) await page.setViewportSize({ width: s.width, height: s.height });
    await expect(page.locator(".gk-bubble:visible")).toHaveCount(0, { timeout: 30_000 });
    const menu = page.getByRole("menu", { name: "God King commands" });
    await page.locator(".gk-unit .gk-unit-btn").click();
    await expect(menu.locator('[data-item="crystal-ball"]')).toContainText("Shows the 3 best moves.");
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/menu--${s.name}.png` });
    await menu.locator('[data-item="crystal-ball"]').click();
    await expect.poll(() => page.evaluate(() => (window as any).match?.hint?.length ?? 0), { timeout: 30_000 }).toBe(3);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/lines--${s.name}.png` });
    // (Won by the admins' Win this match, with 2 best moves as the runner counted them: the result's line.)
    await page.evaluate(() => {
      const m = (window as any).match;
      m.runner.state = { ...m.runner.state, bestMoves: { you: 2 } };
    });
    await page.getByRole("button", { name: "Win this match (testing)" }).click();
    await playQuiet(page, { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3", "b1c3", "e2e3", "d2d3", "c2c3", "h2h3", "a2a3"], timeout: false });
    const won = page.locator('[data-tower-result="won"]');
    await expect(won.getByTestId("ticket-best")).toHaveText("2 of them came from best moves.", { timeout: 120_000 });
    // (The tickets' flight and the count's landing over: the words show then.)
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${OUT}/result--${s.name}.png` });
    // (The button is on the screen whole.)
    const box = await won.getByRole("button", { name: "Back to the Battle Tower" }).boundingBox();
    console.log(`${s.name}: the button ends at ${box ? Math.round(box.y + box.height) : "?"} of ${s.height}`);
    await c.close();
  });
}
