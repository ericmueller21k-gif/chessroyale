import { brilliance, positionDecided, type MaterialSlip } from "@chessroyale/core";
import { toSan } from "./rules.ts";
import type { BoardRound, RoundReport } from "./runner.ts";

/**
 * Your own judged moves in a match, for the breakdown, the result page and the miss warning. The app builds each from its reveal
 * (`moveRecordFrom`); the match room keeps everyone's (`noteMoves`), so a player back from a reload gets theirs, and only theirs
 * (`loggedMoves`; the "myMoves" message).
 */

/** One turn of yours, as the breakdown shows it. */
export interface MoveRecord {
  stage: number;
  round: number;
  fen: string;
  move: string | null;
  san: string;
  loss: number | null;
  /** The loss as it counted for points, when the opening allowance took something off; or why it didn't (material). */
  counted?: number;
  material?: MaterialSlip;
  roundScore: number;
  /** The engine's best move (after the re-check), and how many of those who picked found it (within 1.5 points). */
  bestMove?: string;
  found?: number;
  pickers?: number;
  /** Everyone's average loss that turn, as it counted for points (the round score is measured from it). */
  avgLoss?: number | null;
  /** The same before the opening allowance, when that differs. */
  avgRaw?: number;
  /** Your pick separated the field (a brilliant move, made without a power-up). */
  brilliant?: boolean;
  usedPowerUp?: boolean;
  /** The game was already won or lost before the move, so it says little about your play (core's positionDecided, for "Est. rating"). */
  decided?: boolean;
  /** Crowd 50 v 50, a miss: your misses in the game with this one (PlayerRoundResult.missNo). */
  missNo?: number;
  /**
   * No move of your own, but your turn (core's OwnTurn: XP's minimum counts it, ownMoves): you called the God King to play it
   * (`abstained`), or Hollow's dark ended it at your last wrong try (`darkOut`, solo: online the match room counts it).
   */
  abstained?: boolean;
  darkOut?: boolean;
}

/** Whether the game was already decided before a judged round's move (undefined: nothing scored). */
export const roundDecided = (b: Pick<BoardRound, "scored">): boolean | undefined => (b.scored[0] ? positionDecided(b.scored[0].expected) : undefined);

/** What a reveal says of your board (BoardRound's part of it; `decided`: roundDecided, missing from an older version). */
type RevealedBoard = Pick<BoardRound, "fenBefore" | "bestMove"> & { decided?: boolean; result: Pick<BoardRound["result"], "players" | "brilliant"> };

/** Your move from a reveal, with what the elimination breakdown needs (null if you weren't picking). */
export function moveRecordFrom(stage: number, round: number, mine: RevealedBoard, isYou: (id: string) => boolean): MoveRecord | null {
  const players = mine.result.players;
  const me = players.find((p) => isYou(p.playerId));
  if (!me) return null;
  const picked = players.filter((p) => p.move && p.loss !== null);
  const bril = brilliance(players);
  return {
    stage,
    round,
    fen: mine.fenBefore,
    move: me.move,
    san: me.move ? toSan(mine.fenBefore, me.move) : "—",
    loss: me.loss,
    ...(me.counted !== undefined ? { counted: me.counted } : {}),
    ...(me.material ? { material: me.material } : {}),
    roundScore: me.roundScore,
    bestMove: mine.bestMove,
    found: picked.filter((p) => p.loss! <= 1.5).length,
    pickers: picked.length,
    avgLoss: picked.length ? picked.reduce((s, p) => s + (p.counted ?? p.loss!), 0) / picked.length : null,
    ...(picked.some((p) => p.counted !== undefined) ? { avgRaw: picked.reduce((s, p) => s + p.loss!, 0) / picked.length } : {}),
    brilliant: !!(mine.result.brilliant ?? bril)?.players.includes(me.playerId),
    usedPowerUp: !!me.usedPowerUp,
    ...(mine.decided !== undefined ? { decided: mine.decided } : {}),
    ...(me.missNo ? { missNo: me.missNo } : {}),
    ...(me.abstained ? { abstained: true } : {}),
  };
}

type Shared = "stage" | "round" | "fen" | "bestMove" | "found" | "pickers" | "avgLoss" | "avgRaw" | "decided";

/** Everyone's own moves as the match room keeps them: what a board's players share once, then each player's own part (`at`: which). */
export interface MovesLog {
  boards: Pick<MoveRecord, Shared>[];
  by: Record<string, ({ at: number } & Omit<MoveRecord, Shared | "san">)[]>;
}

/** A judged round's moves added to the log, for the players `keep` names. True if it added any. */
export function noteMoves(log: MovesLog, stage: number, round: number, boards: RoundReport["boards"], keep: (id: string) => boolean): boolean {
  let added = false;
  for (const b of boards) {
    let at = -1;
    const decided = roundDecided(b);
    for (const id of b.playerIds.filter(keep)) {
      const rec = moveRecordFrom(stage, round, { ...b, decided }, (x) => x === id);
      if (!rec) continue;
      const { stage: st, round: r, fen, bestMove, found, pickers, avgLoss, avgRaw, decided: _decided, san: _san, ...own } = rec;
      if (at < 0) at = log.boards.push({ stage: st, round: r, fen, bestMove, found, pickers, avgLoss, ...(avgRaw !== undefined ? { avgRaw } : {}), ...(decided !== undefined ? { decided } : {}) }) - 1;
      (log.by[id] ??= []).push({ at, ...own });
      added = true;
    }
  }
  return added;
}

/** A turn nobody moved on as the battle was lost on time: in the log for each of `ids` as a miss that was never scored (so no best move yet). */
export function noteMissed(log: MovesLog, stage: number, round: number, fen: string, ids: readonly string[], roundScore: number): boolean {
  if (!ids.length) return false;
  const at = log.boards.push({ stage, round, fen }) - 1;
  for (const id of ids) (log.by[id] ??= []).push({ at, move: null, loss: null, roundScore });
  return true;
}

/** One player's own moves from the log, in order. */
export function loggedMoves(log: MovesLog | undefined, id: string): MoveRecord[] {
  return (log?.by[id] ?? []).map(({ at, ...own }) => {
    const shared = log!.boards[at]!;
    return { ...shared, ...own, san: own.move ? toSan(shared.fen, own.move) : "—" };
  });
}
