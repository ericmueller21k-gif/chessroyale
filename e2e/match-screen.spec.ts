import { devices, expect, type Page } from "@playwright/test";
import { legalMoves } from "@chessroyale/chess";
import { BOARD_SEL, soloFromHome, submitMove, test, pickMode } from "./helpers.ts";

/**
 * The match screen's board furniture (Eric, Oct 9, 2026): the green ring on the move the crowd played sits exactly on
 * its square; the move clock's bars (above and below the board) and the small clock at the board's top right sit
 * outside the squares and clear of the line above the board; and on a computer, chat under the vote results stays put
 * from one phase to the next.
 */

const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none");

type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };

/** The board's furniture while a move is being chosen: the board, the bars, the clock and the line above. */
function furniture(p: Page) {
  return p.evaluate((sel) => {
    const box = (e: Element | null): Box | null => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const area = document.querySelector(".board-area")!;
    const line = area.querySelector(".opening-name")!;
    // The line's text as drawn (whatever of it shows), to check it never runs under the clock.
    const range = document.createRange();
    range.selectNodeContents(line);
    const text = [...range.getClientRects()].filter((r) => r.width > 0);
    return {
      board: box(area.querySelector(sel.container)),
      bars: [...area.querySelectorAll(".timer-bar")].map(box) as Box[],
      clock: box(area.querySelector(".board-clock")),
      clockText: (area.querySelector(".board-clock") as HTMLElement | null)?.innerText ?? "",
      textRight: Math.max(...text.map((r) => r.right)),
      textCut: line.scrollWidth > line.clientWidth + 0.5,
      line: (line as HTMLElement).innerText,
    };
  }, BOARD_SEL);
}

test("the bars and the board's clock stay off the squares, and the clock stays through the reveal at two widths (the played move's ring is gone: Eric, Nov 14)", async ({ browser }, info) => {
  test.setTimeout(3 * 60_000);
  const phone = info.project.name === "phone";
  // The board draws the squares in a box it rounds down to a whole multiple of 8 device pixels, a little smaller
  // than the board's wrap, and the old ring was placed in % of the wrap. The sizes are picked where that gap is
  // widest: a phone (3 device pixels to a pixel) where it's 2.3 px, and a computer at a 125% display scale, as Eric's
  // is, where it's 5-6 px.
  const ctx = await browser.newContext(
    phone ? ({ ...devices["iPhone 13"], browserName: undefined } as any) : { viewport: { width: 1396, height: 733 }, deviceScaleFactor: 1.25 },
  );
  const page = await ctx.newPage();
  await page.goto("/?debug&pace=quick&mode=crowd&augments=0");
  await soloFromHome(page);
  await expect
    .poll(() => page.evaluate(() => (window as any).match?.phase.kind === "play" && Date.now() > (window as any).match.phase.startsAt + 800), { timeout: 60_000 })
    .toBe(true);

  // Your move: two bars (above and below the board), a few pixels thick, outside the squares; the clock above the
  // board's top right corner, clear of the bar and of the line's text.
  const f = await furniture(page);
  const where = JSON.stringify(f);
  const [above, below] = f.bars;
  expect(f.bars, where).toHaveLength(2);
  expect(above!.height, where).toBeGreaterThanOrEqual(4); // (--timer-bar-h, 4 px since Dec 30.)
  expect(above!.bottom, where).toBeLessThanOrEqual(f.board!.top + 1);
  expect(below!.top, where).toBeGreaterThanOrEqual(f.board!.bottom - 1);
  expect(f.clock, where).not.toBeNull();
  expect(f.clockText, where).toMatch(/^\d+s\s*\d+:\d\d$/);
  expect(Math.abs(f.clock!.right - f.board!.right), where).toBeLessThanOrEqual(2);
  expect(f.clock!.bottom, where).toBeLessThanOrEqual(above!.top + 0.5);
  expect(f.textRight, where).toBeLessThanOrEqual(f.clock!.left);
  expect(f.textCut, where).toBe(false);

  // The crowd's move lands (its last-move square marked). Hold the reveal there and look at two widths.
  const best: string = await page.evaluate(async () => {
    const m = (window as any).match;
    return (await m.runner.topMovesFor(m.phase.board.fen))[0].move;
  });
  await submitMove(page, best);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("reveal");
  await expect(page.locator(".square-ring"), "no ring round the played move (Eric, Nov 14)").toHaveCount(0);
  await page.evaluate(() => clearTimeout((window as any).match.timer));
  await page.waitForTimeout(700); // (its entrance)
  for (const width of phone ? [361, 425] : [1396, 1300]) {
    await page.setViewportSize({ width, height: phone ? Math.round(width * 2.16) : 733 });
    await page.waitForTimeout(400);
    // The clock stays through the reveal (no move clock runs: a dash in the seconds' place, then your bank).
    await expect(page.locator(".board-clock")).toHaveText(/^–\s*\d+:\d\d$/);
  }
  // The pill keeps its width from your move to the reveal (the shift audit, Dec 11: it was 32 px narrower without the seconds).
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1396, height: 733 });
  await page.waitForTimeout(400);
  const revealW = (await furniture(page)).clock!.width;
  expect(Math.abs(revealW - f.clock!.width), `play ${f.clock!.width}, reveal ${revealW}`).toBeLessThanOrEqual(1);
});

test("on a computer, chat under the vote results stays put from your move to the reveal", async ({ browser }, info) => {
  test.setTimeout(4 * 60_000);
  test.skip(info.project.name !== "desktop", "a computer's layout");
  const page = await (await browser.newContext({ viewport: { width: 1396, height: 800 } })).newPage();
  await page.goto("/?debug&mode=crowd&pool=match-screen-chat");
  await pickMode(page);
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.chat?.enabled ?? false), { timeout: 90_000 }).toBe(true);
  await expect
    .poll(() => page.evaluate(() => (window as any).match?.phase.kind === "play" && Date.now() > (window as any).match.phase.startsAt + 800), { timeout: 90_000 })
    .toBe(true);
  const chatTop = () => page.evaluate(() => Math.round(document.querySelector(".under-board .qchat")!.getBoundingClientRect().top));
  const during = await chatTop();
  // Your move (any legal one: the layout is what's tested).
  const fen: string = await page.evaluate(() => (window as any).match.phase.board.fen);
  // (The game's own rules: a 50 v 50 may start from Freestyle's Chess960 position, which chess.js can't read.)
  await page.evaluate((uci) => (window as any).match.submit(uci), legalMoves(fen)[0]!);
  await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("reveal");
  await expect(page.locator(".poll-result")).toBeVisible();
  const poll = await page.locator(".poll").boundingBox();
  expect(await chatTop()).toBe(during);
  expect(during).toBeGreaterThanOrEqual(Math.round(poll!.y + poll!.height));
});
