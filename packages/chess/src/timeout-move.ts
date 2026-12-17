/**
 * The move played when your time runs out (TIMEOUT_MOVE; Eric, Dec 2: "a move that ... doesn't lose you the game, but it
 * shouldn't be like a top engine move ... it's better to just do nothing" was the bug), the same in every mode;
 * docs/decisions/2026-12-02-timeout-move.md and 2026-12-03-timeout-move-floor.md). One picker for every site: Dash's flag,
 * 50 v 50's miss (the pick made for you, the team's move when nobody on it picked), any other turn nobody picked (the runner's
 * resolveBoard: a raid, a final's mover, a boss battle, Classic) and Squads' missed moves, picks and votes. Each site draws with
 * its own seeded source, exactly once, so nothing drawn after it shifts. Past TIMEOUT_MOVE.safeAllowed timeouts in a game, a site
 * that counts them asks for the random stage (`random`: any move allowed; Eric, Dec 3: "it can't be abused";
 * docs/decisions/2026-12-03-timeout-limit.md).
 */
import { TIMEOUT_MOVE, type TimeoutMoveSettings } from "@chessroyale/core";
import { exchangeNet, legalMoves } from "./rules.ts";
import { allowsMateInOne } from "./squads/board.ts";

/** A move the judge scored: the mover's expected score after it (0-1) and its loss in points against the round's best (the runner's `scored`, best first). */
export interface ScoredMove {
  move: string;
  expected: number;
  loss: number;
}

/**
 * What else a site knows: `exclude`, moves left out unless nothing else may be played (Squads' Pairs: never the partner's pick);
 * `lastTo`, the square the other side's last move landed on (Squads, for the recapture); `random`, the limit's random stage (past
 * TIMEOUT_MOVE.safeAllowed timeouts: `timeoutRandom`): every move allowed, with no safety check, so it may blunder.
 */
export interface TimeoutContext {
  exclude?: readonly string[];
  lastTo?: string | null;
  random?: boolean;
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
 * `allowed`: the moves that may be played (null: every legal move). With `scored` (the judge's numbers, best first; one move
 * alone, as the lobby's no-judge fallback gives when nobody picked, counts as none), a move **keeps the game** when it is safe, its expected score is no
 * more than `keepMargin` points under the best's or `level`, whichever is lower, and it loses at most `maxDrop` points against the
 * best unless the best takes material it passes up (a piece the other side hung may be left; a won game is never thrown back to
 * level by a quiet move). In order:
 * 1. the moves below the judge's top `skipTop` that keep the game and lose `minLoss` to `lossCap` points against the best open,
 *    at random (a real cost whenever the judge's top moves hold one, never a blunder);
 * 2. none: the one of them nearest that band: the costliest under `minLoss`, else the least-bad over `lossCap`;
 * 3. none: the lowest-ranked move of the top that keeps the game (a forced move, a recapture you need); none, the best.
 * Without numbers (or none of them allowed: Squads decides a half without an engine): a capture on `lastTo` that nets
 * `materialPawns` or more (the recapture), if one is safe; else the safe moves at random; none, the one the exchange check rates best.
 * The random stage (`ctx.random`): every move allowed (less `exclude`), before any of that.
 */
export function timeoutChoices(fen: string, allowed: readonly string[] | null, scored: readonly ScoredMove[], s: TimeoutMoveSettings = TIMEOUT_MOVE, ctx: TimeoutContext = {}): string[] {
  const all = allowed ?? legalMoves(fen);
  const exclude = ctx.exclude ?? [];
  const open = exclude.length && all.some((m) => !exclude.includes(m)) ? all.filter((m) => !exclude.includes(m)) : all;
  if (!open.length) return [];
  if (ctx.random) return [...open].sort();
  const safe = safeFor(fen, open, s);
  const ranked = scored.filter((m) => open.includes(m.move));
  if (ranked.length > 1) {
    const best = ranked[0]!;
    const gift = (exchangeNet(fen, best.move) ?? 0) >= s.materialPawns;
    const lost = (m: ScoredMove) => m.loss - best.loss;
    const keeps = (m: ScoredMove) => safe(m.move) && m.expected >= Math.min(best.expected, s.level) - s.keepMargin / 100 && (gift || lost(m) <= s.maxDrop);
    const below = ranked.slice(s.skipTop).filter(keeps);
    const band = below.filter((m) => lost(m) >= s.minLoss && lost(m) <= s.lossCap);
    if (band.length) return band.map((m) => m.move).sort();
    const near = below.filter((m) => lost(m) < s.minLoss).at(-1) ?? below.find((m) => lost(m) > s.lossCap) ?? ranked.slice(0, s.skipTop).filter(keeps).at(-1);
    return [near?.move ?? best.move];
  }
  const fine = open.filter(safe);
  const retake = ctx.lastTo ? fine.filter((m) => m.slice(2, 4) === ctx.lastTo && (exchangeNet(fen, m) ?? 0) >= s.materialPawns) : [];
  if (retake.length) return retake.sort();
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
  ctx: TimeoutContext = {},
): string | null {
  const from = timeoutChoices(fen, allowed, scored, s, ctx);
  return from.length ? from[pick(from.length)]! : null;
}
