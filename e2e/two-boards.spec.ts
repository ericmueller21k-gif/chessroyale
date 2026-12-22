// The two-board match (Dec 17; docs/areas/two-boards.md): its test address, /?twoboards=1, plays two roster bosses at once, one board
// each, under one clock. A match played to a win (a real move by taps on the top board, the God King's board pick, each board won through
// the admins' end hook), one lost (Try again restarting both boards), its match challenges (`&challenges=`), the clock running out, and
// nothing scrolling.
import { expect, type Page } from "@playwright/test";
import { asAdmin, pickMove, test } from "./helpers.ts";
import { TWO_BOARD_LINES as L } from "../packages/app/src/two-boards-lines.ts";

const TB = "/?nolanding&debug&twoboards=1&brain=stockfish";

/** Each board's phase ("play", "boss", "results", …), top to bottom. */
const phases = (p: Page): Promise<string[]> => p.evaluate(() => (window as any).twoBoards?.boards.map((b: any) => b.phase.kind) ?? []).catch(() => []);
/** Board `i` waits for your move (the match's own word: TwoBoardMatch.waiting). */
const waiting = (p: Page, i: number): Promise<boolean> => p.evaluate((i) => !!(window as any).twoBoards?.waiting(i), i).catch(() => false);

/** Both boards waiting for your move. */
async function bothYourMove(page: Page) {
  await expect.poll(async () => (await waiting(page, 0)) && (await waiting(page, 1)), { timeout: 90_000 }).toBe(true);
}

/** Board `i`'s position on your move there, and the moves it takes. */
const turnOn = (page: Page, i: number) =>
  page.evaluate((i) => {
    const g = (window as any).twoBoards.boards[i].view;
    return { fen: g.phase.board.fen as string, allowed: (g.runner.crowdAllowed() ?? null) as string[] | null, side: g.boss.crowdSide as "w" | "b" };
  }, i);

/** A square's middle on board `i` (the board turned for your side). */
async function squareOn(page: Page, i: number, square: string, side: "w" | "b") {
  const b = (await page.locator(".tb-board").nth(i).boundingBox())!;
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  const flip = side === "b";
  return { x: b.x + ((flip ? 7 - f : f) + 0.5) * (b.width / 8), y: b.y + ((flip ? r : 7 - r) + 0.5) * (b.height / 8) };
}

/** Board `i` ends with `result` on your next move there (the admins' end hook, SoloMatch.forceEnd: the end a mate takes), played now. */
async function endBoard(page: Page, i: number, result: "crowd" | "boss" | "draw") {
  await expect.poll(() => waiting(page, i), { timeout: 90_000 }).toBe(true);
  const t = await turnOn(page, i);
  await page.evaluate(([i, r]) => (window as any).twoBoards.boards[i].view.forceEnd(r), [i, result] as const);
  const move = pickMove(t.fen, { allowed: t.allowed });
  await page.evaluate(([i, m]) => (window as any).twoBoards.boards[i].view.submit(m), [i, move] as const);
}

/** Nothing scrolls, and both boards are whole in the window. */
async function nothingScrolls(page: Page) {
  const s = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, ih: innerHeight, w: document.documentElement.scrollWidth, iw: innerWidth }));
  expect(s.h, "the page's height").toBeLessThanOrEqual(s.ih);
  expect(s.w, "the page's width").toBeLessThanOrEqual(s.iw);
  const vp = page.viewportSize()!;
  for (let i = 0; i < 2; i++) {
    const b = (await page.locator(".tb-board").nth(i).boundingBox())!;
    expect(b.y, `board ${i + 1}'s top`).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, `board ${i + 1}'s foot`).toBeLessThanOrEqual(vp.height);
    expect(b.x + b.width, `board ${i + 1}'s right`).toBeLessThanOrEqual(vp.width);
  }
}

test.describe("the two-board match", () => {
  test("played to a win: a move by taps, the God King's board pick, a won board waiting for the other, nothing scrolling", async ({ page }) => {
    test.setTimeout(4 * 60_000);
    await asAdmin(page);
    await page.goto(TB);
    await bothYourMove(page);
    await nothingScrolls(page);
    await expect(page.locator(".tb-name")).toHaveText(["Ginger", "Grex"]);
    await expect(page.locator(".tb-dock .dock-line")).toHaveText(L.bothBoards);

    // A real move on the top board, by taps on its squares: only that board moves on.
    const t = await turnOn(page, 0);
    const move = pickMove(t.fen, { allowed: t.allowed });
    for (const sq of [move.slice(0, 2), move.slice(2, 4)]) {
      const q = await squareOn(page, 0, sq, t.side);
      await page.mouse.click(q.x, q.y);
    }
    await expect.poll(() => waiting(page, 0), { timeout: 10_000 }).toBe(false);
    expect(await waiting(page, 1), "the bottom board still waits").toBe(true);
    const bank = () => page.evaluate(() => (window as any).twoBoards.bankLeft() as number);
    const a = await bank();
    await page.waitForTimeout(1000);
    expect(a - (await bank()), "the clock runs while one board waits").toBeGreaterThan(500);

    // The God King: his menu, then "Play move", then the boards he can act on glow; a tap elsewhere keeps the charge.
    await bothYourMove(page);
    const charges = () => page.evaluate(() => (window as any).twoBoards.kingCharges as number);
    expect(await charges()).toBe(3);
    const king = page.locator(".tb-dock .gk-unit-btn");
    await king.click();
    await page.getByRole("menu", { name: "God King commands" }).getByText("Play move", { exact: true }).click();
    await expect(page.locator(".tb-row.tb-glow")).toHaveCount(2);
    await expect(page.locator(".tb-dock .dock-line")).toHaveText(L.pickMove);
    await page.locator(".tb-top .tb-title").click();
    await expect(page.locator(".tb-row.tb-glow")).toHaveCount(0);
    expect(await charges(), "a cancel keeps the charge").toBe(3);
    // Again, and the bottom board picked: he plays there, a charge gone from the match's one pool.
    await king.click();
    await page.getByRole("menu", { name: "God King commands" }).getByText("Play move", { exact: true }).click();
    await expect(page.locator(".tb-row.tb-glow")).toHaveCount(2);
    await page.locator(".tb-row").nth(1).locator(".tb-pick").click();
    await expect.poll(charges).toBe(2);
    expect(await waiting(page, 0), "the top board still waits").toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).twoBoards.boards.map((b: any) => b.kingCharges())), { timeout: 10_000 }).toEqual([2, 2]);

    // The top board won: it stays, marked, while the bottom one goes on; then the bottom one won wins the match.
    await endBoard(page, 0, "crowd");
    await expect(page.locator(".tb-row").nth(0)).toHaveClass(/tb-won/, { timeout: 60_000 });
    await expect(page.locator(".tb-mark")).toHaveText(L.wonMark);
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toBeNull();
    await endBoard(page, 1, "crowd");
    await expect(page.locator(".tb-result-line")).toHaveText(L.resultWon, { timeout: 60_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toEqual({ won: true, end: "won", board: null, boards: ["won", "won"] });
    await nothingScrolls(page);
  });

  test("a lost board ends the match at once; Try again restarts both boards", async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await asAdmin(page);
    await page.goto(TB);
    await bothYourMove(page);
    await endBoard(page, 1, "boss");
    await expect(page.locator(".tb-result-line")).toHaveText(L.resultLost("Grex"), { timeout: 60_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "lost", board: 1 });
    await page.getByRole("button", { name: L.again }).click();
    await expect(page.locator(".tb-result")).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).twoBoards.round)).toBe(2);
    await bothYourMove(page);
    expect(await phases(page)).toEqual(["play", "play"]);
  });

  test("stacked on a phone (390 x 844), side by side on a computer (1440 x 900): both boards whole, nothing scrolling", async ({ browser }) => {
    test.skip(test.info().project.name !== "phone", "its own two windows: once is enough");
    test.setTimeout(3 * 60_000);
    for (const [w, h, phone] of [[390, 844, true], [1440, 900, false]] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
      const page = await ctx.newPage();
      await page.goto(TB);
      await bothYourMove(page);
      await nothingScrolls(page);
      const [a, b] = await page.locator(".tb-board").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width })));
      if (phone) {
        await expect(page.locator(".tb-side")).toHaveCount(0);
        expect(b!.x, "stacked: one column").toBe(a!.x);
        expect(b!.y, "stacked: the second under the first").toBeGreaterThanOrEqual(a!.y + a!.w);
      } else {
        await expect(page.locator(".tb-side")).toHaveCount(1);
        expect(b!.y, "side by side: one row").toBe(a!.y);
        expect(b!.x, "side by side: the second right of the first").toBeGreaterThanOrEqual(a!.x + a!.w);
      }
      // One board left to move on: the dock names it as the screen shows it, also as the window changes (Dec 22).
      await endBoard(page, 0, "crowd");
      const line = page.locator(".tb-dock .dock-line");
      await expect(line).toHaveText(phone ? "Your move on the bottom board." : "Your move on the right board.", { timeout: 60_000 });
      if (!phone) {
        await page.setViewportSize({ width: 600, height: 1000 });
        await expect(line).toHaveText("Your move on the bottom board.");
        await page.setViewportSize({ width: w, height: h });
        await expect(line).toHaveText("Your move on the right board.");
      }
      await ctx.close();
    }
  });

  test("a computer's side menu leaves the match after its confirm: a loss, then the page asked for", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "a computer's side menu: the desktop project");
    test.setTimeout(2 * 60_000);
    await page.goto(TB);
    await bothYourMove(page);
    const menu = page.getByRole("navigation", { name: "Menu" });
    await menu.getByRole("button", { name: "Settings" }).click();
    await expect(page.locator(".mm-confirm-note")).toHaveText(L.leaveNote);
    await page.locator(".mm-confirm .mm-go").click();
    await expect(menu.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page", { timeout: 10_000 });
    await expect(page.locator(".tb-screen")).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "left" });
  });

  test("match challenges: the intro, the tab in the top line left of Leave, both boards' moves counted, the verdict at the end", async ({ page }) => {
    test.setTimeout(4 * 60_000);
    const challenges = () => page.evaluate(() => (window as any).twoBoards.challenges);
    await asAdmin(page);
    await page.goto(`${TB}&challenges=castle,quick-win,promote`);
    // The intro: the three over the screen once a board takes your move.
    await expect(page.locator(".mc-intro .mc-card")).toHaveCount(3, { timeout: 90_000 });
    await bothYourMove(page);
    // The tab: in the top line, left of Leave, above the boards.
    const tab = page.locator(".tb-top .mc-tab");
    await expect(tab).toHaveText("0/3");
    const [t, leave, board] = await Promise.all([tab, page.locator(".tb-leave"), page.locator(".tb-board").first()].map(async (l) => (await l.boundingBox())!));
    expect(t!.x + t!.width, "the tab left of Leave").toBeLessThanOrEqual(leave!.x);
    expect(t!.y + t!.height, "the tab above the boards").toBeLessThanOrEqual(board!.y);
    // A tap opens the list, another closes it.
    await expect(page.locator(".mc-intro")).toHaveCount(0, { timeout: 10_000 });
    await tab.click();
    await expect(page.locator(".tb-top .mc-list .mc-row")).toHaveCount(3);
    await tab.click();
    await expect(page.locator(".tb-top .mc-list")).toHaveCount(0);
    // A move on each board: the match's one tracker reads both (your moves together: the quick win's count).
    for (const i of [0, 1]) {
      const turn = await turnOn(page, i);
      const move = pickMove(turn.fen, { allowed: turn.allowed });
      await page.evaluate(([i, m]) => (window as any).twoBoards.boards[i].view.submit(m), [i, move] as const);
    }
    await expect.poll(async () => (await challenges()).progress.find((p: { id: string }) => p.id === "quick-win").count, { timeout: 10_000 }).toBe(2);
    // Both boards won: the verdict, the required castle missed, so nothing is paid.
    await endBoard(page, 0, "crowd");
    await endBoard(page, 1, "crowd");
    await expect(page.locator(".tb-result-line")).toHaveText(L.resultWon, { timeout: 60_000 });
    expect((await challenges()).result).toEqual({
      challenges: [
        { id: "castle", done: false },
        { id: "quick-win", done: true },
        { id: "promote", done: false },
      ],
      rewards: [],
      cleared: false,
    });
  });

  test("the clock running out loses the match", async ({ page }) => {
    test.setTimeout(2 * 60_000);
    await page.goto(`${TB}&tbclock=3&tbinc=0`);
    await expect(page.locator(".tb-result-line")).toHaveText(L.resultTime, { timeout: 90_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "time" });
  });
});
