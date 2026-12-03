import { CROWD_SETTINGS, DEFAULT_SETTINGS, SOLO_CHECK } from "@chessroyale/core";
import { applyMove, gameEndWith, legalMoves, moveNumber, sideToMove, START_FEN, type Base } from "./rules.ts";

/**
 * A solo game's check before it pays (Dec 3, the money review's issue 1; SOLO_CHECK in core's settings;
 * docs/decisions/2026-12-03-solo-check.md). A solo game is played on the device, bots and bosses too, so its result is the device's
 * word. The server can't tell a real game from one a chess program made up, but it can hold the result to a game of chess that fits
 * what it claims: every move legal, the time the server's clock allows for your turns, no more of your turns counted than the boards
 * hold, and a win the boards show. Pure: the server runs it on what the device sends (xp.ts, boss-tokens.ts). It mirrors how the runner builds a board
 * (boards.ts: each move made with applyMove from the position before it; a base replaces the position where a power changed it),
 * so a real game always passes.
 */

/** A board as the record carries it (BoardState's history and bases): every move from its start, and where a power changed it. */
export interface SoloLogBoard {
  history: string[];
  bases?: Base[];
}

/**
 * A solo game's record, sent with its result and its boss battle's finish (SoloMatch.soloLog).
 *   - `turns`: each turn you took (core's tookTurn): the position it was played in (FEN) and your move, or null for a turn with no
 *     move of your own (a God King call, Hollow's dark).
 *   - `boards` and `side` (a 50 v 50, a boss battle): every board the game was played on (one a new form or phase replaced is kept as
 *     it was), and the side you played. Classic plays on many boards that change through the match, so it has none (its check is its
 *     turns).
 */
export interface SoloLog {
  turns: [string, string | null][];
  boards?: SoloLogBoard[];
  side?: "w" | "b";
}

export type SoloMode = "classic" | "crowd" | "boss";

/** What the result claims, and the server's time for it (null: a result sent again, whose time the server didn't measure). */
export interface SoloClaim {
  mode: SoloMode;
  won: boolean;
  ms: number | null;
}

/**
 * The check's answer: a game, with your turns that count (never more than the boards hold: a lower count can only lower what the game
 * pays) and whether the win stands; or why it isn't a game.
 */
export type SoloCheck = { ok: true; turns: number; won: boolean } | { ok: false; why: string };

const UCI = /^[a-h][1-8][a-h][1-8][nbrq]?$/;
const MAX_FEN = 120;
const isFen = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= MAX_FEN;
const isUci = (x: unknown): x is string => typeof x === "string" && UCI.test(x);

/** The legal moves in a position, or null when it isn't one the rules can read. */
function movesIn(fen: string): string[] | null {
  try {
    return legalMoves(fen);
  } catch {
    return null;
  }
}

/** One board replayed: whether every move was legal, your side's plies on it, its bases, and how it ended. */
interface Replayed {
  sidePlies: number;
  bases: number;
  /** Checkmate given by your side. */
  yourMate: boolean;
  /** The move number of its last position (the 50 v 50's move limit). */
  lastMove: number;
}

function replay(raw: unknown, side: "w" | "b"): Replayed | null {
  const b = raw as Partial<SoloLogBoard> | null;
  if (!b || typeof b !== "object" || !Array.isArray(b.history) || b.history.length > SOLO_CHECK.maxPlies || !b.history.every(isUci)) return null;
  const history = b.history;
  const rawBases = b.bases ?? [];
  if (!Array.isArray(rawBases) || rawBases.length > SOLO_CHECK.maxBases) return null;
  // (As baseAt reads them: the latest base at each ply wins.)
  const at = new Map<number, string>();
  const bases: Base[] = [];
  for (const x of rawBases as Partial<Base>[]) {
    if (!x || typeof x !== "object" || !Number.isInteger(x.ply) || x.ply! < 0 || x.ply! > history.length || !isFen(x.fen)) return null;
    if (x.from !== undefined && (!Number.isInteger(x.from) || x.from < 0 || x.from > x.ply!)) return null;
    at.set(x.ply!, x.fen);
    bases.push({ ply: x.ply!, fen: x.fen, ...(x.from !== undefined ? { from: x.from } : {}) });
  }
  let fen = START_FEN;
  let sidePlies = 0;
  try {
    for (let i = 0; i < history.length; i++) {
      fen = at.get(i) ?? fen;
      if (sideToMove(fen) === side) sidePlies++;
      // (applyMove throws on a move the position doesn't allow, as it does when the runner plays one.)
      fen = applyMove(fen, history[i]!);
    }
    fen = at.get(history.length) ?? fen;
    if (movesIn(fen) === null) return null;
    const end = gameEndWith(history, bases);
    return { sidePlies, bases: at.size, yourMate: end === "checkmate" && sideToMove(fen) !== side, lastMove: moveNumber(fen) };
  } catch {
    return null;
  }
}

/**
 * Whether a win stands on these boards: a mate given by your side, or a board that could have reached the battle's move cap (a boss
 * battle's verdict at DEFAULT_SETTINGS.bossMaxMoves of your moves, a pass counted as one) or the 50 v 50's move limit (its verdict
 * after Black's move CROWD_SETTINGS.crowdMoveLimit). Never refused for a win the runner can give; one by the engine's verdict at the
 * cap is the device's word past that point.
 */
function winShown(boards: readonly Replayed[], mode: SoloMode): boolean {
  if (boards.some((b) => b.yourMate)) return true;
  if (mode === "boss") return boards.some((b) => b.sidePlies + b.bases >= DEFAULT_SETTINGS.bossMaxMoves);
  const limit = CROWD_SETTINGS.crowdMoveLimit;
  return limit !== undefined && boards.some((b) => b.lastMove >= limit);
}

/** The check (the module's comment). */
export function checkSoloLog(raw: unknown, claim: SoloClaim): SoloCheck {
  const log = raw as Partial<SoloLog> | null;
  if (!log || typeof log !== "object" || !Array.isArray(log.turns)) return { ok: false, why: "no game" };
  if (log.turns.length > SOLO_CHECK.maxTurns) return { ok: false, why: "too long" };
  // Your turns: each a position the rules can read, and your move one they allow there.
  for (const t of log.turns as unknown[]) {
    if (!Array.isArray(t) || t.length !== 2 || !isFen(t[0]) || (t[1] !== null && !isUci(t[1]))) return { ok: false, why: "not a turn" };
    const moves = movesIn(t[0]);
    if (!moves || (t[1] !== null && !moves.includes(t[1]))) return { ok: false, why: "an illegal move" };
  }
  const turns = log.turns.length;
  // The server's clock: at least SOLO_CHECK.minMsPerTurn a turn (a result sent again has no time to check).
  if (claim.ms !== null && claim.ms < turns * SOLO_CHECK.minMsPerTurn) return { ok: false, why: "too fast" };
  if (claim.mode === "classic") return { ok: true, turns, won: claim.won };
  // A 50 v 50 or a boss battle: its boards, every move legal; your turns counted up to your side's moves on them (a pass is a base, and
  // a board may end on a turn of yours not played yet).
  const side = log.side;
  if ((side !== "w" && side !== "b") || !Array.isArray(log.boards) || log.boards.length < 1 || log.boards.length > SOLO_CHECK.maxBoards) return { ok: false, why: "no boards" };
  const boards: Replayed[] = [];
  for (const b of log.boards) {
    const r = replay(b, side);
    if (!r) return { ok: false, why: "an illegal board" };
    boards.push(r);
  }
  const held = boards.reduce((n, b) => n + b.sidePlies + b.bases + 1, 0);
  return { ok: true, turns: Math.min(turns, held), won: claim.won && winShown(boards, claim.mode) };
}
