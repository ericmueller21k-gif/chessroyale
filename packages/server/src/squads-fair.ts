/**
 * Fair play in Squads (docs/decisions/2026-12-02-squads-fairplay.md): each person's pick in a half, recorded as a 50 v 50 pick is
 * (core/fairplay.ts FairMove, lobby.ts noteFair), from the judge's numbers on players' devices (squads-lobby.ts: the top moves in the
 * position, as its bots' work has them, and each pick outside them scored from the position after it). Pure.
 *
 * Squads' own skips: a pick with a Stockfish token's lines on the picker's screen (`engineToken`), a turn whose moves a block took
 * away (`power`, as a boss power's turn), and a pick a teammate on the same move had made first, on the picker's screen (`teammate`:
 * Squads shows a squad's picks live to the squad). Squads has no premoves and no crowd: the people deciding a move are teammates who
 * see each other's picks, so the record has no crowd, as 1 v 1's has none.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { foundBest, type FairMove } from "@chessroyale/anticheat";
import { applyMove, gameEnd, type MoveScore } from "@chessroyale/chess";
import { halfDuties, movesAllowed, placedAssists, squadsLegalMoves, type HalfInputs, type Side, type SquadsMatch } from "@chessroyale/chess/squads";

/** One person's pick to record, with what fair play needs from the half. */
export interface FairPick {
  player: string;
  move: string;
  /** Thinking time: from the half's start to their last choice (ms). */
  thinkMs: number;
  engineToken?: true;
  teammate?: true;
}

/** A board's people's picks this half (one duty: a Relay move, a pair's picks, the final's votes), waiting for the judge's numbers. */
export interface FairBoard {
  board: number;
  fen: string;
  side: Side;
  /** The move played before this position on the board (recaptures); null at its start. */
  last: string | null;
  /** Blocks in effect took some of the legal moves away this half (as a boss power's turn: never counted). */
  power?: true;
  picks: FairPick[];
}

/**
 * The picks to record from a half before it's played (before resolveHalf), one FairBoard a duty with any. A person's pick is their
 * choice when they made it themselves (`picked`: the moves each person chose this half, each with when they first chose it, ms after
 * the half began); a bot's choice for their seat isn't theirs. `record`: whose picks are recorded (people, not admins: their test
 * controls' Cheat lines never reach the server). Teammates' first times come from `picked`, and a bot's from its one choice (`choices`,
 * `at`).
 */
export function fairBoards(
  m: SquadsMatch,
  inputs: HalfInputs,
  at: Readonly<Record<string, number>>,
  picked: Readonly<Record<string, Readonly<Record<string, number>>>>,
  record: (id: string) => boolean,
): FairBoard[] {
  const assists = placedAssists(m, inputs);
  // When a player first had a move picked this half (their own picks, or a bot's one choice), or undefined.
  const firstAt = (id: string, move: string): number | undefined => {
    const own = picked[id]?.[move];
    const chosen = inputs.choices[id] === move ? at[id] : undefined;
    return own === undefined ? chosen : chosen === undefined ? own : Math.min(own, chosen);
  };
  const out: FairBoard[] = [];
  for (const d of halfDuties(m).duties) {
    const board = m.boards[d.board]!;
    const picks: FairPick[] = [];
    for (const p of d.players) {
      const move = inputs.choices[p];
      const mine = move ? picked[p]?.[move] : undefined;
      if (!move || mine === undefined || !record(p)) continue;
      const shown = assists.some((a) => a.board === d.board && a.shownTo.includes(p));
      // (A teammate on this move had it picked before: it was on this person's screen first. Not at the same moment: two messages handled
      // back to back can share a millisecond, and two picks sent together would hide each other: the review's m4.)
      const copied = d.players.some((t) => t !== p && (firstAt(t, move) ?? Infinity) < mine);
      picks.push({ player: p, move, thinkMs: at[p] ?? 0, ...(shown ? { engineToken: true as const } : {}), ...(copied ? { teammate: true as const } : {}) });
    }
    if (!picks.length) continue;
    const power = movesAllowed(m, d.board).length < squadsLegalMoves(board.fen).length;
    out.push({ board: d.board, fen: board.fen, side: d.side, last: board.moves.at(-1) ?? null, ...(power ? { power: true as const } : {}), picks });
  }
  return out;
}

/**
 * The position after a pick, to score it there (the mover's expected score is 1 less the side to move's best), or its expected score
 * when it ends the game: 1 for a mate, ½ for any other end (as the engine's own scoreAfter).
 */
export function positionAfter(fen: string, move: string): { fen: string } | { expected: number } {
  const next = applyMove(fen, move);
  const end = gameEnd(next, []);
  if (end === "checkmate") return { expected: 1 };
  if (end) return { expected: 0.5 };
  return { fen: next };
}

/** The mover's expected score after their move, from the side to move's top moves in the position after it. */
export const expectedFromAfter = (top: readonly MoveScore[]): number | null => (top.length ? 1 - Math.max(...top.map((m) => m.expected)) : null);

const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;

/**
 * A pick as fair play records it, once the judge's numbers are in: `top` its top moves in the position, `after` each pick outside them
 * that was scored (the mover's expected score). As 50 v 50's: the best is the highest of the judge's best and the board's picks, every
 * scored move's loss in points from it. A pick outside the top moves with no score of its own (the position after it went unjudged, or
 * judged only by devices that can't stand for this person) is below every top move, so the lowest of them is a lower bound on its loss
 * (the review's M1: dropping it would drop misses more often than finds). It's recorded only when that bound is a miss: a top list that
 * flat (or that short) can't tell a miss from a find, so it's left out, as is a pick with no top moves. Null: not recorded.
 */
export function fairMoveOf(b: FairBoard, pick: FairPick, top: readonly MoveScore[], after: Readonly<Record<string, number>>): FairMove | null {
  if (!top.length) return null;
  const expectedAfter = new Map(top.map((m) => [m.move, m.expected] as const));
  for (const [move, e] of Object.entries(after)) if (!expectedAfter.has(move)) expectedAfter.set(move, e);
  const bound = !expectedAfter.has(pick.move);
  const mine = expectedAfter.get(pick.move) ?? Math.min(...top.map((m) => m.expected));
  const picks = b.picks.flatMap((p) => (expectedAfter.has(p.move) ? [expectedAfter.get(p.move)!] : []));
  const high = Math.max(...top.map((m) => m.expected), ...picks);
  const scored = [...expectedAfter]
    .map(([move, expected]) => ({ move, expected, loss: Math.max(0, (high - expected) * 100) }))
    .sort((a, b) => b.expected - a.expected);
  const best = scored[0]!;
  const loss = round(Math.max(0, (high - mine) * 100), 2);
  if (bound && foundBest({ loss })) return null;
  const [, side, , , , full] = b.fen.split(" ");
  return {
    ply: (Math.max(1, Number(full) || 1) - 1) * 2 + (side === "b" ? 1 : 0),
    fen: b.fen,
    move: pick.move,
    best: best.move,
    loss,
    bestExp: round(best.expected, 3),
    near: scored.filter((x) => x.loss <= FAIRPLAY.signals.nearPoints).length,
    gap: scored.length > 1 ? round(scored[1]!.loss, 2) : null,
    crowd: 0,
    crowdFound: 0,
    thinkMs: Math.round(pick.thinkMs),
    away: 0,
    legal: squadsLegalMoves(b.fen).length,
    top: scored.slice(0, FAIRPLAY.deep.candidates).map((x) => x.move),
    ...(pick.engineToken ? { engineToken: true } : {}),
    ...(pick.teammate ? { teammate: true } : {}),
    ...(b.power ? { power: true } : {}),
    ...(b.last && best.move.slice(2, 4) === b.last.slice(2, 4) ? { recapture: true } : {}),
  };
}
