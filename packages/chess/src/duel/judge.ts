/**
 * Ranked 1 v 1's checks (docs/areas/fairplay.md, "1 v 1"; core duel-fairplay.ts): the positions both players' devices score once a
 * game ends, the judge's job for each (the crowd's own: judge.ts, the top moves at the game's engine budget and the pick), and what the
 * check records of a pick, from a device's report or the engine server's scores. Shared by the app (which runs the jobs) and the server
 * (which works each report out again with the same code, so two honest devices' answers are identical: the browser engine is
 * deterministic, reports/judge-determinism.md).
 */
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { duelScoredClasses, type DuelMove } from "@chessroyale/anticheat";
import { START_FEN, applyMove, legalMoves } from "../rules.ts";
import { stockfishRefuses } from "../uci.ts";
import { judgedBoard, type JudgeJob, type JudgeReport } from "../judge.ts";
import { theoryPlies } from "../theory.ts";

/** The position before each move of a game (index: ply), from the starting position. */
export function duelPositions(moves: readonly string[]): string[] {
  const fens: string[] = [];
  let fen = START_FEN;
  for (const m of moves) {
    fens.push(fen);
    fen = applyMove(fen, m);
  }
  return fens;
}

/** A position's legal moves, or none (one chess.js can't read: never scored). */
function legalOf(fen: string): string[] {
  try {
    return legalMoves(fen);
  } catch {
    return [];
  }
}

/**
 * The first ply that can count: past the book (`signals.bookPlies`) and past opening theory (theory.ts: every move into a known position,
 * from the start, is preparation and never evidence; once a move leaves theory, everything after it counts).
 */
export const duelCountFrom = (moves: readonly string[], book: number = FAIRPLAY.signals.bookPlies): number => Math.max(book, theoryPlies(moves));

/**
 * The plies a finished game's devices score, both sides': from the book on (`signals.bookPlies`), each with more than one legal move and
 * a position Stockfish takes (engine.ts never sends one it refuses), at most `duel.maxPlies` of them counted from the book as before
 * theory, then the theory plies (duelCountFrom) left out. So theory only ever takes plies away: a long game's late plies past the cap
 * stay unscored as they were.
 */
export function duelJudgePlies(moves: readonly string[], book: number = FAIRPLAY.signals.bookPlies, max: number = FAIRPLAY.duel.maxPlies): number[] {
  const fens = duelPositions(moves);
  const from = duelCountFrom(moves, book);
  const out: number[] = [];
  for (let ply = book, counted = 0; ply < moves.length && counted < max; ply++) {
    const fen = fens[ply]!;
    if (legalOf(fen).length > 1 && !stockfishRefuses(fen)) {
      counted++;
      if (ply >= from) out.push(ply);
    }
  }
  return out;
}

/**
 * The judge's build: the engine file every device and our residents' program run, its budget, and the job's own revision (bump
 * `DUEL_JUDGE_REV` whenever a change to the judge's job, the crowd's included (judge.ts; server judge-replays.ts `own`), or the engine's options changes a device's numbers for a position). Two numbers
 * for one ply are compared only when they come from the same build: a mismatch is a missing check, never a dispute (Dec 1, simplified;
 * Fable's point 9: players on two cached versions of the app). The engine package's version is checked against node_modules by a test.
 */
export const DUEL_ENGINE_BUILD = "stockfish-19.0.0-lite-single";
export const DUEL_JUDGE_REV = 1;
export function duelJudgeVersion(): string {
  const s = DEFAULT_SETTINGS;
  return `${DUEL_ENGINE_BUILD}/n${s.engineNodes}/h${s.engineHashMb}/c${s.botCandidateMoves}/r${DUEL_JUDGE_REV}`;
}

/** The judge's job for one ply: the crowd's job with one pick and no bots (the top moves at the game's budget, then the pick if outside them). */
export function duelJudgeJob(fen: string, move: string, ply: number): JudgeJob {
  const s = DEFAULT_SETTINGS;
  return { id: String(ply), fen, picks: [move], bots: [], seed: 0, rules: { botCandidateMoves: s.botCandidateMoves, botRandomMoveChance: s.botRandomMoveChance, botPowerUpLoss: s.botPowerUpLoss } };
}

/** A pick as the check records it: the move's numbers, and the scored moves near the best and good (what the human-move check prices). */
export type DuelScored = Omit<DuelMove, "thinkMs"> & { classes: { near: string[]; good: string[] } };

/** A pick as the check records it (without its time), from scores of moves in its position (each the mover's expected score); null without the pick's. */
export function duelMoveFromScores(fen: string, move: string, ply: number, last: string | null, scores: readonly { move: string; expected: number }[]): DuelScored | null {
  const own = scores.find((s) => s.move === move);
  if (!own) return null;
  // (The best: the highest scored, the first of equals in the scores' order: the same on every device and on the server.)
  let best = scores[0]!;
  for (const s of scores) if (s.expected > best.expected + 1e-12) best = s;
  const sorted = [...scores].map((s) => s.expected).sort((a, b) => b - a);
  const pts = (e: number) => Math.max(0, (best.expected - e) * 100);
  return {
    ply,
    move,
    best: best.move,
    loss: Math.round(pts(own.expected) * 100) / 100,
    rank: 1 + scores.filter((s) => s.expected > own.expected + 1e-9).length,
    bestExp: Math.round(best.expected * 10_000) / 10_000,
    gap: sorted.length > 1 ? Math.round(pts(sorted[1]!) * 100) / 100 : null,
    near: scores.filter((s) => pts(s.expected) <= FAIRPLAY.deep.nearBestLoss).length,
    legal: legalOf(fen).length,
    place: scores.indexOf(own),
    ties: scores.filter((s) => Math.abs(s.expected - own.expected) < 1e-9).length,
    ...(last && best.move.slice(2, 4) === last.slice(2, 4) ? { recapture: true } : {}),
    classes: duelScoredClasses(scores),
  };
}

/** A device's report for one ply as the check records it, worked out by the judge's own code (judgedBoard); null if it doesn't hold together. */
export function duelMoveFromReport(fen: string, move: string, ply: number, last: string | null, report: JudgeReport): DuelScored | null {
  const board = judgedBoard(duelJudgeJob(fen, move, ply), report);
  if (!board) return null;
  // (The judge's own order: its best first, then the top moves and the pick as scored.)
  const scores = Object.entries(board.expectedAfter).map(([m, expected]) => ({ move: m, expected }));
  scores.sort((a, b) => (a.move === board.bestMove ? -1 : b.move === board.bestMove ? 1 : 0));
  if (!scores.some((s) => s.move === board.bestMove)) scores.unshift({ move: board.bestMove, expected: board.bestExpected });
  return duelMoveFromScores(fen, move, ply, last, scores);
}

/**
 * A recorded pick, compact (the game's row has the move and its time): [ply, best, loss, rank, bestExp, gap, near, legal, recapture, and
 * the scored moves the human-move check prices: "<near the best, space-separated>|<good>", its place in the judge's order, and the moves
 * tied with it] (the last ones missing on a pick from before each).
 */
export type DuelPacked = [number, string, number, number, number, number | null, number, number, 0 | 1, string?, number?, number?];
export const packDuelMove = (m: Omit<DuelMove, "thinkMs" | "move"> & { classes?: { near: readonly string[]; good: readonly string[] } }): DuelPacked => {
  const p: DuelPacked = [m.ply, m.best, m.loss, m.rank, m.bestExp, m.gap, m.near, m.legal, m.recapture ? 1 : 0];
  if (m.classes) p.push(`${m.classes.near.join(" ")}|${m.classes.good.join(" ")}`);
  if (m.classes && m.place !== undefined && m.ties !== undefined) p.push(m.place, m.ties);
  return p;
};
/** A packed pick's scored moves near the best and good (null: a pick from before the human-move check). */
export function packedClasses(p: DuelPacked): { near: string[]; good: string[] } | null {
  const c = p[9];
  if (typeof c !== "string" || !c.includes("|")) return null;
  const [near, good] = c.split("|");
  const list = (x: string | undefined) => (x ? x.split(" ").filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) : []);
  return { near: list(near), good: list(good) };
}
/**
 * A packed pick read back, with its time and the page switches while it was played (`away`, by ply: Dec 1, the case page only) from the
 * game's row, and the count of its scored moves near the best or good (`sound`: core duelFullTop) when they were kept.
 */
export function unpackDuelMove(p: unknown, moves: readonly string[], times: readonly number[], away: readonly number[] = []): DuelMove | null {
  if (!Array.isArray(p) || p.length < 9) return null;
  const [ply, best, loss, rank, bestExp, gap, near, legal, recapture] = p as DuelPacked;
  if (!Number.isInteger(ply) || ply < 0 || ply >= moves.length || typeof best !== "string" || ![loss, rank, bestExp, near, legal].every((x) => typeof x === "number" && Number.isFinite(x))) return null;
  const c = packedClasses(p as DuelPacked);
  return {
    ply,
    move: moves[ply]!,
    best,
    loss,
    rank,
    bestExp,
    gap: typeof gap === "number" ? gap : null,
    near,
    legal,
    ...(recapture ? { recapture: true } : {}),
    thinkMs: times[ply] ?? 0,
    ...(c ? { sound: c.near.length + c.good.length } : {}),
    ...(typeof p[10] === "number" && typeof p[11] === "number" ? { place: p[10], ties: p[11] } : {}),
    ...(away[ply] ? { away: away[ply] } : {}),
  };
}
