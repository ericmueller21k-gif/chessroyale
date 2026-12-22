import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, keepMazeRun, pickMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * The maze's fights with solo games paused, and the pair's fight left and picked up again: the line in the maze for a normal minion and for the pair, the boards after a reload, the options and "Resign?" there,
 * another game's "Forfeit your game in progress?", and its result after the reload, light or dark. Signed in, friends and chat showing. pairrest--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME; PR_PARTS=rest,leave,pair (leave: "Leave the match?" on two boards before the first move, and where it goes).
 */
const OUT = process.env.STILLS_OUT!, PARTS = (process.env.PR_PARTS ?? "rest,leave,pair").split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const waiting = (p: Page, i: number) => p.evaluate((i) => !!(window as any).twoBoards?.waiting(i), i).catch(() => false);
const both = (p: Page) => expect.poll(async () => (await waiting(p, 0)) && (await waiting(p, 1)), { timeout: 90_000 }).toBe(true);
const MAZE = "/dungeon-tokens?debug&brain=stockfish&nolanding";
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`solo paused, and the pair again, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(420_000);
    const page = await account(browser, v), out: Record<string, any> = {};
    const save = () => writeFileSync(`${OUT}/pairrest--${v.id}.json`, JSON.stringify(out, null, 1));
    const take = async (n: string, more: object = {}) => { const w = await watchMeasure(page); out[n] = { ...more, watch: "error" in w ? w : { small: w.small, covered: w.covered, spill: w.spill, clash: w.clash }, over: await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]) }; await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); save(); };
    await asAdmin(page);
    const at = async (minion: string) => { await page.goto("/?debug&nolanding"); const beaten = minion === "cocoa" ? ["jingle", "tinsel", "sprout"] : ["jingle", "sprout"]; await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion, from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false } as any); };
    const line = () => page.evaluate(() => { const e = document.querySelector<HTMLElement>("[data-testid=dt-line]"); if (!e) return null; const g = document.createRange(); g.selectNodeContents(e); const r = e.getBoundingClientRect(), q = g.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { says: e.innerText, box: [r.left, r.top, r.right, r.bottom].map(Math.round), words: [q.left, q.top, q.right, q.bottom].map(Math.round), lines: new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size, font: getComputedStyle(e).fontSize, cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, past: q.left < 0 || q.right > innerWidth || q.bottom > innerHeight, under: hit && !e.contains(hit) && !hit.contains(e) ? hit.className : null }; });
    if (PARTS.includes("rest")) {
      const off = async (r: import("@playwright/test").Route) => r.fulfill({ json: { paused: ["solo"], banner: null } });
      await page.route("**/api/status", off);
      for (const who of ["tinsel", "cocoa"]) {
        await at(who); await page.goto(MAZE); await expect(page.getByText("Solo and Boss alone are resting for a bit. Back soon.").first()).toBeVisible({ timeout: 60_000 }); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 20_000 }); await page.waitForTimeout(700);
        await take(`rest-${who}`, { line: await line(), says: await page.getByText("Solo and Boss alone are resting for a bit. Back soon.").count(), state: await page.evaluate(() => { const s = (window as any).__dungeonTokens?.(); return s && { fight: s.fight, lives: s.lives, you: s.you }; }) });
      }
      await page.unroute("**/api/status", off);
    }
    if (PARTS.includes("leave")) {
      await at("cocoa"); await page.goto(MAZE); await both(page);
      await page.getByRole("button", { name: "Match options" }).filter({ visible: true }).first().click(); const o = page.getByRole("dialog", { name: "Match options" }); await o.waitFor(); await page.waitForTimeout(400);
      out.leaveOptions = await o.innerText(); await o.getByRole("button", { name: /^(Resign|Leave the match)$/ }).click(); await page.getByRole("alertdialog").waitFor(); await page.waitForTimeout(400);
      await take("pair-leave", { facts: await windowFacts(page), says: await page.getByRole("alertdialog").innerText() });
      await page.getByRole("alertdialog").getByRole("button", { name: /^(Leave|Resign)$/ }).click(); await page.waitForTimeout(3500); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 30_000 });
      await take("pair-left", { at: new URL(page.url()).pathname, line: await line(), state: await page.evaluate(() => { const s = (window as any).__dungeonTokens?.(); return s && { fight: s.fight, lives: s.lives, you: s.you }; }) });
    }
    if (PARTS.includes("pair")) {
      await at("cocoa"); await page.goto(MAZE); await both(page);
      const turn = await page.evaluate(() => { const g = (window as any).twoBoards.boards[0].view; return { fen: g.phase.board.fen as string, allowed: (g.runner.crowdAllowed() ?? null) as string[] | null }; });
      await page.evaluate((m) => (window as any).twoBoards.boards[0].view.submit(m), pickMove(turn.fen, { allowed: turn.allowed })); await both(page); await page.waitForTimeout(500);
      const boxes = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".tb-top, .tb-clock, .tb-pane, .tb-pane .board-wrap, .tb-pane .boss-bar, .boss-dock, .you-pawn")].map((e) => { const r = e.getBoundingClientRect(); return [String(e.className).split(" ").slice(0, 2).join("."), r.left, r.top, r.width, r.height].map((x) => (typeof x === "number" ? Math.round(x) : x)); }));
      const before = await boxes(); await take("pair-before");
      await page.goto(MAZE); await both(page); await page.waitForTimeout(800); const after = await boxes();
      await take("pair-again", { moved: before.filter((b, i) => JSON.stringify(b) !== JSON.stringify(after[i])).map((b) => [b, after[before.indexOf(b)]]) });
      // (Left for home: its card or question there, then back.)
      await page.goto("/?debug&nolanding"); await page.waitForTimeout(2500); await take("home-with-pair", { card: await page.getByTestId("game-in-progress").count() });
      await page.goto("/?debug&nolanding&twoboards=1&brain=stockfish"); const ask = page.getByRole("alertdialog", { name: "Forfeit your game in progress?" }); await ask.waitFor({ timeout: 25_000 }).catch(() => null); await page.waitForTimeout(500);
      if (await ask.isVisible().catch(() => false)) { await take("pair-forfeit", { facts: await windowFacts(page) }); await ask.getByRole("button", { name: "Cancel" }).click(); await page.waitForTimeout(500); } else out.forfeit = "not asked";
      await page.goto(MAZE); await both(page);
      await page.getByRole("button", { name: "Match options" }).filter({ visible: true }).first().click(); const o = page.getByRole("dialog", { name: "Match options" }); await o.waitFor(); await page.waitForTimeout(400); await take("pair-options", { facts: await windowFacts(page) });
      await o.getByRole("button", { name: /^(Resign|Leave the match)$/ }).click(); await page.getByRole("alertdialog").waitFor(); await page.waitForTimeout(400); await take("pair-question", { facts: await windowFacts(page), says: await page.getByRole("alertdialog").innerText() });
      await page.getByRole("alertdialog").getByRole("button", { name: /Cancel|Stay|Keep/ }).first().click(); await page.keyboard.press("Escape"); await page.waitForTimeout(400);
      if (await o.isVisible().catch(() => false)) await o.getByRole("button", { name: /Close/ }).first().click().catch(() => null);
      await page.evaluate(() => (window as any).twoBoards.winAll()); await page.waitForTimeout(400);
      await expect.poll(() => waiting(page, 1), { timeout: 60_000 }).toBe(true);
      const t2 = await page.evaluate(() => { const g = (window as any).twoBoards.boards[1].view; return { fen: g.phase.board.fen as string, allowed: (g.runner.crowdAllowed() ?? null) as string[] | null }; });
      await page.evaluate((m) => (window as any).twoBoards.boards[1].view.submit(m), pickMove(t2.fen, { allowed: t2.allowed }));
      await expect(page.locator(".es-screen")).toContainText("Victory!", { timeout: 60_000 }); await page.waitForTimeout(6000);
      await take("pair-result", { says: (await page.locator(".es-screen").innerText()).replace(/\s+/g, " ") });
      await page.getByRole("button", { name: "Back to the dungeon" }).click(); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 30_000 }); await page.waitForTimeout(1200); await take("maze-after", { line: await line() });
    }
    save(); await page.context().close();
  });
