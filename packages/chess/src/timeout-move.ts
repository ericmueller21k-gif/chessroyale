/**
 * The move played when your time runs out (TIMEOUT_MOVE; Eric, Dec 2: "a move that ... doesn't lose you the game, but it
 * shouldn't be like a top engine move", the same in every mode; docs/decisions/2026-12-02-timeout-move.md). One picker for
 * every site: Dash's flag, 50 v 50's miss (the pick made for you, the team's move when nobody on it picked), any other turn
 * nobody picked (the runner's resolveBoard: a raid, a final's mover, a boss battle, Classic) and Squads' missed moves, picks
 * and votes. Each site draws with its own seeded source, exactly once, so nothing drawn after it shifts.
 */
import { TIMEOUT_MOVE, type TimeoutMoveSettings } from "@chessroyale/core";
import { exchangeNet, legalMoves, materialSlips } from "./rules.ts";
import { allowsMateInOne } from "./squads/board.ts";

/** A move the judge scored: its loss in points against the round's best (the runner's `scored`, best first). */
export interface ScoredMove {
  move: string;
  loss: number;
}

/**
 * The moves the timeout move is drawn from (sorted, so every device draws the same; never empty while a move is allowed).
 * `allowed`: the moves that may be played (null: every legal move); `exclude`: moves to leave out unless nothing else may
 * be played (Squads' Pairs: never the partner's pick).
 * - With `scored` (the judge's numbers, best first): the safe moves below its top `skipTop`; none, the lowest-ranked safe
 *   one of the top (the best always is: it loses nothing and gives up no more than itself).
 * - Without (or none of them allowed): the moves that give up no material by the exchange check and allow no mate in one;
 *   none, the one the exchange check rates best.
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
  const ranked = scored.filter((m) => open.includes(m.move));
  if (ranked.length) {
    // (Its loss against the best still open, and what it gives up against what that move gives up.)
    const best = ranked[0]!;
    const slips = materialSlips(fen, best.move, ranked.map((m) => m.move), s.materialPawns);
    const safe = ranked.filter((m) => m.loss - best.loss <= s.lossCap && slips.get(m.move) !== "gave");
    const below = safe.filter((m) => ranked.indexOf(m) >= s.skipTop);
    if (below.length) return below.map((m) => m.move).sort();
    return [safe.filter((m) => ranked.indexOf(m) < s.skipTop).at(-1)!.move];
  }
  // No numbers: the exchange check's best is the reference; a move leaving more than it to be taken, or a mate in one, isn't safe.
  const nets = open.map((m) => ({ move: m, net: exchangeNet(fen, m) ?? -Infinity })).sort((a, b) => b.net - a.net || (a.move < b.move ? -1 : 1));
  const ref = nets[0]!.move;
  const slips = materialSlips(fen, ref, open, s.materialPawns);
  const safe = open.filter((m) => slips.get(m) !== "gave" && !allowsMateInOne(fen, m));
  return safe.length ? [...safe].sort() : [ref];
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
