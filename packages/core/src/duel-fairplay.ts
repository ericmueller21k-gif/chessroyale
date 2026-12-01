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
  /** Moves checked, and those that count (duelSkip); of those, the ones both devices, a resident's program or the server agreed on. */
  moves: number;
  counted: number;
  verifiedCounted: number;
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
  /**
   * The evidence, measured against `strength`: over every counted move, a single device's (`alone`) at most `aloneCap` (a watch reads
   * it), and over the verified moves alone (a review reads only that).
   */
  evidence: number;
  verified: number;
  strength: number;
}

/** A game's counted moves (duelSkip), all of them or only the verified ones. */
const countedMoves = (g: Pick<DuelGameInput, "moves">, verifiedOnly = false): DuelMove[] => g.moves.filter((m) => duelSkip(m) === null && !(verifiedOnly && m.alone));
const countedLosses = (g: Pick<DuelGameInput, "moves">, verifiedOnly = false): number[] => countedMoves(g, verifiedOnly).map((m) => m.loss);

/**
 * The strength each game's evidence is measured against: the higher of what the player's rating shows (`duelExpected`; 1,500's with no
 * rating) and the strength of their other games here (core's matchPerf over their counted moves), never above `strengthCap`. Never the
 * game's own: a game played well would be measured against a stronger player and hide its own evidence. A strong newcomer is measured
 * against the strength they show, not their new rating; past the cap, playing like an engine is itself the evidence.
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

/** A game's signals, its evidence measured against `strength` (duelStrengths). */
export function duelGameSignals(g: Pick<DuelGameInput, "moves">, strength: number, d: DuelSettings = FAIRPLAY.duel): DuelGameSignals {
  const counted = countedMoves(g);
  const losses = counted.map((m) => m.loss);
  const out = { best: 0, good: 0, mistakes: 0, hard: 0, hardFinds: 0, verifiedCounted: 0 };
  let verified = 0;
  let alone = 0;
  for (const m of counted) {
    const e = duelMoveEvidence(m, strength, d);
    if (m.alone) alone += e.evidence;
    else {
      verified += e.evidence;
      out.verifiedCounted++;
    }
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
    evidence: round2(verified + Math.min(d.aloneCap, alone)),
    verified: round2(verified),
    strength,
  };
}

/**
 * The strength the fast path measures one game against (FAIRPLAY.duel.fast): what an honest player shows at the top of the rating their
 * account had going in, its rating plus `rdTimes` deviations (a new account's is wide, so a strong newcomer is measured as a strong
 * player; a settled one's narrow), never above `strengthCap`. Rating-relative: a strong player needs more evidence.
 */
export function duelFastStrength(g: Pick<DuelGameInput, "rating" | "rd">, d: DuelSettings = FAIRPLAY.duel): number {
  const r = RANKED_1V1.rating;
  return Math.round(Math.min(d.strengthCap, duelExpected((g.rating ?? r.start) + d.fast.rdTimes * (g.rd ?? r.startRd), d)));
}

/** The fast path's read of one game: its evidence over verified moves and over every known move, and what its unscored plies could add. */
export interface DuelFastGame {
  /** Evidence and counted moves, verified only (a flag reads these). */
  evidence: number;
  counted: number;
  /** Over every move known (a single device's too), and that scaled up over the plies nobody scored yet (`missing`). */
  known: number;
  knownCounted: number;
  projected: number;
  strength: number;
}

/** One game as the fast path reads it (duelFastStrength's strength). */
export function duelFastGame(g: Pick<DuelGameInput, "moves" | "rating" | "rd" | "missing">, d: DuelSettings = FAIRPLAY.duel): DuelFastGame {
  const strength = duelFastStrength(g, d);
  let evidence = 0;
  let counted = 0;
  let known = 0;
  let knownCounted = 0;
  for (const m of countedMoves(g)) {
    const e = duelMoveEvidence(m, strength, d).evidence;
    known += e;
    knownCounted++;
    if (!m.alone) {
      evidence += e;
      counted++;
    }
  }
  const missing = g.missing ?? 0;
  const scale = g.moves.length ? (g.moves.length + missing) / g.moves.length : 1;
  return { evidence: round2(evidence), counted, known: round2(known), knownCounted, projected: round2(known > 0 ? known * scale : known), strength };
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
     * The evidence: the strongest run of the newest games (`runGames` of them, at least `minRun` or all there are), their evidence added
     * up; and the same over the moves both devices, a resident's program or the server agreed on (`verified`: a review reads only that).
     */
    evidence: number;
    verified: number;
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
    /** Games the engine server checked (the rest: the devices or a resident's program). */
    server: number;
    /**
     * The fast path: the strongest single game (or the newest two in a row) on verified moves, its evidence against the bar, the counted
     * moves and the strength measured against (null: no game with `fast.minCounted` verified counted moves).
     */
    fast: { evidence: number; bar: number; counted: number; games: 1 | 2; strength: number } | null;
    /** Different opponents in whose games the two devices disputed each other's numbers, still charged to this player (M1; D1). */
    disputes: number;
  };
  parts: { evidence: number; accuracy: number; results: number; rise: number };
  /**
   * Games (their `id`) the engine server should check first (tier 0): their moves one device sent alone, or never scored, could carry a
   * flag the verified moves don't yet (the fast path's bar crossed on them, or a watch or review read from them).
   */
  serverFirst: string[];
}

const elo = (me: number, opp: number) => 1 / (1 + 10 ** ((opp - me) / 400));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round2 = (x: number) => Math.round(x * 100) / 100;

/** The strongest run of the newest games (the newest `minRun` or more, each run's evidence added up), and how many games it spans. */
function strongestRun(evidence: readonly number[], d: DuelSettings): { evidence: number; games: number } {
  let run = 0;
  let best = -Infinity;
  let games = 0;
  evidence.forEach((e, i) => {
    run += e;
    if (i + 1 >= Math.min(d.minRun, evidence.length) && run > best) {
      best = run;
      games = i + 1;
    }
  });
  return { evidence: evidence.length ? round2(best) : 0, games };
}

/**
 * A player's 1 v 1 level from their checked games (any order; only `at` within `windowDays`, at most `windowGames` of the newest).
 * `rating`: their hidden rating now (null: unknown). Two ways to a flag:
 *   - **Over the games:** the evidence adds up over them; accuracy, results and a rise past what accuracy explains add points; a review
 *     also needs `levels.evidenceMin` evidence, so results and ratings never flag anyone alone. Nothing with fewer than `minGames` solid
 *     games (`minCounted` counted moves or more each).
 *   - **The fast path** (`fast`): one game with `fast.one` evidence or more over `fast.minCounted` verified counted moves, or the newest
 *     two in a row with `fast.two`, each measured against the top of the rating their account had going in (duelFastStrength).
 * A review reads only verified moves (both devices agreed, a resident's program or the engine server); every move a single device sent
 * counts toward a watch (at most `aloneCap` a game), and the games whose unverified moves would carry more go to the server first.
 * Disputes on their own moves against `disputeWatch` different opponents: a watch.
 */
export function duelLevel(games: readonly DuelGameInput[], rating: number | null, now: number, d: DuelSettings = FAIRPLAY.duel): DuelVerdict {
  const recent = games
    .filter((g) => g.at > now - d.windowDays * 86_400_000 && g.at <= now)
    .sort((a, b) => b.at - a.at)
    .slice(0, d.windowGames);
  const strengths = duelStrengths(recent, d);
  const each = recent.map((g, i) => ({ g, s: duelGameSignals(g, strengths[i]!, d) }));
  const solid = each.filter((x) => x.s.counted >= d.minCounted).length;
  const solidVerified = each.filter((x) => x.s.verifiedCounted >= d.minCounted).length;
  const sum = (f: (x: (typeof each)[number]) => number) => each.reduce((t, x) => t + f(x), 0);
  // The evidence: the strongest run of the newest games, so an account that starts copying an engine is read from when it started, not
  // held back by the honest games before (a change, as CUSUM finds one). Over every move (a watch), and verified moves only (a review).
  const all = strongestRun(each.map((x) => x.s.evidence), d);
  const ver = strongestRun(each.map((x) => x.s.verified), d);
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
  // The rise: from the window's oldest game's rating to now, less what their accuracy shows them to be.
  const oldest = [...recent].reverse().find((g) => g.rating !== null);
  const from = oldest?.rating ?? null;
  const to = rating;
  const unexplainedBy = (p: number | null) => (from !== null && to !== null && p !== null ? Math.round(to - from - Math.max(0, duelRatingFor(p, d) - from)) : null);
  const unexplained = unexplainedBy(perf);
  const sc = d.score;
  const partsOf = (evidence: number, p: number | null) => {
    const un = unexplainedBy(p);
    return {
      evidence: clamp(evidence * sc.evidencePer, 0, sc.evidenceMax),
      accuracy: p !== null && expected !== null && p - expected >= sc.accFrom ? clamp(1 + (p - expected - sc.accFrom) / sc.accPer, 0, sc.accMax) : 0,
      results: z !== null && z >= sc.zFrom ? clamp(1 + (z - sc.zFrom) * sc.zPer, 0, sc.zMax) : 0,
      rise: un !== null && un >= sc.riseFrom ? clamp(1 + (un - sc.riseFrom) / sc.risePer, 0, sc.riseMax) : 0,
    };
  };
  const total = (p: ReturnType<typeof partsOf>) => round2(p.evidence + p.accuracy + p.results + p.rise);
  const parts = partsOf(all.evidence, perf);
  const score = total(parts);
  const scoreVerified = total(partsOf(ver.evidence, perfVerified));
  // The fast path: each game alone, and each two in a row (newest first), on verified moves; on every known move for the server's order.
  const f = d.fast;
  const fg = recent.map((g) => duelFastGame(g, d));
  type Hit = { evidence: number; bar: number; counted: number; games: 1 | 2; strength: number; at: number[] };
  let fast: Hit | null = null;
  let fastCross = false;
  const pending = new Set<number>();
  const unverified = (i: number) => (recent[i]!.missing ?? 0) > 0 || recent[i]!.moves.some((m) => m.alone);
  const knownOf = (i: number) => ({ ev: Math.max(fg[i]!.known, fg[i]!.projected), n: fg[i]!.knownCounted + (recent[i]!.missing ?? 0) });
  for (let i = 0; i < fg.length; i++) {
    const one = fg[i]!;
    const pair = i + 1 < fg.length ? fg[i + 1]! : null;
    const tries: Hit[] = [];
    if (one.counted >= f.minCounted) tries.push({ evidence: one.evidence, bar: f.one, counted: one.counted, games: 1, strength: one.strength, at: [i] });
    if (pair && one.counted + pair.counted >= f.minCounted)
      tries.push({ evidence: round2(one.evidence + pair.evidence), bar: f.two, counted: one.counted + pair.counted, games: 2, strength: Math.max(one.strength, pair.strength), at: [i, i + 1] });
    for (const t of tries) {
      const cross = t.evidence >= t.bar;
      if (cross && !fastCross) fast = t;
      else if (!fastCross && (!fast || t.evidence - t.bar > fast.evidence - fast.bar)) fast = t;
      fastCross ||= cross;
    }
    // (Would cross on every move known, or with what its unscored plies could add: the server checks it first.)
    const k1 = knownOf(i);
    const crossed1 = one.counted >= f.minCounted && one.evidence >= f.one;
    if (unverified(i) && !crossed1 && k1.n >= f.minCounted && k1.ev >= f.one) pending.add(i);
    if (pair && (unverified(i) || unverified(i + 1))) {
      const k2 = knownOf(i + 1);
      const crossed2 = one.counted + pair.counted >= f.minCounted && one.evidence + pair.evidence >= f.two;
      if (!crossed2 && k1.n + k2.n >= f.minCounted && k1.ev + k2.ev >= f.two) for (const j of [i, i + 1]) if (unverified(j)) pending.add(j);
    }
  }
  const disputes = new Set(recent.filter((g) => (g.disputed ?? 0) > 0 || (g.caused ?? 0) > 0).map((g) => g.oppId ?? g.id ?? String(g.at))).size;
  const lv = d.levels;
  const reviewVerified = solidVerified >= d.minGames && scoreVerified >= lv.review && ver.evidence >= lv.evidenceMin;
  const reviewAll = solid >= d.minGames && score >= lv.review && all.evidence >= lv.evidenceMin;
  const watchVerified = solidVerified >= d.minGames && scoreVerified >= lv.watch && ver.evidence >= lv.watchEvidence;
  const watchAll = solid >= d.minGames && score >= lv.watch && all.evidence >= lv.watchEvidence;
  // (Games waiting on the server first never raise the level on their own: one forged game must not open a case. The delta review, S-a.)
  const level: DuelLevel = reviewVerified || fastCross ? "review" : watchAll || watchVerified || reviewAll || disputes >= d.disputeWatch ? "watch" : "none";
  // (A watch or review read from moves a single device sent, more than the verified ones carry: those games go to the server first.)
  if ((reviewAll && !reviewVerified && !fastCross) || (watchAll && !watchVerified && level === "watch")) recent.forEach((_, i) => unverified(i) && pending.add(i));
  const signals: DuelVerdict["signals"] = {
    games: recent.length,
    solid,
    counted: losses.length,
    evidence: all.evidence,
    verified: ver.evidence,
    runGames: all.games,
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
    fast: fast && { evidence: fast.evidence, bar: fast.bar, counted: fast.counted, games: fast.games, strength: fast.strength },
    disputes,
  };
  const roundParts = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round2(v)])) as DuelVerdict["parts"];
  const pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0}%`;
  const fastGames = fast ? fast.at.map((i) => recent[i]!) : [];
  const reasons = [
    `1 v 1: ${recent.length} games (${solid} with ${d.minCounted}+ counted moves), score ${score}: evidence ${all.evidence}${ver.evidence !== all.evidence ? ` (${ver.evidence} on agreed moves)` : ""} over the newest ${all.games} games (${losses.length} counted moves in all), ${pct(signals.best, losses.length)} near the engine's best, hard finds ${signals.hardFinds}/${signals.hard}`,
    ...(fastCross && fast
      ? [`${fast.games === 1 ? "one game" : "two games in a row"} ${fast.games === 1 ? "reads" : "read"} as an engine's: evidence ${fast.evidence} over ${fast.counted} agreed counted moves (the bar ${fast.bar}), against an honest player of strength ${fast.strength}${fastGames.length ? ` (ended ${fastGames.map((g) => new Date(g.at).toISOString().slice(0, 16).replace("T", " ")).join(", ")} UTC)` : ""}`]
      : []),
    ...(pending.size ? [`${pending.size} game${pending.size === 1 ? "" : "s"} with moves one device sent alone or never scored, waiting for the engine server first`] : []),
    ...(disputes >= d.disputeWatch ? [`their device and the other player's disagreed on the numbers (one of the two lied; the engine server's check says which) in games against ${disputes} different opponents`] : []),
    ...(roundParts.accuracy ? [`strength ${perf} against ${expected} for their rating`] : []),
    ...(roundParts.results ? [`results ${points} of ${rated.length} against ${signals.expectedPoints} expected (z ${z})`] : []),
    ...(roundParts.rise ? [`rating ${signals.from} to ${signals.to}, ${unexplained} more than their accuracy explains`] : []),
  ];
  const serverFirst = [...pending].map((i) => recent[i]!.id).filter((id): id is string => !!id);
  return { level, score, reasons: level === "none" ? [] : reasons, signals, parts: roundParts, serverFirst };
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
