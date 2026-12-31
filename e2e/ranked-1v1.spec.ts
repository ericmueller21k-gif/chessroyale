import { expect, type Browser, type Page } from "@playwright/test";
import { CHAT_PACKS, DUEL_LINK, RANKED_1V1, SEARCH_PUZZLES, rankView } from "@chessroyale/core";
import { applyMove, inCheck, legalMoves } from "@chessroyale/chess";
import { DUEL_PONG } from "@chessroyale/chess/duel";
import { KEY_SIZES } from "../packages/app/src/sizes/key-sizes.ts";
import PUZZLES from "../packages/app/src/search-puzzles.json" with { type: "json" };
import { BOARD_SEL, REAL_SCREENS, asServerAdmin, asSignedIn, chatTyper, endGaps, localSql, named, pickMode, puzzlesOn, realLayout, realScreenContext, test, watchFor, watchSpans, expectSameBoxes, settled } from "./helpers.ts";

/**
 * Ranked 1 v 1 through the real server (docs/areas/ranked.md), two players on emulated phones (and computers): both
 * queue (one tap: /1v1, as the home screen's button), meet, vote on the time control on the game's own board (a real
 * drag, a tap and a tap), see its result flash and the countdown, and play to a result with real taps on the board: checkmate,
 * resigning, flagging. Ranks move (placements). Also: a first move that never comes aborts as a dodge (ranked's leave
 * rules, L1: the one who didn't move pays, the other nothing), leaving during the vote (the confirm's words, home's note), and
 * the search's puzzle and row of buttons (a random boss fight while you wait). Each test queues in a pool of its own (`?pool=`, a
 * test switch), so tests never meet; `clock=` (each side's seconds, a test switch) makes a flag quick, and `fewAfter=`
 * brings the search's widening forward.
 */

const isComputer = () => test.info().project.name === "desktop";

/** This test's players, by name: on a failure, each one's game and breadcrumbs go into the report. */
let players: [string, Page][] = [];
test.beforeEach(() => {
  players = [];
});

/**
 * A failure's report keeps each player's `window.duel.snapshot()` (the game as that page holds it) and the app's breadcrumbs
 * (`1v1 move e2e4`: a move the page sent), so a lost move shows which side lost it (docs/decisions/2026-11-20-duel-flake-diagnostics.md).
 */
test.afterEach(async ({}, info) => {
  if (info.status === info.expectedStatus) return;
  for (const [name, page] of players) {
    const state = await Promise.race([
      page
        .evaluate(() => {
          const w = window as unknown as { duel?: { snapshot(): unknown } | null; __crumbs?: () => string[] };
          return { at: Date.now(), url: location.href, duel: w.duel?.snapshot() ?? null, crumbs: w.__crumbs?.() ?? null };
        })
        .catch((e: unknown) => ({ error: String(e) })),
      new Promise((r) => setTimeout(() => r({ error: "no answer in 5 s" }), 5000)),
    ]);
    await info.attach(`duel state: ${name}`, { body: JSON.stringify(state, null, 2), contentType: "application/json" });
  }
});

async function player(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  players.push([name, page]);
  await named(page, name);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  return page;
}

/** Eric's spacing rule on an end page (Nov 25): every gap between two containers the stack's one gap, to 2 px; nothing set to stretch. */
async function expectEvenGaps(page: Page, root: string, at: string) {
  const g = await endGaps(page, root);
  expect(g.token, `${at}: the stack's gap`).toBeGreaterThanOrEqual(8);
  for (const x of g.gaps) expect(Math.abs(x.px - g.token), `${at}: ${x.between}: ${x.px.toFixed(1)} px, not the one gap (${g.token} px)`).toBeLessThanOrEqual(2);
  expect(g.spread, `${at}: nothing spread apart`).toEqual([]);
  expect(g.grow, `${at}: nothing grows to fill`).toEqual([]);
}

type Box = { x: number; y: number; width: number; height: number };

/** A pool of this test's own. */
const poolName = () => `d${test.info().project.name.slice(0, 1)}${Math.random().toString(36).slice(2, 9)}`;

/** Your standing with ranked's leave rules, from the server (your profile). */
const leavesOf = (page: Page) => page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.leaves as { marks: number; dodged: { rp: number } | null } | null));

/** Your 1 v 1 record, from the server (your profile). */
const record = (page: Page) => page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.ranked1v1 as { games: number; wins: number; losses: number; draws: number; rank: { label: string } }));

/**
 * Resizes the page and waits for the frame that draws it: the board takes its size in a ResizeObserver, which runs only inside a frame,
 * before its paint, so a read straight after `setViewportSize` can have the new window with the old board's words (no frame paints that).
 * Two frames on, the first one has run whole. (Not `settled`: with slow frames, reads 50 ms apart can agree before any frame has run.)
 */
async function resizeDrawn(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Which side this page plays (its own strip says). */
const sideOf = async (page: Page) => (await page.locator(".dv-strip.dv-you").getAttribute("data-side")) as "w" | "b";

/** A square's center on screen, from this page's side. */
async function squareAt(page: Page, square: string): Promise<{ x: number; y: number }> {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const white = (await sideOf(page)) === "w";
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  const col = white ? f : 7 - f;
  const row = white ? 7 - r : r;
  return { x: box.x + ((col + 0.5) * box.width) / 8, y: box.y + ((row + 0.5) * box.height) / 8 };
}

/** A move by two taps on the board, as a player makes it. */
async function tapMove(page: Page, uci: string) {
  const a = await squareAt(page, uci.slice(0, 2));
  const b = await squareAt(page, uci.slice(2, 4));
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
}

/**
 * Each page's game is on its board (the vote, the "Timer" line or play) and not over: a state that lasts from the vote to the
 * result. (The versus moment lasts 2.5 s and the vote up to 10: a test process slowed for longer missed them, the page went on, and the
 * wait timed out on a game that was fine. The versus moment has its own test, "the stage", below.)
 */
async function inGame(pages: Page[], timeout = 30_000) {
  for (const p of pages)
    await expect
      .poll(
        () =>
          p
            .evaluate(() => {
              const s = (window as unknown as { duel?: { snapshot(): { phase: string; end: unknown } } | null }).duel?.snapshot();
              return s && !s.end ? s.phase : null;
            })
            .catch(() => null),
        { timeout },
      )
      .toMatch(/^(vote|overlay|play)$/);
}

/** Both players queue in `pool` and meet: their game on the board (from the vote on). */
async function meet(a: Page, b: Page, pool: string, extra = "") {
  await a.goto(`/1v1?nolanding&debug&pool=${pool}${extra}`);
  await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
  await b.goto(`/1v1?nolanding&debug&pool=${pool}${extra}`);
  await inGame([a, b]);
}

/** The two players by side, once the board is up. */
async function bySide(a: Page, b: Page): Promise<{ white: Page; black: Page }> {
  return (await sideOf(a)) === "w" ? { white: a, black: b } : { white: b, black: a };
}

/** Waits for play: the vote's result and the countdown gone, the first move due. */
async function waitForPlay(...pages: Page[]) {
  for (const p of pages) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 30_000 });
}

/** Resign (or Leave: an abort) from the match's gear and its list, on a phone or a computer; then confirm. */
async function resign(page: Page, word: "Resign" | "Leave" = "Resign", says?: string) {
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: new RegExp(word) }).click();
  // (The confirm's words: what going now costs in a ranked game, L1.)
  if (says) await expect(page.getByRole("alertdialog")).toContainText(says);
  await page.getByRole("alertdialog").getByRole("button", { name: word }).click();
}

test("two players: one tap to queue, the vote on the game's own board, checkmate with real taps, and both ranks move", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Duel");
  const b = await player(browser, "Bo Duel");
  const pool = poolName();
  await meet(a, b, pool);
  for (const p of [a, b]) await expect(p.locator(".dv-vote")).toBeVisible();

  // Each pawn starts off the grid on its own side, on the line between its second and third ranks; the zones are
  // Bullet, Blitz, Rapid from left to right whichever side you play.
  for (const p of [a, b]) {
    const labels = await p.locator(".dv-label").allTextContents();
    expect(labels).toEqual(["Bullet 1+1", "Blitz 5+3", "Rapid 10+0"]);
    const xs = await p.locator(".dv-label").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().x));
    expect(xs[0]!).toBeLessThan(xs[1]!);
    expect(xs[1]!).toBeLessThan(xs[2]!);
    const board = (await p.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
    const pawn = (await p.locator(".vote-me").boundingBox())!;
    const cx = pawn.x + pawn.width / 2;
    // (Between the d- and e-files, near your own side: the line of your second and third ranks, 6/8 of the way down.)
    expect(Math.abs(cx - (board.x + board.width / 2))).toBeLessThan(board.width / 16);
    expect(pawn.y + pawn.height * 0.55).toBeGreaterThan(board.y + board.height * 0.68);
  }
  const boardBefore = (await a.locator(`.board-area ${BOARD_SEL.wrap}`).boundingBox())!;

  // Bo taps Bullet, his pawn not picked up first, and it goes there (Eric's rule, every pawn vote, Nov 25: docs/rules/eric.md); Ann sees
  // it move live. Then Ann drags hers into Rapid: both in, the vote closes a beat later (RANKED_1V1.voteBothPickedMs), not at its 10 s.
  // (Dec 13: the vote's result on its own board, the middle zone flashing green with the control on its label and in the line, then
  // 5, 4, 3, 2, 1 over the board's middle.)
  const start = await watchFor(a, {
    flash: { selector: ".vote-zone:nth-child(2).win" },
    label: { selector: ".dv-label.win", text: /^Blitz 5\+3$/ },
    line: { selector: ".dv-status", text: /^Blitz 5\+3$/ },
    five: { selector: '.dv-sx-timer[data-secs="5"]' },
    one: { selector: '.dv-sx-timer[data-secs="1"]' },
  });
  await expect(b.locator(".vote-me.selected")).toHaveCount(0);
  await b.getByRole("button", { name: "Pick Bullet 1+1" }).click();
  await expect(b.locator(".dv-label.mine")).toHaveText("Bullet 1+1");
  const inZone = async (p: Page, pawn: string, zone: number) => {
    const z = (await p.locator(".vote-zone").nth(zone).boundingBox())!;
    const q = (await p.locator(pawn).boundingBox())!;
    const [x, y] = [q.x + q.width / 2, q.y + q.height * 0.55];
    return x > z.x && x < z.x + z.width && y > z.y && y < z.y + z.height;
  };
  await expect.poll(() => inZone(b, ".vote-me", 0), { message: "Bo's pawn stands in the zone he tapped" }).toBe(true);
  // Ann sees Bo's pawn in Bullet (the zone on her left).
  await expect.poll(() => inZone(a, ".dv-pawn:not(.vote-me)", 0)).toBe(true);
  // (Timed on Ann's page, from her pawn's release to the result's flash: it shows for RANKED_1V1.overlayMs, 1.5 s, and a test
  // process stalled that long on a busy runner once missed the old "Timer" line while it waited for it (Nov 26).
  // docs/decisions/2026-11-26-ranked-1v1-timer-line-flake.md.)
  await a.evaluate(() => {
    const w = window as unknown as { __closeAt?: { up?: number; timer?: number } };
    const t = (w.__closeAt = {} as { up?: number; timer?: number });
    window.addEventListener("pointerup", () => (t.up ??= Date.now()), { capture: true });
    const check = () => {
      if (t.timer === undefined && document.querySelector(".dv-label.win")?.textContent === "Blitz 5+3") t.timer = Date.now();
    };
    new MutationObserver(check).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const zone = (await a.locator(".vote-zone").nth(2).boundingBox())!;
  const mine = (await a.locator(".vote-me").boundingBox())!;
  await a.mouse.move(mine.x + mine.width / 2, mine.y + mine.height / 2);
  await a.mouse.down();
  await a.mouse.move(zone.x + zone.width / 2, zone.y + zone.height * 0.7, { steps: 8 });
  await a.mouse.up();

  // Rapid and Bullet meet on Blitz: its zone flashes, then the countdown, then the game on the same board.
  await waitForPlay(a, b);
  expect(await start.seen()).toEqual({ flash: true, label: true, line: true, five: true, one: true });
  const closed = await a.evaluate(() => (window as unknown as { __closeAt: { up?: number; timer?: number } }).__closeAt);
  expect(closed.up, "Ann's release reached her page").toBeDefined();
  expect(closed.timer, "Blitz's zone flashed with \"Blitz 5+3\" on Ann's board").toBeDefined();
  expect(closed.timer! - closed.up!, "the vote closed a beat after both picks, well before its 10 s").toBeLessThan(RANKED_1V1.voteBothPickedMs + 4_000);
  await expect(a.locator(".dv-control")).toHaveText("Blitz 5+3");
  await expect(a.locator(".dv-clock").first()).toHaveText("5:00");
  // The board never moved from the vote to the game.
  const boardAfter = (await a.locator(`.board-area ${BOARD_SEL.wrap}`).boundingBox())!;
  expectSameBoxes(boardAfter, boardBefore);

  // The fool's mate, by taps: White f3 and g4, Black e5 and Qh4#.
  const { white, black } = await bySide(a, b);
  for (const [p, m, ply] of [
    [white, "f2f3", 1],
    [black, "e7e5", 2],
    [white, "g2g4", 3],
    [black, "d8h4", 4],
  ] as const) {
    await expect(p.locator(".dv-status")).toContainText(/Your (first )?move/, { timeout: 10_000 });
    await tapMove(p, m);
    await expect.poll(() => p.evaluate(() => (window as unknown as { duel?: { snapshot(): { moves: string[] } } }).duel?.snapshot().moves.length ?? -1).catch(() => -1)).toBe(ply);
  }
  await expect(black.getByTestId("es-title")).toHaveText("Victory!", { timeout: 15_000 });
  await expect(black.getByTestId("es-line")).toHaveText("Checkmate.");
  await expect(white.getByTestId("es-title")).toHaveText("Defeat");
  // The ranks moved: one placement game each (the server's record).
  for (const p of [white, black]) await expect(p.getByTestId("es-now-rp")).toHaveText("1 of 5 placement games", { timeout: 15_000 });
  // XP (Nov 9): the end page's XP (Nov 20: a ranked game's own page), from the outcome: 2 moves each is too few for anyone.
  for (const p of [white, black]) await expect(p.locator(".es-earned-xp .es-earned-why")).toHaveText("No XP: the game ended before move 10.");
  expect(await record(black)).toMatchObject({ games: 1, wins: 1, losses: 0, rank: { label: "Placement 1/5" } });
  expect(await record(white)).toMatchObject({ games: 1, wins: 0, losses: 1 });
});

test("the test ladder (Eric, Dec 11: \"bots sit and join ... a button that just says like win\"): an admin's own switch in Settings; the bot sits down; Win ends it, the rank moves on the end page, the game kept as a test", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const page = await player(browser, "Tess Ladder");
  const uid = await asServerAdmin(page);
  // Past the placements, 10 RP short of the next division (Wood V – 70).
  await localSql(page, `INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES ('${uid}', 1000, 60, 10, 5, 5, 0, 70, ${Date.now()})`);
  await page.goto("/settings?nolanding");
  const toggle = page.locator(".test-ladder .fd-toggle");
  await expect(toggle.getByRole("switch")).toBeEnabled();
  await expect(page.getByRole("button", { name: "Reset my 1 v 1 rank" })).toBeDisabled();
  await toggle.click();
  await expect(page.locator(".test-ladder-line")).toHaveText("On. Your next ranked 1 v 1 is against a bot.");
  await expect(page.getByRole("button", { name: "Reset my 1 v 1 rank" })).toBeEnabled();
  // One tap to queue: the bot sits down after a short wait, and the game is a ranked 1 v 1's.
  await page.goto("/1v1?nolanding&debug");
  await inGame([page], 40_000);
  const snap = () => page.evaluate(() => (window as unknown as { duel?: { snapshot(): { moves: string[]; testLadder?: string; you: string } } }).duel!.snapshot());
  expect((await snap()).testLadder).toBe(await sideOf(page));
  // Win is greyed until both first moves are made.
  await page.getByRole("button", { name: "Match options" }).click();
  await expect(page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: "Win this game (test ladder)" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await waitForPlay(page);
  if ((await sideOf(page)) === "w") await tapMove(page, "e2e4");
  else {
    await expect.poll(async () => (await snap()).moves.length, { timeout: 15_000 }).toBe(1);
    await tapMove(page, "e7e5");
  }
  await expect.poll(async () => (await snap()).moves.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: "Win this game (test ladder)" }).click();
  await expect(page.getByTestId("es-title")).toHaveText("Victory!", { timeout: 15_000 });
  // The end page shows the rank change as a real win's: RP earned, and the division crossed (Wood V – 70 → Wood IV).
  await expect(page.getByTestId("es-earned-rp")).toContainText("RP EARNED");
  await expect(page.getByTestId("es-who-rp")).toHaveText("Wood IV", { timeout: 15_000 });
  expect(await record(page)).toMatchObject({ games: 11, wins: 6, rank: { label: expect.stringMatching(/^Wood IV – /) } });
  // Kept marked as a test, with nothing fair play reads; the bot has no rank.
  expect(await localSql(page, `SELECT test_ladder, pre FROM ranked_1v1_games WHERE white_id = '${uid}' OR black_id = '${uid}'`)).toEqual([{ test_ladder: 1, pre: null }]);
  expect(await localSql(page, "SELECT user_id FROM ranked_1v1 WHERE user_id = 'test-bot'")).toEqual([]);
  // Off: the rank back to the start, so the climb never meets a real player.
  await page.goto("/settings?nolanding");
  await expect(toggle.getByRole("switch")).toBeChecked();
  await toggle.click();
  await expect(page.locator(".test-ladder-line")).toHaveText("Off. Your 1 v 1 rank is back to the start.");
  expect(await record(page)).toMatchObject({ games: 0, rank: { label: "Placement 0/5" } });
});

test("typed chat in a 1 v 1 (Eric, Nov 25: \"i said hello, it never appeared, twice\"): your own line shows; told when the other doesn't see typed messages; they turn it on mid-game, read it and answer", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Typed");
  const b = await player(browser, "Bo Typed");
  // Both signed in (typing is for accounts); Ann's chat on, Bo's still off.
  for (const p of [a, b]) await asSignedIn(p);
  expect((await a.request.patch("/api/me", { data: { chatOn: true } })).status()).toBe(200);
  await meet(a, b, poolName());
  const field = (p: Page) => p.locator(".dv-chat").getByRole("textbox", { name: "Send a message" });
  // (Its header is its own: "Chat" and the ⋯ inside its box. A battle panel's rules put the ⋯ over Match options, Dec 24.)
  await expect(a.locator(".dv-chat .qhead-title")).toBeVisible();
  expect(await a.locator(".dv-chat").evaluate((c) => c.querySelector(".qhead-btn")!.getBoundingClientRect().top >= c.getBoundingClientRect().top), "the chat's ⋯ inside its box").toBe(true);
  await field(a).fill("hello");
  await field(a).press("Enter");
  await expect(a.locator(".dv-chat .qline.you", { hasText: "hello" })).toBeVisible();
  await expect(a.locator(".dv-chat .qtype-note")).toHaveText("Bo Typed hasn't turned on typed chat, so they won't see this.");
  // Bo turns typed chat on in the match's chat options (the notice once): Ann's line comes, and he can type back.
  await expect(field(b)).toHaveCount(0);
  await b.locator(".dv-chat").getByRole("button", { name: "Chat options" }).click();
  await b.getByRole("checkbox", { name: "Typed chat (players' messages)" }).click();
  await b.getByRole("button", { name: "Turn on chat", exact: true }).click();
  await expect(b.getByRole("checkbox", { name: "Typed chat (players' messages)" })).toBeChecked();
  await b.locator(".dv-chat").getByRole("button", { name: "Chat options" }).click();
  await expect(b.locator(".dv-chat .qline", { hasText: "hello" }).filter({ hasText: "Ann Typed" })).toBeVisible();
  await expect(field(b)).toBeVisible();
  await field(b).fill("hi Ann");
  await field(b).press("Enter");
  await expect(b.locator(".dv-chat .qline.you", { hasText: "hi Ann" })).toBeVisible();
  await expect(a.locator(".dv-chat .qline", { hasText: "hi Ann" }).filter({ hasText: "Bo Typed" })).toBeVisible();
  await expect(b.locator(".dv-chat .qtype-note")).toHaveCount(0);
});

test("the start (Eric, Dec 13): the vote's result, the countdown, and your lines from your pawn: said from it on both screens and in the chat, grayed while they can't go (chat's opt-in off: a tap asks to turn it on); gone when play starts", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Says");
  const b = await player(browser, "Bo Says");
  // Both signed in; Ann's chat on, Bo's opt-in still off.
  for (const p of [a, b]) await asSignedIn(p);
  expect((await a.request.patch("/api/me", { data: { chatOn: true } })).status()).toBe(200);
  await meet(a, b, poolName());
  await expect(a.locator(".vote-me.can")).toBeVisible();
  // Watched on Bo's page from before it can come: Ann's line over her pawn (her pawn is the other one on his board).
  const heard = await watchFor(b, { bubble: { selector: ".dv-pawn:not(.vote-me) .dv-sx-say", text: /^Good luck!$/ }, timer: { selector: ".dv-sx-timer" } });
  // Bullet and Blitz meet on Blitz 3+2: Blitz's zone flashes, its label the control.
  await b.getByRole("button", { name: "Pick Blitz 5+3" }).click();
  await a.getByRole("button", { name: "Pick Bullet 1+1" }).click();
  for (const p of [a, b]) await expect(p.locator(".dv-label.win")).toHaveText("Blitz 3+2");
  await expect(a.locator(".vote-zone.win")).toHaveCount(1);
  // Ann's 8 lines (QUICK_CHAT.maxLines, the defaults) along her third rank, a to h, one a square, clear of the zones; on a phone's board
  // (under 420 px, Dec 17: a square was 33 px with 8 px words) two rows of four on her third and second ranks, two squares each, one line each.
  const lines = a.locator(".dv-sx-line");
  await expect(lines).toHaveText(["Good luck!", "Have fun!", "Let's go!", "Nice move!", "Wow!", "Oops…", "GG", "Thanks!"]);
  const board = (await a.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const sq = board.width / 8;
  const two = board.width < 420;
  const boxes = await lines.evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const words = document.createRange();
      words.selectNodeContents(e);
      const rows = new Set([...words.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
      return { x: r.x, y: r.y, width: r.width, height: r.height, rows, px: parseFloat(getComputedStyle(e).fontSize) };
    }),
  );
  boxes.forEach((r, i) => {
    const [file, rank, wide] = two ? [(i % 4) * 2, 5 + Math.floor(i / 4), 2] : [i, 5, 1];
    expect(r.x - board.x, `line ${i + 1} in its own square`).toBeGreaterThanOrEqual(file * sq - 1);
    expect(r.x + r.width - board.x).toBeLessThanOrEqual((file + wide) * sq + 1);
    expect(r.y - board.y, "on Ann's third (or second) rank").toBeGreaterThanOrEqual(rank * sq - 1);
    expect(r.y + r.height - board.y).toBeLessThanOrEqual((rank + 1) * sq + 1);
    if (two) expect(r.rows, `line ${i + 1} on one line`).toBe(1);
    if (two) expect(r.px, `line ${i + 1}'s words at least 12 px`).toBeGreaterThanOrEqual(12);
  });
  // (Each zone's box as laid out, before its flash: the winning zone's `zone-win` scales it to 1.06 three times in 1.5 s, and at the peak
  // its edge passes a pixel under the top of the first row of lines, drawn behind the buttons as its glow is. Read mid-flash, its bounding
  // box failed this check on #1587's run, Dec 21.)
  const zones = await a.locator(".vote-zone").evaluateAll((els) =>
    els.map((e) => {
      const s = getComputedStyle(e);
      return e.parentElement!.getBoundingClientRect().top + parseFloat(s.top) + parseFloat(s.height);
    }),
  );
  for (const z of zones) for (const r of boxes) expect(r.y, "clear of the zones").toBeGreaterThanOrEqual(z - 1);
  // A real tap: Ann's pawn says it, on her board and on Bo's; it's in both chats too; her buttons wait (QUICK_CHAT's gap).
  await lines.filter({ hasText: "Good luck!" }).tap();
  const said = a.locator(".vote-me .dv-sx-say");
  await expect(said).toHaveText("Good luck!");
  await expect(lines.first()).toBeDisabled();
  for (const p of [a, b]) await expect(p.locator(".dv-chat .qline", { hasText: "Good luck!" })).toBeVisible();
  // Over her pawn's head, inside the board.
  const bub = (await said.boundingBox())!;
  const pawn = (await a.locator(".vote-me .avatar").boundingBox())!;
  expect(bub.y + bub.height).toBeLessThanOrEqual(pawn.y + 1);
  expect(bub.x).toBeGreaterThanOrEqual(board.x - 1);
  expect(bub.x + bub.width).toBeLessThanOrEqual(board.x + board.width + 1);
  // Bo's opt-in is off: his buttons show grayed, and a tap asks to turn chat on (Not now leaves it off).
  await expect(b.locator(".dv-sx-line.dv-sx-line-off")).toHaveCount(8);
  await b.locator(".dv-sx-line").first().tap();
  await expect(b.getByRole("dialog", { name: "Turn on chat?" })).toBeVisible();
  await b.getByRole("button", { name: "Not now" }).click();
  // The countdown: Ann's pawn stands on her fourth rank's a square, over her first button and never on one (Dec 13, eight lines).
  await expect(a.locator(".dv-sx-timer")).toBeVisible();
  const mine = a.locator(".vote-me .avatar");
  await expect.poll(async () => {
    const p = (await mine.boundingBox())!;
    return { file: Math.floor((p.x + p.width / 2 - board.x) / sq), row: Math.floor((p.y + p.height / 2 - board.y) / sq) };
  }).toEqual({ file: 0, row: 4 });
  const p = (await mine.boundingBox())!;
  expect(p.y + p.height, "clear of the buttons under it").toBeLessThanOrEqual(boxes[0]!.y + 1);
  // Play starts: the pawns, the buttons and the bubbles are gone; the game is on.
  await waitForPlay(a, b);
  for (const p of [a, b]) await expect(p.locator(".dv-sx-lines, .dv-sx-say, .vote-pawn, .dv-sx-timer")).toHaveCount(0);
  expect(await heard.seen()).toEqual({ bubble: true, timer: true });
});

test("resigning, then a flag: Play again queues both again; each game counts", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Clock");
  const b = await player(browser, "Bo Clock");
  const pool = poolName();
  // (A test's clock: 6 s each side, no increment.)
  await meet(a, b, pool, "&clock=6");
  // (Nothing shifts, Dec 11: a phone's footer (its status line, Offer a draw greyed until play) and the chat under it keep their box from
  // the vote through the Timer line into play; sampled every 40 ms until the first two moves are made.)
  await a.evaluate(() => {
    const seen: number[][] = [];
    (window as any).__footer = seen;
    const t = setInterval(() => {
      const els = [".play-footer.dv-panel", ".dv-chat"].map((q) => document.querySelector(q));
      if (els.every(Boolean)) seen.push(els.flatMap((e) => { const r = e!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
    }, 40);
    (window as any).__stopFooter = () => clearInterval(t);
  });
  await waitForPlay(a, b);
  let { white, black } = await bySide(a, b);
  await tapMove(white, "e2e4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "e7e5");
  await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
  await a.evaluate(() => (window as any).__stopFooter());
  const footer = (await a.evaluate(() => (window as any).__footer)) as number[][];
  expect(footer.length, "the footer sampled from the vote to play").toBeGreaterThan(20);
  for (const f of footer) f.forEach((v, i) => expect(Math.abs(v - footer[0]![i]!), "the footer and the chat keep their box").toBeLessThanOrEqual(1));
  // Before your 3rd move it's a leave (L1); in placements there are no rank points to take, so it goes on the record.
  await resign(white, "Resign", "It counts as a loss, and resigning this early goes on your record.");
  await expect(black.getByTestId("es-title")).toHaveText("Victory!", { timeout: 15_000 });
  await expect(black.getByTestId("es-line")).toHaveText(/ resigned\.$/);
  await expect(white.getByTestId("es-line")).toHaveText("You resigned.");
  for (const p of [white, black]) await expect(p.getByTestId("es-now-rp")).toHaveText("1 of 5 placement games", { timeout: 15_000 });
  // (Nov 25: a placement counts games, not RP; no quests moved: one line, "Quests  No quests this game".)
  for (const p of [white, black]) {
    // (No RP slot over the placement card: the card alone says it, Nov 25; resigned at move 2, no quests moved: one line.)
    await expect(p.getByTestId("es-earned-rp")).toHaveCount(0);
    await expect(p.getByTestId("es-quests")).toHaveText("Quests No quests this game.", { timeout: 10_000 });
    await expect(p.locator(".dv-result-actions .btn").nth(1)).toHaveText("Home");
  }
  // Eric's spacing rule (Nov 25), phone 390 × 844: one gap between every container of the page, nothing stretched.
  await expectEvenGaps(white, ".screen.dv-end", "phone 390×844");
  // The move by move before the chat (Eric, Dec 2, the layout sweep's Q4).
  const top = (sel: string) => white.locator(sel).evaluate((e) => e.getBoundingClientRect().top);
  expect(await top(".dv-end .dv-chat"), "the chat under the review").toBeGreaterThan(await top(".dv-end .results-review"));
  // An upright tablet (the phone's layout at its width): the review's board fills the room down to the chat, nothing scrolls (it kept room
  // for the boss review's lines: a 352 px board over an empty band, the layout sweep, Dec 2).
  const phoneSize = white.viewportSize()!;
  await white.setViewportSize({ width: 1024, height: 1366 });
  await expect.poll(() => white.evaluate(() => document.documentElement.scrollHeight - innerHeight), { message: "tablet: no scroll" }).toBeLessThanOrEqual(0);
  const t = await white.evaluate(() => {
    const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
    const [board, drawn, taken, chat] = [r(".dv-end .results-review .bm-board-wrap"), r(".dv-end .results-review .hb-container"), r(".dv-end .results-review .cap-line"), r(".dv-end .dv-chat")];
    return { board: board.width, line: taken.top - drawn.bottom, band: chat.top - taken.bottom, under: innerHeight - chat.bottom };
  });
  // (Dec 31: the pieces taken stand between them, their room there with none taken yet.)
  expect(Math.abs(t.line - 7), `tablet: the captured pieces' line 7 px under the board (${t.line.toFixed(1)})`).toBeLessThanOrEqual(1);
  expect(t.band, `tablet: the board and its captured pieces reach the chat (${t.band.toFixed(0)} px between)`).toBeLessThanOrEqual(24);
  expect(t.board, "tablet: the board bigger than the phone column's").toBeGreaterThan(400);
  expect(t.under, "tablet: the chat in the window").toBeGreaterThanOrEqual(0);
  await white.setViewportSize(phoneSize);
  expect(await leavesOf(white)).toMatchObject({ marks: 1 });
  expect(await leavesOf(black)).toMatchObject({ marks: 0 });

  // Play again: both back in the queue (the same pool), a new game; this time White's clock runs out.
  const hadBlack = black;
  for (const p of [a, b]) await p.getByRole("button", { name: "Play again" }).click();
  await inGame([a, b]);
  await waitForPlay(a, b);
  ({ white, black } = await bySide(a, b));
  // Colors in turn (Nov 25): who had Black in the first game has White now.
  expect(white).toBe(hadBlack);
  await tapMove(white, "d2d4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "d7d5");
  // White doesn't move: 6 s later the flag falls (Black has more than a lone king: a loss, not a draw).
  await expect(white.getByTestId("es-title")).toHaveText("Defeat", { timeout: 20_000 });
  await expect(white.getByTestId("es-line")).toHaveText("You ran out of time.");
  await expect(black.getByTestId("es-line")).toHaveText(/ ran out of time\.$/);
  for (const p of [white, black]) await expect(p.getByTestId("es-now-rp")).toHaveText("2 of 5 placement games", { timeout: 15_000 });
});

test("every change is drawn, even in the same millisecond as the last draw (the clock held still from the last move): the result, then the rank", { tag: "@phone-only" }, async ({ browser }) => {
  // (The game screen once redrew by setting the time as its state, and Preact skips a state set to the value it holds: a
  // change in the same millisecond as the clocks' last tick wasn't drawn, and "Updating your rank…" stayed up for good.
  // A held clock makes every change land in the same millisecond. docs/decisions/2026-10-28-two-flaky-tests.md.)
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Ann Still");
  const b = await player(browser, "Bo Still");
  await meet(a, b, poolName(), "&clock=6");
  await waitForPlay(a, b);
  const { white, black } = await bySide(a, b);
  await tapMove(white, "e2e4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "e7e5");
  await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
  for (const p of [white, black]) await p.clock.setFixedTime(await p.evaluate(() => Date.now()));
  await resign(white);
  await expect(black.getByTestId("es-title")).toHaveText("Victory!", { timeout: 15_000 });
  await expect(white.getByTestId("es-line")).toHaveText("You resigned.");
  for (const p of [white, black]) await expect(p.getByTestId("es-now-rp")).toHaveText("1 of 5 placement games", { timeout: 15_000 });
});

test("a first move that never comes: the game is aborted, a dodge for the one who didn't move (L1), nothing for the other", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Ann Abort");
  const b = await player(browser, "Bo Abort");
  await meet(a, b, poolName());
  await waitForPlay(a, b);
  const { white, black } = await bySide(a, b);
  // (Nothing shifts, Dec 17: the footer and the chat keep their boxes when it's called off; the card is over the board.)
  const boxes = (p: Page) => p.evaluate(() => [".play-footer.dv-panel", ".dv-chat"].map((q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  const before = await boxes(white);
  // White never moves: 20 s later it's called off.
  await expect(white.locator(".dv-result-title")).toHaveText("Game aborted", { timeout: 35_000 });
  expect(await boxes(white), "the footer and the chat where they were").toEqual(before);
  const card = (await white.locator(".dv-result").boundingBox())!;
  const sq = (await white.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  expect(card.y >= sq.y && card.y + card.height <= sq.y + sq.height, "the result over the board").toBe(true);
  await expect(white.getByRole("button", { name: "Offer a draw" })).toBeDisabled();
  await expect(white.locator(".dv-result-why")).toHaveText("Your first move didn't come in time.");
  await expect(black.locator(".dv-result-why")).toHaveText(/'s first move didn't come in time\. No rank change\.$/);
  // (In placements there are no rank points to take: the dodge only goes on the record.)
  await expect(white.locator(".dv-result-rank")).toHaveText("Left before it started", { timeout: 15_000 });
  await expect(black.locator(".dv-result-rank")).toHaveCount(0);
  expect((await record(white)).games).toBe(0);
  expect((await record(black)).games).toBe(0);
  expect(await leavesOf(white)).toMatchObject({ marks: 1, dodged: { rp: 0 } });
  expect(await leavesOf(black)).toMatchObject({ marks: 0, dodged: null });
});

test("a tap already on its way as the game ends never presses the result's buttons (Dec 31): a first move as the other player leaves, and the Resign question as they resign", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const a = await player(browser, "Ann Tap");
  const b = await player(browser, "Bob Tap");
  // (The key phone's height: there Play again lands right where the question's buttons were.)
  await a.setViewportSize({ width: 390, height: 844 });
  /** A tap at this place the moment the result's buttons are on the page, and what's under it then. */
  const tapAsItEnds = (at: { x: number; y: number }) =>
    a.evaluate(({ x, y }) => {
      const w = window as unknown as { __tapped: string | null };
      w.__tapped = null;
      const look = () => {
        if (!document.querySelector(".dv-result-actions")) return void requestAnimationFrame(look);
        const on = document.elementFromPoint(x, y)?.closest("button") ?? null;
        on?.click();
        w.__tapped = on?.textContent ?? "";
      };
      look();
    }, at);
  const tapped = () => a.evaluate(() => (window as unknown as { __tapped: string | null }).__tapped);
  type Duel = { duel: { snapshot(): { phase: string; moves: string[] }; resign(): void } };
  const inPlay = async (moves: number) => {
    for (const p of [a, b]) await expect.poll(() => p.evaluate(() => { const s = (window as unknown as Duel).duel.snapshot(); return `${s.phase} ${s.moves.length}`; }), { timeout: 30_000 }).toBe(`play ${moves}`);
  };

  // Called off before the first moves: its card comes up over the middle of the board, a button over the square a first move goes to.
  await meet(a, b, poolName(), "&clock=300");
  await inPlay(0);
  await tapAsItEnds(await squareAt(a, (await sideOf(a)) === "w" ? "e4" : "d5"));
  await b.evaluate(() => (window as unknown as Duel).duel.resign());
  await expect.poll(tapped).toMatch(/^(Play again|Home)$/);
  await a.waitForTimeout(300);
  await expect(a.locator(".dv-result-over")).toContainText("Bob Tap left before the first moves.");

  // The Resign question open as they resign: it closes by itself, Play again where its buttons were.
  await meet(a, b, poolName(), "&clock=300");
  await inPlay(0);
  const { white, black } = await bySide(a, b);
  await tapMove(white, "e2e4");
  await inPlay(1);
  await tapMove(black, "e7e5");
  await inPlay(2);
  await a.getByRole("button", { name: "Match options" }).click();
  await a.locator(".mm-panel").getByRole("button", { name: "Resign" }).click();
  const yes = a.getByRole("alertdialog").getByRole("button", { name: "Resign", exact: true });
  const box = (await yes.boundingBox())!;
  await tapAsItEnds({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await b.evaluate(() => (window as unknown as Duel).duel.resign());
  await expect.poll(tapped).toBe("Play again");
  await a.waitForTimeout(300);
  await expect(a.getByRole("heading", { name: "Victory!" })).toBeVisible();
  // A moment later it's a button like any other.
  await a.getByRole("button", { name: "Play again", exact: true }).click();
  await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
});

test("a reload mid-game comes back to the same game, its clocks running; a declined offer, then a draw both agree to", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Draw");
  const b = await player(browser, "Bo Draw");
  await meet(a, b, poolName());
  await waitForPlay(a, b);
  const { white, black } = await bySide(a, b);
  await tapMove(white, "e2e4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "e7e5");
  await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
  // White reloads (its address is the game's: /1v1/CODE): the same game, both moves, White's clock running down.
  const code = await white.evaluate(() => location.pathname);
  expect(code).toMatch(/^\/1v1\/[A-Z2-9]{5}$/);
  const clock = () => white.locator(".dv-strip.dv-you .dv-clock").textContent();
  await white.reload();
  await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 20_000 });
  expect(await white.evaluate(() => location.pathname)).toBe(code);
  expect(await white.evaluate(() => (window as unknown as { duel: { snapshot(): { moves: string[]; running: boolean } } }).duel.snapshot())).toMatchObject({ moves: ["e2e4", "e7e5"], running: true });
  const t1 = await clock();
  await expect.poll(clock, { timeout: 5_000 }).not.toBe(t1);
  // White offers a draw; Black declines: White is told so in the offer's place until White's next move (Dec 2); then White can't
  // offer again yet.
  await white.getByRole("button", { name: "Offer a draw" }).click();
  await expect(white.locator(".dv-draw-sent")).toHaveText("Draw offered");
  const nameOf = (p: Page) => (p === a ? "Ann Draw" : "Bo Draw");
  await expect(black.locator(".dv-draw")).toContainText(`${nameOf(white)} offers a draw`);
  await black.locator(".dv-draw").getByRole("button", { name: "Decline" }).click();
  await expect(white.locator(".dv-draw-sent")).toHaveText(`${nameOf(black)} declined the draw`);
  // Black offers, after a move each; White accepts: a draw, both told why.
  await tapMove(white, "g1f3");
  await expect(white.locator(".dv-draw-sent")).toHaveCount(0);
  await expect(white.getByRole("button", { name: "Offer a draw" })).toBeDisabled();
  await expect(black.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
  await black.getByRole("button", { name: "Offer a draw" }).click();
  await expect(white.locator(".dv-draw")).toContainText(`${nameOf(black)} offers a draw`);
  await white.locator(".dv-draw").getByRole("button", { name: "Accept" }).click();
  for (const p of [white, black]) {
    await expect(p.getByTestId("es-title")).toHaveText("A draw");
    await expect(p.getByTestId("es-line")).toHaveText("Draw agreed.");
    await expect(p.getByTestId("es-now-rp")).toHaveText("1 of 5 placement games", { timeout: 15_000 });
  }
  expect(await record(white)).toMatchObject({ games: 1, draws: 1 });
});

/** How many of a name's letters are in its box: one cut to a letter would still have the size asked of it. */
const lettersSeen = (p: Page, names: string) =>
  p.evaluate((names) => {
    return [...document.querySelectorAll<HTMLElement>(names)].map((name) => {
      const text = document.createTreeWalker(name, NodeFilter.SHOW_TEXT).nextNode() as Text;
      const range = document.createRange();
      range.setStart(text, 0);
      const end = name.getBoundingClientRect().right + 0.5;
      return [...text.data].filter((_, i) => (range.setEnd(text, i + 1), range.getBoundingClientRect().right <= end)).length;
    });
  }, names);

/** The line in your strip on a computer (Dec 22, the layout audit's 70): its seconds were cut first, and with a long name so was the vote's line. */
test("the line beside your clock is whole in every computer window, from the vote to the second move, for both players, 16-letter names beside it whole too but at 1280 × 600", async ({ browser }) => {
  test.skip(!isComputer(), "a computer only: a phone has its own row for it");
  test.setTimeout(3 * 60_000);
  const windows = [[900, 700], [1280, 600], [1366, 768], [1536, 730], [1920, 1080]] as const;
  const a = await player(browser, "Maximilian Wolfe");
  const b = await player(browser, "Bartholomew Fox1");
  await meet(a, b, poolName());
  const whole = async (says: RegExp, ...pages: Page[]) => {
    for (const [width, height] of windows)
      await Promise.all(
        pages.map(async (p) => {
          await p.setViewportSize({ width, height });
          await expect(p.locator(".dv-chip")).toHaveText(says);
          // (A name's size is fitted again once a resize settles, 200 ms: Fit.tsx.)
          await expect(async () => {
            const g = await p.evaluate(() => {
              const chip = document.querySelector<HTMLElement>(".dv-chip")!;
              const name = document.querySelector<HTMLElement>(".dv-you .dv-name")!;
              const over = (e: HTMLElement) => e.scrollWidth - e.clientWidth;
              const px = (e: HTMLElement) => parseFloat(getComputedStyle(e).fontSize);
              // (To the fraction of a pixel: a name that little too wide already ends in "…".)
              const words = document.createRange();
              words.selectNodeContents(name);
              return { words: chip.textContent, over: over(chip), px: px(chip), name: words.getBoundingClientRect().width - name.getBoundingClientRect().width, namePx: px(name) };
            });
            expect(g.over, `${width} × ${height}: "${g.words}" cut`).toBeLessThanOrEqual(0);
            expect(g.px, `${width} × ${height}: its size`).toBeGreaterThanOrEqual(11);
            // (1280 × 600, no key size: the pieces taken have the room, and the name ends in "…"; Eric, Dec 30.)
            if (height > 600) expect(g.name, `${width} × ${height}: the name beside "${g.words}" cut`).toBeLessThan(0.02);
            else expect((await lettersSeen(p, ".dv-you .dv-name"))[0], `${width} × ${height}: letters of the name shown`).toBeGreaterThanOrEqual(12);
            expect(g.namePx, `${width} × ${height}: the name's size`).toBeGreaterThanOrEqual(11);
          }).toPass({ timeout: 3_000 });
        }),
      );
  };
  // b's rank drawn as the longest one (new players are in their placements): the name beside it gets smaller words where it must.
  await expect(b.locator(".dv-you .dv-rank")).toBeVisible();
  await b.evaluate(() => {
    const pill = document.querySelector(".dv-you .dv-rank")!;
    pill.querySelector(".dv-rank-word")!.textContent = "";
    pill.lastChild!.textContent = "Transcendent";
    pill.insertAdjacentHTML("beforeend", '<span class="dv-rank-pts"> – 2200</span>');
  });
  await whole(/^Drag your pawn to vote$/, a, b);
  await waitForPlay(a, b);
  const { white, black } = await bySide(a, b);
  await Promise.all([whole(/^Your first move: \d+ s$/, white), whole(/^Their first move: \d+ s$/, black)]);
  // (The last window's size has just been set: on a slow machine the board was still moving as it was tapped, and no move was made. Dec 30.)
  await Promise.all([white, black].map((p) => settled(p, () => p.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())));
  await tapMove(white, "e2e4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "e7e5");
  await Promise.all([whole(/^Your move$/, white), whole(/^Their move$/, black)]);
});

/**
 * The end page has the moves' steps in your strip as well as the clock and the pieces (the review of Dec 30). They say "119 of 119 · 60. Qxf7#",
 * the whole sentence in their label (the director), in the room of the game's widest move: nothing beside them moves as you step.
 */
test("a computer's end page: 16-letter names beside a flag are whole in every computer window and language, after 7 moves, 81 and 119, and stay put as you step", async ({ browser }) => {
  test.skip(!isComputer(), "a computer only: a phone's end page has no strips");
  test.setTimeout(3 * 60_000);
  await Promise.all(
    ([[900, 700], [1366, 768], [1920, 1080]] as const).map(async ([width, height]) => {
      const p = await (await browser.newContext({ viewport: { width, height } })).newPage();
      const text = p.locator(".dv-steps-text");
      const whole = async (q: string, of: number, lang = "en") => {
        await p.goto(`/?scene=duel-win&long&flag${q}`);
        await p.evaluate((lang) => localStorage.setItem("brc.lang", lang), lang);
        await p.reload();
        await expect(text.locator("span").first()).toHaveText(new RegExp(`^${of}\\D+${of} · \\d+[.…] \\S+$`), { timeout: 30_000 });
        await p.evaluate(() => document.fonts.ready);
        expect(await lettersSeen(p, ".dv-strip .dv-name"), `${width} × ${height}, ${of} moves, ${lang}`).toEqual([16, 16]);
        // (One room for the words in every game and language, with the longest step of a game under 100 whole in it.)
        const [room, longest] = await text.evaluate((e) => {
          const words = e.firstElementChild!.textContent!.replace(/^\d+(\D+)\d+ · .*/, "82$182 · 41… gxh1=Q#");
          const room = e.getBoundingClientRect().width;
          const it = e.appendChild(Object.assign(document.createElement("span"), { textContent: words }));
          it.style.position = "absolute";
          const longest = it.getBoundingClientRect().width;
          it.remove();
          return [room, longest] as const;
        });
        expect(room, `${width} × ${height}, ${of} moves, ${lang}: the steps' room`).toBe(width === 900 ? 122 : 144);
        expect(longest, `${width} × ${height}, ${lang}: the longest step in it`).toBeLessThanOrEqual(room);
      };
      await whole("", 7);
      for (const lang of ["de", "ru", "es", "fr", "pt-BR"]) await whole("", 7, lang);
      await whole("", 7);
      await expect(text).toHaveAttribute("aria-label", "Move 7 of 7 · 4. Qxf7#");
      for (const lang of ["de", "ru", "es", "fr", "pt-BR"]) await whole("&turns=28", 119, lang);
      // Back through every step: your clock, the pieces' room, the arrows and the name stay where they are, and the name stays whole.
      for (const [q, of] of [["&finisher&king=corner", 81], ["&turns=28", 119]] as const) {
        await whole(q, of);
        const places = () => p.evaluate(() => [...document.querySelectorAll(".dv-you :is(.dv-name, .cap, .dv-clock, .nav-btn)")].map((e) => e.getBoundingClientRect()).flatMap((r) => [r.left, r.right]));
        const before = await places();
        expect(before).toHaveLength(10);
        for (let n = of - 1; n >= 1; n--) {
          await p.locator(".dv-steps .nav-btn").first().click();
          await expect(text.locator("span").first()).toHaveText(new RegExp(`^${n} of ${of} · `));
          const at = `${width} × ${height}, ${n} of ${of}`;
          for (const [k, x] of (await places()).entries()) expect(Math.abs(x - before[k]!), `${at}: moved`).toBeLessThan(0.1);
          expect(await lettersSeen(p, ".dv-you .dv-name"), at).toEqual([16]);
        }
      }
      await p.context().close();
    }),
  );
});

/**
 * A phone's strips (Dec 23, the layout audit's 74). Since Dec 30 (Eric) the pieces taken have their room beside the clock from the start: the
 * rank is its emblem alone, and the name gives way, smaller words down to 11 px and then "…".
 */
test("on a phone a 16-letter name beside a rank and a flag gives way to the pieces taken in both strips, for both players, before the game and in it: the rank its emblem alone, the name whole from 390 px, never under 11 px", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Maximilian Wolfe");
  const b = await player(browser, "Bartholomew Fox1");
  await meet(a, b, poolName());
  // Every strip's rank drawn as a given one, a flag after each name (new players are in their placements, and a test has no country).
  const ranked = (p: Page, tier: string) =>
    p.evaluate((tier) => {
      for (const strip of document.querySelectorAll(".dv-strip")) {
        const pill = strip.querySelector(".dv-rank")!;
        if (!pill.querySelector(".dv-rank-pts")) {
          pill.querySelector(".dv-rank-word")!.textContent = "";
          pill.insertAdjacentHTML("beforeend", '<span class="dv-rank-pts"> – 2200</span>');
        }
        pill.querySelector(".dv-rank-pts")!.previousSibling!.textContent = tier;
        if (!strip.querySelector(".dv-flag")) strip.querySelector(".dv-name")!.insertAdjacentHTML("afterend", '<span class="cf-flag dv-flag">🇺🇸</span>');
      }
    }, tier);
  // (With a flag too, a 16-letter name is whole from 390 px, and ends in "…" at 360.)
  const sizes = [[430, 932], [390, 844], [360, 640]] as const;
  const whole = async (when: string) => {
    for (const [width, height] of sizes)
      await Promise.all(
        [a, b].map(async (p) => {
          await ranked(p, "Transcendent");
          await p.setViewportSize({ width, height });
          await expect(async () => {
            const strips = await p.evaluate(() =>
              [...document.querySelectorAll<HTMLElement>(".dv-strip")].map((strip) => {
                const name = strip.querySelector<HTMLElement>(".dv-name")!;
                const clock = strip.querySelector<HTMLElement>(".dv-clock")!;
                const words = document.createRange();
                words.selectNodeContents(name);
                const end = strip.getBoundingClientRect().right;
                return {
                  name: name.textContent,
                  over: words.getBoundingClientRect().width - name.getBoundingClientRect().width,
                  px: parseFloat(getComputedStyle(name).fontSize),
                  tall: strip.getBoundingClientRect().height,
                  clock: Math.max(clock.scrollWidth - clock.clientWidth, clock.getBoundingClientRect().right - end),
                  rank: getComputedStyle(strip.querySelector(".dv-rank")!).display === "none" ? "" : strip.querySelector<HTMLElement>(".dv-rank")!.innerText.trim(),
                };
              }),
            );
            expect(strips.length, `${width} px, ${when}: both strips`).toBe(2);
            for (const n of await lettersSeen(p, ".dv-strip .dv-name")) expect(n, `${width} px, ${when}: letters of a name shown`).toBeGreaterThanOrEqual(width >= 390 ? 16 : 8);
            for (const s of strips) {
              const at = `${width} px, ${when}, "${s.name}" beside "${s.rank}"`;
              if (width >= 390) expect(s.over, `${at}: cut`).toBeLessThan(0.02);
              expect(s.px, `${at}: its size`).toBeGreaterThanOrEqual(11);
              expect(s.rank, `${at}: the rank's words`).toBe("");
              expect(s.tall, `${at}: the strip's height`).toBe(34);
              expect(s.clock, `${at}: the clock cut`).toBeLessThanOrEqual(0.5);
            }
          }).toPass({ timeout: 3_000 });
        }),
      );
  };
  for (const p of [a, b]) await expect(p.locator(".dv-you .dv-strip-emblem")).toBeVisible();
  await whole("the vote");
  await waitForPlay(a, b);
  await whole("the game");
});

/** Dec 24 (the layout audit's 120 and 121): names whole in the vote were cut once "10:00" showed, and an offer moved the chat 28 to 48 px. */
test("on a phone at Rapid the names keep one size from the vote to 9:59; a draw offer from a 16-letter name keeps the row's height and both buttons whole, and nothing under it moves; every phrase fits its tile in the start", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Maximilian Wolfe");
  const b = await player(browser, "Bartholomew King");
  await a.setViewportSize({ width: 390, height: 664 });
  await b.setViewportSize({ width: 360, height: 640 });
  await meet(a, b, poolName());
  const strips = (p: Page) =>
    p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".dv-strip")].map((strip) => {
        const name = strip.querySelector<HTMLElement>(".dv-name")!;
        const words = document.createRange();
        words.selectNodeContents(name);
        const box = name.getBoundingClientRect();
        return { name: name.textContent, px: getComputedStyle(name).fontSize, width: Math.round(box.width * 10) / 10, clock: Math.round(strip.querySelector(".dv-clock")!.getBoundingClientRect().width * 10) / 10, whole: words.getBoundingClientRect().width < box.width + 0.02 };
      }),
    );
  for (const p of [a, b]) await expect(p.locator(".dv-strip .dv-clock").first()).toHaveText("–:––");
  await a.evaluate(() => document.fonts.ready);
  const vote = [await strips(a), await strips(b)];
  // (With a browser's bars on screen the pieces taken have the room, and a 16-letter name ends in "…", from the vote on; Eric, Dec 30.)
  for (const s of vote.flat()) expect(parseFloat(s.px), `"${s.name}" in the vote`).toBeGreaterThanOrEqual(11);
  for (const [p, least] of [[a, 12], [b, 8]] as const) for (const n of await lettersSeen(p, ".dv-strip .dv-name")) expect(n, "letters of a name shown").toBeGreaterThanOrEqual(least);
  for (const p of [a, b]) await p.evaluate(() => (window as unknown as { duel: { pick(zone: string): void } }).duel.pick("rapid"));
  // Every phrase a player can pick, in a tile of the start: whole inside it on each phone, in letters 10% wider than this machine's (the
  // words are in the device's own font, wider on some).
  const phrases = CHAT_PACKS.filter((p) => p.kind === "phrases" && !p.retired).flatMap((p) => p.lines.map((l) => l.text));
  const tile = b.locator(".dv-sx-line").first();
  await expect(tile).toBeVisible();
  for (const [width, height] of [[320, 568], [390, 664], [440, 786], [360, 640]] as const) {
    await resizeDrawn(b, width, height);
    const out = await tile.evaluate((e, phrases) => {
      const was = e.textContent;
      e.style.letterSpacing = "0.06em";
      const run = phrases.filter((phrase) => {
        e.firstChild!.textContent = phrase;
        const words = document.createRange();
        words.selectNodeContents(e);
        const [w, t] = [words.getBoundingClientRect(), e.getBoundingClientRect()];
        return w.left < t.left || w.right > t.right || w.top < t.top || w.bottom > t.bottom || parseFloat(getComputedStyle(e).fontSize) < 8;
      });
      e.firstChild!.textContent = was;
      e.style.letterSpacing = "";
      return run;
    }, phrases);
    expect(out, `${width} px: phrases that run out of their tile`).toEqual([]);
  }
  await waitForPlay(a, b);
  for (const p of [a, b]) await expect(p.locator(".dv-strip .dv-clock").first()).toHaveText("10:00");
  expect([await strips(a), await strips(b)], "at 10:00, as in the vote").toEqual(vote);
  const { white, black } = await bySide(a, b);
  await tapMove(white, "e2e4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "e7e5");
  await expect(white.locator(".dv-you .dv-clock")).toHaveText(/^9:/, { timeout: 10_000 });
  expect([await strips(a), await strips(b)], "at 9:59, as in the vote").toEqual(vote);
  // The draw row, for the one who is asked, at each phone size: before the offer, with it (letters 10% wider, as in the tiles), and with
  // words as long as another language's.
  const rows = async (words?: string) => {
    const out = [];
    for (const [width, height] of [[440, 786], [390, 664], [360, 640], [320, 568]] as const) {
      await resizeDrawn(black, width, height);
      out.push(
        await black.evaluate((words) => {
          const said = document.querySelector<HTMLElement>(".dv-draw-words");
          if (said && words) said.textContent = words;
          if (said) said.style.letterSpacing = "0.06em";
          const slot = document.querySelector(".dv-draw-slot")!.getBoundingClientRect();
          const chat = document.querySelector(".dv-chat")!.getBoundingClientRect();
          const buttons = [...document.querySelectorAll<HTMLElement>(".dv-draw .btn")].map((e) => {
            const r = e.getBoundingClientRect();
            return r.top === slot.top && r.bottom === slot.bottom && r.width >= 60 && r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth;
          });
          return { boxes: { at: innerWidth, slot: [slot.top, slot.height], chat: [chat.top, chat.height] }, buttons, cut: said ? said.scrollHeight - said.clientHeight : 0 };
        }, words),
      );
    }
    return out;
  };
  const before = (await rows()).map((r) => r.boxes);
  await white.getByRole("button", { name: "Offer a draw" }).click();
  await expect(black.locator(".dv-draw-words")).toHaveText(/ offers a draw$/);
  const offer = await rows();
  expect(offer.map((r) => r.boxes), "the offer moves nothing").toEqual(before);
  for (const r of offer) expect([...r.buttons, r.cut], `${r.boxes.at} px: Accept, Decline and the words whole`).toEqual([true, true, 0]);
  const longer = await rows("Bartholomew King bietet dir in dieser Partie jetzt ein Remis an");
  expect(longer.map((r) => r.boxes), "longer words move nothing").toEqual(before);
  for (const r of longer) expect(r.buttons, `${r.boxes.at} px: both buttons whole beside longer words`).toEqual([true, true]);
});

/**
 * A dropped game socket (the Dec 17 playtest's F04: nothing said so, and a move made meanwhile looked played, its clock stopped and "… is
 * thinking", while the server still had that player to move, their clock running). Cut, the status line says "Reconnecting…" in its own
 * place (the board stays put); a move made meanwhile is drawn as waiting (its squares in the premove color), the turn and the running clock
 * still the player's; back, the move is played once and the other player gets it. Then silent (Dec 18): the socket stays open on both ends
 * with nothing getting through (a phone changing networks), which the browser can take minutes to notice; the heartbeat's ping goes
 * unanswered, so "Reconnecting…" shows within DUEL_LINK's pingEveryMs + deadAfterMs, and back, the other player's move is there.
 */
test("a dropped socket (F04): Reconnecting… in the status line, a move made meanwhile waits with its clock running, then it's played; a silent one too", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Cut");
  const b = await player(browser, "Bo Cut");
  const nameOf = (p: Page) => (p === a ? "Ann Cut" : "Bo Cut");
  // Each player's game socket goes through the test, so it can be cut and kept cut (a try while cut is closed at once), or go silent (its
  // messages no longer passed on, either way). The game object's pongs to the heartbeat are counted.
  const cut = new Set<Page>();
  const open = new Map<Page, { close(): Promise<void> }[]>();
  const routes = new Map<Page, object[]>();
  const silent = new Set<object>();
  const pongs = new Map<Page, number>();
  for (const p of [a, b]) {
    open.set(p, []);
    routes.set(p, []);
    await p.routeWebSocket(/\/api\/1v1\/game\/[A-Z2-9]{5}\/ws/, (ws) => {
      if (cut.has(p)) return void ws.close();
      const server = ws.connectToServer();
      ws.onMessage((m) => void (silent.has(ws) || server.send(m)));
      server.onMessage((m) => {
        if (m === DUEL_PONG) pongs.set(p, (pongs.get(p) ?? 0) + 1);
        if (!silent.has(ws)) ws.send(m);
      });
      open.get(p)!.push(ws, server);
      routes.get(p)!.push(ws);
    });
  }
  await meet(a, b, poolName());
  await waitForPlay(a, b);
  const { white, black } = await bySide(a, b);
  await tapMove(white, "e2e4");
  await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
  await tapMove(black, "e7e5");
  await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
  const game = (p: Page) => p.evaluate(() => (window as unknown as { duel: { snapshot(): { moves: string[]; running: boolean; pending?: { move: string }; reconnecting?: boolean } } }).duel.snapshot());
  const boardBox = () => white.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox();
  const board = await boardBox();
  // White's socket drops: said at once, the board where it was.
  cut.add(white);
  for (const s of open.get(white)!.splice(0)) await s.close().catch(() => undefined);
  await expect(white.locator(".dv-status")).toHaveText("Reconnecting…");
  await expect(white.locator(".dv-status")).toHaveClass(/dv-link/);
  expect(await boardBox()).toEqual(board);
  // A move while cut off: on the board as waiting; the server's game (and so the turn and White's clock, still running) unchanged.
  await tapMove(white, "g1f3");
  await expect(white.locator(".board-area square.premove")).toHaveCount(2);
  expect(await game(white)).toMatchObject({ moves: ["e2e4", "e7e5"], pending: { move: "g1f3" }, reconnecting: true, running: true });
  const clock = white.locator(".dv-strip.dv-you .dv-clock");
  await expect(clock).toHaveClass(/\bon\b/);
  const t1 = await clock.textContent();
  await expect.poll(() => clock.textContent(), { timeout: 5_000 }).not.toBe(t1);
  await expect(white.locator(".dv-status")).toHaveText("Reconnecting…");
  expect((await game(black)).moves).toEqual(["e2e4", "e7e5"]);
  // Back: the move played once, on both screens; nothing waiting, nothing said about the link, the board where it was.
  cut.delete(white);
  await expect(white.locator(".dv-status")).toHaveText(`${nameOf(black)} is thinking`, { timeout: 15_000 });
  await expect(white.locator(".board-area square.premove")).toHaveCount(0);
  await expect(black.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
  expect((await game(black)).moves).toEqual(["e2e4", "e7e5", "g1f3"]);
  const back = await game(white);
  expect(back).toMatchObject({ moves: ["e2e4", "e7e5", "g1f3"] });
  expect(back.pending).toBeUndefined();
  expect(back.reconnecting).toBeUndefined();
  expect(await boardBox()).toEqual(board);
  // The game object answers the heartbeat's ping itself (the runtime's auto-response).
  await expect.poll(() => pongs.get(white) ?? 0, { timeout: DUEL_LINK.pingEveryMs * 3 }).toBeGreaterThan(0);
  // Silent: White's socket open on both ends, nothing passed on (its tries again refused, so "Reconnecting…" stays to be seen). Black's
  // move never reaches White; the unanswered ping drops the socket.
  for (const r of routes.get(white)!.splice(0)) silent.add(r);
  cut.add(white);
  await tapMove(black, "b8c6");
  await expect(white.locator(".dv-status")).toHaveText("Reconnecting…", { timeout: DUEL_LINK.pingEveryMs + DUEL_LINK.deadAfterMs + 5_000 });
  expect(await boardBox()).toEqual(board);
  // Back: Black's move there, White to move.
  cut.delete(white);
  await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 15_000 });
  expect((await game(white)).moves).toEqual(["e2e4", "e7e5", "g1f3", "b8c6"]);
  expect(await boardBox()).toEqual(board);
});

test("Leave during the time-control vote: a dodge (L1): the confirm says so, the game is called off, home's note; the other loses nothing", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Ann Leave");
  const b = await player(browser, "Bo Leave");
  // (From the vote: should it close while the menu is open, it's still before the first moves, the same dodge.)
  await meet(a, b, poolName());
  await a.getByRole("button", { name: "Match options" }).click();
  await a.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Leave/ }).click();
  // The confirm's words: what leaving now costs (in placements, no rank points yet: it goes on the record).
  const confirm = a.getByRole("alertdialog");
  await expect(confirm).toContainText("The game is called off. Leaving before it starts goes on your record.");
  await confirm.getByRole("button", { name: "Leave" }).click();
  await expect(a.locator(".dv-result-title")).toHaveText("Game aborted");
  await expect(a.locator(".dv-result-why")).toHaveText("You left before the first moves.");
  await expect(a.locator(".dv-result-rank")).toHaveText("Left before it started", { timeout: 15_000 });
  await expect(b.locator(".dv-result-title")).toHaveText("Game aborted");
  await expect(b.locator(".dv-result-why")).toHaveText("Ann Leave left before the first moves. No rank change.");
  await expect(b.locator(".dv-result-rank")).toHaveCount(0);
  expect((await record(a)).games).toBe(0);
  expect((await record(b)).games).toBe(0);
  expect(await leavesOf(a)).toMatchObject({ marks: 1, dodged: { rp: 0 } });
  expect(await leavesOf(b)).toMatchObject({ marks: 0, dodged: null });
  // Home: the note at its top says it (dismissed with its X); the other player's home has none.
  await a.locator(".dv-result").getByRole("button", { name: "Home", exact: true }).click();
  const note = a.locator(".fd-notice");
  await expect(note).toHaveText(/You left before the game started/);
  await note.getByRole("button", { name: "Dismiss" }).click();
  await expect(note).toHaveCount(0);
  await b.locator(".dv-result").getByRole("button", { name: "Home", exact: true }).click();
  await expect(b.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(b.locator(".fd-notice")).toHaveCount(0);
});

test("the question to leave a 1 v 1 follows the game (Dec 22): opened in the vote and left open past both first moves, it says Resign and what that costs, from the gear and a computer's side menu", async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  for (const from of isComputer() ? (["side", "gear"] as const) : (["gear"] as const)) {
    const a = await player(browser, `Ann ${from}`);
    const b = await player(browser, `Bo ${from}`);
    await meet(a, b, poolName());
    if (from === "side") await a.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings" }).click();
    else {
      await a.getByRole("button", { name: "Match options" }).click();
      await a.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Leave/ }).click();
    }
    const ask = a.getByRole("alertdialog");
    await expect(ask, from).toContainText("Leave the match? The game is called off. Leaving before it starts goes on your record.");
    // Both first moves, the question still open.
    const { white, black } = await bySide(a, b);
    await waitForPlay(white, black);
    for (const [p, move, n] of [[white, "e2e4", 1], [black, "e7e5", 2]] as const) {
      await p.evaluate((m) => (window as any).duel.move(m), move);
      for (const q of [white, black]) await expect.poll(() => q.evaluate(() => (window as any).duel.snapshot().moves.length)).toBe(n);
    }
    await expect(ask, from).toContainText("Resign? It counts as a loss, and resigning this early goes on your record.");
    await ask.getByRole("button", { name: "Resign" }).click();
    if (from === "side") await expect(a.locator(".fd-root.fd-on-settings"), "the page it asked for").toBeVisible({ timeout: 15_000 });
    await expect(b.getByText(`Ann ${from} resigned.`)).toBeVisible({ timeout: 15_000 });
    // What it records is a resign's: a loss for one, a win for the other.
    await expect.poll(async () => { const r = await record(a); return [r.games, r.losses]; }).toEqual([1, 1]);
    await expect.poll(async () => { const r = await record(b); return [r.games, r.wins]; }).toEqual([1, 1]);
    for (const p of [a, b]) await p.context().close();
  }
});

test("Challenge on the opponent's profile is greyed while the 1 v 1 is on, and works once it's over (Dec 23: it put you in a new lobby, your clock running)", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Busy");
  const b = await player(browser, "Bo Busy");
  await meet(a, b, poolName());
  const code = new URL(a.url()).pathname;
  const profile = a.locator(".fd-overlay");
  const challenge = profile.getByRole("button", { name: "Challenge" });
  const open = async () => {
    await a.locator(".dv-name.player-name", { hasText: "Bo Busy" }).first().click();
    await expect(profile.getByRole("button", { name: "Add Friend" })).toBeEnabled();
  };
  await open();
  await expect(challenge).toBeDisabled();
  await profile.getByRole("button", { name: "Back" }).first().click();
  await expect(profile).toHaveCount(0);
  await inGame([a, b]);
  expect(new URL(a.url()).pathname).toBe(code);
  await b.evaluate(() => (window as any).duel.resign());
  await expect(a.locator(".dv-result")).toBeVisible({ timeout: 15_000 });
  await open();
  await expect(challenge).toBeEnabled();
});

test("Cancel, then PLAY again at once (Dec 23): the canceled search's late answer never ends the new one's game", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Again");
  const b = await player(browser, "Bo Again");
  const pool = poolName();
  for (const p of [a, b]) await p.goto(`/?nolanding&debug&pool=${pool}`);
  // The first search's answer comes only once the second has its game.
  let late = () => {};
  const held = new Promise<void>((r) => (late = r));
  let asks = 0;
  await a.route("**/api/1v1/play*", async (route) => {
    const first = asks++ === 0;
    const res = await route.fetch();
    if (first) await held;
    await route.fulfill({ response: res }).catch(() => undefined);
  });
  // (PLAY is the picked mode's; the pick stays after Cancel.)
  for (const p of [a, b]) await p.getByRole("radio", { name: /^1 v 1/ }).click();
  const play = (p: Page) => p.getByRole("button", { name: "PLAY", exact: true }).click({ timeout: 10_000 });
  await play(a);
  await expect.poll(() => asks).toBe(1);
  await a.getByRole("button", { name: "Cancel" }).click();
  await play(a);
  await expect.poll(() => asks).toBeGreaterThan(1);
  await play(b);
  await inGame([a, b]);
  const canceled = a.waitForResponse("**/api/1v1/cancel*");
  late();
  await canceled;
  // (The server ends a game its player canceled at once: a second is plenty for both to hear it.)
  await a.waitForTimeout(1500);
  await inGame([a, b], 1000);
});

test("a computer's side menu on the versus screen asks first, as on the board (Dec 23)", async ({ browser }) => {
  test.skip(!isComputer(), "a computer's side menu");
  const a = await player(browser, "Ann versus");
  const b = await player(browser, "Bo versus");
  const pool = poolName();
  await a.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
  await b.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect.poll(() => a.evaluate(() => (window as any).duel?.snapshot().phase ?? null), { intervals: [20], timeout: 15_000 }).toBe("versus");
  await a.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings" }).click();
  const ask = a.getByRole("alertdialog");
  await expect(ask).toContainText("Leave the match? The game is called off. Leaving before it starts goes on your record.");
  await ask.getByRole("button", { name: "Leave" }).click();
  await expect(a.locator(".fd-root.fd-on-settings"), "the page it asked for").toBeVisible({ timeout: 15_000 });
  await expect(b.locator(".dv-result-why")).toHaveText("Ann versus left before the first moves. No rank change.");
  for (const p of [a, b]) await p.context().close();
});

test("the versus screen's side menu (Dec 23): every entry asks, the browser's Back moves nothing, and the question left open goes on through the vote into play", async ({ browser }) => {
  test.skip(!isComputer(), "a computer's side menu");
  test.setTimeout(120_000);
  const a = await player(browser, "Ann menu");
  const b = await player(browser, "Bo menu");
  const pool = poolName();
  // (By way of the Handbook, so Back has a page of ours to go to.)
  await a.goto(`/?nolanding&debug&pool=${pool}`);
  const menu = a.getByRole("navigation", { name: "Menu" });
  await menu.getByRole("button", { name: "Handbook" }).click();
  await menu.getByRole("button", { name: "HunChess home" }).click();
  await pickMode(a, "1 v 1");
  await a.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
  await b.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect.poll(() => a.evaluate(() => (window as any).duel?.snapshot().phase ?? null), { intervals: [20], timeout: 15_000 }).toBe("versus");
  // (All in the page: the versus moment lasts 2.5 seconds.)
  const seen = await a.evaluate(async () => {
    const till = async (is: () => boolean) => {
      for (let i = 0; i < 40 && !is(); i++) await new Promise((r) => setTimeout(r, 10));
      return is();
    };
    const phase = () => (window as any).duel?.snapshot().phase ?? null;
    const question = () => document.querySelector('[role="alertdialog"]');
    const entries = () => [...document.querySelectorAll<HTMLButtonElement>("nav.fd-side button")];
    const silent: string[] = [];
    const names = entries().map((e) => e.getAttribute("aria-label") ?? e.textContent!.trim());
    for (const [i, name] of names.entries()) {
      entries()[i]!.click();
      if (!(await till(() => !!question()))) silent.push(name);
      [...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')].find((x) => /Cancel|Stay|Keep/.test(x.textContent!))?.click();
      await till(() => !question());
    }
    history.back();
    await new Promise((r) => setTimeout(r, 120));
    const afterBack = { game: phase(), page: !!document.querySelector(".fd-root.fd-on-handbook") };
    entries().at(-1)!.click();
    await till(() => !!question());
    return { names, silent, afterBack, left: phase() };
  });
  expect(seen.names.length, seen.names.join(", ")).toBeGreaterThan(9);
  expect(seen).toMatchObject({ silent: [], afterBack: { game: "versus", page: false }, left: "versus" });
  // Left open: the vote comes, then play, with that moment's words.
  const ask = a.getByRole("alertdialog");
  await expect.poll(() => a.evaluate(() => (window as any).duel.snapshot().phase)).toBe("vote");
  await expect(ask).toContainText("Leave the match? The game is called off. Leaving before it starts goes on your record.");
  const { white, black } = await bySide(a, b);
  await waitForPlay(white, black);
  for (const [p, move, n] of [[white, "e2e4", 1], [black, "e7e5", 2]] as const) {
    await p.evaluate((m) => (window as any).duel.move(m), move);
    for (const q of [white, black]) await expect.poll(() => q.evaluate(() => (window as any).duel.snapshot().moves.length)).toBe(n);
  }
  await expect(ask).toContainText("Resign? It counts as a loss, and resigning this early goes on your record.");
  for (const p of [a, b]) await p.context().close();
});

/** A move by two taps on the search's puzzle board, from the side the puzzle gives you (a promotion: a queen). */
async function tapPuzzle(page: Page, uci: string) {
  const box = (await page.locator(`.dv-pz-board ${BOARD_SEL.squares}`).boundingBox())!;
  const white = (await page.locator(".dv-pz").getAttribute("data-you")) === "w";
  const at = (sq: string) => {
    const col = white ? sq.charCodeAt(0) - 97 : 104 - sq.charCodeAt(0);
    const row = white ? 8 - Number(sq[1]) : Number(sq[1]) - 1;
    return { x: box.x + ((col + 0.5) * box.width) / 8, y: box.y + ((row + 0.5) * box.height) / 8 };
  };
  const [from, to] = [at(uci.slice(0, 2)), at(uci.slice(2, 4))];
  await page.mouse.click(from.x, from.y);
  await page.mouse.click(to.x, to.y);
  if (uci.length === 5) await page.locator(".promo").getByRole("button", { name: "Queen" }).click();
}

test("nobody to play (Dec 17): the row of four, a puzzle on the board (a wrong move taken back, Retry, solved, the next one), Expanding the search, Cancel, and a random boss fight while you wait, the search still running", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await player(browser, "Ann Alone");
  await puzzlesOn(a);
  const pool = poolName();
  // (`fewAfter=2`: the search widens after 2 s instead of 45.)
  await a.goto(`/1v1?nolanding&debug&pool=${pool}&fewAfter=2`);
  const search = a.locator(".dv-search");
  await expect(search.locator(".dv-st-finding")).toHaveText("Finding opponent…");
  // One row of buttons (Eric, Dec 17): Back, Inventory, Random boss fight, Cancel; the old box is gone.
  await expect(a.locator(".dv-wait-row .btn")).toHaveText(["‹ Back", "Inventory", "Random boss fight", "Cancel"]);
  await expect(a.locator(".dv-few")).toHaveCount(0);
  // The puzzle: the other side's first move plays itself, then it's yours.
  const pz = a.locator(".dv-pz");
  await expect(pz).toHaveAttribute("data-ply", "1", { timeout: 10_000 });
  const id = (await pz.getAttribute("data-puzzle"))!;
  const line = PUZZLES.find((p) => p.id === id)!.moves.split(" ");
  const boxes = async () => Promise.all([".dv-st-you .dv-st-spot", ".dv-pz-board", ".dv-wait-row"].map((sel) => a.locator(sel).boundingBox()));
  const before = await boxes();
  // The search widens by itself: the line says so, and nothing moves.
  await expect(search.locator(".dv-st-finding")).toHaveText("Expanding the search…", { timeout: 10_000 });
  (await boxes()).forEach((b, i) => expectSameBoxes(b, before[i]!));
  // A wrong move: red on its square, then taken back; still your move in the same puzzle.
  const fen = applyMove(PUZZLES.find((p) => p.id === id)!.fen, line[0]!);
  const wrong = legalMoves(fen).find((m) => m !== line[1] && m.length === 4 && !(inCheck(applyMove(fen, m)) && legalMoves(applyMove(fen, m)).length === 0))!;
  await tapPuzzle(a, wrong);
  await expect(a.locator(".dv-pz-board square.ls-blunder")).toHaveCount(1);
  await expect(a.locator(".dv-pz-board square.ls-blunder")).toHaveCount(0);
  await expect(pz).toHaveAttribute("data-ply", "1");
  // Retry: the same puzzle from its start (its first move again).
  await a.getByRole("button", { name: "Retry" }).click();
  await expect(pz).toHaveAttribute("data-ply", "0");
  await expect(pz).toHaveAttribute("data-ply", "1");
  await expect(pz).toHaveAttribute("data-puzzle", id);
  // The right moves, the replies playing themselves: solved, a word in the board's middle, then the next puzzle.
  for (let i = 1; i < line.length; i += 2) {
    await expect(pz).toHaveAttribute("data-ply", String(i));
    await tapPuzzle(a, line[i]!);
  }
  await expect(a.locator(".dv-pz-solved")).toHaveText(new RegExp(`^(${SEARCH_PUZZLES.solvedWords.join("|")})$`));
  (await boxes()).forEach((b, i) => expectSameBoxes(b, before[i]!));
  await expect(pz).not.toHaveAttribute("data-puzzle", id, { timeout: 10_000 });
  await expect(a.locator(".dv-pz-solved")).toHaveCount(0);
  expect(await a.evaluate(() => localStorage.getItem("hunchess.searchPuzzles.solved"))).toContain(id);
  // Cancel: home.
  await a.getByRole("button", { name: "Cancel" }).click();
  await expect(a.locator(".dv-search")).toHaveCount(0);
  await expect(a).toHaveURL(/\/(\?.*)?$/);
  // Again, and this time a random boss fight: a solo boss battle on this device, the search going on under it.
  await a.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await a.getByRole("button", { name: "Random boss fight" }).click();
  const matchPhase = () => a.evaluate(() => (window as unknown as { match?: { phase: { kind: string } } | null }).match?.phase.kind ?? "none").catch(() => "none");
  await expect.poll(matchPhase, { timeout: 60_000 }).not.toBe("none");
  await expect(a.locator(".screen.game")).toBeVisible();
  await expect(a.locator(".dv-stage")).toHaveCount(0);
  // Someone else searching now is found: the battle ends (nothing of it recorded) and Ann goes to that game.
  const b = await player(browser, "Bo Found");
  await b.goto(`/1v1?nolanding&pool=${pool}`);
  await expect(a.locator(".dv-st-them .dv-st-name")).toHaveText("Bo Found", { timeout: 30_000 });
  await expect(b.locator(".dv-st-them .dv-st-name")).toHaveText("Ann Alone", { timeout: 30_000 });
  // (The battle's screen gone: the versus moment is the stage's, no board yet.)
  await expect(a.locator(".screen.game")).toHaveCount(0);
});

test("Hide puzzles (Eric, Dec 26): the whole of it goes, the pawns as they'd be without it, saved to the account and in Auto chess too, no puzzle loading; Show puzzles brings it back, ten fast taps one change; an opponent arriving moves nothing; Retry off every square", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Hal Hider");
  const fetched: string[] = [];
  a.on("request", (r) => {
    if (/search-puzzles/.test(r.url())) fetched.push(r.url());
  });
  const pool = poolName();
  // (Shown by this device's own choice from before, which stays: Dec 30.)
  await a.evaluate(() => localStorage.setItem("brc.searchPuzzlesHidden", "0"));
  await a.goto(`/1v1?nolanding&pool=${pool}`);
  const pz = a.locator(".dv-pz");
  const hide = a.getByRole("checkbox", { name: "Hide puzzles" });
  const retry = a.getByRole("button", { name: "Retry" });
  await expect(pz).toHaveAttribute("data-ply", "1", { timeout: 10_000 });
  await expect(hide).toHaveAttribute("aria-checked", "false");
  const board = (await a.locator(".dv-pz-board").boundingBox())!;
  // Retry sits under the board, flush right; neither tap area covers a square (the corners nearest them are the board's own).
  const r = (await retry.boundingBox())!;
  expect(r.y).toBeGreaterThanOrEqual(board.y + board.height);
  expect(Math.abs(r.x + r.width - (board.x + board.width))).toBeLessThan(1);
  const sq = board.width / 8;
  for (const [x, y] of [[board.x + board.width - sq / 2, board.y + board.height - 2], [board.x + board.width - sq / 2, board.y + 2]]) {
    expect(await a.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest(".dv-pz-board"), [x, y])).toBe(true);
  }
  // Hidden: no board, head or Retry left, "Show puzzles" in the corner, and it's the account's.
  const saved = a.waitForResponse((res) => res.url().endsWith("/api/me/puzzles") && res.ok());
  await hide.click();
  await saved;
  await expect(pz).toHaveCount(0);
  await expect(hide).toHaveCount(0);
  const show = a.getByRole("button", { name: "Show puzzles" });
  await expect(show).toBeInViewport({ ratio: 1 });
  expect(await a.evaluate(async () => ((await (await fetch("/api/me")).json()) as { puzzlesHidden?: boolean }).puzzlesHidden)).toBe(true);
  // The account's on a device that never chose: still hidden, and the list is never fetched.
  await a.evaluate(() => localStorage.removeItem("brc.searchPuzzlesHidden"));
  await a.reload();
  await expect(show).toBeVisible();
  await expect.poll(() => a.evaluate(() => localStorage.getItem("brc.searchPuzzlesHidden"))).toBe("1");
  fetched.length = 0;
  await a.goto("/autochess?start");
  await expect(show).toBeVisible();
  await a.waitForTimeout(1000);
  await expect(pz).toHaveCount(0);
  expect(fetched).toEqual([]);
  // Ten fast taps show it once: one fetch, and a puzzle plays.
  await show.evaluate((el: HTMLElement) => {
    for (let i = 0; i < 10; i++) el.click();
  });
  await expect(pz).toHaveAttribute("data-ply", "1", { timeout: 10_000 });
  await expect(retry).toBeEnabled();
  expect(fetched).toHaveLength(1);
  // An opponent arriving with the puzzles hidden: your pawn and the row stay where they were, and still do as the save fails after that.
  await a.goto(`/1v1?nolanding&pool=${pool}`);
  let fail = () => {};
  await a.route("**/api/me/puzzles", async (r) => {
    await new Promise<void>((ok) => (fail = ok));
    await r.fulfill({ status: 500, json: { message: "Not saved." } });
  });
  await hide.click();
  await expect(show).toBeVisible();
  const places = () => Promise.all([".dv-st-you .dv-st-spot", ".dv-wait-row"].map((sel) => a.locator(sel).boundingBox()));
  const before = await places();
  const b = await player(browser, "Pia Pair");
  await b.goto(`/1v1?nolanding&pool=${pool}`);
  await expect(a.locator(".dv-versus")).toBeVisible({ timeout: 20_000 });
  (await places()).forEach((box, n) => expectSameBoxes(box, before[n]!));
  fail();
  await expect.poll(() => a.evaluate(() => localStorage.getItem("brc.searchPuzzlesHidden"))).toBe("0");
  await expect(a.locator(".dv-versus")).toBeVisible();
  (await places()).forEach((box, n) => expectSameBoxes(box, before[n]!));
});

test("puzzles are hidden until you ask (Eric, Dec 30): the first search offers them once, in 1 v 1 and in Auto chess; a tap elsewhere only closes the bubble, a tap on it shows them for the account", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const offerOf = (p: Page) => p.getByRole("button", { name: "Want puzzles while you wait? Tap here." });
  const a = await player(browser, "Nia New");
  const fetched: string[] = [];
  a.on("request", (r) => {
    if (/search-puzzles/.test(r.url())) fetched.push(r.url());
  });
  await a.goto(`/1v1?nolanding&pool=${poolName()}`);
  await expect(offerOf(a)).toBeInViewport({ ratio: 1 });
  await expect(a.locator(".dv-pz")).toHaveCount(0);
  // A tap anywhere closes it and still does what it's for (Focus mode's switch); the search goes on, and nothing is chosen.
  const focus = a.locator(".dv-stage").getByRole("switch");
  const was = await focus.isChecked();
  await focus.click();
  await expect(focus).toBeChecked({ checked: !was });
  await expect(offerOf(a)).toHaveCount(0);
  await expect(a.locator(".dv-st-finding")).toHaveText("Finding opponent…");
  // Never again for this account, in either search, and no puzzle loads.
  await a.getByRole("button", { name: "Cancel" }).click();
  await expect(a.locator(".dv-search")).toHaveCount(0);
  await a.goto(`/autochess?start&pool=${poolName()}`);
  await a.locator(".dv-wait-row").getByRole("button", { name: "Find a player" }).click();
  await expect(a.locator(".dv-st-them")).toContainText("Finding opponent…");
  await expect(a.getByRole("button", { name: "Show puzzles" })).toBeVisible();
  await a.waitForTimeout(1000);
  await expect(offerOf(a)).toHaveCount(0);
  expect(fetched).toEqual([]);
  expect(await a.evaluate(async () => ((await (await fetch("/api/me")).json()) as { puzzlesHidden?: boolean }).puzzlesHidden)).toBeUndefined();
  // Another player's first search is Auto chess's: not while choosing, only once searching. Canceled, it goes with the search.
  const b = await player(browser, "Ned New");
  await b.goto(`/autochess?start&pool=${poolName()}`);
  await expect(b.getByRole("button", { name: "Show puzzles" })).toBeVisible();
  await b.waitForTimeout(1000);
  await expect(offerOf(b)).toHaveCount(0);
  const saved = b.waitForResponse((res) => res.url().endsWith("/api/me/puzzles") && res.ok());
  await b.locator(".dv-wait-row").getByRole("button", { name: "Find a player" }).click();
  await offerOf(b).click();
  await saved;
  await expect(b.locator(".dv-pz")).toHaveAttribute("data-ply", "1", { timeout: 10_000 });
  await expect(offerOf(b)).toHaveCount(0);
  expect(await b.evaluate(async () => ((await (await fetch("/api/me")).json()) as { puzzlesHidden?: boolean }).puzzlesHidden)).toBe(false);
});

test("the first search's bubble (Eric, Dec 30) at every key size, both searches, light and dark: whole on screen, right over Show puzzles, over no word, button or figure, and nothing moves for it", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  await Promise.all(
    [true, false].map(async (mobile) => {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" })).newPage();
      for (const size of KEY_SIZES.filter((s) => s.mobile === mobile))
        for (const id of ["duel-search-offer", "autochess-search-offer"])
          for (const theme of ["light", "dark"]) {
            await page.setViewportSize({ width: size.width, height: size.height });
            await page.goto(`/?scene=${id}&theme=${theme}`);
            await expect(page.locator(".dv-pz-offer")).toBeVisible({ timeout: 20_000 });
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            const bad = await page.evaluate(() => {
              const out: string[] = [];
              const bubble = document.querySelector<HTMLElement>(".dv-pz-offer")!;
              const b = bubble.getBoundingClientRect();
              const show = document.querySelector(".dv-pz-show")!.getBoundingClientRect();
              if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) out.push(`off the screen: ${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)},${Math.round(b.bottom)}`);
              const arrow = b.right - 42;
              if (show.top - b.bottom < 4 || show.top - b.bottom > 14 || arrow < show.left || arrow > show.right) out.push("its arrow isn't on Show puzzles");
              if (bubble.scrollWidth > bubble.clientWidth) out.push("its words are cut");
              if (!bubble.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))) out.push("a tap goes through it");
              const covers = (r: DOMRect) => r.width > 0 && r.height > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
              // Every word, button and figure on the page (their pages' boxes don't count, only what's drawn).
              const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
              const range = document.createRange();
              for (let n = words.nextNode(); n; n = words.nextNode()) {
                if (!n.textContent!.trim() || bubble.contains(n) || !n.parentElement!.checkVisibility({ visibilityProperty: true })) continue;
                range.selectNodeContents(n);
                if ([...range.getClientRects()].some(covers)) out.push(`over "${n.textContent!.trim().slice(0, 30)}"`);
              }
              for (const e of document.querySelectorAll("button, a, input, .dv-st-spot, .dv-st-emblem, .dv-st-rank")) if (e !== bubble && covers(e.getBoundingClientRect())) out.push(`over ${e.className}`);
              const places = () => [...document.querySelectorAll(".dv-stage *")].filter((e) => !bubble.contains(e)).map((e) => Object.values(e.getBoundingClientRect().toJSON()).join());
              const d = document.documentElement;
              const before = [...places(), d.scrollHeight, d.scrollWidth].join("|");
              // (A tablet across is the laptop's page scaled, a pixel of rounding over.)
              if (d.scrollWidth > d.clientWidth + 1 || d.scrollHeight > d.clientHeight + 1) out.push("the page scrolls");
              bubble.remove();
              if ([...places(), d.scrollHeight, d.scrollWidth].join("|") !== before) out.push("something moves for it");
              return out;
            });
            expect(bad, `${id}, ${theme}, ${size.name} (${size.width} × ${size.height})`).toEqual([]);
          }
      await page.context().close();
    }),
  );
});

test("PLAY's search fits a computer (Dec 17): the row of four in view under the whole puzzle board at 1366 × 768, 1920 × 1080 and 1700 × 1280", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 1700, height: 1280 }]) {
    const page = await (await browser.newContext({ viewport })).newPage();
    players.push([`Fit ${viewport.width}`, page]);
    await named(page, `Fit ${viewport.width}`);
    await puzzlesOn(page);
    await page.goto(`/1v1?nolanding&pool=${poolName()}`);
    await expect(page.locator(".dv-wait-row .btn")).toHaveCount(4);
    await expect(page.locator(".dv-pz")).toHaveAttribute("data-ply", "1", { timeout: 10_000 });
    const bad = await page.evaluate(() => {
      const out: string[] = [];
      const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      for (const e of document.querySelectorAll(".dv-wait-row .btn, .dv-pz-head, .dv-pz-board, .dv-st-spot")) {
        const b = e.getBoundingClientRect();
        if (b.top < 0 || b.left < 0 || b.bottom > innerHeight + 0.5 || b.right > innerWidth + 0.5) out.push(`${e.className}: ${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)},${Math.round(b.bottom)}`);
      }
      if (r(".dv-pz-board").bottom > r(".dv-wait-row").top) out.push("the board runs into the row");
      if (r(".dv-st-you .dv-st-id").bottom > r(".dv-pz-head").top) out.push("the name runs into the puzzle");
      const d = document.documentElement;
      if (d.scrollHeight > d.clientHeight || d.scrollWidth > d.clientWidth) out.push("the page scrolls");
      return out;
    });
    expect(bad, `${viewport.width} × ${viewport.height}`).toEqual([]);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.context().close();
  }
});

// ---------------- The stage: the search and the versus moment (docs/areas/ranked.md, "The stage") ----------------

/** The stage's boxes: each side's spot (pawn and platform), and how far the page scrolls each way. */
const stageBoxes = (page: Page) =>
  page.evaluate(() => {
    const box = (sel: string) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null;
    };
    const d = document.documentElement;
    return { you: box(".dv-st-you .dv-st-spot"), them: box(".dv-st-them .dv-st-spot"), sideways: d.scrollWidth - d.clientWidth, down: d.scrollHeight - d.clientHeight };
  });

test("the stage: your pawn on the left platform while searching; the opponent's pawn, name and rank arrive on the right, hold, then the board", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Ann Stage");
  const b = await player(browser, "Bo Stage");
  const pool = poolName();
  await a.goto(`/1v1?nolanding&pool=${pool}`);
  // Searching: your dressed pawn on the left platform, your name and rank under it; the right platform empty and
  // waiting, "Finding opponent…" under it.
  const stage = a.locator(".dv-stage");
  await expect(stage.locator(".dv-st-you .dv-st-pawn .avatar")).toBeVisible();
  await expect(stage.locator(".dv-st-you .dv-st-name")).toHaveText("Ann Stage");
  await expect(stage.locator(".dv-st-you .dv-st-rank")).toHaveText("Placement 0/5");
  await expect(stage.locator(".dv-st-them .dv-st-empty")).toBeVisible();
  await expect(stage.locator(".dv-st-them .dv-st-pawn")).toHaveCount(0);
  await expect(stage.locator(".dv-st-them")).toContainText("Finding opponent…");
  await expect(stage.getByRole("button", { name: "Cancel" })).toBeVisible();
  const before = await stageBoxes(a);
  // Left and right, level, a good part of the width (each pawn's box at least 30% of the screen on a phone; 40% until Dec 17, when the
  // puzzle board went under them and Eric had them move up and shrink as needed).
  const width = a.viewportSize()!.width;
  expect(before.you!.x + before.you!.w / 2).toBeLessThan(width / 2);
  expect(before.them!.x + before.them!.w / 2).toBeGreaterThan(width / 2);
  expectSameBoxes(before.you!.y, before.them!.y);
  if (!isComputer()) expect(before.you!.w).toBeGreaterThan(width * 0.3);
  expect(before.sideways).toBe(0);
  // (Your pawn's element, marked: the same one must still be there when the opponent arrives, never drawn again.)
  await a.locator(".dv-st-you .dv-st-pawn").evaluate((e) => e.setAttribute("data-kept", "1"));
  const spans = await watchSpans(a, { versus: { selector: ".dv-st-them .dv-st-name", text: /^Bo Stage$/ }, board: { selector: ".dv-vote" } });

  // Bo's page, watched from its first frame: himself on the left and Ann on the right (read after the fact, the versus moment, 2.5 s, was
  // once gone on a slow runner: main 3fba12e3, desktop; and on #1587's phone run his page never drew it, the search sent before the stage
  // had loaded: docs/decisions/2026-12-21-duel-search-after-stage.md).
  const bo = await watchSpans(b, { you: { selector: ".dv-st-you .dv-st-name", text: /^Bo Stage$/ }, them: { selector: ".dv-st-them .dv-st-name", text: /^Ann Stage$/ } }, { fromNextLoad: true });
  // (His search's answer waits until a frame has shown his own stage: Ann is there already, so on a slow page it could come before that
  // frame, and one frame then showed them both. Dec 30, #1927's run. Only the answer: the versus moment runs from his ask, as it does for a player.)
  await b.route("**/api/1v1/play**", async (route) => {
    const answer = await route.fetch();
    await expect.poll(async () => (await bo.spans()).you, { intervals: [20], timeout: 20_000 }).not.toBeNull();
    await route.fulfill({ response: answer });
  });
  await b.goto(`/1v1?nolanding&pool=${pool}`);
  // Found: Bo's pawn on the right platform, his name and rank under it, "VS" between; nothing else on the stage moved.
  await expect(stage.locator(".dv-st-them .dv-st-name")).toHaveText("Bo Stage", { timeout: 20_000 });
  await expect(stage.locator(".dv-st-them .dv-st-pawn .avatar")).toBeVisible();
  await expect(stage.locator(".dv-st-them .dv-st-rank")).toHaveText("Placement 0/5");
  await expect(stage.locator(".dv-st-vs")).toHaveText("VS");
  await expect(stage.locator(".dv-st-line")).toHaveText(/^You play (White|Black)$/);
  // (The search's row stays, greyed, so nothing moves: Dec 17. Read at once: the versus moment is 2.5 s.)
  const found = await stageBoxes(a);
  await expect(stage.getByRole("button", { name: "Cancel" })).toBeDisabled();
  expect(found).toEqual(before);
  await expect(a.locator('.dv-st-you .dv-st-pawn[data-kept="1"]')).toHaveCount(1);

  // It holds for the game's versus moment, then the board loads with the vote on it, and the stage is gone.
  await expect(a.locator(".dv-vote")).toBeVisible({ timeout: 10_000 });
  await expect(a.locator(".dv-stage")).toHaveCount(0);
  const s = await spans.spans();
  const held = s.versus!.last - s.versus!.first;
  expect(held).toBeGreaterThan(RANKED_1V1.versusMs - 1000);
  expect(held).toBeLessThan(RANKED_1V1.versusMs + 500);
  expect(s.board!.first).toBeGreaterThan(s.versus!.last);
  // Bo saw the same, from his side, for the whole versus moment too: his own search stage first, then Ann arriving on the right.
  await expect(b.locator(".dv-vote")).toBeVisible({ timeout: 10_000 });
  const his = await bo.spans();
  expect(his.you, "Bo's name on his stage").not.toBeNull();
  expect(his.them, "Ann's name on Bo's stage").not.toBeNull();
  expect(his.you!.first, "his search stage before she arrives").toBeLessThan(his.them!.first);
  expect(his.them!.last - his.them!.first, "the versus moment on Bo's page").toBeGreaterThan(RANKED_1V1.versusMs - 1000);
});

test("ranks in the game (Eric, Nov 25: \"the emblem next to everyone... click on someone's rank and then it shows the list of rankings\"): an emblem by both names, its box there in placements too; a tap opens Ranks with that rank marked; ✕ and Escape close it", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const a = await player(browser, "Ann Ranks");
  const b = await player(browser, "Bo Ranks");
  // Bo placed in Gold III (ladder 1000: Gold's 800, two divisions up, 40 RP); Ann still in placements.
  const bo = ((await (await b.request.get("/api/me")).json()) as { user: { id: string } }).user.id;
  await localSql(b, `INSERT OR REPLACE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, streak) VALUES ('${bo}', 1500, 80, 12, 7, 5, 0, 1000, 1, 0)`);
  // (The flags, Dec 6: Bo turned his off; Ann's is the country the local server gives every request, the United States.)
  await b.evaluate(() => fetch("/api/me/flag", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ show: false }) }));
  await meet(a, b, poolName());
  const strip = (who: "you" | "them") => a.locator(`.dv-strip.dv-${who}`);
  // Ann's flag right after her name and before her rank, on both pages; nothing of Bo's on either.
  for (const [page, who] of [[a, "you"], [b, "them"]] as const) {
    const ann = page.locator(`.dv-strip.dv-${who}`);
    await expect(ann.getByRole("img", { name: "United States" })).toHaveText("🇺🇸");
    const [name, flag, rank] = (await Promise.all([".dv-name", ".dv-flag", ".dv-rank-btn"].map(async (sel) => (await ann.locator(sel).boundingBox())!))) as [Box, Box, Box];
    expect(flag.x - (name.x + name.width), "one narrow space after the name").toBeGreaterThanOrEqual(0);
    expect(flag.x - (name.x + name.width)).toBeLessThanOrEqual(4);
    expect(rank.x).toBeGreaterThanOrEqual(flag.x + flag.width);
    await expect(page.locator(`.dv-strip.dv-${who === "you" ? "them" : "you"} .dv-flag`)).toHaveCount(0);
  }
  // (The black player's pawn beside the name has a light outline, on both pages: a plain black one can't be seen on the dark page.)
  for (const page of [a, b]) await expect(page.locator('.dv-strip[data-side="b"] .dv-strip-pawn .default-black')).toHaveCount(1);
  await expect(strip("them").locator(".dv-rank")).toHaveText("Gold III – 40");
  await expect(strip("them").locator(".dv-strip-emblem .re-box")).toHaveAttribute("data-emblem", "gold-d3");
  // (Placements: the emblem's box at its size, empty, as on the stage: nothing moves when a rank arrives.)
  await expect(strip("you").locator(".dv-strip-emblem .re-box")).not.toHaveAttribute("data-emblem", /./);
  for (const who of ["you", "them"] as const) {
    const box = (await strip(who).locator(".dv-strip-emblem").boundingBox())!;
    const s = (await strip(who).boundingBox())!;
    expectSameBoxes([box.width, box.height, s.height], [24, 24, 34]);
  }
  // Tap Bo's rank: every rank, the highest first, then Placement; Gold III marked with his name, in view.
  await strip("them").getByRole("button", { name: /^Bo Ranks: Gold III – 40/ }).click();
  const sheet = a.getByRole("dialog", { name: "Ranks" });
  await expect(sheet.locator(".rk-row")).toHaveCount(RANKED_1V1.tiers.length * RANKED_1V1.divisions + RANKED_1V1.topTiers.length + 1);
  await expect(sheet.locator(".rk-row").first()).toContainText("Transcendent");
  await expect(sheet.locator(".rk-row").last()).toContainText("Placement");
  const marked = sheet.locator('.rk-row[aria-current="true"]');
  await expect(marked).toHaveCount(1);
  await expect(marked).toContainText(/Gold III\s*≈ 1350–1390 Elo\s*Bo Ranks\s*960 RP/);
  // (Eric, Nov 27: a rough Elo by every rank; the top tiers from their floor.)
  await expect(sheet.locator(".rk-row").first()).toContainText("≈ 2400+ Elo");
  await expect(sheet).toContainText("Each rank's Elo is a rough approximation.");
  // (Only the list scrolls to it: the title and ✕ stay in view.)
  await expect(marked).toBeInViewport({ ratio: 1 });
  await expect(sheet.getByRole("heading", { name: "Ranks" })).toBeInViewport({ ratio: 1 });
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toHaveCount(0);
  // Your own: Placement marked. Escape closes it.
  await strip("you").getByRole("button", { name: /^You: Placement 0\/5/ }).click();
  await expect(sheet.locator('.rk-row[aria-current="true"]')).toContainText(/Placement\s*You/);
  await a.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  // A computer's side menu out of the game: its confirm, then the ladder at its own address (#1216: a page after a game kept "/").
  if (isComputer()) {
    await a.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Ladder", exact: true }).click();
    await a.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
    await expect(a.getByRole("heading", { name: "Ladder" })).toBeVisible();
    await expect(a).toHaveURL(/\/ladder\?/);
  }
});

test("Settings' 1 V 1 (Dec 6): Show my flag is on with the country you connected from; off grays Country and the server keeps it; a country picked stays", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/settings");
  const section = page.locator(".fd-section", { has: page.getByRole("heading", { name: "1 V 1", exact: true }) });
  const show = section.getByRole("switch", { name: /^Show my flag/ });
  const country = section.getByRole("combobox", { name: "Country" });
  const flagOf = () => page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.flag as { country: string | null; show: boolean }));
  await expect(show).toBeChecked();
  await expect(country).toHaveValue("US");
  await expect(country.locator("option:checked")).toHaveText("🇺🇸 United States");
  // (Each row's box in its section: the page may scroll as a switch is tapped.)
  const rows = () =>
    section.locator(".fd-toggle").evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        const s = e.parentElement!.getBoundingClientRect();
        return [r.x - s.x, r.y - s.y, r.width, r.height];
      }),
    );
  const before = await rows();
  // Show my flag, its Country row and Focus mode (Scoresheets, Dec 17).
  expect(before).toHaveLength(3);
  // Off: Country grays where it is (nothing hidden, nothing moves), and the server keeps it.
  await show.click();
  await expect(show).not.toBeChecked();
  await expect(country).toBeDisabled();
  await expect(section.locator(".fd-country")).toHaveClass(/disabled/);
  await expect.poll(flagOf).toEqual({ country: "US", show: false });
  expect(await rows()).toEqual(before);
  // On again, then another country: kept after a reload.
  await show.click();
  await expect(country).toBeEnabled();
  await country.selectOption("JP");
  await expect.poll(flagOf).toEqual({ country: "JP", show: true });
  await page.reload();
  await expect(section.getByRole("combobox", { name: "Country" })).toHaveValue("JP");
  await expect(section.getByRole("switch", { name: /^Show my flag/ })).toBeChecked();
});

test("the stage fits: 320, 360 and 390 px phones (a computer at 1280), the longest names and ranks, no sideways scroll", async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  // The widest a name (16 characters) and a rank can be ("Transcendent – 1199", with its emblem), for both players:
  // your own from the server's answer, the opponent's (and the game's timing, held in the versus moment) from the game's.
  const WIDE = "WWWWWWWWWWWWWWWW";
  const gm = rankView({ games: 40, ladder: RANKED_1V1.topFloor + 1199, place: 1 });
  expect(gm.label).toBe("Transcendent – 1199");
  const a = await player(browser, "Ann Fit");
  await puzzlesOn(a);
  const b = await player(browser, "Bo Fit");
  await a.route(/\/api\/me(\?|$)/, async (route) => {
    const res = await route.fetch();
    const me = await res.json();
    await route.fulfill({ response: res, json: { ...me, user: { ...me.user, name: WIDE }, ranked1v1: { ...me.ranked1v1, rank: gm } } });
  });
  await a.routeWebSocket(/\/api\/1v1\/game\/[A-Z2-9]{5}\/ws/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    let held = false;
    server.onMessage((m) => {
      if (held) return;
      // The 1 v 1 heartbeat's "pong" (Dec 18) isn't JSON: it goes to the page as it came.
      if (!String(m).startsWith("{")) return ws.send(m);
      const msg = JSON.parse(String(m));
      const g = msg.game;
      if (g?.players) for (const c of ["w", "b"]) g.players[c] = { ...g.players[c], name: WIDE, rank: gm };
      // The versus moment: kept on screen (the vote "opens" in 10 minutes; nothing after this reaches the page).
      if (g?.phase === "versus") {
        g.voteAt += 600_000;
        g.voteEndsAt += 600_000;
        held = true;
      }
      ws.send(JSON.stringify(msg));
    });
  });
  await a.reload();
  await expect(a.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const pool = poolName();
  const sizes = isComputer() ? [{ width: 1280, height: 800 }] : [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 664 }];
  /** Everything on the stage whole and in view at each size, nothing scrolling sideways or down. */
  const fits = async (what: string) => {
    for (const size of sizes) {
      await a.setViewportSize(size);
      await expect
        .poll(
          () =>
            a.evaluate(() => {
              const vw = document.documentElement.clientWidth;
              const vh = document.documentElement.clientHeight;
              const bad: string[] = [];
              const sel = ".dv-st-head h2, .dv-st-spot, .dv-st-emblem, .dv-st-name, .dv-st-rank, .dv-st-finding, .dv-st-vs, .dv-st-line, .dv-pz-head, .dv-pz-board, .dv-wait-row .btn";
              for (const e of document.querySelectorAll<HTMLElement>(sel)) {
                const r = e.getBoundingClientRect();
                const name = `${e.className} "${e.textContent?.slice(0, 20)}"`;
                if (r.left < -0.5 || r.right > vw + 0.5) bad.push(`${name}: sideways ${Math.round(r.left)}-${Math.round(r.right)} of ${vw}`);
                if (r.top < -0.5 || r.bottom > vh + 0.5) bad.push(`${name}: below ${Math.round(r.bottom)} of ${vh}`);
                if (e.scrollWidth > e.clientWidth + 1 && !e.classList.contains("dv-st-spot") && !e.classList.contains("re-box")) bad.push(`${name}: cut ${e.scrollWidth} > ${e.clientWidth}`);
              }
              // (Dec 23) Each emblem clear of its pawn's head, as on a 390 px phone: at least 0.18 of the pawn's box from its middle.
              for (const e of document.querySelectorAll(".dv-st-emblem")) {
                const r = e.getBoundingClientRect();
                const box = e.closest(".dv-st-spot")!.getBoundingClientRect();
                const mid = (box.left + box.right) / 2;
                const off = (e.closest(".dv-st-you") ? r.left - mid : mid - r.right) / box.width;
                if (off < 0.18) bad.push(`the emblem over the pawn's head: ${off.toFixed(3)} of its box from its middle`);
              }
              // The names, ranks and emblems never under "VS".
              const vs = document.querySelector(".dv-st-vs")?.getBoundingClientRect();
              if (vs)
                for (const e of document.querySelectorAll(".dv-st-name, .dv-st-rank, .dv-st-emblem")) {
                  const r = e.getBoundingClientRect();
                  if (r.left < vs.right && r.right > vs.left && r.top < vs.bottom && r.bottom > vs.top) bad.push(`"VS" over ${e.className}`);
                }
              const d = document.documentElement;
              if (d.scrollWidth > d.clientWidth) bad.push(`page scrolls sideways ${d.scrollWidth - d.clientWidth}`);
              if (d.scrollHeight > d.clientHeight) bad.push(`page scrolls down ${d.scrollHeight - d.clientHeight}`);
              return bad;
            }),
          { message: `${what} at ${size.width} px` },
        )
        .toEqual([]);
    }
  };
  // Searching, at "Expanding the search…" (after 1 s here), the puzzle and the row under it.
  await a.goto(`/1v1?nolanding&pool=${pool}&fewAfter=1`);
  await expect(a.locator(".dv-st-you .dv-st-name")).toHaveText(WIDE);
  await expect(a.locator(".dv-st-you .dv-st-rank")).toHaveText("Transcendent – 1199");
  await expect(a.locator(".dv-st-finding")).toHaveText("Expanding the search…", { timeout: 10_000 });
  await fits("searching");
  // Found (held in the versus moment): both pawns, names and ranks at their widest, VS between.
  await b.goto(`/1v1?nolanding&pool=${pool}`);
  await expect(a.locator(".dv-st-them .dv-st-name")).toHaveText(WIDE, { timeout: 20_000 });
  await fits("versus");
  // Reduced motion: nothing on the stage animates.
  await a.emulateMedia({ reducedMotion: "reduce" });
  const moving = await a.evaluate(() =>
    [...document.querySelectorAll(".dv-stage, .dv-stage *")].filter((e) => getComputedStyle(e).animationName !== "none").map((e) => e.className),
  );
  expect(moving).toEqual([]);
});

/**
 * Real screens (Nov 25; docs/decisions/2026-11-25-real-screens.md, 2026-11-25-end-screens-2.md; e2e/helpers.ts REAL_SCREENS): a ranked
 * game and its end page on a 1080p laptop at 125% (Eric's, 1536 × 730), at 150% (1280 × 600), a 768p laptop (1366 × 650) and a desktop
 * (1920 × 960), each at its own device scale. In play: nothing scrolls, the chat beside the board shows at least 120 px of messages. The
 * end page is the game's own screen with its right column swapped (Eric, Nov 25: "the chat box on the end game screen should not now
 * suddenly be to the left of the board when it's to the right during the game"): nothing scrolls either way, the board where it was and
 * the same size, the moves' stepper in your strip; the right column flush with the board (its top and foot the board's, Nov 25's frame),
 * holding the result ("Defeat" in view),
 * the placement card ("1 of 5 placement games", no RP slot over it), the quests in one line, Play again and Home stacked the column's
 * width, then the chat to the foot. The chat is the game's own (Dec 3: the typed field for everyone): for a player who may chat its
 * post-game lines ("GG", "Well played", "Thanks!", "Rematch?") are one tap away behind the field's quick chat button (the director, Dec 4);
 * a guest sees the same field greyed with why, and no lines. Ann is signed in with chat on and Bo is a guest, so each window checks both.
 * (Until Dec 3 both were guests, and a player who couldn't type saw the four lines as chips under the messages.)
 */
test("real screens (Nov 25): a ranked game and its end page on laptop 1536×730, 1280×600, 1366×650, desktop 1920×960 and a wide 2048×1152", async ({ browser }) => {
  test.skip(!isComputer(), "a computer only; it opens its own windows");
  test.setTimeout(10 * 60_000);
  // (The wide window, Dec 2: the panel beside the board scaled to it, the laptop's look, bigger: Eric, "size up everything to fit the height
  // of the board".)
  const screens: { name: string; width: number; height: number; scale: number }[] = [...REAL_SCREENS, { name: "wide 2048×1152", width: 2048, height: 1152, scale: 1 }];
  for (const s of screens) {
    const at = `the ${s.name}`;
    const open = async (name: string, guestReads = false) => {
      const page = await (await realScreenContext(browser, s)).newPage();
      players.push([name, page]);
      await named(page, name);
      // (A guest with chat on, on its device: it reads, and its field says why it can't send.)
      if (guestReads) await page.addInitScript(() => localStorage.setItem("brc.chatOn", "1"));
      await page.goto("/?nolanding");
      await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
      return page;
    };
    // Ann may chat (signed in, chat on); Bo is a guest.
    const a = await open(`Ann ${s.width}`);
    await chatTyper(a);
    const b = await open(`Bo ${s.width}`, true);
    await meet(a, b, poolName());
    await waitForPlay(a, b);
    const { white, black } = await bySide(a, b);
    await tapMove(white, "e2e4");
    await expect(black.locator(".dv-status")).toContainText("Your first move", { timeout: 10_000 });
    await tapMove(black, "e7e5");
    await expect(white.locator(".dv-status")).toHaveText("Your move", { timeout: 10_000 });
    const g = await realLayout(white);
    expect(g.scrollX, `${at}, in play: no scrolling across`).toBeLessThanOrEqual(0);
    expect(g.scrollY, `${at}, in play: no scrolling down`).toBeLessThanOrEqual(0);
    expect(g.cut, `${at}, in play: nothing cut off at the top`).toEqual([]);
    expect(g.feeds.length, `${at}, in play: the chat`).toBe(1);
    expect(g.feeds[0], `${at}, in play: the chat's messages`).toBeGreaterThanOrEqual(120);
    // The frame (Nov 25, mockup round 2): no title line, the board the window's height less the two strips (to its 8 device pixel step), the
    // panel's top and foot the board's, the gear level with the top strip, "Your move" in your strip.
    const f = await white.evaluate(() => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
      return { box: r(".dv-side > .dv-box"), gear: r(".dv-gear .mm-more"), top: r(".dv-strip.dv-them"), menu: r(".gm-frame > .fd-side"), chip: !!document.querySelector(".dv-strip.dv-you .dv-status"), title: document.querySelectorAll(".screen.game > .hud-row").length };
    });
    expect(f.title, `${at}, in play: no title line`).toBe(0);
    expect(s.height - 108 - g.board!.h, `${at}, in play: the board (${g.board!.h}) the window's height less 108`).toBeLessThan(8);
    // (Eric's column rule, Nov 25 round 2: every column on the board's top and bottom lines and the gaps either side of the board equal, ±1 px.
    // Were ±1.5 for the lines; the gaps were 55 and 70 at 1536 × 730.)
    expect(Math.abs(f.box.top - g.board!.y), `${at}, in play: the panel's top the board's`).toBeLessThanOrEqual(1);
    expect(Math.abs(f.box.bottom - g.board!.b), `${at}, in play: the panel's foot the board's`).toBeLessThanOrEqual(1);
    const gaps = { left: g.board!.x - f.menu.right, right: f.box.left - g.board!.r };
    expect(Math.abs(gaps.left - gaps.right), `${at}, in play: the gaps either side of the board equal (${gaps.left} v ${gaps.right})`).toBeLessThanOrEqual(1);
    expect(Math.abs(f.gear.top + f.gear.height / 2 - (f.top.top + f.top.height / 2)), `${at}, in play: the gear level with the top strip`).toBeLessThanOrEqual(1.5);
    expect(f.chip, `${at}, in play: "Your move" in your strip`).toBe(true);
    await resign(white);
    await expect(white.getByTestId("es-title")).toHaveText("Defeat");
    await expect(white.getByTestId("es-now-rp")).toHaveText("1 of 5 placement games", { timeout: 15_000 });
    await expect(white.getByTestId("es-quests")).toHaveText("Quests No quests this game.", { timeout: 10_000 });
    // (The winner's champion gone from the board first, Dec 28: he comes and goes by its top, cut off at its edge, his picture above the window.
    // Nothing moves while he plays: finisher-1v1.spec.ts.)
    await expect(white.getByTestId("board-finisher")).toHaveAttribute("data-does", "gone", { timeout: 15_000 });
    await white.waitForTimeout(500);
    const e = await realLayout(white);
    expect(e.scrollX, `${at}, the end page: no scrolling across`).toBeLessThanOrEqual(0);
    expect(e.scrollY, `${at}, the end page: no scrolling down`).toBeLessThanOrEqual(0);
    expect(e.cut, `${at}, the end page: nothing cut off at the top`).toEqual([]);
    expect(Math.abs(e.board!.h - g.board!.h), `${at}, the end page: the board the game's size (${e.board!.h} v ${g.board!.h})`).toBeLessThanOrEqual(1);
    expect(Math.abs(e.board!.y - g.board!.y) + Math.abs(e.board!.x - g.board!.x), `${at}, the end page: the board where the game's was`).toBeLessThanOrEqual(2);
    const m = await white.evaluate(() => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
      const btns = [...document.querySelectorAll(".dv-end-col .dv-result-actions .btn")].map((x) => x.getBoundingClientRect());
      return { col: r(".dv-end-col"), menu: r(".gm-frame > .fd-side"), area: r(".board-area"), title: r(".es-title"), head: r(".dv-end-col .es-head"), links: r(".dv-end-col .dv-end-links"), home: r(".dv-end-col .dv-result-actions .btn-secondary"), chat: r("[data-testid=dv-open-chat]"), inCol: document.querySelectorAll(".dv-end-col .dv-chat").length, btns: btns.map((x) => ({ x: x.left, y: x.top, w: x.width, h: x.height })), steps: !!document.querySelector(".dv-strip.dv-you [data-testid=dv-steps]") };
    });
    expect(m.title.top, `${at}, the end page: "Defeat" in view`).toBeGreaterThanOrEqual(0);
    expect(m.col.left, `${at}, the end page: the column right of the board`).toBeGreaterThan(m.area.right);
    expect(Math.abs(m.col.top - e.board!.y), `${at}, the end page: the column's top the board's`).toBeLessThanOrEqual(1);
    expect(Math.abs(m.col.bottom - e.board!.b), `${at}, the end page: the column's foot the board's`).toBeLessThanOrEqual(1);
    expect(Math.abs(e.board!.x - m.menu.right - (m.col.left - e.board!.r)), `${at}, the end page: the gaps either side of the board equal`).toBeLessThanOrEqual(1);
    expect(m.steps, `${at}, the end page: the moves' stepper in your strip`).toBe(true);
    expect(m.btns.length).toBe(2);
    expect(m.btns[1]!.y, `${at}, the end page: Play again and Home stacked`).toBeGreaterThan(m.btns[0]!.y + m.btns[0]!.h - 1);
    expect(Math.abs(m.btns[0]!.w - m.col.width), `${at}, the end page: the column's width`).toBeLessThanOrEqual(1);
    // (The chat opens from "Open chat" at Home's bottom right, Eric, Dec 13: no chat in the column; Download PGN on the same row's left.)
    expect(m.inCol, `${at}, the end page: no chat in the column`).toBe(0);
    expect(m.chat.top, `${at}, the end page: Open chat under Home`).toBeGreaterThanOrEqual(m.home.bottom - 1);
    expect(Math.abs(m.chat.right - m.home.right), `${at}, the end page: Open chat at Home's right`).toBeLessThanOrEqual(8);
    await expect(white.getByTestId("es-earned-rp")).toHaveCount(0);
    // Eric's spacing rule (Nov 25): one gap between every container of the right column, nothing stretched, the block centered.
    await expectEvenGaps(white, ".dv-end-col", s.name);
    // The stack (the result to the row under Home) centered in the column, whole: as much room above it as under it (Dec 13: with the chat
    // in its own window the stack is shorter than the board; until then the chat filled the column to the board's foot).
    expect(m.head.top, `${at}, the end page: the stack inside the column`).toBeGreaterThanOrEqual(m.col.top - 1);
    expect(m.links.bottom, `${at}, the end page: the stack inside the column`).toBeLessThanOrEqual(m.col.bottom + 1);
    expect(Math.abs(m.head.top - m.col.top - (m.col.bottom - m.links.bottom)), `${at}, the end page: the stack centered`).toBeLessThanOrEqual(2);
    // The end page's chat, in its window. Ann may chat: the four post-game lines are behind the field's quick chat button. Bo, a guest: the
    // same field greyed with why, its quick chat button greyed, and no lines. The X closes it.
    await expect(black.getByTestId("es-title")).toHaveText("Victory!");
    for (const p of [a, b]) await p.getByTestId("dv-open-chat").click();
    const endChat = (p: Page) => p.getByRole("dialog", { name: "Chat" }).locator(".dv-chat");
    await expect(endChat(a).locator(".qfeed"), `${at}, the end page: the chat's messages`).toBeVisible();
    expect((await endChat(a).locator(".qfeed").boundingBox())!.height, `${at}, the end page: the chat's messages`).toBeGreaterThanOrEqual(120);
    await endChat(a).getByRole("button", { name: "Quick chat: your lines" }).click();
    await expect(endChat(a).locator(".qgroup-lines:not(.emoji) .qchip"), `${at}, the end page: the post-game lines, one tap away`).toHaveText(["GG", "Well played", "Thanks!", "Rematch?"]);
    await expect(endChat(b).getByRole("textbox", { name: "Send a message" }), `${at}, the end page: a guest's field greyed`).toBeDisabled();
    await expect(endChat(b).getByRole("textbox", { name: "Send a message" })).toHaveAttribute("placeholder", "Sign in to chat.");
    await expect(endChat(b).getByRole("button", { name: "Quick chat: your lines" })).toBeDisabled();
    await expect(endChat(b).locator(".qchip"), `${at}, the end page: no lines for a guest`).toHaveCount(0);
    await b.getByRole("button", { name: "Close chat" }).click();
    await expect(b.getByTestId("dv-chat-window")).toHaveCount(0);
    for (const p of [a, b]) await p.context().close();
  }
});
