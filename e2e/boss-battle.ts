// The boss specs' shared harness (the boss architecture's phase 4, Nov 29; docs/areas/bosses.md, "Tests"). Every boss spec once
// carried its own copies of these (`phase` in 35 of them, `yourMove` in 20, `tap` in 11, `play` in 9) and its own move picker, and the
// copies drifted: a private picker missed a frozen piece, a position with no quiet move, a mate let in (helpers.ts, pickMove). One
// copy here, beside pickMove: a spec states what it wants (the timeouts, the moves it would rather play) and this does the rest.
import { expect, type Page } from "@playwright/test";
import { Chess, type Move } from "chess.js";
import { BOARD_SEL, engineTop, pickMove, submitMove } from "./helpers.ts";

/** The match's phase ("play", "boss", "results", …), "none" before a match or while the page can't answer (a reload). */
export const phase = (p: Page): Promise<string> => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");

/** The boss's powers now (`match.boss.powers`: the moves they allow, his marks, his moments), null when there are none. */
export const powers = (p: Page): Promise<any> => p.evaluate(() => (window as any).match?.boss?.powers ?? null).catch(() => null);

export type YourMoveOptions = {
  /** How long to wait for your move (ms). */
  timeout?: number;
  /** How far into your move to wait (ms after it starts): its board is drawn and taps land. false: no such wait, "play" is enough. */
  settle?: number | false;
  /** How long to wait for that (ms). */
  settleTimeout?: number;
  /** Then a pause (ms), for a spec that taps at once. */
  pause?: number;
  /** How the battle ended, once it has (null: it hasn't): given, a battle that ends instead fails at once, saying how. */
  ended?: (page: Page) => Promise<string | null>;
};

/**
 * Waits for your move, `settle` ms into it (defaults: 90 s, then 300 ms in within 10 s; `settle: false`, only for "play"). With `ended`, the results fail it at once,
 * saying how the battle ended (smudgy.spec, CI main Nov 22: Qxf2# after 5 moves). Not the default: a spec that plays again waits from
 * the last battle's results.
 */
export async function yourMove(page: Page, { timeout = 90_000, settle = 300, settleTimeout = 10_000, pause = 0, ended }: YourMoveOptions = {}) {
  if (ended) {
    await expect.poll(() => phase(page), { timeout }).toMatch(/^(play|results)$/);
    expect(await ended(page), "the battle ended mid-test").toBeNull();
  } else await expect.poll(() => phase(page), { timeout }).toBe("play");
  if (settle !== false) await expect.poll(() => page.evaluate((ms) => Date.now() >= (window as any).match.phase.startsAt + ms, settle), { timeout: settleTimeout }).toBe(true);
  if (pause) await page.waitForTimeout(pause);
}

/** A square's middle on screen (the board turned for the side the crowd plays: `match.boss.crowdSide`). */
export async function squareAt(page: Page, square: string) {
  const board = (await page.locator(BOARD_SEL.squares).first().boundingBox())!;
  const flip = (await page.evaluate(() => (window as any).match.boss?.crowdSide)) === "b";
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  return { x: board.x + ((flip ? 7 - f : f) + 0.5) * (board.width / 8), y: board.y + ((flip ? r : 7 - r) + 0.5) * (board.height / 8) };
}

/** A real tap (a mouse click) on a square's middle. */
export async function tap(page: Page, square: string) {
  const q = await squareAt(page, square);
  await page.mouse.click(q.x, q.y);
}

/**
 * Plays `move` ("e2e4") by real taps once it's your move (`wait`: yourMove's options): from, then to, again (up to 5 times) while the
 * move hasn't gone in, then waits for the phase to move on.
 */
export async function play(page: Page, move: string, wait: YourMoveOptions = {}) {
  await yourMove(page, wait);
  for (let i = 0; i < 5 && (await phase(page)) === "play"; i++) {
    await tap(page, move.slice(0, 2));
    await tap(page, move.slice(2, 4));
    await page.waitForTimeout(300);
  }
  await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
}

/** Plays `move` through the match's hook (submitMove: on `fen`, if given), then waits for the phase to move on (`timeout`: 10 s). */
export async function submit(page: Page, move: string | null | undefined, fen?: string, timeout = 10_000) {
  await submitMove(page, move, fen);
  await expect.poll(() => phase(page), { timeout }).not.toBe("play");
}

/** Your move's position, the moves the game takes now (null: every legal one) and the boss's powers (`match.boss.powers`). */
export type Turn = { fen: string; allowed: string[] | null; powers: any };

/**
 * Your move's position and the moves the game takes: from the boss's powers (`powers`: `match.boss.powers.allowed`) or from the
 * runner (`runner`: `crowdAllowed()`, every boss's limits at once, a tower floor's several bosses too).
 */
export const yourTurn = (page: Page, from: "powers" | "runner" = "powers"): Promise<Turn> =>
  page.evaluate((from) => {
    const m = (window as any).match;
    const allowed = from === "runner" ? m.runner.crowdAllowed() : m.boss?.powers?.allowed;
    return { fen: m.phase.board.fen as string, allowed: (allowed ?? null) as string[] | null, powers: m.boss?.powers ?? null };
  }, from);

/** Whether `move` (lan) leaves the game going: no mate, stalemate or draw after it. */
export function goesOn(fen: string, move: string): boolean {
  const after = new Chess(fen);
  after.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] ?? "q" });
  return !after.isGameOver();
}

export type Choice = {
  /** The moves the game takes (lan; null: every legal one). */
  allowed?: readonly string[] | null;
  /** The moves this test can play at all (lan, chess.js's move, and the boss's powers when a page-level picker reads them). */
  keep?: (move: string, m: Move, powers: any) => boolean;
  /** These first, in order, when the game takes them and `keep` does (captures too). */
  want?: readonly string[];
  /** Then pickMove's order: a quiet move, `prefer`'s first (default: a knight's), never one that lets the other side mate at once. */
  prefer?: (m: Move) => boolean;
  /** pickMove's `byName`: within each rank, the moves in name order (the knights' shuffle), not chess.js's. */
  byName?: boolean;
};

/** Whether the game takes `move` (lan) in `fen`: legal, and in `allowed` (null: every legal move). */
export const takes = (fen: string, allowed: readonly string[] | null, move: string): boolean =>
  (!allowed || allowed.includes(move)) && new Chess(fen).moves({ verbose: true }).some((m) => m.lan === move);

/** Your move, picked without the engine (`want`'s first, else pickMove over the moves kept); null when no move is kept. */
export function chooseMove(fen: string, { allowed = null, keep = () => true, want = [], prefer = (m) => m.piece === "n", byName }: Choice = {}, powers: any = null): string | null {
  const ok = new Chess(fen)
    .moves({ verbose: true })
    .filter((m) => (!allowed || allowed.includes(m.lan)) && keep(m.lan, m, powers))
    .map((m) => m.lan);
  const wanted = want.find((m) => ok.includes(m));
  if (wanted) return wanted;
  return ok.length ? pickMove(fen, { allowed: ok, prefer, byName }) : null;
}

/** A quiet move the game takes (pickMove: a knight's first unless `prefer` says otherwise; never one that lets the other side mate at once). */
export const quiet = (fen: string, allowed: readonly string[] | null, prefer: (m: Move) => boolean = (m) => m.piece === "n"): string => pickMove(fen, { allowed, prefer });

/** Where a page-level picker reads the moves the game takes (yourTurn; `none`: every legal move), and how it waits for your move. */
type OnPage = { from?: "powers" | "runner" | "none"; wait?: YourMoveOptions | false };

/** Waits for your move (`wait`; false: it's your move already) and reads it (yourTurn, from `from`). */
async function turnFor(page: Page, { from = "powers", wait = {} }: OnPage): Promise<Turn> {
  if (wait) await yourMove(page, wait);
  const t = await yourTurn(page, from === "none" ? "powers" : from);
  return from === "none" ? { ...t, allowed: null } : t;
}

/**
 * Your move once it's your move, without the engine: chooseMove on the position, over the moves the game takes (the boss's powers'
 * list by default; `from`). For a test that just needs the game to go on, or wants certain moves (`want`, `prefer`).
 */
export async function quietMove(page: Page, choice: Omit<Choice, "allowed"> & OnPage = {}): Promise<string> {
  const { fen, allowed, powers } = await turnFor(page, choice);
  const move = chooseMove(fen, { ...choice, allowed }, powers);
  if (!move) throw new Error(`quietMove: no move kept in ${fen} (allowed: ${allowed?.join(" ") ?? "every move"})`);
  return move;
}

/**
 * Plays a quietMove (its `choice`) through the match's hook on the position it was picked in, then waits `timeout` (default 10 s) for
 * the phase to move on (false: doesn't wait). Returns the move.
 */
export async function playQuiet(page: Page, { timeout = 10_000, ...choice }: Omit<Choice, "allowed"> & OnPage & { timeout?: number | false } = {}): Promise<string> {
  const { fen, allowed, powers } = await turnFor(page, choice);
  const move = chooseMove(fen, { ...choice, allowed }, powers);
  if (!move) throw new Error(`playQuiet: no move kept in ${fen} (allowed: ${allowed?.join(" ") ?? "every move"})`);
  if (timeout === false) await submitMove(page, move, fen);
  else await submit(page, move, fen, timeout);
  return move;
}

/**
 * Your move once it's your move, as the engine ranks them (engineTop, the judge's ranking), for a test that needs the battle to go on:
 * the engine's moves that the game takes (`from`, as quietMove) and `keep` keeps; `within`: only those within that much expected
 * score of the best of them; `only`: then only these. `want`'s first of those, else `prefer`'s first, else the best; with `only` and
 * none of those close enough, the best of `only`'s. When the engine names none: chooseMove over the same moves (`prefer`'s first, else a knight's).
 */
export async function engineMove(
  page: Page,
  {
    keep = () => true,
    within,
    only,
    want = [],
    prefer,
    engine,
    ...on
  }: {
    keep?: (move: string, fen: string) => boolean;
    within?: number;
    only?: (move: string, fen: string) => boolean;
    want?: readonly string[];
    prefer?: (move: string, fen: string) => boolean;
    /** The engine's ranking, already asked for this position (engineTop). */
    engine?: { fen: string; top: { move: string; expected?: number }[] };
  } & OnPage = {},
): Promise<string> {
  const { allowed } = await turnFor(page, on);
  const { fen, top } = (engine ?? (await engineTop(page))) as { fen: string; top: { move: string; expected?: number }[] };
  const ranked = top.filter((t) => (!allowed || allowed.includes(t.move)) && keep(t.move, fen));
  const best = ranked[0]?.expected;
  const fine = ranked.filter((t) => within === undefined || best === undefined || (t.expected ?? -Infinity) >= best - within).map((t) => t.move);
  const close = only ? fine.filter((m) => only(m, fen)) : fine;
  const pick =
    want.find((m) => close.includes(m)) ?? (prefer && close.find((m) => prefer(m, fen))) ?? close[0] ?? (only ? ranked.map((t) => t.move).find((m) => only(m, fen)) : undefined);
  if (pick) return pick;
  const fallback = chooseMove(fen, { allowed, keep: (mv) => keep(mv, fen) && (!only || only(mv, fen)), prefer: prefer ? (m) => prefer(m.lan, fen) : (m) => m.piece === "n" });
  if (!fallback) throw new Error(`engineMove: no move kept in ${fen}`);
  return fallback;
}

/** Plays an engineMove (its options) through the match's hook, then waits `timeout` (default 10 s) for the phase to move on. Returns it. */
export async function playBest(page: Page, { timeout = 10_000, ...opts }: Parameters<typeof engineMove>[1] & { timeout?: number } = {}): Promise<string> {
  const move = await engineMove(page, opts);
  await submit(page, move, undefined, timeout);
  return move;
}

/**
 * A frame recorder: runs `sample` in the page every animation frame from now and keeps what it returns (nothing for `undefined`) on
 * `window[key]`, until `stopWhen` (in the page, given the frames so far) says so, or `max` frames. Read with `recorded`. `sample` and
 * `stopWhen` run in the page: they can use only their argument (`arg`) and the page's globals, as with page.evaluate.
 */
export async function recordFrames<T, A = undefined>(
  page: Page,
  key: string,
  sample: (arg: A) => T | undefined,
  { arg, max = Infinity, stopWhen }: { arg?: A; max?: number; stopWhen?: (frames: T[]) => boolean } = {},
) {
  fetched.get(page)?.delete(key);
  // (One expression from the functions' source, as page.evaluate sends a function: nothing is evaluated by the page's own code.)
  await page.evaluate(
    `(() => {
      const sample = (${sample.toString()});
      const stop = ${stopWhen ? `(${stopWhen.toString()})` : "null"};
      const arg = ${JSON.stringify(arg ?? null)};
      const max = ${Number.isFinite(max) ? max : "Infinity"};
      const out = (window[${JSON.stringify(key)}] = []);
      const look = () => {
        const s = sample(arg);
        if (s !== undefined) out.push(s);
        if (out.length < max && !(stop && stop(out))) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    })()`,
  );
}

/**
 * The frames recordFrames has kept on `window[key]` so far: only the ones since the last call are copied out of the page, the rest kept
 * here (the recording only grows). Copying all of it each time stalled the page's main thread longer as it grew (about 150 ms each poll a
 * minute in; over 400 on a busy CI runner, birdie.spec Nov 27), and a stall on a power's beat put its first frame that much late.
 */
const fetched = new WeakMap<Page, Map<string, unknown[]>>();
export async function recorded<T>(page: Page, key: string): Promise<T[]> {
  const mine = fetched.get(page) ?? new Map<string, unknown[]>();
  fetched.set(page, mine);
  const have = (mine.get(key) ?? []) as T[];
  const more = await page.evaluate(([k, from]) => (((window as any)[k] ?? []) as T[]).slice(from), [key, have.length] as const);
  const all = [...have, ...more];
  mine.set(key, all);
  return all;
}

/**
 * Folio, the paper crane, played alone (and online for a reload), the state read from the game and what the screens draw read from
 * the page every frame (docs/decisions/2026-10-27-folio-rules.md, 2026-10-27-folio-wired.md). Its marks' markers: `.fo-marks`
 * (what the view holds and which of its sprites are drawn on which squares, under the pieces and over them).
 * - Draft (`&power=draft`: from turn 2, again every turn once a mark is gone): the ink mark under the piece and the attack's dotted
 *   line, its count of your moves left (2, then 1), the banner DRAFT and its line; left standing for your two moves, the piece is
 *   folded (the paper drawn over it, banner FOLDED and its line); its moves are refused, and the dock says why.
 * - Crease (`&power=crease`): the pencil line with the warning ("Watch the fold." once), then the crease drawn for four turns,
 *   none of your moves crossing it, refused with why, another move working; then it unfolds (the dock says so).
 * - Revision (`&power=revision`): after your fifth move the board holds the position after it, the strokes cross out both moves,
 *   the pieces go back, its new move plays; the move list strikes both moves through.
 * - Online: a reload mid-crease draws the crease as it stands, without its moment again.
 */
export const state = (p: Page) =>
  p.evaluate(() => {
    const m = (window as any).match;
    return { fen: m.phase.board?.fen as string, history: (m.phase.board?.history ?? []) as string[], boss: m.boss, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null };
  });

/** How opaque a canvas over the board is at a square's middle. */
export const covered = (page: Page, square: string, canvas: string) =>
  squareAt(page, square).then((q) =>
    page
      .locator(canvas)
      .first()
      .evaluate((c: HTMLCanvasElement, [x, y]) => {
        const r = c.getBoundingClientRect();
        return c.getContext("2d")!.getImageData(Math.floor(((x! - r.left) / r.width) * c.width), Math.floor(((y! - r.top) / r.height) * c.height), 1, 1).data[3];
      }, [q.x, q.y]),
  );
