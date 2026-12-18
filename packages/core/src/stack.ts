import { BOSS_POWERS } from "./settings.ts";

/**
 * Boingo's tower, his second ultimate (Eric, Dec 14; BOSS_POWERS.boingoStack; docs/decisions/2026-12-14-boingo-stack.md): the mini-game's
 * rules, pure, so the rules' verdict (chess bosses/boingo.ts), the lobby server's check of each run, the tower's tickets and every screen
 * work a run out alike.
 *
 * A run is a person's taps: for each row from the crowd's side up, the ms from that row's start to the tap that stopped it. A row slides
 * one square a step (its `stepMs`) between its own width off the board's left edge and its own width off the right (columns -w to 8 for
 * its left end), turning back at each end; odd rows (row 1, 3, ...) come in from the left, even rows from the right. Nothing in a run is
 * drawn from the battle's seed, so a run's height is the same number wherever it's worked out, the server included, with nothing else
 * to know. A tap keeps the row's tiles over the row below (row 1's: over the board) and the rest fall; none kept is a miss and the run
 * ends there; so does a row with no tap (its `rowMs` ran out). The next row is only as wide as what stayed, and never wider than its
 * own `widths`. The height is the rows stacked.
 */

export type StackSettings = Pick<typeof BOSS_POWERS.boingoStack, "widths" | "stepMs" | "rowMs" | "gapMs">;

/** How many rows the tower has (all of them stacked: the top). */
export const stackRows = (s: Pick<StackSettings, "widths"> = BOSS_POWERS.boingoStack): number => s.widths.length;

/** Row `row` (0-based) comes in from the left: rows 1, 3, 5 and 7 as a player counts them. */
export const stackFromLeft = (row: number): boolean => row % 2 === 0;

/** A row `width` wide's left end after `steps` steps (a column, 0 the a-file; -width to 8: off the board at either end). */
export function stackX(row: number, width: number, steps: number): number {
  const span = 8 + width;
  const o = Math.max(0, Math.floor(steps)) % (2 * span);
  const d = o <= span ? o : 2 * span - o;
  return stackFromLeft(row) ? -width + d : 8 - d;
}

/** The steps row `row` has made `ms` after its start. */
export const stackSteps = (row: number, ms: number, s: Pick<StackSettings, "stepMs"> = BOSS_POWERS.boingoStack): number =>
  Math.floor(Math.max(0, ms) / Math.max(1, s.stepMs[row] ?? s.stepMs[s.stepMs.length - 1] ?? 100));

/** Row `row`, `width` wide, `ms` after its start: its left end (stackX). */
export const stackAt = (row: number, width: number, ms: number, s: Pick<StackSettings, "stepMs"> = BOSS_POWERS.boingoStack): number =>
  stackX(row, width, stackSteps(row, ms, s));

/** One row of a run: how wide it came in, where its left end stopped (null: no tap, its time ran out), and the columns that stayed (null: a miss). */
export interface StackRow {
  width: number;
  x: number | null;
  kept: readonly [number, number] | null;
}

/** A run worked out: its height (rows stacked), its rows as played, whether the rules can have it, and how long it took (ms from row 1's start to its end). */
export interface StackRun {
  height: number;
  rows: StackRow[];
  ok: boolean;
  ms: number;
}

/** A run the rules can't have: counted as a miss on row 1 (the brief). */
const IMPOSSIBLE: StackRun = { height: 0, rows: [], ok: false, ms: 0 };

/**
 * A person's run from their taps (each the ms from its row's start; a row past the last tap had none, and its time ran out): the rows
 * as they stacked and the height. Not a run the rules can have (not a list, a tap that isn't a number from 0 to under `rowMs`, more taps
 * than rows, or taps after a miss): `ok` false and height 0, a miss on row 1.
 */
export function stackRun(taps: unknown, s: StackSettings = BOSS_POWERS.boingoStack): StackRun {
  const n = stackRows(s);
  if (!Array.isArray(taps) || taps.length > n) return IMPOSSIBLE;
  if (!taps.every((t) => typeof t === "number" && Number.isFinite(t) && t >= 0 && t < s.rowMs)) return IMPOSSIBLE;
  const rows: StackRow[] = [];
  let lo = 0;
  let hi = 7;
  let width = s.widths[0]!;
  let ms = 0;
  for (let k = 0; k < n; k++) {
    if (k > 0) ms += s.gapMs;
    const t = taps[k] as number | undefined;
    if (t === undefined) {
      rows.push({ width, x: null, kept: null });
      return { height: k, rows, ok: true, ms: ms + s.rowMs };
    }
    const x = stackAt(k, width, t, s);
    const a = Math.max(x, lo);
    const b = Math.min(x + width - 1, hi);
    ms += t;
    if (a > b) {
      rows.push({ width, x, kept: null });
      return k + 1 < taps.length ? IMPOSSIBLE : { height: k, rows, ok: true, ms };
    }
    rows.push({ width, x, kept: [a, b] });
    lo = a;
    hi = b;
    if (k + 1 < n) width = Math.min(s.widths[k + 1]!, b - a + 1);
  }
  return { height: n, rows, ok: true, ms };
}

/**
 * When each row starts, ms from the tower's start (BOSS_POWERS.boingoStack.introMs, then each row after the one before stopped and
 * `gapMs`), for the taps so far: as many rows as have started.
 */
export function stackRowStarts(taps: readonly number[], introMs: number, s: StackSettings = BOSS_POWERS.boingoStack): number[] {
  const out = [introMs];
  for (let k = 0; k < taps.length && k + 1 < stackRows(s); k++) out.push(out[k]! + taps[k]! + s.gapMs);
  return out;
}

/** What a height does (BOSS_POWERS.boingoStack): the top (he loses a pawn), safe (nothing), a pawn of yours, or a stronger piece. */
export type StackOutcome = "top" | "safe" | "pawn" | "piece";

export function stackOutcome(height: number, s: Pick<typeof BOSS_POWERS.boingoStack, "widths" | "safeFrom" | "pawnFrom"> = BOSS_POWERS.boingoStack): StackOutcome {
  return height >= stackRows(s) ? "top" : height >= s.safeFrom ? "safe" : height >= s.pawnFrom ? "pawn" : "piece";
}

/** A crowd's height: the median of the heights given (an even count: the lower middle; none: null). */
export function stackMedian(heights: readonly number[]): number | null {
  if (!heights.length) return null;
  const sorted = [...heights].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)]!;
}

/** The longest a tower can take, ms from its start to the pieces back (every row's time running out, the hold and the pieces' return). */
export function stackMaxMs(s: typeof BOSS_POWERS.boingoStack = BOSS_POWERS.boingoStack): number {
  return s.introMs + stackRows(s) * (s.rowMs + s.gapMs) + s.holdMs + s.outroMs;
}

/**
 * The taps of a run that stacks `height` rows straight up with row 1's left end on column `col` (each tap the middle of the first step its
 * row stands there), then misses (a tap with the row all off the board); the top: every row. For a run nobody plays at a screen (the test
 * kit's stand-in) and the test switch that plays yours (?stack=N).
 */
export function stackTapsFor(height: number, col = 2, s: StackSettings = BOSS_POWERS.boingoStack): number[] {
  const n = stackRows(s);
  const h = Math.max(0, Math.min(n, Math.floor(height)));
  const c = Math.max(0, Math.min(8 - s.widths[0]!, Math.floor(col)));
  const taps: number[] = [];
  for (let k = 0; k < h; k++) {
    const width = s.widths[k]!;
    const step = Math.max(1, s.stepMs[k] ?? 100);
    let at = 0;
    while (stackX(k, width, at) !== c && at < 4 * (8 + width)) at++;
    taps.push(at * step + Math.floor(step / 2));
  }
  return h < n ? [...taps, 0] : taps;
}

/**
 * When a run ends, ms from the tower's start (`introMs` then the run: stackRun's `ms`): its last tap's miss or the top, or the row on
 * running out of time (a row still to tap: its time's end, unless a tap comes first).
 */
export const stackEndMs = (taps: readonly number[], introMs: number = BOSS_POWERS.boingoStack.introMs, s: StackSettings = BOSS_POWERS.boingoStack): number =>
  introMs + stackRun(taps, s).ms;

/** The run is still on: its last row has no tap yet (it slides until a tap or its time's end). */
export const stackSliding = (taps: readonly number[], s: StackSettings = BOSS_POWERS.boingoStack): boolean => stackRun(taps, s).rows.at(-1)?.x === null;

/**
 * A tap `ms` after the tower's start, on a run with these taps: its ms from the sliding row's start, or null when there's nothing to stop
 * (the run over, a row not started yet: the intro or the gap after a stop, or the row's time gone).
 */
export function stackTapMs(taps: readonly number[], ms: number, introMs: number = BOSS_POWERS.boingoStack.introMs, s: StackSettings = BOSS_POWERS.boingoStack): number | null {
  if (!stackSliding(taps, s)) return null;
  const start = stackRowStarts(taps, introMs, s)[taps.length];
  if (start === undefined || ms < start) return null;
  const t = Math.floor(ms - start);
  return t < s.rowMs ? t : null;
}

/** The beats a tower's screen shows by the clock alone (ms from its start): each row's start so far, the run's end and its hold's end. */
export function stackBeats(taps: readonly number[], introMs: number = BOSS_POWERS.boingoStack.introMs, s: typeof BOSS_POWERS.boingoStack = BOSS_POWERS.boingoStack): number[] {
  const end = stackEndMs(taps, introMs, s);
  return [...new Set([...stackRowStarts(taps, introMs, s).filter((t) => t <= end), end, end + s.holdMs])].sort((a, b) => a - b);
}
