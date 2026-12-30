import { applyMove, pieceAt } from "@chessroyale/chess";

/**
 * The knock for a move appearing on a big board: a capture sounds different, so does castling. `before` is the
 * position the board showed, `fen` the one it shows now, `lastMove` the move that made it. `exact`: only if `fen` is
 * `before` with that very move played (a board that has just taken over from another screen: the move made there,
 * never another game's position or a jump of several moves).
 */
export function moveKnock(before: string | null | undefined, fen: string, lastMove: string | null | undefined, exact = false): "move" | "capture" | "castle" | null {
  if (!before || !lastMove || before === fen) return null;
  try {
    return knockOf(before, fen, lastMove, exact);
  } catch {
    // (A position chess can't read, drawn for a moment: Smudgy's revealed rook still a pawn on the back rank. No knock.)
    return null;
  }
}

function knockOf(before: string, fen: string, lastMove: string, exact: boolean): "move" | "capture" | "castle" | null {
  const from = lastMove.slice(0, 2);
  const to = lastMove.slice(2, 4);
  const mover = pieceAt(before, from);
  if (!mover) return null;
  if (exact) {
    try {
      if (applyMove(before, lastMove).split(" ")[0] !== fen.split(" ")[0]) return null;
    } catch {
      return null;
    }
  }
  const target = pieceAt(before, to);
  const captured = (!!target && target.color !== mover.color) || (mover.type === "p" && from[0] !== to[0]);
  // (Castling: the king two files over, or, in Chess960, onto its own rook, as the move is written there.)
  const castled = mover.type === "k" && (Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2 || target?.color === mover.color);
  return captured ? "capture" : castled ? "castle" : "move";
}

/**
 * The position the big board on screen last showed, whichever screen drew it. Every phase of a match is its own
 * screen with its own board, and the screen where your move went in can be replaced by the next (the boss thinking)
 * before the browser paints, taking its knock with it: alone against a boss, a move the judge scores at once (the
 * engine's search already done) made no sound, and the first thing heard was the boss's reply (Eric, Oct 10, against
 * Hollow). The next screen's board knocks for it instead (`moveKnock`, exact).
 */
let shown: string | null = null;

/** What a big board should play as it shows `fen` (`mounted`: its first showing), and it's remembered as shown. */
export function knockFor(prev: string | null, fen: string, lastMove: string | null | undefined): "move" | "capture" | "castle" | null {
  const mounted = prev === null;
  const before = mounted ? shown : prev;
  shown = fen;
  return moveKnock(before, fen, lastMove, mounted);
}

/**
 * What a board plays as it shows `fen`: nothing on a small board or a `silent` one (the home's live window, Eric,
 * Oct 12: "audio should be disabled on it"), whatever the sound setting; and neither counts as the big board shown.
 */
export function boardKnock(prev: string | null, fen: string, lastMove: string | null | undefined, { small, silent }: { small?: boolean; silent?: boolean } = {}): "move" | "capture" | "castle" | null {
  if (small || silent) return null;
  return knockFor(prev, fen, lastMove);
}

/** A replay's fast moves (a whole game from move 0) would be a clatter: at most one knock this often (ms). */
const REPLAY_GAP_MS = 180;
/** A game's knocks are all heard, a premove's right after the move it answers: two never closer than this, so they're two (ms). */
const LIVE_GAP_MS = 110;

/** A check's sound is two knocks, the second this long after the first (scripts/make-sounds.py, CHECK_GAP_MS): the next knock waits for it. */
export const CHECK_GAP_MS = 125;

/** When a knock asked for at `now` plays, the board's last one at `last`: in a game always (`live`), a moment later if it must be; null, it's left out. */
export function knockAt(last: number, now: number, live: boolean): number | null {
  if (live) return Math.max(now, last + LIVE_GAP_MS);
  return now - last < REPLAY_GAP_MS ? null : now;
}

/** Tests: forget what was shown. */
export function resetKnocks() {
  shown = null;
}
