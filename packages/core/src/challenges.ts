/**
 * Match challenges (Eric, Dec 18): three goals inside one match, one mandatory and two optional, each earning pieces. A challenge is
 * data (its id, words, goal and reward) and a test over the match's moves so far, so its progress comes from the move list alone:
 * the same list always gives the same progress, and a server can check it later by replaying the game. The numbers are in
 * settings.ts (`MATCH_CHALLENGES`); docs/areas/match-challenges.md says how a match uses them.
 */
import { mulberry32, shuffle } from "./rng.ts";
import { MATCH_CHALLENGES } from "./settings.ts";

export type ChallengePiece = "p" | "n" | "b" | "r" | "q";
export type ChallengeId = keyof typeof MATCH_CHALLENGES.mandatory | keyof typeof MATCH_CHALLENGES.optional;

/** One move as chess.js's verbose move gives it: the fields a challenge reads. */
export interface ChallengeMove {
  color: "w" | "b";
  piece: ChallengePiece | "k";
  from: string;
  to: string;
  captured?: ChallengePiece;
  promotion?: ChallengePiece;
  /** chess.js's flags: c a capture, e en passant, k or q castling, p a promotion, b a pawn's double step, n any other move. */
  flags: string;
  /** The move gives check (or mate). */
  check?: boolean;
}

export interface ChallengeReward {
  piece: ChallengePiece;
  count: number;
}

export interface Challenge {
  id: ChallengeId;
  mandatory: boolean;
  goal: number;
  reward: ChallengeReward;
  /** What the player reads (docs/rules/writing.md). */
  words: string;
  /** Met only by the win itself (it can fail on the way, never be done before the end). */
  atWin: boolean;
  /** The count is worth showing ("4/6"): a goal of more than one, counted up as you play. */
  counted: boolean;
}

export interface ChallengeProgress {
  id: ChallengeId;
  count: number;
  goal: number;
  done: boolean;
  /** It can no longer be met this match (you moved your queen; you passed the move limit). */
  failed: boolean;
}

/** What a match's start asks for: three by a seed (the match's), or these ids (the first is the mandatory one). */
export interface MatchChallengesOption {
  seed?: number;
  ids?: readonly ChallengeId[];
}

/** What a match with challenges ends with: each challenge's verdict, the pieces earned, and whether the match is cleared. */
export interface ChallengeResult {
  challenges: { id: ChallengeId; done: boolean }[];
  rewards: ChallengeReward[];
  cleared: boolean;
}

const PIECE_WORD: Record<ChallengePiece, [string, string]> = { p: ["pawn", "pawns"], n: ["knight", "knights"], b: ["bishop", "bishops"], r: ["rook", "rooks"], q: ["queen", "queens"] };
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

interface Kind {
  words: (goal: number) => string;
  /** Your moves (the side you play) and theirs, in order, on one board. A match on several boards adds up each board's count. */
  count: (moves: readonly ChallengeMove[], you: "w" | "b", goal: number) => number;
  /** A run of moves "in a row": several boards take the best board's, never a sum (a run is on one board). */
  inRow?: boolean;
  atWin?: boolean;
  /** Can no longer be met (only for challenges met at the win), on one board or by the match's count (`count`: every board's). */
  failed?: (moves: readonly ChallengeMove[], you: "w" | "b", goal: number, count: number) => boolean;
}

const mine = (moves: readonly ChallengeMove[], you: "w" | "b") => moves.filter((m) => m.color === you);
const theirs = (moves: readonly ChallengeMove[], you: "w" | "b") => moves.filter((m) => m.color !== you);
const captures = (piece: ChallengePiece): Kind["count"] => (moves, you) => mine(moves, you).filter((m) => m.captured === piece).length;
const captureWords = (piece: ChallengePiece) => (goal: number) =>
  goal === 1 ? `Capture their ${PIECE_WORD[piece][0]}.` : goal === 2 && piece !== "p" ? `Capture both of their ${PIECE_WORD[piece][1]}.` : `Capture ${goal} ${PIECE_WORD[piece][1]}.`;

/** The longest run of your moves in a row with one piece: each move starts where your last one ended. */
function longestRun(moves: readonly ChallengeMove[], you: "w" | "b"): number {
  let best = 0;
  let run = 0;
  let at: string | null = null;
  for (const m of mine(moves, you)) {
    run = m.from === at ? run + 1 : 1;
    at = m.to;
    best = Math.max(best, run);
  }
  return best;
}

/** Whether you moved the queen you started with (a queen from a promotion is another piece). */
function queenMoved(moves: readonly ChallengeMove[], you: "w" | "b"): boolean {
  const promoted = new Set<string>();
  for (const m of moves) {
    if (m.color !== you) {
      // (A promoted queen taken: its square no longer holds it.)
      promoted.delete(m.to);
      continue;
    }
    if (m.piece === "q") {
      if (!promoted.has(m.from)) return true;
      promoted.delete(m.from);
      promoted.add(m.to);
    } else if (m.promotion === "q") promoted.add(m.to);
  }
  return false;
}

const KINDS: Record<ChallengeId, Kind> = {
  "lose-piece": { words: () => "Lose a piece.", count: (moves, you) => theirs(moves, you).filter((m) => m.captured).length },
  castle: { words: () => "Castle.", count: (moves, you) => mine(moves, you).filter((m) => /[kq]/.test(m.flags)).length },
  "same-piece-2": { words: (g) => `Move the same piece ${times(g)} in a row.`, count: longestRun, inRow: true },
  checks: { words: (g) => `Give check ${times(g)}.`, count: (moves, you) => mine(moves, you).filter((m) => m.check).length },
  "pawn-captures": { words: (g) => `Capture with a pawn ${times(g)}.`, count: (moves, you) => mine(moves, you).filter((m) => m.piece === "p" && m.captured).length },
  "capture-pawns": { words: captureWords("p"), count: captures("p") },
  "capture-rooks": { words: captureWords("r"), count: captures("r") },
  "capture-bishops": { words: captureWords("b"), count: captures("b") },
  "capture-knights": { words: captureWords("n"), count: captures("n") },
  "capture-queen": { words: captureWords("q"), count: captures("q") },
  "same-piece-3": { words: (g) => `Move the same piece ${times(g)} in a row.`, count: longestRun, inRow: true },
  promote: { words: () => "Promote a pawn.", count: (moves, you) => mine(moves, you).filter((m) => m.promotion).length },
  "en-passant": { words: () => "Capture en passant.", count: (moves, you) => mine(moves, you).filter((m) => m.flags.includes("e")).length },
  "queen-stays": { words: () => "Win without moving your queen.", count: () => 0, atWin: true, failed: (moves, you) => queenMoved(moves, you) },
  "quick-win": { words: (g) => `Win in ${g} moves or fewer.`, count: (moves, you) => mine(moves, you).length, atWin: true, failed: (_moves, _you, g, count) => count > g },
  "lose-queen": { words: () => "Lose your queen.", count: (moves, you) => theirs(moves, you).filter((m) => m.captured === "q").length },
};

const MANDATORY_IDS = Object.keys(MATCH_CHALLENGES.mandatory) as ChallengeId[];
const OPTIONAL_IDS = Object.keys(MATCH_CHALLENGES.optional) as ChallengeId[];
/** Pairs never dealt together: they work against each other. */
const CLASHES: readonly [ChallengeId, ChallengeId][] = [["queen-stays", "lose-queen"]];

export const CHALLENGE_IDS: readonly ChallengeId[] = [...MANDATORY_IDS, ...OPTIONAL_IDS];

export function challengeById(id: ChallengeId): Challenge {
  const mandatory = id in MATCH_CHALLENGES.mandatory;
  const s = (mandatory ? MATCH_CHALLENGES.mandatory : MATCH_CHALLENGES.optional)[id as never] as { goal: number; reward: ChallengeReward };
  const k = KINDS[id];
  return { id, mandatory, goal: s.goal, reward: { ...s.reward }, words: k.words(s.goal), atWin: !!k.atWin, counted: s.goal > 1 && !k.atWin };
}

/** A match's three, by its seed: the first mandatory, then two optional ones that don't clash. The same seed always deals the same. */
export function pickChallenges(seed: number): Challenge[] {
  const rng = mulberry32(seed);
  const first = shuffle(rng, MANDATORY_IDS)[0]!;
  const picked: ChallengeId[] = [first];
  for (const id of shuffle(rng, OPTIONAL_IDS)) {
    if (picked.length === 3) break;
    if (picked.some((p) => CLASHES.some(([a, b]) => (a === p && b === id) || (b === p && a === id)))) continue;
    picked.push(id);
  }
  return picked.map(challengeById);
}

/** The challenges a match start asks for (`ids` as given, else three by the seed). */
export function matchChallengeList(opt: MatchChallengesOption): Challenge[] {
  if (opt.ids?.length) return opt.ids.map(challengeById);
  return pickChallenges(opt.seed ?? 0);
}

/**
 * One board's moves and the side you play there. A match on several boards (the two-board match, Dec 18) counts each challenge over
 * every board: their counts added up, a run "in a row" the best board's, a win-only one missed if any board misses it.
 */
export interface ChallengeBoard {
  moves: readonly ChallengeMove[];
  you: "w" | "b";
}

/** One challenge's progress over the match so far (`won`: the match is over and you won it). */
export function challengeProgress(c: Challenge, moves: readonly ChallengeMove[], you: "w" | "b", won = false): ChallengeProgress {
  return challengeProgressOn(c, [{ moves, you }], won);
}

/** One challenge's progress over a match's boards so far (`won`: the match is over and you won it). */
export function challengeProgressOn(c: Challenge, boards: readonly ChallengeBoard[], won = false): ChallengeProgress {
  const k = KINDS[c.id];
  const counts = boards.map((b) => k.count(b.moves, b.you, c.goal));
  const count = k.inRow ? Math.max(0, ...counts) : counts.reduce((a, n) => a + n, 0);
  if (k.atWin) {
    const failed = boards.some((b) => !!k.failed?.(b.moves, b.you, c.goal, count));
    return { id: c.id, count, goal: c.goal, done: won && !failed, failed };
  }
  return { id: c.id, count: Math.min(count, c.goal), goal: c.goal, done: count >= c.goal, failed: false };
}

/** The match's end: each challenge's verdict, whether the match is cleared, and the pieces earned (merged by piece). */
export function challengeResult(list: readonly Challenge[], moves: readonly ChallengeMove[], you: "w" | "b", won: boolean): ChallengeResult {
  return challengeResultOn(list, [{ moves, you }], won);
}

/** The match's end over its boards (challengeResult for a match on several boards). */
export function challengeResultOn(list: readonly Challenge[], boards: readonly ChallengeBoard[], won: boolean): ChallengeResult {
  const done = list.map((c) => ({ c, done: challengeProgressOn(c, boards, won).done }));
  const mandatoryDone = done.every((d) => !d.c.mandatory || d.done);
  const cleared = won && (!MATCH_CHALLENGES.clearNeedsMandatory || mandatoryDone);
  const pays = MATCH_CHALLENGES.payOnlyWhenCleared ? cleared : won;
  const rewards: ChallengeReward[] = [];
  if (pays)
    for (const d of done) {
      if (!d.done) continue;
      const had = rewards.find((r) => r.piece === d.c.reward.piece);
      if (had) had.count += d.c.reward.count;
      else rewards.push({ ...d.c.reward });
    }
  return { challenges: done.map((d) => ({ id: d.c.id, done: d.done })), rewards, cleared };
}
