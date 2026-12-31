/**
 * The case reader's stories: how likely all of a player's moves are under each way they could have been played (format.ts `CaseStory`),
 * and so how likely each story is, for a stated share of engine users in the crowd. It decides nothing: a reading, logged.
 *
 * Every story has a person in it whose strength isn't taken from the rating: it is averaged over the strengths that person could have, and
 * may differ a little from game to game. An honest player stronger than their rating is a story of their own, as easy to reach as any
 * engine story; the less sure the rating (a new account), the wider every person's strength.
 *
 * A game is first shrunk to a small table (`gameTable`): the log chance of its moves for each strength of the person and each way of play.
 * The stories only add tables up, so a game's moves aren't needed again.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { CASE_ENGINE_STORIES, CASE_STORIES, type CaseGame, type CaseMove, type CasePlayer, type CaseStory } from "./format.ts";
import { caseCounts, logSumExp } from "./plain.ts";

/** The numbers a story reading uses. These are neutral starting values set by hand; fitted ones are never committed. */
export interface StoryNumbers {
  version: string;
  /** Points of loss at which an engine's chance of a move falls by e, and a very strong person's (past Maia's top level). */
  engineSpread: number;
  strongSpread: number;
  /** Rating points past the highest level priced over which a person goes from Maia's there to the very strong one. */
  strongOver: number;
  /** The part of any move that follows no model, spread over the legal moves. */
  slip: number;
  /** A person's strength against their rating: its spread for a settled rating, how far above an improver can be, and one game's spread. */
  strengthSd: number;
  improverUp: number;
  gameSd: number;
  /** How far below their rating the person inside an engine user can be (the engine lifted it). */
  engineDown: number;
  /** The log odds are multiplied by this before the percentages (1: the model taken at its word; fitted on players it never learned from). */
  trust: number;
  /** How the honest stories share the honest part of the crowd, and the engine stories theirs. */
  prior: Record<CaseStory, number>;
}

export const STORY_START: StoryNumbers = {
  version: "start",
  engineSpread: 1.5,
  strongSpread: 4,
  strongOver: 800,
  slip: 0.03,
  strengthSd: 130,
  improverUp: 400,
  gameSd: 150,
  engineDown: 300,
  trust: 0.5,
  prior: { honest: 0.5, improver: 0.25, prepared: 0.25, every: 0.25, some: 0.25, hard: 0.25, hidden: 0.25 },
};

/** Strengths read, as points above the rating. */
export const OFFSETS: readonly number[] = Array.from({ length: 21 }, (_, i) => -800 + 100 * i);
const PREPARED = [0.3, 0.6, 0.9];
const PREPARED_UNTIL = 30;
const EVERY = [0.8, 0.9, 1];
const SOME = [0.1, 0.2, 0.3, 0.45, 0.6];
const HARD = [0.4, 0.7, 1];
const HIDDEN = [0.4, 0.7, 1];
/** Of the games since the engine was first used, the part it was on in. */
const GAMES_ON = [0.35, 1];

/** The ways a game can be played: the person alone first, then each engine or preparation share. */
type Way = { story: CaseStory; share: number };
const WAYS: readonly Way[] = [
  { story: "honest", share: 0 },
  ...PREPARED.map((share) => ({ story: "prepared" as const, share })),
  ...EVERY.map((share) => ({ story: "every" as const, share })),
  ...SOME.map((share) => ({ story: "some" as const, share })),
  ...HARD.map((share) => ({ story: "hard" as const, share })),
  ...HIDDEN.map((share) => ({ story: "hidden" as const, share })),
];

/** One game, shrunk: `log[way][offset]`, the log chance of its moves (each game's own spread of strength already averaged in). */
export interface GameTable {
  moves: number;
  log: number[][];
}

const softmaxAt = (loss: readonly number[], at: number, spread: number): number => Math.exp(-loss[at]! / spread) / loss.reduce((t, l) => t + Math.exp(-l / spread), 0);

/** A person's chance of the move played at a strength: Maia's between the levels priced, and past the highest a very strong person's. */
function personChance(m: CaseMove, levels: readonly number[], strength: number, strong: number, over: number): number {
  const p = (row: number) => Math.max(1, m.maia![row]![m.at]!) / 10_000;
  const last = levels.length - 1;
  if (strength <= levels[0]!) return p(0);
  if (strength >= levels[last]!) {
    const w = levels[last]! >= FAIRPLAY.duel.human.levelMax ? Math.min(1, (strength - levels[last]!) / over) : 0;
    return (1 - w) * p(last) + w * strong;
  }
  const hi = levels.findIndex((l) => l > strength);
  const w = (strength - levels[hi - 1]!) / (levels[hi]! - levels[hi - 1]!);
  return Math.exp((1 - w) * Math.log(p(hi - 1)) + w * Math.log(p(hi)));
}

/** A hard moment: a person at the game's level most likely goes wrong (as today's critical moments), or one move is clearly best. */
function hardMoment(m: CaseMove, row: number): boolean {
  const fine = m.maia![row]!.reduce((t, p, i) => (m.loss[i]! <= FAIRPLAY.duel.goodLoss ? t + p : t), 0) / 10_000;
  return 1 - fine >= FAIRPLAY.duel.human.critMistake;
}

/** The engine's second or third choice, half each. */
function hiddenChance(m: CaseMove): number {
  const order = m.loss.map((_, i) => i).sort((a, b) => m.loss[a]! - m.loss[b]!);
  const choices = order.slice(1, 3);
  if (!choices.length) return 1;
  return choices.includes(m.at) ? 1 / choices.length : 0;
}

export function gameTable(g: CaseGame, n: StoryNumbers = STORY_START): GameTable {
  const moves = g.moves.filter((m) => m.maia && caseCounts(m));
  const base = g.rating ?? g.levels[g.own]!;
  const raw = WAYS.map(() => OFFSETS.map(() => 0));
  for (const m of moves) {
    const any = n.slip / m.legal;
    const slipped = (p: number) => (1 - n.slip) * p + any;
    const strong = softmaxAt(m.loss, m.at, n.strongSpread);
    const engine = slipped(softmaxAt(m.loss, m.at, n.engineSpread));
    const hidden = slipped(hiddenChance(m));
    const hard = hardMoment(m, g.own);
    const person = OFFSETS.map((o) => slipped(personChance(m, g.levels, base + o, strong, n.strongOver)));
    WAYS.forEach((way, w) => {
      const share = way.story === "prepared" ? (m.ply < PREPARED_UNTIL ? way.share : 0) : way.story === "hard" ? (hard ? way.share : 0) : way.share;
      const other = way.story === "hidden" ? hidden : engine;
      person.forEach((p, o) => (raw[w]![o]! += Math.log((1 - share) * p + share * other)));
    });
  }
  // (A person isn't equally strong every game: each strength's chance is averaged over the strengths near it.)
  const near = OFFSETS.map((a) => {
    const w = OFFSETS.map((b) => Math.exp(-((a - b) ** 2) / (2 * n.gameSd ** 2)));
    const z = Math.log(w.reduce((t, x) => t + x, 0));
    return w.map((x) => Math.log(x) - z);
  });
  return { moves: moves.length, log: raw.map((row) => near.map((ws) => logSumExp(row.map((l, b) => l + ws[b]!)))) };
}

/** The log weights of a player's strengths (points above the rating) in a story, adding up to one. */
function strengths(story: CaseStory, rd: number, n: StoryNumbers): number[] {
  const sd = Math.hypot(n.strengthSd, rd);
  const log = OFFSETS.map((o) => {
    // (An improver's reach grows with the rating's doubt too, so a new account can be far stronger than its first rating.)
    if (story === "improver") return o < 100 ? -Infinity : -(((o - 100) / Math.hypot(n.improverUp, rd)) ** 2) / 2;
    const down = CASE_ENGINE_STORIES.includes(story) && o < 0 ? Math.hypot(sd, n.engineDown) : sd;
    return -((o / down) ** 2) / 2;
  });
  const z = logSumExp(log);
  return log.map((l) => l - z);
}

const mean = (logs: readonly number[]): number => logSumExp(logs) - Math.log(logs.length);

/** The log chance of all the games under one story, averaged over the person's strength, the engine's share and when it was used. */
export function storyLog(story: CaseStory, tables: readonly GameTable[], rd: number, n: StoryNumbers = STORY_START): number {
  if (!tables.length) return 0;
  const w = strengths(story, rd, n);
  const alone = (t: GameTable, o: number) => t.log[0]![o]!;
  const byStrength = OFFSETS.map((_, o) => {
    if (w[o] === -Infinity) return -Infinity;
    const honest = tables.reduce((t, g) => t + alone(g, o), 0);
    if (story === "honest" || story === "improver") return w[o]! + honest;
    const tries: number[] = [];
    WAYS.forEach((way, k) => {
      if (way.story !== story) return;
      for (const on of story === "prepared" || story === "every" ? [1] : GAMES_ON) {
        // From each game on: the person alone before it, the engine on in a part of the games since.
        let sum = honest;
        const from: number[] = [];
        for (let i = tables.length - 1; i >= 0; i--) {
          const g = tables[i]!;
          const used = on === 1 ? g.log[k]![o]! : logSumExp([Math.log(on) + g.log[k]![o]!, Math.log(1 - on) + alone(g, o)]);
          sum += used - alone(g, o);
          from.push(sum);
        }
        // (Half the weight on "from the first game here", half over every later start.)
        const first = from.pop()!;
        tries.push(from.length ? logSumExp([first, mean(from)]) - Math.LN2 : first);
      }
    });
    return w[o]! + mean(tries);
  });
  return logSumExp(byStrength);
}

export interface CaseReading {
  version: string;
  /** The share of engine users among players the percentages assume. */
  assumed: number;
  /** Each story's chance, adding up to one, and the engine stories' together. */
  stories: Record<CaseStory, number>;
  engine: number;
  /**
   * The evidence on its own: the log odds of an engine story against an honest one, whatever share is assumed. "Not enough to say" while
   * it moves the assumed odds by less than `ENOUGH` either way.
   */
  evidence: number;
  enough: boolean;
  moves: number;
  games: number;
  /** The games that weigh most toward an engine (positive) or a person (negative): the evidence without each one, against all. */
  weighMost: { game: number; evidence: number }[];
}

/** Evidence below this either way hasn't told the stories apart: the odds moved less than three times. */
export const ENOUGH = Math.log(3);

const HONEST = CASE_STORIES.filter((s) => !CASE_ENGINE_STORIES.includes(s));

export type StoryLogs = Record<CaseStory, number>;
export const storyLogs = (tables: readonly GameTable[], rd: number, n: StoryNumbers = STORY_START): StoryLogs => Object.fromEntries(CASE_STORIES.map((s) => [s, storyLog(s, tables, rd, n)])) as StoryLogs;

/** The log odds of an engine story against an honest one. */
export function storyEvidence(logs: StoryLogs, n: Pick<StoryNumbers, "trust" | "prior">): number {
  const group = (ss: readonly CaseStory[]) => logSumExp(ss.map((s) => n.trust * logs[s] + Math.log(n.prior[s])));
  return group(CASE_ENGINE_STORIES) - group(HONEST);
}

/** A player's games shrunk, those with moves to read, and the rating's doubt at the first: with a new account a person can be anywhere. */
export function caseTables(p: Pick<CasePlayer, "games">, n: StoryNumbers = STORY_START) {
  const read = p.games.map((g, game) => ({ game, table: gameTable(g, n) })).filter((x) => x.table.moves > 0);
  return { read, tables: read.map((x) => x.table), rd: p.games[read[0]?.game ?? 0]?.rd ?? 0 };
}

/** A player's reading from their games, oldest first. `assumed`: the share of engine users in the crowd they come from. */
export function readCase(p: Pick<CasePlayer, "games">, assumed: number, n: StoryNumbers = STORY_START, keep = 5): CaseReading {
  const { read, tables, rd } = caseTables(p, n);
  const logs = storyLogs(tables, rd, n);
  const evidence = storyEvidence(logs, n);
  const part = (s: CaseStory) => n.trust * logs[s] + Math.log(n.prior[s]) + Math.log(CASE_ENGINE_STORIES.includes(s) ? assumed : 1 - assumed);
  const z = logSumExp(CASE_STORIES.map(part));
  const stories = Object.fromEntries(CASE_STORIES.map((s) => [s, Math.exp(part(s) - z)])) as Record<CaseStory, number>;
  // (Each game read again without it: skipped when none are asked for.)
  const weighMost = (keep > 0 ? read : [])
    .map((x, i) => ({ game: x.game, evidence: evidence - storyEvidence(storyLogs(tables.filter((_, j) => j !== i), rd, n), n) }))
    .sort((a, b) => Math.abs(b.evidence) - Math.abs(a.evidence))
    .slice(0, keep);
  return {
    version: n.version,
    assumed,
    stories,
    engine: CASE_ENGINE_STORIES.reduce((t, s) => t + stories[s], 0),
    evidence,
    enough: Math.abs(evidence) >= ENOUGH,
    moves: tables.reduce((t, g) => t + g.moves, 0),
    games: tables.length,
    weighMost,
  };
}
