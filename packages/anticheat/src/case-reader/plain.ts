/**
 * The case reader's plain version: a likelihood sum, the one every later version has to beat. Each counted move has a chance under a person
 * at the game's level (Maia's, at the level today's rules read) and under an engine (the better the move by the judge, the likelier). A
 * share of the moves is the engine's, the same share over every game; the evidence averages over the shares, so nothing is picked after
 * seeing the moves. Pure, and it decides nothing.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { skipReason } from "../fairplay.ts";
import type { CaseGame, CaseMove, CasePlayer } from "./format.ts";

/** Neutral starting values, set by hand. Fitted ones are never committed. */
export interface PlainNumbers {
  /** Points of loss at which an engine's chance of a move falls by e (its engine isn't the judge's). */
  engineSpread: number;
  /** The part of an engine user's engine moves, and of a person's moves, that follows neither model: spread over the legal moves. */
  slip: number;
  /** The engine shares averaged over, equally likely. */
  shares: readonly number[];
}
export const PLAIN_START: PlainNumbers = { engineSpread: 1.5, slip: 0.03, shares: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] };

/** Whether a move is evidence: today's rules (skipReason, with the crowd where there was one), and never known theory. */
export function caseCounts(m: CaseMove): boolean {
  if (m.book) return false;
  const second = m.loss.length > 1 ? [...m.loss].sort((a, b) => a - b)[1]! : null;
  const [crowd, crowdFound] = m.crowd ?? [0, 0];
  const near = m.loss.filter((l) => l <= FAIRPLAY.signals.nearPoints).length;
  return skipReason({ ply: m.ply, fen: "", move: "", best: "", loss: m.loss[m.at]!, bestExp: m.exp, near, gap: second, crowd, crowdFound, thinkMs: m.think ?? 0, away: m.away ?? 0, legal: m.legal, ...(m.recapture ? { recapture: true } : {}) }) === null;
}

/** The move's chance from a person at the game's level, and from an engine. Null: Maia hasn't priced it. */
export function moveChances(m: CaseMove, row: number, n: PlainNumbers = PLAIN_START): { person: number; engine: number } | null {
  const p = m.maia?.[row];
  if (!p) return null;
  const any = n.slip / m.legal;
  const w = m.loss.map((l) => Math.exp(-l / n.engineSpread));
  const z = w.reduce((a, b) => a + b, 0);
  return { person: (1 - n.slip) * (p[m.at]! / 10_000) + any, engine: (1 - n.slip) * (w[m.at]! / z) + any };
}

export interface PlainMove {
  game: number;
  ply: number;
  /** How much likelier an engine is to play it than the person. */
  ratio: number;
}

export interface PlainReading {
  /** Log of how much likelier the moves are with an engine on some share of them than from the person alone. */
  evidence: number;
  /** The engine share the moves point to (the average over the shares, weighted by how well each explains them). */
  share: number;
  /** Counted, priced moves read, and the games they came from. */
  moves: number;
  games: number;
  /** What each game adds at that share, and the moves that weigh most, for a person to look at. */
  byGame: { game: number; moves: number; evidence: number }[];
  top: PlainMove[];
}

/** The log of a sum of exponentials. */
export function logSumExp(xs: readonly number[]): number {
  const top = Math.max(...xs);
  return Number.isFinite(top) ? top + Math.log(xs.reduce((t, x) => t + Math.exp(x - top), 0)) : top;
}

export function gameRatios(g: CaseGame, game: number, n: PlainNumbers = PLAIN_START): PlainMove[] {
  return g.moves.flatMap((m) => {
    if (!caseCounts(m)) return [];
    const c = moveChances(m, g.own, n);
    return c ? [{ game, ply: m.ply, ratio: c.engine / c.person }] : [];
  });
}

export function plainReading(p: Pick<CasePlayer, "games">, n: PlainNumbers = PLAIN_START, keep = 10): PlainReading {
  const perGame = p.games.map((g, i) => gameRatios(g, i, n));
  const all = perGame.flat();
  const logAt = (rs: readonly PlainMove[], share: number) => rs.reduce((t, r) => t + Math.log(1 + share * (r.ratio - 1)), 0);
  const byShare = n.shares.map((s) => logAt(all, s));
  const total = logSumExp(byShare);
  const share = all.length ? byShare.reduce((t, l, i) => t + n.shares[i]! * Math.exp(l - total), 0) : 0;
  const weight = (r: PlainMove) => Math.abs(Math.log(1 + share * (r.ratio - 1)));
  return {
    evidence: total - Math.log(n.shares.length),
    share,
    moves: all.length,
    games: perGame.filter((rs) => rs.length).length,
    byGame: perGame.flatMap((rs, game) => (rs.length ? [{ game, moves: rs.length, evidence: logAt(rs, share) }] : [])),
    top: [...all].sort((a, b) => weight(b) - weight(a)).slice(0, keep),
  };
}
