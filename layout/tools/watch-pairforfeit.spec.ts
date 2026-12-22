import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, keepMazeRun, pickMove, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
/**
 * The pair's fight, one move in and left, and then another solo game started: does "Forfeit your game in progress?" come? By a player's way (the tower's clerk, Start: `PF_WAY=tower`),
 * or by the test address with the account's answer held back `PF_HOLD` ms (`PF_WAY=address`). pairforfeit--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!, WAY = process.env.PF_WAY ?? "tower", HOLD = Number(process.env.PF_HOLD ?? 0);
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const waiting = (p: Page, i: number) => p.evaluate((i) => !!(window as any).twoBoards?.waiting(i), i).catch(() => false);
const both = (p: Page) => expect.poll(async () => (await waiting(p, 0)) && (await waiting(p, 1)), { timeout: 90_000 }).toBe(true);
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`another game with the pair kept, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(300_000);
    const page = await account(browser, v), out: Record<string, any> = { way: WAY, hold: HOLD };
    await asAdmin(page); await page.goto("/?debug&nolanding");
    await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten: ["jingle", "tinsel", "sprout"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion: "cocoa", from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false } as any);
    await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding"); await both(page);
    const turn = await page.evaluate(() => { const g = (window as any).twoBoards.boards[0].view; return { fen: g.phase.board.fen as string, allowed: (g.runner.crowdAllowed() ?? null) as string[] | null }; });
    await page.evaluate((m) => (window as any).twoBoards.boards[0].view.submit(m), pickMove(turn.fen, { allowed: turn.allowed })); await both(page); await page.waitForTimeout(500);
    const kept = () => page.evaluate(() => Object.keys(localStorage).filter((k) => /kept/i.test(k)));
    out.keptBefore = await kept();
    const ask = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" });
    if (WAY === "address") {
      if (HOLD) await page.route((u) => u.pathname === "/api/me", async (r) => { await new Promise((d) => setTimeout(d, HOLD)); await r.continue(); });
      await page.goto("/?debug&nolanding&twoboards=1&brain=stockfish");
    } else {
      await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click(); await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
      const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
      await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), cv = await room(page).boundingBox(); expect(xy && cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 8000 }); }).toPass({ timeout: 40_000 });
      const start = clerk.getByRole("button", { name: "Start", exact: true }); await expect(start).toBeEnabled({ timeout: 20_000 }); await start.click();
    }
    await ask.waitFor({ timeout: 25_000 }).catch(() => null); await page.waitForTimeout(500);
    out.asked = await ask.isVisible().catch(() => false); if (out.asked) out.facts = await windowFacts(page); out.keptAfter = await kept();
    await page.screenshot({ path: `${OUT}/pairforfeit--${v.id}.png`, scale: "css" });
    writeFileSync(`${OUT}/pairforfeit--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
