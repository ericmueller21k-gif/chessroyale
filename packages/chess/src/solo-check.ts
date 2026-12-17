import { Chess } from "chess.js";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, SOLO_CHECK, crowdLimitReached } from "@chessroyale/core";
import { isChess960Fen, position960 } from "./chess960.ts";
import { applyMove, gameEndWith, legalMoves, sideToMove, START_FEN, type Base } from "./rules.ts";

/**
 * A solo game's check before it pays (Dec 3, the money review's issue 1 and the review of #1192; SOLO_CHECK in core's settings;
 * docs/decisions/2026-12-03-solo-check.md and 2026-12-03-solo-check-tied.md). A solo game is played on the device, bots and bosses
 * too, so its result is the device's word. The server can't tell a real game from one a chess program made up, but it can hold the
 * result to a game of chess that fits what it claims: every move legal, no move after the board's game ended (a mate, a stalemate,
 * the third repetition, fifty moves, too little material: the runner ends the battle there), each turn of yours a position your side
 * had to move in on one of the boards (one turn a position), the time the server's clock allows for your turns, and a win the boards
 * show. A power's change between moves (a base) is followed but never counts as a move of yours. Classic sends no boards: no position
 * may come three times among its turns, each move must be legal there, and it never pays a win (its win is a placement by move quality).
 * Pure: the server runs it on what the device sends (xp.ts, boss-tokens.ts). It mirrors how the runner builds a board (boards.ts: each
 * move made from the position before it; a base replaces the position where a power changed it), so a real game always passes (the
 * boss kit plays every boss's battle through it, to his move cap).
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
 * The check's answer: a game, with your turns that count (those tied to a position of the boards: a lower count can only lower what
 * the game pays) and whether the win stands; or why it isn't a game.
 */
export type SoloCheck = { ok: true; turns: number; won: boolean } | { ok: false; why: string };

const UCI = /^[a-h][1-8][a-h][1-8][nbrq]?$/;
const MAX_FEN = 120;
const isFen = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= MAX_FEN;
const isUci = (x: unknown): x is string => typeof x === "string" && UCI.test(x);
/** A position as a turn and a board share it: the pieces, the side to move, castling and en passant (the move counters left out). */
const placeOf = (fen: string) => fen.split(" ", 4).join(" ");

/**
 * Whether a move is legal in a position (`known`: the answers so far). Played rather than listed: chess.js writes every legal move's
 * SAN when it lists them, which costs ten times as much.
 */
function legalHere(fen: string, move: string, known: Map<string, boolean>): boolean {
  const key = `${fen}|${move}`;
  let ok = known.get(key);
  if (ok === undefined) {
    try {
      applyMove(fen, move);
      ok = true;
    } catch {
      ok = false;
    }
    known.set(key, ok);
  }
  return ok;
}

/** Whether a position is one the rules can read (a turn with no move of yours: Classic's). */
function readable(fen: string): boolean {
  try {
    return isChess960Fen(fen) ? legalMoves(fen) !== null : !!new Chess(fen);
  } catch {
    return false;
  }
}

/** A position your side had to move in on a board: how many times it came, and the moves played from it. */
interface Spot {
  n: number;
  played: Set<string>;
}

/** One board replayed: your side's moves on it, how it ended, and the positions your side had to move in. */
interface Replayed {
  /** Your side's moves on the board (a base never counts as one). */
  sidePlies: number;
  /** Checkmate given by your side. */
  yourMate: boolean;
  /**
   * The move number its moves reach (the 50 v 50's move limit, crowdLimitReached): counted from the plies played, a base's own move
   * number never read (a base could name any; the delta review of #1192, D3).
   */
  lastMove: number;
}

/** A board's bases as baseAt reads them (the latest at each ply wins), or null when one isn't a base. */
interface Bases {
  at: Map<number, Base>;
  list: Base[];
}
function basesOf(raw: unknown, plies: number): Bases | null {
  const rawBases = raw ?? [];
  if (!Array.isArray(rawBases) || rawBases.length > SOLO_CHECK.maxBases) return null;
  const at = new Map<number, Base>();
  const list: Base[] = [];
  for (const x of rawBases as Partial<Base>[]) {
    if (!x || typeof x !== "object" || !Number.isInteger(x.ply) || x.ply! < 0 || x.ply! > plies || !isFen(x.fen)) return null;
    if (x.from !== undefined && (!Number.isInteger(x.from) || x.from < 0 || x.from > x.ply!)) return null;
    const base: Base = { ply: x.ply!, fen: x.fen, ...(x.from !== undefined ? { from: x.from } : {}) };
    at.set(base.ply, base);
    list.push(base);
  }
  return { at, list };
}

/**
 * Replays a board, noting each position your side had to move in (`spots`). Null when it isn't a game the runner could have played:
 * a move the position doesn't allow; a move after the board's game ended (boardEnd's rules: a mate or a stalemate leave no legal move,
 * and the third repetition, fifty moves or too little material end it, counted from the latest base, and through a Revision's `from`
 * as gameEndWith counts it, and through a pass); a Revision (`from`) that isn't the position it goes back to; a power's change of the
 * pieces that puts the board back to a position its game already had since the latest base (no power undoes moves but the Revision,
 * which says so); or a base that changes neither the pieces nor the side to move (no power writes one).
 * A Chess960 stretch (castling rights by file) is replayed by its own rules and ended as gameEnd960 ends it (position960: its
 * repetition key, too little material, fifty moves; the delta review of #1192, D2).
 */
function replay(history: readonly string[], bases: Bases, side: "w" | "b", spots: Map<string, Spot>): Replayed | null {
  const note = (fen: string, move: string | null) => {
    const key = placeOf(fen);
    const spot = spots.get(key) ?? { n: 0, played: new Set<string>() };
    spot.n++;
    if (move) spot.played.add(move);
    spots.set(key, spot);
  };
  /** Each ply's position (placeOf), as a repetition counts it (chess.js's hash), and the ply of the latest base at or before it. */
  const places: string[] = [];
  const keys: string[] = [];
  const from: number[] = [];
  /** The positions of the game up to a ply, as lineTo builds it: from the latest base, and through a Revision to the ply it names. */
  const line = (ply: number): string[] => {
    const b = from[ply]!;
    const back = bases.at.get(b)?.from;
    return back !== undefined && back < b ? [...line(back), ...keys.slice(b + 1, ply + 1)] : keys.slice(b, ply + 1);
  };
  let fen = START_FEN;
  let game: Chess | null = null;
  /** Where `game` is null (a Chess960 stretch): the position as gameEnd960 judges it. */
  let here960: { key: string; drawn: boolean } | null = null;
  let counts = new Map<string, number>();
  let start = 0;
  let sidePlies = 0;
  try {
    for (let i = 0; i <= history.length; i++) {
      const base = bases.at.get(i);
      if (base || i === 0) {
        const was = fen;
        fen = base?.fen ?? START_FEN;
        game = isChess960Fen(fen) ? null : new Chess(fen);
        here960 = game ? null : position960(fen);
        const key = game ? game.hash() : here960!.key;
        if (base?.from !== undefined && base.from < i) {
          // (A Revision: the position after ply `from`, the game counted through it, as gameEndWith counts it.)
          if (placeOf(fen) !== places[base.from]) return null;
          counts = new Map();
          for (const k of line(base.from)) counts.set(k, (counts.get(k) ?? 0) + 1);
        } else if (i > 0 && was.split(" ", 1)[0] === fen.split(" ", 1)[0]) {
          // (The pieces as they were. No power writes a base that also leaves the side to move as it was (the boss kit, Dec 3): one
          // would only start the repetition count again, so it's refused. A pass (the other side to move: powers of Hollow's, Chub &
          // Chirp's, the gardener's, Dash's and Chandy's pass a turn so) keeps the count going through it, where boardEnd starts it
          // again: else a pass every few moves would let the same positions come forever (the delta review of #1192, D1).)
          if (sideToMove(was) === sideToMove(fen)) return null;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        } else {
          // (A power that changed the pieces (a burn, a bounce, a move of his) never brings back a position of the game so far.)
          if (i > 0 && counts.has(key)) return null;
          counts = new Map([[key, 1]]);
        }
        start = i;
        keys[i] = key;
      }
      places[i] = placeOf(fen);
      from[i] = start;
      const move = history[i];
      if (sideToMove(fen) === side) {
        note(fen, move ?? null);
        if (move !== undefined) sidePlies++;
      }
      if (move === undefined) break;
      // (The board's game over before this move (a third repetition, fifty moves, too little material; after a mate or a stalemate no
      // move is legal): the runner ends the battle there, so no move can follow.)
      if ((counts.get(keys[i]!) ?? 0) >= 3 || (game ? game.isDrawByFiftyMoves() || game.isInsufficientMaterial() : here960!.drawn)) return null;
      if (game) {
        // (chess.js throws on a move the position doesn't allow, as applyMove does when the runner plays one.)
        game.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
        fen = game.fen();
      } else {
        fen = applyMove(fen, move);
        here960 = position960(fen);
      }
      const key = game ? game.hash() : here960!.key;
      keys[i + 1] = key;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const mate = game ? game.isCheckmate() : gameEndWith(history, bases.list) === "checkmate";
    // (Its move number from the plies played: from the position at ply 0, move 1, a Black move ending each move.)
    const first = bases.at.get(0)?.fen ?? START_FEN;
    return { sidePlies, yourMate: mate && sideToMove(fen) !== side, lastMove: 1 + Math.floor((history.length + (sideToMove(first) === "b" ? 1 : 0)) / 2) };
  } catch {
    return null;
  }
}

/**
 * Whether a win stands on these boards: a mate given by your side, or a board where the battle's move cap could have ended it (a boss
 * battle's verdict at DEFAULT_SETTINGS.bossMaxMoves of your moves on a board, a power's change never counted as one) or the 50 v 50's
 * move limit (its verdict after Black's move CROWD_SETTINGS.crowdMoveLimit: crowdLimitReached, as the runner ends it). One by the
 * engine's verdict at the cap is the device's word past that point.
 */
function winShown(boards: readonly Replayed[], mode: SoloMode): boolean {
  if (boards.some((b) => b.yourMate)) return true;
  if (mode === "boss") return boards.some((b) => b.sidePlies >= DEFAULT_SETTINGS.bossMaxMoves);
  return boards.some((b) => crowdLimitReached(CROWD_SETTINGS, b.lastMove));
}

/** The check (the module's comment). */
export function checkSoloLog(raw: unknown, claim: SoloClaim): SoloCheck {
  const log = raw as Partial<SoloLog> | null;
  if (!log || typeof log !== "object" || !Array.isArray(log.turns)) return { ok: false, why: "no game" };
  if (log.turns.length > SOLO_CHECK.maxTurns) return { ok: false, why: "too long" };
  for (const t of log.turns as unknown[]) if (!Array.isArray(t) || t.length !== 2 || !isFen(t[0]) || (t[1] !== null && !isUci(t[1]))) return { ok: false, why: "not a turn" };
  const turns = log.turns as [string, string | null][];
  // The server's clock: at least SOLO_CHECK.minMsPerTurn a turn (a result sent again has no time to check).
  if (claim.ms !== null && claim.ms < turns.length * SOLO_CHECK.minMsPerTurn) return { ok: false, why: "too fast" };
  const known = new Map<string, boolean>();
  if (claim.mode === "classic") {
    // Classic: your turns, no position three times (the third repetition ends a board's game, so a real one has a position at most
    // twice) and your move legal there; never a win (its boards aren't sent).
    const seen = new Map<string, number>();
    for (const [fen, move] of turns) {
      const key = placeOf(fen);
      const n = (seen.get(key) ?? 0) + 1;
      if (n > 2) return { ok: false, why: "a position three times" };
      seen.set(key, n);
      if (move !== null ? !legalHere(fen, move, known) : !readable(fen)) return { ok: false, why: "an illegal move" };
    }
    return { ok: true, turns: turns.length, won: false };
  }
  // A 50 v 50 or a boss battle: its boards (the cheap limits first, then every move replayed).
  const side = log.side;
  const raws = log.boards;
  if ((side !== "w" && side !== "b") || !Array.isArray(raws) || raws.length < 1 || raws.length > SOLO_CHECK.maxBoards) return { ok: false, why: "no boards" };
  let plies = 0;
  const shaped: { history: string[]; bases: Bases }[] = [];
  for (const b of raws as Partial<SoloLogBoard>[]) {
    if (!b || typeof b !== "object" || !Array.isArray(b.history) || b.history.length > SOLO_CHECK.maxPlies || !b.history.every(isUci)) return { ok: false, why: "an illegal board" };
    plies += b.history.length;
    if (plies > SOLO_CHECK.maxAllPlies) return { ok: false, why: "too long" };
    const bases = basesOf(b.bases, b.history.length);
    if (!bases) return { ok: false, why: "an illegal board" };
    shaped.push({ history: b.history, bases });
  }
  const spots = new Map<string, Spot>();
  const boards: Replayed[] = [];
  for (const b of shaped) {
    const r = replay(b.history, b.bases, side, spots);
    if (!r) return { ok: false, why: "an illegal board" };
    boards.push(r);
  }
  // Your turns: each counted where it's tied to a position your side had to move in on the boards (one turn a position), with your
  // move legal there (an illegal one isn't a game). A turn the boards don't hold isn't counted: a lower count only lowers the pay.
  let counted = 0;
  for (const [fen, move] of turns) {
    const spot = spots.get(placeOf(fen));
    if (!spot || spot.n < 1) continue;
    if (move !== null && !spot.played.has(move) && !legalHere(fen, move, known)) return { ok: false, why: "an illegal move" };
    spot.n--;
    counted++;
  }
  return { ok: true, turns: counted, won: claim.won && winShown(boards, claim.mode) };
}
