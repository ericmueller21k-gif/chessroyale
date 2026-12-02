/**
 * The move played when your time runs out (TIMEOUT_MOVE; Eric, Dec 2: "a move that ... doesn't lose you the game, but it
 * shouldn't be like a top engine move", the same in every mode; docs/decisions/2026-12-02-timeout-move.md). One picker for
 * every site: Dash's flag, 50 v 50's miss (the pick made for you, the team's move when nobody on it picked), any other turn
 * nobody picked (the runner's resolveBoard: a raid, a final's mover, a boss battle, Classic) and Squads' missed moves, picks
 * and votes. Each site draws with its own seeded source, exactly once, so nothing drawn after it shifts.
 */
import { TIMEOUT_MOVE, type TimeoutMoveSettings } from "@chessroyale/core";
import { exchangeNet, legalMoves } from "./rules.ts";
import { allowsMateInOne } from "./squads/board.ts";

/** A move the judge scored: its loss in points against the round's best (the runner's `scored`, best first). */
export interface ScoredMove {
  move: string;
  loss: number;
}

/**
 * Whether a move is safe: by the exchange check (`exchangeNet`) it leaves no more to be taken than the position forces, by less
 * than `materialPawns` (the floor: nothing, or, when every move allowed loses material, as a fork does, the least any of them
 * loses; passing up a capture never counts), and it allows no mate in one. A move the check can't read counts as giving nothing up.
 */
function safeFor(fen: string, moves: readonly string[], s: TimeoutMoveSettings): (m: string) => boolean {
  const net = new Map(moves.map((m) => [m, exchangeNet(fen, m) ?? 0] as const));
  const forced = Math.min(0, Math.max(...net.values()));
  return (m) => net.get(m)! > forced - s.materialPawns && !allowsMateInOne(fen, m);
}

/**
 * The moves the timeout move is drawn from (sorted, so every device draws the same; never empty while a move is allowed).
 * `allowed`: the moves that may be played (null: every legal move); `exclude`: moves to leave out unless nothing else may
 * be played (Squads' Pairs: never the partner's pick). In order:
 * 1. with `scored` (the judge's numbers, best first): the safe moves below its top `skipTop` that lose at most `lossCap`
 *    points against the best open, at random;
 * 2. none: the least-bad safe move below the top (it may pass up a win, as when the other side has just hung a piece);
 * 3. none safe below the top: the lowest-ranked safe move of the top (the best is, but for a mate in one it allows);
 * 4. without numbers (or none of them allowed: Squads decides a half without an engine): the safe moves allowed, at random;
 *    none, the one the exchange check rates best.
 */
export function timeoutChoices(
  fen: string,
  allowed: readonly string[] | null,
  scored: readonly ScoredMove[],
  s: TimeoutMoveSettings = TIMEOUT_MOVE,
  exclude: readonly string[] = [],
): string[] {
  const all = allowed ?? legalMoves(fen);
  const open = exclude.length && all.some((m) => !exclude.includes(m)) ? all.filter((m) => !exclude.includes(m)) : all;
  if (!open.length) return [];
  const safe = safeFor(fen, open, s);
  const ranked = scored.filter((m) => open.includes(m.move));
  if (ranked.length) {
    const best = ranked[0]!;
    const below = ranked.slice(s.skipTop).filter((m) => safe(m.move));
    const close = below.filter((m) => m.loss - best.loss <= s.lossCap);
    if (close.length) return close.map((m) => m.move).sort();
    if (below.length) return [below[0]!.move];
    return [ranked.slice(0, s.skipTop).filter((m) => safe(m.move)).at(-1)?.move ?? best.move];
  }
  const fine = open.filter(safe);
  if (fine.length) return [...fine].sort();
  return [[...open].sort((a, b) => (exchangeNet(fen, b) ?? -Infinity) - (exchangeNet(fen, a) ?? -Infinity) || (a < b ? -1 : 1))[0]!];
}

/**
 * The timeout move: one of `timeoutChoices` (above), by `pick(n)`, the site's own seeded draw of an index under n, called
 * exactly once whenever a move is allowed. Null when none is.
 */
export function timeoutMove(
  fen: string,
  allowed: readonly string[] | null,
  scored: readonly ScoredMove[],
  pick: (n: number) => number,
  s: TimeoutMoveSettings = TIMEOUT_MOVE,
  exclude: readonly string[] = [],
): string | null {
  const from = timeoutChoices(fen, allowed, scored, s, exclude);
  return from.length ? from[pick(from.length)]! : null;
}
