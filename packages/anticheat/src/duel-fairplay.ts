/**
 * Ranked 1 v 1's fair play (pure; shared by the server and the simulation): each game's checked moves become signals, a player's recent
 * games a 1 v 1 level, and the deep check's order. FAIRPLAY.duel has every number; reports/fairplay-duel.md how they were tuned;
 * docs/decisions/2026-12-01-duel-detection*.md why.
 *
 * A 1 v 1 move is judged as the crowd's are (core/fairplay.ts): which positions count (skipReason, with no crowd: the opening, forced and
 * only moves, recaptures, positions already decided don't), and how close the pick is to the engine's best. The human-move check reads each
 * counted move against a person at the level they were going in (Maia's chances, priced by our residents' program), as a mixture: a share
 * of the moves an engine's, critical moments with their own share. Every move read is agreed: both devices on the same build, or our
 * residents' program (Dec 1, simplified: no side is left alone), or the deep check. The evidence alone decides: one game (or two in a row)
 * through the fast path, the strongest run of the newest games over the games, and past Maia's range each run of the newest games there
 * against its own bar. Within Maia's range the deep check's numbers replace the devices' for the games it read; past it a game it read is
 * read twice, as the devices' numbers and as its own, and the higher level stands (`deep.inRange`; the #1127 review's S2).
 */
import { duelOdds, type DuelOdds, type DuelResult } from "./duel-odds.ts";
import { FAIRPLAY, RANKED_1V1 } from "@chessroyale/core";
import { matchPerf, nearBest, skipReason, type FairMove, type SkipReason } from "./fairplay.ts";

/** One of a player's moves in a ranked 1 v 1 game, as checked: by the judge's search (both devices, or our program), or by the deep check. */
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
  /** Its place in the judge's own order (0: its first choice), and the scored moves with exactly its score, itself included (missing: a pick from before Jan 1, 2027). The odds over games in a row read both (duel-odds.ts). */
  place?: number;
  ties?: number;
  /** The best move takes on the square the last move landed on. */
  recapture?: boolean;
  thinkMs: number;
  /**
   * The scored moves near the engine's best or good (missing: not known, a pick from before Dec 1). In a ply whose judge's top
   * `human.fullTop` moves are all sound (duelFullTop), our residents' program scores Maia's likely moves the judge didn't before pricing.
   */
  sound?: number;
  /**
   * The human-move check (v2): Maia-3's chances for a person at the game's `level` (its opponent read at the same level) in this position,
   * summed over the check's scored moves near the engine's best and good: [near the best, good] (the rest: a mistake). From our residents'
   * program; missing until it has priced the position (an unpriced move isn't read).
   */
  human?: readonly [number, number];
  /**
   * In a game anchored below the top of their rating (duelGameAnchored), Maia's chances as `human`'s for a person at that top (the game's
   * review level, duelReviewTop): a review reads the game there, as everyone else's games are read (Fable's point 5, Dec 2). A second
   * pricing, for anchored games only; missing until our residents' program has priced it (the game then counts toward a watch only).
   */
  humanTop?: readonly [number, number];
  /** Maia's chance a person at that level plays the move played (the case page's "a person finds this 3% of the time"). */
  humanPlayed?: number;
  /** The same at an anchored game's review level (`humanTop`'s). */
  humanTopPlayed?: number;
  /** Times the player switched away from the game's page during this move (Dec 1, Fable's point 8): the case page only, never scored. */
  away?: number;
  /** The mover's clock before the move (ms; missing: not known): timing reads moves played with time to think (`timing.calm`). */
  clockMs?: number;
  /** Logged only, read by no live check (Jan 1, 2027): Maia's chance of the move played at the game's `low` level, for a quick move (FAIRPLAY.duel.quick). */
  humanLow?: number;
}

/**
 * Who scored a game's moves: both players' devices (each player's moves from the other's device, agreeing with their own's), our residents'
 * program (a game against a resident, and any ply the two devices didn't agree on), or the engine server (a check from before Dec 1).
 */
export type DuelSource = "devices" | "resident" | "server";

/** One player's side of one checked game, as the level reads it. */
export interface DuelGameInput {
  /** When it ended. */
  at: number;
  moves: readonly DuelMove[];
  source: DuelSource;
  /**
   * The deep check's moves (the full network on our residents' host; Dec 1, simplified), priced: within Maia's range they replace the
   * devices' (`deep.inRange`, the #1127 review's S2); past it the game is also read with these, and the higher level stands (#1126's S4).
   */
  deep?: readonly DuelMove[];
  /** The deep check still means to read it (queued, not given up): the pool's release waits for it (anticheat decide.ts poolRead). */
  deepWait?: boolean;
  /** Their result (1, ½, 0), and their and the opponent's hidden ratings before the game (null: not known, an older game). */
  score: number | null;
  rating: number | null;
  opp: number | null;
  /** The game's id (the verdict names the game the deep check should read: `deepFirst`). */
  id?: string;
  /** Their hidden rating's deviation before the game (null or missing: a new account's, RANKED_1V1.rating.startRd). */
  rd?: number | null;
  /**
   * Plies of theirs their own device's numbers differed from our residents' program's on, on the same build (their device lied: two honest
   * answers on one build are identical), and the opponent's id: lies in games against `disputeWatch` different opponents put the account
   * at watch.
   */
  disputed?: number;
  oppId?: string | null;
  /** Plies of the opponent's their device's numbers differed from our program's on, on the same build (their device lied about the opponent). */
  caused?: number;
  /**
   * The level the human-move check reads this game against (duelAnchorLevel: who they were going in, read generously); missing for a game
   * from before it, read from its rating alone. Its moves' `human` chances are a person's at this level.
   */
  level?: number | null;
  /** Their rating `human.anchor.games` ranked games before this one (null: fewer games): the climb, shown as a fact. */
  anchor?: number | null;
  /** The game's clock by Lichess's names for speeds (missing: blitz): timing's bars and thresholds are per speed. */
  speed?: DuelSpeed;
  /**
   * The level they'd be read against is past Maia's range (duelAnchor: rating + 2 settled deviations past `human.levelMax`, nothing
   * anchoring them lower), so the game is measured against a weaker person than they are: only its own bars read it (`above`). Missing:
   * worked out from the game's rating (duelGameAbove).
   */
  above?: boolean;
  /**
   * An anchored game's review level (duelReviewTop: the top of their rating at the game, the level an unanchored game is read at) and
   * whether that's past Maia's range, where its moves' `humanTop` were priced. Missing: worked out from the game's rating.
   */
  top?: number | null;
  topAbove?: boolean;
  /** The lower level its quick moves' `humanLow` were priced at (missing: none were). */
  low?: number;
  /**
   * The 1 v 1 record the game's level was set from, when it isn't the game's own rating: a pooled player's record when pooled (their pool
   * games are read as who they were then, so the anchor's test, the review level and the drift past the range read it too, as the pool sim
   * does: the #1157 review's S2). Missing: the game's own rating and deviation.
   */
  record?: { r: number; rd: number } | null;
  /**
   * A cleared game (its `moves` are gone): what the slow total keeps of it (duelKeep). Only the run past the window reads it; it is never
   * one of the window's games.
   */
  kept?: DuelKept;
}

/** Some moves' weights in the evidence (DuelRatio's `ratio`), largest first: the quiet moves', then the critical moments'. */
export type DuelKeptMoves = [quiet: number[], crit: number[]];

/**
 * What is kept of a game once its moves are cleared, for `slow.days`: only what the slow total adds up. `a`: its counted, priced moves
 * within Maia's range, as a watch reads them; `r`: an anchored game's as a review reads them (missing: the same as `a`).
 */
export interface DuelKept {
  a: DuelKeptMoves;
  r?: DuelKeptMoves;
}

/** The rating and deviation a game is read from: its `record` when it has one (a pool game's), else its own before the game (null: not known). */
function readFrom(g: Pick<DuelGameInput, "rating" | "rd" | "record">): { r: number; rd: number } | null {
  if (g.record) return g.record;
  return g.rating === null ? null : { r: g.rating, rd: g.rd ?? RANKED_1V1.rating.startRd };
}

export type DuelSettings = typeof FAIRPLAY.duel;

/** A 1 v 1 move as the crowd's signals read it (no crowd). */
export function asFairMove(m: DuelMove): FairMove {
  return { ply: m.ply, fen: "", move: m.move, best: m.best, loss: m.loss, bestExp: m.bestExp, near: m.near, gap: m.gap, crowd: 0, crowdFound: 0, thinkMs: m.thinkMs, away: m.away ?? 0, legal: m.legal, ...(m.recapture ? { recapture: true } : {}) };
}

/** Why a 1 v 1 move doesn't count, or null when it does: skipReason's rules with no crowd (book, forced, decided, only, recapture). */
export const duelSkip = (m: DuelMove): SkipReason | null => skipReason(asFairMove(m));

/** A pick's outcome: 0 near the engine's best (its best, or within `deep.nearBestLoss`), 1 good (within `goodLoss`), 2 a mistake. */
export function duelOutcome(m: Pick<DuelMove, "rank" | "loss">, d: DuelSettings = FAIRPLAY.duel): 0 | 1 | 2 {
  if (nearBest(m)) return 0;
  return m.loss <= d.goodLoss ? 1 : 2;
}

/**
 * The check's scored moves of a position by outcome, as the human-move check prices them (Maia's chances summed over each): near the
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
 * `rdTimes` deviations, within Maia's range), because their rating `anchor.games` games before held it down. At that level the game counts
 * toward a watch only (the director's call, Dec 1: an honest improver's rating trails them, and the anchor reads them further below who
 * they are now); a review reads it at the top of their rating (duelReviewTop, Fable's point 5, Dec 2).
 */
export function duelGameAnchored(g: Pick<DuelGameInput, "level" | "rating" | "rd" | "record">, d: DuelSettings = FAIRPLAY.duel): boolean {
  const from = readFrom(g);
  if (typeof g.level !== "number" || !from) return false;
  // (Read with a settled deviation, as N1 reads `above`: a deviation widened by a break stays wide for games after the first back, and
  // with it every one read as anchored put an engine user out of a review's reach. The final delta review's B1, Dec 1.)
  const top = from.r + d.human.anchor.rdTimes * Math.min(from.rd, RANKED_1V1.rating.minRd);
  return g.level < clamp(top, d.human.levelMin, d.human.levelMax) - 0.5;
}

/**
 * The level a review reads an anchored game at (Fable's point 5, Dec 2): the top of their rating at the game, as everyone else's games
 * are read (duelAnchor with nothing anchoring it), and whether that's past Maia's range (then only the bars past the range read it for a
 * review). The anchored level stays the watch's. Null for a game that isn't anchored: its one level reads it for both. The top is read
 * with a settled deviation, as duelGameAnchored reads it: the level at which the game stops being anchored (the #1157 review's S3: with
 * the live deviation, a player back from a break who had climbed 200 was read for a review 170 points more leniently than one who had
 * climbed 140, whose game isn't anchored).
 */
export function duelReviewTop(g: Pick<DuelGameInput, "level" | "rating" | "rd" | "top" | "topAbove" | "record">, d: DuelSettings = FAIRPLAY.duel): { level: number; above: boolean } | null {
  if (!duelGameAnchored(g, d)) return null;
  if (typeof g.top === "number") return { level: g.top, above: !!g.topAbove };
  const from = readFrom(g)!;
  return duelAnchor({ r: from.r, rd: Math.min(from.rd, RANKED_1V1.rating.minRd) }, null, d);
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
  /** A person at the level's chance of a mistake here (the case page's "mistakes made against those a person makes"). */
  mistake: number;
  /** Maia's chances were known. */
  priced: boolean;
  /** From a game read past Maia's range (duelGameAbove): only its own bars read it (`above`). */
  above: boolean;
  /** From a game anchored below who they are now (duelGameAnchored), read at its anchored level: toward a watch only (the director's call, Dec 1). */
  anchored: boolean;
}

/**
 * One counted move against a person at `level`: its outcome, the engine user's chance of it over the person's (an engine user is near the
 * engine's best at least as often as the person; its other chances keep their shape: duelCheat), and whether it's a critical moment.
 */
export function duelMoveRatio(m: DuelMove, level: number, d: DuelSettings = FAIRPLAY.duel): DuelRatio {
  const outcome = duelOutcome(m, d);
  const h = duelHumanClasses(m, level, d);
  const c = duelCheat(m, d);
  const q0 = Math.max(c[0], h[0]);
  const rest = c[1] + c[2];
  const e = [q0, (c[1] * (1 - q0)) / rest, (c[2] * (1 - q0)) / rest];
  return { outcome, ratio: e[outcome]! / h[outcome]!, crit: h[2] >= d.human.critMistake, find: outcome === 0 && h[0] <= d.human.findMax, mistake: h[2], priced: !!m.human, above: false, anchored: false };
}

/**
 * An engine's 2nd or 3rd choice (Fable's idea 3; Eric, Dec 2: "the 2nd/3rd engine cheater seem big"): someone who plays the engine's second
 * or third move every time is rarely near its best, so the main check reads them as a strong person. Here, each of the judge's 2nd and 3rd
 * best moves has an outcome by the check's own counts (the first `near` scored moves are near the best, the first `sound` near the best or
 * good, the rest mistakes), half each; `second.mix` of that, the rest the person's chances (a model that never says never). Null for a
 * pick from before the scored classes were kept (no `sound`).
 */
export function duelSecondChances(m: Pick<DuelMove, "near" | "sound" | "legal">, person: readonly [number, number, number], d: DuelSettings = FAIRPLAY.duel): [number, number, number] | null {
  if (m.sound === undefined) return null;
  const ranks = [2, 3].filter((k) => k <= m.legal);
  if (!ranks.length) return null;
  const q = [0, 0, 0];
  for (const k of ranks) q[k <= m.near ? 0 : k <= m.sound ? 1 : 2]! += 1 / ranks.length;
  const w = d.second.mix;
  return [0, 1, 2].map((i) => w * q[i]! + (1 - w) * person[i]!) as [number, number, number];
}

/** One counted move's ratio against an engine's 2nd or 3rd choice: how much likelier that player is to play a move of this outcome here than the person (null: not known). */
export function duelSecondRatio(m: DuelMove, level: number, d: DuelSettings = FAIRPLAY.duel): number | null {
  if (!m.human) return null;
  const h = duelHumanClasses(m, level, d);
  const q = duelSecondChances(m, h, d);
  if (!q) return null;
  const o = duelOutcome(m, d);
  return q[o]! / h[o]!;
}

/**
 * A ply whose judge's top `human.fullTop` moves are all near the engine's best or good, in a position with more (Fable's point 7): the judge
 * never scored the rest, so our residents' program scores Maia's likely ones itself before it prices the ply (`human.scoreChance`).
 */
export const duelFullTop = (m: Pick<DuelMove, "sound" | "legal">, d: DuelSettings = FAIRPLAY.duel): boolean => (m.sound ?? 0) >= d.human.fullTop && m.legal > d.human.fullTop;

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

/** What the mixture reads of a move. */
type MixedMove = Pick<DuelRatio, "ratio" | "crit"> & { find?: boolean };

/** The human-move check's evidence over some moves: the critical moments' mixture plus the rest's, and the engine shares it reads. */
export function duelMixture(rs: readonly MixedMove[]): DuelMixture {
  const crit = rs.filter((r) => r.crit).map((r) => r.ratio);
  const quiet = rs.filter((r) => !r.crit).map((r) => r.ratio);
  const c = mixtureFit(crit);
  const q = mixtureFit(quiet);
  return { evidence: round2(c.evidence + q.evidence), p: round2(mixtureFit(rs.map((r) => r.ratio)).p), pCrit: round2(c.p), moves: rs.length, crit: crit.length, finds: rs.filter((r) => r.find).length };
}

/** What reading a game's moves needs: its moves, level, rating, whether it's past the range, and whether these are the deep check's. */
export type DuelGameRead = Pick<DuelGameInput, "moves" | "level" | "rating" | "rd" | "above" | "top" | "topAbove" | "record"> & { deepRead?: boolean };

/** A game's counted moves (duelSkip). */
const countedMoves = (g: Pick<DuelGameInput, "moves">): DuelMove[] => g.moves.filter((m) => duelSkip(m) === null);

/**
 * A game's counted moves as the human-move check reads them (duelMoveRatio at the game's level): those Maia has priced (our residents'
 * program does within minutes; until then a move isn't read).
 */
export function duelRatios(g: DuelGameRead, d: DuelSettings = FAIRPLAY.duel): DuelRatio[] {
  const level = duelGameLevel(g, d);
  const above = duelGameAbove(g, d);
  const anchored = duelGameAnchored(g, d);
  return countedMoves(g)
    .filter((m) => m.human)
    .map((m) => ({ ...duelMoveRatio(m, level, d), above, anchored }));
}

/**
 * A game's counted moves as a review reads them: an anchored game's at the top of their rating (duelReviewTop, its moves' `humanTop`:
 * those priced there; flagged `above` when that's past Maia's range), as everyone else's games are read (Fable's point 5, Dec 2; until
 * then, Dec 1, a review didn't read an anchored game at all); any other game's as duelRatios reads them.
 */
export function duelReviewRatios(g: DuelGameRead, d: DuelSettings = FAIRPLAY.duel): DuelRatio[] {
  const t = duelReviewTop(g, d);
  if (!t) return duelRatios(g, d);
  return countedMoves(g)
    .filter((m) => m.humanTop)
    .map((m) => ({ ...duelMoveRatio({ ...m, human: m.humanTop }, t.level, d), above: t.above, anchored: false }));
}

/**
 * A game's counted, priced moves after its first `after` counted ones, as a review reads them (an anchored game at the top of their rating,
 * so an honest improver's rating trailing them counts against nobody): how much likelier each is from an engine user than from the person
 * (`first`: the engine's best, the main check; `other`: its 2nd or 3rd choice), and whether it's a critical moment.
 */
export function duelSaid(g: DuelGameRead, after = 0, d: DuelSettings = FAIRPLAY.duel): { first: number; other: number; crit: boolean }[] {
  const top = duelReviewTop(g, d);
  const level = top?.level ?? duelGameLevel(g, d);
  return countedMoves(g)
    .slice(after)
    .flatMap((m) => {
      const human = top ? m.humanTop : m.human;
      if (!human) return [];
      const at = { ...m, human };
      const r = duelMoveRatio(at, level, d);
      return [{ first: r.ratio, other: duelSecondRatio(at, level, d) ?? r.ratio, crit: r.crit }];
    });
}

/**
 * Whether the later moves say an engine by themselves (`guard`): each game's moves after its first `guard.after` counted ones (duelSaid),
 * over the newest 1 to all of `games` (newest first), by the main check's evidence or the 2nd/3rd check's. A game's first moves can be
 * prepared, so nobody reaches review on them alone.
 */
export function duelLaterAgrees(games: readonly DuelGameRead[], d: DuelSettings = FAIRPLAY.duel): boolean {
  const said: ReturnType<typeof duelSaid> = [];
  for (const g of games) {
    said.push(...duelSaid(g, d.guard.after, d));
    if (duelMixture(said.map((m) => ({ ratio: m.first, crit: m.crit }))).evidence >= d.guard.evidence || mixtureFit(said.map((m) => m.other)).evidence >= d.guard.evidence) return true;
  }
  return false;
}

/** Mistakes made against those a person at the level makes, over some moves: the count, the expected count and how far apart (a z-score). */
export function duelMistakes(rs: readonly DuelRatio[]): { made: number; expected: number; z: number | null } {
  const made = rs.filter((r) => r.outcome === 2).length;
  const expected = rs.reduce((t, r) => t + r.mistake, 0);
  const v = rs.reduce((t, r) => t + r.mistake * (1 - r.mistake), 0);
  return { made, expected: round2(expected), z: v > 0 ? round2((made - expected) / Math.sqrt(v)) : null };
}

/** One player's side of one game, summed up. */
export interface DuelGameSignals {
  /** Moves checked, and those that count (duelSkip). */
  moves: number;
  counted: number;
  /** Counted moves the human-move check reads (priced). */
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
  /** The human-move check's evidence over the priced moves, the engine share it reads, and the level it's measured against. */
  evidence: number;
  p: number;
  level: number;
  /** Mistakes made over the priced moves, against those a person at the level makes (duelMistakes). */
  miss: { made: number; expected: number; z: number | null };
  /** Times they switched away from the game's page while moving (the case page; never scored). */
  away: number;
}

/** A game's signals, its evidence measured against the game's level (duelGameLevel). */
export function duelGameSignals(g: DuelGameRead, d: DuelSettings = FAIRPLAY.duel): DuelGameSignals {
  const counted = countedMoves(g);
  const losses = counted.map((m) => m.loss);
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
  const e = duelMixture(rs);
  return {
    moves: g.moves.length,
    counted: counted.length,
    priced: rs.length,
    perf: matchPerf(losses),
    avgLoss: losses.length ? round2(losses.reduce((a, b) => a + b, 0) / losses.length) : null,
    ...out,
    crit: e.crit,
    finds: e.finds,
    evidence: e.evidence,
    p: e.p,
    level: duelGameLevel(g, d),
    miss: duelMistakes(rs),
    away: g.moves.reduce((t, m) => t + (m.away ?? 0), 0),
  };
}

/**
 * v1's strength each game was measured against (kept for the simulation's fits): the higher of what the rating shows and the strength of
 * the player's other games, never above `strengthCap`.
 */
export function duelStrengths(games: readonly Pick<DuelGameInput, "moves" | "rating">[], d: DuelSettings = FAIRPLAY.duel): number[] {
  const losses = games.map((g) => countedMoves(g).map((m) => m.loss));
  return games.map((g, i) => {
    const others = losses.flatMap((l, j) => (j === i ? [] : l));
    const perf = matchPerf(others);
    const ref = duelExpected(g.rating ?? 1500, d);
    return Math.round(Math.min(d.strengthCap, Math.max(ref, perf ?? ref)));
  });
}

/** The fast path's read of one game. */
export interface DuelFastGame {
  /**
   * Evidence and priced counted moves toward a review (none when the game is read past Maia's range; an anchored game's at the top of
   * their rating, duelReviewRatios: none when that's past the range or not priced yet).
   */
  evidence: number;
  counted: number;
  /** The game is read past Maia's range (only its own bars), or anchored below who they are now (a watch from `fast.one`). */
  above: boolean;
  anchored: boolean;
  /** Over every priced move at the game's level, whatever the game: a watch reads it. */
  all: number;
  allCounted: number;
  /** The level a review measures it against (an anchored game's top within the range, else the game's level), and the engine share it reads. */
  level: number;
  p: number;
}

/** One game as the fast path reads it: the human-move check against the game's level (who they were going in); a review's at duelReviewTop. */
export function duelFastGame(g: DuelGameRead, d: DuelSettings = FAIRPLAY.duel): DuelFastGame {
  const rs = duelRatios(g, d);
  const above = duelGameAbove(g, d);
  const anchored = duelGameAnchored(g, d);
  const a = duelMixture(rs);
  const top = anchored ? duelReviewTop(g, d) : null;
  const v = above || top?.above ? duelMixture([]) : top ? duelMixture(duelReviewRatios(g, d)) : a;
  return { evidence: v.evidence, counted: v.moves, above, anchored, all: a.evidence, allCounted: a.moves, level: top && !top.above ? top.level : duelGameLevel(g, d), p: top && !top.above ? v.p : a.p };
}

/** A bar past Maia's range for a run of `games` in a row: its start, and its step for each game past the first. */
export const duelAboveBar = (b: { start: number; step: number }, games: number): number => round2(b.start + b.step * (games - 1));

/**
 * What a run past Maia's range allows for the player's strength (`above.drift`): `per100` a game for each 100 the top of their rating
 * (rating plus `anchor.rdTimes` settled deviations) at the run's newest game is past `from`.
 */
export function duelAboveDrift(g: Pick<DuelGameInput, "rating" | "rd" | "record">, games: number, d: DuelSettings = FAIRPLAY.duel): number {
  const from = readFrom(g);
  if (!from) return 0;
  const top = from.r + d.human.anchor.rdTimes * Math.min(from.rd, RANKED_1V1.rating.minRd);
  return round2((games * d.above.drift.per100 * Math.max(0, top - d.above.drift.from)) / 100);
}

// ---------------- Timing: time against quality, each player their own control (Dec 2, real games) ----------------

/** A clock's speed, by Lichess's names (estimated duration: base + 40 × increment; under 3 minutes bullet, under 8 blitz, else rapid). */
export type DuelSpeed = "bullet" | "blitz" | "rapid";

/** A clock's speed from its numbers (Lichess's estimated duration: base + 40 × increment, in seconds). */
export const duelSpeedOf = (baseSeconds: number, incrementSeconds: number): DuelSpeed => {
  const est = baseSeconds + 40 * incrementSeconds;
  return est < 180 ? "bullet" : est < 480 ? "blitz" : "rapid";
};

/**
 * Each ply's mover's clock before it (ms), from the game's think times by ply, as the game's own clocks ran (duel/rules.ts): the clocks
 * start after Black's first move, so each side's first move costs nothing and earns no increment; after that each move's think comes off
 * its mover's bank, held at 0, and the increment goes on (the outside audit of Dec 4, finding 8: the first moves were charged).
 */
export function duelClocks(baseMs: number, incrementMs: number, times: readonly number[]): number[] {
  const left = [baseMs, baseMs];
  return times.map((t, ply) => {
    const side = ply % 2;
    const before = left[side]!;
    if (ply >= 2) left[side] = Math.max(0, before - Math.max(0, t)) + incrementMs;
    return Math.max(0, Math.round(before));
  });
}

/** A player's timing over some games (anticheat duelTiming): each part null when there are too few moves to read it. */
export interface DuelTiming {
  /** Moves read (played with time to think, past move 8), and those with a loss read (not decided nor forced). */
  moves: number;
  scored: number;
  /** Rank correlation of think time with loss (a person's is positive: long thinks end worse). */
  rho: number | null;
  /** Loss on their slowest quarter minus their quicker half; good share (near the best or good) there minus the quicker half. */
  longMinusShort: number | null;
  longGood: number | null;
  /** Good share among slow moves (`timing.slow` seconds or more). */
  slowGood: number | null;
  /** Spread of think time over its mean; share played within `timing.fastMs`; a recapture's median time over their usual median. */
  cv: number | null;
  fast: number | null;
  recap: number | null;
  /** The parts against clean players' (`timing.clean`), each pointed toward an engine's relay, added up (a missing part: 0). */
  score: number;
}

/** The parts of the timing score and the way each points toward an engine's relay (Fable's idea 1; real games: reports/anticheat-real.md). */
export const DUEL_TIMING_PARTS = [
  ["rho", -1],
  ["longMinusShort", -1],
  ["longGood", 1],
  ["slowGood", 1],
  ["fast", -1],
  ["recap", 1],
  ["cv", -1],
] as const satisfies readonly (readonly [keyof DuelTiming, 1 | -1])[];

const meanOf = (x: readonly number[]) => x.reduce((a, b) => a + b, 0) / x.length;
function quantileOf(x: readonly number[], q: number): number {
  const s = [...x].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo]! + (s[Math.ceil(i)]! - s[lo]!) * (i - lo);
}
function rankOf(x: readonly number[]): number[] {
  const idx = x.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(x.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1]![0] === idx[i]![0]) j++;
    for (let k = i; k <= j; k++) r[idx[k]![1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}
function spearmanOf(x: readonly number[], y: readonly number[]): number | null {
  const rx = rankOf(x);
  const ry = rankOf(y);
  const mx = meanOf(rx);
  const my = meanOf(ry);
  let n = 0;
  let a = 0;
  let b = 0;
  for (let i = 0; i < rx.length; i++) {
    n += (rx[i]! - mx) * (ry[i]! - my);
    a += (rx[i]! - mx) ** 2;
    b += (ry[i]! - my) ** 2;
  }
  return a && b ? n / Math.sqrt(a * b) : null;
}

/**
 * A player's timing over their games (Fable's idea 1, measured on real games: reports/anticheat-real.md, "Timing"): an honest person
 * spends longest on the hardest positions and still errs there more often, answers a recapture quickly and plays many moves at once;
 * someone relaying an engine spends the time on the relay. Read over moves past move 8 played with `timing.calm` seconds or more on the
 * clock (time trouble is its own behavior), each part only with enough moves. Watch-level evidence only (a bad connection or a slow phone
 * changes someone's timing): never a review alone.
 */
export function duelTiming(games: readonly Pick<DuelGameInput, "moves" | "speed">[], d: DuelSettings = FAIRPLAY.duel): DuelTiming {
  const T = d.timing;
  // (Each player their own control: a window of mixed speeds reads only the games at the first game's speed (the newest, as duelLevel
  // passes them), so the slow bar and the clean players' numbers match every move read. The #1155 review's nit.)
  const speed = games.find((g) => g.speed)?.speed ?? "blitz";
  // (A game with no think time on any move has no timing to read: a game stored without times, or the simulation's.)
  const calm = games.filter((g) => (g.speed ?? speed) === speed && g.moves.some((m) => m.thinkMs > 0)).flatMap((g) => g.moves.filter((m) => m.ply >= 16 && (m.clockMs === undefined || m.clockMs >= T.calm[speed] * 1000) && m.thinkMs >= 0 && m.thinkMs <= 300_000));
  const out: DuelTiming = { moves: calm.length, scored: 0, rho: null, longMinusShort: null, longGood: null, slowGood: null, cv: null, fast: null, recap: null, score: 0 };
  if (calm.length >= T.minMoves) {
    const t = calm.map((m) => m.thinkMs / 1000);
    const mu = meanOf(t);
    const sdv = Math.sqrt(t.reduce((a, v) => a + (v - mu) ** 2, 0) / Math.max(1, t.length - 1));
    out.cv = round2(sdv / Math.max(0.1, mu));
    out.fast = round2(calm.filter((m) => m.thinkMs <= T.fastMs).length / calm.length);
    const rc = calm.filter((m) => m.recapture && m.move === m.best).map((m) => m.thinkMs / 1000);
    if (rc.length >= T.minRecaptures) out.recap = round2(quantileOf(rc, 0.5) / Math.max(1, quantileOf(t, 0.5)));
  }
  const sc = calm.filter((m) => {
    const why = duelSkip(m);
    return why !== "decided" && why !== "forced";
  });
  out.scored = sc.length;
  if (sc.length >= T.minScored) {
    const t = sc.map((m) => m.thinkMs / 1000);
    const loss = sc.map((m) => Math.min(60, Math.max(0, m.loss)));
    const good = sc.map((m) => (duelOutcome(m, d) <= 1 ? 1 : 0));
    out.rho = spearmanOf(t, loss);
    if (out.rho !== null) out.rho = round2(out.rho);
    const q75 = quantileOf(t, 0.75);
    const q50 = quantileOf(t, 0.5);
    const hi = t.map((v, i) => (v >= q75 ? i : -1)).filter((i) => i >= 0);
    const lo = t.map((v, i) => (v <= q50 ? i : -1)).filter((i) => i >= 0);
    if (hi.length && lo.length) {
      out.longMinusShort = round2(meanOf(hi.map((i) => loss[i]!)) - meanOf(lo.map((i) => loss[i]!)));
      out.longGood = round2(meanOf(hi.map((i) => good[i]!)) - meanOf(lo.map((i) => good[i]!)));
    }
    const slow = t.map((v, i) => (v >= T.slow[speed] ? i : -1)).filter((i) => i >= 0);
    if (slow.length >= T.minSlow) out.slowGood = round2(meanOf(slow.map((i) => good[i]!)));
  }
  const c = T.clean[speed];
  let score = 0;
  DUEL_TIMING_PARTS.forEach(([k, sign], i) => {
    const v = out[k];
    if (typeof v === "number" && c.sd[i]! > 0) score += (sign * (v - c.mean[i]!)) / c.sd[i]!;
  });
  out.score = round2(score);
  return out;
}

export type DuelLevel = "none" | "watch" | "review";

/** What a player's recent 1 v 1 games say: the level, its evidence, the reasons and the signals behind them (the review page shows them all). */
export interface DuelVerdict {
  level: DuelLevel;
  /** The evidence over the games (the watch's: `signals.evidence`), for the review page's order. */
  score: number;
  reasons: string[];
  signals: {
    /** Games read (the window), and those with `minCounted` priced counted moves or more. */
    games: number;
    solid: number;
    counted: number;
    /**
     * The human-move check's evidence: the strongest run of the newest games within Maia's range (`runGames` of them, at least `minRun`
     * or all there are), anchored games included (a watch reads it), and as a review reads them (`reviewEvidence`: an anchored game at the
     * top of their rating, Fable's point 5).
     */
    evidence: number;
    reviewEvidence: number;
    runGames: number;
    /**
     * The slow total (Fable's 1.1), when the strongest run goes past the window (the review's run, else the watch's): the games it
     * covers, the older games read, how many of those were cleared and read from their summaries (duelKeep), the moves' evidence over
     * them, what the run allows and the total (duelSlowTotal: `reviewEvidence` or `evidence` is then this). Null: the strongest run is
     * within the window.
     */
    slow: { games: number; older: number; summaries: number; moves: number; allowed: number; total: number } | null;
    /** The engine share that run reads (over every move, and at the critical moments), and its critical moments. */
    p: number;
    pCrit: number;
    crit: number;
    /** Counted moves near the engine's best a person at their level almost never finds (`human.findMax`), and moves read. */
    finds: number;
    priced: number;
    /** The level the newest game was measured against (who they were going in). */
    level: number | null;
    /** Facts for a person (never scored): strength over all counted moves of the window, and what their rating shows (`duelExpected`). */
    perf: number | null;
    expected: number | null;
    /** Picks near the engine's best, of counted; hard positions and the best found in them. */
    best: number;
    hard: number;
    hardFinds: number;
    /** Results (a fact): games with ratings, points scored and expected (Elo from the hidden ratings before each game), and the z-score. */
    rated: number;
    points: number;
    expectedPoints: number;
    z: number | null;
    /** The climb (a fact): their rating `human.anchor.games` games before the newest (`from`) and now (`to`), and the rise past `anchor.growth`. */
    from: number | null;
    to: number | null;
    unexplained: number | null;
    /** Mistakes made over the window's priced moves against those a person at their level makes (a fact: duelMistakes). */
    mistakes: { made: number; expected: number; z: number | null };
    /** Times they switched away from the game's page while moving, over the window (a fact). */
    away: number;
    /** Games the deep check read, and which read gave the level ("deep" only when it's higher than the devices'). */
    deep: number;
    read: "devices" | "deep";
    /** Games read past Maia's range (only their own bars), games anchored below who they are now (a review reads them at the top of their rating), and the newest anchored. */
    above: number;
    anchoredGames: number;
    anchored: boolean;
    /**
     * The fast path: the strongest single game (or the newest two in a row), its evidence against the bar, the counted moves, the level
     * measured against and the engine share (null: no game with `fast.minCounted` priced counted moves).
     */
    fast: { evidence: number; bar: number; counted: number; games: 1 | 2; level: number; p: number } | null;
    /**
     * Past Maia's range (`above`): the strongest run of their newest games there against its review bar (the deep check's when it read
     * every game of the run), the games and counted moves, the engine share, and whether the deep check read them all (null: no run with
     * `fast.minCounted` counted moves).
     */
    aboveRun: { evidence: number; bar: number; watch: number; games: number; counted: number; deep: boolean; p: number } | null;
    /** Different opponents in whose games their device's numbers differed from our program's on the same build (M1). */
    disputes: number;
    /**
     * Dec 2, real games (reports/anticheat-real.md): the mixture against an engine's 2nd or 3rd choice over the window's counted, priced
     * moves within Maia's range (`second`: over every game, its watch's; `reviewEvidence` as a review reads them, its review's), on
     * the read the main check takes there; hard finds past move `finds.from`, against the number a person at the level finds (`finds`);
     * and timing (`timing`). Hard finds and timing are facts while their bars are null.
     */
    /** The odds over games in a row (Jan 1, 2027; duel-odds.ts): the run nearest or furthest past its bar, and whether our program reads their next games first. */
    odds: DuelOdds;
    second: { evidence: number; reviewEvidence: number; p: number; moves: number; reviewMoves: number };
    rareFinds: { finds: number; expected: number; z: number | null; moves: number };
    timing: DuelTiming;
    /**
     * The level's strongest reason: the check that put them at it whose evidence is furthest past its bar there (evidence over bar), for
     * the review page's order (the #1155 review's S1). Null at none.
     */
    strongest: { by: DuelReason; evidence: number; bar: number; over: number } | null;
  };
  /**
   * The games past Maia's range (their `id`s, newest first) the deep check hasn't read: at watch there, short of a review, the server asks
   * for the first it hasn't given up on (tier 1), once a watch (none while a game of theirs there has a deep read: the #1126 review's S5).
   */
  deepFirst: string[];
}

const elo = (me: number, opp: number) => 1 / (1 + 10 ** ((opp - me) / 400));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round2 = (x: number) => Math.round(x * 100) / 100;
const RANK: Record<DuelLevel, number> = { none: 0, watch: 1, review: 2 };

/**
 * The slow total's evidence over the newest `k` games (Fable's 1.1, Dec 2): the moves' mixture evidence, less what the run allows an
 * honest player past the window (`slow.step` a game past `windowGames`: real clean players' evidence over a longer run stays low, and
 * the allowance is the margin for the few it doesn't). Within the window it is the moves' evidence alone, as before. Results aren't
 * read: on real players they cost an honest improver wherever they added catch (reports/anticheat-slow.md); they stay a fact.
 */
export function duelSlowTotal(moves: number, k: number, d: DuelSettings = FAIRPLAY.duel): number {
  return k <= d.windowGames ? moves : round2(moves - d.slow.step * (k - d.windowGames));
}

type GameRead = DuelGameInput & { deepRead: boolean };
/** A game as one read takes it: the deep check's moves where it read the game and `deep`, else the devices'. */
const readOf = (g: DuelGameInput, deep: boolean): GameRead => (deep && g.deep?.length ? { ...g, moves: g.deep, deepRead: true } : { ...g, deepRead: false });

/**
 * A game's moves within Maia's range as the run past the window reads them: a watch's (`all`), and a review's (an anchored game at the top
 * of their rating). A cleared game's come from what was kept of it.
 */
function slowMoves(g: GameRead, d: DuelSettings): { all: MixedMove[]; review: MixedMove[] } {
  if (g.kept) {
    const moves = ([quiet, crit]: DuelKeptMoves): MixedMove[] => [...quiet.map((ratio) => ({ ratio, crit: false })), ...crit.map((ratio) => ({ ratio, crit: true }))];
    const all = moves(g.kept.a);
    return { all, review: g.kept.r ? moves(g.kept.r) : all };
  }
  const all = duelRatios(g, d);
  const review = duelGameAnchored(g, d) ? duelReviewRatios(g, d) : all;
  return { all: all.filter((r) => !r.above), review: review.filter((r) => !r.above) };
}

/**
 * What to keep of a game as its moves are cleared (DuelKept), on the read the run takes within Maia's range (the deep check's numbers where
 * it read the game), each weight to 4 digits: a run's evidence stays the same to about a hundredth.
 */
export function duelKeep(g: DuelGameInput, d: DuelSettings = FAIRPLAY.duel): DuelKept {
  const { all, review } = slowMoves(readOf(g, true), d);
  const weights = (rs: readonly MixedMove[], crit: boolean) =>
    rs
      .filter((r) => r.crit === crit)
      .map((r) => Number(r.ratio.toPrecision(4)))
      .sort((a, b) => b - a);
  const keep = (rs: readonly MixedMove[]): DuelKeptMoves => [weights(rs, false), weights(rs, true)];
  return { a: keep(all), ...(duelGameAnchored(g, d) ? { r: keep(review) } : {}) };
}

/** A run's read: its mixture, and how many of the newest games it covers; `total`: the evidence its bar reads (duelSlowTotal). */
type RunRead = DuelMixture & { games: number; total: number };

/**
 * The strongest run of the newest games (the newest `minRun` or more), every move (`games`, a watch's) and a review's moves (`review`, the
 * same games as a review reads them: duelReviewRatios), each its own strongest. Past the window (`tail`: the older games of the slow
 * total, newest first) the run goes on to `slow.games`, its evidence read as duelSlowTotal reads it.
 */
function strongestRun(
  games: readonly MixedMove[][],
  review: readonly MixedMove[][],
  d: DuelSettings,
  tail: readonly { all: MixedMove[]; review: MixedMove[] }[] = [],
): { all: RunRead; review: RunRead; games: number } {
  const none: RunRead = { ...duelMixture([]), games: 0, total: 0 };
  let all = none;
  let rev = none;
  const n = games.length;
  const every = [...games, ...tail.map((g) => g.all)];
  const everyRev = [...review, ...tail.map((g) => g.review)];
  for (let k = Math.max(1, Math.min(d.minRun, n)); k <= every.length; k++) {
    // (Up to the window's size only the window's games are read, as before; the slow total is the run past it.)
    if (k > n && k <= d.windowGames) continue;
    const a = duelMixture(every.slice(0, k).flat());
    const at = duelSlowTotal(a.evidence, k, d);
    if (!all.games || at > all.total) all = { ...a, games: k, total: at };
    const r = duelMixture(everyRev.slice(0, k).flat());
    const rt = duelSlowTotal(r.evidence, k, d);
    if (!rev.games || rt > rev.total) rev = { ...r, games: k, total: rt };
  }
  return { all, review: rev, games: all.games };
}

type Hit = { evidence: number; bar: number; counted: number; games: 1 | 2; level: number; p: number; at: number[] };
type Run = { evidence: number; bar: number; watch: number; games: number; counted: number; deep: boolean; p: number; at: number[] };

/**
 * One read of the window's games: the devices' numbers, or the deep check's where it read a game (`deep`). `older`: the slow total's
 * games past the window, newest first, read the same way (only the run over the games reads them).
 */
function readGames(recent: readonly DuelGameInput[], deep: boolean, d: DuelSettings, older: readonly DuelGameInput[] = []) {
  const read = recent.map((g) => readOf(g, deep));
  const ratios = read.map((g) => duelRatios(g, d));
  // (A review reads an anchored game at the top of their rating, as everyone else's games are read; its watch keeps the anchored level.
  // Fable's point 5, Dec 2: before, a review didn't read it at all, so a climb of 150 put a full engine user out of a review's reach.)
  const rev = read.map((g, i) => (duelGameAnchored(g, d) ? duelReviewRatios(g, d) : ratios[i]!));
  // (The games' bars never read a game past Maia's range: it has its own bars. V2, the delta review's §2.)
  const inRange = ratios.map((rs) => rs.filter((r) => !r.above));
  const revIn = rev.map((rs) => rs.filter((r) => !r.above));
  const solid = inRange.filter((rs) => rs.length >= d.minCounted).length;
  const solidReview = revIn.filter((rs) => rs.length >= d.minCounted).length;
  // The strongest run of the newest games: an account that starts copying an engine is read from when it started (as CUSUM finds a change).
  // (The slow total, Fable's 1.1: the same run going on past the window, over the older games within Maia's range as a watch and a review
  // read them.)
  const run = strongestRun(
    inRange,
    revIn,
    d,
    older.map((g) => slowMoves(readOf(g, deep), d)),
  );
  // The fast path: each game alone, and each two in a row (newest first).
  const f = d.fast;
  const fg = read.map((g) => duelFastGame(g, d));
  let fast: Hit | null = null;
  let fastCross = false;
  // (An anchored game over `fast.one`, or two in a row within the range with an anchored one over `fast.two`: a watch. `fastWatchHit` is
  // the one furthest past its bar, so the strongest reason names it: the #1155 delta review's nit.)
  let fastWatchHit: { evidence: number; bar: number; games: 1 | 2 } | null = null;
  for (let i = 0; i < fg.length; i++) {
    const one = fg[i]!;
    const pair = i + 1 < fg.length ? fg[i + 1]! : null;
    const tries: Hit[] = [];
    if (one.counted >= f.minCounted) tries.push({ evidence: one.evidence, bar: f.one, counted: one.counted, games: 1, level: one.level, p: one.p, at: [i] });
    if (pair && one.counted + pair.counted >= f.minCounted) {
      const both = duelMixture([...revIn[i]!, ...revIn[i + 1]!]);
      tries.push({ evidence: both.evidence, bar: f.two, counted: both.moves, games: 2, level: Math.max(one.level, pair.level), p: both.p, at: [i, i + 1] });
    }
    const watchTries: { evidence: number; bar: number; games: 1 | 2 }[] = [];
    if (one.anchored && !one.above && one.allCounted >= f.minCounted && one.all >= f.one) watchTries.push({ evidence: one.all, bar: f.one, games: 1 });
    if (pair && !one.above && !pair.above && (one.anchored || pair.anchored) && one.allCounted + pair.allCounted >= f.minCounted) {
      const both = duelMixture([...ratios[i]!, ...ratios[i + 1]!]).evidence;
      if (both >= f.two) watchTries.push({ evidence: both, bar: f.two, games: 2 });
    }
    for (const t of watchTries) if (!fastWatchHit || t.evidence / t.bar > fastWatchHit.evidence / fastWatchHit.bar) fastWatchHit = t;
    for (const t of tries) {
      const cross = t.evidence >= t.bar;
      if (cross && !fastCross) fast = t;
      else if (!fastCross && (!fast || t.evidence - t.bar > fast.evidence - fast.bar)) fast = t;
      fastCross ||= cross;
    }
  }
  // Past Maia's range: every run of their games there in a row (1 to all of them; a short game between two others is passed over, never a
  // break), their moves together, against a bar that grows with the run (`above`: the deep check's when it read every game of the run).
  // (An anchored game whose review level, the top of their rating, is past the range is read there too, as everyone else's games are, by
  // the review bar and the watch bar there: Fable's point 5. Its anchored level, within the range, still counts toward a watch there.)
  const A = d.above;
  const past = rev.map((rs) => rs.filter((r) => r.above));
  const aboveAt = read.map((_, i) => i).filter((i) => past[i]!.length >= d.minCounted);
  let aboveRun: Run | null = null;
  let aboveReview = false;
  // (The run furthest past its watch bar: a watch past the range can come from a run other than `aboveRun`, the one nearest its review bar.)
  let aboveWatchRun: Run | null = null;
  for (let k = 1; k <= aboveAt.length; k++) {
    for (let s0 = 0; s0 + k <= aboveAt.length; s0++) {
      const at = aboveAt.slice(s0, s0 + k);
      const rs = at.flatMap((i) => past[i]!);
      if (rs.length < f.minCounted) continue;
      const m = duelMixture(rs);
      const all = deep && at.every((i) => read[i]!.deepRead);
      // (Their strength allowed for: an honest player's evidence a game grows with how far past the level they are.)
      const drift = duelAboveDrift(read[at[0]!]!, k, d);
      const run: Run = { evidence: m.evidence, bar: round2(duelAboveBar(all ? A.deep : A.review, k) + drift), watch: round2(duelAboveBar(A.watch, k) + drift), games: k, counted: rs.length, deep: all, p: m.p, at };
      const cross = m.evidence >= run.bar;
      if (cross && !aboveReview) aboveRun = run;
      else if (!aboveReview && (!aboveRun || m.evidence - run.bar > aboveRun.evidence - aboveRun.bar)) aboveRun = run;
      aboveReview ||= cross;
      if (m.evidence >= run.watch && (!aboveWatchRun || m.evidence / run.watch > aboveWatchRun.evidence / aboveWatchRun.watch)) aboveWatchRun = run;
    }
  }
  const fastWatch = fastWatchHit !== null;
  const lv = d.levels;
  // (Within Maia's range, and past it: kept apart, since the deep read stands in for the devices' within the range and is weighed beside
  // them past it. The #1127 review's S2.)
  const inReview = (solidReview >= d.minGames && run.review.total >= lv.review) || fastCross;
  const inWatch = (solid >= d.minGames && run.all.total >= lv.watch) || (solidReview >= d.minGames && run.review.total >= lv.watch) || fastWatch;
  const inLevel: DuelLevel = inReview ? "review" : inWatch ? "watch" : "none";
  const aboveWatch = aboveWatchRun !== null;
  const aboveLevel: DuelLevel = aboveReview ? "review" : aboveWatch ? "watch" : "none";
  const level: DuelLevel = RANK[inLevel] >= RANK[aboveLevel] ? inLevel : aboveLevel;
  return { read, ratios, fg, solid, solidReview, run, fast, fastCross, fastWatchHit, aboveAt, aboveRun, aboveReview, aboveWatch, aboveWatchRun, inLevel, aboveLevel, level };
}

/**
 * Hard finds (Eric, Dec 1; real games, Dec 2): past move `finds.from / 2`, the counted moves near the engine's best in positions where a person
 * at the game's level finds that at most `human.findMax` of the time, against the number such a person would find there (the sum of their
 * chances), as a z-score. An honest player stronger than their level finds a few more; a steady excess over many games is evidence.
 */
export function duelFinds(games: readonly DuelGameRead[], d: DuelSettings = FAIRPLAY.duel): { finds: number; expected: number; z: number | null; moves: number } {
  let finds = 0;
  let expected = 0;
  let v = 0;
  let moves = 0;
  for (const g of games) {
    const level = duelGameLevel(g, d);
    for (const m of countedMoves(g)) {
      if (m.ply < d.finds.from || !m.human) continue;
      const h = duelHumanClasses(m, level, d);
      if (h[0] > d.human.findMax) continue;
      moves++;
      expected += h[0];
      v += h[0] * (1 - h[0]);
      if (duelOutcome(m, d) === 0) finds++;
    }
  }
  return { finds, expected: round2(expected), z: v > 0 ? round2((finds - expected) / Math.sqrt(v)) : null, moves };
}

const when = (at: number) => new Date(at).toISOString().slice(0, 16).replace("T", " ");

/** How the two-game rule's reason starts, which the daily digest counts it by. */
export const ODDS_REASON = "1 v 1: an engine's moves";

/** The checks that set a 1 v 1 level (the review page's order reads the strongest: DuelVerdict's `signals.strongest`). */
export type DuelReason = "games" | "games in a row" | "one game" | "two games" | "past Maia's range" | "2nd/3rd choice" | "hard finds" | "timing" | "devices' numbers";

/**
 * The level's strongest reason (the #1155 review's S1): each check's evidence against its own bar at the level reached (a review's bars
 * for a review, a watch's for a watch), the one furthest past it. At watch that includes the paths only a watch takes: an anchored game
 * or pair over the fast path's bars, and the run past Maia's range furthest past its watch bar (the #1155 delta review's nit). If none is
 * past its bar, the nearest.
 */
function strongestReason(
  level: DuelLevel,
  x: {
    inR: ReturnType<typeof readGames>;
    aboveR: ReturnType<typeof readGames>;
    second: { evidence: number; reviewEvidence: number };
    solidIn: boolean;
    solidRev: boolean;
    rareFinds: { z: number | null; expected: number };
    timing: DuelTiming;
    disputes: number;
    odds: DuelOdds;
  },
  d: DuelSettings,
): { by: DuelReason; evidence: number; bar: number; over: number } | null {
  if (level === "none") return null;
  const review = level === "review";
  const tries: { by: DuelReason; evidence: number; bar: number }[] = [];
  const { inR, aboveR, second } = x;
  if (x.solidRev) tries.push({ by: "games", evidence: inR.run.review.total, bar: review ? d.levels.review : d.levels.watch });
  if (!review && x.solidIn) tries.push({ by: "games", evidence: inR.run.all.total, bar: d.levels.watch });
  if (review && x.odds.cross) tries.push({ by: "games in a row", evidence: x.odds.run!.evidence, bar: x.odds.run!.bar });
  if (inR.fast) tries.push({ by: inR.fast.games === 1 ? "one game" : "two games", evidence: inR.fast.evidence, bar: inR.fast.bar });
  if (!review && inR.fastWatchHit) tries.push({ by: inR.fastWatchHit.games === 1 ? "one game" : "two games", evidence: inR.fastWatchHit.evidence, bar: inR.fastWatchHit.bar });
  const aboveRun = review ? aboveR.aboveRun : (aboveR.aboveWatchRun ?? aboveR.aboveRun);
  if (aboveRun) tries.push({ by: "past Maia's range", evidence: aboveRun.evidence, bar: review ? aboveRun.bar : aboveRun.watch });
  if (x.solidRev) tries.push({ by: "2nd/3rd choice", evidence: second.reviewEvidence, bar: review ? d.second.review : d.second.watch });
  if (!review && x.solidIn) tries.push({ by: "2nd/3rd choice", evidence: second.evidence, bar: d.second.watch });
  if (!review && x.solidIn && d.finds.watch !== null && x.rareFinds.z !== null && x.rareFinds.expected >= d.finds.minExpected) tries.push({ by: "hard finds", evidence: x.rareFinds.z, bar: d.finds.watch });
  if (!review && d.timing.watch !== null) tries.push({ by: "timing", evidence: x.timing.score, bar: d.timing.watch });
  if (!review && d.disputeWatch !== null) tries.push({ by: "devices' numbers", evidence: x.disputes, bar: d.disputeWatch });
  const over = (t: { evidence: number; bar: number }) => (t.bar > 0 ? t.evidence / t.bar : 0);
  const past = tries.filter((t) => t.evidence >= t.bar);
  const pick = (past.length ? past : tries).reduce<(typeof tries)[number] | null>((a, t) => (!a || over(t) > over(a) ? t : a), null);
  return pick && { ...pick, evidence: round2(pick.evidence), bar: round2(pick.bar), over: round2(over(pick)) };
}

/**
 * What the odds over games in a row read beside the games (duel-odds.ts; no other check does): when games of theirs not read yet ended
 * (`waiting`), and the results of their last games before the case's last decision (`before`, newest first).
 */
export interface DuelAround {
  waiting: readonly number[];
  before: readonly DuelResult[];
}
/**
 * A player's 1 v 1 level from their checked games (any order; only `at` within `windowDays`, at most `windowGames` of the newest; the
 * slow total reads on to `slow.games` of the last `slow.days`).
 * `rating`: their hidden rating now (null: unknown). Every counted move is read by the human-move check: how much likelier an engine user
 * is to play it than a person at the game's level (who they were going in: duelAnchorLevel), as a mixture (a share of the moves an
 * engine's, critical moments with their own share). The evidence alone decides (Dec 1, simplified); three ways to a flag:
 *   - **Over the games:** the strongest run of the newest games (`minRun` or more) within Maia's range: a watch from `levels.watch`, a
 *     review from `levels.review` over the games as a review reads them (an anchored game at the top of their rating: duelReviewRatios,
 *     Fable's point 5). Never with fewer than `minGames` solid games. Past the window the run goes on over the older games given, to
 *     `slow.games` of the last `slow.days` (the slow total, Fable's 1.1: duelSlowTotal).
 *   - **The fast path** (`fast`): one game with `fast.one` evidence or more over `fast.minCounted` counted moves, or the newest two in a
 *     row with `fast.two` (an anchored game at its anchored level: a watch; at the top of their rating: a review).
 *   - **Past Maia's range** (`above`, V2): every run of their games there in a row against its own bar (`above.review`, `above.deep` when
 *     the deep check read each of them; `above.watch`); at watch there, the newest game it hasn't read goes to it (`deepFirst`).
 * Within the range the deep check's numbers replace the devices' for the games it read (`deep.inRange`, the #1127 review's S2); past it a
 * game it read is read twice, and the higher level stands (the devices' read still counts: the #1126 review's S4). A device's numbers that differed from our program's: a fact, a watch only when `disputeWatch` is on. Accuracy, results, the
 * climb, mistakes against those a person makes and page switches are facts on the case page, never points.
 * `around`: DuelAround.
 */
export function duelLevel(games: readonly DuelGameInput[], rating: number | null, now: number, d: DuelSettings = FAIRPLAY.duel, around: DuelAround = { waiting: [], before: [] }): DuelVerdict {
  const newest = games.filter((g) => g.at <= now).sort((a, b) => b.at - a.at);
  const recent = newest.filter((g) => !g.kept && g.at > now - d.windowDays * 86_400_000).slice(0, d.windowGames);
  // (The slow total's older games: past the window, within `slow.days`, the newest `slow.games` in all. Fable's 1.1. A game whose moves
  // were cleared is read from what was kept of it.)
  const older = newest.filter((g) => g.at > now - d.slow.days * 86_400_000 && !recent.includes(g)).slice(0, Math.max(0, d.slow.games - recent.length));
  const dev = readGames(recent, false, d, older);
  const dp = [...recent, ...older].some((g) => g.deep?.length) ? readGames(recent, true, d, older) : null;
  // (Which read decides: within Maia's range the deep check's numbers replace the devices' for the games it read (`deep.inRange`
  // "replace", the #1127 review's S2), past it the higher of the two stands (#1126's S4). `r` is the read that made the level, for the
  // signals and reasons.)
  const inR = !dp ? dev : d.deep.inRange === "replace" ? dp : RANK[dp.inLevel] > RANK[dev.inLevel] ? dp : dev;
  const aboveR = dp && RANK[dp.aboveLevel] > RANK[dev.aboveLevel] ? dp : dev;
  const disputes = new Set(recent.filter((g) => (g.disputed ?? 0) > 0 || (g.caused ?? 0) > 0).map((g) => g.oppId ?? g.id ?? String(g.at))).size;
  // (Never a watch while `disputeWatch` is off: the #1127 review's S1. A fact for a person either way.)
  const lied = d.disputeWatch !== null && disputes >= d.disputeWatch;
  const r = RANK[aboveR.aboveLevel] > RANK[inR.inLevel] ? aboveR : inR;
  const decided: DuelLevel = RANK[aboveR.aboveLevel] > RANK[inR.inLevel] ? aboveR.aboveLevel : inR.inLevel;
  // Dec 2, real games: an engine's 2nd or 3rd choice and hard finds over the window's games within Maia's range, on the read the main
  // check takes there (the deep check's numbers where it read a game, so the deep check, "Weigh now" and the deep-read release can lower
  // them too: the #1155 review's S3); timing over every game, on the devices' think times. As the main check's games: an anchored game
  // counts toward the 2nd/3rd check's watch at its anchored level (the #1155 review's M2: an honest improver's rating trails them), and
  // toward its review at the top of their rating within Maia's range (Fable's point 5).
  const inRange = inR.read.filter((g) => !duelGameAbove(g, d));
  const secondAll: number[] = [];
  const secondRev: number[] = [];
  for (const g of inRange) {
    const level = duelGameLevel(g, d);
    const top = duelReviewTop(g, d);
    for (const m of countedMoves(g)) {
      const x = duelSecondRatio(m, level, d);
      if (x !== null) secondAll.push(x);
      if (!top) {
        if (x !== null) secondRev.push(x);
      } else if (!top.above && m.humanTop) {
        const y = duelSecondRatio({ ...m, human: m.humanTop }, top.level, d);
        if (y !== null) secondRev.push(y);
      }
    }
  }
  const sec = mixtureFit(secondAll);
  const secRev = mixtureFit(secondRev);
  const second = { evidence: round2(sec.evidence), reviewEvidence: round2(secRev.evidence), p: round2(sec.p), moves: secondAll.length, reviewMoves: secondRev.length };
  const rareFinds = duelFinds(inRange, d);
  const timing = duelTiming(recent, d);
  const solidIn = inR.solid >= d.minGames;
  const solidRev = inR.solidReview >= d.minGames;
  const secondReview = solidRev && second.reviewEvidence >= d.second.review;
  const secondWatch = (solidIn && second.evidence >= d.second.watch) || (solidRev && second.reviewEvidence >= d.second.watch);
  // (Hard finds and timing never flag while their bars are null (Dec 2: shown to a person as facts; the #1155 review's S2).)
  const findsWatch = solidIn && d.finds.watch !== null && rareFinds.z !== null && rareFinds.expected >= d.finds.minExpected && rareFinds.z >= d.finds.watch;
  const timingWatch = d.timing.watch !== null && timing.score >= d.timing.watch;
  // (A review stands only when the later moves agree on the read that made it (`guard`); otherwise it's a watch.)
  const agreed = (x: ReturnType<typeof readGames>) => duelLaterAgrees(x.read, d);
  const inReview = inR.inLevel === "review" || secondReview;
  const pastReview = aboveR.aboveLevel === "review";
  const stands = (inReview && agreed(inR)) || (pastReview && agreed(aboveR));
  const guarded = (inReview || pastReview) && !stands;
  // (The odds over games in a row, on the devices' and our program's numbers: its own check of the later moves, and no minimum of counted moves.)
  const odds = duelOdds(recent, [...newest.filter((g) => !recent.includes(g) && g.at < (recent.at(-1)?.at ?? 0)), ...around.before], d, around.waiting);
  const level: DuelLevel = stands || odds.cross ? "review" : decided !== "none" || lied || guarded || secondWatch || findsWatch || timingWatch ? "watch" : "none";
  // (The level's strongest reason, each against its own bar at that level, for the review page's order: the #1155 review's S1, so a
  // review by the 2nd/3rd check with no main evidence doesn't sit at the bottom of the list.)
  const strongest = strongestReason(level, { inR, aboveR, second, solidIn, solidRev, rareFinds, timing, disputes, odds }, d);
  // Facts for a person, never points (Dec 1, simplified): strength against what their rating shows, results, the climb, mistakes.
  const losses = recent.flatMap((g) => countedMoves(g).map((m) => m.loss));
  const perf = matchPerf(losses);
  const ratings = recent.map((g) => g.rating).filter((x): x is number => x !== null);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : rating;
  const expected = avgRating === null ? null : Math.round(duelExpected(avgRating, d));
  const rated = recent.filter((g) => g.score !== null && g.rating !== null && g.opp !== null);
  const points = rated.reduce((t, g) => t + g.score!, 0);
  const expectedPoints = rated.reduce((t, g) => t + elo(g.rating!, g.opp!), 0);
  const variance = rated.reduce((t, g) => t + elo(g.rating!, g.opp!) * (1 - elo(g.rating!, g.opp!)), 0);
  const z = rated.length >= d.minGames && variance > 0 ? round2((points - expectedPoints) / Math.sqrt(variance)) : null;
  const from = recent[0]?.anchor ?? null;
  const unexplained = from !== null && rating !== null ? Math.round(rating - from - d.human.anchor.growth) : null;
  const slowRun = inR.run.review.games > d.windowGames ? inR.run.review : inR.run.all.games > d.windowGames ? inR.run.all : null;
  const flat = inR.ratios.flat();
  const mistakes = duelMistakes(inR.ratios.flatMap((rs) => rs.filter((x) => !x.above)));
  const away = recent.reduce((t, g) => t + g.moves.reduce((s, m) => s + (m.away ?? 0), 0), 0);
  const aboveGames = inR.fg.filter((g) => g.above).length;
  const anchoredGames = inR.fg.filter((g) => g.anchored).length;
  // (Anchored games with counted moves none of which our residents' program has priced at the top of their rating yet: no review read.
  // Only games that kept their review level: one settled before the second pricing never gets it (the #1157 review's N1).)
  const anchoredUnpriced = inR.read.filter((g) => typeof g.top === "number" && duelGameAnchored(g, d) && countedMoves(g).length && !countedMoves(g).some((m) => m.humanTop)).length;
  const anchored = recent.length ? duelGameAnchored(recent[0]!, d) : false;
  // (At watch past Maia's range, short of a review: the games there the deep check hasn't read, newest first, none while one has. The
  // server asks for the newest it hasn't given up on: one unreadable game used to keep every older one from being asked for.)
  const deepFirst =
    level === "watch" && dev.aboveWatch && !dev.aboveAt.some((i) => recent[i]!.deep?.length)
      ? dev.aboveAt
          .map((i) => recent[i]!.id)
          .filter((id): id is string => !!id)
      : [];
  const signals: DuelVerdict["signals"] = {
    games: recent.length,
    solid: inR.solid,
    counted: losses.length,
    evidence: inR.run.all.total,
    reviewEvidence: inR.run.review.total,
    runGames: inR.run.games,
    slow: slowRun && { games: slowRun.games, older: older.length, summaries: older.filter((g) => g.kept).length, moves: slowRun.evidence, allowed: round2(d.slow.step * (slowRun.games - d.windowGames)), total: slowRun.total },
    p: inR.run.all.p,
    pCrit: inR.run.all.pCrit,
    crit: inR.run.all.crit,
    finds: flat.filter((x) => x.find).length,
    priced: flat.length,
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
    to: rating === null ? null : Math.round(rating),
    unexplained,
    mistakes,
    away,
    deep: recent.filter((g) => g.deep?.length).length,
    read: r === dev ? "devices" : "deep",
    above: aboveGames,
    anchoredGames,
    anchored,
    fast: inR.fast && { evidence: inR.fast.evidence, bar: inR.fast.bar, counted: inR.fast.counted, games: inR.fast.games, level: inR.fast.level, p: inR.fast.p },
    aboveRun: aboveR.aboveRun && { evidence: aboveR.aboveRun.evidence, bar: aboveR.aboveRun.bar, watch: aboveR.aboveRun.watch, games: aboveR.aboveRun.games, counted: aboveR.aboveRun.counted, deep: aboveR.aboveRun.deep, p: aboveR.aboveRun.p },
    disputes,
    odds,
    second,
    rareFinds,
    timing,
    strongest,
  };
  const pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0}%`;
  const h = d.human;
  // (First where it alone makes the level: the digest counts the players this rule alone moved by it.)
  const inARow = odds.cross && odds.run
      ? [`${ODDS_REASON} over ${odds.run.games} games in a row: the odds reach ${odds.run.evidence} over ${odds.run.moves} moves, won positions included (the bar ${odds.run.bar}${odds.run.mix ? ", read as somebody mixing in its 2nd and 3rd choices" : ""}), and ${odds.run.late} past each game's first ${d.odds.late.after} (at least ${d.odds.late.least})`]
      : [];
  const reasons = [
    ...(stands ? [] : inARow),
    `1 v 1: ${recent.length} games (${inR.solid} with ${d.minCounted}+ moves read), evidence ${signals.evidence}${signals.reviewEvidence !== signals.evidence ? ` (${signals.reviewEvidence} over the games a review reads)` : ""} over the newest ${inR.run.games} games against a person at ${signals.level ?? "?"}, an engine's on ${Math.round(100 * signals.p)}% of moves (${Math.round(100 * signals.pCrit)}% of ${signals.crit} critical moments); ${signals.finds} moves near the engine's best that a person at that level almost never finds; ${pct(signals.best, losses.length)} near the engine's best${signals.read === "deep" ? "; read on the deep check's numbers" : ""}`,
    ...(stands ? inARow : []),
    ...(signals.slow
      ? [
          `the slow total: over their newest ${signals.slow.games} games (${signals.slow.older} past the newest ${recent.length}${signals.slow.summaries ? `, ${signals.slow.summaries} of them cleared and read from their summaries` : ""}) the moves read ${signals.slow.moves}, less ${signals.slow.allowed} allowed for the games past the newest ${d.windowGames}: ${signals.slow.total} (the bars ${d.levels.watch} for a watch, ${d.levels.review} for a review)`,
        ]
      : []),
    ...(inR.fastCross && inR.fast
      ? [`${inR.fast.games === 1 ? "one game reads" : "two games in a row read"} as an engine's: evidence ${inR.fast.evidence} over ${inR.fast.counted} counted moves (the bar ${inR.fast.bar}), against a person at ${inR.fast.level}, an engine's on ${Math.round(100 * inR.fast.p)}% of moves (ended ${inR.fast.at.map((i) => when(recent[i]!.at)).join(", ")} UTC)`]
      : []),
    ...(aboveGames ? [`${aboveGames} of these games ${aboveGames === 1 ? "is" : "are"} read past the top of Maia's range (${h.levelMax}): measured against a weaker person than they are, they count only toward their own bars, which grow with the number of games in a row`] : []),
    ...(aboveR.aboveReview && aboveR.aboveRun
      ? [`${aboveR.aboveRun.games === 1 ? "one game" : `${aboveR.aboveRun.games} games in a row`} past Maia's range ${aboveR.aboveRun.games === 1 ? "reads" : "read"} as an engine's: evidence ${aboveR.aboveRun.evidence} over ${aboveR.aboveRun.counted} counted moves (the bar ${aboveR.aboveRun.bar}${aboveR.aboveRun.deep ? ", the deep check's" : ""}), an engine's on ${Math.round(100 * aboveR.aboveRun.p)}% of moves (ended ${aboveR.aboveRun.at.map((i) => when(recent[i]!.at)).join(", ")} UTC)`]
      : []),
    ...(deepFirst.length ? ["their newest game past Maia's range goes to the deep check, which tells an engine's moves from a strong player's far better than the devices' numbers"] : []),
    ...(anchoredGames
      ? [
          `${anchoredGames} of these games ${anchoredGames === 1 ? "is" : "are"} read below the top of their rating for a watch, held down by their rating ${h.anchor.games} games before (an honest improver's rating trails them). A review reads ${anchoredGames === 1 ? "it" : "them"} at the top of their rating, as everyone's games are read${anchoredUnpriced ? `; ${anchoredUnpriced} not priced there yet` : ""}.`,
        ]
      : []),
    ...(secondWatch || secondReview
      ? [`their moves read as an engine's 2nd or 3rd choice: evidence ${second.evidence} over ${second.moves} moves${second.reviewEvidence !== second.evidence ? ` (${second.reviewEvidence} over the ${second.reviewMoves} moves a review reads, an anchored game's at the top of their rating)` : ""} (the bars ${d.second.watch} for a watch, ${d.second.review} for a review), on ${Math.round(100 * second.p)}% of moves`]
      : []),
    ...(findsWatch
      ? [`past move ${Math.round(d.finds.from / 2)} they found ${rareFinds.finds} moves near the engine's best where a person at their level finds about ${rareFinds.expected} (z ${rareFinds.z}; the bar ${d.finds.watch}, a watch)`]
      : []),
    ...(timingWatch
      ? [`their timing reads as a relay: score ${timing.score} over ${timing.moves} moves (the bar ${d.timing.watch}, a watch only: a bad connection or a slow phone changes timing too)`]
      : []),
    ...(guarded ? [`past a review's bar, but not enough on the later moves alone (after each game's first ${d.guard.after} counted ones; the bar ${d.guard.evidence}), so a watch`] : []),
    ...(lied ? [`their device's numbers differed from our program's on the same build in games against ${disputes} different opponents`] : []),
    `facts for a person, never scored: strength ${perf ?? "?"} against ${expected ?? "?"} for their rating; results ${points} of ${rated.length} against ${signals.expectedPoints} expected${z === null ? "" : ` (z ${z})`}; rating ${signals.from ?? "?"} to ${signals.to ?? "?"} over their last ${h.anchor.games} games; ${mistakes.made} mistakes against ${mistakes.expected} a person at their level makes${mistakes.z === null ? "" : ` (z ${mistakes.z})`}; ${away} page switches while moving${disputes && !lied ? `; their device's numbers differed from our program's on the same build in games against ${disputes} different opponents` : ""}`,
  ];
  return { level, score: signals.evidence, reasons: level === "none" ? [] : reasons, signals, deepFirst };
}

/**
 * The moves the deep check scores in a position (one search, `deep.group` of them): the move played, the judge's best, the moves Maia gives a
 * person at the level `deep.realChance` or more, then Maia's next likeliest (`maia`: her chances, likeliest first).
 */
export function duelDeepGroup(played: string, best: string | null, maia: readonly { move: string; p: number }[], d: DuelSettings = FAIRPLAY.duel): string[] {
  const out = [played, ...(best ? [best] : [])];
  for (const m of maia) if (m.p >= d.deep.realChance) out.push(m.move);
  for (const m of maia) out.push(m.move);
  return [...new Set(out)].slice(0, d.deep.group);
}

/** What the deep check's order reads of a side waiting for it. */
export interface DuelDeepCandidate {
  /** Named in a report, or a player in it is in review (a person is waiting). */
  reported: boolean;
  /**
   * The player may be a pooled player's new account (Fable 1.4: server fairplay.ts banCheck's link, a watch): every game of theirs first,
   * as a reported one.
   */
  linked?: boolean;
  /** The tier it was asked at (kept on the row: a player at watch's new game 0, the verdict's ask past Maia's range 1). */
  asked?: number | null;
  /** The player is at watch: their other games tier 1 (the delta review, D2). */
  watch?: boolean;
  /** When the deep check last failed on this side (it waits behind the others of its tier: the delta review, S-b). */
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
 * The deep check's tier: 0 the games of a player in review or with a cheating report's place (`reported`), a possible new account of a pooled player's (`linked`), and the new
 * games of a player at watch or review; 1 a player at watch's other games, the verdict's ask past Maia's range, and upsets (a win over
 * someone `upsetGap` or more above); 2 new accounts (fewer than `newGames` games) or fast risers (`riseGap` over their last `riseGames`); 3
 * the rest (never asked for).
 */
export function duelDeepTier(c: DuelDeepCandidate, d: DuelSettings = FAIRPLAY.duel): 0 | 1 | 2 | 3 {
  const s = d.deep;
  const own = (): 0 | 1 | 2 | 3 => {
    if (c.reported || c.linked) return 0;
    if (c.watch) return 1;
    if (c.won && c.rating !== null && c.opp !== null && c.opp - c.rating >= s.upsetGap) return 1;
    if ((c.games !== null && c.games < s.newGames) || (c.rise !== null && c.rise >= s.riseGap)) return 2;
    return 3;
  };
  return Math.min(own(), c.asked ?? 3) as 0 | 1 | 2 | 3;
}

/**
 * Candidates in the deep check's order: tier first; within it, a side it failed on recently last (the oldest failure first), reported
 * games first (a person is waiting), then the newest first.
 */
export function duelDeepOrder<T extends DuelDeepCandidate>(cs: readonly T[], d: DuelSettings = FAIRPLAY.duel): T[] {
  const failed = (c: T) => (c.failedAt ?? null) !== null;
  return [...cs].sort(
    (a, b) =>
      duelDeepTier(a, d) - duelDeepTier(b, d) ||
      Number(failed(a)) - Number(failed(b)) ||
      (failed(a) && failed(b) ? a.failedAt! - b.failedAt! : 0) ||
      Number(b.reported) - Number(a.reported) ||
      b.endedAt - a.endedAt,
  );
}
