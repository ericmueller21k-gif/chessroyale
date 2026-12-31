/**
 * The move-choice read (choice.ts): how likely a person of a rating is to choose each move of a position, how likely an engine's reader is,
 * and the evidence between the two over many games. Pure; a prototype measured beside the shipped level, not part of the game.
 *
 * A person: Maia's chances at the level, reshaped by two numbers that move with the rating: `beta` (how closely they keep to the likely
 * moves) and `kappa` (how much more a costly move is avoided than Maia says), fitted on clean real players. Everybody also has their own
 * strength against their rating (`delta`), known only as a spread (`sigma`): the evidence weighs a stronger person against an engine.
 * An engine's reader: another engine's first choice, or its second or third, by the judge's rank and loss.
 * The evidence is a Bayes factor: averages over the shares and strengths rather than the best fit, so it doesn't creep up with more games.
 */
export interface Choice {
  /** Losses (points) and Maia's chances of the judge's top moves, best first; then every other move Maia gave, at `restLoss`. */
  loss: number[];
  maia: number[];
  /** The other moves: their Maia chances one by one, and how many more legal ones share what's left. */
  rest: number[];
  tail: { n: number; p: number };
  restLoss: number;
  /** The move played: its place in `loss`, or null (outside the judge's top moves) with its Maia chance. */
  played: number | null;
  playedMaia: number;
  rating: number;
}

export interface PersonFit {
  beta: [number, number];
  kappa: [number, number];
  sigma: number;
}
const EPS = 0.002;
const CAP = 30;

/** The chance of each of the judge's top moves for a person of `rating` (their strength included), and of the move played. */
export function personChance(c: Choice, rating: number, f: PersonFit): { top: number[]; played: number } {
  const x = (rating - 1800) / 400;
  const beta = Math.max(0.2, f.beta[0] + f.beta[1] * x);
  const kappa = f.kappa[0] + f.kappa[1] * x;
  const w = (q: number, l: number) => Math.pow(q + EPS, beta) * Math.exp((-kappa * Math.min(CAP, l)) / 10);
  const top = c.loss.map((l, i) => w(c.maia[i]!, l));
  let z = top.reduce((a, b) => a + b, 0);
  for (const q of c.rest) z += w(q, c.restLoss);
  if (c.tail.n > 0) z += c.tail.n * w(c.tail.p / c.tail.n, c.restLoss);
  return { top: top.map((v) => v / z), played: (c.played === null ? w(c.playedMaia, c.restLoss) : top[c.played]!) / z };
}

/** An engine reader's choice among the judge's top moves: a weight by the judge's rank and the loss. */
export interface EngineFit {
  rank: number[];
  loss: number;
  /** The chance of a move outside the judge's top moves. */
  out: number;
}
export function engineChance(c: Choice, f: EngineFit): number {
  if (c.played === null) return f.out / Math.max(1, c.rest.length + c.tail.n);
  const w = c.loss.map((l, i) => Math.exp((f.rank[i] ?? -5) - (f.loss * Math.min(CAP, l)) / 10));
  return ((1 - f.out) * w[c.played]!) / w.reduce((a, b) => a + b, 0);
}

export interface Model {
  person: PersonFit;
  first: EngineFit;
  other: EngineFit;
}

/** What the evidence averages over: the engine's share at quiet and critical moments, how much of it is the second or third choice. */
const QUIET = [0, 0.1, 0.2, 0.35, 0.6, 0.95];
const CRIT = [0.1, 0.2, 0.35, 0.6, 0.95];
export const SHARES: { q: number; c: number; o: number }[] = QUIET.flatMap((q) => CRIT.filter((c) => c >= q).flatMap((c) => [0, 0.5, 1].map((o) => ({ q, c, o }))));
export const DELTAS = [-200, 0, 150, 300, 450, 600];

export const logSum = (xs: ArrayLike<number>): number => {
  let m = -Infinity;
  for (let i = 0; i < xs.length; i++) if (xs[i]! > m) m = xs[i]!;
  if (m === -Infinity) return m;
  let t = 0;
  for (let i = 0; i < xs.length; i++) t += Math.exp(xs[i]! - m);
  return m + Math.log(t);
};

/** The prior over a person's strength against their rating. */
export function deltaPrior(sigma: number): number[] {
  const w = DELTAS.map((d) => Math.exp(-0.5 * (d / sigma) ** 2));
  const z = w.reduce((a, b) => a + b, 0);
  return w.map((v) => Math.log(v / z));
}

/** What a read leaves out, to see what each part earns. */
export interface Parts {
  /** Count each move only as near the best, good or a mistake, as the shipped level does. */
  classes?: boolean;
  /** No second or third choice. */
  firstOnly?: boolean;
  /** Everybody exactly as strong as their rating. */
  noStrength?: boolean;
  /** The game's result too: a stronger person and an engine's reader both score past their rating, and the moves tell which. */
  results?: boolean;
}
/** What an engine's reader gains on every move, in rating points (an assumption; a share of the moves gains that share of it). */
export const GAIN = 900;
const classOf = (l: number) => (l <= 1 ? 0 : l <= 5 ? 1 : 2);

/** One game's log-likelihoods: [strength][0: the person alone, 1…: each share]. */
export function gameLikelihood(cs: readonly Choice[], m: Model, parts: Parts = {}, result: { score: number; rating: number; opp: number } | null = null): Float64Array {
  const S = SHARES.length + 1;
  const out = new Float64Array(DELTAS.length * S);
  // (By class: the chance of every move of the played one's class together.)
  const total = (c: Choice, top: number[]) => {
    const k = c.played === null ? 2 : classOf(c.loss[c.played]!);
    const inTop = top.reduce((t, p, i) => t + (classOf(c.loss[i]!) === k ? p : 0), 0);
    return k === 2 ? inTop + Math.max(0, 1 - top.reduce((a, b) => a + b, 0)) : inTop;
  };
  const engine = (c: Choice, f: EngineFit) => (parts.classes ? total(c, c.loss.map((_, i) => engineChance({ ...c, played: i }, f))) : engineChance(c, f));
  if (parts.results && result)
    DELTAS.forEach((d, i) => {
      const won = (gain: number) => {
        const e = Math.min(0.99, Math.max(0.01, 1 / (1 + 10 ** ((result.opp - result.rating - (parts.noStrength ? 0 : d) - gain) / 400))));
        return result.score * Math.log(e) + (1 - result.score) * Math.log(1 - e);
      };
      out[i * S]! += won(0);
      for (let s = 1; s < S; s++) out[i * S + s]! += won(GAIN * (0.8 * SHARES[s - 1]!.q + 0.2 * SHARES[s - 1]!.c));
    });
  for (const c of cs) {
    const e1 = engine(c, m.first);
    const e2 = parts.firstOnly ? e1 : engine(c, m.other);
    // (A critical moment: a person of their rating loses 5 points or more here at least half the time.)
    const own = personChance(c, c.rating, m.person).top;
    const crit = own.reduce((t, p, i) => t + (c.loss[i]! <= 5 ? p : 0), 0) <= 0.5;
    DELTAS.forEach((d, i) => {
      const pc = personChance(c, c.rating + (parts.noStrength ? 0 : d), m.person);
      const h = Math.max(1e-4, parts.classes ? total(c, pc.top) : pc.played);
      out[i * S]! += Math.log(h);
      for (let s = 1; s < S; s++) {
        const sh = SHARES[s - 1]!;
        const p = crit ? sh.c : sh.q;
        out[i * S + s]! += Math.log((1 - p) * h + p * ((1 - sh.o) * e1 + sh.o * e2));
      }
    });
  }
  return out;
}

/** The evidence of some games together (their likelihoods added): the engine's reader's average over the person's. */
export function evidenceOf(sum: Float64Array, prior: readonly number[]): number {
  const S = SHARES.length + 1;
  const person: number[] = [];
  const engine: number[] = [];
  const lp = -Math.log(SHARES.length);
  prior.forEach((w, i) => {
    person.push(w + sum[i * S]!);
    for (let s = 1; s < S; s++) engine.push(w + lp + sum[i * S + s]!);
  });
  return logSum(engine) - logSum(person);
}

/** The runs read after each game: every run of the newest 1 to `max` games, weighed 1 / (k (k + 1)) (a start nobody knows), as one number. */
export function careerEvidence(games: readonly Float64Array[], prior: readonly number[], max = 30): number[] {
  return games.map((_, t) => {
    const sum = new Float64Array(games[0]!.length);
    const parts: number[] = [];
    for (let k = 1; k <= Math.min(max, t + 1); k++) {
      const g = games[t - k + 1]!;
      for (let i = 0; i < sum.length; i++) sum[i]! += g[i]!;
      parts.push(evidenceOf(sum, prior) - Math.log(k * (k + 1)));
    }
    return logSum(parts);
  });
}

// ---------------- How games add up, on the shipped level's own move values ----------------

/** A counted move as the shipped level values it: the chances of the outcome played, for a person and for each kind of engine's reader. */
export interface Valued {
  /** The person's chances [near the best, good, a mistake] at the game's level, and the outcome played. */
  person: readonly [number, number, number];
  outcome: 0 | 1 | 2;
  first: number;
  other: number;
}
/** What the way of adding up reads beyond one share of every game. */
export interface Adding {
  /** People stronger than their rating, by this spread (points); 0: everybody exactly as rated. */
  sigma: number;
  /** The 2nd and 3rd choices in the same mixture as the 1st. */
  other: boolean;
  /** Help in some games and none in others. */
  some: boolean;
  /** A person may have prepared their first 4 or 8 counted moves with an engine. */
  prepared: boolean;
}
const GAMES_HELPED = [0.15, 0.35, 0.65, 1];
const PREPARED = [0, 4, 8];

/** A person's chance of the outcome at `delta` points over the level: odds moved as the shipped chances move with strength. */
export function atStrength(v: Valued, delta: number): number {
  const t = (0.33 * delta) / 400;
  const w = [v.person[0] * Math.exp(t), v.person[1], v.person[2] * Math.exp(-t)];
  return w[v.outcome]! / (w[0]! + w[1]! + w[2]!);
}

export interface GameSum {
  /** By strength: the person alone, by how many first moves they prepared; and each share of the engine's. */
  person: number[][];
  engine: number[][];
}
export function gameSum(vs: readonly Valued[], a: Adding): GameSum {
  const shares = a.other ? SHARES : SHARES.filter((s) => s.o === 0);
  const deltas = a.sigma ? DELTAS : [0];
  const out: GameSum = { person: deltas.map(() => PREPARED.map(() => 0)), engine: deltas.map(() => shares.map(() => 0)) };
  vs.forEach((v, n) => {
    const crit = v.person[2] >= 0.5;
    deltas.forEach((d, i) => {
      const h = atStrength(v, d);
      PREPARED.forEach((k, j) => (out.person[i]![j]! += Math.log(n < k ? 0.1 * h + 0.9 * v.first : h)));
      shares.forEach((s, j) => {
        const p = crit ? s.c : s.q;
        out.engine[i]![j]! += Math.log((1 - p) * h + p * ((1 - s.o) * v.first + s.o * v.other));
      });
    });
  });
  return out;
}

/** The evidence after each game: every run of the newest games as one number (as careerEvidence), added up as `a` says. */
export function addedEvidence(games: readonly GameSum[], a: Adding, max = 30): number[] {
  const prior = a.sigma ? deltaPrior(a.sigma) : [0];
  const prep = a.prepared ? [0.8, 0.1, 0.1].map(Math.log) : [0, -Infinity, -Infinity];
  const helped = a.some ? GAMES_HELPED : [1];
  return games.map((_, t) => {
    const parts: number[] = [];
    const person = prior.map(() => PREPARED.map(() => 0));
    const engine = prior.map(() => games[0]!.engine[0]!.map(() => helped.map(() => 0)));
    const cells = engine[0]!.length * helped.length;
    for (let k = 1; k <= Math.min(max, t + 1); k++) {
      const g = games[t - k + 1]!;
      prior.forEach((_, i) => {
        PREPARED.forEach((_, j) => (person[i]![j]! += g.person[i]![j]!));
        const own = g.person[i]![0]!;
        g.engine[i]!.forEach((e, s) => helped.forEach((q, h) => (engine[i]![s]![h]! += q === 1 ? e : own + Math.log(1 - q + q * Math.exp(Math.min(500, e - own))))));
      });
      const down = logSum(prior.flatMap((w, i) => prep.map((v, j) => w + v + person[i]![j]!)));
      const up = logSum(prior.flatMap((w, i) => engine[i]!.flatMap((x) => x.map((y) => w - Math.log(cells) + y))));
      parts.push(up - down - Math.log(k * (k + 1)));
    }
    return logSum(parts);
  });
}
