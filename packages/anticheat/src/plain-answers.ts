/**
 * How fast a player answers the plainest moments of their own 1 v 1 games (Jan 1, 2027; docs/areas/fairplay.md, "Plain answers"): taking
 * back, and an only legal move. A person usually knows the move before it's their turn; somebody who passes every move through an engine by
 * hand takes their usual few seconds here too. Each answer is read against the player's own quickest ordinary moves, so a slow line, a slow
 * phone or slow hands, which delay both, drop out. Log only: nothing reads it for a level, a case or a result. Pure: no database, no clock.
 * Fitted and tested on public games: packages/sim/scripts/anticheat-decoy/fit.ts.
 */
import type { DuelGameInput, DuelMove } from "./duel-fairplay.ts";

type Speed = "bullet" | "blitz" | "rapid";
export const PLAIN = {
  /** From this ply on (an opening's moves are known by heart), and with this much on the clock (s). */
  fromPly: 12,
  clock: { bullet: 15, blitz: 45, rapid: 100 } as Record<Speed, number>,
  /** Quicker than anybody reacts: a premove, left out (ms). */
  premoveMs: 150,
  /** Their own quickest: this share of their ordinary moves (10 legal moves or more), from at least so many. */
  quickest: 0.1,
  ordinaryLegal: 10,
  minOrdinary: 30,
  /** Plain answers needed to say anything. */
  minAnswers: 10,
  /** Steps of an answer's time past their own quickest (s), and each step's ratio: how much likelier by hand (ASSUMED: 4 s in the middle)
   *  than from an honest player (315 people's public games). A long wait speaks for nobody much (0.5 at least), or waiting would be a way out. */
  steps: [0.1, 0.3, 0.6, 1, 1.5, 2.2, 3.2, 4.5, 7, 12],
  ratios: {
    bullet: [0.43, 0.45, 0.42, 0.86, 1.97, 3.22, 4.17, 3.12, 1.51, 0.5, 0.5],
    blitz: [0.36, 0.6, 0.68, 1.35, 2.15, 2.68, 2.71, 1.54, 0.53, 0.5, 0.5],
    rapid: [0.33, 1.09, 1.2, 1.89, 2.48, 2.74, 2.39, 1.1, 0.5, 0.5, 0.5],
  } as Record<Speed, readonly number[]>,
  /** One person's answers go together (a slow person is slow every time): each ratio counts as this power of itself. */
  together: 0.25,
};

/** A recapture that was the best move, or an only legal move; an ordinary move; or neither. */
export function plainKind(m: Pick<DuelMove, "recapture" | "move" | "best" | "legal">): "plain" | "ordinary" | null {
  return m.legal === 1 || (m.recapture && m.move === m.best) ? "plain" : m.recapture || m.legal < PLAIN.ordinaryLegal ? null : "ordinary";
}

const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const round2 = (x: number) => Math.round(x * 100) / 100;

/** The step an answer falls in: its time less their own quickest (ms both). */
export const plainStep = (ms: number, quickestMs: number): number => PLAIN.steps.filter((s) => (ms - quickestMs) / 1000 >= s).length;
/** Their own quickest ordinary moves (ms), or null from too few. */
export function ownQuickest(ordinary: readonly number[]): number | null {
  if (ordinary.length < PLAIN.minOrdinary) return null;
  return [...ordinary].sort((a, b) => a - b)[Math.floor((ordinary.length - 1) * PLAIN.quickest)]!;
}
/** The evidence of some answers (natural log): the average over the shares of moves somebody might pass along, as the other checks read theirs. */
export function plainEvidence(steps: readonly number[], ratios: readonly number[], together = PLAIN.together): number {
  const logs = SHARES.map((p) => steps.reduce((t, s) => t + Math.log(1 + p * (ratios[s]! ** together - 1)), 0));
  const top = Math.max(...logs);
  return top + Math.log(logs.reduce((t, x) => t + Math.exp(x - top), 0) / logs.length);
}

export interface PlainAnswers { evidence: number; games: number; moves: number; from: number; to: number; said: string }
/**
 * One player's games (each side's checked moves), read at the speed they have the most plain answers in. Null: too few to say anything.
 */
export function plainAnswers(games: readonly Pick<DuelGameInput, "at" | "moves" | "speed">[]): PlainAnswers | null {
  let best: { speed: Speed; n: number; steps: number[]; ats: number[]; middle: number; usual: number } | null = null;
  for (const speed of ["bullet", "blitz", "rapid"] as const) {
    const read = games
      .filter((g) => (g.speed ?? "blitz") === speed)
      .map((g) => ({ at: g.at, moves: g.moves.filter((m) => m.ply >= PLAIN.fromPly && m.thinkMs >= PLAIN.premoveMs && m.clockMs !== undefined && m.clockMs >= PLAIN.clock[speed] * 1000) }));
    const ordinary = read.flatMap((g) => g.moves.filter((m) => plainKind(m) === "ordinary").map((m) => m.thinkMs));
    const quickest = ownQuickest(ordinary);
    const plain = read.map((g) => ({ at: g.at, ms: g.moves.filter((m) => plainKind(m) === "plain").map((m) => m.thinkMs) })).filter((g) => g.ms.length);
    const all = plain.flatMap((g) => g.ms).sort((a, b) => a - b);
    if (quickest === null || all.length < PLAIN.minAnswers || (best && all.length <= best.n)) continue;
    best = { speed, n: all.length, steps: all.map((ms) => plainStep(ms, quickest)), ats: plain.map((g) => g.at), middle: all[all.length >> 1]!, usual: ordinary.sort((a, b) => a - b)[ordinary.length >> 1]! };
  }
  if (!best) return null;
  const s = (ms: number) => (ms / 1000).toFixed(1);
  return {
    evidence: round2(plainEvidence(best.steps, PLAIN.ratios[best.speed])),
    games: best.ats.length,
    moves: best.n,
    from: Math.min(...best.ats),
    to: Math.max(...best.ats),
    said: `${best.n} plain answers (taking back, or the only legal move) in ${best.ats.length} ${best.speed} games took them ${s(best.middle)} s in the middle, against ${s(best.usual)} s for an ordinary move.`,
  };
}
