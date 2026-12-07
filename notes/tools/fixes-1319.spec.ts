import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { asAdmin, asSignedIn, localSql, pageAccountId, tapInTown, test } from "../../e2e/helpers.ts";
import { playQuiet } from "../../e2e/boss-battle.ts";
import { KEY_SIZES } from "../key-sizes.mjs";

/**
 * The review of #1319's fixes (Dec 7), through the real town and server, a floor carrying a Crystal Ball and an Extra Pawn, at one phone
 * and one computer size: the God King's menu with your pick in (m3: staged on the solo floor by setting the match's `myPick`, as a party's
 * is once your pick goes in; the row reads "Your move is in."), then the floor won with 2 best moves counted: the result's line (m4,
 * "2 of the 7 you won came from best moves."), its height and the button's bottom logged. `npx playwright test -c scripts/screen-stills fixes-1319`.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/fixes-1319");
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

for (const s of KEY_SIZES.filter((k) => k.name === "small phone" || k.name === "laptop")) {
  test(`the review of #1319's fixes at ${s.name} ${s.width}x${s.height}`, async ({ browser }) => {
    const c = await ctx(browser, s);
    const page = await c.newPage();
    await asAdmin(page);
    await asSignedIn(page, "crystal");
    await intoTower(page);
    const uid = await pageAccountId(page);
    for (const item of ["crystal-ball", "extra-pawn"]) await localSql(page, "INSERT INTO tower_items (user_id, item, n) VALUES (?, ?, 1) ON CONFLICT (user_id, item) DO UPDATE SET n = 1", uid, item);
    const card = await clerk(page);
    await card.getByRole("button", { name: /^(Start|Continue)/ }).first().click();
    await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 30_000 }).toBe(1);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 90_000 }).toBe("play");
    await expect(page.locator(".gk-bubble:visible")).toHaveCount(0, { timeout: 30_000 });
    // (m3: your pick in, as a party's match has it.)
    await page.evaluate(() => {
      const m = (window as any).match;
      m.myPick = "e2e4";
      m.emit();
    });
    const menu = page.getByRole("menu", { name: "God King commands" });
    await page.locator(".gk-unit .gk-unit-btn").click();
    await expect(menu.locator('[data-item="crystal-ball"]')).toContainText("Your move is in.");
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/menu-picked--${s.name}.png` });
    await page.locator(".gk-unit .gk-unit-btn").click();
    await page.evaluate(() => {
      const m = (window as any).match;
      m.myPick = undefined;
      m.runner.state = { ...m.runner.state, bestMoves: { you: 2 } };
      m.emit();
    });
    await page.getByRole("button", { name: "Win this match (testing)" }).click();
    await playQuiet(page, { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3", "b1c3", "e2e3", "d2d3", "c2c3", "h2h3", "a2a3"], timeout: false });
    const won = page.locator('[data-tower-result="won"]');
    await expect(won.getByTestId("ticket-best")).toHaveText("2 of the 7 you won came from best moves.", { timeout: 120_000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${OUT}/result--${s.name}.png` });
    const line = await won.getByTestId("ticket-best").evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) || 0 }));
    const box = await won.getByRole("button", { name: "Back to the Battle Tower" }).boundingBox();
    console.log(`${s.name}: the line is ${Math.round(line.h)} px tall (line height ${Math.round(line.lh)}); the button ends at ${box ? Math.round(box.y + box.height) : "?"} of ${s.height}`);
    await c.close();
  });
}
