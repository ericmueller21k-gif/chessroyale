import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { localSql, pageAccountId, tapInTown, test } from "../../e2e/helpers.ts";
import { KEY_SIZES } from "../key-sizes.mjs";

/**
 * PR #1318's fix round (Dec 7): at every key size, the clerk's "Start over" confirm on a climb with an Extra Life (it says the life ends
 * with the climb), and a floor of a climb that has had a Queen's Return, carrying another one and a Freeze: the God King's menu with the
 * queen greyed "One a climb." and the top line's chip. Through the real town and server (the climb made by its route, its count and life
 * set in D1). `STILLS_OUT` (default stills-out/tower-items-fixes); `npx playwright test -c scripts/screen-stills tower-items-fixes`.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/tower-items-fixes");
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
  test(`the start-over confirm and the queen off at ${s.name} ${s.width}x${s.height}`, async ({ browser }) => {
    const c = await ctx(browser, s);
    const page = await c.newPage();
    // (At 900 x 700 the town chat's log covers the tower's door: walked in at 1366 x 768, then the window made 900 x 700.)
    const small = s.width === 900;
    if (small) await page.setViewportSize({ width: 1366, height: 768 });
    await intoTower(page);
    const uid = await pageAccountId(page);
    for (const item of ["queens-return", "freeze"]) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid, item);
    expect((await page.request.post("/api/tower/run", { data: { confirm: true } })).ok()).toBe(true);
    await localSql(page, "UPDATE tower_runs SET met = json_set(met, '$.queens', 1, '$.extra', 1) WHERE user_id = ? AND kind = 'solo' AND status = 'open'", uid);
    if (small) await page.setViewportSize({ width: s.width, height: s.height });
    let card = await clerk(page);
    await card.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByText("The Extra Life you bought for it ends with it.")).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/over--${s.name}.png` });
    await page.getByRole("button", { name: "Cancel" }).click();
    if (small) await page.setViewportSize({ width: 1366, height: 768 });
    card = await clerk(page);
    await card.getByRole("button", { name: /^(Start|Continue: floor 1)$/ }).click();
    await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 30_000 }).toBe(1);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 90_000 }).toBe("play");
    if (small) await page.setViewportSize({ width: s.width, height: s.height });
    const menu = page.getByRole("menu", { name: "God King commands" });
    await page.locator(".gk-unit .gk-unit-btn").click();
    await expect(menu.locator('[data-item="queens-return"]')).toContainText("One a climb.");
    await expect(menu.locator('[data-item="queens-return"]')).toBeDisabled();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/menu--${s.name}.png` });
    await c.close();
  });
}
