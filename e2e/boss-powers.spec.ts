import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOSS_POWERS, stackRun, type SplatMark } from "@chessroyale/core";
import { applyMove, behindSquares, chooseFreeze, choosePieThrow, followSplats, pieceAt } from "@chessroyale/chess";
import { BOARD_SEL, createLobbyFromHome, engineTop, expectCoordsInSquares, pickMove, submitMove, test, watchFor, bossAloneFromHome } from "./helpers.ts";
import { engineMove, phase, powers, submit, yourMove } from "./boss-battle.ts";

/**
 * Boss powers, played through: the gingerbread man's freeze and blizzard, Boingo's pie and funhouse, alone (solo) on a
 * phone and a computer, and the funhouse online. ?power= brings the ultimate early: warned as the second turn begins
 * (with the passive), unleashed on the third.
 */

/**
 * The board as it stands (solo: from the runner, its moves since the start; else from the position alone), to ask of a
 * move whether the battle lasts after it.
 */
async function boardNow(page: Page): Promise<{ fen: string; history: string[] | null }> {
  return page.evaluate(() => {
    const m = (window as any).match;
    const b = m.runner?.boards.get(0);
    return { fen: m.phase.board.fen as string, history: b && !b.bases?.length ? ([...b.history] as string[]) : null };
  });
}

/**
 * Whether the battle lasts after this move: not mate, stalemate or any other draw, and not a position the board has
 * already had. A test that needs the battle to last avoids the rest. (Bosses play Maia for players too, and a human-like
 * boss can be mated sooner than Stockfish was; and once the battle is won, many moves score the same, the mate among
 * them: passing over the mate, the test's queen went back and forth and so did the boss's king, a draw by repetition.
 * docs/decisions/2026-10-16-flaky-e2e-batch-4.md)
 */
function lasts(board: { fen: string; history: string[] | null }, mv: string): boolean {
  const step = (c: Chess, m: string) => c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] ?? "q" });
  const key = (c: Chess) => c.fen().split(" ").slice(0, 4).join(" ");
  const c = new Chess(board.history ? undefined : board.fen);
  const seen = new Set([key(c)]);
  try {
    for (const m of board.history ?? []) {
      step(c, m);
      seen.add(key(c));
    }
    step(c, mv);
  } catch {
    return false;
  }
  return !c.isGameOver() && !seen.has(key(c));
}

/** The boss's replies, his checks first: they're what leaves the king alone to move, so a move that won't do is found out at once. */
const replies = (c: Chess) => c.moves({ verbose: true }).sort((a, b) => Number(b.san.includes("+")) - Number(a.san.includes("+")));

/**
 * Whether the freeze can come as the crowd's next turn begins, whatever the boss answers `mv` with: after every reply the crowd
 * has a piece the freeze may take (ginger.ts `chooseFreeze`: never the king, never a piece without a move). Checked by every
 * reply the boss has: his checks can leave the king alone to move (CI, Dec 17: 5… Bxf2+ 6. Kxf2 Ng4+, and no freeze on turn 7).
 */
function freezeCanCome(fen: string, mv: string): boolean {
  const c = new Chess(fen);
  c.move({ from: mv.slice(0, 2), to: mv.slice(2, 4), promotion: mv[4] ?? "q" });
  return replies(c).every((r) => {
    const n = new Chess(c.fen());
    n.move(r.lan);
    return n.isGameOver() || chooseFreeze(n.fen(), n.turn(), 0, 0) !== null;
  });
}

/**
 * The same a turn earlier: whatever the boss answers `mv` with, the crowd's next turn has a move after which the freeze can come. Without
 * it the boss could leave the crowd in check with three moves, none of which would do (CI, Dec 24 and 25).
 */
function freezeCanComeInTwo(fen: string, mv: string): boolean {
  const c = new Chess(fen);
  c.move({ from: mv.slice(0, 2), to: mv.slice(2, 4), promotion: mv[4] ?? "q" });
  return replies(c).every((r) => {
    const n = new Chess(c.fen());
    n.move(r.lan);
    return n.isGameOver() || n.moves({ verbose: true }).some((m) => freezeCanCome(n.fen(), m.lan));
  });
}

/** The position as your turn `turn` begins (Boss alone, you as White): the boss's reply before it is on the board. */
async function fenAsTurnBegins(page: Page, turn: number): Promise<string> {
  const now = () =>
    page.evaluate(() => {
      const b = (window as any).match.runner.boards.get(0);
      return { plies: b.history.length as number, fen: b.fen as string };
    });
  await expect.poll(async () => (await now()).plies, { message: `the boss's reply before turn ${turn}`, timeout: 60_000 }).toBe((turn - 1) * 2);
  return (await now()).fen;
}

/**
 * Waits for your move, then plays the engine's best allowed move (a power-up's hints follow the same rules). With
 * `lasting`, the best one after which the battle lasts (`lasts`): a test that needs the battle to last. With `keep`, the best
 * one it keeps (a test that needs the next turn to allow something), or the best one of all where it keeps none.
 */
async function playBest(page: Page, lasting = false, keep?: (fen: string, mv: string) => boolean) {
  await yourMove(page, { timeout: 60_000, settle: false, pause: 300 });
  // (The engine's answer is polled for, never awaited inside the page: see engineTop.)
  const ranked = await engineTop(page);
  const { top } = ranked;
  const { allowed, solo } = await page.evaluate(() => {
    const m = (window as any).match;
    return { allowed: (m.boss?.powers?.allowed ?? null) as string[] | null, solo: !!m.runner };
  });
  // (Solo, the runner's are already the allowed moves, as the judge sees them; online, this device's engine's are filtered.)
  let move = solo ? (top[0]?.move ?? null) : ((allowed ? top.find((t) => allowed.includes(t.move))?.move : top[0]?.move) ?? allowed?.[0] ?? null);
  if ((lasting || keep) && move) {
    const board = await boardNow(page);
    const ok = (mv: string) => (!lasting || lasts(board, mv)) && (!keep || keep(board.fen, mv));
    if (!ok(move)) {
      const best = move;
      // (Some positions have none that `keep` keeps: Qh4+ with a bishop on c5, seen on CI. The test then takes what the rules give.)
      const noneKept = (e: unknown) => {
        if (keep && e instanceof Error && /no move kept/.test(e.message)) return best;
        throw e;
      };
      move = await engineMove(page, { wait: false, keep: ok, engine: ranked }).catch(noneKept);
    }
  }
  if (allowed && move && !allowed.includes(move)) throw new Error(`hint ${move} isn't allowed`);
  await submit(page, move, undefined, 20_000);
}

/**
 * How far each block of ice is from its square (the board's own square, which is a few pixels smaller than the wrap
 * at some sizes): the worst edge in px, and the block sizes (Eric, Oct 11: one block the square's shape, on every square).
 */
const iceOffSquares = (p: Page) =>
  p.evaluate((sel) => {
    const board = document.querySelector(`.board-area ${sel.squares}`)!.getBoundingClientRect();
    const black = !!document.querySelector(`.board-area ${sel.wrap}.orientation-black`);
    const sq = board.width / 8;
    const ices = [...document.querySelectorAll<HTMLElement>(".power-board .pw-ice")];
    const off = ices.map((el) => {
      const s = el.dataset.square ?? "";
      const f = s.charCodeAt(0) - 97;
      const r = Number(s[1]) - 1;
      const x = board.left + (black ? 7 - f : f) * sq;
      const y = board.top + (black ? r : 7 - r) * sq;
      const b = el.getBoundingClientRect();
      return { square: s, off: Math.max(Math.abs(b.left - x), Math.abs(b.top - y), Math.abs(b.right - x - sq), Math.abs(b.bottom - y - sq)) };
    });
    return { worst: Math.max(0, ...off.map((o) => o.off)), off, sizes: [...new Set(ices.map((el) => el.getBoundingClientRect().width.toFixed(1)))] };
  }, BOARD_SEL);

/** The power's banner (boss on the left, the moment, the God King on the right). */
const banner = (p: Page, text: string) => p.locator(".fight-banner.power-cut", { hasText: text });
/**
 * A power's banner with its words, watched for from before it can appear (watchFor): the blizzard's and a thaw's are up
 * for 1.3 s, off the board as the storm or the melt comes (Oct 16), and a look after a wait can step over them.
 */
const watchBanner = (p: Page, words: RegExp) => watchFor(p, { banner: { selector: ".fight-banner.power-cut", text: words } });
const sawBanner = async (w: Awaited<ReturnType<typeof watchBanner>>, timeout = 30_000) => expect.poll(async () => (await w.seen()).banner, { timeout }).toBe(true);

/**
 * Every square where `selector` (a block on the power layer) shows from now on, sorted: watched from before it can
 * appear, as watchFor does. A thaw's melt is on screen for about two thirds of a second, 1.3 s into its moment, and a
 * look after the banner (polls 0.1, 0.25, 0.5, then 1 s apart) can jump right over it (.claude/LESSONS.md, "A
 * navigation that never happened"; docs/history/lessons.md, "A melt the test blinked through").
 */
async function watchSquares(page: Page, selector: string) {
  const tag = Math.random().toString(36).slice(2);
  await page.evaluate(
    ({ tag, selector }) => {
      const w = window as unknown as { __squares?: Record<string, string[]> };
      const seen: string[] = ((w.__squares ??= {})[tag] = []);
      const check = () => {
        for (const el of document.querySelectorAll<HTMLElement>(selector)) {
          const sq = el.dataset.square;
          if (sq && !seen.includes(sq)) seen.push(sq);
        }
      };
      check();
      const obs = new MutationObserver(check);
      obs.observe(document.body, { subtree: true, childList: true, attributes: true });
      setTimeout(() => obs.disconnect(), 180_000);
    },
    { tag, selector },
  );
  return { squares: () => page.evaluate((t) => [...(window as unknown as { __squares: Record<string, string[]> }).__squares[t]!].sort(), tag) };
}

/** The squares this turn's thaw names (its moment's: the pieces it frees). */
const thawSquares = async (p: Page): Promise<string[]> => [...(((await powers(p))?.events.find((e: { kind: string }) => e.kind === "thaw")?.squares ?? []) as string[])].sort();

/**
 * The crowd's moves this turn: `allowed` is null when the powers take no legal move away (the iced pieces had none: main's run
 * 43014654406, after the first thaw), and then every legal move may be played.
 */
const mayPlay = (p: { allowed: string[] | null }, fen: string): string[] => p.allowed ?? new Chess(fen).moves({ verbose: true }).map((m) => m.lan);

test("the gingerbread man (Freeze): the rage warning, the blizzard (one random piece moves, then it thaws), then a frozen piece", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  // (Room past turn 7: the freeze waits a turn when only your king can move.)
  await page.goto("/?debug&clock=40&bossMoves=12&boss=gingerbread&power=blizzard&laststand=0");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).match.boss.name)).toBe("Ginger");
  await expect(page.locator(".rage-meter")).toBeVisible();
  // Its bar in full color (the threat skulls' dimming once caught it too: it sat at 22%).
  expect(await page.locator(".rage-meter i").first().evaluate((e) => getComputedStyle(e).opacity)).toBe("1");

  await playBest(page);
  // As the second turn begins: RAGE! alone (its ultimate next turn). The freeze waits out the quiet around the blizzard (Eric,
  // Dec 13: nothing the turn before an ultimate, while it lasts or the turn after): it comes on turn 7.
  await expect(banner(page, "RAGE!")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".rage-meter.warned")).toBeVisible();
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  await expect(page.locator(".power-board .pw-ice")).toHaveCount(0);
  expect((await powers(page)).frozen).toBeFalsy();

  const blizzard = await watchBanner(page, /BLIZZARD!.*Only your (pawn|knight|bishop|rook|queen|king) on [a-h][1-8] moves/);
  await playBest(page);
  // The blizzard: its banner naming the one piece left free (at random from the seed), the sweep across the board,
  // and every crowd piece iced but that one; the meter full on its turn.
  await sawBanner(blizzard);
  await expect(page.locator(".pw-sweep")).toBeVisible({ timeout: 5_000 });
  // The God King speaks of the piece the storm left free.
  await expect(page.locator(".gk-bubble")).toContainText(/queen|king|one/i, { timeout: 6_000 });
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  const p3 = await powers(page);
  const fen3: string = await page.evaluate(() => (window as any).match.phase.board.fen);
  const pieceOn = (fen: string, sq: string) => {
    const rows = fen.split(" ")[0]!.split("/");
    const row = rows[8 - Number(sq[1])]!;
    let f = 0;
    for (const c of row) {
      if (/\d/.test(c)) f += Number(c);
      else {
        if (f === sq.charCodeAt(0) - 97) return c;
        f++;
      }
    }
    return null;
  };
  const allowed3 = mayPlay(p3, fen3);
  expect(allowed3.length).toBeGreaterThan(0);
  const free = p3.events.find((e: { kind: string }) => e.kind === "blizzard").square as string;
  expect(pieceOn(fen3, free)).toMatch(/[PNBRQK]/);
  expect(allowed3.every((m: string) => m.slice(0, 2) === free)).toBe(true);
  expect(p3.iced).not.toContain(free);
  expect(p3.iced.length).toBeGreaterThan(5);
  await expect(page.locator(".power-board .pw-ice")).toHaveCount(p3.iced.length);
  expect(p3.rage).toBe(1);
  await expect(page.locator(".rage-meter.now")).toBeVisible();
  // Every block on its own square within 1 px, all one size, whatever the piece under it.
  const ice = await iceOffSquares(page);
  expect(ice.worst, JSON.stringify(ice.off)).toBeLessThanOrEqual(1);
  expect(ice.sizes).toHaveLength(1);
  // The pieces due to thaw next turn (three or four: four or five free then) show cracked, thin ice; the rest whole.
  expect(p3.thaw.length).toBeGreaterThanOrEqual(3);
  expect(p3.thaw.length).toBeLessThanOrEqual(4);
  await expect(page.locator(".power-board .pw-ice.thawing")).toHaveCount(p3.thaw.length);
  for (const sq of p3.thaw) await expect(page.locator(`.power-board .pw-ice.thawing[data-square="${sq}"]`)).toHaveCount(1);
  // (Each thaw's melt is watched for from before the boss's move: it's on screen for about two thirds of a second.)
  const melt4 = await watchSquares(page, ".power-board .pw-ice.melting");
  const thawing = await watchBanner(page, /THAWING!.*(Your .+ (is|are) free|more of your pieces are free)/);
  await playBest(page);
  // While the boss thinks, the ice stays on.
  await expect.poll(async () => (await powers(page))?.iced.length ?? 0, { timeout: 10_000 }).toBeGreaterThan(5);
  // The thaw as the next turn begins (Eric, Oct 12): its banner names the pieces freed, their ice melts away (each of
  // them, and only them), and four or five are free in all; the rest crack (all of it thaws next turn). The meter empty
  // and dashed throughout.
  await sawBanner(thawing);
  const thawed4 = await thawSquares(page);
  expect(thawed4.length).toBeGreaterThan(0);
  for (const sq of thawed4) expect(p3.iced).toContain(sq);
  await expect.poll(() => melt4.squares(), { timeout: 10_000 }).toEqual(thawed4);
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  const p4 = await powers(page);
  const fen4: string = await page.evaluate(() => (window as any).match.phase.board.fen);
  const crowd4 = [..."abcdefgh"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`)).filter((sq) => /[PNBRQK]/.test(pieceOn(fen4, sq) ?? ""));
  const free4 = crowd4.filter((sq) => !p4.iced.includes(sq));
  expect(free4.length).toBeGreaterThanOrEqual(4);
  expect(free4.length).toBeLessThanOrEqual(6);
  for (const sq of p3.thaw) if (/[PNBRQK]/.test(pieceOn(fen4, sq) ?? "")) expect(free4).toContain(sq);
  const allowed4 = mayPlay(p4, fen4);
  expect(allowed4.length).toBeGreaterThan(0);
  for (const m of allowed4) expect(p4.iced).not.toContain(m.slice(0, 2));
  expect(p4.thaw).toEqual(p4.iced);
  await expect(page.locator(".power-board .pw-ice")).toHaveCount(p4.iced.length);
  await expect(page.locator(".power-board .pw-ice.thawing")).toHaveCount(p4.iced.length);
  expect((await iceOffSquares(page)).worst).toBeLessThanOrEqual(1);
  expect(p4.rage).toBe(0);
  expect(p4.paused).toBe(true);
  await expect(page.locator(".rage-meter.paused")).toBeVisible();
  const melt5 = await watchSquares(page, ".power-board .pw-ice.melting");
  const thawed = await watchBanner(page, /THAWED!.*ice is gone/i);
  await playBest(page);
  // Its last turn: the rest thaw (their ice melts away), the ice is gone, every move allowed; the meter still held empty.
  await sawBanner(thawed);
  const thawed5 = await thawSquares(page);
  expect(thawed5.length).toBeGreaterThan(0);
  for (const sq of thawed5) expect(p4.iced).toContain(sq);
  await expect.poll(() => melt5.squares(), { timeout: 10_000 }).toEqual(thawed5);
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  const p5 = await powers(page);
  expect(p5.iced).toEqual([]);
  expect(p5.allowed).toBeNull();
  await expect(page.locator(".power-board .pw-ice")).toHaveCount(0);
  expect(p5.paused).toBe(true);
  expect(p5.ultAt).not.toBeNull();
  // (A move that leaves the next one a choice after which the freeze can come: see there.)
  await playBest(page, false, freezeCanComeInTwo);
  // Over as the next turn begins: the meter has emptied and fills again (it's not gone). The turn after the blizzard is quiet: no freeze.
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  const p6 = await powers(page);
  expect(p6.rage).toBeLessThan(0.5);
  expect(p6.ultAt).toBeNull();
  expect(p6.frozen).toBeFalsy();
  await expect(page.locator(".rage-meter")).toBeVisible();
  await expect(page.locator(".rage-meter.now, .rage-meter.warned, .rage-meter.paused")).toHaveCount(0);

  // As the seventh turn begins, the quiet over: FREEZE!; the clock waits for it. (A move after which the boss can't leave only your king
  // to move, if there is one. If he did, no piece can take the freeze: it rightly waits a turn, and is due as the next one begins.)
  for (let turn = 7; ; turn++) {
    await playBest(page, false, freezeCanCome);
    const fen = await fenAsTurnBegins(page, turn);
    if (chooseFreeze(fen, "w", 0, 0) !== null) break;
    expect(turn, `turn ${turn}: only the king could move again (${fen})`).toBeLessThan(11);
    await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
    expect((await powers(page)).frozen, `no piece to freeze in ${fen}`).toBeFalsy();
  }
  await expect(banner(page, "FREEZE!")).toBeVisible({ timeout: 30_000 });
  // Eric's rule (Nov 5): the power's banner shows your pawn on the right, never the God King; his name whole on the strip.
  await expect(banner(page, "FREEZE!").locator(".kc-target.pc-pawn .avatar")).toBeVisible();
  await expect(banner(page, "FREEZE!").locator(".gk-portrait")).toHaveCount(0);
  const strip = await banner(page, "FREEZE!").evaluate((b) => {
    // (The strip and its words unskewed: offsets, not the skewed boxes.)
    const band = b.querySelector<HTMLElement>(".fb-band")!;
    const words = b.querySelector<HTMLElement>(".kc-words")!;
    const label = b.querySelector<HTMLElement>(".kc-label")!;
    const top = (el: HTMLElement) => { let y = 0; for (let e: HTMLElement | null = el; e && e !== band; e = e.offsetParent as HTMLElement | null) y += e.offsetTop; return y; };
    return { bandH: band.clientHeight, labelTop: top(label), labelH: label.offsetHeight, labelFont: parseFloat(getComputedStyle(label).fontSize), wordsTop: top(words), wordsBottom: top(words) + words.offsetHeight };
  });
  expect(strip.labelTop, "the name's top inside the strip").toBeGreaterThanOrEqual(0);
  expect(strip.wordsBottom, "the stack ends inside the strip").toBeLessThanOrEqual(strip.bandH);
  expect(strip.labelH, "the name on one line").toBeLessThanOrEqual(strip.labelFont * 1.5);
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  // One piece iced; its moves aren't allowed, and a tap of one changes nothing.
  const p7 = await powers(page);
  expect(p7.frozen).toBeTruthy();
  await expect(page.locator(".power-board .pw-ice")).toHaveCount(1);
  expect((await iceOffSquares(page)).worst).toBeLessThanOrEqual(1);
  expect(mayPlay(p7, await page.evaluate(() => (window as any).match.phase.board.fen)).some((m: string) => m.startsWith(p7.frozen.square))).toBe(false);
  // (A move of the iced piece from the engine's unfiltered search, if it has one there: refused.)
  const all = (await engineTop(page, "raw")).top;
  const tried = all.find((x) => x.move.startsWith(p7.frozen.square))?.move ?? null;
  if (tried) await page.evaluate((mv) => (window as any).match.submit(mv), tried);
  if (tried) await page.waitForTimeout(300);
  expect(await phase(page)).toBe("play");
});

/**
 * Where a real square is on screen (its center), on the big board as it's drawn now: either way up, and turned a
 * quarter of the way round in Boingo's funhouse (the board's data-turn: 90 or 270), as Board draws it (board-view.ts).
 */
const squareOnScreen = (p: Page, square: string) =>
  p.evaluate(([sq, sel]) => {
    const wrap = document.querySelector(`.board-area ${sel.wrap}`)!;
    const b = wrap.querySelector(sel.squares)!.getBoundingClientRect();
    const black = wrap.classList.contains("orientation-black");
    const turn = Number((wrap.closest(".board-wrap") as HTMLElement | null)?.dataset.turn ?? 0);
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    const [F, R] = turn === 90 ? [r, 7 - f] : turn === 270 ? [7 - r, f] : [f, r];
    const col = black ? 7 - F : F;
    const row = black ? R : 7 - R;
    return { x: b.left + (col + 0.5) * (b.width / 8), y: b.top + (row + 0.5) * (b.height / 8), size: b.width / 8 };
  }, [square, BOARD_SEL] as const);

/** How far each pie is from its square, wherever the board is turned (the worst edge in px), and how many there are. */
const piesOffSquares = (p: Page) =>
  p.evaluate((sel) => {
    const wrap = document.querySelector(`.board-area ${sel.wrap}`)!;
    const board = wrap.querySelector(sel.squares)!.getBoundingClientRect();
    const black = wrap.classList.contains("orientation-black");
    const turn = Number((wrap.closest(".board-wrap") as HTMLElement | null)?.dataset.turn ?? 0);
    const sq = board.width / 8;
    const pies = [...document.querySelectorAll<HTMLElement>(".power-board .pw-pie")];
    const off = pies.map((el) => {
      const s = el.dataset.square ?? "";
      const f = s.charCodeAt(0) - 97;
      const r = Number(s[1]) - 1;
      const [F, R] = turn === 90 ? [r, 7 - f] : turn === 270 ? [7 - r, f] : [f, r];
      const x = board.left + (black ? 7 - F : F) * sq;
      const y = board.top + (black ? R : 7 - R) * sq;
      const b = el.getBoundingClientRect();
      return { square: s, off: Math.max(Math.abs(b.left - x), Math.abs(b.top - y), Math.abs(b.right - x - sq), Math.abs(b.bottom - y - sq)) };
    });
    return { worst: Math.max(0, ...off.map((o) => o.off)), off, count: pies.length };
  }, BOARD_SEL);

/** A finger dragging from one point to another (touch events, as a phone sends them). */
async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page);
  const point = (x: number, y: number) => [{ x, y, id: 1, radiusX: 2, radiusY: 2, force: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(from.x, from.y) });
  for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/**
 * Your move, played by hand on the board as it's drawn now: the engine's best allowed move, by two taps (`tap`) or a
 * drag (`drag`; on a phone a finger's, on a computer the mouse's). Returns the move, once the game has it. With
 * `lasting`, as playBest's.
 */
async function playByHand(page: Page, how: "tap" | "drag", phone: boolean, lasting = false): Promise<string> {
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await page.locator(".cc-banner", { hasText: "Round start" }).waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const ranked = await engineTop(page);
  let move = ranked.top[0]!.move;
  if (lasting) {
    const board = await boardNow(page);
    if (!lasts(board, move)) move = await engineMove(page, { wait: false, keep: (mv) => lasts(board, mv), engine: ranked });
  }
  const plies: number = await page.evaluate(() => (window as any).match.runner.boards.get(0).history.length);
  const a = await squareOnScreen(page, move.slice(0, 2));
  const b = await squareOnScreen(page, move.slice(2, 4));
  if (how === "tap") {
    if (phone) {
      await page.touchscreen.tap(a.x, a.y);
      await page.touchscreen.tap(b.x, b.y);
    } else {
      await page.mouse.click(a.x, a.y);
      await page.mouse.click(b.x, b.y);
    }
  } else if (phone) await touchDrag(page, a, b);
  else {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
  }
  // (A promotion asks for the piece: the one the move promotes to. The engine's best can be an underpromotion, c7c8r on Nov 19:
  // always tapping the queen played c7c8q. A test bug, not the picker's: it chose exactly the piece tapped.)
  if (move.length > 4) await page.locator(`.promo-piece.${move[4]}`).click();
  // The game has the move you meant: the square you touched was the square you meant.
  await expect.poll(() => page.evaluate((n) => (window as any).match.runner.boards.get(0).history[n] ?? null, plies), { timeout: 15_000 }).toBe(move.slice(0, 4) + (move.length > 4 ? move[4] : ""));
  return move;
}

test("Boingo's pie (?power=pie): in your piece's face, two pies on the squares diagonally behind it that nobody can move onto, its splat mark, a second splat freezes it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await page.goto("/?debug&clock=60&bossMoves=12&boss=clown&power=pie&laststand=0");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).match.boss.name)).toBe("Boingo the Clown");
  // Each beat, watched from before it can come: his throw's flight, the pie in the piece's face, its two pieces flying
  // to the squares behind, the pies there, a freeze's cream (his own look, never Ginger's ice: Eric, Nov 20).
  const beats = await watchFor(page, { flight: { selector: ".pw-flight.pieFly:not(.bit)" }, face: { selector: ".pw-pie-face" }, split: { selector: ".pw-flight.pieFly.bit" }, pie: { selector: ".power-board .pw-pie[data-square]" }, cream: { selector: ".power-board .pw-pie-freeze" }, ice: { selector: ".power-board .pw-ice" } });
  // Your moves: quiet ones that leave a piece he can hit (1. e4, then Nc3 to guard it, then the edge pawns), never the
  // splatted piece nor onto the squares behind it.
  const plan = ["e2e4", "b1c3", "a2a3", "h2h3", "a3a4", "h3h4", "d2d4", "g2g3", "b2b3"];
  let thrown = 0;
  let froze = 0;
  let due = 0;
  let last: { turn: number; fen: string; move: string; marks: SplatMark[] } | null = null;
  let slide: { square: string; watch: Awaited<ReturnType<typeof watchFor>> } | null = null;
  for (let i = 0; i < 8 && froze === 0; i++) {
    await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
    await page.waitForTimeout(300);
    const s = await page.evaluate(() => {
      const m = (window as any).match;
      return { fen: m.phase.board.fen as string, history: [...m.runner.boards.get(0).history] as string[], p: m.boss.powers };
    });
    const p = s.p;
    const ev = p.events.find((e: { kind: string }) => e.kind === "pie") as { square: string; squares: string[] } | undefined;
    // The rule in the position the game reached: the marks as they stood before this turn's throw, followed through your
    // move and his; with the test switch, the piece already splatted comes first, and a second splat freezes it.
    if (last && p.turn === last.turn + 1 && last.marks.length) {
      const after = applyMove(last.fen, last.move);
      const marks = followSplats(followSplats(last.marks, last.move, after, "w"), s.history.at(-1)!, s.fen, "w");
      const want = choosePieThrow(s.fen, "w", 0, p.turn, marks, [], BOSS_POWERS, true);
      if (want?.freeze) {
        due++;
        expect(ev?.square).toBe(want.square);
      }
    }
    if (ev) {
      thrown++;
      // Its two pies: the squares diagonally behind it (toward your side), empty, nobody may move onto them.
      expect(ev.squares).toEqual(behindSquares(ev.square, "w"));
      expect(p.pies.map((x: { square: string }) => x.square)).toEqual(ev.squares);
      if (p.allowed) expect(p.allowed.some((m: string) => ev.squares.includes(m.slice(2, 4)))).toBe(false);
      for (const sq of ev.squares) await expect(page.locator(`.board-area .power-board .pw-pie[data-square="${sq}"]`)).toBeVisible();
      const pied = await piesOffSquares(page);
      expect(pied.worst, JSON.stringify(pied.off)).toBeLessThanOrEqual(1);
      if (p.frozen?.square === ev.square) {
        // The second splat: frozen this turn (buried in his pie's cream, not Ginger's ice), its mark gone, none of its moves allowed.
        froze++;
        expect(p.frozen.until).toBe(p.turn);
        expect(p.iced).toEqual([ev.square]);
        expect((p.splats ?? []).some((m: SplatMark) => m.square === ev.square)).toBe(false);
        expect((p.allowed ?? []).some((m: string) => m.startsWith(ev.square))).toBe(false);
        await expect(page.locator(`.board-area .power-board .pw-pie-freeze[data-square="${ev.square}"] [data-fx="pie-freeze"]`)).toBeVisible();
        await expect(page.locator(".power-board .pw-ice")).toHaveCount(0);
        await expect(page.locator(`.board-area .hb piece[data-square="${ev.square}"] .pw-splat-mark`)).toHaveCount(0);
        // (As the freeze wears off, next turn, the cream slides off it.)
        slide = { square: ev.square, watch: await watchFor(page, { sliding: { selector: `.power-board .pw-pie-freeze.sliding[data-square="${ev.square}"]` } }) };
      } else {
        // The first: a splat mark on the piece, drawn with it.
        expect(p.splats).toEqual(expect.arrayContaining([expect.objectContaining({ square: ev.square, n: 1 })]));
        await expect(page.locator(`.board-area .hb piece[data-square="${ev.square}"] .pw-splat-mark`)).toHaveCount(1);
      }
    }
    const marked = new Set((p.splats ?? []).map((m: SplatMark) => m.square));
    const behind = new Set([...marked].flatMap((sq) => behindSquares(sq as string, "w") ?? []));
    const ok = (p.allowed ?? null) as string[] | null;
    const free = (m: string) => (!ok || ok.includes(m)) && !marked.has(m.slice(0, 2)) && !behind.has(m.slice(2, 4)) && !s.history.includes(m);
    const legal = new Chess(s.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
    // (The shared picker: the plan's next move first, but never one that lets him mate at once while another doesn't. The plan's
    // idle a3, h3, a4, h4 guard nothing: after 1.e4 e5 2.Nc3 Bc5 3.a3 Qh4, 4.h3 let in Qxf2# and the battle ended before a freeze
    // (main, Nov 30). docs/decisions/2026-11-30-flake-pie.md)
    const planned = plan.find((m) => legal.includes(m) && free(m));
    const frees = legal.filter(free);
    const move = pickMove(s.fen, { allowed: frees.length ? frees : ok, prefer: (m) => m.lan === planned });
    last = { turn: p.turn, fen: s.fen, move, marks: (p.splats ?? []).map((m: SplatMark) => ({ ...m })) };
    await submitMove(page, move, s.fen);
    await expect.poll(() => phase(page), { timeout: 20_000 }).not.toBe("play");
  }
  // The freeze wears off as your next turn begins: the cream slides off the piece (if his move didn't take it), and it's clean.
  if (slide) {
    await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
    const after = await page.evaluate(() => ({ frozen: (window as any).match.boss.powers.frozen, fen: (window as any).match.phase.board.fen as string }));
    expect(after.frozen).toBeNull();
    if (pieceAt(after.fen, slide.square)?.color === "w") expect((await slide.watch.seen()).sliding).toBe(true);
    await expect(page.locator(".power-board .pw-pie-freeze:not(.sliding)")).toHaveCount(0);
  }
  if (process.env.PIE_DEBUG) console.log("pie", JSON.stringify({ thrown, froze, due }));
  expect(thrown).toBeGreaterThan(0);
  // (A freeze whenever the rule called for one: the splatted piece still standing on a target the turn after.)
  expect(froze).toBe(due > 0 ? 1 : froze);
  const seen = await beats.seen();
  expect(seen).toMatchObject({ flight: true, face: true, split: true, pie: true, ice: false, ...(froze ? { cream: true } : {}) });
  expect(BOSS_POWERS.pieTurns).toBe(1);
});

test("Boingo: the warning, then the funhouse turns the board upside down and plays your move (unscored); his pies on their squares", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await page.goto("/?debug&clock=40&bossMoves=8&boss=clown&power=funhouse&laststand=0");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).match.boss.name)).toBe("Boingo the Clown");

  await playBest(page);
  await expect(banner(page, "RAGE!")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  const p2 = await powers(page);
  // (His pie on turn 2 if a piece of yours has both squares behind it empty: two pies, nobody moves onto them.)
  expect([0, 2]).toContain(p2.pies.length);
  if (p2.allowed) expect(p2.allowed.some((m: string) => p2.pies.some((x: { square: string }) => x.square === m.slice(2, 4)))).toBe(false);
  const pie2 = await piesOffSquares(page);
  expect(pie2.worst, JSON.stringify(pie2.off)).toBeLessThanOrEqual(1);
  const plies: number = await page.evaluate(() => (window as any).match.runner.boards.get(0).history.length);
  const scoredBefore: number = await page.evaluate(() => (window as any).match.moves.length);

  await playBest(page);
  // The funhouse as your turn begins, on a screen of its own: the banner, then Boingo drops onto the board and it turns
  // upside down, his joke (in his text box), and he plays your move: "Not scored."
  await expect(banner(page, "FUNHOUSE!")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".pm-pogo")).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".bc-bubble:visible")).toContainText(/Oops! Did I just play for you|Whoopsie, my hand slipped|Honk honk! I'll drive|You're welcome/, { timeout: 6_000 });
  await expect(page.getByText("Not scored.")).toBeVisible();
  const fun = await page.evaluate(() => (window as any).match.runner.state.boss.powers.funhouse);
  expect(fun.move).toMatch(/^[a-h][1-8][a-h][1-8]/);
  await expect(page.locator(".dock-line", { hasText: "Plays your move" })).toContainText(`Plays your move: ${fun.san}`, { timeout: 6_000 });
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  // Your move, his, the one he played for you and his reply; only yours was scored.
  expect(await page.evaluate(() => (window as any).match.runner.boards.get(0).history.length)).toBe(plies + 4);
  expect(await page.evaluate((n) => (window as any).match.runner.boards.get(0).history[n], plies + 2)).toBe(fun.move);
  expect(await page.evaluate(() => (window as any).match.moves.length)).toBe(scoredBefore + 1);
  const p3 = await powers(page);
  expect(p3.angle).toBe(180);
  // His pies (none, or a throw's two: each lasts a turn), on their squares, the board upside down: you play White from Black's side.
  expect([0, 2]).toContain(p3.pies.length);
  expect(new Set(p3.pies.map((x: { square: string }) => x.square)).size).toBe(p3.pies.length);
  await expect(page.locator(`.board-area ${BOARD_SEL.wrap}.orientation-black`)).toBeVisible();
  await expectCoordsInSquares(page, "black", 10_000, 0);
  const pie3 = await piesOffSquares(page);
  expect(pie3.worst, JSON.stringify(pie3.off)).toBeLessThanOrEqual(1);
});

test("Boingo's funhouse at every angle (a computer: upside down): a move by tap and a move by drag, the coordinates and the pies on their squares", async ({ page }, info) => {
  test.setTimeout(12 * 60_000);
  const phone = info.project.name === "phone";
  // (Every angle on a phone; on a computer, the first one he turns it to, upside down, then it stops (Nov 2): the turning is the same
  // code on either, and the computer's mouse and board size are checked at that angle.)
  const last = phone ? 15 : 5;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=90&bossMoves=20&boss=clown&power=funhouse&laststand=0");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  // Turns 1-2 the right way up, 3-6 upside down (turn 3 his move for you), 7-10 a quarter turn to his side, 11-14 to
  // the other, 15 on back.
  const angles: number[] = [];
  const turns: number[] = [];
  const played: string[] = [];
  for (let i = 1; i <= last; i++) {
    await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/play|results/);
    if ((await phase(page)) !== "play") break;
    const p = await powers(page);
    const turn: number = p.turn;
    turns.push(turn);
    angles.push(p.angle);
    const turned = p.angle === 90 || p.angle === 270 ? p.angle : 0;
    await expectCoordsInSquares(page, p.angle === 180 ? "black" : "white", 10_000, turned);
    const pies = await piesOffSquares(page);
    expect(pies.worst, `turn ${turn}: ${JSON.stringify(pies.off)}`).toBeLessThanOrEqual(1);
    expect(pies.count).toBeLessThanOrEqual(2);
    // At each angle: the step's first turn of yours by taps, its second by a drag; the rest by the engine's best move.
    const step = turn - [15, 11, 7, 4, 1].find((first) => turn >= first)!;
    if (step === 0) played.push(`${p.angle}:tap:${await playByHand(page, "tap", phone, true)}`);
    else if (step === 1) played.push(`${p.angle}:drag:${await playByHand(page, "drag", phone, true)}`);
    else await playBest(page, true);
  }
  expect(turns).toEqual([1, 2, ...Array.from({ length: 13 }, (_, i) => i + 4)].slice(0, last));
  const side = phone ? angles[5] : 90;
  if (phone) expect([90, 270]).toContain(side);
  expect(angles).toEqual([0, 0, 180, 180, 180, side, side, side, side, 360 - side!, 360 - side!, 360 - side!, 360 - side!, 0, 0].slice(0, last));
  console.log(info.project.name, JSON.stringify(played));
  for (const a of phone ? [0, 180, 90, 270] : [0, 180]) for (const how of ["tap", "drag"]) expect(played.some((x) => x.startsWith(`${a}:${how}:`)), `${a}° by ${how}`).toBe(true);
  expect(errors).toEqual([]);
});

test("Boingo's Big Top Tower (solo, ?stack=8: your run played for you to the top): the pieces fade off, the rows stack, then they're back and he loses a pawn, in disbelief", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto("/?debug&clock=60&bossMoves=8&boss=clown&power=stack&stack=8&laststand=0");
  await bossAloneFromHome(page);
  await playBest(page);
  await expect(banner(page, "RAGE!")).toBeVisible({ timeout: 30_000 });
  expect((await powers(page)).boingoUlt).toBe("stack");
  // (Watched from before it can show: the verdict's banner is up for a moment only.)
  const top = await watchBanner(page, /TO THE TOP!/);
  await playBest(page);
  // The tower, as your turn begins: the layer over the squares, the board under it untouched.
  await expect(page.locator(".bstk")).toBeVisible({ timeout: 30_000 });
  const before = await page.evaluate(() => (window as any).match.runner.boards.get(0).fen as string);
  await expect(page.locator(".bstk-tile").first()).toBeVisible({ timeout: 10_000 });
  await sawBanner(top, 60_000);
  await expect(page.locator(".bc-bubble:visible")).toContainText(/No way! Nobody gets to the top|You topped MY tower|Impossible! Did you practice/, { timeout: 6_000 });
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  await expect(page.locator(".bstk")).toHaveCount(0);
  const done = (await powers(page)).stack.done;
  expect(done).toMatchObject({ height: 8, runs: 1, outcome: "top", side: "b", piece: "p" });
  // One of his pawns is gone, and nothing else changed.
  const after = await page.evaluate(() => (window as any).match.runner.boards.get(0).fen as string);
  expect(pieceAt(before, done.square)).toEqual({ color: "b", type: "p" });
  expect(pieceAt(after, done.square)).toBeNull();
  expect(after.split(" ")[0]).not.toBe(before.split(" ")[0]);
});

test("Boingo's Big Top Tower online: your real taps stop the rows, the server judges your run, the verdict for everyone", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  test.skip(test.info().project.name !== "desktop", "one run is enough");
  await page.goto("/?debug&pace=quick&mode=raid&boss=clown&power=stack&bossMoves=6&clock=30&laststand=0");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /^Start with 1 player$/ }).click();
  await playBest(page);
  await expect(banner(page, "RAGE!")).toBeVisible({ timeout: 60_000 });
  await playBest(page);
  // Your rows: a tap on the board's middle as each slides (real clicks), until the run ends.
  await expect(page.locator(".bstk.live")).toBeVisible({ timeout: 60_000 });
  const box = (await page.locator(".bstk").boundingBox())!;
  const sliding = () => page.evaluate(() => (window as any).match.phase?.stack?.taps?.length ?? -1);
  await expect.poll(() => page.locator(".bstk").getAttribute("data-stack"), { timeout: 10_000 }).toBe("slide");
  for (let k = 0; k < 8 && (await page.locator(".bstk").getAttribute("data-stack").catch(() => null)) === "slide"; k++) {
    const n = await sliding();
    await page.waitForTimeout(700);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(sliding, { timeout: 5_000 }).toBeGreaterThan(n);
    await page.waitForTimeout(BOSS_POWERS.boingoStack.gapMs + 100);
  }
  const taps: number[] = await page.evaluate(() => (window as any).match.phase.stack.taps);
  expect(taps.length).toBeGreaterThan(0);
  // The verdict, the server's: your run alone, its height worked out from your taps.
  await expect.poll(async () => (await powers(page))?.stack?.done ?? null, { timeout: 60_000 }).not.toBeNull();
  const done = (await powers(page)).stack.done;
  expect(done.runs).toBe(1);
  expect(done.height).toBe(stackRun(taps).height);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
});

test("Boingo online: the funhouse turns the board for everyone and the host plays your move (unscored)", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  test.skip(test.info().project.name !== "desktop", "one run is enough");
  await page.goto("/?debug&pace=quick&mode=raid&boss=clown&power=funhouse&bossMoves=4&clock=30");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /^Start with 1 player$/ }).click();
  await playBest(page);
  // Turn 2: RAGE! alone (no pie the turn before an ultimate: Eric, Dec 13).
  await expect(banner(page, "RAGE!")).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  expect((await powers(page)).pies ?? []).toEqual([]);
  await playBest(page);
  await expect(banner(page, "FUNHOUSE!")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".pm-pogo")).toBeVisible({ timeout: 5_000 });
  await expect(page.getByText("Not scored.")).toBeVisible();
  await expect(page.locator(".dock-line", { hasText: "Plays your move" })).toContainText(/Plays your move: \S+/, { timeout: 6_000 });
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  const p = await powers(page);
  expect(p.funhouse?.turn).toBe(3);
  expect(p.funhouse?.move).toMatch(/^[a-h][1-8][a-h][1-8]/);
  expect(p.angle).toBe(180);
  await expect(page.locator(`.board-area ${BOARD_SEL.wrap}.orientation-black`)).toBeVisible();
});
