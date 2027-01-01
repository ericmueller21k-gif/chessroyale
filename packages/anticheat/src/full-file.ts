/**
 * The full file (Jan 1, 2027; docs/areas/fairplay.md, "The full file"): everything stored of one player's games, read by every Reader
 * there is, for a person to look at. Logged only: no level, case or result reads it. Pure: no database, no clock.
 *
 * **To add a Reader,** write it (PlayerGames in, a Reading or null out) and add one line to READERS. `trial: true` until it's proven.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameAnchored, duelGameLevel, duelRatios, duelReviewRatios, duelReviewTop, duelSecondRatio, duelSkip, type DuelGameInput } from "./duel-fairplay.ts";
import { roomReader } from "./room-record.ts";
import { squadsReading } from "./squads-read.ts";
import { averageLine, reviewAverage } from "./fairplay.ts";
import { everyMove, hardMoves } from "./fitted-readers.ts";
import { plainAnswers } from "./plain-answers.ts";
import { duelQuick } from "./quick-moves.ts";
import { deepest, inRange, round2, shareEvidence, type CrowdGame, type PlayerGames, type Reader, type Reading } from "./reading.ts";

export * from "./reading.ts";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "1 game of 1 v 1" ("1 1 v 1 game" can't be read). */
const duels = (n: number) => count(n, "game of 1 v 1", "games of 1 v 1");

/** Evidence in words: "about 20 times likelier from an engine user than from an honest player of that level". */
export function inWords(evidence: number): string {
  const x = Math.exp(Math.abs(evidence));
  if (x < 2) return "no likelier from an engine user than from an honest player of that level";
  const times = x >= 1000 ? "more than 1,000" : `about ${x < 10 ? Math.round(x) : Math.round(x / 5) * 5}`;
  return evidence > 0 ? `${times} times likelier from an engine user than from an honest player of that level` : `${times} times likelier from an honest player of that level than from an engine user`;
}

const span = (games: readonly { at: number }[]) => ({ from: Math.min(...games.map((g) => g.at)), to: Math.max(...games.map((g) => g.at)) });

// ---------------- Today's checks as Readers ----------------

/** A game on the numbers the live check reads, from its judged move `skipMoves` + 1 on. None of a cleared game's: what's kept isn't in order. */
const laterMoves = (g: DuelGameInput) => {
  const read = deepest(g);
  return { ...read, moves: g.kept ? [] : read.moves.filter((m) => duelSkip(m) === null).slice(FAIRPLAY.file.skipMoves) };
};
/** Those moves as a review reads them (an anchored game at the top of their rating). */
function duelWeights(g: DuelGameInput): number[] {
  const read = laterMoves(g);
  return (duelGameAnchored(read) ? duelReviewRatios(read) : duelRatios(read)).filter((r) => !r.above).map((r) => r.ratio);
}
type Weighed = { g: DuelGameInput; weights: number[] };
const weigh = (games: readonly DuelGameInput[], f: (g: DuelGameInput) => number[]): Weighed[] => games.filter(inRange).map((g) => ({ g, weights: f(g) })).filter((x) => x.weights.length > 0);
/** The newest games the live level reads, and the older ones past them. */
const split = (games: readonly DuelGameInput[]) => {
  const window = games.filter((g) => !g.kept).slice(0, FAIRPLAY.duel.windowGames);
  return { window, older: games.filter((g) => !window.includes(g)) };
};
/** Enough to say something: three games with moves, and as many moves as the live check asks of one. */
const enough = (xs: readonly Weighed[]) => xs.length >= FAIRPLAY.duel.minGames && xs.reduce((t, x) => t + x.weights.length, 0) >= FAIRPLAY.duel.fast.minCounted;
const levelsOf = (xs: readonly Weighed[]): string => {
  const ls = xs.map((x) => duelReviewTop(x.g)?.level ?? duelGameLevel(x.g));
  const [lo, hi] = [Math.round(Math.min(...ls)), Math.round(Math.max(...ls))];
  return lo === hi ? `a person at ${lo}` : `a person at ${lo} to ${hi}`;
};

/** Each move against what a person of that level plays, over the newest games the live 1 v 1 level reads. */
const duelLevels: Reader = ({ duel }) => {
  const xs = weigh(split(duel).window, duelWeights);
  if (!enough(xs)) return null;
  const weights = xs.flatMap((x) => x.weights);
  const evidence = shareEvidence(weights);
  return { name: "1 v 1, against their level", evidence, games: xs.length, moves: weights.length, ...span(xs.map((x) => x.g)), said: `In their newest ${duels(xs.length)}, ${count(weights.length, "move")} measured against ${levelsOf(xs)} are ${inWords(evidence)}.` };
};

/** The older games, as the slow total adds them up: less its step a game, which never takes the evidence below 0. */
const duelSlow: Reader = ({ duel }) => {
  const xs = weigh(split(duel).older, duelWeights);
  if (!enough(xs)) return null;
  const weights = xs.flatMap((x) => x.weights);
  const raw = shareEvidence(weights);
  const evidence = raw <= 0 ? raw : Math.max(0, round2(raw - FAIRPLAY.duel.slow.step * xs.length));
  return { name: "1 v 1, older games", evidence, games: xs.length, moves: weights.length, ...span(xs.map((x) => x.g)), said: `In ${duels(xs.length)} from longer ago, ${count(weights.length, "move")} are ${inWords(evidence)}, after the allowance made for a long run of games.` };
};

/** The same newest games against a player who takes the engine's 2nd or 3rd choice. */
const duelSecond: Reader = ({ duel }) => {
  const xs = weigh(split(duel).window, (g) => {
    const read = laterMoves(g);
    const top = duelReviewTop(read);
    return read.moves
      .map((m) => (top ? (m.humanTop ? duelSecondRatio({ ...m, human: m.humanTop }, top.level) : null) : duelSecondRatio(m, duelGameLevel(read))))
      .filter((r): r is number => r !== null);
  });
  if (!enough(xs)) return null;
  const weights = xs.flatMap((x) => x.weights);
  const evidence = shareEvidence(weights);
  return { name: "1 v 1, 2nd or 3rd choice", evidence, games: xs.length, moves: weights.length, ...span(xs.map((x) => x.g)), said: `Against someone who plays an engine's 2nd or 3rd choice, the same ${count(xs.length, "game")} (${count(weights.length, "move")}) are ${inWords(evidence)}.` };
};

/** The crowd's match scores: each match's own evidence, for someone who uses an engine in a share of their matches. */
const crowdScores: Reader = ({ crowd }) => {
  const lv = FAIRPLAY.levels;
  const xs = crowd.filter((g) => g.summary.counted >= lv.reviewCounted);
  if (xs.length < 2) return null;
  // (A match's ratio is held to what a number can carry: past e^50 it's the same answer.)
  const evidence = shareEvidence(xs.map((g) => Math.exp(Math.max(-50, Math.min(50, g.summary.evidence)))));
  const avg = reviewAverage(xs.map((g) => g.summary));
  return {
    name: "Crowd, match scores",
    evidence,
    games: xs.length,
    moves: xs.reduce((t, g) => t + g.summary.counted, 0),
    ...span(xs),
    said: `Their ${count(xs.length, "crowd match", "crowd matches")} are ${inWords(evidence)}. The newest ${averageLine(avg)} (a review starts at ${lv.reviewAverage}).`,
  };
};

/** Squads' picks one by one (squads-read.ts): the match scores expect too little of an honest player with no room to compare with. */
const squadsPicks: Reader = ({ crowd }) => squadsReading(crowd.flatMap((g) => (g.mode === "squads" && g.summary.tally ? [{ at: g.at, tally: g.summary.tally }] : [])));

/** How fast they answer the plainest moments (plain-answers.ts). It reads the moves the others skip, so it's a part of its own. */
const duelPlain: Reader = ({ duel }) => {
  const r = plainAnswers(duel);
  return r && { name: "1 v 1, plain answers", ...r };
};

// ---------------- The list, and adding them up ----------------

/** Which games a Reader reads: all of a mode's, or one `part` of them that no other part shares. */
export interface ReadsOf {
  mode: "1 v 1" | "crowd";
  part?: "newest" | "older" | "plain answers";
}

/**
 * Every Reader, and which games it reads (addUp counts no game twice by it). `trial`: not proven on real people yet, so its reading is
 * kept in the stored file only, out of the sum and off the page.
 */
export const READERS: readonly { read: Reader; of: ReadsOf; trial?: true }[] = [
  { read: duelLevels, of: { mode: "1 v 1", part: "newest" } },
  { read: duelSecond, of: { mode: "1 v 1", part: "newest" } },
  { read: duelSlow, of: { mode: "1 v 1", part: "older" } },
  { read: crowdScores, of: { mode: "crowd" } },
  { read: squadsPicks, of: { mode: "crowd" } },
  { read: duelPlain, of: { mode: "1 v 1", part: "plain answers" }, trial: true },
  { read: roomReader, of: { mode: "crowd" } },
  { read: hardMoves(FAIRPLAY.file.fits), of: { mode: "1 v 1" }, trial: true },
  { read: everyMove(FAIRPLAY.file.fits), of: { mode: "1 v 1" }, trial: true },
  { read: ({ duel }) => duelQuick(duel), of: { mode: "1 v 1" }, trial: true },
];

export type FiledReading = Reading & { of: ReadsOf };

/** Readings of the same games in one: the average of how much likelier each says (not of their logs, which would halve a strong one beside a weak one). */
const mean = (xs: readonly number[]) => {
  const top = Math.max(...xs);
  return top + Math.log(xs.reduce((t, x) => t + Math.exp(x - top), 0) / xs.length);
};

/**
 * The readings added up: readings of the same games are averaged, readings of different games added. Within a mode, the parts' averages are
 * added, and that total is averaged with each reading of all the mode's games; then the modes are added. An average never counts one thing
 * twice, whatever the overlap: if each reading is right about honest players, so is their average. The adding-up lane tested it on public
 * games (claude/anticheat-sum): as good as fitted weights, and not shown to find more than the best single reading.
 */
export function addUp(readings: readonly Pick<FiledReading, "of" | "evidence">[]): number {
  let sum = 0;
  for (const mode of new Set(readings.map((r) => r.of.mode))) {
    const mine = readings.filter((r) => r.of.mode === mode);
    const of = (part: ReadsOf["part"]) => mine.filter((r) => r.of.part === part).map((r) => r.evidence);
    const parts = [...new Set(mine.map((r) => r.of.part))].filter((x) => x !== undefined);
    sum += mean([...of(undefined), ...(parts.length ? [parts.reduce((t, x) => t + mean(of(x)), 0)] : [])]);
  }
  return round2(sum);
}

/** One player's file: what every Reader said, and what the file couldn't read. */
export interface FullFile {
  readings: FiledReading[];
  sum: number;
  /** Readings of checks on trial: not in the sum, and shown to nobody yet. */
  trial: FiledReading[];
  /** Games and matches read for it, and of those whose moves are still kept, how many the deep check has read. */
  games: { duel: number; crowd: number; deep: number };
  /** What's missing, in words. */
  missing: string[];
  /** Games or matches something is still coming for (a check, prices, the deep check): the file is worth building again. */
  waiting: number;
}

/** Reads a player's games with every Reader (`readers`: a test's own list). */
export function fullFile(games: PlayerGames, readers: typeof READERS = READERS): FullFile {
  const readings: FiledReading[] = [];
  const onTrial: FiledReading[] = [];
  for (const { read, of, trial } of readers) {
    const r = read(games);
    if (r && Number.isFinite(r.evidence)) (trial ? onTrial : readings).push({ ...r, of });
  }
  const { duel, crowd, duelWaiting } = games;
  const deepWait = duel.filter((g) => g.deepWait).length + crowd.filter((g) => g.deepWait).length;
  const past = duel.filter((g) => !inRange(g)).length;
  // (No weight for any of their moves: too short, none that counts, or an anchored game with no prices at the top of their rating.)
  const silent = duel.filter((g) => !g.kept && inRange(g) && !duelWeights(g).length).length;
  const gone = duel.filter((g) => g.kept).length;
  const isShort = (g: CrowdGame) => g.summary.counted < FAIRPLAY.levels.reviewCounted;
  const cleared = crowd.filter((g) => !g.moves && !isShort(g)).length;
  const short = crowd.filter(isShort).length;
  const silentMode = (mode: ReadsOf["mode"]) => !readings.some((r) => r.of.mode === mode);
  const missing = [
    ...(!duel.length ? ["No checked 1 v 1 games."] : silentMode("1 v 1") ? ["Too little in their 1 v 1 games for any check to say anything."] : []),
    ...(!crowd.length ? ["No crowd matches."] : silentMode("crowd") ? ["Too little in their crowd matches for any check to say anything."] : []),
    ...(duelWaiting ? [`${duels(duelWaiting)} still waiting for some of ${duelWaiting === 1 ? "its" : "their"} numbers.`] : []),
    ...(deepWait ? [`${count(deepWait, "game")} still waiting for the deep check.`] : []),
    ...(past ? [`${duels(past)} left out: past ${FAIRPLAY.duel.human.levelMax} these checks read any strong player as an engine.`] : []),
    ...(silent ? [`${duels(silent)} left out: no counted move past the first ${FAIRPLAY.file.skipMoves}, or none priced yet at the level a review reads.`] : []),
    ...(gone ? [`${duels(gone)} left out: cleared, so their moves are deleted.`] : []),
    ...(cleared ? [`${count(cleared, "crowd match", "crowd matches")} read from ${cleared === 1 ? "its" : "their"} summary: the moves are deleted.`] : []),
    ...(short ? [`${count(short, "crowd match", "crowd matches")} left out of the match scores: fewer than ${FAIRPLAY.levels.reviewCounted} counted moves.`] : []),
  ];
  return { readings, sum: addUp(readings), trial: onTrial, games: { duel: duel.length, crowd: crowd.length, deep: duel.filter((g) => g.deep?.length).length + crowd.filter((g) => g.moves && g.summary.deepChecked > 0).length }, missing, waiting: duelWaiting + deepWait };
}
