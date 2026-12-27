/**
 * Many judges: a board's scoring job as players' devices do it online, and how the lobby checks their answers.
 *
 * A job is a position, the people's picks (moves only: no names or ids) and the bots picking there. A judge runs
 * the same searches the host always ran (the top moves, then one search over any pick outside them, and with no
 * engine server, the re-check of close calls) and sends back the engines' raw numbers: a JudgeReport. Everything
 * else (the bots' picks, the best move, each pick's score) is worked out from the report by the same pure code on
 * the device and in the lobby (judgedBoard), so the lobby can check a report on its own, and two honest devices'
 * reports are identical (the browser engine is deterministic: reports/judge-determinism.md).
 */
import { DEFAULT_SETTINGS, botChoose, botLeanFor, mulberry32, type CrowdBotSpread } from "@chessroyale/core";
import { applyMove, legalMoves, sideToMove } from "./rules.ts";
import type { MoveScore } from "./uci.ts";
import { applyRecheck, recheckAnchor, recheckTargets, repliesFrom, type EngineLike, type RecheckSettings } from "./runner.ts";
import { allowedSearch, combRanked, combSafeMoves, fireEscapes, fireRanked, jobAllows, judgeCandidates, judgeTop, racePulls, raceRanked, swapIn, swapScores, trainEscapes, trainRanked, type CarrotRace } from "./boss-powers.ts";

/** The lobby's rules for the bots' picks (so every judge picks for them exactly as the lobby would). */
export interface JudgeRules {
  botCandidateMoves: number;
  botRandomMoveChance: number;
  botPowerUpLoss: number;
  /** Crowd 50 v 50: the bots spread over the good lines with the turn's shared lean (CROWD_BOTS); unset, botPick. */
  crowdBots?: CrowdBotSpread;
}

export interface JudgeJob {
  /** Opaque: which job this is (the lobby maps it back to a board). */
  id: string;
  fen: string;
  /** The people's picks, sorted, a move once per player who picked it (misses left out). */
  picks: string[];
  /** The bots picking on this board, in a fixed order: their picks come from `seed`. */
  bots: { skill: number; powerUps: number }[];
  seed: number;
  rules: JudgeRules;
  /** Boss battle, the re-pick after the God King's Last Stand: the move he took back (no option, not the best). */
  barred?: string;
  /**
   * Boss battle, a boss power limits the crowd's moves this turn (a frozen piece, a pie, the blizzard): the moves
   * allowed. The best move is the best of these, and the bots pick from them; with none of them among the top moves,
   * the device searches them all (the second search).
   */
  allowed?: string[];
  /**
   * Boss battle, Grex's fire: the tiles ablaze this turn (a crowd piece left on one burns after the move). The moves
   * that save it are scored too, and the bots count a piece left there as gone; the scores themselves stay the
   * engine's (the lobby's runner takes the fire off them, once, for everyone).
   */
  burn?: string[];
  /**
   * Boss battle, Chub & Chirp's Carrot Patch: the race as the crowd's judge weighs it. The moves that pull a carrot are
   * scored too, and the bots pick by every move's score with the race counted; the scores themselves stay the engine's
   * (the lobby's runner counts the race, once, for everyone).
   */
  race?: CarrotRace;
  /**
   * Boss battle, Sawyer's Saw Swap (BossRules.judgeAfter; an older app ignores it, and its numbers stand as plain chess's): each crowd
   * move that sets it off, with the board after the swap (him to move). The device searches each of those boards (the top-moves search,
   * prefetched with the turn's own) and reports its best line from the crowd's side (`swap`); the bots pick with them counted. The lobby's
   * runner scores those moves on them, once, for everyone.
   */
  swap?: Record<string, string>;
  /**
   * Boss battle, Birdie's train (an older app ignores it, and a piece left there is scored as plain chess has it): the warned square,
   * whose crowd piece left there after the move is smashed (its king: the battle lost). The moves that save it are scored too and
   * offered to the bots, and the bots count a piece left there as gone (trainRanked); the lobby's runner does the scoring.
   */
  train?: string;
  /**
   * Boss battle, Bramble's honeycomb (an older app ignores it): its cells. A piece moved onto one is scored as gone, and the best moves
   * off them are always scored (combSafeMoves, combRanked).
   */
  comb?: string[];
  /** The device re-checks the job's close calls itself, with these settings, `priority` moves first (deep checks, or `again`). */
  recheck?: RecheckSettings;
  /**
   * Only a re-check, of a job already scored whose close calls the engine server couldn't re-check (lobby.ts deviceCheck): one search of
   * these moves at `recheck.recheckNodes`, answered with "judgedDeep" alone. An older app doesn't know it: it answers the whole job, and
   * its own re-check of it is the same search.
   */
  again?: string[];
  priority?: string[];
}

/** A judge's answer: the engines' raw output for the job. */
export interface JudgeReport {
  /** The top-moves search (MultiPV botCandidateMoves at engineNodes). */
  top: MoveScore[];
  /** One search over the picks (people's and bots') outside the top moves. */
  extra: MoveScore[];
  /** The re-check's deep search, when the job asked for one and there were close calls. */
  deep?: MoveScore[];
  /** The job's `swap`: for each of its moves, the crowd's expected score after it and the Saw Swap (swapScores). */
  swap?: MoveScore[];
}

/** A board's scores as worked out from a report (or the engine server's verdict). */
export interface JudgedBoard {
  bestMove: string;
  bestExpected: number;
  expectedAfter: Record<string, number>;
  /** Each bot's pick (in the job's order), and which of them used a power-up. */
  botPicks: string[];
  botPowerUps: number[];
  replies: Record<string, string>;
  mates: Record<string, number>;
  rechecked: string[];
  /** The job's `swap` moves' scores after the Saw Swap (the crowd's expected), when the job had any and the report gave them. */
  swapped?: Record<string, number>;
  /**
   * With `swapped`: the bots' picks as plain chess would have them (the job without its look: every such report scores them too), for
   * a board the lobby uses without the look (plainOf: one device's look alone is never trusted; the review of #863, finding 1).
   */
  plainBots?: { picks: string[]; powerUps: number[] };
}

/** The bots' picks, from the top moves (or the allowed search: see judgeCandidates) and the job's seed: the same on every device and in the lobby. */
export function judgeBotPicks(job: JudgeJob, top: readonly MoveScore[], extra: readonly MoveScore[] = [], swap?: readonly MoveScore[]): { picks: string[]; powerUps: number[] } {
  // (The Carrot Patch's pulls the job scored are the bots' to pick too: jobOffers.)
  const offers = new Set(jobOffers(job));
  const offered = extra.filter((m) => offers.has(m.move) && !top.some((t) => t.move === m.move));
  const base = judgeCandidates(job, top, extra);
  const t = jobRanked(job, [...base, ...offered.filter((m) => jobAllows(job, m.move) && !base.some((b) => b.move === m.move))], swap);
  const best = t[0]?.expected ?? 0.5;
  const candidates = t.map((m) => ({ move: m.move, loss: Math.max(0, (best - m.expected) * 100) }));
  const all = legalMoves(job.fen).filter((m) => jobAllows(job, m));
  const legal = all.length ? all : legalMoves(job.fen);
  const rng = mulberry32(job.seed);
  const settings = { ...DEFAULT_SETTINGS, ...job.rules };
  // (Crowd 50 v 50: the team's lean, drawn first from the seed, so every device and the lobby draw the same.)
  const lean = job.bots.length ? botLeanFor(rng, candidates, settings) : undefined;
  const picks: string[] = [];
  const powerUps: number[] = [];
  job.bots.forEach((b, i) => {
    const choice = botChoose(rng, candidates, { skill: b.skill, powerUps: b.powerUps }, legal, settings, lean);
    picks.push(choice.move);
    if (choice.usedPowerUp) powerUps.push(i);
  });
  return { picks, powerUps };
}

/** Picks outside the top moves (each once, sorted): the second search. */
function outsideTop(top: readonly MoveScore[], moves: readonly string[]): string[] {
  const have = new Set(top.map((m) => m.move));
  return [...new Set(moves.filter((m) => !have.has(m)))].sort();
}

/**
 * What a device does with a job. `top`: the top-moves search if it already ran (prefetched while players thought); `search`: the same
 * search of any position (the Saw Swap's boards, prefetched alike), else a fresh one.
 */
export async function runJudgeJob(engine: EngineLike, job: JudgeJob, top?: Promise<MoveScore[]> | MoveScore[], search?: (fen: string) => Promise<MoveScore[]>): Promise<JudgeReport> {
  const report = await runQuickJob(engine, job, top, search);
  const deep = await deepCheck(engine, job, report);
  return deep ? { ...report, deep } : report;
}

/** The job's quick part: the top moves and the search over picks outside them (no re-check), and the Saw Swap's boards (`swap`). */
export async function runQuickJob(engine: EngineLike, job: JudgeJob, top?: Promise<MoveScore[]> | MoveScore[], search?: (fen: string) => Promise<MoveScore[]>): Promise<JudgeReport> {
  const all = await (top ?? engine.topMoves(job.fen, job.rules.botCandidateMoves));
  // (Sawyer's Saw Swap: each board after it searched, the moves that set it off scored there; the bots pick with them counted.)
  const swap = job.swap ? await swapScores(search ?? ((fen) => engine.topMoves(fen, job.rules.botCandidateMoves)), job.swap) : undefined;
  const withSwap = (r: JudgeReport): JudgeReport => (swap ? { ...r, swap } : r);
  // A boss power left none of the top moves open: the second search covers every allowed move (and every pick).
  const open = await allowedSearch(engine, job, all);
  if (open) return withSwap({ top: all, extra: open });
  // (The Carrot Patch's pulls: scored first, the bots may pick them.)
  const offers = outsideTop(all, jobOffers(job));
  const offered = offers.length ? await engine.scoreMoves(job.fen, offers) : [];
  const bots = judgeBotPicks(job, all, offered, swap);
  // (With the look, the bots' picks as plain chess has them too: the lobby uses those when the look isn't checked: plainOf.)
  const plain = swap ? judgeBotPicks(job, all, offered).picks : [];
  const missing = outsideTop([...all, ...offered], [...job.picks, ...bots.picks, ...plain, ...jobEscapes(job)]);
  const extra = [...offered, ...(missing.length ? await engine.scoreMoves(job.fen, missing) : [])];
  return withSwap({ top: all, extra });
}

/**
 * The moves a job scores whatever the engine's top moves are: Grex's fire, the moves that take a piece off a tile ablaze;
 * Chub & Chirp's Carrot Patch, the moves that pull a carrot; Birdie's train, the moves of its warned piece (so saving the piece, or
 * pulling one, is always on the table); Bramble's honeycomb, the best moves off it.
 */
export function jobEscapes(job: Pick<JudgeJob, "fen" | "burn" | "race" | "train" | "comb" | "allowed" | "barred">): string[] {
  const fire = job.burn?.length ? fireEscapes(job.fen, job.burn) : [];
  const race = job.race ? racePulls(job.fen, job.race) : [];
  return [...new Set([...fire, ...race, ...trainEscapes(job.fen, job.train), ...combSafeMoves(job.fen, job.comb)])].filter((m) => jobAllows(job, m));
}

/** The moves a job's bots may pick besides the engine's top moves (scored first): the Carrot Patch's pulls; the train's warned piece's moves; the best off Bramble's honeycomb. */
export function jobOffers(job: Pick<JudgeJob, "fen" | "race" | "train" | "comb" | "allowed" | "barred">): string[] {
  const race = job.race ? racePulls(job.fen, job.race) : [];
  const train = trainEscapes(job.fen, job.train);
  return [...new Set([...race, ...train, ...combSafeMoves(job.fen, job.comb)])].filter((m) => jobAllows(job, m));
}

/**
 * Top moves as a job's bots see them: the Saw Swap's moves scored after it (`swap`: swapScores), Grex's fire (a piece left on a tile
 * ablaze is gone), Birdie's train (a piece left on its warned square is gone, its king the battle), Bramble's honeycomb (a piece moved onto it is gone), the Carrot Patch's race counted;
 * best first.
 */
export function jobRanked(job: Pick<JudgeJob, "fen" | "burn" | "race" | "train" | "comb">, top: readonly MoveScore[], swap?: readonly MoveScore[]): MoveScore[] {
  const fire = combRanked(trainRanked(fireRanked(swapIn(top, swap), job.fen, job.burn ?? [], sideToMove(job.fen)), job.fen, job.train, sideToMove(job.fen)), job.fen, job.comb);
  return job.race ? raceRanked(fire, job.fen, job.race) : fire;
}

/** The moves the job's re-check searches, from its quick report (none: no re-check, or no close calls). */
export function deepTargets(job: JudgeJob, report: JudgeReport): { best: string; flagged: string[] } | null {
  if (!job.recheck || !Array.isArray(report?.top) || !report.top.length || !Array.isArray(report.extra)) return null;
  const swap = reportSwap(job, report);
  if (swap === null) return null;
  const bots = judgeBotPicks(job, report.top, report.extra, swap);
  const base = baseBoard(job, report, bots, swap);
  if (!base) return null;
  // (With the look past the Saw Swap: on the final numbers, its moves never searched again: recheckView.)
  const flagged = recheckTargets(base, [...job.picks, ...bots.picks], job.recheck, job.priority, base.swapped);
  return flagged.length ? { best: recheckAnchor(base, base.swapped), flagged } : null;
}

/**
 * The job's deep part: the re-check of its close calls (one search restricted to them and the best move, at the
 * job's node count), or null when there's nothing to re-check. A device sends it after the quick part.
 */
export async function deepCheck(engine: EngineLike, job: JudgeJob, report: JudgeReport | undefined): Promise<MoveScore[] | null> {
  if (job.again) return engine.scoreMovesAt && job.recheck ? engine.scoreMovesAt(job.fen, job.again, job.recheck.recheckNodes) : null;
  if (!report) return null;
  const t = deepTargets(job, report);
  if (!t || !engine.scoreMovesAt) return null;
  return engine.scoreMovesAt(job.fen, [t.best, ...t.flagged], job.recheck!.recheckNodes);
}

/**
 * A device's answer to a re-check (`again`): each move asked, in that order, with its number. Null: it doesn't hold together (a number
 * that isn't a chance, a move that isn't legal, a move twice). Undefined: a move asked is missing (an older app's own, shorter list, or an
 * engine that couldn't search): nothing to use, and nothing to blame. Any other legal move is left out.
 */
export function againScores(fen: string, asked: readonly string[], deep: readonly MoveScore[]): MoveScore[] | null | undefined {
  const legal = new Set(legalMoves(fen));
  if (!deep.every((m) => okScore(m, legal)) || new Set(deep.map((m) => m.move)).size !== deep.length) return null;
  const by = new Map(deep.map((m) => [m.move, m.expected]));
  return asked.every((m) => by.has(m)) ? asked.map((move) => ({ move, expected: by.get(move)! })) : undefined;
}

/** The job without its re-check (how the lobby reads a quick report on its own). */
export function quickPart(job: JudgeJob): JudgeJob {
  if (!job.recheck) return job;
  const { recheck: _r, ...rest } = job;
  return rest;
}

const okScore = (m: MoveScore | undefined, legal: ReadonlySet<string>) =>
  !!m && typeof m.move === "string" && legal.has(m.move) && typeof m.expected === "number" && Number.isFinite(m.expected) && m.expected >= 0 && m.expected <= 1;

/**
 * A report's Saw Swap scores (`swap`), checked: undefined when the job named no move (or an older app sent none: its numbers stand as
 * plain chess's); null when they don't hold together (each of the job's moves exactly once, its number a chance).
 */
function reportSwap(job: Pick<JudgeJob, "swap">, report: Pick<JudgeReport, "swap">): MoveScore[] | undefined | null {
  const want = Object.keys(job.swap ?? {});
  if (!want.length || report.swap === undefined) return undefined;
  if (!Array.isArray(report.swap) || report.swap.length !== want.length) return null;
  const named = new Set(want);
  if (!report.swap.every((m) => okScore(m, named))) return null;
  return new Set(report.swap.map((m) => m.move)).size === want.length ? report.swap : null;
}

/**
 * The board before any re-check; null if the report doesn't hold together. With a look past the Saw Swap (`swap`), the bots' picks as
 * plain chess has them must be scored too (plainBots).
 */
function baseBoard(job: JudgeJob, report: JudgeReport, bots: { picks: string[]; powerUps: number[] }, swap?: readonly MoveScore[]): JudgedBoard | null {
  const legal = new Set(legalMoves(job.fen));
  if (!Array.isArray(report.top) || !Array.isArray(report.extra) || !report.top.length) return null;
  // (No legal position has more than 218 moves: anything longer is junk, and isn't worth the lobby's time.)
  if (report.top.length > job.rules.botCandidateMoves || report.extra.length > 256 || (Array.isArray(report.deep) && report.deep.length > 256)) return null;
  if (![...report.top, ...report.extra].every((m) => okScore(m, legal))) return null;
  const top = judgeCandidates(job, report.top, report.extra);
  if (!top.length) return null;
  const plain = swap ? judgeBotPicks(job, report.top, report.extra) : null;
  // (The job's moves alone (jobMoves): any other move a report lists is junk, dropped, so it neither starts a dispute nor rides into a
  // verdict from this board. The delta review 4 of #1194, B1.)
  const keep = new Set(movesOf(job, top, bots.picks, plain?.picks ?? []));
  const extra = report.extra.filter((m) => keep.has(m.move));
  const expectedAfter: Record<string, number> = Object.fromEntries(top.map((m) => [m.move, m.expected]));
  for (const m of extra) if (expectedAfter[m.move] === undefined) expectedAfter[m.move] = m.expected;
  // Every pick (people's and bots', with the look and without) must be scored.
  if (![...job.picks, ...bots.picks, ...(plain?.picks ?? [])].every((m) => expectedAfter[m] !== undefined)) return null;
  const { replies, mates } = repliesFrom([top, extra]);
  return {
    bestMove: top[0]!.move,
    bestExpected: top[0]!.expected,
    expectedAfter,
    botPicks: bots.picks,
    botPowerUps: bots.powerUps,
    replies: legalReplies(job.fen, replies),
    mates,
    rechecked: [],
    ...(swap && plain ? { swapped: Object.fromEntries(swap.map((m) => [m.move, m.expected])), plainBots: plain } : {}),
  };
}

/** A judge's replies that are legal moves after their move; any other is junk, dropped (read as not known). */
function legalReplies(fen: string, replies: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(replies).filter(([m, r]) => {
      try {
        return legalMoves(applyMove(fen, m)).includes(r);
      } catch {
        return false;
      }
    }),
  );
}

/**
 * The replies every board names alike. Two judges' boards agree on the numbers, but nothing compares their replies, and
 * Big Boy's Last Stand turns on the reply (his toys sit it out only when they take it away): so where judges settle a job
 * together, a reply one of them leaves out or names differently reads as not known (the save sits out for his toys).
 * Honest judges' engines are deterministic, so their replies match and nothing changes for them.
 */
export function sharedReplies(boards: readonly Pick<JudgedBoard, "replies">[]): Record<string, string> {
  const [first, ...rest] = boards;
  return Object.fromEntries(Object.entries(first?.replies ?? {}).filter(([m, r]) => rest.every((b) => b.replies?.[m] === r)));
}

/** Two boards' looks past the Saw Swap are the same: both looked, every move alike. */
function sameLook(a: Pick<JudgedBoard, "swapped">, b: Pick<JudgedBoard, "swapped">): boolean {
  const x = a.swapped;
  const y = b.swapped;
  return !!x && !!y && Object.keys(x).length === Object.keys(y).length && Object.entries(x).every(([m, e]) => y[m] === e);
}

/**
 * The board as plain chess has it: without its look past the Saw Swap, the bots picking as without it (plainBots). Every other number
 * is the same (the look's scores are kept apart until the runner applies them). A board without a look: itself.
 */
export function plainOf(b: JudgedBoard): JudgedBoard {
  if (!b.swapped) return b;
  const { swapped: _s, plainBots, ...rest } = b;
  return plainBots ? { ...rest, botPicks: plainBots.picks, botPowerUps: plainBots.powerUps } : rest;
}

/**
 * Of two boards that agree (boardsAgree), the one to use (the review of #863, findings 1 and 3): with its look past the Saw Swap when
 * both looked alike (two devices' word on it); else the one without a look (an older app's: the newer's look is one device's alone, so
 * those moves are scored as they stand).
 */
export function agreedBoard(a: JudgedBoard, b: JudgedBoard): JudgedBoard {
  if (sameLook(a, b) || (!a.swapped && !b.swapped)) return a;
  return a.swapped ? plainOf(b) : a;
}

/**
 * A board that stands on one judge's numbers without a second device matching it (a lone judge, a dispute's verdict or fallback: the
 * review of #863, finding 1): its look past the Saw Swap only when `others` (the other judges' boards) all looked exactly alike; else as
 * plain chess (plainOf). The engine server never sees the board after the swap, so nothing else could check a look.
 */
export function lookTrusted(b: JudgedBoard, others: readonly (JudgedBoard | null | undefined)[]): JudgedBoard {
  return others.length && others.every((o) => !!o && sameLook(b, o)) ? b : plainOf(b);
}

/**
 * A board's scores from a judge's report, exactly as the device itself worked them out; null if the report doesn't
 * hold together (moves that aren't legal, numbers out of range, a pick left unscored, a re-check missing or wrong).
 * `recheck`: whether the device was asked to re-check (the job says so).
 */
export function judgedBoard(job: JudgeJob, report: JudgeReport): JudgedBoard | null {
  if (!report || typeof report !== "object") return null;
  const swap = reportSwap(job, report);
  if (swap === null) return null;
  const bots = Array.isArray(report.top) && report.top.length && Array.isArray(report.extra) ? judgeBotPicks(job, report.top, report.extra, swap) : null;
  const base = bots && baseBoard(job, report, bots, swap);
  if (!base) return null;
  if (!job.recheck) return base;
  const flagged = recheckTargets(base, [...job.picks, ...base.botPicks], job.recheck, job.priority, base.swapped);
  if (!flagged.length) return base;
  const legal = new Set(legalMoves(job.fen));
  if (!Array.isArray(report.deep) || !report.deep.every((m) => okScore(m, legal))) return null;
  // (A deep search that left the best move out changes nothing, as on the device: applyRecheck keeps the numbers.)
  const checked = applyRecheck(base, flagged, report.deep, base.swapped);
  return { ...base, bestMove: checked.bestMove, bestExpected: checked.bestExpected, expectedAfter: checked.expectedAfter, rechecked: checked.rechecked };
}

/**
 * Two judges' boards agree: the same best move and bot picks, and every score within `tolerance` (expected score), the looks past the Saw
 * Swap too. An older app's board, without a look, abstains on it (the review of #863, finding 3): the two are compared as plain chess
 * (plainOf), so an honest older app is never in a disagreement over it (agreedBoard then uses the board without the look).
 */
export function boardsAgree(x: JudgedBoard, y: JudgedBoard, tolerance = 0): { agree: boolean; diff: number } {
  const [a, b] = !x.swapped !== !y.swapped ? [plainOf(x), plainOf(y)] : [x, y];
  const keys = new Set([...Object.keys(a.expectedAfter), ...Object.keys(b.expectedAfter)]);
  let diff = Math.abs(a.bestExpected - b.bestExpected);
  for (const k of keys) {
    const x = a.expectedAfter[k];
    const y = b.expectedAfter[k];
    diff = Math.max(diff, x === undefined || y === undefined ? 1 : Math.abs(x - y));
  }
  // (The Saw Swap's scores too, when both looked: a look past a move the other didn't take, or a different number, is a disagreement.)
  for (const k of new Set([...Object.keys(a.swapped ?? {}), ...Object.keys(b.swapped ?? {})])) {
    const x = a.swapped?.[k];
    const y = b.swapped?.[k];
    diff = Math.max(diff, x === undefined || y === undefined ? 1 : Math.abs(x - y));
  }
  const same =
    a.bestMove === b.bestMove &&
    a.botPicks.length === b.botPicks.length &&
    a.botPicks.every((m, i) => m === b.botPicks[i]) &&
    a.botPowerUps.join() === b.botPowerUps.join();
  return { agree: same && diff <= tolerance + 1e-12, diff };
}

/** The job's moves from a report's candidates and bots' picks (jobMoves): its picks, escapes and offers, then those. */
function movesOf(job: JudgeJob, candidates: readonly MoveScore[], bots: readonly string[], plain: readonly string[]): string[] {
  return [...new Set([...job.picks, ...jobEscapes(job), ...jobOffers(job), ...candidates.map((m) => m.move), ...bots, ...plain])];
}

/**
 * The one list of a job's moves for a report (the delta review 4 of #1194, B1): what a board from it carries (baseBoard) and what the
 * engine server is asked to score for it (verdictMoves). The job's picks, the escapes and offers its boss power adds, the report's top
 * moves as the bots see them (judgeCandidates: at most botCandidateMoves; a boss power that left none of them open, every allowed move
 * the report scored, which the job's `allowed` bounds), and its bots' picks, with and without a look past the Saw Swap. Any other move a
 * report lists is junk: no board carries it and no request names it, so a padded report can neither set a request's size nor put a number
 * in a verdict. An honest report lists no other move, so its board is the same as before. Moves that aren't legal, or a number that isn't a
 * chance, are left out (a report that didn't hold together still names a bounded list).
 */
export function jobMoves(job: JudgeJob, report: Pick<JudgeReport, "top" | "extra" | "swap">): string[] {
  const legal = new Set(legalMoves(job.fen));
  const listed = (l: unknown) => (Array.isArray(l) ? (l as MoveScore[]).filter((m) => okScore(m, legal)) : []);
  const top = listed(report?.top).slice(0, job.rules.botCandidateMoves);
  const extra = listed(report?.extra);
  const swap = reportSwap(job, report ?? {}) ?? undefined;
  const bots = top.length ? judgeBotPicks(job, top, extra, swap).picks : [];
  const plain = top.length && swap ? judgeBotPicks(job, top, extra).picks : [];
  return movesOf(job, judgeCandidates(job, top, extra), bots, plain);
}

/**
 * Every move the engine server should score to settle a disagreement or check a job: each report's job moves (jobMoves) and every move
 * each board carries (a board carries only its report's job moves, so a request with no reports, a late answer's spot check, names them
 * too). verdictBoard takes no number from a judge's board but a pick or a bot's pick the server left out, so every move a board carries
 * is asked (the delta review 4 of #1194, B1: a padded move a board carried but no request named rode into the verdict from the judge's
 * board). The job decides the size, never a report (the delta review 3, M1).
 */
export function verdictMoves(job: JudgeJob, reports: readonly (JudgeReport | null)[], boards: readonly (JudgedBoard | null)[]): string[] {
  const legal = new Set(legalMoves(job.fen));
  const moves = new Set<string>([...job.picks, ...jobEscapes(job), ...jobOffers(job)]);
  for (const r of reports) if (r) for (const m of jobMoves(job, r)) moves.add(m);
  for (const b of boards) if (b) for (const m of [b.bestMove, ...Object.keys(b.expectedAfter), ...b.botPicks, ...(b.plainBots?.picks ?? [])]) moves.add(m);
  if (job.barred && moves.size > 1) moves.delete(job.barred);
  // A boss power: only the moves it allows (the best is the best of those).
  return [...moves].filter((m) => legal.has(m) && (!job.allowed || jobAllows(job, m))).sort();
}

/**
 * The board from the engine server's deep search (its verdict): its numbers for every move, its best as the best.
 * The bots' picks come from `bots`, the judge closer to the verdict (whose own report held together, so its picks
 * follow from its top moves). A pick or a bot's pick the server left out (it answers every one it's asked: verdictMoves) keeps that
 * judge's number, moved by the same shift and never above the server's best; no other number comes from a judge (the delta review 4 of
 * #1194, B1).
 */
export function verdictBoard(job: JudgeJob, deep: readonly MoveScore[], bots: JudgedBoard): JudgedBoard | null {
  const all = legalMoves(job.fen);
  const open = all.filter((m) => jobAllows(job, m));
  const legal = new Set(open.length ? open : all);
  const scored = deep.filter((m) => okScore(m, legal));
  if (!scored.length) return null;
  const expectedAfter: Record<string, number> = Object.fromEntries(scored.map((m) => [m.move, m.expected]));
  const best = scored.reduce((a, b) => (b.expected > a.expected ? b : a));
  const anchor = expectedAfter[bots.bestMove];
  const shift = anchor === undefined ? 0 : anchor - bots.bestExpected;
  for (const m of [...job.picks, ...bots.botPicks, ...(bots.plainBots?.picks ?? [])]) {
    const e = bots.expectedAfter[m];
    if (expectedAfter[m] === undefined && e !== undefined) expectedAfter[m] = Math.min(best.expected, Math.max(0, e + shift));
  }
  const { replies, mates } = repliesFrom([scored]);
  return {
    bestMove: best.move,
    bestExpected: best.expected,
    expectedAfter,
    botPicks: bots.botPicks,
    botPowerUps: bots.botPowerUps,
    replies: { ...bots.replies, ...replies },
    mates: { ...bots.mates, ...mates },
    rechecked: Object.keys(expectedAfter),
  };
}

/**
 * The bots' picks from a verdict's own numbers (judgeBotPicks on the server's moves, best first, its top botCandidateMoves as the top
 * moves), for a verdict that strikes neither judge: neither device's list of top moves decides them then (the delta review 4 of #1194,
 * m1: a modified app reporting honest numbers on a different top 8 started a dispute nobody was struck for, and its bots, picking from
 * its own list, were used whenever it came out closer). A bot's random move is drawn from the verdict's moves, so every pick is scored.
 * `swapped`: the look past Sawyer's Saw Swap both judges agreed on, if any.
 */
export function verdictBots(job: JudgeJob, verdict: Pick<JudgedBoard, "expectedAfter">, swapped?: Readonly<Record<string, number>>): { botPicks: string[]; botPowerUps: number[] } {
  const ranked = Object.entries(verdict.expectedAfter)
    .map(([move, expected]) => ({ move, expected }))
    .sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1));
  const top = ranked.slice(0, job.rules.botCandidateMoves);
  const swap = swapped ? Object.entries(swapped).map(([move, expected]) => ({ move, expected })) : undefined;
  const { picks, powerUps } = judgeBotPicks({ ...job, allowed: ranked.map((m) => m.move) }, top, ranked.slice(top.length), swap);
  return { botPicks: picks, botPowerUps: powerUps };
}

/** Each move's loss in points (0-100) against the board's best. */
export function boardLosses(b: Pick<JudgedBoard, "bestExpected" | "expectedAfter">): Record<string, number> {
  const best = Math.max(b.bestExpected, ...Object.values(b.expectedAfter));
  return Object.fromEntries(Object.entries(b.expectedAfter).map(([m, e]) => [m, (best - e) * 100]));
}

/**
 * How far a judge's board is from the verdict: the worst difference in any move's loss (points), over the moves
 * both scored. A report that didn't hold together (null) is infinitely far.
 */
export function distanceFrom(verdict: JudgedBoard, b: JudgedBoard | null, only?: ReadonlySet<string>): number {
  if (!b) return Infinity;
  const v = boardLosses(verdict);
  const mine = boardLosses(b);
  let worst = 0;
  for (const [m, loss] of Object.entries(mine)) if (v[m] !== undefined && (!only || only.has(m))) worst = Math.max(worst, Math.abs(loss - v[m]!));
  return worst;
}

/** The moves two boards disagree on (their losses differ, or only one scored it). */
export function disputedMoves(a: JudgedBoard, b: JudgedBoard): Set<string> {
  const la = boardLosses(a);
  const lb = boardLosses(b);
  const out = new Set<string>();
  for (const m of new Set([...Object.keys(la), ...Object.keys(lb)])) if (la[m] === undefined || lb[m] === undefined || Math.abs(la[m]! - lb[m]!) > 1e-6) out.add(m);
  return out;
}

/**
 * After a verdict: which judge to blame (index), if either. Of two, the further one on the moves they disagree about
 * (the engine-to-engine noise on the rest is the same for both), when it's further by at least `margin` points; a
 * lone judge (a spot check), when it's at least `soloMargin` away anywhere. A report that didn't hold together is
 * always blamed.
 */
export function blameJudge(verdict: JudgedBoard, boards: readonly (JudgedBoard | null)[], margin: number, soloMargin = margin): { blamed: number[]; distances: number[] } {
  const disputed = boards.length === 2 && boards[0] && boards[1] ? disputedMoves(boards[0], boards[1]) : undefined;
  const distances = boards.map((b) => distanceFrom(verdict, b, disputed?.size ? disputed : undefined));
  const blamed = new Set<number>();
  distances.forEach((d, i) => d === Infinity && blamed.add(i));
  if (distances.length === 2 && !blamed.size) {
    const far = distances[0]! >= distances[1]! ? 0 : 1;
    if (distances[far]! - distances[1 - far]! >= margin) blamed.add(far);
  }
  if (distances.length === 1 && !blamed.size && distances[0]! >= soloMargin) blamed.add(0);
  return { blamed: [...blamed], distances };
}
