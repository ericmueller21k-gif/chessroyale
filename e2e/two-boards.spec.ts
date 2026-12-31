// The two-board match (Dec 17; docs/areas/two-boards.md): its test address, /?twoboards=1, plays two roster bosses at once, one board
// each, under one clock. A match played to a win (a real move by taps on the top board, the God King's board pick, each board won through
// the admins' end hook), one lost (Play again restarting both boards), its match challenges (`&challenges=`), the clock running out, and
// nothing scrolling. And in the token maze (Dec 22): the pair's match beside a normal minion's fight, and kept through a reload and a hidden tab.
import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { backStays, asAdmin, keepMazeRun, pickMove, test, tokenWalk } from "./helpers.ts";
import sizes from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { LITTLE_REINDEER_LINES, LITTLE_SNOWMAN_LINES } from "../packages/app/src/dungeon/holiday/lines.ts";
import "../packages/app/src/characters/champions-all.ts";
import { CHAMPION_VOICES } from "../packages/app/src/characters/champion-voices.ts";
import { KING_LINES } from "../packages/app/src/godKing.ts";
import { TEACHING_LINES } from "../packages/app/src/power-tips.ts";
import { plainLine } from "../packages/app/src/speech-icons.ts";
import BOSS_WORDS from "../packages/app/src/i18n/boss/en.json" with { type: "json" };

/** The match's own words, as i18n/boss has them (the pick's with the God King's "he"). */
const L = {
  wonMark: BOSS_WORDS["boss.two.wonMark"],
  pickMove: BOSS_WORDS["boss.two.pickMove"].replace("{champion|he|she}", "he"),
  resignNote: BOSS_WORDS["boss.two.resignNote"],
  resultWon: BOSS_WORDS["boss.two.won"],
  resultLost: (name: string) => `${name} wins`,
  resultTime: BOSS_WORDS["boss.two.time"],
};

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
  // (Nor can anything slide the match inside it, as bringing a button into view did.)
  const slid = await page.evaluate(() => {
    const e = document.querySelector(".tb-screen")!;
    e.scrollTo(50, 50);
    return [e.scrollLeft, e.scrollTop];
  });
  expect(slid, "the match slid inside its screen").toEqual([0, 0]);
  for (let i = 0; i < 2; i++) {
    const b = (await page.locator(".tb-pane .board-wrap").nth(i).boundingBox())!;
    expect(b.y, `board ${i + 1}'s top`).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, `board ${i + 1}'s foot`).toBeLessThanOrEqual(s.ih);
    expect(b.x + b.width, `board ${i + 1}'s right`).toBeLessThanOrEqual(s.iw);
  }
}

/** Where everything that keeps its place stands (each board, bar, row and move list, your pawn and the God King). */
const places = (page: Page) =>
  page.evaluate(() => [".tb-pane .board-wrap", ".tb-pane .boss-bar", ".tb-pane .boss-dock-status", ".tb-pane .mv-side", ".tb-screen > .boss-dock .gk-unit", ".tb-screen > .boss-dock .you-pawn", ".tb-top"].flatMap((q) => [...document.querySelectorAll<HTMLElement>(q)].map((e) => `${q} ${e.offsetWidth}x${e.offsetHeight} ${["x", "y"].map((k) => Math.round(e.getBoundingClientRect()[k as "x"])).join(",")}`)));

/** On the page: through a whole attack on board `b`, the frames its minion's line is up, how many have it over a figure's drawn box, and its places. */
const lineOverFigures = (b: number) =>
  new Promise<{ frames: number; over: number; places: number[] }>((done) => {
    const pane = document.querySelectorAll(".tb-pane")[b]!;
    const places = new Set<number>();
    let frames = 0;
    let over = 0;
    let was = false;
    const look = () => {
      const on = !!pane.querySelector(".king-attack.on");
      if (was && !on) return done({ frames, over, places: [...places] });
      was = on;
      const words = on && [...pane.querySelectorAll<HTMLElement>(".bc-bubble")].find((e) => e.getClientRects().length);
      if (words) {
        const w = words.getBoundingClientRect();
        frames++;
        places.add(words.offsetTop);
        const covers = [...pane.querySelectorAll<HTMLCanvasElement>(".ka-boss canvas, .ls-god canvas")].some((cv) => {
          // (The box of what's drawn: a figure's frame has clear room round it.)
          const { width: cw, height: ch } = cv;
          const d = cv.getContext("2d")!.getImageData(0, 0, cw, ch).data;
          let [x0, x1, y0, y1] = [cw, -1, ch, -1];
          for (let y = 0; y < ch; y++)
            for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3]! > 40) [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
          if (x1 < 0) return false;
          if (cv.closest(".flip")) [x0, x1] = [cw - 1 - x1, cw - 1 - x0];
          const r = cv.getBoundingClientRect();
          const k = r.width / cw;
          return w.left < r.left + (x1 + 1) * k && w.right > r.left + x0 * k && w.top < r.top + (y1 + 1) * k && w.bottom > r.top + y0 * k;
        });
        if (covers) over++;
      }
      requestAnimationFrame(look);
    };
    look();
  });

test.describe("the two-board match", () => {
  test("played to a win: a move by taps, the God King's board pick, a won board waiting for the other, nothing scrolling", async ({ page }) => {
    test.setTimeout(4 * 60_000);
    await asAdmin(page);
    await page.goto(TB);
    await bothYourMove(page);
    await backStays(page);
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
    const stood = await places(page);
    await endBoard(page, 0, "crowd");
    await expect(page.locator(".tb-pane").nth(0)).toHaveClass(/tb-won/, { timeout: 60_000 });
    expect(await places(page), "nothing moves as one board ends first").toEqual(stood);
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

  test("the Last Stand hides the attacker's own figure alone: the other board's boss stands where he was", async ({ page }) => {
    test.setTimeout(2 * 60_000);
    // (A tablet upright on the phone project: his line beside the board was over the two figures there.)
    if (test.info().project.name === "phone") await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(`${TB}&laststand=1&tb1=little-snowman&tb2=little-reindeer`);
    await bothYourMove(page);
    // (Each board's figure, seen or not, in every frame the attacker is on the second board.)
    const seen = page.evaluate(
      () =>
        new Promise<string[]>((done) => {
          const out = new Set<string>();
          let was = false;
          const look = () => {
            const on = !!document.querySelector(".king-attack.on");
            // (His line keeps clear of the two figures on the board's lower half: over its upper half, or off it.)
            const words = on && [...document.querySelectorAll(".tb-pane:last-child .bc-bubble")].map((e) => e.getBoundingClientRect()).find((r) => r.width);
            const board = document.querySelector(".tb-pane:last-child .board-wrap")!.getBoundingClientRect();
            if (words) out.add(words.right <= board.left || words.bottom <= board.top + board.height / 2 ? "his line clear" : "his line over the figures");
            if (on) out.add([...document.querySelectorAll(".tb-pane")].map((p) => [...p.querySelectorAll(".boss-char-sprite")].filter((e) => e.getClientRects().length).map((e) => getComputedStyle(e).visibility)).join(" | "));
            if (was && !on) return done([...out]);
            was = on;
            requestAnimationFrame(look);
          };
          look();
        }),
    );
    const t = await page.evaluate(() => {
      const v = (window as any).twoBoards.boards[1].view;
      return { fen: v.phase.board.fen as string, allowed: (v.boss?.powers?.allowed ?? null) as string[] | null };
    });
    await page.evaluate((m) => (window as any).twoBoards.boards[1].view.submit(m), pickMove(t.fen, { allowed: t.allowed }));
    expect((await seen).sort()).toEqual(["his line clear", "visible | hidden"]);
  });

  for (const [width, height] of [[360, 640], [390, 844], [430, 932], [768, 1024]] as const)
    test(`the minion's line as it attacks the God King on the fifth rank covers neither of them, on either board (${width} x ${height})`, async ({ page }) => {
      test.skip(test.info().project.name !== "phone", "a phone's and an upright tablet's place for his line");
      test.setTimeout(4 * 60_000);
      await page.setViewportSize({ width, height });
      for (const b of [0, 1]) {
        await page.goto(`${TB}&tb1=little-snowman&tb2=little-reindeer`);
        await bothYourMove(page);
        // (A pawn two squares up, then the Last Stand called on its next step, on the three files at the board's left, where the line stands.)
        for (const step of [2, 1]) {
          await expect.poll(() => waiting(page, b), { timeout: 60_000 }).toBe(true);
          const t = await turnOn(page, b);
          const [from, on] = t.side === "w" ? (step === 2 ? [2, 4] : [4, 5]) : step === 2 ? [7, 5] : [5, 4];
          const files = t.side === "w" ? ["a", "b", "c"] : ["h", "g", "f"];
          const m = new Chess(t.fen).moves({ verbose: true }).find((m) => m.piece === "p" && files.some((f) => m.from === `${f}${from}` && m.to === `${f}${on}`))!;
          if (step === 1) await page.evaluate((b) => ((window as any).twoBoards.boards[b].view.runner.forceLastStand = true), b);
          await page.evaluate(([b, m]) => (window as any).twoBoards.boards[b as number].view.submit(m), [b, `${m.from}${m.to}`] as const);
          if (step === 2) await expect.poll(() => waiting(page, b), { timeout: 30_000 }).toBe(false);
        }
        const seen = await page.evaluate(lineOverFigures, b);
        expect(seen.frames, `board ${b + 1}: his line showed`).toBeGreaterThan(5);
        expect(seen.over, `board ${b + 1}: frames with his line over a figure's box`).toBe(0);
        expect(seen.places, `board ${b + 1}: his line keeps one place`).toHaveLength(1);
      }
    });

  test("the clock running out loses the match", async ({ page }) => {
    test.setTimeout(2 * 60_000);
    await page.goto(`${TB}&tbclock=3&tbinc=0`);
    await expect(page.locator(".es-screen")).toContainText(L.resultTime, { timeout: 90_000 });
    expect(await page.evaluate(() => (window as any).twoBoards.result)).toMatchObject({ won: false, end: "time" });
  });
});

/** The maze with a run stopped by `minion`, whose fight then starts (the pair's: Cocoa). */
/** The maze kept with this minion's fight waiting: the next load goes into it. */
async function mazeAt(page: Page, minion: "cocoa" | "tinsel") {
  // (By tokens, where a loss costs a life. Set on this page's own context: many tests here open their own.)
  await tokenWalk(page.context());
  await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
  const beaten = minion === "cocoa" ? ["jingle", "tinsel", "sprout"] : ["jingle", "sprout"];
  await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion, from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
}
async function mazeFight(page: Page, minion: "cocoa" | "tinsel") {
  await mazeAt(page, minion);
  await page.reload();
  if (minion === "cocoa") return bothYourMove(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind === "play").catch(() => false), { timeout: 90_000 }).toBe(true);
}
const longest = (lines: object) => (Object.values(lines) as string[][]).flat().reduce((a, b) => (b.length > a.length ? b : a));
const LONGEST = [longest(LITTLE_SNOWMAN_LINES), longest(LITTLE_REINDEER_LINES)];
/** The God King's four longest tips and his longest line, and each champion's with lines of his own. */
const KING_LONGEST = [...[...TEACHING_LINES].sort((a, b) => b.length - a.length).slice(0, 4), ...[KING_LINES, ...Object.values(CHAMPION_VOICES).flatMap((v) => (v.lines ? [v.lines] : []))].map(longest)];
/** On the page: what the God King's bubble covers or passes: a button, a word, a board, the pieces taken, your pawn, a move list, the window. */
const kingBubbleOver = () => {
  const r = document.querySelector(".gk-bubble")!.getBoundingClientRect();
  const over = [...document.querySelectorAll(".tb-top button, .tb-clock, .boss-name, .boss-next, .boss-dock-status, .nav-btn, .board-wrap, .cap-line, .mv-side, .you-pawn")].filter((e) => ((o) => o.width > 0 && r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom)(e.getBoundingClientRect()));
  return [...over.map((e) => e.className), ...(r.left < 0 || r.right > document.documentElement.clientWidth || r.bottom > innerHeight ? ["the window's edge"] : [])];
};
/** On the page: each board's words that its minion's bubble would cover with `lines` in it. */
const bubbleOver = (lines: string[]) =>
  [...document.querySelectorAll(".tb-pane")].flatMap((pane, i) => {
    const b = document.createElement("div");
    const side = pane.querySelector(".boss-char.place-side");
    b.className = `bc-bubble${side ? "" : " bc-bar-bubble"}`;
    b.innerHTML = '<span class="speech-clip"></span>';
    b.firstElementChild!.textContent = lines[i]!;
    (side ?? pane.querySelector(".boss-bar")!).append(b);
    const r = b.getBoundingClientRect();
    const over = [...document.querySelectorAll(`.tb-clock, .boss-name, .boss-next, .boss-dock-status, .mv-side${side ? ", .board-wrap" : ""}`)].filter((e) => ((o) => r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom)(e.getBoundingClientRect()));
    const cut = r.width < 60 || r.left < 0 || r.right > innerWidth || b.firstElementChild!.scrollHeight > b.firstElementChild!.clientHeight + 1;
    b.remove();
    return [...over.map((e) => `${i}: ${e.className}`), ...(cut ? [`${i}: cut`] : [])];
  });
/** On the page: the Last Stand's longest lines, in the dock's own marks (DockWords.tsx), that a board's status box (or a normal fight's) cuts,
 * leaves a part of out (but "She takes the blow!" beside the move taken back), or draws under 11 px. The box is narrowed for a moment, so it fits them as it does any line, and gets its own back. */
const standLinesCut = async () => {
  const t = document.querySelector<HTMLElement>(".boss-dock-status .dk-text")!;
  const own = [...t.childNodes];
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
  const refit = async () => {
    t.style.maxWidth = `${t.clientWidth - 20}px`;
    await frames();
    t.style.maxWidth = "";
    await frames();
  };
  const bad: string[] = [];
  const long = (x: string) => `<span class="dk-long">${x}</span>`;
  const short = (x: string) => `<span class="dk-short" data-s="${x}"></span>`;
  const extra = (x: string) => `<span class="dk-extra">${x}</span>`;
  const crown = extra(`<span class="glyph glyph-crown"><svg viewBox="0 0 24 24"></svg></span> `);
  const blunder = (move: string) => `${extra("?? ")}${long("Blunder: ")}${move}`;
  const chances = (from: number, to: number) => `${long(`Your chances ${from}% → ${to}%`)}${extra(short("Chances "))}${short(`${from}→${to}%`)}`;
  const lines = [
    [blunder("Nbxd7+"), chances(53, 50)],
    [blunder("Nbxd7+"), chances(100, 44)],
    [blunder("a3"), chances(100, 44)],
    [blunder("exd8=Q+"), chances(100, 44)],
    [blunder("exd8=Q+"), `${long("Throws the game away")}${short("Loses the game")}`],
    [blunder("Nbxd7+"), `${long("Throws the game away")}${short("Loses the game")}`],
    [blunder("Nbxd7+"), "Loses your knight"],
    [`${long(crown)}She takes ${long("the blow")}${short("it")}!`, `Nbxd7+ ${long("is ")}taken back`],
    [`${crown}${long("The Storm Wizard")}${short("He")} has fallen`, `${long("The crowd picks")}${short("Pick")} again`],
    [`${crown}${long("The God Queen")}${short("She")} has fallen`, `${long("She leaves you ")}<span class="glyph glyph-bolt"><svg viewBox="0 0 24 24"></svg></span>×3${extra(short(" for you"))}`],
    [`${long("Tap the board she plays on.")}${short("Tap a board.")}`, ""],
  ] as const;
  for (const [a, b] of lines) {
    const d = document.createElement("div");
    d.innerHTML = `<span class="dock-line${a.includes("takes") ? " dk-extra" : ""}"><strong class="bad blunder-mark">${a}</strong></span>${b && `<span class="dock-line stand-line ${a.includes("Blunder") ? "blunder-words" : "muted"}">${b}</span>`}`;
    t.replaceChildren(...d.childNodes);
    await refit();
    const parts = [...t.children] as HTMLElement[];
    const cut = t.scrollWidth > t.clientWidth || t.offsetHeight > t.parentElement!.clientHeight || parts.some((e) => (!e.offsetWidth && !e.classList.contains("dk-extra")) || e.scrollWidth > e.clientWidth);
    const small = parts.some((e) => parseFloat(getComputedStyle(e).fontSize) < 11);
    if (cut || small) bad.push(`${t.textContent} in ${t.clientWidth} px, ${t.className}${cut ? ", cut" : ""}${small ? ", too small" : ""}`);
  }
  t.replaceChildren(...own);
  await refit();
  return bad;
};
/** On the page: what the first board's status box says now, and whether any of it is cut. */
const saysWhole = () => {
  const t = document.querySelector<HTMLElement>(".tb-one .boss-dock-status .dk-text")!;
  const words = (n: Node): string => (n instanceof HTMLElement ? (getComputedStyle(n).display === "none" ? "" : (n.dataset.s ?? [...n.childNodes].map(words).join(""))) : (n.textContent ?? ""));
  const cut = t.scrollWidth > t.clientWidth || t.offsetHeight > t.parentElement!.clientHeight || ([...t.children] as HTMLElement[]).some((e) => e.scrollWidth > e.clientWidth);
  return `${words(t).trim().replace(/\s+/g, " ")}${cut ? ` (cut in ${t.clientWidth} px)` : ""}`;
};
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
    const movesOnWon = () => page.evaluate(() => (window as any).twoBoards.boards[0].view.moves.length as number);
    const moved = await movesOnWon();
    // (Drawn the same too: your side at its foot, every piece in its place.)
    const wonBoard = () =>
      page.locator(".tb-pane .board").first().evaluate((b) => [b.className.match(/orientation-\w+/)![0], ...[...b.querySelectorAll<HTMLElement>("piece[data-square]")].map((e) => `${e.dataset.square} ${e.className.replace(" anim", "")}`).sort()]);
    const stood = await wonBoard();
    for (let i = 0; i < 2; i++) {
      await again();
      await expect.poll(() => waiting(page, 1), { timeout: 90_000 }).toBe(true);
      expect(await page.evaluate(() => (window as any).twoBoards.outcomes)).toEqual(["won", null]);
      await expect.poll(movesOnWon, { message: "the won board's moves, none played twice" }).toBe(moved);
      await expect.poll(wonBoard, { message: "the won board as it stood" }).toEqual(stood);
    }
    await endBoard(page, 1, "crowd");
    await expect(page.locator(".es-screen")).toContainText(L.resultWon, { timeout: 60_000 });
    await again();
    await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.()), { timeout: 20_000 }).toMatchObject({ fight: null, lives: 1, beaten: ["jingle", "tinsel", "sprout", "cocoa", "nutmeg"] });
  });

  test("an admin's trophy and engine move are there as in a normal fight; the trophy wins both boards, and the maze has the pair beaten", async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await asAdmin(page);
    // (Eric, Dec 22: "I also lost my trophy". The testing buttons: in the top line here; a normal fight's are there on a computer and by your pawn on a phone.)
    const buttons = async () => (await page.locator(".gk-tool:visible").evaluateAll((es) => es.map((e) => e.className)));
    await mazeFight(page, "tinsel");
    const normal = await buttons();
    expect(normal.join()).toContain("win-form");
    // (While the bosses load, no button that does nothing: each board's loading card without its own Leave; the gear's Resign leaves.)
    await page.addInitScript(() => {
      const seen = ((window as any).loadingCards = { cards: 0, leaves: 0 });
      new MutationObserver(() => {
        seen.cards = Math.max(seen.cards, document.querySelectorAll(".tb-pane .boss-loading").length);
        seen.leaves = Math.max(seen.leaves, document.querySelectorAll(".tb-pane .boss-loading-leave").length);
      }).observe(document, { childList: true, subtree: true });
    });
    await mazeFight(page, "cocoa");
    expect(await page.evaluate(() => (window as any).loadingCards)).toEqual({ cards: 2, leaves: 0 });
    expect(await buttons()).toEqual(normal);
    await page.locator(".engine-move:visible").click();
    await expect.poll(() => page.evaluate(() => (window as any).twoBoards.boards[0].view.phase.board?.ply ?? 0), { timeout: 60_000 }).toBeGreaterThan(0);
    await page.locator(".win-form:visible").click();
    await expect(page.locator(".win-form:visible")).toBeDisabled();
    await expect.poll(() => waiting(page, 1), { timeout: 60_000 }).toBe(true);
    const t = await turnOn(page, 1);
    await page.evaluate((m) => (window as any).twoBoards.boards[1].view.submit(m), pickMove(t.fen, { allowed: t.allowed }));
    await expect(page.locator(".es-screen")).toContainText(L.resultWon, { timeout: 60_000 });
    await page.getByRole("button", { name: "Back to the dungeon" }).click();
    await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.()), { timeout: 20_000 }).toMatchObject({ fight: null, lives: 1, beaten: ["jingle", "tinsel", "sprout", "cocoa", "nutmeg"] });
  });

  test("the match pays what one normal minion's fight pays, once: a reload mid-match, then its result sent again", async ({ browser }) => {
    test.setTimeout(4 * 60_000);
    // (Eric, Dec 22: "same xp". A new account each, their fights counted as 12 minutes (?xpgame, put in the start itself: a match's
    // address carries no switches), won by the trophy.)
    const fight = async (minion: "cocoa" | "tinsel") => {
      const page = await (await browser.newContext()).newPage();
      const sent: { body: any; xp: any }[] = [];
      const starts: string[] = [];
      await page.route("**/api/xp/solo/start", (route) => {
        starts.push(route.request().url());
        return route.continue({ postData: JSON.stringify({ ...route.request().postDataJSON(), xpgame: 12 }) });
      });
      page.on("response", async (r) => {
        if (!r.url().endsWith("/api/results")) return;
        sent.push({ body: r.request().postDataJSON(), xp: (await r.json().catch(() => null))?.xp });
      });
      await asAdmin(page);
      await mazeFight(page, minion);
      if (minion === "cocoa") {
        const t = await turnOn(page, 0);
        await page.evaluate((m) => (window as any).twoBoards.boards[0].view.submit(m), pickMove(t.fen, { allowed: t.allowed }));
        await bothYourMove(page);
        await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
        await bothYourMove(page);
      }
      // (The same quest each: the day deals every account its own.)
      expect((await page.request.post("/api/quests/test", { data: { quests: [{ kind: "warm-up" }] } })).ok()).toBe(true);
      const begun = starts.length;
      await page.evaluate(() => {
        const w = window as any;
        w.twoBoards ? w.twoBoards.winAll() : w.match.winForm();
      });
      const t = await page.evaluate(() => {
        const g = (window as any).twoBoards?.boards[1].view ?? (window as any).match;
        return { fen: g.phase.board.fen as string, allowed: (g.runner.crowdAllowed() ?? null) as string[] | null };
      });
      await page.evaluate((m) => ((window as any).twoBoards?.boards[1].view ?? (window as any).match).submit(m), pickMove(t.fen, { allowed: t.allowed }));
      await expect(page.locator(".es-screen")).toContainText("Victory!", { timeout: 60_000 });
      await expect(page.getByTestId("es-coin-strip")).toHaveAttribute("data-cs", "done", { timeout: 30_000 });
      const shown = [await page.getByTestId("es-coin-strip").innerText(), await page.getByTestId("es-track-xp").innerText()];
      expect(sent).toHaveLength(1);
      // (The same result sent again, as from a second tab: nothing more.)
      const again = await page.evaluate(async (b) => (await (await fetch("/api/results", { method: "POST", body: JSON.stringify(b) })).json()).xp, sent[0]!.body);
      expect(again).toBeNull();
      const me = await page.evaluate(async () => (await fetch("/api/me")).json());
      await page.context().close();
      return { shown, grant: sent[0]!.xp, coins: me.shop?.coins, stats: me.stats, begun };
    };
    const [one, pair] = [await fight("tinsel"), await fight("cocoa")];
    expect(one.grant.after - one.grant.before).toBeGreaterThan(0);
    expect(one.grant.coins.play).toBeGreaterThan(0);
    expect(pair.grant).toEqual(one.grant);
    expect(pair.shown).toEqual(one.shown);
    expect(pair.coins).toBe(one.coins);
    expect(pair.stats).toEqual(one.stats);
    expect(pair.begun, "one start on the server, the reload's none").toBe(1);
  });

  /** The page loaded into the fight with solo resting: back in the maze, the line saying why. */
  const soloResting = async (page: Page) => {
    await page.route("**/api/status", (r) => r.fulfill({ json: { paused: ["solo"], banner: null } }));
    await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
    await expect(page.getByText("Solo and Boss alone are resting for a bit. Back soon.")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".dt-root")).toBeVisible();
  };
  test("solo resting: a normal minion's fight is called off too, back where you were, no life lost", async ({ page }) => {
    await asAdmin(page);
    await mazeAt(page, "tinsel");
    await soloResting(page);
    await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.())).toMatchObject({ fight: null, you: { c: 15, r: 21 }, lives: 1, beaten: ["jingle", "sprout"] });
    expect(await page.evaluate(() => !!(window as any).match)).toBe(false);
  });

  test("solo resting, with a normal minion's fight kept: Resume says why it can't go on, and it stays kept", async ({ page }) => {
    await asAdmin(page);
    await mazeFight(page, "tinsel");
    const t = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.runner.crowdAllowed() ?? null) as string[] | null }));
    await page.evaluate((m) => (window as any).match.submit(m), pickMove(t.fen, { allowed: t.allowed }));
    const kept = () => page.evaluate(() => localStorage.getItem("brc.soloKept"));
    await expect.poll(kept).not.toBeNull();
    await page.route("**/api/status", (r) => r.fulfill({ json: { paused: ["solo"], banner: null } }));
    await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
    await page.getByRole("button", { name: "Resume" }).click({ timeout: 60_000 });
    await expect(page.locator(".dt-root")).toContainText("Solo and Boss alone are resting for a bit. Back soon.", { timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Resume" })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.())).toMatchObject({ lives: 1 });
    expect(await kept()).not.toBeNull();
  });

  test("left before the first move: Leave, no result sent and nothing kept, as a normal minion's fight", async ({ browser }) => {
    test.setTimeout(3 * 60_000);
    const left = async (minion: "cocoa" | "tinsel") => {
      const page = await (await browser.newContext()).newPage();
      const sent: string[] = [];
      page.on("request", (r) => void (/\/api\/(results|xp\/solo\/real)$/.test(r.url()) && sent.push(r.url())));
      await asAdmin(page);
      await mazeAt(page, minion);
      await page.reload();
      // (The gear as the boss comes in, its first move not played.)
      await page.getByRole("button", { name: "Match options" }).click({ timeout: 90_000 });
      await page.getByRole("menuitem", { name: "Leave" }).or(page.getByRole("button", { name: /^Leave/ })).first().click();
      const says = await page.locator(".mm-scrim, .mm-confirm").first().innerText();
      await page.getByRole("button", { name: /^Leave/ }).last().click();
      await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
      await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.()?.fight)).toBeNull();
      const { lives, beaten } = await page.evaluate(() => (window as any).__dungeonTokens());
      const kept = await page.evaluate(() => [localStorage.getItem("brc.pairKept"), localStorage.getItem("brc.soloKept")]);
      const { stats } = await page.evaluate(async () => (await fetch("/api/me")).json());
      await page.context().close();
      return { says: says.replace(minion === "cocoa" ? "Cocoa and Nutmeg win" : /the [A-Z][^.,]*? wins/, "They win"), sent, lives, beaten: beaten.filter((b: string) => b !== "tinsel"), kept, stats };
    };
    const one = await left("tinsel");
    expect(one.says).toContain("You'll go back to the maze, and They win this fight. It counts as a loss.");
    expect(one).toMatchObject({ sent: [], kept: [null, null], stats: { all: { matches: 0 } } });
    expect(await left("cocoa")).toEqual(one);
  });

  test("the question to leave follows the match: Leave before the first move; once play has begun Resign, asked fresh or already open, and one loss", async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const desktop = test.info().project.name === "desktop";
    // The gear's row, and on a computer the side menu's page.
    for (const from of desktop ? (["gear", "side"] as const) : (["gear"] as const))
      for (const open of [false, true]) {
        const at = `${from}, ${open ? "open since the entrance" : "asked once play has begun"}`;
        const page = await (await browser.newContext()).newPage();
        const sent: any[] = [];
        page.on("request", (r) => void (r.url().endsWith("/api/results") && sent.push(r.postDataJSON())));
        await asAdmin(page);
        await mazeAt(page, "cocoa");
        await page.reload();
        const ask = page.getByRole("alertdialog");
        const asks = async () => {
          if (from === "side") return page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings" }).click();
          await page.getByRole("button", { name: "Match options" }).click();
          await page.getByRole("dialog", { name: "Match options" }).locator(".mm-exit").click();
        };
        await page.waitForFunction(() => (window as any).twoBoards?.boards[0]?.view && !(window as any).twoBoards.begun, null, { timeout: 90_000 });
        await expect(page.locator(".tb-screen")).toBeVisible();
        if (open) {
          await asks();
          await expect(ask, at).toContainText("Leave the match? You'll go back to the maze, and Cocoa and Nutmeg win this fight. It counts as a loss.");
          expect(await page.evaluate(() => (window as any).twoBoards.begun), `${at}: still the entrance`).toBe(false);
        }
        await page.waitForFunction(() => (window as any).twoBoards.begun, null, { timeout: 90_000 });
        if (!open) await asks();
        await expect(ask, at).toContainText(`Resign? ${L.resignNote}`);
        await ask.getByRole("button", { name: "Resign" }).click();
        await expect.poll(() => sent.length, { message: at }).toBe(1);
        expect(sent[0], at).toMatchObject({ resigned: true, won: false, moves: 0 });
        await page.context().close();
      }
  });

  test("a page picked in a computer's side menu during a maze fight opens once the maze has the result, as the maze's own menu opens it: a minion's fight and a pair's", async ({ browser }) => {
    test.skip(test.info().project.name !== "desktop", "a computer's side menu: the desktop project");
    test.setTimeout(5 * 60_000);
    for (const minion of ["tinsel", "cocoa"] as const) {
      const page = await (await browser.newContext()).newPage();
      await asAdmin(page);
      await mazeFight(page, minion);
      const menu = page.getByRole("navigation", { name: "Menu" });
      // A minion's: the shop, over the maze. A pair's: Settings, which leaves the maze, so it asks.
      await menu.getByRole("button", { name: minion === "tinsel" ? "Shop & crates" : "Settings", exact: true }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
      await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
      if (minion === "tinsel") await expect(page.locator(".page-layer")).toBeVisible({ timeout: 15_000 });
      else await expect(page.getByRole("alertdialog", { name: "Leave the dungeon?" })).toBeVisible({ timeout: 15_000 });
      // The fight is lost there, once: the one life spent.
      expect(await page.evaluate(() => { const d = (window as any).__dungeonTokens(); return [d.fight, d.lives]; }), minion).toEqual([null, 0]);
      if (minion === "cocoa") {
        await page.getByRole("alertdialog", { name: "Leave the dungeon?" }).getByRole("button", { name: "Leave", exact: true }).click();
        await expect(menu.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page", { timeout: 10_000 });
      }
      await page.context().close();
    }
  });

  test("solo resting, a kill switch: no fight, no life lost, and a match begun before stays kept", async ({ page }) => {
    test.setTimeout(3 * 60_000);
    await asAdmin(page);
    await mazeFight(page, "cocoa");
    const kept = () => page.evaluate(() => localStorage.getItem("brc.pairKept"));
    await expect.poll(kept).not.toBeNull();
    await soloResting(page);
    await expect.poll(() => page.evaluate(() => (window as any).__dungeonTokens?.())).toMatchObject({ fight: null, lives: 1, beaten: ["jingle", "tinsel", "sprout"] });
    expect(await page.evaluate(() => !!(window as any).twoBoards)).toBe(false);
    expect(await kept()).not.toBeNull();
  });

  for (const mobile of [true, false])
    test(`your pawn and the God King are a normal minion's fight's size at every key size (${mobile ? "phones and tablets" : "computers"})`, async ({ browser }) => {
      test.skip(test.info().project.name !== "phone", "its own windows: once is enough");
      test.setTimeout(3 * 60_000);
      // (And Eric's own window, wide and low. A normal fight's figures there are 1.40x or 1.45x, by the window it was before: one step apart.)
      const of = [{ name: "Eric's window", width: 1536, height: 730, mobile: false }, ...sizes].filter((s) => s.mobile === mobile);
      const read = async (minion: "cocoa" | "tinsel") => {
        const ctx = await browser.newContext({ viewport: { width: of[0]!.width, height: of[0]!.height }, isMobile: mobile, hasTouch: mobile });
        const page = await ctx.newPage();
        await asAdmin(page);
        await mazeFight(page, minion);
        const out: Record<string, number[]> = {};
        for (const s of of) {
          await page.setViewportSize({ width: s.width, height: s.height });
          await page.waitForTimeout(700);
          if (minion === "cocoa") await nothingScrolls(page);
          // (A minion's bubble never covers a name, a level, the moves left or, on a computer, a board: the longest line of each one's.)
          if (minion === "cocoa") expect(await page.evaluate(bubbleOver, LONGEST), `${s.name}: words under a bubble`).toEqual([]);
          // (Nor does the God King's, whoever stands in his place, or the admins' buttons.)
          for (const line of minion === "cocoa" ? KING_LONGEST : []) {
            await page.evaluate((l) => (window as any).sayKing(l), line);
            await expect(page.locator(".gk-bubble")).toHaveAttribute("aria-label", plainLine(line));
            expect(await page.evaluate(kingBubbleOver), `${s.name}: under "${line}"`).toEqual([]);
            // (Readable: the pixel font at least 8 px as drawn, the plain one at least 11.)
            const font = await page.evaluate(() => {
              const f = getComputedStyle(document.querySelector(".gk-bubble .speech-line")!);
              return { pixel: f.fontFamily.includes("Press Start"), px: parseFloat(f.fontSize) * (document.documentElement.classList.contains("tablet-across") ? Math.max(screen.width, screen.height) / innerWidth : 1) };
            });
            expect(font.px, `${s.name}: ${font.pixel ? "pixel" : "plain"} font, "${line}"`).toBeGreaterThanOrEqual(font.pixel ? 8 : 10.99);
          }
          // (On a computer "Move 1" is clear of a name as long as "Smudgy" and of the moves left.)
          if (minion === "cocoa" && !mobile)
            expect(
              await page.evaluate(() => {
                const name = document.querySelector<HTMLElement>(".tb-one .boss-name strong")!;
                const own = name.textContent;
                name.textContent = "Smudgy";
                const box = (q: string) => document.querySelector(`.tb-one ${q}`)!.getBoundingClientRect();
                const m = box(".boss-move");
                const over = [".boss-name strong", ".boss-next"].filter((q) => ((b) => b.left < m.right && b.right > m.left && b.top < m.bottom - 2 && b.bottom - 2 > m.top)(box(q)));
                name.textContent = own;
                return over;
              }),
              `${s.name}: what "Move 1" lies over`,
            ).toEqual([]);
          // (The Last Stand's line whole, its move and its numbers in it, in a normal fight too.)
          expect(await page.evaluate(standLinesCut), `${s.name}, ${minion}`).toEqual([]);
          // (His menu opens whole inside the window, a normal fight's size.)
          let menuWidth = 0;
          {
            await page.locator(".gk-unit-btn").click();
            await expect(page.locator(".gk-command.gk-fit")).toBeVisible();
            const menu = await page.evaluate(() => {
              const m = document.querySelector<HTMLElement>(".gk-command")!;
              // (Past its pop-in, which squashes it.)
              for (const an of m.getAnimations()) an.finish();
              const r = m.getBoundingClientRect();
              return { width: r.width * (visualViewport?.scale ?? 1), room: { left: r.left, top: r.top, right: document.documentElement.clientWidth - r.right } };
            });
            menuWidth = menu.width;
            for (const [side, room] of Object.entries(menu.room)) expect(room, `${s.name}: his menu's ${side}, px inside the window`).toBeGreaterThanOrEqual(0);
            await page.locator(".gk-unit-btn").click();
            await expect(page.locator(".gk-command")).toHaveCount(0);
          }
          // (On a computer his raised sword passes behind the board's line and its arrows.)
          if (minion === "cocoa" && !mobile)
            expect(
              await page.evaluate(() => {
                const cv = document.querySelector<HTMLElement>(".gk-canvas")!;
                cv.style.pointerEvents = "auto";
                const k = cv.getBoundingClientRect();
                const covered = [...document.querySelectorAll(".boss-dock-status, .nav-btn")].filter((e) => {
                  const r = e.getBoundingClientRect();
                  const [l, t, right, b] = [Math.max(k.left, r.left), Math.max(k.top, r.top), Math.min(k.right, r.right), Math.min(k.bottom, r.bottom)];
                  return l < right && t < b && document.elementFromPoint((l + right) / 2, (t + b) / 2) === cv;
                });
                cv.style.pointerEvents = "";
                return covered.map((e) => e.className);
              }),
              `${s.name}: the board's line under the God King`,
            ).toEqual([]);
          // (As drawn on the glass: a tablet across is laid out as a laptop and shown smaller.)
          out[s.name] = await page.evaluate(() => [".gk-canvas", ".you-pawn-bob", ".fd-side"].map((q) => (document.querySelector(q)?.getBoundingClientRect().width ?? 0) * (visualViewport?.scale ?? 1)));
          out[s.name]!.push(menuWidth);
        }
        // (A strike's own line and the one after it, whole: Dec 22, "She strikes! Clock st…". It's held on while the window changes.)
        if (minion === "cocoa") {
          await page.evaluate(() => (window as any).twoBoards.boards[0].view.callStrike());
          for (const [line, ms] of [[/^(He|She) strikes( the boss)?!( Clock stopped\.)?$/, 600_000], [/^Your move\. (Boss s|S)taggered\.$/, 0]] as const) {
            await page.evaluate((left) => ((v) => v.set({ ...v.phase, strike: { ...v.phase.strike, until: Date.now() + left } }))((window as any).twoBoards.boards[0].view), ms);
            for (const s of of) {
              await page.setViewportSize({ width: s.width, height: s.height });
              await page.waitForTimeout(400);
              expect(await page.evaluate(saysWhole), `${s.name}: the strike's lines`).toMatch(line);
            }
          }
        }
        await ctx.close();
        return out;
      };
      const [normal, pair] = await Promise.all([read("tinsel"), read("cocoa")]);
      console.log(`king, pawn, side menu and his menu, px: ${of.map((s) => `${s.name} ${normal[s.name]!.map(Math.round)} / ${pair[s.name]!.map(Math.round)}`).join("; ")}`);
      for (const s of of) normal[s.name]!.forEach((w, i) => expect(Math.abs(pair[s.name]![i]! - w), `${s.name}: ${["the God King", "your pawn", "the side menu", "his menu"][i]}, ${pair[s.name]![i]} against ${w}`).toBeLessThanOrEqual(w * (s.name === "Eric's window" ? 0.04 : 0.03)));
    });
});

/** The page's clock stands still at the match's start, so the pop is there however slowly the page loads; it's read at its highest, as it ends. */
test('the clock\'s "+10" is whole beside its number at every key size: inside the page, clear of the number and the buttons', { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  for (const size of sizes) {
    const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile })).newPage();
    await page.clock.setFixedTime(Date.now());
    await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    await page.goto("/?scene=two-boards");
    const plus = page.locator("body > .dk-plus");
    await expect(plus).toHaveText("+10", { timeout: 60_000 });
    await plus.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    const at = await plus.evaluate((e) => {
      const box = (x: Element) => { const r = x.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
      return { plus: box(e), page: box(document.documentElement), clock: box(document.querySelector(".tb-clock .dk-time")!), buttons: [...document.querySelectorAll(".tb-top button")].map(box) };
    });
    const where = `${size.name}: ${JSON.stringify(at)}`;
    expect(at.plus.t, where).toBeGreaterThanOrEqual(at.page.t);
    expect(at.plus.l, where).toBeGreaterThan(at.clock.r);
    expect(at.plus.l, where).toBeLessThanOrEqual(at.clock.r + 12);
    expect(Math.abs((at.plus.t + at.plus.b - at.clock.t - at.clock.b) / 2), `${where}: on the number's line`).toBeLessThanOrEqual(6);
    for (const b of at.buttons) expect(at.plus.r <= b.l || at.plus.l >= b.r, `${where}: clear of the buttons`).toBe(true);
    await page.context().close();
  }
});
