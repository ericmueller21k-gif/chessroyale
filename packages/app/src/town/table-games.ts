/**
 * The games on the park's chess tables, as the world engine shows them (Dec 7). Two people sitting at a table play: white and black in
 * turn, a step or three forward each, a piece on the way taken, and every few moves the board is set up again. The moves are for the
 * look only (Eric, Oct 27: "random moves back and forth … pieces disappearing … every 7 or 8 moves, it just resets"). Pure: no
 * drawing here. A game says when it changed, so a board is touched only when a move happens (town/engine3d.ts `Tables`).
 *
 * (The old renderer keeps its own copy of these rules inside render.ts `gameFor`, which draws every board every frame; this module
 * replaces it when the old renderer goes.)
 */
import { TABLE_BACK_RANK } from "./houses/park.ts";
import { TOWN_FEEL } from "./feel.ts";

/** A piece on a table's board: its rank `f` (white's side 0) and file `g`, where it slides from since `t0`, and when it's taken (0: on the board). */
export interface TablePiece {
  f: number;
  g: number;
  light: boolean;
  kind: string;
  fx: number;
  fg: number;
  t0: number;
  gone: number;
}

/** A table's pieces as a game starts: white's on its two ranks, black's on theirs, the back ranks' shapes from the a-file. Always 32, in one order. */
export function setUp(): TablePiece[] {
  const pcs: TablePiece[] = [];
  for (let g = 0; g < 8; g++) {
    const kind = TABLE_BACK_RANK[g]!;
    for (const [f, light, k] of [[0, true, kind], [1, true, "P"], [7, false, kind], [6, false, "P"]] as const) pcs.push({ f, g, light, kind: k, fx: f, fg: g, t0: 0, gone: 0 });
  }
  return pcs;
}

export interface TableGame {
  pcs: TablePiece[];
  moves: number;
  /** When its next move is due, when it started, and until when its last move's slide and capture are still showing. */
  next: number;
  since: number;
  busyTo: number;
}

export const newGame = (now: number): TableGame => ({ pcs: setUp(), moves: 0, next: now + TOWN_FEEL.tableMoveMs, since: now, busyTo: 0 });

/**
 * The game at `now`: makes its next move when it's due. True when the board changed (a move, or set up again after
 * `TOWN_FEEL.tableMoves` moves); false: nothing to draw again. `rnd`: 0 to 1 (Math.random, or a test's own).
 */
export function stepGame(game: TableGame, now: number, rnd: () => number = Math.random): boolean {
  const f = TOWN_FEEL;
  if (now < game.next) return false;
  if (game.moves >= f.tableMoves) {
    // (The same 32 pieces, set up again: a board's sprites keep their places in the mesh.)
    game.pcs = setUp();
    game.moves = 0;
    game.next = now + f.tableResetMs;
    game.busyTo = now;
    return true;
  }
  const light = game.moves % 2 === 0;
  const dir = light ? 1 : -1;
  const mine = game.pcs.filter((q) => q.light === light && !q.gone);
  for (let tries = 0; tries < 40 && mine.length; tries++) {
    const q = mine[Math.floor(rnd() * mine.length)]!;
    const f2 = q.f + dir * (1 + Math.floor(rnd() * 3));
    const g = q.g + Math.floor(rnd() * 3) - 1;
    if (f2 < 0 || f2 > 7 || g < 0 || g > 7) continue;
    const there = game.pcs.find((o) => !o.gone && o.f === f2 && o.g === g);
    if (there?.light === light) continue;
    if (there) there.gone = now + f.tableTakeMs;
    q.fx = q.f;
    q.fg = q.g;
    q.f = f2;
    q.g = g;
    q.t0 = now;
    game.busyTo = now + Math.max(f.tableSlideMs, f.tableTakeMs);
    break;
  }
  game.moves++;
  game.next = now + f.tableMoveMs;
  return true;
}

/** Where a piece is on the board at `now`, in squares from its a1 corner (its square's middle), into `out`; false: taken, off the board. */
export function pieceAt(q: TablePiece, now: number, out: { f: number; g: number }): boolean {
  if (q.gone && now >= q.gone) return false;
  const t = q.t0 ? Math.min(1, (now - q.t0) / TOWN_FEEL.tableSlideMs) : 1;
  // (Eased: quick off its square, slow onto the next.)
  const e = 1 - (1 - t) * (1 - t);
  out.f = q.fx + (q.f - q.fx) * e + 0.5;
  out.g = q.fg + (q.g - q.fg) * e + 0.5;
  return true;
}

/** The longest a game's clock shows: "99:59", as many characters as its board has room for (tables3d.ts `CLOCK_SLOTS`). */
export const CLOCK_MOST = 99 * 60 + 59;
/** A game's clock as its characters, "m:ss" for `secs`, held at "99:59" past it. */
export function clockText(secs: number): string {
  const s = Math.min(CLOCK_MOST, Math.max(0, Math.floor(secs)));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
