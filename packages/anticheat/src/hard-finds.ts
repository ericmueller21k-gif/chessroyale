/**
 * Good moves over many games (Eric, Jan 1, 2027: somebody on a steady 20% "plays exceptionally well in 1 out of every 5 moves … especially
 * when those moves are hard to find"): the evidence that an engine plays a share of these moves, against a person who may be somewhat
 * better or worse than their level for good. Without that second part an honest player a little above their level looks more and more like
 * an engine user with every game read. A hard move found weighs most by itself: a person's chance of it is small. Pure; no level reads it.
 * Measured on real people's games: packages/sim/scripts/anticheat-hard-finds/.
 */
export interface FoundMove {
  /** A person of the level's chance of a near-best move here. */
  person: number;
  /** An engine user's (another engine than the judge's: not 1). */
  engine: number;
  /** The move played was near the best. */
  found: boolean;
}

/** How far honest people's own strength lies from their level (a spread in log odds; 217 real people over 25 games each). */
export const HONEST_SPREAD = 0.22;
/** The first ply read (move 15): before it, two memorized moves a game are enough to look like an engine. */
export const GOOD_MOVES_FROM = 28;

const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const NODES = Array.from({ length: 11 }, (_, i) => -2.5 + i / 2);
const WEIGHT = NODES.map((x) => Math.exp((-x * x) / 2));
const EVEN = SHARES.map(() => 1);
const clamp = (p: number) => Math.min(0.996, Math.max(0.004, p));
/** The log of the weighted average of e^x. */
function logMean(xs: readonly number[], weight: readonly number[]): number {
  const top = Math.max(...xs);
  return top + Math.log(xs.reduce((t, x, i) => t + weight[i]! * Math.exp(x - top), 0) / weight.reduce((a, b) => a + b, 0));
}

/**
 * The natural log of how much likelier these moves are from somebody with an engine on a share of them (10% to 100%, each as likely) than
 * from an honest person, whose own strength is unknown in both. Below 0 speaks for them.
 */
export function goodMovesEvidence(moves: readonly FoundMove[], spread = HONEST_SPREAD): number {
  if (!moves.length) return 0;
  const alone: number[] = [];
  const helped: number[][] = SHARES.map(() => []);
  for (const node of NODES) {
    let person = 0;
    const shares = SHARES.map(() => 0);
    for (const m of moves) {
      const p = clamp(m.person);
      const q = 1 / (1 + ((1 - p) / p) * Math.exp(-spread * node));
      const e = Math.max(m.engine, q);
      const [a, b] = m.found ? [q, e] : [1 - q, 1 - e];
      person += Math.log(a);
      SHARES.forEach((s, i) => (shares[i]! += Math.log((1 - s) * a + s * b)));
    }
    alone.push(person);
    shares.forEach((x, i) => helped[i]!.push(x));
  }
  return logMean(helped.map((xs) => logMean(xs, WEIGHT)), EVEN) - logMean(alone, WEIGHT);
}
