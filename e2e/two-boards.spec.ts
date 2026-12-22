// The two-board match (Dec 17; docs/areas/two-boards.md): its test address, /?twoboards=1, plays two roster bosses at once, one board
// each, under one clock. A match played to a win (a real move by taps on the top board, the God King's board pick, each board won through
// the admins' end hook), one lost (Play again restarting both boards), its match challenges (`&challenges=`), the clock running out, and
// nothing scrolling. And in the token maze (Dec 22): the pair's match beside a normal minion's fight, and kept through a reload and a hidden tab.
import { expect, type Page } from "@playwright/test";
import { asAdmin, keepMazeRun, pickMove, test } from "./helpers.ts";
import sizes from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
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
  const b = (await page.locator(".tb-pane .board-wrap").nth(i).boundingBox())!;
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
  for (let i = 0; i < 2; i++) {
    const b = (await page.locator(".tb-pane .board-wrap").nth(i).boundingBox())!;
    expect(b.y, `board ${i + 1}'s top`).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, `board ${i + 1}'s foot`).toBeLessThanOrEqual(s.ih);
    expect(b.x + b.width, `board ${i + 1}'s right`).toBeLessThanOrEqual(s.iw);
  }
}

test.describe("the two-board match", () => {
  test("played to a win: a move by taps, the God King's board pick, a won board waiting for the other, nothing scrolling", async ({ page }) => {
    test.setTimeout(4 * 60_000);
    await asAdmin(page);
    await page.goto(TB);
    await bothYourMove(page);
    await nothingScrolls(page);
    await expect(page.locator(".tb-pane .boss-bar .boss-name strong")).toHaveText(["Ginger", "Grex"]);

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
    const king = page.locator(".tb-screen > .boss-dock .gk-unit-btn");
    await king.click();
    await page.getByRole("menu", { name: "God King commands" }).getByText("Play move", { exact: true }).click();
    await expect(page.locator(".tb-pane.tb-glow")).toHaveCount(2);
    await expect(page.locator(".tb-pane .boss-dock-status")).toHaveText([L.pickMove, L.pickMove]);
    await page.locator(".tb-top .tb-clock").click({ force: true });
    await expect(page.locator(".tb-pane.tb-glow")).toHaveCount(0);
    expect(await charges(), "a cancel keeps the charge").toBe(3);
    // Again, and the bottom board picked: he plays there, a charge gone from the match's one pool.
    await king.click();
    await page.getByRole("menu", { name: "God King commands" }).getByText("Play move", { exact: true }).click();
    await expect(page.locator(".tb-pane.tb-glow")).toHaveCount(2);
    await page.locator(".tb-pane").nth(1).locator(".tb-pick").click();
    await expect.poll(charges).toBe(2);
    expect(await waiting(page, 0), "the top board still waits").toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).twoBoards.boards.map((b: any) => b.kingCharges())), { timeout: 10_000 }).toEqual([2, 2]);

    // The top board won: it stays, marked, while the bottom one goes on; then the bottom one won wins the match.
    await endBoard(page, 0, "crowd");
    await expect(page.locator(".tb-pane").nth(0)).toHaveClass(/tb-won/, { timeout: 60_000 });
    await expect(page.locator(".tb-pane").nth(0).locator(".boss-dock-status")).toHaveText(L.wonMark);
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toBeNull();
    await endBoard(page, 1, "crowd");
    await expect(page.locator(".es-screen")).toContainText(L.resultWon, { timeout: 60_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toEqual({ won: true, end: "won", board: null, boards: ["won", "won"] });
  });

  test("a lost board ends the match at once; Try again restarts both boards", async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await asAdmin(page);
    await page.goto(TB);
    await bothYourMove(page);
    await endBoard(page, 1, "boss");
    await expect(page.locator(".es-screen")).toContainText(L.resultLost("Grex"), { timeout: 60_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "lost", board: 1 });
    await page.getByRole("button", { name: "Play again" }).click();
    await expect(page.locator(".es-screen")).toHaveCount(0);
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
      const [a, b] = await page.locator(".tb-pane .board-wrap").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width })));
      if (phone) {
        await expect(page.locator(".tb-side")).toHaveCount(0);
        expect(b!.x, "stacked: one column").toBe(a!.x);
        expect(b!.y, "stacked: the second under the first").toBeGreaterThanOrEqual(a!.y + a!.w);
      } else {
        await expect(page.locator(".tb-side")).toHaveCount(1);
        expect(b!.y, "side by side: one row").toBe(a!.y);
        expect(b!.x, "side by side: the second right of the first").toBeGreaterThanOrEqual(a!.x + a!.w);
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
    await expect(page.locator(".mm-confirm-note")).toHaveText(L.resignNote);
    await page.locator(".mm-confirm .mm-go").click();
    await expect(menu.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page", { timeout: 10_000 });
    await expect(page.locator(".tb-screen")).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "left" });
  });

  test("match challenges: the intro, the tab in the top line left of the gear, both boards' moves counted, the verdict at the end", async ({ page }) => {
    test.setTimeout(4 * 60_000);
    const challenges = () => page.evaluate(() => (window as any).twoBoards.challenges);
    await asAdmin(page);
    await page.goto(`${TB}&challenges=castle,quick-win,promote`);
    // The intro: the three over the screen once a board takes your move.
    await expect(page.locator(".mc-intro .mc-card")).toHaveCount(3, { timeout: 90_000 });
    await bothYourMove(page);
    // The tab: in the top line, left of the gear, above the boards.
    const tab = page.locator(".tb-top .mc-tab");
    await expect(tab).toHaveText("0/3");
    const [t, gear, board] = await Promise.all([tab, page.locator(".tb-top .mm-more"), page.locator(".tb-pane .board-wrap").first()].map(async (l) => (await l.boundingBox())!));
    expect(t!.x + t!.width, "the tab left of the gear").toBeLessThanOrEqual(gear!.x);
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
    await expect(page.locator(".es-screen")).toContainText(L.resultWon, { timeout: 60_000 });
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
    await expect(page.locator(".es-screen")).toContainText(L.resultTime, { timeout: 90_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "time" });
  });
});

/** The maze with a run stopped by `minion`, whose fight then starts (the pair's: Cocoa). */
async function mazeFight(page: Page, minion: "cocoa" | "tinsel") {
  await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
  const beaten = minion === "cocoa" ? ["jingle", "tinsel", "sprout"] : ["jingle", "sprout"];
  await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion, from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.reload();
  if (minion === "cocoa") return bothYourMove(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind === "play").catch(() => false), { timeout: 90_000 }).toBe(true);
}
/** The page hidden, or shown again (its visibility as a tab's switch tells it). */
const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((v) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden ? "hidden" : "visible");

test.describe("the maze's pair, as a normal minion's fight (Eric, Dec 22: \"The only difference should be 2 boards\")", () => {
  test("a hidden tab costs no time, a reload comes back to the same boards and clock, and the match won, a reload of its result still beats them", async ({ page }) => {
    test.setTimeout(4 * 60_000);
    await asAdmin(page);
    await mazeFight(page, "cocoa");
    const t = await turnOn(page, 0);
    await page.evaluate((m) => (window as any).twoBoards.boards[0].view.submit(m), pickMove(t.fen, { allowed: t.allowed }));
    await expect.poll(() => waiting(page, 0), { timeout: 10_000 }).toBe(false);
    await bothYourMove(page);
    const seen = () => page.evaluate(() => ({ fens: (window as any).twoBoards.boards.map((b: any) => b.phase.board.fen), bank: (window as any).twoBoards.bankLeft() as number }));
    await setHidden(page, true);
    const away = await seen();
    await page.waitForTimeout(3000);
    expect((await seen()).bank, "the clock while the tab is hidden").toBe(away.bank);
    await setHidden(page, false);
    await expect.poll(async () => (await seen()).bank).toBeLessThan(away.bank);

    // The page loaded again, as a deploy does: at the maze's address (with the test's switches, which a match's address doesn't carry).
    const again = async () => {
      expect(new URL(page.url()).pathname).toBe("/dungeon-tokens");
      await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
    };
    const before = await seen();
    await again();
    await bothYourMove(page);
    const after = await seen();
    expect(after.fens, "both boards where they stood").toEqual(before.fens);
    expect(after.fens[0]).not.toBe(after.fens[1]);
    expect(Math.abs(before.bank - after.bank), "the clock where it stood (ms)").toBeLessThan(5000);

    // One board won, the page loaded again: still won. Then the other.
    await endBoard(page, 0, "crowd");
    await expect(page.locator(".tb-pane").nth(0)).toHaveClass(/tb-won/, { timeout: 60_000 });
    await expect.poll(() => waiting(page, 1), { timeout: 60_000 }).toBe(true);
    await again();
    await expect.poll(() => waiting(page, 1), { timeout: 90_000 }).toBe(true);
    expect(await page.evaluate(() => (window as any).twoBoards.outcomes)).toEqual(["won", null]);
    await endBoard(page, 1, "crowd");
    await expect(page.locator(".es-screen")).toContainText(L.resultWon, { timeout: 60_000 });
    await again();
    await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.()), { timeout: 20_000 }).toMatchObject({ fight: null, lives: 1, beaten: ["jingle", "tinsel", "sprout", "cocoa", "nutmeg"] });
  });

  for (const mobile of [true, false])
    test(`your pawn and the God King are a normal minion's fight's size at every key size (${mobile ? "phones and tablets" : "computers"})`, async ({ browser }) => {
      test.skip(test.info().project.name !== "phone", "its own windows: once is enough");
      test.setTimeout(3 * 60_000);
      const of = sizes.filter((s) => s.mobile === mobile);
      const read = async (minion: "cocoa" | "tinsel") => {
        const ctx = await browser.newContext({ viewport: { width: of[0]!.width, height: of[0]!.height }, isMobile: mobile, hasTouch: mobile });
        const page = await ctx.newPage();
        await mazeFight(page, minion);
        const out: Record<string, number[]> = {};
        for (const s of of) {
          await page.setViewportSize({ width: s.width, height: s.height });
          await page.waitForTimeout(700);
          if (minion === "cocoa") await nothingScrolls(page);
          // (As drawn on the glass: a tablet across is laid out as a laptop and shown smaller.)
          out[s.name] = await page.evaluate(() => [".gk-canvas", ".you-pawn-bob"].map((q) => document.querySelector(q)!.getBoundingClientRect().width * (visualViewport?.scale ?? 1)));
        }
        await ctx.close();
        return out;
      };
      const [normal, pair] = await Promise.all([read("tinsel"), read("cocoa")]);
      console.log(`king and pawn, px: ${of.map((s) => `${s.name} ${normal[s.name]!.map(Math.round)} / ${pair[s.name]!.map(Math.round)}`).join("; ")}`);
      for (const s of of) normal[s.name]!.forEach((w, i) => expect(Math.abs(pair[s.name]![i]! / w - 1), `${s.name}: ${["the God King", "your pawn"][i]}, ${pair[s.name]![i]} against ${w}`).toBeLessThan(0.03));
    });
});
