import { devices, expect, type Browser, type Page } from "@playwright/test";
import { SIDE_FEEL } from "../packages/app/src/characters/side-size.ts";
import { BOARD_SEL, REAL_SCREENS, boardTarget, bossAloneFromHome, engineTop, named, openBossRaid, realLayout, realScreenContext, soloFromHome, submitMove, test, type RealScreen } from "./helpers.ts";

/**
 * A computer's board as big as the window's height lets it, as chess.com's (Eric, Oct 29;
 * docs/decisions/2026-10-29-desktop-board-size.md; packages/app/src/board-size.css):
 * - every game screen with a chessboard sizes its board by the window's height less the room the screen needs above and
 *   below it, never wider than its column: Boss alone, a raid, the Crowd's 50 v 50 and its opening vote, 1 v 1, Squads;
 * - nothing overlaps and nothing scrolls, at 1280 × 800, 1440 × 900, 1920 × 1080 and a short 1366 × 768; the move list,
 *   the God King's corner and the scoreboard where they belong;
 * - a resize grows and shrinks it; through a game it never changes size;
 * - phones and tablets: the board's box is main's, to the pixel.
 * (Auto chess has its own board and frame: not changed, not here.)
 */

const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "none");
const SIZES = ["1920x1080", "1440x900", "1366x768", "1280x800"] as const;
type Size = (typeof SIZES)[number];
const dims = (s: string) => s.split("x").map(Number) as [number, number];

/** Each screen's room above and below the board (board-size.css' --bd-room): its board is never taller than the rest. (1 v 1's: 108 since
 * Nov 25, its computer frame: no title line, the two strips. The 50 v 50's and its opening vote's: 92 since Nov 26, their frame: the
 * labeled top row on the board, nothing under it but its clock's bar. Squads': 92 since Nov 26 too, the same frame: the board line over it,
 * the move arrows and clocks under it; was 230, the tiny boards over it, now in the column beside it.) */
const ROOM = { alone: 123, raid: 123, crowd: 92, vote: 92, duel: 108, squads: 92 } as const;
type Screen = keyof typeof ROOM;
/**
 * The board's side, measured with this change. Nov 1 (the eval bar off for everyone, as every player's board is: a raid's,
 * the Crowd's and its opening vote's 1280 to 1440 px boards are 504, 584 and 664 now, were 456, 536 and 616 with the testers'
 * bar on; Boss alone's and 1v1's and Squads' are the same). Round 2 (Nov 1): the side menu is icons only below 1800 px (80 px,
 * not 232), and the columns beside the board give the room back: the right column is 280 px where the window is what limits
 * the board (340 where its height does), a leaderboard 340 px (was 360), Boss alone's empty column 196 px (was 216). Every
 * screen's board is at least main's at these sizes (MAIN below). Nov 25: 1 v 1's computer frame (no title line, the board the window's
 * height less its two strips): 968, 792, 656 and 688 (were 904, 728, 592, 624). Nov 26: the 50 v 50's frame and its opening vote's: 984 at
 * 1920 × 1080 (was 904); the narrower windows' boards are width-bound and keep their sizes (the gaps either side equal now, the room at the
 * window's edges what it was). Nov 26, Squads on that frame: 984 and 584 at 1920 × 1080 and 1366 × 768 (were 848 and 536). Dec 18,
 * Squads' standings' column only where the frame's board is the height's with it (SQ_SIDE: the width at least the height plus 684 px), the
 * frame without it narrower: 704, 672 and 808 at 1280 × 800, 1366 × 768 and 1440 × 900 (were 504, 584 and 664).
 */
const NOW: Record<Screen, Record<Size, number>> = {
  alone: { "1920x1080": 952, "1440x900": 760, "1366x768": 640, "1280x800": 600 },
  raid: { "1920x1080": 952, "1440x900": 664, "1366x768": 584, "1280x800": 504 },
  crowd: { "1920x1080": 984, "1440x900": 664, "1366x768": 584, "1280x800": 504 },
  vote: { "1920x1080": 984, "1440x900": 664, "1366x768": 584, "1280x800": 504 },
  duel: { "1920x1080": 968, "1440x900": 792, "1366x768": 656, "1280x800": 688 },
  squads: { "1920x1080": 984, "1440x900": 808, "1366x768": 672, "1280x800": 704 },
};
/**
 * Main at a2f721a, before the Nov 1 changes (measured with the eval bar on, as the sizes were then): the board's side must be at least
 * this at every size, no allowance. (Nov 1, round 2: replaces the older main sizes these checks had since Oct 29, which were
 * smaller: Boss alone at 1920 × 1080 was 552, main's is 880.)
 */
const MAIN: Record<Screen, Record<Size, number>> = {
  alone: { "1920x1080": 880, "1440x900": 696, "1366x768": 568, "1280x800": 600 },
  raid: { "1920x1080": 880, "1440x900": 616, "1366x768": 536, "1280x800": 456 },
  crowd: { "1920x1080": 904, "1440x900": 616, "1366x768": 536, "1280x800": 456 },
  vote: { "1920x1080": 904, "1440x900": 616, "1366x768": 536, "1280x800": 456 },
  duel: { "1920x1080": 904, "1440x900": 728, "1366x768": 592, "1280x800": 624 },
  squads: { "1920x1080": 848, "1440x900": 664, "1366x768": 536, "1280x800": 504 },
};
/** chess.com's board against its window's height (Eric's screenshot, Oct 29: 921 px of 1036). */
const CHESS_COM = 921 / 1036;

/** Into each screen at the board, as a player gets there. */
async function into(page: Page, screen: Screen) {
  await named(page, "Wide Window");
  if (screen === "alone" || screen === "raid") {
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&boss=gardener");
    if (screen === "raid") {
      await openBossRaid(page);
      await page.getByRole("button", { name: /^Play with bots/ }).click();
    } else await bossAloneFromHome(page);
    await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  } else if (screen === "crowd" || screen === "vote") {
    await page.goto(screen === "vote" ? "/?debug&mode=crowd&augments=1" : "/?debug&pace=quick&mode=crowd&rounds=2&clock=60&augments=0");
    await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 120_000 }).toMatch(screen === "vote" ? /^vote$/ : /^(play|watching)$/);
  } else if (screen === "duel") {
    await page.goto(`/1v1?nolanding&pool=wide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}&fewAfter=2`);
    // (A bot game: the search's Back, then home's row Start with bots and its Yes. The stage's own bot button went on Dec 17.)
    await page.locator(".dv-search").getByRole("button", { name: /^Back/ }).click();
    await page.locator(".fd-search-acts").getByRole("button", { name: /^Start with bots/ }).click();
    await page.locator(".fd-search-acts").getByRole("button", { name: /^Yes/ }).click();
    await expect(page.locator(".dv-status")).toContainText(/first move|Your move|Their move/, { timeout: 30_000 });
  } else {
    await page.goto("/squads/test/pairs?nolanding&debug&clock=90,0,3,0");
    await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
    await expect(page.locator(".sq-game .board-area .board-wrap")).toBeVisible({ timeout: 30_000 });
  }
  await expect(page.locator(`.board-area .board-row > .board-wrap ${BOARD_SEL.container}`).first()).toBeVisible();
}

type Box = { x: number; y: number; r: number; b: number };
/** The board and everything around it that must keep clear of it and of each other. */
const BESIDE: Record<string, string> = {
  title: ".screen.game > .hud-row",
  bar: ".screen.game > .boss-bar",
  moves: ".mv-side",
  scoreboard: ".tower-side",
  king: ".boss-dock .gk-unit",
  pawn: ".boss-dock .you-pawn",
  row: ".boss-dock-main",
  pump: ".tg-side-pump",
  panel: ".screen.game > .play-footer",
  cards: ".screen.game .vote-cards",
  chat: ".screen.game > .under-board",
  squadPanel: ".screen.game .sq-panel",
  strips: ".screen.game .dv-strip",
  side: ".screen.game > .dv-side",
  tools: ".screen.game > .gm-tools",
};
async function look(page: Page) {
  return page.evaluate(
    ({ beside, container }) => {
      const box = (e: Element): Box => {
        const b = e.getBoundingClientRect();
        return { x: b.left, y: b.top, r: b.right, b: b.bottom };
      };
      const shown = (e: Element) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== "hidden";
      const board = box(document.querySelector(`.board-area .board-row > .board-wrap ${container}`)!);
      const wrap = box(document.querySelector(".board-area .board-row > .board-wrap")!);
      const around: Record<string, Box[]> = {};
      for (const [k, sel] of Object.entries(beside)) {
        const all = [...document.querySelectorAll(sel)].filter(shown).map(box);
        if (all.length) around[k] = all;
      }
      // The boss beside the board: his drawn pixels, not his frame.
      const c = document.querySelector<HTMLCanvasElement>(".boss-char.place-side .boss-char-sprite");
      let boss: Box | null = null;
      if (c && shown(c)) {
        const cb = c.getBoundingClientRect();
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        let l = c.width, r = -1, t = c.height, b = -1;
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++)
            if (d[(y * c.width + x) * 4 + 3]! > 0) {
              l = Math.min(l, x);
              r = Math.max(r, x);
              t = Math.min(t, y);
              b = Math.max(b, y);
            }
        // (Mirrored to face the board (kits.ts placeFacing), its frame's columns run right to left.)
        if (new DOMMatrixReadOnly(getComputedStyle(c).transform).a < 0) [l, r] = [c.width - r - 1, c.width - l - 1];
        if (r >= 0) boss = { x: cb.left + (l * cb.width) / c.width, r: cb.left + ((r + 1) * cb.width) / c.width, y: cb.top + (t * cb.height) / c.height, b: cb.top + ((b + 1) * cb.height) / c.height };
      }
      const ev = document.querySelector(".board-row > .eval-bar");
      // (The God King's frame, his canvas: wider and taller than his drawing, his tallest pose's room. Not in `around`: it may lie over
      // things his drawing never does.)
      const kf = document.querySelector(".boss-dock .gk-canvas");
      return {
        board,
        wrap,
        around,
        boss,
        kingFrame: kf && shown(kf) ? box(kf) : null,
        evalBar: ev && shown(ev) ? box(ev) : null,
        scrollY: document.documentElement.scrollHeight - innerHeight,
        scrollX: document.documentElement.scrollWidth - innerWidth,
      };
    },
    { beside: BESIDE, container: BOARD_SEL.container },
  );
}
const overlap = (a: Box, b: Box) => a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;
const side = (b: Box) => b.r - b.x;

/** Checks one screen at one window size: the board's side by the rule, and everything beside it in place, clear, in view. */
async function check(page: Page, screen: Screen, size: Size) {
  const [w, h] = dims(size);
  const at = `${screen} ${size}`;
  const g = await look(page);
  const b = side(g.board);
  // Its size: what this change measured, never more than the window's height allows, never less than main's.
  expect(Math.abs(b - NOW[screen][size]), `${at}: the board's side (${b})`).toBeLessThanOrEqual(1);
  expect(b, `${at}: within the window's height less the screen's room`).toBeLessThanOrEqual(h - ROOM[screen] + 0.5);
  expect(b, `${at}: never smaller than main's`).toBeGreaterThanOrEqual(MAIN[screen][size] - 0.5);
  expect(Math.abs(g.board.b - g.board.y - b), `${at}: square`).toBeLessThanOrEqual(1);
  // Nothing scrolls; everything in the window.
  expect(g.scrollY, `${at}: no scrolling down`).toBeLessThanOrEqual(0);
  expect(g.scrollX, `${at}: no scrolling across`).toBeLessThanOrEqual(0);
  const all: [string, Box][] = [["board", g.board], ...Object.entries(g.around).flatMap(([k, bs]) => bs.map((x, i) => [bs.length > 1 ? `${k}${i}` : k, x] as [string, Box]))];
  if (g.boss) all.push(["boss", g.boss]);
  if (g.evalBar) all.push(["eval bar", g.evalBar]);
  for (const [k, x] of all) {
    expect(x.x, `${at}: the ${k} inside the window`).toBeGreaterThanOrEqual(-0.5);
    expect(x.r, `${at}: the ${k} inside the window`).toBeLessThanOrEqual(w + 0.5);
    if (k !== "scoreboard") expect(x.b, `${at}: the ${k} inside the window`).toBeLessThanOrEqual(h + 0.5);
  }
  // Nothing over anything else. (By design: the boss in a raid stands over the scoreboard's edge, as before this change. And Nov 4, round 2:
  // the figures by the board's bottom corners, the boss, your pawn and the God King, may come over the board's edge by at most
  // SIDE_FEEL.over of its side, where their room needs it: docs/decisions/2026-11-04-bigger-side-figures.md.)
  const over = (g.board.r - g.board.x) * SIDE_FEEL.over;
  const figure = (p: string) => ["boss", "pawn", "king"].includes(p);
  const allowed = (p: string, q: string) => [p, q].includes("boss") && [p, q].includes("scoreboard");
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const [p, a] = all[i]!;
      const [q, c] = all[j]!;
      if (allowed(p, q)) continue;
      if ((p === "board" && figure(q)) || (q === "board" && figure(p))) {
        const across = Math.min(a.r, c.r) - Math.max(a.x, c.x);
        expect(across, `${at}: the ${p === "board" ? q : p} over the board's edge by at most ${over}: ${JSON.stringify([a, c])}`).toBeLessThanOrEqual(over + 1);
      } else expect(overlap(a, c), `${at}: the ${p} clear of the ${q}: ${JSON.stringify([a, c])}`).toBe(false);
    }
  // What sits beside the board follows it.
  const m = g.around.moves?.[0];
  if (m) {
    // (Nov 14, Eric: "move up the moves thing so it's flush with the top of the chessboard… move up the tools so it sits level with
    // the banner". A boss battle's ⚡, fish and gear sit in the banner's row, above the board's top line, right of the banner's text.
    // Was: the moves 36 px under the tools, the tools at the board's top (Nov 1).)
    expect(Math.abs(m.y - g.board.y), `${at}: the moves' top = the board's top`).toBeLessThanOrEqual(1);
    if (g.around.tools) {
      const t = g.around.tools[0]!;
      expect(t.b, `${at}: the tools above the board's top line`).toBeLessThanOrEqual(g.board.y);
      const bar = g.around.bar?.[0];
      if (bar) expect(t.y >= bar.y - 1 && t.b <= bar.b + 1, `${at}: the tools level with the banner`).toBe(true);
    }
    // (Nov 26, the shared frame, docs/decisions/2026-11-26-boss-frame.md: the frame's one gap, 28 px, off the board, and down to 12 px over
    // the God King's frame, his tallest pose's room. Was: 12 to 16.5 px off it, half the board less 73 px tall.)
    expect(Math.abs(m.x - g.board.r - 28), `${at}: the moves the frame's gap (28) off the board`).toBeLessThanOrEqual(1);
    const k = g.around.king![0]!;
    const frame = g.kingFrame!;
    expect(Math.abs(frame.y - 12 - m.b), `${at}: the moves down to 12 px over the God King's frame (${m.b} v ${frame.y})`).toBeLessThanOrEqual(1);
    expect(m.b, `${at}: the moves above the God King`).toBeLessThanOrEqual(k.y);
  }
  const k = g.around.king?.[0];
  if (k) {
    // The God King (and your pawn, alone) by the board's bottom right corner, on its bottom line.
    expect(k.x, `${at}: the God King right of the board`).toBeGreaterThanOrEqual(g.board.r);
    expect(Math.abs(k.b - g.board.b - 14), `${at}: the God King on the board's bottom line`).toBeLessThanOrEqual(16);
    const p = g.around.pawn?.[0];
    if (p) {
      // (A small gap off the board, or over its edge by at most SIDE_FEEL.over of its side: was 24 to 32 px off it.)
      expect(p.x - g.board.r, `${at}: your pawn by the board`).toBeGreaterThanOrEqual(-over - 1);
      expect(p.x - g.board.r, `${at}: your pawn by the board`).toBeLessThanOrEqual(32);
      expect(k.x, `${at}: the God King right of your pawn`).toBeGreaterThanOrEqual(p.r - 1);
    }
    // The dock's row under the board, its width.
    const row = g.around.row![0]!;
    expect(Math.abs(row.x - g.board.x) + Math.abs(row.r - g.board.r), `${at}: the dock's row the board's width`).toBeLessThanOrEqual(2);
    expect(row.y, `${at}: the row under the board`).toBeGreaterThanOrEqual(g.board.b);
  }
  if (g.boss) expect(g.boss.r, `${at}: the boss by the board's left, over it by at most ${over}`).toBeLessThanOrEqual((g.evalBar ?? g.board).x + over + 1);
  const t = g.around.scoreboard?.[0];
  if (t) {
    expect(t.r, `${at}: the scoreboard left of the board`).toBeLessThanOrEqual((g.evalBar ?? g.board).x);
    expect(t.y, `${at}: the scoreboard from the window's top`).toBeLessThanOrEqual(0.5);
  }
  // The title line and a boss's bar over the board, the board's width (a boss battle: straight with its edges).
  const title = g.around.title?.[0];
  if (title) expect(title.b, `${at}: the title line above the board`).toBeLessThanOrEqual(g.board.y);
  if (g.around.bar) for (const x of [g.around.bar[0]!, title].filter(Boolean) as Box[]) expect(Math.abs(x.x - g.board.x), `${at}: straight with the board's left edge`).toBeLessThanOrEqual(1);
  return { b, ratio: b / h };
}

/** The board's sizes seen on every animation frame from now on (its container's width). */
const watchSize = (page: Page) =>
  page.evaluate((sel) => {
    const seen = ((window as any).__boardSizes = new Map<number, number>());
    const tick = () => {
      const el = document.querySelector(`.board-area .board-row > .board-wrap ${sel}`);
      if (el) {
        const w = Math.round(el.getBoundingClientRect().width * 2) / 2;
        seen.set(w, (seen.get(w) ?? 0) + 1);
      }
      if ((window as any).__boardSizes === seen) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, BOARD_SEL.container);
const sizesSeen = (page: Page) => page.evaluate(() => [...((window as any).__boardSizes as Map<number, number>).entries()]);

/** A few moves of yours (the engine's best) with the boss's replies. */
async function playBoss(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
    await page.waitForTimeout(400);
    const { fen, top } = await engineTop(page);
    const allowed = await page.evaluate(() => ((window as any).match.runner.crowdAllowed() ?? null) as string[] | null);
    await submitMove(page, top.map((t) => t.move).find((x) => !allowed || allowed.includes(x)) ?? allowed?.[0] ?? top[0]?.move, fen);
    await expect.poll(() => phase(page), { timeout: 15_000 }).not.toBe("play");
  }
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
}

for (const screen of Object.keys(ROOM) as Screen[]) {
  test(`a computer: ${screen}'s board by the window's height, every size; nothing over anything; a resize grows and shrinks it; the same size through the game`, async ({ browser }) => {
    test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
    test.setTimeout(6 * 60_000);
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    await into(page, screen);
    const got: string[] = [];
    // Big, smaller, short, smaller still, and back: the board follows the window each way.
    let last = 0;
    for (const size of [...SIZES, "1920x1080"] as Size[]) {
      const [w, h] = dims(size);
      await page.setViewportSize({ width: w, height: h });
      await expect.poll(async () => Math.abs(side((await look(page)).board) - NOW[screen][size]), { timeout: 5_000 }).toBeLessThanOrEqual(1);
      await page.waitForTimeout(300);
      const { b, ratio } = await check(page, screen, size);
      if (last) expect(b > last, `${screen} ${size}: grows or shrinks with the window`).toBe(NOW[screen][size] > last);
      last = b;
      got.push(`${size} ${b} px (${ratio.toFixed(3)} of the height; chess.com ${CHESS_COM.toFixed(3)})`);
    }
    test.info().annotations.push({ type: "sizes", description: got.join("; ") });
    // Through the game (between moves, banners, the boss's turn, a crowd's reveal): one size only.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(500);
    await watchSize(page);
    // (Until what each screen goes through has happened, polled, not a fixed 8 or 15 s that, on the duel, saw only its countdown.)
    if (screen === "alone" || screen === "raid") await playBoss(page, 2);
    else if (screen === "duel") {
      // Your first move and the bot's reply: the board as you play (its line: "Your first move", "Their move", then "Your move").
      await expect(page.locator(".dv-status")).toContainText("Your first move", { timeout: 30_000 });
      const white = (await page.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w";
      const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
      for (const sq of white ? ["e2", "e4"] : ["e7", "e5"]) {
        const col = white ? sq.charCodeAt(0) - 97 : 104 - sq.charCodeAt(0);
        const row = white ? 8 - Number(sq[1]) : Number(sq[1]) - 1;
        await page.mouse.click(box.x + ((col + 0.5) * box.width) / 8, box.y + ((row + 0.5) * box.height) / 8);
      }
      await expect(page.locator(".dv-status")).toHaveText("Your move", { timeout: 30_000 });
    } else if (screen === "crowd") {
      // A turn's end: the scoring, the reveal and what follows it: the next turn (yours to play or the other team's to watch) or,
      // after a stage's last turn, its break. (Not "play" itself: you never pick here, so a stage's end can knock you out and
      // the rest is "simulating", with no next turn of yours. Main run 42768777492, Nov 10.)
      await expect.poll(() => phase(page), { timeout: 60_000, intervals: [100] }).toBe("reveal");
      await expect.poll(() => phase(page), { timeout: 30_000, intervals: [100] }).toMatch(/^(play|watching|stageBreak)$/);
    } else if (screen === "vote") {
      // A vote's end (its result) and the next one's start.
      await expect.poll(() => page.evaluate(() => (window as any).match?.phase.vote?.index ?? 0), { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
    } else {
      // Squads: the half played out and its show after.
      await expect.poll(() => page.evaluate(() => [...(window as any).squads.matches.values()].some((m: any) => m.state === "show")), { timeout: 60_000 }).toBe(true);
    }
    const seen = await sizesSeen(page);
    expect(seen.length, `${screen}: one board size through the game: ${JSON.stringify(seen)}`).toBe(1);
    expect(Math.abs(seen[0]![0] - NOW[screen]["1280x800"]), `${screen}: that size`).toBeLessThanOrEqual(1);
    await ctx.close();
  });
}

/**
 * Real screens (Nov 25; docs/decisions/2026-11-25-real-screens.md; e2e/helpers.ts REAL_SCREENS): every computer game screen at a 1080p
 * laptop at 125% (Eric's, 1536 × 730), at 150% (1280 × 600), a 768p laptop (1366 × 650) and a desktop (1920 × 960), each at its own device
 * scale: nothing scrolls either way, nothing is cut off at the window's top, every chat shows at least 120 px of messages, and the board
 * is at least the window's height less two name bars and 40 px. Boss alone and the 50 v 50 go on to their end pages (a resign).
 *
 * Known gaps (measured Nov 25, before the shared game layout, Part 3's mockup): today every game screen's board is under that target, and
 * the 50 v 50's chat on the two shortest laptops is under 120 px. Each is held here at today's number (it may grow, never shrink) and
 * written in the test's annotations; when a screen reaches the target, its entry goes.
 */
const realKey = (s: RealScreen) => `${s.width}x${s.height}`;
const BOARD_TODAY: Record<Screen, Record<string, number>> = {
  alone: { "1536x730": 600, "1280x600": 472, "1366x650": 520, "1920x960": 832 },
  raid: { "1536x730": 600, "1280x600": 472, "1366x650": 520, "1920x960": 832 },
  // (1 v 1: none since Nov 25, its computer frame: its board is the target, to its 8 device pixel step. The 50 v 50 and its opening vote: none
  // since Nov 26, their frame: 634, 501, 552 and 864, were 560, 424, 480 and 784. Squads: none since Nov 26, the same frame: the same
  // sizes, were 496, 368, 416 and 728.)
  crowd: {},
  vote: {},
  duel: {},
  squads: {},
};
const END_SCROLL_TODAY: Partial<Record<Screen, Record<string, number>>> = {
  alone: { "1536x730": 35, "1280x600": 165, "1366x650": 115 },
  crowd: { "1280x600": 111, "1366x650": 61 },
};
// (Nov 25, round 2: the same with the side menu's labels on the 50 v 50 at 1536 × 730: its column 340 → 280, the chat's lines still 4 rows and
// its emoji one row, game-frame.css. The two shorter laptops keep their icons. Nov 26, the 50 v 50's frame: 166 px at 1536 × 730 (the target
// met), 33 and 84 on the two shorter laptops, were 8 and 42. Nov 26, round 2: the opening vote has the game's chat in its place, so the same.)
const CHAT_TODAY: Partial<Record<Screen, Record<string, number>>> = { crowd: { "1280x600": 33, "1366x650": 84 }, vote: { "1280x600": 33, "1366x650": 84 } };

/** Resign from the gear: the match's end page. */
async function resignFromGear(page: Page) {
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  await expect.poll(() => phase(page), { timeout: 10_000 }).toBe("results");
}

for (const screen of Object.keys(ROOM) as Screen[]) {
  const end = screen === "alone" || screen === "crowd";
  test(`real screens (Nov 25): ${screen} on laptop 1536×730, 1280×600, 1366×650 and desktop 1920×960: no scroll either way, nothing cut off at the top, chats with 120 px of messages, the board the window's height less two name bars and 40 (or today's, a known gap)${end ? "; its end page too" : ""}`, async ({ browser }) => {
    test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
    test.setTimeout(10 * 60_000);
    const notes: string[] = [];
    for (const s of REAL_SCREENS) {
      const ctx = await realScreenContext(browser, s);
      const page = await ctx.newPage();
      await into(page, screen);
      await page.waitForTimeout(500);
      const at = `${screen} on the ${s.name}`;
      const g = await realLayout(page);
      expect(g.scrollX, `${at}: no scrolling across`).toBeLessThanOrEqual(0);
      expect(g.scrollY, `${at}: no scrolling down`).toBeLessThanOrEqual(0);
      expect(g.cut, `${at}: nothing cut off at the top`).toEqual([]);
      for (const f of g.feeds) {
        const today = CHAT_TODAY[screen]?.[realKey(s)];
        if (today === undefined) expect(f, `${at}: the chat's messages`).toBeGreaterThanOrEqual(120);
        else {
          expect(f, `${at}: the chat's messages, no less than today's (a known gap: 120 is the target)`).toBeGreaterThanOrEqual(today - 1);
          notes.push(`${s.name}: chat ${Math.round(f)} px of messages (target 120)`);
        }
      }
      const b = g.board!.h;
      const target = boardTarget(s);
      if (b < target) {
        // (A whole number of device pixels: a few px either way with the scale.)
        const today = BOARD_TODAY[screen][realKey(s)] ?? target;
        expect(b, `${at}: the board (${b}) no smaller than today's ${today} (a known gap: the target is ${target})`).toBeGreaterThanOrEqual(today - 8);
        notes.push(`${s.name}: board ${Math.round(b)} px, target ${target}`);
      }
      if (end) {
        await resignFromGear(page);
        await page.waitForTimeout(800);
        const e = await realLayout(page);
        expect(e.scrollX, `${at}, its end page: no scrolling across`).toBeLessThanOrEqual(0);
        expect(e.cut, `${at}, its end page: nothing cut off at the top`).toEqual([]);
        // (Known gap: these end pages scroll down on the laptops today, and on Windows a page that scrolls down shows a scrollbar that
        // makes its 100vw widths scroll sideways too, as ranked 1 v 1's did. Held at today's; 0 is the target.)
        const today = END_SCROLL_TODAY[screen]?.[realKey(s)] ?? 0;
        expect(e.scrollY, `${at}, its end page: scrolls down no more than today's ${today} px (0 is the target)`).toBeLessThanOrEqual(today + 2);
        if (e.scrollY > 0) notes.push(`${s.name}: its end page scrolls ${e.scrollY} px down`);
      }
      await ctx.close();
    }
    test.info().annotations.push({ type: "known gaps", description: notes.join("; ") || "none" });
  });
}

test("a computer: Babur's pump beside him at every size, as big as the board's balloons, never flipping to the taller bar; the board one size through his game", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
  test.setTimeout(5 * 60_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&boss=tiger");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  // (His column grows with the board, so the pump has room beside him. Nov 1, the eval bar off for everyone: the boards are a player's
  // now, 1280 × 800 600 (was 536), 1366 × 768 640 (was 624). Round 2 (Nov 1): the pump is beside him at 1440 × 900 and 1920 × 1080 too,
  // so the board is 728 at 1440 (was 680) and 952 at 1920 (was 832, the taller bar's): his column is 240 to 340 px by the window's
  // height (board-size.css), and the side menu is icons only below 1800 px. Nov 7: his pump stands in front of him, so his column and
  // board are everyone's: 760 at 1440 (was 728).)
  for (const [size, board] of [["1280x800", 600], ["1920x1080", 952], ["1366x768", 640], ["1440x900", 760], ["1280x800", 600]] as const) {
    const [w, h] = dims(size);
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(800);
    await watchSize(page);
    await page.waitForTimeout(2_500);
    const seen = await sizesSeen(page);
    expect(seen.length, `${size}: one size: ${JSON.stringify(seen)}`).toBe(1);
    expect(Math.abs(seen[0]![0] - board), `${size}: the board ${seen[0]![0]}`).toBeLessThanOrEqual(1);
    await expect(page.locator(".tg-pump-slot.tg-tall"), `${size}: not in the taller bar`).toHaveCount(0);
    await expect(page.locator(".tg-side-pump"), `${size}: beside him`).toHaveCount(1);
    expect(seen[0]![0], `${size}: within the window's height less the room`).toBeLessThanOrEqual(h - ROOM.alone);
  }
  // Through his game (his turn, his balloons, your moves): one size.
  await watchSize(page);
  await playBoss(page, 2);
  const seen = await sizesSeen(page);
  expect(seen.length, `one board size through his game: ${JSON.stringify(seen)}`).toBe(1);
  await ctx.close();
});

/**
 * Phones and tablets: the board's box (x, y, side) is a player's (no eval bar; Nov 1: the phone and tablet boxes that were main's
 * with the testers' bar on are these now, 360 px on a phone, not 312), to the pixel. Each screen opened at 390 × 844 and the
 * window then set to each size in turn. A tablet on its side (1024 × 768 and 1180 × 820, touch) keeps its old layout too: the
 * new sizes are a computer's (a mouse).
 */
/**
 * A computer's 50 v 50 (Eric, Nov 26: his approved mock; docs/decisions/2026-11-26-crowd-frame.md; replaces Nov 25's centered status line):
 * the top row is the status line, each number under a small gray label (MOVE, PICKED, NEXT CUT, YOUR PLACE, YOUR POINTS, CUT LINE), right
 * on the board (no line over the board), centered on it where the board is wide enough and always clear of its clock pill, which stays at
 * the board's top right; the power-ups row on the board's top line in the column beside it, the gear on that line's right end; the
 * scoreboard's table and the chat on the board's top and bottom lines (the column rule's guard is the next test); the column's slot one
 * fixed 250 px. A phone's line and panel are as before.
 */
test("a computer's 50 v 50 (Eric, Nov 26): the labeled top row on the board, clear of its clock; the power-ups and the gear atop the column; the slot fixed, at 1280 × 800, 1440 × 900, 1920 × 1080 and 2000 × 1100; a phone's as before", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer and a phone, in their own windows");
  test.setTimeout(5 * 60_000);
  const lines = (page: Page) =>
    page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)?.getBoundingClientRect() ?? null;
      const squares = box(".board-area .board-row > .board-wrap .hb-container")!;
      const stats = [...document.querySelectorAll(".screen.game > .hud-row .cf-stat")].map((e) => ({ label: e.querySelector("i")!.textContent, b: e.getBoundingClientRect() }));
      return {
        squares,
        labels: stats.map((x) => x.label),
        l: Math.min(...stats.map((x) => x.b.left)),
        r: Math.max(...stats.map((x) => x.b.right)),
        foot: Math.max(...stats.map((x) => x.b.bottom)),
        rowH: box(".screen.game > .hud-row")!.height,
        clock: box(".board-area .board-clock"),
        line: getComputedStyle(document.querySelector(".board-area > .opening-name")!).display,
        nav: box(".screen.game > .play-footer > .history-nav, .screen.game > .poll > .history-nav"),
        gear: box(".screen.game .mm-more"),
        slot: box(".screen.game > .play-footer, .screen.game > .poll"),
        chat: box(".screen.game > .under-board.side"),
        status: box(".screen.game > .play-footer > .play-slot"),
      };
    });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await into(page, "crowd");
  for (const size of ["1280x800", "1440x900", "1920x1080", "2000x1100"]) {
    const [w, h] = dims(size);
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(500);
    const g = await lines(page);
    const at = size;
    expect(g.labels, `${at}: the labeled numbers`).toEqual(["Move", "Picked", "Next cut", "Your place", "Your points", "Cut line"]);
    expect(g.line, `${at}: no line over the board`).toBe("none");
    expect(g.rowH, `${at}: one row, 40 px`).toBeLessThanOrEqual(40.5);
    expect(g.foot, `${at}: the row right on the board, clear of its clock's bar`).toBeLessThanOrEqual(g.squares.top - 6);
    expect(g.foot, `${at}: the row right on the board`).toBeGreaterThanOrEqual(g.squares.top - 12);
    expect(g.l, `${at}: the row over the board`).toBeGreaterThanOrEqual(g.squares.left - 0.5);
    expect(g.r, `${at}: clear of the board's clock pill`).toBeLessThanOrEqual(g.clock!.left - 4);
    expect(Math.abs(g.clock!.right - g.squares.right), `${at}: the clock pill at the board's top right, as always`).toBeLessThanOrEqual(1);
    // (Centered on the board where it's wide enough to be, clear of the clock: 1280 × 800's 504 px board isn't.)
    if (g.squares.width >= 600) expect(Math.abs((g.l + g.r) / 2 - (g.squares.left + g.squares.right) / 2), `${at}: the row centered on the board`).toBeLessThanOrEqual(2);
    expect(Math.abs(g.nav!.top - g.squares.top), `${at}: the power-ups row on the board's top line`).toBeLessThanOrEqual(1);
    expect(g.nav!.left, `${at}: in the column beside the board`).toBeGreaterThan(g.squares.right);
    expect(Math.abs(g.gear!.top + g.gear!.height / 2 - (g.nav!.top + g.nav!.height / 2)), `${at}: the gear level with the power-ups row`).toBeLessThanOrEqual(1);
    expect(Math.abs(g.gear!.right - g.slot!.right), `${at}: at the column's right end`).toBeLessThanOrEqual(1);
    expect(g.gear!.left, `${at}: the gear clear of the power-ups`).toBeGreaterThanOrEqual(g.nav!.left);
    expect(Math.abs(g.slot!.height - 250), `${at}: the slot one fixed 250 px (${g.slot!.height})`).toBeLessThanOrEqual(1);
    expect(g.chat!.top - g.slot!.bottom, `${at}: the chat 8 px under the slot`).toBeCloseTo(8, 0);
    // The status box always shows (Eric, Nov 26): on your own pick "Your move." (Dec 21), in the waiting line's place and size.
    expect(g.status!.height, `${at}: the status box`).toBeCloseTo(56, 0);
  }
  await expect(page.locator(".screen.game > .play-footer .play-slot")).toContainText(/Your move\.|is choosing/);
  // The scoreboard (Eric, Dec 2: "it should only scroll how you want it to scroll"; "show your name above number 1, pinned there at the
  // top. And it still says what place you're in"): your row pinned under the header, over row 1, with your real place; the rows scroll
  // inside the table, and where the player leaves them is where they stay through the next picks and two reveals (re-sorts, new scores), the
  // table on the board's top line throughout. (Before: the column scrolled, and each render re-padded it by the scroll, so it jumped.)
  const side = page.locator(".tower-side");
  await expect(side.locator(".tower-head + .tower-pin.you")).toBeVisible();
  await side.locator(".tower-scroll").evaluate((el) => {
    el.scrollTop = 400;
    const w = window as any;
    w.__towerSeen = { tops: new Set<number>(), table: new Set<number>(), reveals: 0, kind: "" };
    const tick = () => {
      const t = w.__towerSeen;
      const k = w.match?.phase?.kind ?? "";
      if (k === "reveal" && t.kind !== "reveal") t.reveals++;
      t.kind = k;
      t.tops.add(Math.round(el.scrollTop));
      t.table.add(Math.round(document.querySelector(".tower-side > .tower")!.getBoundingClientRect().top));
      if (t.reveals < 2) requestAnimationFrame(tick);
    };
    tick();
  });
  // (Your team's turns played at once from a teammate's planned move, so the reveals come sooner.)
  await expect
    .poll(
      async () => {
        await page.evaluate(() => {
          const m = (window as any).match;
          const mv = [...(m.runner.planned?.values() ?? [])][0];
          if (m.phase.kind === "play" && mv) m.submit(mv);
        });
        return page.evaluate(() => (window as any).__towerSeen.reveals);
      },
      { timeout: 200_000, intervals: [500] },
    )
    .toBeGreaterThanOrEqual(2);
  const seen = await page.evaluate(() => {
    const t = (window as any).__towerSeen;
    const rank = (s: string) => document.querySelector(`.tower-side ${s} .t-rank`)?.textContent;
    return { tops: [...t.tops], table: [...t.table], pinned: rank(".tower-pin.you"), listed: rank(".tower-rows .tower-row.you") };
  });
  expect(seen.tops, "the rows stay where the player left them, every frame through two reveals").toEqual([400]);
  expect(seen.table.length, `the table never moves (${seen.table.join(", ")})`).toBe(1);
  expect(seen.pinned, "the pinned row: your real place, as your row in the list (a shared one with its T, Dec 23)").toBe(seen.listed);
  expect(seen.pinned).toMatch(/^T?\d+$/);
  await ctx.close();
  // A phone: the line and the panel as before (16 px, the words from the left; the panel the locked screen's --mid-h, 151 px since Nov 25: the power-up row, six vote rows and the status line).
  const phone = await touchPage(browser);
  await into(phone.page, "crowd");
  const p = await phone.page.evaluate(() => {
    const hud = document.querySelector(".screen.game > .hud-row > .hud")!;
    return { font: getComputedStyle(hud).fontSize, justify: getComputedStyle(hud).justifyContent, slot: document.querySelector(".screen.game > .play-footer")!.getBoundingClientRect().height, labels: document.querySelectorAll(".cf-stat").length };
  });
  expect(p, "a phone: the status line and the panel as before").toEqual({ font: "16px", justify: "normal", slot: 151, labels: 0 });
  await phone.ctx.close();
});

/**
 * The 50 v 50's numbers with the widest a game can show ("T34/50", "+112.5", "1 v 1 at move 48") beside the widest clock (two digits, the
 * bank over ten minutes, the two Extra time dots), put in as the screen draws them (Dec 24: in windows from 1100 to 1290 px wide the clock
 * lay over your points and the cut line). At 900 px it's the older line, the gear at its end.
 */
test("a computer's 50 v 50: the widest numbers and the clock each whole and clear of each other, 11 px or more, one row, and no number moves another, at 900, 1100, 1200, 1280 and 1366 px wide", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's windows");
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await into(page, "crowd");
  for (const [w, h, board] of [[900, 700, 528], [1100, 700, 320], [1200, 768, 424], [1280, 720, 504], [1366, 768, 584]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    const g = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const ink = (e: Element) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getBoundingClientRect();
      };
      // (Copies in the row and the clock, so the game's own redraws don't put its numbers back.)
      const copy = (s: string) => {
        const real = document.querySelector<HTMLElement>(s)!;
        const c = real.cloneNode(true) as HTMLElement;
        real.style.display = "none";
        real.after(c);
        return { c, undo: () => (c.remove(), real.style.removeProperty("display")) };
      };
      const row = document.querySelector<HTMLElement>(".screen.game > .hud-row")!;
      const hud = copy(".screen.game > .hud-row > .hud");
      const clock = copy(".board-area .board-clock");
      clock.c.innerHTML = '<span class="bc-turn">28<small>s</small></span><span class="bc-bank">10:05</span><span class="bc-extra">●●</span>';
      const stats = [...hud.c.querySelectorAll<HTMLElement>(".cf-stat")];
      const framed = stats.length > 0;
      const parts = framed ? stats.map((e) => e.querySelector<HTMLElement>(".cf-val")!) : [".hud-stage-text", ".hud-rank", ".hud-score", ".hud-cut"].map((s) => hud.c.querySelector<HTMLElement>(s)!);
      // (The words a narrow board leaves out, as Hud.tsx's NextCut marks them.)
      const put = (v: string[]) => parts.forEach((e, i) => (e.innerHTML = `<span>${v[i]!.replace(/ moves|move (?=\d+$)/, (w) => (framed ? `<span class="cf-long">${w}</span>` : w))}</span>`));
      const lefts = (v: string[]) => (put(v), stats.map((e) => Math.round(box(e).left)).join(" "));
      const seen = framed ? [["1", "0/50", "in 14 moves", "T1/50", "0.0", "0.0"], ["40", "4/4", "1 v 1 at move 48", "3/4", "−12.5", "+2.0"], ["14", "50/50", "34 v 34", "T34/50", "+112.5", "+112.5"]].map(lefts) : [];
      put(framed ? ["40", "50/50", "1 v 1 at move 48", "T34/50", "+112.5", "+112.5"] : ["Move 40 · 1 v 1 from move 48", "T34/50", "+112.5", "cut +112.5"]);
      // (Each number with its label, left to right, then what ends the row: the board's clock, or the older line's gear.)
      const spans = (framed ? stats.map((e) => ({ l: Math.min(ink(e.querySelector("i")!).left, box(e.querySelector(".cf-val")!).left), r: Math.max(ink(e.querySelector("i")!).right, box(e.querySelector(".cf-val")!).right) })) : parts.map((e) => ({ l: ink(e).left, r: ink(e).right }))).concat([framed ? { l: box(clock.c).left, r: box(clock.c).right } : { l: box(row.querySelector(".mm-more")!).left, r: box(row.querySelector(".mm-more")!).right }]);
      const title = framed ? ink([...document.querySelectorAll(".tower-side *")].find((e) => !e.children.length && /^(black|white) team$/i.test(e.textContent!.trim()))!).right : 0;
      const out = {
        framed,
        gaps: spans.slice(1).map((x, i) => Math.round((x.l - spans[i]!.r) * 10) / 10),
        start: spans[0]!.l - title,
        end: innerWidth - spans.at(-1)!.r,
        type: Math.min(...parts.map((e) => parseFloat(getComputedStyle(e).fontSize))),
        lines: framed ? Math.max(...stats.map((e) => box(e).bottom)) - Math.min(...stats.map((e) => box(e).top)) : 0,
        row: box(row).height,
        steady: new Set(seen).size,
        words: stats.map((e) => e.querySelector("i")!.innerText.toLowerCase()).join(", "),
        over: framed ? box(document.querySelector(".board-area .board-row > .board-wrap .hb-container")!).left - spans[0]!.l : 0,
        board: Math.round(box(document.querySelector(".board-area .board-row > .board-wrap .hb-container")!).width),
      };
      hud.undo();
      clock.undo();
      return out;
    });
    const at = `${w} × ${h}`;
    expect(g.framed, `${at}: the labeled row from 1100 px`).toBe(w >= 1100);
    expect(Math.min(...g.gaps), `${at}: each number, its label and the clock clear of the next (${g.gaps.join(", ")})`).toBeGreaterThanOrEqual(4);
    expect(g.start, `${at}: clear of the scoreboard's title`).toBeGreaterThanOrEqual(8);
    expect(g.end, `${at}: inside the window`).toBeGreaterThanOrEqual(0);
    expect(g.type, `${at}: the numbers' type`).toBeGreaterThanOrEqual(11);
    expect(g.lines, `${at}: one row`).toBeLessThanOrEqual(31);
    expect(g.row, `${at}: the row's height`).toBeLessThanOrEqual(w >= 1100 ? 40.5 : 42.5);
    if (g.framed) expect(g.words, `${at}: all six labels, the short ones over a narrow board`).toBe(w >= 1280 ? "move, picked, next cut, your place, your points, cut line" : "move, picked, next cut, place, points, cut");
    // (Over the narrowest board alone the row starts left of it, over the empty strip above the scoreboard.)
    if (g.framed) expect(g.over, `${at}: the row's start, left of the board`).toBeLessThanOrEqual(w >= 1200 ? 0 : 90);
    if (g.framed) expect(g.steady, `${at}: the numbers' places, whatever they say`).toBe(1);
    expect(Math.abs(g.board - board), `${at}: the board's size (${g.board})`).toBeLessThanOrEqual(1);
  }
  // The standings' widest row (Dec 26: the top rating's flame and four digits ran 5 px into the bank): every number clear of the next.
  for (const [w, h] of [[1100, 700], [1366, 768], [1536, 730], [1920, 1080]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    const g = await page.evaluate(async () => {
      const m = (window as any).match;
      const top = m.runner.leaderboard()[0].id;
      for (const p of m.runner.state.players) {
        if (p.id !== top) continue;
        // (A long run of perfect moves: the top rating, with its flame; 10 in a row.)
        Object.assign(p, { stageScore: 13.16, stageKept: 25.5, stageRounds: 1, bankMs: 777_000, streak: 12, lossesByStage: [Array(200).fill(0)] });
      }
      m.emit();
      await new Promise((ok) => setTimeout(ok, 1500));
      const row = document.querySelector<HTMLElement>(`.tower-side .tower-rows .tower-row:has(.t-elo .glyph-fire)`)!;
      const copy = row.cloneNode(true) as HTMLElement;
      row.after(copy);
      copy.querySelector(".t-rank")!.textContent = "34";
      copy.querySelector(".t-elo")!.lastChild!.textContent = "3400";
      const ink = (s: string) => {
        const r = document.createRange();
        r.selectNodeContents(copy.querySelector(s)!);
        return r.getBoundingClientRect();
      };
      const cells = [".t-pts", ".t-avg", ".t-elo", ".t-bank", ".t-pu"].map((s) => ({ l: ink(s).left, r: ink(s).right }));
      const rank = ink(".t-rank").right;
      const fire = copy.querySelector(".t-pos .streak-fire svg")!.getBoundingClientRect().left;
      const text = copy.innerText.split("\n").filter(Boolean).join(" ");
      const columns = getComputedStyle(copy).gridTemplateColumns.split(" ").filter((_, i) => i !== 1).join(" ");
      copy.remove();
      return { gaps: cells.slice(1).map((c, i) => Math.round((c.l - cells[i]!.r) * 10) / 10), rank: fire - rank, text, columns };
    });
    const at = `${w} × ${h}: ${g.text}`;
    expect(g.text, at).toMatch(/34 12 .*\+13\.16 [-−]12\.34 3400 12:57/);
    expect(g.columns, `${at}: the number columns, as they were`).toBe("28px 42px 36px 34px 34px 14px");
    expect(Math.min(...g.gaps), `${at}: each number clear of the next (${g.gaps.join(", ")})`).toBeGreaterThanOrEqual(2);
    expect(g.rank, `${at}: a two-digit place clear of its fire`).toBeGreaterThanOrEqual(0);
  }
  await ctx.close();
});

/**
 * Eric's column rule (Nov 25; docs/rules/eric.md, "Every computer game screen: one top line, one bottom line, equal gaps"): every column
 * shares the board's top and bottom line, its content inside that height (the chat shrinks to fit, never past the board), and the gap from
 * the left column (or, with none, the side menu) to the board equals the gap from the board to the right column, each ±1 px, at Eric's laptop
 * (1536 × 730 at 125%) and a desktop (1920 × 960). The 50 v 50 (on your own pick or watching, whichever comes, and the other one too), the
 * 1 v 1, Squads (Nov 26: its votes, a Pairs match and a Relay match), Boss alone and a raid (Nov 26: your move and the boss's turn; the
 * boss's bar is the board's top strip). The board's lines are its frame's: the
 * 50 v 50's and Squads' bottom line is under the clock's bar (mirrored under the board), the 1 v 1's its squares' foot (its own strip under
 * it). Squads' columns: the standings' box on the left; the tiny boards (in the votes, the line that says what to do) down to the panel's foot
 * (the votes' list's) on the right. Boss alone's and a raid's (Nov 26): the left column a raid's scoreboard (its table from the board's top) or
 * Boss alone's boss column (`.tower-space`, where he stands: its edge is the gap's), or a raid's scoreboard with the boss under it (the
 * scoreboard ends over him and his words); the right column the Moves panel from the board's top, then the God King (and your pawn)
 * standing on the squares' foot, the clock's bar under them.
 * The 50 v 50's opening vote too (Nov 26, the director's round 2): its column (the line that says what to do, on one line, the cards, the
 * chat) on the same lines, and nothing moves as the game begins: the board, the scoreboard and the chat are where the game's are.
 */
test("Eric's column rule (Nov 25): every column on the board's top and bottom lines, the gaps either side of the board equal: the 50 v 50 (its opening vote and both turns), the 1 v 1, Squads (its votes, Pairs and Relay), Boss alone and a raid (your move and the boss's) at 1536 × 730 and 1920 × 960", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
  test.setTimeout(24 * 60_000);
  type Lined = "crowd" | "vote" | "duel" | "squads" | "squads relay" | "squads votes" | "alone" | "raid";
  const lines = (page: Page, screen: Lined) =>
    page.evaluate((screen) => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const sq = box(".board-area .board-row > .board-wrap .hb-container");
      const wrap = document.querySelector(".board-area .board-row > .board-wrap")!;
      const bar = screen === "duel" ? 0 : parseFloat(getComputedStyle(wrap).getPropertyValue("--timer-bar-h"));
      const board = { top: sq.top, foot: sq.bottom + bar, left: sq.left, right: sq.right };
      if (screen === "alone" || screen === "raid") {
        // (Nov 26: the boss's bar is the board's top strip, the dock's row its bottom one. The column: the Moves panel from the board's top,
        // then the figures standing on the squares' foot, the clock's bar under them (your pawn's box ends at its feet; the God King's
        // unit has his crowns' 14 px row under his). The left column: a raid's scoreboard (its table from the board's top); Boss alone's
        // boss column, where he stands.)
        const moves = box(".screen.game > .mv-side");
        const pawn = document.querySelector(".boss-dock .you-pawn")?.getBoundingClientRect();
        const feet = pawn ? pawn.bottom : box(".boss-dock .gk-unit").bottom - 14;
        const left = box(screen === "alone" ? ".arena > .tower-space" : ".arena > .tower-side");
        const columns: Record<string, { top: number; foot: number }> = { "the column (the Moves panel, the figures under it)": { top: moves.top, foot: feet + bar } };
        // (A raid's left column is the scoreboard and the boss under it, standing on the squares' foot: the scoreboard ends over him, his
        // frame and his words' room, and never covers or is covered by him (the director, Nov 26).)
        let cover: number | undefined;
        if (screen === "raid") {
          const boss = box(".screen.game .boss-char.place-side");
          const art = box(".screen.game .boss-char.place-side .boss-char-sprite");
          const words = document.querySelector(".screen.game .boss-char.place-side .bc-bubble")?.getBoundingClientRect();
          columns["the left column (the scoreboard, the boss under it)"] = { top: box(".arena > .tower-side > .tower").top, foot: boss.bottom + bar };
          cover = left.bottom - Math.min(art.top, boss.top, words && words.height > 0 ? words.top : Infinity);
        }
        return { board, columns, gaps: [sq.left - left.right, moves.left - sq.right], cover };
      }
      if (screen === "duel") {
        const panel = box(".dv-side > .dv-box");
        return { board, columns: { panel: { top: panel.top, foot: panel.bottom } }, gaps: [sq.left - box(".gm-frame > .fd-side").right, panel.left - sq.right] };
      }
      if (screen.startsWith("squads")) {
        const side = box(".arena > .tower-side");
        const rows = box(".arena > .tower-side .sq-standings-rows");
        const top = box(screen === "squads votes" ? ".screen.game > .board-area > .vote-hint" : ".screen.game > .sq-boards");
        const foot = box(screen === "squads votes" ? ".screen.game > .sq-votes" : ".screen.game > .sq-panel");
        return {
          board,
          columns: { standings: { top: rows.top, foot: side.bottom }, "the column": { top: top.top, foot: foot.bottom } },
          gaps: [sq.left - side.right, top.left - sq.right],
        };
      }
      const side = box(".arena > .tower-side");
      const table = box(".arena > .tower-side > .tower");
      // (The vote's column starts with its line that says what to do, where the game's power-ups row is.)
      const slot = box(screen === "vote" ? ".screen.game > .board-area > .vote-hint" : ".screen.game > .play-footer, .screen.game > .poll");
      const chat = box(".screen.game > .under-board.side");
      return {
        board,
        columns: { scoreboard: { top: table.top, foot: side.bottom }, "the column": { top: slot.top, foot: chat.bottom } },
        gaps: [sq.left - side.right, slot.left - sq.right],
      };
    }, screen);
  const check = async (page: Page, screen: Lined, at: string) => {
    await expect.poll(async () => {
      const g = await lines(page, screen);
      return Math.max(...Object.values(g.columns).flatMap((c) => [Math.abs(c.top - g.board.top), Math.abs(c.foot - g.board.foot)]), Math.abs(g.gaps[0]! - g.gaps[1]!));
    }, { message: `${at}: settled`, timeout: 5_000 }).toBeLessThanOrEqual(1);
    const g = await lines(page, screen);
    for (const [name, c] of Object.entries(g.columns)) {
      expect(Math.abs(c.top - g.board.top), `${at}: the ${name}'s top on the board's (${c.top} v ${g.board.top})`).toBeLessThanOrEqual(1);
      expect(Math.abs(c.foot - g.board.foot), `${at}: the ${name}'s foot on the board's (${c.foot} v ${g.board.foot})`).toBeLessThanOrEqual(1);
    }
    expect(Math.abs(g.gaps[0]! - g.gaps[1]!), `${at}: the gaps either side of the board equal (${g.gaps.join(" v ")})`).toBeLessThanOrEqual(1);
    if ("cover" in g && g.cover !== undefined) expect(g.cover, `${at}: the scoreboard ends over the boss and his words`).toBeLessThanOrEqual(0);
  };
  for (const s of [REAL_SCREENS[0], REAL_SCREENS[3]]) {
    for (const screen of ["vote", "crowd", "duel", "squads", "squads relay", "squads votes", "alone", "raid"] as const) {
      const ctx = await realScreenContext(browser, s);
      const page = await ctx.newPage();
      if (screen === "squads relay" || screen === "squads votes") {
        // (Squads' Relay: its twelve tiny boards and the turn order; its votes: the lobby's first, the board with the pawns.)
        await named(page, "Wide Window");
        await page.goto(screen === "squads relay" ? "/squads/test/relay?nolanding&debug&clock=90,0,3,0" : "/squads/test?nolanding&debug&clock=90,0,3,0");
        if (screen === "squads relay") await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
        await expect(page.locator(screen === "squads relay" ? ".sq-game.sq-relay .board-area .board-wrap" : ".vote-screen .board-area .board-wrap")).toBeVisible({ timeout: 40_000 });
      } else await into(page, screen);
      await page.waitForTimeout(500);
      if (screen === "duel") await check(page, screen, `the 1 v 1 on the ${s.name}`);
      else if (screen === "alone" || screen === "raid") {
        // Your move, then the boss's turn (its own screen: the same frame, so nothing moves).
        const at = `${screen === "alone" ? "Boss alone" : "a raid"} on the ${s.name}`;
        await check(page, screen, `${at}, your move`);
        const { fen, top } = await engineTop(page);
        await submitMove(page, top[0]?.move, fen);
        await expect.poll(() => phase(page), { timeout: 30_000, intervals: [50] }).toBe("boss");
        await check(page, screen, `${at}, the boss's turn`);
      }
      else if (screen.startsWith("squads")) await check(page, screen, `Squads (${screen === "squads" ? "Pairs" : screen === "squads relay" ? "Relay" : "its votes"}) on the ${s.name}`);
      else if (screen === "vote") {
        const at = `the 50 v 50's opening vote on the ${s.name}`;
        await check(page, screen, at);
        // Its line that says what to do is one line, all of it in view (beside the gear, the column's first line).
        const hint = await page.locator(".vote-hint").evaluate((e) => ({ h: e.getBoundingClientRect().height, line: parseFloat(getComputedStyle(e).lineHeight), over: e.scrollWidth - e.clientWidth, text: e.textContent }));
        expect(hint.over, `${at}: "${hint.text}" fits its line`).toBeLessThanOrEqual(0);
        const range = await page.locator(".vote-hint").evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length; });
        expect(range, `${at}: "${hint.text}" on one line`).toBe(1);
        // Nothing moves as the game begins: the board, the scoreboard and the chat where the game's are.
        const places = () =>
          page.evaluate(() => {
            const at = (s: string) => {
              const r = document.querySelector(s)!.getBoundingClientRect();
              return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v));
            };
            return { board: at(".board-area .board-row > .board-wrap .hb-container"), scoreboard: at(".arena > .tower-side"), chat: at(".screen.game > .under-board.side") };
          });
        const before = await places();
        await expect.poll(() => phase(page), { timeout: 180_000, intervals: [100] }).toMatch(/^(play|watching)$/);
        await page.waitForTimeout(300);
        const after = await places();
        for (const k of Object.keys(before) as (keyof typeof before)[])
          before[k].forEach((v, i) => expect(Math.abs(after[k][i]! - v), `${at}: the ${k} in the same place at move 1 (${before[k]} → ${after[k]})`).toBeLessThanOrEqual(1));
      } else {
        // Both turns: your team's pick and the other team's vote, in the order they come.
        const seen = new Set<string>();
        for (let i = 0; i < 2; i++) {
          await expect.poll(() => phase(page), { timeout: 90_000, intervals: [100] }).toMatch(seen.size ? new RegExp(`^(${["play", "watching"].filter((k) => !seen.has(k)).join("|")})$`) : /^(play|watching)$/);
          const k = await phase(page);
          await check(page, screen, `the 50 v 50 on the ${s.name}, ${k === "play" ? "your pick" : "watching"}`);
          seen.add(k);
          // (Your pick in, so the turn ends and the other team's comes.)
          if (k === "play") {
            const { fen, top } = await engineTop(page);
            await submitMove(page, top[0]?.move, fen);
          }
        }
      }
      await ctx.close();
    }
  }
});


const TOUCH = ["390x844", "430x932", "768x1024", "844x390", "1024x768", "1180x820"] as const;
// (768 × 1024 since Dec 2, #1174: an upright touch screen 700 px wide or more takes the phone's layout at the window's full width (Eric,
// Dec 2; media.ts), so the board is 693 px there (672 in a duel), was 531 in the phone's column.)
// (1024 × 768 and 1180 × 820 since Dec 13: a touch screen on its side, a tablet, lays its page out as the laptop's, 1366 px wide in a 768 px
// frame (tablet-across.ts, Dec 8 and Dec 13), so these are the laptop's boards in CSS px of that page, lower by the frame's bar above it.
// Until the window re-checked on resize (Dec 13) this test's resized window kept the phone's layout there, and its numbers were that.)
const MAIN_TOUCH: Record<"alone" | "crowd" | "duel", Record<(typeof TOUCH)[number], [number, number, number]>> = {
  alone: { "390x844": [14, 153, 360], "430x932": [14, 153, 400], "768x1024": [37, 153, 693.3], "844x390": [292, 175, 259], "1024x768": [358, 203.3, 642.7], "1180x820": [358, 165.8, 642.7] },
  crowd: { "390x844": [14, 70, 360], "430x932": [14, 70, 400], "768x1024": [87, 70, 592], "844x390": [292, 85, 259], "1024x768": [458, 172, 589.3], "1180x820": [458, 134.5, 589.3] },
  duel: { "390x844": [14, 90, 360], "430x932": [14, 90, 400], "768x1024": [47, 90, 672], "844x390": [312, 104, 219], "1024x768": [292, 180, 658.7], "1180x820": [292, 142.5, 658.7] },
};
async function touchPage(browser: Browser) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 844 } });
  return { ctx, page: await ctx.newPage() };
}
for (const screen of ["alone", "crowd", "duel"] as const) {
  test(`phones and tablets: ${screen}'s board box is a player's at 390 × 844, 430 × 932, 768 × 1024, a phone on its side and a tablet on its side`, async ({ browser }) => {
    test.skip(test.info().project.name !== "desktop", "it opens its own phone windows; once is enough");
    test.setTimeout(4 * 60_000);
    const { ctx, page } = await touchPage(browser);
    await into(page, screen);
    await page.waitForTimeout(1_500);
    for (const size of TOUCH) {
      const [w, h] = dims(size);
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(900);
      const b = (await look(page)).board;
      const [x, y, s] = MAIN_TOUCH[screen][size];
      const at = `${screen} ${size}`;
      expect(Math.abs(b.x - x), `${at}: the board's left (${b.x})`).toBeLessThanOrEqual(1);
      expect(Math.abs(b.y - y), `${at}: the board's top (${b.y})`).toBeLessThanOrEqual(1);
      expect(Math.abs(side(b) - s), `${at}: the board's side (${side(b)})`).toBeLessThanOrEqual(1);
    }
    await ctx.close();
  });
}

/**
 * Nov 1 (docs/decisions/2026-11-01-game-screens-computer.md): on a computer a boss battle has no title line: the boss's bar is
 * the top of the screen, its "Move N" left of the status, the admins' ⚡ and 🐟 and the gear at the top of the column beside the
 * board, the move list under them. The Crowd keeps its title line.
 */
test("a computer's boss screen: no title line; the boss's bar at the top, 'Move 1' left of its status; the gear at the column's top, beside the board; the Crowd keeps its title line", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
  test.setTimeout(6 * 60_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await into(page, "alone");
  await expect(page.locator(".screen.game > .hud-row"), "no title line").toHaveCount(0);
  const bar = (await page.locator(".screen.game > .boss-bar").boundingBox())!;
  expect(bar.y, "the boss's bar at the window's top").toBeLessThanOrEqual(8);
  const move = page.locator(".boss-bar .boss-move");
  await expect(move).toHaveText(/^Move 1$/);
  const [mv, st] = await Promise.all([move.boundingBox(), page.locator(".boss-bar .boss-next").boundingBox()]);
  expect(mv!.x + mv!.width, "'Move 1' left of the status").toBeLessThanOrEqual(st!.x + 1);
  const gear = page.locator(".screen.game > .gm-tools").getByRole("button", { name: "Match options" });
  await expect(gear).toHaveCount(1);
  const gb = (await gear.boundingBox())!;
  const board = (await look(page)).board;
  expect(gb.x, "the gear beside the board").toBeGreaterThanOrEqual(board.r);
  expect(gb.y, "the gear at the board's top").toBeLessThanOrEqual(board.y + 28);
  const crowd = await ctx.newPage();
  await into(crowd, "crowd");
  await expect(crowd.locator(".screen.game > .hud-row"), "the Crowd keeps its title line").toHaveCount(1);
  await ctx.close();
});

/**
 * Nov 14 (Eric: "put the chat box below [the moves], make it the same width"; styles.css, `.under-board.side` under `.mv-side`):
 * a boss battle's chat box sits under the moves panel, the same left edge and width, 12 px under it, and its foot stops above the
 * God King's line (the room he and your pawn stand in). A bot raid has no chat, so one is put in the screen for the check: this
 * tests the placement only, not what the chat shows.
 */
test("a computer's boss battle with chat: the chat box under the moves, the same left edge and width, 12 px under them, above the God King", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
  test.setTimeout(4 * 60_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await into(page, "alone");
  for (const size of ["1280x800", "1920x1080"] as Size[]) {
    const [w, h] = dims(size);
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const ub = document.createElement("div");
      ub.className = "under-board side";
      ub.setAttribute("data-probe", "chat");
      ub.innerHTML = '<div class="qchat"></div>';
      document.querySelector(".screen.game")!.appendChild(ub);
    });
    const g = await page.evaluate(() => {
      const box = (s: string) => {
        const e = document.querySelector(s);
        return e ? e.getBoundingClientRect() : null;
      };
      const r = (b: DOMRect | null) => (b ? { x: b.left, y: b.top, r: b.right, b: b.bottom } : null);
      return { moves: r(box(".mv-side")), chat: r(box('[data-probe="chat"]')), king: r(box(".boss-dock .gk-unit")) };
    });
    const at = `alone ${size} with chat`;
    expect(g.moves && g.chat, `${at}: the moves and the chat box`).toBeTruthy();
    expect(Math.abs(g.chat!.x - g.moves!.x), `${at}: the chat's left edge the moves'`).toBeLessThanOrEqual(1);
    expect(Math.abs(g.chat!.r - g.moves!.r), `${at}: the chat's width the moves'`).toBeLessThanOrEqual(1);
    expect(Math.abs(g.chat!.y - g.moves!.b - 12), `${at}: 12 px under the moves`).toBeLessThanOrEqual(1.5);
    if (g.king) expect(g.chat!.b, `${at}: the chat's foot above the God King's line`).toBeLessThanOrEqual(g.king.y);
    await page.evaluate(() => document.querySelector('[data-probe="chat"]')?.remove());
  }
  await ctx.close();
});

/**
 * The front door's side menu on a computer's game screens (Boss alone, the Crowd, 1 v 1, Squads): its labels wherever the board keeps its
 * size, else icons only (the labels as tooltips, read by screen readers). Eric's order (Nov 25, round 2: "why would this be the case when
 * there's ample room on the right to shrink the chat box in order to make the left menus their necessary size";
 * docs/decisions/2026-11-25-menu-labels-2.md): the board never shrinks for the menu; the labels show; the column beside the board narrows
 * first, to its least (280 px); icons only where the board would still shrink. On Eric's laptop (1536 × 730 at 125%) that's every game
 * screen; the 1 v 1 and the 50 v 50 are checked here. (Round 1, the same day: labels where the board and that column were both unchanged;
 * before it, from 1800 px only.) A phone and a touch tablet have none (the touch test above keeps their boards to the pixel).
 */
test("a computer's game screens: the side menu is on each; its labels wherever the board keeps its size, the column beside it narrowing first to 280 px (Eric's laptop: the 1 v 1's; the 50 v 50's board would shrink, so icons), else icons with the labels as tooltips", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
  test.setTimeout(12 * 60_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  // (Daily Quests (Eric, Nov 10): its tooltip says "Sign in for quests" while quests aren't yours. The season ladder's Ladder since Nov 25; the Weekly Cup's Events under it since Dec 3.)
  const items = ["Main menu", "Handbook", "Chess Town", "Boss Battle", "Play with friends", "Ladder", "Events", "Daily Quests", "Shop & crates", "Inventory", "Profile", "Settings"];
  const check = async (at: string, labels: boolean) => {
    const side = page.locator(".gm-frame > .fd-side");
    await expect(side, `${at}: the side menu`).toBeVisible();
    await expect(side.locator(".fd-menu-item"), `${at}: its items`).toHaveCount(items.length);
    for (const name of items)
      await expect(side.getByRole("button", { name, exact: true }), `${at}: ${name}`).toHaveAttribute("title", name === "Daily Quests" ? /^(Daily Quests|Sign in for quests)$/ : name);
    const w = (await side.boundingBox())!.width;
    const label = (await side.locator(".fd-menu-item > span:last-child").first().boundingBox())!;
    expect(Math.abs(w - (labels ? 232 : 80)), `${at}: the menu ${w} px wide`).toBeLessThanOrEqual(1);
    if (labels) expect(label.width, `${at}: its labels show`).toBeGreaterThan(20);
    else expect(label.width, `${at}: icons only (the label read by screen readers, not seen)`).toBeLessThanOrEqual(2);
  };
  await into(page, "alone");
  await check("alone 1280 x 800", false);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(500);
  await check("alone 1366 x 768", false);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  await check("alone 1440 x 900", false);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(500);
  await check("alone 1920 x 1080", true);
  await page.setViewportSize({ width: 1280, height: 800 });
  // (1280 × 800: the 1 v 1's board keeps its size with the labels, its column 340 → 280; the others' would shrink.)
  for (const screen of ["crowd", "duel", "squads"] as Screen[]) {
    await into(page, screen);
    await check(`${screen} 1280 x 800`, screen === "duel");
  }
  await ctx.close();
  // Eric's laptop (1536 × 730 at 125%; Eric's order, Nov 25 round 2): the labels on the 1 v 1. The board (its box, laid out at once) the size it
  // is with icons only, inside its column; the column beside it narrowed no further than its least, 280 px; the 1 v 1's board 621. The 50 v 50
  // (Nov 26, its frame: the board 634, was 560): icons, as its board would shrink with the labels (627), the column at its least already.
  const laptop = REAL_SCREENS[0];
  for (const screen of ["duel", "crowd"] as Screen[]) {
    const lc = await realScreenContext(browser, laptop);
    const lp = await lc.newPage();
    await into(lp, screen);
    await lp.waitForTimeout(300);
    const at = `${screen} on the ${laptop.name}`;
    const side = lp.locator(".gm-frame > .fd-side");
    const drawn = (await lp.locator(`.board-area .board-row > .board-wrap ${BOARD_SEL.container}`).boundingBox())!.width;
    const board = (menu: string) =>
      lp.evaluate((menu) => {
        document.getElementById("probe-menu")?.remove();
        if (menu) document.head.insertAdjacentHTML("beforeend", `<style id="probe-menu">.gm-frame { --gm-menu: ${menu} !important; }</style>`);
        const b = document.querySelector(".board-area .board-row > .board-wrap")!.getBoundingClientRect();
        const a = document.querySelector(".board-area")!.getBoundingClientRect();
        const column = parseFloat(getComputedStyle(document.querySelector(".screen.game")!).gridTemplateColumns.split(" ").pop()!);
        return { w: b.width, inside: b.left >= a.left - 0.5 && b.right <= a.right + 0.5, column };
      }, menu);
    if (screen === "crowd") {
      expect(Math.abs((await side.boundingBox())!.width - 80), `${at}: icons only`).toBeLessThanOrEqual(1);
      expect(Math.abs(drawn - 633.6), `the 50 v 50's board on the ${laptop.name}: 634`).toBeLessThanOrEqual(1);
      const icons = await board("80px");
      const labels = await board("232px");
      await board("");
      expect(labels.w, `${at}: the labels would shrink the board (${labels.w} v ${icons.w})`).toBeLessThan(icons.w - 0.5);
      await lc.close();
      continue;
    }
    expect(Math.abs((await side.boundingBox())!.width - 232), `${at}: the labels`).toBeLessThanOrEqual(1);
    expect((await side.locator(".fd-menu-item > span:last-child").first().boundingBox())!.width, `${at}: its labels show`).toBeGreaterThan(20);
    const shown = await board("");
    const icons = await board("80px");
    await board("");
    expect(shown.inside, `${at}: the board inside its column`).toBe(true);
    expect(Math.abs(shown.w - icons.w), `${at}: the board with the labels (${shown.w}) as with icons only (${icons.w})`).toBeLessThanOrEqual(0.5);
    expect(shown.column, `${at}: the column beside the board (${icons.column} with icons) no narrower than its least`).toBeGreaterThanOrEqual(280);
    expect(Math.abs(drawn - 621), `the 1 v 1's board on the ${laptop.name}: 621`).toBeLessThanOrEqual(1);
    await lc.close();
  }
});

/**
 * Nov 1: the side menu leaves a match the way the gear's Resign or Leave does: its confirm first (Cancel keeps the battle on),
 * then the match is out and the page it asked for is shown.
 */
test("a computer's side menu on a boss battle: its confirm first (Cancel keeps the battle), then the match is out and the page it asked for shows", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer only; it opens its own windows");
  test.setTimeout(6 * 60_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await into(page, "alone");
  const side = page.locator(".gm-frame > .fd-side");
  await side.getByRole("button", { name: "Settings", exact: true }).click();
  const ask = page.getByRole("alertdialog");
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  await expect.poll(() => phase(page)).toBe("play");
  await side.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)$/ }).click();
  await expect(page.locator(".fd-root.fd-on-settings"), "the page it asked for").toBeVisible({ timeout: 30_000 });
  await ctx.close();
});

