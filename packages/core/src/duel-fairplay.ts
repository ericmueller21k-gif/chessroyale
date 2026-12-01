/**
 * Ranked 1 v 1's fair play (pure; shared by the server and the simulation): each game's checked moves become signals, a player's recent
 * games a 1 v 1 suspicion score and level, and the engine server's sampling order when its budget is short. FAIRPLAY.duel has every
 * number; reports/fairplay-duel.md how they were tuned; docs/decisions/2026-12-01-duel-detection.md why.
 *
 * A 1 v 1 move is judged as the crowd's are (core/fairplay.ts): which positions count (skipReason, with no crowd: the opening, forced and
 * only moves, recaptures, positions already decided don't), how close the pick is to the engine's best, and how likely an honest player of
 * the strength shown would be to pick that close (honest chances fitted on Stockfish's limited strength and Maia's people), against an
 * engine user's. With no crowd to say how hard a position is, the engine's own numbers do: a best move whose nearest rival loses
 * `hardGap` points or more is a hard find. Evidence adds up over a player's recent games; one game (or two in a row) flags alone only when its moves both devices,
 * our residents' program or the engine server agreed on read as an engine's beyond what an honest player at their rating essentially
 * ever plays (the fast path, `fast`: Eric, Dec 1, "flagged in about 25 moves, not 10 games"). A move one device sent alone (`alone`)
 * counts toward a watch only, never a review (the review of #1120, M2).
 */
import { FAIRPLAY, RANKED_1V1 } from "./settings.ts";
import { matchPerf, nearBest, skipReason, type FairMove, type SkipReason } from "./fairplay.ts";

/** One of a player's moves in a ranked 1 v 1 game, as checked: by the judge's search on the devices, or by the engine server. */
export interface DuelMove {
  /** Plies played before it (0: White's first move). */
  ply: number;
  move: string;
  /** The check's best move, and what the pick gave away against it (points of expected score, 0-100). */
  best: string;
  loss: number;
  /** The pick's place among the moves scored (1: the best). */
  rank: number;
  /** The mover's expected score after the best move (0-1). */
  bestExp: number;
  /** Points the best move's nearest rival loses (null: only one move scored). */
  gap: number | null;
  /** Moves scored within `deep.nearBestLoss` of the best, the best included. */
  near: number;
  /** Legal moves in the position. */
  legal: number;
  /** The best move takes on the square the last move landed on. */
  recapture?: boolean;
  thinkMs: number;
  /**
   * From one device alone: the other player's, with nothing to check it (their own never scored it). Counts toward a watch only, never
   * a review, and at most `aloneCap` a game (the review of #1120, M2: an opponent's forged numbers alone must never put anyone in review).
   */
  alone?: boolean;
  /**
   * The human-move check (v2): Maia-3's chances for a person at the game's `level` (its opponent read at the same level) in this position, summed
   * over the judge's scored moves near the engine's best and good: [near the best, good] (the rest: a mistake). From our residents'
   * program; missing until it has priced the position (v1's fitted chances stand in: duelHumanClasses).
   */
  human?: readonly [number, number];
  /** Maia's chance a person at that level plays the move played (the case page's "a person finds this 3% of the time"). */
  humanPlayed?: number;
}

/**
 * Who checked a game's moves: both players' devices (each player's moves from the other's device), our residents' program (a game
 * against a resident: the resident's numbers are ours, so they count as agreed), or the engine server.
 */
export type DuelSource = "devices" | "resident" | "server";

/** One player's side of one checked game, as the score reads it. */
export interface DuelGameInput {
  /** When it ended. */
  at: number;
  moves: readonly DuelMove[];
  source: DuelSource;
  /** Their result (1, ½, 0), and their and the opponent's hidden ratings before the game (null: not known, an older game). */
  score: number | null;
  rating: number | null;
  opp: number | null;
  /** The game's id (the verdict names the games the engine server should check first: `serverFirst`). */
  id?: string;
  /** Their hidden rating's deviation before the game (null or missing: a new account's, RANKED_1V1.rating.startRd). */
  rd?: number | null;
  /**
   * Plies of theirs their own device's numbers disagreed with the other's on (two honest devices match exactly, so one of them lied:
   * the review of #1120, M1), and the opponent's id: disputes against `disputeWatch` different opponents put the account at watch.
   */
  disputed?: number;
  oppId?: string | null;
  /**
   * Plies of the opponent's their device's numbers disagreed with the opponent's own device on. A dispute proves only that one of the two
   * devices lied, so it's charged to both accounts until the engine server checks the side, then to the one it disagrees with (the delta
   * review of #1120, D1): a forger reaches `disputeWatch` first, on their victims.
   */
  caused?: number;
  /** Plies of theirs nobody has scored yet (the other device never sent them): the fast path reads what they could add. */
  missing?: number;
  /**
   * The level the human-move check reads this game against (duelAnchorLevel: who they were going in, read generously); missing for a game
   * from before it, read from its rating alone. Its moves' `human` chances are a person's at this level.
   */
  level?: number | null;
  /** Their rating `human.anchor.games` ranked games before this one (null: fewer games): the climb reads from it. */
  anchor?: number | null;
  /**
   * The level they'd be read against is past Maia's range (duelAnchor: rating + 2 settled deviations past `human.levelMax`, nothing
   * anchoring them lower), so the game is measured against a weaker person than they are: only its own bars read it (`above`: the v2
   * review's V2, the delta review, Dec 1's top players). Missing: worked out from the game's rating (duelGameAbove).
   */
  above?: boolean;
}

export type DuelSettings = typeof FAIRPLAY.duel;

/** A 1 v 1 move as the crowd's signals read it (no crowd). */
export function asFairMove(m: DuelMove): FairMove {
  return { ply: m.ply, fen: "", move: m.move, best: m.best, loss: m.loss, bestExp: m.bestExp, near: m.near, gap: m.gap, crowd: 0, crowdFound: 0, thinkMs: m.thinkMs, away: 0, legal: m.legal, ...(m.recapture ? { recapture: true } : {}) };
}

/** Why a 1 v 1 move doesn't count, or null when it does: skipReason's rules with no crowd (book, forced, decided, only, recapture). */
export const duelSkip = (m: DuelMove): SkipReason | null => skipReason(asFairMove(m));

/** A pick's outcome: 0 near the engine's best (its best, or within `deep.nearBestLoss`), 1 good (within `goodLoss`), 2 a mistake. */
export function duelOutcome(m: Pick<DuelMove, "rank" | "loss">, d: DuelSettings = FAIRPLAY.duel): 0 | 1 | 2 {
  if (nearBest(m)) return 0;
  return m.loss <= d.goodLoss ? 1 : 2;
}

/**
 * The judge's scored moves of a position by outcome, as the human-move check prices them (Maia's chances summed over each): near the
 * engine's best (within `deep.nearBestLoss` of the highest score, the best included) and good (within `goodLoss`); the rest is a mistake.
 */
export function duelScoredClasses(scores: readonly { move: string; expected: number }[], d: DuelSettings = FAIRPLAY.duel): { near: string[]; good: string[] } {
  const top = Math.max(...scores.map((x) => x.expected));
  const pts = (e: number) => Math.max(0, (top - e) * 100);
  return {
    near: scores.filter((x) => pts(x.expected) <= FAIRPLAY.deep.nearBestLoss).map((x) => x.move),
    good: scores.filter((x) => pts(x.expected) > FAIRPLAY.deep.nearBestLoss && pts(x.expected) <= d.goodLoss).map((x) => x.move),
  };
}

/** A hard position: the best move's nearest rival loses `hardGap` points or more (an only move, `signals.onlyGap`, isn't counted at all). */
export const duelHard = (m: Pick<DuelMove, "gap">, d: DuelSettings = FAIRPLAY.duel): boolean => m.gap !== null && m.gap >= d.hardGap;

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const clampP = (p: number) => Math.min(0.98, Math.max(0.02, p));

/** Position features the chances read: [1, a hard position, two or more moves near the best]. */
const features = (m: Pick<DuelMove, "gap" | "near">, d: DuelSettings): number[] => [1, duelHard(m, d) ? 1 : 0, m.near >= 2 ? 1 : 0];

/** Chances [near the best, good, a mistake] from two logistic models (near the best; near or good) over `x`. */
function chances(best: readonly number[], good: readonly number[], x: readonly number[]): [number, number, number] {
  const lin = (w: readonly number[]) => w.reduce((t, c, i) => t + c * x[i]!, 0);
  const p0 = clampP(sigmoid(lin(best)));
  const p01 = Math.max(p0 + 0.02, clampP(sigmoid(lin(good))));
  return [p0, p01 - p0, Math.max(0.01, 1 - p01)];
}

/** An honest player's chances at strength `strength` in this position: [near the best, good, a mistake] (FAIRPLAY.duel.honest). */
export function duelHonest(m: Pick<DuelMove, "gap" | "near">, strength: number, d: DuelSettings = FAIRPLAY.duel): [number, number, number] {
  const [one, hard, many] = features(m, d);
  return chances(d.honest.best, d.honest.good, [one!, (strength - 1500) / 400, hard!, many!]);
}

/** An engine user's chances in this position against the judge's search (FAIRPLAY.duel.cheat: their engine isn't ours). */
export function duelCheat(m: Pick<DuelMove, "gap" | "near">, d: DuelSettings = FAIRPLAY.duel): [number, number, number] {
  return chances(d.cheat.best, d.cheat.good, features(m, d));
}

/** The same against the engine server's full-depth check (FAIRPLAY.duel.cheatServer): a game the server checked is read with these. */
export function duelCheatServer(m: Pick<DuelMove, "gap" | "near">, d: DuelSettings = FAIRPLAY.duel): [number, number, number] {
  return chances(d.cheatServer.best, d.cheatServer.good, features(m, d));
}

/**
 * One counted move's evidence: the log-likelihood that an engine user picked it rather than an honest player of strength `strength`.
 * An engine user is near the engine's best at least as often as the honest player would be; its other chances keep their shape.
 */
export function duelMoveEvidence(m: DuelMove, strength: number, d: DuelSettings = FAIRPLAY.duel): { outcome: 0 | 1 | 2; evidence: number } {
  const outcome = duelOutcome(m, d);
  const honest = duelHonest(m, strength, d);
  const c = duelCheat(m, d);
  const q0 = Math.max(c[0], honest[0]);
  const rest = c[1] + c[2];
  const cheat = [q0, (c[1] * (1 - q0)) / rest, (c[2] * (1 - q0)) / rest];
  return { outcome, evidence: Math.log(cheat[outcome]! / honest[outcome]!) };
}

/** The game strength an honest player shows at a 1 v 1 hidden rating (FAIRPLAY.duel.expect), and the rating a strength points to. */
export const duelExpected = (rating: number, d: DuelSettings = FAIRPLAY.duel): number => d.expect.at1500 + (d.expect.per100 * (rating - 1500)) / 100;
export const duelRatingFor = (perf: number, d: DuelSettings = FAIRPLAY.duel): number => 1500 + ((perf - d.expect.at1500) * 100) / d.expect.per100;

// ---------------- The human-move check (v2) ----------------

/**
 * The level the human-move check reads a game against (FAIRPLAY.duel.human.anchor; Eric, Dec 1: "what if somebody ... slowly cheats up to
 * 2,000?"): who they were going in, read generously. The lower of the top of their rating now (rating + `rdTimes` deviations, as v1's
 * fast path: a new account's 1500 ± 350 reads as 2200) and the top of their rating `anchor.games` ranked games before (`then`, with its
 * own deviation then) plus `anchor.growth` (what a person improves in that many games). With fewer games, the top of their rating now
 * alone. Between `levelMin` and `levelMax`. A real player improves slowly, so the lower one is never far below them; a climb built on the
 * engine stays far above the player they were.
 */
export function duelAnchorLevel(now: { r: number; rd: number }, then: { r: number; rd: number } | null, d: DuelSettings = FAIRPLAY.duel, floor: number | null = null): number {
  return duelAnchor(now, then, d, floor).level;
}

/**
 * duelAnchorLevel's level, and whether it's past Maia's range (`above`, the v2 review's V2: a game read against a weaker person than they
 * are has its own bars: `above`). `above` reads the level with a settled deviation (RANKED_1V1.rating.minRd): a new account
 * seeded high from other modes has a wide one, which would put it past the range from its first game and out of a review's reach (the
 * delta review's N1); its level keeps the wide one. `floor` (the v2 review's S2): after a person's decision, the top of their rating then
 * (rating + `rdTimes` deviations at the decision); the level is never below it, nor is the floor ever above the top of their rating now
 * (N4: a player who dropped since isn't read as the stronger player they were), so a cleared improver isn't read as who they were before.
 */
export function duelAnchor(now: { r: number; rd: number }, then: { r: number; rd: number } | null, d: DuelSettings = FAIRPLAY.duel, floor: number | null = null): { level: number; above: boolean } {
  const a = d.human.anchor;
  const raw = (rd: number) => {
    const top = now.r + a.rdTimes * rd;
    const was = then ? then.r + a.rdTimes * then.rd + a.growth : top;
    return Math.max(Math.min(top, was), Math.min(top, floor ?? -Infinity));
  };
  return { level: Math.round(clamp(raw(now.rd), d.human.levelMin, d.human.levelMax)), above: raw(Math.min(now.rd, RANKED_1V1.rating.minRd)) > d.human.levelMax };
}

/** A game's level: the one stored with it, else its rating's alone (a game from before the human-move check). */
export function duelGameLevel(g: Pick<DuelGameInput, "level" | "rating" | "rd">, d: DuelSettings = FAIRPLAY.duel): number {
  if (typeof g.level === "number") return g.level;
  const r = RANKED_1V1.rating;
  return duelAnchorLevel({ r: g.rating ?? r.start, rd: g.rd ?? r.startRd }, null, d);
}

/** Whether a game is read past Maia's range (V2; N1: with a settled deviation): the one stored with it, else from its rating alone. */
export function duelGameAbove(g: Pick<DuelGameInput, "above" | "level" | "rating" | "rd">, d: DuelSettings = FAIRPLAY.duel): boolean {
  if (typeof g.above === "boolean") return g.above;
  if (typeof g.level === "number") return false;
  const r = RANKED_1V1.rating;
  return duelAnchor({ r: g.rating ?? r.start, rd: g.rd ?? r.startRd }, null, d).above;
}

/**
 * The game's level is anchored below who they are now (the v2 review's S5): lower than the top of their rating before it (rating +
 * `rdTimes` deviations, within Maia's range), because their rating `anchor.games` games before held it down. The anchor already reads
 * the climb, so the climb's rise points and the results it brought add nothing beside it, and the game counts toward a watch only (the
 * director's call, Dec 1: an honest improver's rating trails them, and the anchor reads them further below who they are now).
 */
export function duelGameAnchored(g: Pick<DuelGameInput, "level" | "rating" | "rd">, d: DuelSettings = FAIRPLAY.duel): boolean {
  if (typeof g.level !== "number" || g.rating === null) return false;
  // (Read with a settled deviation, as N1 reads `above`: a deviation widened by a break stays wide for games after the first back, and
  // with it every one read as anchored put an engine user out of a review's reach. The final delta review's B1, Dec 1.)
  const top = g.rating + d.human.anchor.rdTimes * Math.min(g.rd ?? RANKED_1V1.rating.startRd, RANKED_1V1.rating.minRd);
  return g.level < clamp(top, d.human.levelMin, d.human.levelMax) - 0.5;
}

/**
 * A person's chances at `level` in this position: [near the engine's best, good, a mistake]. Maia-3's (`human`, from our residents'
 * program) when it has priced the position, `human.blend` of them v1's fitted chances at the strength the level shows (duelHonest at
 * duelExpected: people who play less like Maia's than the average person at their level); v1's alone until it has. Each at least
 * `human.floor` (Maia isn't every person: one move a model calls rare never carries a flag alone).
 */
export function duelHumanClasses(m: Pick<DuelMove, "gap" | "near" | "human">, level: number, d: DuelSettings = FAIRPLAY.duel): [number, number, number] {
  const fit = duelHonest(m, duelExpected(level, d), d);
  const w = d.human.blend;
  const raw: [number, number, number] = m.human ? [0, 1, 2].map((i) => (1 - w) * (i === 2 ? Math.max(0, 1 - m.human![0] - m.human![1]) : m.human![i]!) + w * fit[i]!) as [number, number, number] : fit;
  const f = raw.map((x) => Math.max(d.human.floor, x));
  const z = f[0]! + f[1]! + f[2]!;
  return [f[0]! / z, f[1]! / z, f[2]! / z];
}

/** One counted move as the human-move check reads it. */
export interface DuelRatio {
  outcome: 0 | 1 | 2;
  /** How much likelier an engine user is to play a move of this outcome here than a person at the level (the likelihood ratio). */
  ratio: number;
  /** A critical moment: a person at the level makes a mistake here at least `human.critMistake` of the time (the engine is switched on here). */
  crit: boolean;
  /** Near the engine's best where a person at the level finds that at most `human.findMax` of the time ("a move no person finds"). */
  find: boolean;
  /** Maia's chances were known (else v1's fitted chances stood in). */
  priced: boolean;
  alone: boolean;
  /** From a game read past Maia's range (duelGameAbove): only its own bars read it (`above`; V2). */
  above: boolean;
  /** From a game the engine server checked (read with `cheatServer`). */
  server: boolean;
  /** From a game anchored below who they are now (duelGameAnchored): toward a watch only (the director's call, Dec 1). */
  anchored: boolean;
}

/**
 * One counted move against a person at `level`: its outcome, the engine user's chance of it over the person's (an engine user is near the
 * engine's best at least as often as the person; its other chances keep their shape: duelCheat, or duelCheatServer when the engine server
 * checked it), and whether it's a critical moment.
 */
export function duelMoveRatio(m: DuelMove, level: number, d: DuelSettings = FAIRPLAY.duel, server = false): DuelRatio {
  const outcome = duelOutcome(m, d);
  const h = duelHumanClasses(m, level, d);
  const c = server ? duelCheatServer(m, d) : duelCheat(m, d);
  const q0 = Math.max(c[0], h[0]);
  const rest = c[1] + c[2];
  const e = [q0, (c[1] * (1 - q0)) / rest, (c[2] * (1 - q0)) / rest];
  return { outcome, ratio: e[outcome]! / h[outcome]!, crit: h[2] >= d.human.critMistake, find: outcome === 0 && h[0] <= d.human.findMax, priced: !!m.human, alone: !!m.alone, above: false, anchored: false, server };
}

/**
 * The mixture's evidence over some moves' ratios: the most, over an engine share p from 0 to 1, of Σ log(1 + p (ratio − 1)): the
 * log-likelihood that a share p of the moves came from an engine and the rest from the person, against all of them the person's. Concave
 * in p, so one maximum (safeguarded Newton). 0 at p = 0: a person's moves never make it negative.
 */
export function mixtureFit(ratios: readonly number[]): { evidence: number; p: number } {
  let d0 = 0;
  let d1 = 0;
  for (const r of ratios) {
    d0 += r - 1;
    d1 += 1 - 1 / r;
  }
  if (!ratios.length || d0 <= 0) return { evidence: 0, p: 0 };
  let p = 1;
  if (d1 < 0) {
    let lo = 0;
    let hi = 1;
    p = 0.5;
    for (let it = 0; it < 40; it++) {
      let g = 0;
      let h = 0;
      for (const r of ratios) {
        const x = (r - 1) / (1 + p * (r - 1));
        g += x;
        h -= x * x;
      }
      if (g > 0) lo = p;
      else hi = p;
      const next = h < 0 ? p - g / h : (lo + hi) / 2;
      const p2 = next > lo && next < hi ? next : (lo + hi) / 2;
      if (Math.abs(p2 - p) < 1e-7) {
        p = p2;
        break;
      }
      p = p2;
    }
  }
  let evidence = 0;
  for (const r of ratios) evidence += Math.log(1 + p * (r - 1));
  return { evidence: Math.max(0, evidence), p };
}

/** The mixture over some moves: critical moments and the rest each with their own engine share (selective use is modeled, not diluted). */
export interface DuelMixture {
  evidence: number;
  /** The engine share over every move (one p), and at the critical moments alone. */
  p: number;
  pCrit: number;
  moves: number;
  crit: number;
  finds: number;
}

/** The human-move check's evidence over some moves: the critical moments' mixture plus the rest's, and the engine shares it reads. */
export function duelMixture(rs: readonly DuelRatio[]): DuelMixture {
  const crit = rs.filter((r) => r.crit).map((r) => r.ratio);
  const quiet = rs.filter((r) => !r.crit).map((r) => r.ratio);
  const c = mixtureFit(crit);
  const q = mixtureFit(quiet);
  return { evidence: round2(c.evidence + q.evidence), p: round2(mixtureFit(rs.map((r) => r.ratio)).p), pCrit: round2(c.p), moves: rs.length, crit: crit.length, finds: rs.filter((r) => r.find).length };
}

/**
 * A game's counted moves as the human-move check reads them (duelMoveRatio at the game's level): only those Maia has priced (our residents'
 * program does within minutes; until then a move is left out, as a ply nobody scored is: the bars were set on Maia's chances).
 */
export function duelRatios(g: DuelGameRead, d: DuelSettings = FAIRPLAY.duel): DuelRatio[] {
  const level = duelGameLevel(g, d);
  const above = duelGameAbove(g, d);
  const anchored = duelGameAnchored(g, d);
  const server = g.source === "server";
  return countedMoves(g)
    .filter((m) => m.human)
    .map((m) => ({ ...duelMoveRatio(m, level, d, server), above, anchored }));
}

/** What reading a game's moves needs: its moves, level, rating, and whether it's past the range or the engine server checked it. */
export type DuelGameRead = Pick<DuelGameInput, "moves" | "level" | "rating" | "rd" | "above"> & { source?: DuelSource };

/** What a review over the games reads: agreed moves (not one device's alone) of games within Maia's range (V2), not anchored (Dec 1). */
const reviewable = (r: DuelRatio) => !r.alone && !r.above && !r.anchored;

/** One player's side of one game, summed up. */
export interface DuelGameSignals {
  /** Moves checked, and those that count (duelSkip); of those, the ones both devices, a resident's program or the server agreed on. */
  moves: number;
  counted: number;
  verifiedCounted: number;
  /** Counted moves Maia has priced (the human-move check reads only these). */
  priced: number;
  /** The engine rating over counted moves (core's matchPerf; null with none), and their average loss. */
  perf: number | null;
  avgLoss: number | null;
  /** Counted picks near the engine's best, good, mistakes. */
  best: number;
  good: number;
  mistakes: number;
  /** Hard positions (counted) and the engine's best found in them. */
  hard: number;
  hardFinds: number;
  /** Critical moments, and moves near the engine's best a person at the level almost never finds. */
  crit: number;
  finds: number;
  /**
   * The human-move check's evidence over the priced moves: all of them (a single device's adding at most `aloneCap`: a watch reads it),
   * and the verified ones alone (a review over the games reads only that; none in a game read past Maia's range or anchored); the engine
   * share it reads, and the level it's measured against.
   */
  evidence: number;
  verified: number;
  p: number;
  level: number;
}

/** A game's counted moves (duelSkip), all of them or only the verified ones. */
const countedMoves = (g: Pick<DuelGameInput, "moves">, verifiedOnly = false): DuelMove[] => g.moves.filter((m) => duelSkip(m) === null && !(verifiedOnly && m.alone));
const countedLosses = (g: Pick<DuelGameInput, "moves">, verifiedOnly = false): number[] => countedMoves(g, verifiedOnly).map((m) => m.loss);

/**
 * v1's strength each game was measured against (kept for the simulation's fits): the higher of what the rating shows and the strength of
 * the player's other games, never above `strengthCap`.
 */
export function duelStrengths(games: readonly Pick<DuelGameInput, "moves" | "rating">[], d: DuelSettings = FAIRPLAY.duel): number[] {
  const losses = games.map((g) => countedLosses(g));
  return games.map((g, i) => {
    const others = losses.flatMap((l, j) => (j === i ? [] : l));
    const perf = matchPerf(others);
    const ref = duelExpected(g.rating ?? 1500, d);
    return Math.round(Math.min(d.strengthCap, Math.max(ref, perf ?? ref)));
  });
}

/**
 * Evidence over some games' ratios: over what a review reads (`verified`: agreed moves, within Maia's range, not anchored), and over all of
 * them (a watch) with a single device's moves adding at most `aloneCap` a game.
 */
function evidenceOf(games: readonly DuelRatio[][], d: DuelSettings): { all: DuelMixture; verified: DuelMixture; evidence: number } {
  const verified = duelMixture(games.flatMap((rs) => rs.filter(reviewable)));
  const all = duelMixture(games.flat());
  const watchOnly = games.some((rs) => rs.some((r) => !r.alone && !reviewable(r)));
  const agreed = watchOnly ? duelMixture(games.flatMap((rs) => rs.filter((r) => !r.alone))) : verified;
  const withAlone = games.filter((rs) => rs.some((r) => r.alone)).length;
  return { all, verified, evidence: round2(Math.min(all.evidence, agreed.evidence + d.aloneCap * withAlone)) };
}

/** A game's signals, its evidence measured against the game's level (duelGameLevel). */
export function duelGameSignals(g: DuelGameRead, d: DuelSettings = FAIRPLAY.duel): DuelGameSignals {
  const counted = countedMoves(g);
  const losses = counted.map((m) => m.loss);
  const level = duelGameLevel(g, d);
  const out = { best: 0, good: 0, mistakes: 0, hard: 0, hardFinds: 0 };
  for (const m of counted) {
    const o = duelOutcome(m, d);
    if (o === 0) out.best++;
    else if (o === 1) out.good++;
    else out.mistakes++;
    if (duelHard(m, d)) {
      out.hard++;
      if (o === 0) out.hardFinds++;
    }
  }
  const rs = duelRatios(g, d);
  const e = evidenceOf([rs], d);
  return {
    moves: g.moves.length,
    counted: counted.length,
    verifiedCounted: counted.filter((m) => !m.alone).length,
    priced: rs.length,
    perf: matchPerf(losses),
    avgLoss: losses.length ? round2(losses.reduce((a, b) => a + b, 0) / losses.length) : null,
    ...out,
    crit: e.all.crit,
    finds: e.all.finds,
    evidence: e.evidence,
    verified: e.verified.evidence,
    p: e.all.p,
    level,
  };
}

/** The fast path's read of one game: its evidence over verified moves and over every known move, and what its unscored plies could add. */
export interface DuelFastGame {
  /** Evidence and counted moves, verified only, at `fast.one` (none when the game is read past Maia's range or anchored). */
  evidence: number;
  counted: number;
  /**
   * The game is read past Maia's range (V2: only its own bars, `above`), or anchored below who they are now (a watch from `fast.one`), and
   * its agreed moves' evidence and count.
   */
  above: boolean;
  anchored: boolean;
  agreed: number;
  agreedCounted: number;
  /** Over every move known (a single device's too), and that scaled up over the plies nobody scored yet (`missing`). */
  known: number;
  knownCounted: number;
  projected: number;
  /** The level it's measured against, and the engine share it reads. */
  level: number;
  p: number;
}

/** One game as the fast path reads it: the human-move check against the game's level (who they were going in). */
export function duelFastGame(g: DuelGameRead & Pick<DuelGameInput, "missing">, d: DuelSettings = FAIRPLAY.duel): DuelFastGame {
  const rs = duelRatios(g, d);
  const above = duelGameAbove(g, d);
  const anchored = duelGameAnchored(g, d);
  const a = duelMixture(rs.filter((r) => !r.alone));
  const v = above || anchored ? duelMixture([]) : a;
  const k = duelMixture(rs);
  const missing = g.missing ?? 0;
  const scale = g.moves.length ? (g.moves.length + missing) / g.moves.length : 1;
  return { evidence: v.evidence, counted: v.moves, above, anchored, agreed: a.evidence, agreedCounted: a.moves, known: k.evidence, knownCounted: k.moves, projected: round2(k.evidence * scale), level: duelGameLevel(g, d), p: a.p };
}

export type DuelLevel = "none" | "watch" | "review";

/** What a player's recent 1 v 1 games say: the level, the score and its parts, the signals behind them (the review page shows them all). */
export interface DuelVerdict {
  level: DuelLevel;
  score: number;
  reasons: string[];
  signals: {
    /** Games read (the window), and those with `minCounted` counted moves or more. */
    games: number;
    solid: number;
    counted: number;
    /**
     * The human-move check's evidence: the strongest run of the newest games (`runGames` of them, at least `minRun` or all there are),
     * over every move (a single device's adding at most `aloneCap` a game) and over the moves both devices, a resident's program or the
     * server agreed on (`verified`: a review reads only that).
     */
    evidence: number;
    verified: number;
    runGames: number;
    /** The engine share that run reads (over every move, and at the critical moments), and its critical moments. */
    p: number;
    pCrit: number;
    crit: number;
    /** Counted moves near the engine's best a person at their level almost never finds (`human.findMax`), and moves Maia priced. */
    finds: number;
    priced: number;
    /** The level the newest game was measured against (who they were going in). */
    level: number | null;
    /** Strength over all counted moves of the window, and what their rating shows (`duelExpected`). */
    perf: number | null;
    expected: number | null;
    /** Picks near the engine's best, of counted; hard positions and the best found in them. */
    best: number;
    hard: number;
    hardFinds: number;
    /** Results: games with ratings, points scored and expected (Elo from the hidden ratings before each game), and the z-score. */
    rated: number;
    points: number;
    expectedPoints: number;
    z: number | null;
    /**
     * The climb: their rating `human.anchor.games` games before the newest (`from`) and now (`to`), and how much of it is past what a
     * person improves (`unexplained`: the climb less `anchor.growth`, while their moves read as the player they were with part of them an
     * engine's).
     */
    from: number | null;
    to: number | null;
    unexplained: number | null;
    /** Games the engine server checked (the rest: the devices or a resident's program). */
    server: number;
    /**
     * Games read past Maia's range (V2: only their own bars, `above`), games anchored below who they are now (toward a watch only: the
     * director's call, Dec 1), and whether the newest is anchored (S5: no rise or results points).
     */
    above: number;
    anchoredGames: number;
    anchored: boolean;
    /**
     * The fast path: the strongest single game (or the newest two in a row) on verified moves, its evidence against the bar, the counted
     * moves, the level measured against and the engine share (null: no game with `fast.minCounted` verified counted moves).
     */
    fast: { evidence: number; bar: number; counted: number; games: 1 | 2; level: number; p: number } | null;
    /**
     * Past Maia's range (`above`): the strongest run of their newest games there against its review bar (the engine server's when it
     * checked every game of the run), the games and agreed counted moves, the engine share, and whether the server checked them all
     * (null: no run with `fast.minCounted` agreed counted moves).
     */
    aboveRun: { evidence: number; bar: number; watch: number | null; games: number; counted: number; server: boolean; p: number } | null;
    /** Different opponents in whose games the two devices disputed each other's numbers, still charged to this player (M1; D1). */
    disputes: number;
    /**
     * The look-back (`human.back`): their kept games before the window, measured against who they were before them (`evidence`), and what
     * that adds over the same games against their own levels (`climb`: the climb's own evidence); null: not asked or not priced yet.
     */
    back: { games: number; counted: number; evidence: number; climb: number; p: number; level: number; from: number | null; to: number | null } | null;
  };
  parts: { evidence: number; accuracy: number; results: number; rise: number };
  /**
   * Games (their `id`) the engine server should check first (tier 0): their moves one device sent alone, or never scored, could carry a
   * flag the verified moves don't yet (the fast path's bar crossed on them, or a watch or review read from them).
   */
  serverFirst: string[];
  /**
   * Games past Maia's range (their `id`) the engine server should check at full depth first (tier 0): at watch on games there, the newest
   * `above.serverGames` of them it hasn't checked, so its check (`above.server`) can make the review the devices' numbers can't.
   */
  deepFirst: string[];
}

const elo = (me: number, opp: number) => 1 / (1 + 10 ** ((opp - me) / 400));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * The look-back's games (FAIRPLAY.duel.human.back): their kept games before the window, priced against who they were before them (`games`:
 * each game's `level` that one, its moves' `human` Maia's chances there) and the same games as they were checked (`own`: their own levels).
 */
export interface DuelBack {
  games: readonly DuelGameInput[];
  own: readonly DuelGameInput[];
}

/** The strongest run of the newest games (the newest `minRun` or more), each run's evidence worked out over its moves together. */
function strongestRun(games: readonly DuelRatio[][], d: DuelSettings): { e: ReturnType<typeof evidenceOf>; games: number; ver: DuelMixture } {
  let best: ReturnType<typeof evidenceOf> | null = null;
  let bestGames = 0;
  let ver: DuelMixture | null = null;
  const from = Math.min(d.minRun, games.length);
  for (let k = Math.max(1, from); k <= games.length; k++) {
    const e = evidenceOf(games.slice(0, k), d);
    if (!best || e.evidence > best.evidence) {
      best = e;
      bestGames = k;
    }
    if (!ver || e.verified.evidence > ver.evidence) ver = e.verified;
  }
  const none = evidenceOf([], d);
  return { e: best ?? none, games: bestGames, ver: ver ?? none.verified };
}

/**
 * A player's 1 v 1 level from their checked games (any order; only `at` within `windowDays`, at most `windowGames` of the newest).
 * `rating`: their hidden rating now (null: unknown). Every counted move is read by the human-move check: how much likelier an engine user
 * is to play it than a person at the game's level (who they were going in: duelAnchorLevel), as a mixture (a share of the moves an
 * engine's, critical moments with their own share). Three ways to a flag:
 *   - **Over the games:** the evidence of the strongest run of the newest games; accuracy, results and a climb past what a person
 *     improves add points toward a watch; a review rests on the evidence's points alone (the director's call, Dec 1: honest improvers and
 *     returning players), with `levels.evidenceMin` evidence. Nothing with fewer than `minGames` solid games (`minCounted` counted moves
 *     or more each).
 *   - **The fast path** (`fast`): one game with `fast.one` evidence or more over `fast.minCounted` verified counted moves, or the newest
 *     two in a row with `fast.two`.
 *   - **The look-back** (`back`, the server's on a watch or review: their kept games before the window, measured against who they were
 *     before them): `human.back.evidence` or more on verified moves keeps a watch and goes on the case page, never a review on its own
 *     (the v2 review's V1); nor do the climb's rise points count toward a review.
 * A game anchored below who they are now counts toward a watch only (Dec 1), and when the newest is, the climb's rise points and results
 * add nothing (S5). A game read past Maia's range (`above`, V2) counts only toward its own bars: the newest such games in a row, their agreed
 * moves together, against `above.review` (`above.server` when the engine server checked each of them) and `above.watch`; at watch there,
 * the newest of them go to the engine server first (`deepFirst`). Never the games' bars: measured against a weaker person than they are,
 * honest players' evidence there grows with their games.
 * A review reads only verified moves (both devices agreed, a resident's program or the engine server); every move a single device sent
 * counts toward a watch (at most `aloneCap` a game), and the games whose unverified moves would carry more go to the server first.
 * Disputes against `disputeWatch` different opponents: a watch.
 */
export function duelLevel(games: readonly DuelGameInput[], rating: number | null, now: number, d: DuelSettings = FAIRPLAY.duel, back: DuelBack | null = null): DuelVerdict {
  const recent = games
    .filter((g) => g.at > now - d.windowDays * 86_400_000 && g.at <= now)
    .sort((a, b) => b.at - a.at)
    .slice(0, d.windowGames);
  const ratios = recent.map((g) => duelRatios(g, d));
  // (The games' bars never read a game past Maia's range: its own bars are one game's, below. V2, the delta review's §2.)
  const inRange = ratios.map((rs) => rs.filter((r) => !r.above));
  // (Solid: a game with `minCounted` priced counted moves or more.)
  const solid = inRange.filter((rs) => rs.length >= d.minCounted).length;
  const solidVerified = ratios.filter((rs) => rs.filter(reviewable).length >= d.minCounted).length;
  // The evidence: the strongest run of the newest games, so an account that starts copying an engine is read from when it started, not
  // held back by the honest games before (a change, as CUSUM finds one). Over every move (a watch), and verified moves only (a review).
  const run = strongestRun(inRange, d);
  const allEv = run.e.evidence;
  const verEv = run.ver.evidence;
  const losses = recent.flatMap((g) => countedLosses(g));
  const perf = matchPerf(losses);
  const perfVerified = matchPerf(recent.flatMap((g) => countedLosses(g, true)));
  const ratings = recent.map((g) => g.rating).filter((r): r is number => r !== null);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : rating;
  const expected = avgRating === null ? null : Math.round(duelExpected(avgRating, d));
  // Results against the hidden ratings before each game (Elo's expected score).
  const rated = recent.filter((g) => g.score !== null && g.rating !== null && g.opp !== null);
  const points = rated.reduce((t, g) => t + g.score!, 0);
  const expectedPoints = rated.reduce((t, g) => t + elo(g.rating!, g.opp!), 0);
  const variance = rated.reduce((t, g) => t + elo(g.rating!, g.opp!) * (1 - elo(g.rating!, g.opp!)), 0);
  const z = rated.length >= d.minGames && variance > 0 ? round2((points - expectedPoints) / Math.sqrt(variance)) : null;
  // The climb: from their rating `anchor.games` games before the newest to now, past what a person improves, while their moves read as
  // the player they were with part of them an engine's (the run's engine share).
  const from = recent[0]?.anchor ?? null;
  const to = rating;
  const h = d.human;
  const unexplained = from !== null && to !== null ? Math.round(to - from - h.anchor.growth) : null;
  // (The newest game read below who they are now, held down by their rating `anchor.games` games before: the anchor already reads the
  // climb, so its rise points and the results it brought add nothing: the v2 review's S5.)
  const anchored = recent.length ? duelGameAnchored(recent[0]!, d) : false;
  const sc = d.score;
  const partsOf = (evidence: number, p: number | null) => ({
    evidence: clamp(evidence * sc.evidencePer, 0, sc.evidenceMax),
    accuracy: p !== null && expected !== null && p - expected >= sc.accFrom ? clamp(1 + (p - expected - sc.accFrom) / sc.accPer, 0, sc.accMax) : 0,
    results: !anchored && z !== null && z >= sc.zFrom ? clamp(1 + (z - sc.zFrom) * sc.zPer, 0, sc.zMax) : 0,
    // (Only beside evidence: their moves read as the player they were with part of them an engine's.)
    rise: !anchored && unexplained !== null && unexplained >= h.climb.from && evidence >= h.climb.evidence ? clamp(1 + (unexplained - h.climb.from) / h.climb.per, 0, h.climb.max) : 0,
  });
  const total = (p: ReturnType<typeof partsOf>) => round2(p.evidence + p.accuracy + p.results + p.rise);
  const parts = partsOf(allEv, perf);
  const score = total(parts);
  const pv = partsOf(verEv, perfVerified);
  const scoreVerified = total(pv);
  // (A review rests on the move evidence alone: accuracy, results and the climb raise a watch, for a person to weigh. The v2 review's V1
  // for the climb; the director's call, Dec 1, for accuracy and results: honest improvers and returning players win and play above their
  // rating too.)
  const scoreReview = round2(pv.evidence);
  // The fast path: each game alone, and each two in a row (newest first), on verified moves; on every known move for the server's order.
  const f = d.fast;
  const fg = recent.map((g) => duelFastGame(g, d));
  type Hit = { evidence: number; bar: number; counted: number; games: 1 | 2; level: number; p: number; at: number[] };
  let fast: Hit | null = null;
  let fastCross = false;
  // (Over `fast.one` on the agreed moves of an anchored game, or `fast.two` over two in a row within the range with an anchored one: a
  // watch.)
  let fastWatch = false;
  const pending = new Set<number>();
  // (A game whose moves count toward a review beside another's: within Maia's range, not anchored. One game's review bar: `fast.one`
  // there, `above.review`'s one game past the range, none when anchored.)
  const A = d.above;
  const barOf = (table: readonly (readonly [number, number])[], k: number) => table.find(([n]) => n === k)?.[1] ?? Infinity;
  const joins = (i: number) => !fg[i]!.above && !fg[i]!.anchored;
  const bar1 = (i: number) => (fg[i]!.anchored ? Infinity : fg[i]!.above ? barOf(A.review, 1) : f.one);
  const unverified = (i: number) => (recent[i]!.missing ?? 0) > 0 || recent[i]!.moves.some((m) => m.alone);
  const knownOf = (i: number) => ({ ev: Math.max(fg[i]!.known, fg[i]!.projected), n: fg[i]!.knownCounted + (recent[i]!.missing ?? 0) });
  for (let i = 0; i < fg.length; i++) {
    const one = fg[i]!;
    const pair = i + 1 < fg.length ? fg[i + 1]! : null;
    const tries: Hit[] = [];
    if (one.counted >= f.minCounted) tries.push({ evidence: one.evidence, bar: f.one, counted: one.counted, games: 1, level: one.level, p: one.p, at: [i] });
    if (pair && one.counted + pair.counted >= f.minCounted) {
      const both = duelMixture([...ratios[i]!, ...ratios[i + 1]!].filter(reviewable));
      tries.push({ evidence: both.evidence, bar: f.two, counted: one.counted + pair.counted, games: 2, level: Math.max(one.level, pair.level), p: both.p, at: [i, i + 1] });
    }
    if (one.anchored && one.agreedCounted >= f.minCounted && one.agreed >= f.one) fastWatch = true;
    if (pair && !one.above && !pair.above && (one.anchored || pair.anchored) && one.agreedCounted + pair.agreedCounted >= f.minCounted && duelMixture([...ratios[i]!, ...ratios[i + 1]!].filter((r) => !r.alone)).evidence >= f.two) fastWatch = true;
    for (const t of tries) {
      const cross = t.evidence >= t.bar;
      if (cross && !fastCross) fast = t;
      else if (!fastCross && (!fast || t.evidence - t.bar > fast.evidence - fast.bar)) fast = t;
      fastCross ||= cross;
    }
    // (Would cross on every move known, or with what its unscored plies could add: the server checks it first. Never for an anchored
    // game, which can't review: the server checking it first would add nothing.)
    const k1 = knownOf(i);
    const crossed1 = tries.some((t) => t.games === 1 && t.evidence >= t.bar) || (one.above && one.agreedCounted >= f.minCounted && one.agreed >= bar1(i));
    if (unverified(i) && !crossed1 && k1.n >= f.minCounted && k1.ev >= bar1(i)) pending.add(i);
    if (pair && joins(i) && joins(i + 1) && (unverified(i) || unverified(i + 1))) {
      const k2 = knownOf(i + 1);
      const crossed2 = tries.some((t) => t.games === 2 && t.evidence >= t.bar);
      if (!crossed2 && k1.n + k2.n >= f.minCounted && k1.ev + k2.ev >= f.two) for (const j of [i, i + 1]) if (unverified(j)) pending.add(j);
    }
  }
  // Past Maia's range: the newest games there in a row (1, 2, 3, ... of them, each run of the window's), their agreed moves together,
  // against `above.review`, `above.server` when the engine server checked every game of the run, and `above.watch` (Dec 1: measured
  // against a weaker person than they are, an honest player's evidence there grows with their games, so each run length has its own bar).
  // (Solid games only, `minCounted` agreed moves or more: a short game between two others is passed over, never a break in the run.)
  const agreedOf = (i: number) => ratios[i]!.filter((r) => !r.alone);
  const aboveAt = recent.map((_, i) => i).filter((i) => fg[i]!.above && agreedOf(i).length >= d.minCounted);
  type Run = { evidence: number; bar: number; watch: number | null; games: number; counted: number; server: boolean; p: number; at: number[] };
  let aboveRun: Run | null = null;
  let aboveReview = false;
  let aboveWatch = false;
  const runLengths = [...new Set([...A.review, ...A.server, ...A.watch].map(([k]) => k))].sort((a, b) => a - b);
  for (const k of runLengths) {
    for (let s0 = 0; s0 + k <= aboveAt.length; s0++) {
      const at = aboveAt.slice(s0, s0 + k);
      // (`fast.minCounted` agreed moves in all, as one game's.)
      const rs = at.flatMap(agreedOf);
      if (rs.length < f.minCounted) continue;
      const m = duelMixture(rs);
      const server = at.every((i) => recent[i]!.source === "server");
      const bar = Math.min(barOf(A.review, k), server ? barOf(A.server, k) : Infinity);
      const watch = barOf(A.watch, k);
      const run: Run = { evidence: m.evidence, bar, watch: Number.isFinite(watch) ? watch : null, games: k, counted: rs.length, server, p: m.p, at };
      const cross = m.evidence >= bar;
      if (cross && !aboveReview) aboveRun = run;
      else if (!aboveReview && Number.isFinite(bar) && (!aboveRun || m.evidence - bar > aboveRun.evidence - aboveRun.bar)) aboveRun = run;
      aboveReview ||= cross;
      aboveWatch ||= m.evidence >= watch;
    }
  }
  // The look-back: the kept games before the window, against who they were before them (the server's, once they're at watch or review),
  // less the same games against their own levels: only what the climb itself adds counts (a steady player's earlier games add nothing).
  const backOf = (gs: readonly DuelGameInput[]) => duelMixture(gs.flatMap((g) => duelRatios(g, d).filter((r) => !r.alone)));
  const backVer = back?.games.length ? backOf(back.games) : null;
  const backOwn = back?.own.length ? backOf(back.own) : null;
  const backClimb = backVer ? round2(Math.max(0, backVer.evidence - (backOwn?.evidence ?? 0))) : 0;
  // (A watch, never a review on its own: a person weighs it on the case page. The v2 review's V1: honest improvers crossed it more often
  // than climbers did.)
  const backCross = !!backVer && backClimb >= h.back.evidence;
  const backFrom = back?.games.length ? ([...back.games].sort((a, b) => a.at - b.at).find((g) => g.rating !== null)?.rating ?? null) : null;
  const disputes = new Set(recent.filter((g) => (g.disputed ?? 0) > 0 || (g.caused ?? 0) > 0).map((g) => g.oppId ?? g.id ?? String(g.at))).size;
  const lv = d.levels;
  const reviewVerified = solidVerified >= d.minGames && scoreReview >= lv.review && verEv >= lv.evidenceMin;
  // (On every move: a watch, and the games to the server first. On the evidence's points alone, as a review: the delta review's nit.)
  const reviewAll = solid >= d.minGames && parts.evidence >= lv.review && allEv >= lv.evidenceMin;
  const watchVerified = solidVerified >= d.minGames && scoreVerified >= lv.watch && verEv >= lv.watchEvidence;
  const watchAll = solid >= d.minGames && score >= lv.watch && allEv >= lv.watchEvidence;
  // (Games waiting on the server first never raise the level on their own: one forged game must not open a case. The delta review, S-a.)
  const level: DuelLevel = reviewVerified || fastCross || aboveReview ? "review" : watchAll || watchVerified || reviewAll || backCross || fastWatch || aboveWatch || disputes >= d.disputeWatch ? "watch" : "none";
  const aboveGames = fg.filter((g) => g.above).length;
  // (At watch on games past Maia's range, short of a review: the newest of them the engine server hasn't checked go to it first, tier 0.)
  const deepFirst = aboveWatch && level === "watch" ? aboveAt.filter((i) => recent[i]!.source !== "server" && recent[i]!.id).slice(0, A.serverGames).map((i) => recent[i]!.id!) : [];
  const anchoredGames = fg.filter((g) => g.anchored).length;
  // (A watch or review read from moves a single device sent, more than the verified ones carry: those of its games that could review
  // go to the server first.)
  if ((reviewAll && !reviewVerified && !fastCross) || (watchAll && !watchVerified && level === "watch")) recent.forEach((_, i) => joins(i) && unverified(i) && pending.add(i));
  const flat = ratios.flat();
  const signals: DuelVerdict["signals"] = {
    games: recent.length,
    solid,
    counted: losses.length,
    evidence: allEv,
    verified: verEv,
    runGames: run.games,
    p: run.e.all.p,
    pCrit: run.e.all.pCrit,
    crit: run.e.all.crit,
    finds: flat.filter((r) => r.find).length,
    priced: flat.filter((r) => r.priced).length,
    level: recent.length ? duelGameLevel(recent[0]!, d) : null,
    perf,
    expected,
    best: recent.reduce((t, g) => t + countedMoves(g).filter((m) => duelOutcome(m, d) === 0).length, 0),
    hard: recent.reduce((t, g) => t + countedMoves(g).filter((m) => duelHard(m, d)).length, 0),
    hardFinds: recent.reduce((t, g) => t + countedMoves(g).filter((m) => duelHard(m, d) && duelOutcome(m, d) === 0).length, 0),
    rated: rated.length,
    points,
    expectedPoints: round2(expectedPoints),
    z,
    from: from === null ? null : Math.round(from),
    to: to === null ? null : Math.round(to),
    unexplained,
    server: recent.filter((g) => g.source === "server").length,
    above: aboveGames,
    anchoredGames,
    anchored,
    fast: fast && { evidence: fast.evidence, bar: fast.bar, counted: fast.counted, games: fast.games, level: fast.level, p: fast.p },
    aboveRun: aboveRun && { evidence: aboveRun.evidence, bar: aboveRun.bar, watch: aboveRun.watch, games: aboveRun.games, counted: aboveRun.counted, server: aboveRun.server, p: aboveRun.p },
    disputes,
    back:
      back && backVer
        ? { games: back.games.length, counted: backVer.moves, evidence: backVer.evidence, climb: backClimb, p: backVer.p, level: duelGameLevel(back.games[0]!, d), from: backFrom === null ? null : Math.round(backFrom), to: to === null ? null : Math.round(to) }
        : null,
  };
  const roundParts = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round2(v)])) as DuelVerdict["parts"];
  const pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0}%`;
  const fastGames = fast ? fast.at.map((i) => recent[i]!) : [];
  const reasons = [
    `1 v 1: ${recent.length} games (${solid} with ${d.minCounted}+ counted moves), score ${score}: evidence ${allEv}${verEv !== allEv ? ` (${verEv} on agreed moves)` : ""} over the newest ${run.games} games (${losses.length} counted moves in all) against a person at ${signals.level ?? "?"}, an engine's on ${Math.round(100 * signals.p)}% of moves (${Math.round(100 * signals.pCrit)}% of ${signals.crit} critical moments); ${signals.finds} moves near the engine's best that a person at that level almost never finds; ${pct(signals.best, losses.length)} near the engine's best`,
    ...(fastCross && fast
      ? [`${fast.games === 1 ? "one game" : "two games in a row"} ${fast.games === 1 ? "reads" : "read"} as an engine's: evidence ${fast.evidence} over ${fast.counted} agreed counted moves (the bar ${fast.bar}), against a person at ${fast.level}, an engine's on ${Math.round(100 * fast.p)}% of moves${fastGames.length ? ` (ended ${fastGames.map((g) => new Date(g.at).toISOString().slice(0, 16).replace("T", " ")).join(", ")} UTC)` : ""}`]
      : []),
    ...(backCross && signals.back ? [`their climb reads as an engine's (a watch, for a person to weigh: never a review alone): their earlier games against who they were before them (a person at ${signals.back.level}) carry ${signals.back.climb} more evidence than against their own levels (${signals.back.evidence} over ${signals.back.games} games, ${signals.back.counted} counted moves, an engine's on ${Math.round(100 * signals.back.p)}% of moves); rating ${signals.back.from ?? "?"} then, ${signals.back.to ?? "?"} now`] : []),
    ...(aboveGames ? [`${aboveGames} of these games ${aboveGames === 1 ? "is" : "are"} read past the top of Maia's range (${h.levelMax}): measured against a weaker person than they are, they count only toward their own bars (the newest of them in a row, a bar for each number of games; lower once the engine server has checked them)`] : []),
    ...(aboveReview && aboveRun
      ? [`${aboveRun.games === 1 ? "one game" : `${aboveRun.games} games in a row`} past Maia's range ${aboveRun.games === 1 ? "reads" : "read"} as an engine's: evidence ${aboveRun.evidence} over ${aboveRun.counted} agreed counted moves (the bar ${aboveRun.bar}${aboveRun.server ? ", the engine server's check" : ""}), an engine's on ${Math.round(100 * aboveRun.p)}% of moves${aboveRun.at.length ? ` (ended ${aboveRun.at.map((i) => new Date(recent[i]!.at).toISOString().slice(0, 16).replace("T", " ")).join(", ")} UTC)` : ""}`]
      : []),
    ...(deepFirst.length ? [`${deepFirst.length} of their games past Maia's range ${deepFirst.length === 1 ? "goes" : "go"} to the engine server first: its full-depth check tells an engine's moves from a strong player's far better than the devices' numbers`] : []),
    ...(anchoredGames ? [`${anchoredGames} of these games ${anchoredGames === 1 ? "is" : "are"} read below the top of their rating, held down by their rating ${h.anchor.games} games before: ${anchoredGames === 1 ? "it counts" : "they count"} toward a watch only (an honest improver's rating trails them)`] : []),
    ...(pending.size ? [`${pending.size} game${pending.size === 1 ? "" : "s"} with moves one device sent alone or never scored, waiting for the engine server first`] : []),
    ...(disputes >= d.disputeWatch ? [`their device and the other player's disagreed on the numbers (one of the two lied; the engine server's check says which) in games against ${disputes} different opponents`] : []),
    ...(roundParts.accuracy ? [`strength ${perf} against ${expected} for their rating`] : []),
    ...(roundParts.results ? [`results ${points} of ${rated.length} against ${signals.expectedPoints} expected (z ${z})`] : []),
    ...(roundParts.rise ? [`rating ${signals.from} to ${signals.to} over their last ${h.anchor.games} games, ${unexplained} past what a person improves, while their moves read as a ${signals.level} player's with ${Math.round(100 * signals.p)}% of them an engine's`] : []),
  ];
  const serverFirst = [...pending].map((i) => recent[i]!.id).filter((id): id is string => !!id);
  return { level, score, reasons: level === "none" ? [] : reasons, signals, parts: roundParts, serverFirst, deepFirst };
}

/** What the sampling order reads of a game waiting for the engine server. */
export interface DuelServerCandidate {
  /** Named in a report, or a player in it is in review (a person is waiting). */
  reported: boolean;
  /**
   * The game's own evidence waits on the server: a dispute (or the two accounts share a device), or the verdict asks for this game first
   * (its unverified moves could carry a flag). Tier 0 with reported games (the review of #1120, M1, M2, S3, S5).
   */
  urgent?: boolean;
  /** The player is at watch: their other games one tier below (the delta review, D2). */
  watch?: boolean;
  /** The server has already searched part of this side (it finishes what it started first: D2). */
  started?: boolean;
  /** When the server last failed on this side (it waits behind the others of its tier: the delta review, S-b). */
  failedAt?: number | null;
  /** The checked side won, and both sides' hidden ratings before the game. */
  won: boolean;
  rating: number | null;
  opp: number | null;
  /** The checked side's ranked 1 v 1 games before this one, and their rating gained over their last `riseGames` games. */
  games: number | null;
  rise: number | null;
  endedAt: number;
}

/**
 * The engine server's order when its budget is short (Eric's brief, Dec 1): 0 reported games (and a player in review's), disputed ones and
 * the games a verdict asks for first (`urgent`); 1 a player at watch's other games, and upsets (a win over someone `upsetGap` or more
 * above); 2 new accounts (fewer than `newGames` games) or fast risers (`riseGap` over their last `riseGames`); 3 the rest.
 */
export function duelServerTier(c: DuelServerCandidate, d: DuelSettings = FAIRPLAY.duel): 0 | 1 | 2 | 3 {
  const s = d.server;
  if (c.reported || c.urgent) return 0;
  if (c.watch) return 1;
  if (c.won && c.rating !== null && c.opp !== null && c.opp - c.rating >= s.upsetGap) return 1;
  if ((c.games !== null && c.games < s.newGames) || (c.rise !== null && c.rise >= s.riseGap)) return 2;
  return 3;
}

/**
 * Candidates in the engine server's order (the delta review of #1120, D2: a side is about 100 searches and a run 40, so under steady load
 * a newest-first order never finished one). Tier first; within it, a side the server failed on recently last (the oldest failure first);
 * then sides it has started (finished first); reported games (a person is waiting); the games whose own evidence waits on the server, the
 * oldest first (a flag waits on them); the rest the newest first.
 */
export function duelServerOrder<T extends DuelServerCandidate>(cs: readonly T[], d: DuelSettings = FAIRPLAY.duel): T[] {
  const failed = (c: T) => (c.failedAt ?? null) !== null;
  return [...cs].sort(
    (a, b) =>
      duelServerTier(a, d) - duelServerTier(b, d) ||
      Number(failed(a)) - Number(failed(b)) ||
      (failed(a) && failed(b) ? a.failedAt! - b.failedAt! : 0) ||
      Number(!!b.started) - Number(!!a.started) ||
      Number(b.reported) - Number(a.reported) ||
      Number(!!b.urgent) - Number(!!a.urgent) ||
      (a.urgent && b.urgent ? a.endedAt - b.endedAt : b.endedAt - a.endedAt),
  );
}
