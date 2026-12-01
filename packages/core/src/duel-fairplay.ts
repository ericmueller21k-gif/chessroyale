/**
 * Ranked 1 v 1's fair play (pure; shared by the server and the simulation): each game's checked moves become signals, a player's recent
 * games a 1 v 1 suspicion score and level, and the engine server's sampling order when its budget is short. FAIRPLAY.duel has every
 * number; reports/fairplay-duel.md how they were tuned; docs/decisions/2026-12-01-duel-detection.md why.
 *
 * A 1 v 1 move is judged as the crowd's are (core/fairplay.ts): which positions count (skipReason, with no crowd: the opening, forced and
 * only moves, recaptures, positions already decided don't), how close the pick is to the engine's best, and how likely an honest player of
 * the strength shown would be to pick that close (honest chances fitted on Stockfish's limited strength and Maia's people), against an
 * engine user's. With no crowd to say how hard a position is, the engine's own numbers do: a best move whose nearest rival loses
 * `hardGap` points or more is a hard find. Evidence adds up over a player's recent games, never one game.
 */
import { FAIRPLAY } from "./settings.ts";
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
}

/** Who checked a game's moves: both players' devices (each player's moves from the other's device), or the engine server. */
export type DuelSource = "devices" | "server";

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

/** One player's side of one game, summed up. */
export interface DuelGameSignals {
  /** Moves checked, and those that count (duelSkip). */
  moves: number;
  counted: number;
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
  /** The evidence (summed over counted moves) and the strength it was measured against. */
  evidence: number;
  strength: number;
}

/** A game's counted losses (duelSkip's moves). */
const countedLosses = (g: Pick<DuelGameInput, "moves">): number[] => g.moves.filter((m) => duelSkip(m) === null).map((m) => m.loss);

/**
 * The strength each game's evidence is measured against: the higher of what the player's rating shows (`duelExpected`; 1,500's with no
 * rating) and the strength of their other games here (core's matchPerf over their counted moves), never above `strengthCap`. Never the
 * game's own: a game played well would be measured against a stronger player and hide its own evidence. A strong newcomer is measured
 * against the strength they show, not their new rating; past the cap, playing like an engine is itself the evidence.
 */
export function duelStrengths(games: readonly Pick<DuelGameInput, "moves" | "rating">[], d: DuelSettings = FAIRPLAY.duel): number[] {
  const losses = games.map(countedLosses);
  return games.map((g, i) => {
    const others = losses.flatMap((l, j) => (j === i ? [] : l));
    const perf = matchPerf(others);
    const ref = duelExpected(g.rating ?? 1500, d);
    return Math.round(Math.min(d.strengthCap, Math.max(ref, perf ?? ref)));
  });
}

/** A game's signals, its evidence measured against `strength` (duelStrengths). */
export function duelGameSignals(g: Pick<DuelGameInput, "moves">, strength: number, d: DuelSettings = FAIRPLAY.duel): DuelGameSignals {
  const counted = g.moves.filter((m) => duelSkip(m) === null);
  const losses = counted.map((m) => m.loss);
  const out = { best: 0, good: 0, mistakes: 0, hard: 0, hardFinds: 0, evidence: 0 };
  for (const m of counted) {
    const e = duelMoveEvidence(m, strength, d);
    out.evidence += e.evidence;
    if (e.outcome === 0) out.best++;
    else if (e.outcome === 1) out.good++;
    else out.mistakes++;
    if (duelHard(m, d)) {
      out.hard++;
      if (e.outcome === 0) out.hardFinds++;
    }
  }
  return {
    moves: g.moves.length,
    counted: counted.length,
    perf: matchPerf(losses),
    avgLoss: losses.length ? round2(losses.reduce((a, b) => a + b, 0) / losses.length) : null,
    ...out,
    evidence: round2(out.evidence),
    strength,
  };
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
    /** The evidence: the strongest run of the newest games (`runGames` of them, at least `minRun` or all there are), their evidence added up. */
    evidence: number;
    runGames: number;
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
    /** Their rating at the window's first game and now, and the rise their accuracy doesn't explain. */
    from: number | null;
    to: number | null;
    unexplained: number | null;
    /** Games the engine server checked (the rest: the devices). */
    server: number;
  };
  parts: { evidence: number; accuracy: number; results: number; rise: number };
}

const elo = (me: number, opp: number) => 1 / (1 + 10 ** ((opp - me) / 400));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * A player's 1 v 1 level from their checked games (any order; only `at` within `windowDays`, at most `windowGames` of the newest).
 * `rating`: their hidden rating now (null: unknown). The evidence adds up over the games; accuracy, results and a rise past what accuracy
 * explains add points; a review also needs `levels.evidenceMin` evidence, so results and ratings never flag anyone alone. Nothing with
 * fewer than `minGames` solid games (`minCounted` counted moves or more each): never one game.
 */
export function duelLevel(games: readonly DuelGameInput[], rating: number | null, now: number, d: DuelSettings = FAIRPLAY.duel): DuelVerdict {
  const recent = games
    .filter((g) => g.at > now - d.windowDays * 86_400_000 && g.at <= now)
    .sort((a, b) => b.at - a.at)
    .slice(0, d.windowGames);
  const strengths = duelStrengths(recent, d);
  const each = recent.map((g, i) => ({ g, s: duelGameSignals(g, strengths[i]!, d) }));
  const solid = each.filter((x) => x.s.counted >= d.minCounted).length;
  const sum = (f: (x: (typeof each)[number]) => number) => each.reduce((t, x) => t + f(x), 0);
  // The evidence: the strongest run of the newest games (the newest `minRun` or more, each run's evidence added up), so an account that
  // starts copying an engine is read from when it started, not held back by the honest games before (a change, as CUSUM finds one).
  let run = 0;
  let evidence = -Infinity;
  let runGames = 0;
  each.forEach((x, i) => {
    run += x.s.evidence;
    if (i + 1 >= Math.min(d.minRun, each.length) && run > evidence) {
      evidence = run;
      runGames = i + 1;
    }
  });
  evidence = each.length ? round2(evidence) : 0;
  const losses = recent.flatMap(countedLosses);
  const perf = matchPerf(losses);
  const ratings = recent.map((g) => g.rating).filter((r): r is number => r !== null);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : rating;
  const expected = avgRating === null ? null : Math.round(duelExpected(avgRating, d));
  // Results against the hidden ratings before each game (Elo's expected score).
  const rated = recent.filter((g) => g.score !== null && g.rating !== null && g.opp !== null);
  const points = rated.reduce((t, g) => t + g.score!, 0);
  const expectedPoints = rated.reduce((t, g) => t + elo(g.rating!, g.opp!), 0);
  const variance = rated.reduce((t, g) => t + elo(g.rating!, g.opp!) * (1 - elo(g.rating!, g.opp!)), 0);
  const z = rated.length >= d.minGames && variance > 0 ? round2((points - expectedPoints) / Math.sqrt(variance)) : null;
  // The rise: from the window's oldest game's rating to now, less what their accuracy shows them to be.
  const oldest = [...recent].reverse().find((g) => g.rating !== null);
  const from = oldest?.rating ?? null;
  const to = rating;
  const unexplained = from !== null && to !== null && perf !== null ? Math.round(to - from - Math.max(0, duelRatingFor(perf, d) - from)) : null;
  const sc = d.score;
  const parts = {
    evidence: clamp(evidence * sc.evidencePer, 0, sc.evidenceMax),
    accuracy: perf !== null && expected !== null && perf - expected >= sc.accFrom ? clamp(1 + (perf - expected - sc.accFrom) / sc.accPer, 0, sc.accMax) : 0,
    results: z !== null && z >= sc.zFrom ? clamp(1 + (z - sc.zFrom) * sc.zPer, 0, sc.zMax) : 0,
    rise: unexplained !== null && unexplained >= sc.riseFrom ? clamp(1 + (unexplained - sc.riseFrom) / sc.risePer, 0, sc.riseMax) : 0,
  };
  const score = round2(parts.evidence + parts.accuracy + parts.results + parts.rise);
  const signals: DuelVerdict["signals"] = {
    games: recent.length,
    solid,
    counted: losses.length,
    evidence,
    runGames,
    perf,
    expected,
    best: sum((x) => x.s.best),
    hard: sum((x) => x.s.hard),
    hardFinds: sum((x) => x.s.hardFinds),
    rated: rated.length,
    points,
    expectedPoints: round2(expectedPoints),
    z,
    from: from === null ? null : Math.round(from),
    to: to === null ? null : Math.round(to),
    unexplained,
    server: recent.filter((g) => g.source === "server").length,
  };
  const roundParts = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round2(v)])) as DuelVerdict["parts"];
  const pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0}%`;
  const reasons = [
    `1 v 1: ${recent.length} games (${solid} with ${d.minCounted}+ counted moves), score ${score}: evidence ${evidence} over the newest ${runGames} games (${losses.length} counted moves in all), ${pct(signals.best, losses.length)} near the engine's best, hard finds ${signals.hardFinds}/${signals.hard}`,
    ...(roundParts.accuracy ? [`strength ${perf} against ${expected} for their rating`] : []),
    ...(roundParts.results ? [`results ${points} of ${rated.length} against ${signals.expectedPoints} expected (z ${z})`] : []),
    ...(roundParts.rise ? [`rating ${signals.from} to ${signals.to}, ${unexplained} more than their accuracy explains`] : []),
  ];
  const lv = d.levels;
  const level: DuelLevel = solid < d.minGames ? "none" : score >= lv.review && evidence >= lv.evidenceMin ? "review" : score >= lv.watch && evidence >= lv.watchEvidence ? "watch" : "none";
  return { level, score, reasons: level === "none" ? [] : reasons, signals, parts: roundParts };
}

/** What the sampling order reads of a game waiting for the engine server. */
export interface DuelServerCandidate {
  /** Named in a report, or a player in it is in review (a person is waiting). */
  reported: boolean;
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
 * The engine server's order when its budget is short (Eric's brief, Dec 1): 0 reported games (and a player in review's), 1 upsets (a win
 * over someone `upsetGap` or more above), 2 new accounts (fewer than `newGames` games) or fast risers (`riseGap` over their last
 * `riseGames`), 3 the rest.
 */
export function duelServerTier(c: DuelServerCandidate, d: DuelSettings = FAIRPLAY.duel): 0 | 1 | 2 | 3 {
  const s = d.server;
  if (c.reported) return 0;
  if (c.won && c.rating !== null && c.opp !== null && c.opp - c.rating >= s.upsetGap) return 1;
  if ((c.games !== null && c.games < s.newGames) || (c.rise !== null && c.rise >= s.riseGap)) return 2;
  return 3;
}

/** Candidates in the engine server's order: tier first, then the newest game first. */
export function duelServerOrder<T extends DuelServerCandidate>(cs: readonly T[], d: DuelSettings = FAIRPLAY.duel): T[] {
  return [...cs].sort((a, b) => duelServerTier(a, d) - duelServerTier(b, d) || b.endedAt - a.endedAt);
}
