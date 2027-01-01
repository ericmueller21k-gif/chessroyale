/**
 * Hard finds over many games (Eric, Jan 1, 2027: somebody on a steady 20% "plays exceptionally well in 1 out of every 5 moves … especially
 * when those moves are hard to find"): the evidence that an engine plays a share of these moves, against a person who may be somewhat
 * better or worse at finding such moves than others of their level, for good. Without that second part an honest player who differs a little
 * looks more and more like an engine user with every game read. Pure; not read by any level. Measured on real people's games:
 * packages/sim/scripts/anticheat-hard-finds/.
 */
export interface FoundMove {
  /** A person of the level's chance of a near-best move here. */
  person: number;
  /** An engine user's (another engine than the judge's: not 1). */
  engine: number;
  /** The move played was near the best. */
  found: boolean;
}
/** How honest people differ: `carry`, how much of what someone is above their level on easier moves shows on the hard ones; `spread`, what differs on top (both in log odds). */
export interface HonestSpread {
  carry: number;
  spread: number;
}

const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const NODES = Array.from({ length: 11 }, (_, i) => -2.5 + i / 2);
const WEIGHT = NODES.map((x) => Math.exp((-x * x) / 2));
const logistic = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (p: number) => Math.min(0.996, Math.max(0.004, p));
const logOdds = (p: number) => Math.log(clamp(p) / (1 - clamp(p)));
/** log Σ weight · e^x, over Σ weight. */
function logMean(xs: readonly number[], weight: readonly number[]): number {
  const top = Math.max(...xs);
  return top + Math.log(xs.reduce((t, x, i) => t + weight[i]! * Math.exp(x - top), 0) / weight.reduce((a, b) => a + b, 0));
}

/** How far above their level these moves say a person is (log odds; the likeliest, pulled toward 0 by `prior`, the usual spread). */
export function levelShift(moves: readonly FoundMove[], prior = 0.35): number {
  let d = 0;
  for (let it = 0; it < 6; it++) {
    let slope = -d / prior ** 2;
    let curve = 1 / prior ** 2;
    for (const m of moves) {
      const q = logistic(logOdds(m.person) + d);
      slope += (m.found ? 1 : 0) - q;
      curve += q * (1 - q);
    }
    d += slope / curve;
  }
  return d;
}

/**
 * The natural log of how much likelier the hard positions' moves are from somebody with an engine on a share of them (10% to 100%, each as
 * likely) than from an honest person, whose own gift for hard moves is unknown in both. `easier`: their other judged moves, which say how
 * strong they are. Below 0 speaks for them.
 */
export function hardFindsEvidence(hard: readonly FoundMove[], easier: readonly FoundMove[], honest: HonestSpread): number {
  if (!hard.length) return 0;
  const middle = honest.carry * levelShift(easier);
  const alone: number[] = [];
  const helped: number[][] = SHARES.map(() => []);
  for (const node of NODES) {
    const chances = hard.map((m) => {
      const q = logistic(logOdds(m.person) + middle + honest.spread * node);
      const e = Math.max(m.engine, q);
      return m.found ? [q, e] : [1 - q, 1 - e];
    });
    alone.push(chances.reduce((t, [q]) => t + Math.log(q!), 0));
    SHARES.forEach((s, i) => helped[i]!.push(chances.reduce((t, [q, e]) => t + Math.log((1 - s) * q! + s * e!), 0)));
  }
  return logMean(helped.map((xs) => logMean(xs, WEIGHT)), SHARES.map(() => 1)) - logMean(alone, WEIGHT);
}
