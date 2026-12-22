import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, pageAccountId, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
/**
 * The Battle Tower's lobby with a game kept: "Forfeit your game in progress?" after the clerk's Start, whole and tappable; then back, twice: the first closes only it, the second asks "Leave Chess Town?".
 * Every frame, how many questions are up. Signed in, friends and chat showing. towerback--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`back in the tower on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await account(browser, v), out: Record<string, any> = {};
    const save = () => writeFileSync(`${OUT}/towerback--${v.id}.json`, JSON.stringify(out, null, 1));
    await asAdmin(page);
    await page.goto("/town?debug&pace=quick&sky=day");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
    await expect(async () => {
      if (await clerk.isVisible()) return;
      const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), cv = await room(page).boundingBox();
      expect(xy && cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 40_000 });
    const start = clerk.getByRole("button", { name: "Start", exact: true }); await expect(start).toBeEnabled({ timeout: 20_000 });
    const user = await pageAccountId(page);
    await page.evaluate((user) => localStorage.setItem("brc.soloKept", JSON.stringify({ v: 1, user, game: "g1", battle: null, at: Date.now(), settings: {}, bots: false, boss: "wrangler", facts: {}, kept: { snapshot: { state: {}, boards: [] }, moves: [], intro: true } })), user);
    await page.evaluate(() => { const w = window as any; w.__ups = []; const f = () => { const n = [...document.querySelectorAll<HTMLElement>("[role=alertdialog]")].filter((e) => e.getClientRects().length).map((e) => e.getAttribute("aria-label") ?? e.innerText.slice(0, 26)).join(" + "); if (w.__ups.at(-1) !== n) w.__ups.push(n); requestAnimationFrame(f); }; f(); });
    const forfeit = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" }), leave = page.getByRole("alertdialog", { name: "Leave Chess Town?" });
    await start.click(); await forfeit.waitFor(); await page.waitForTimeout(500);
    out.forfeit = await windowFacts(page); await page.screenshot({ path: `${OUT}/forfeit--${v.id}.png`, scale: "css" }); save();
    await page.goBack(); await page.waitForTimeout(900);
    out.back1 = { forfeit: await forfeit.count(), leave: await leave.count(), at: new URL(page.url()).pathname, room: await room(page).getAttribute("data-room"), clerk: await clerk.isVisible() }; await page.screenshot({ path: `${OUT}/back1--${v.id}.png`, scale: "css" });
    await page.goBack(); await page.waitForTimeout(900);
    out.back2 = { forfeit: await forfeit.count(), leave: await leave.count(), facts: await windowFacts(page) }; await page.screenshot({ path: `${OUT}/back2--${v.id}.png`, scale: "css" });
    out.ups = await page.evaluate(() => (window as any).__ups); save(); await page.context().close();
  });
