import { SEARCH_PUZZLES } from "@chessroyale/core";
import { applyMove, inCheck, legalMoves, sideToMove } from "@chessroyale/chess";
import LIST_URL from "./search-puzzles.json?url";

/**
 * The puzzles on the 1 v 1 search (Eric, Dec 17; components/SearchPuzzle.tsx draws them). 100 from the Lichess puzzle database
 * (database.lichess.org, CC0: public domain), picked by rating (about 20 for each star) and short (at most 4 of your moves).
 * In a Lichess puzzle the first move is the other side's: it plays itself, then you find the rest, and the replies play themselves.
 * Pure: the screen calls these and keeps the timing. The list itself loads only when a puzzle is wanted (`loadPuzzles`): a player with
 * "Hide puzzles" checked never fetches it (Eric, Dec 21).
 */

export interface Puzzle {
  /** Lichess's puzzle id (lichess.org/training/<id>). */
  id: string;
  /** The position before the other side's first move. */
  fen: string;
  /** The line in UCI: the other side's first move, then yours and its replies in turn. */
  moves: string;
  /** Its Lichess rating. */
  rating: number;
}

let loading: Promise<readonly Puzzle[]> | null = null;
/** The puzzles (`search-puzzles.json`, a file of its own), fetched once, on the first call. */
export function loadPuzzles(): Promise<readonly Puzzle[]> {
  loading ??= fetch(LIST_URL).then((r) => {
    if (!r.ok) throw new Error(`puzzles: ${r.status}`);
    return r.json() as Promise<readonly Puzzle[]>;
  });
  // (A failed fetch is tried again next time.)
  loading.catch(() => (loading = null));
  return loading;
}

/** A rating as 1 to 5 stars (SEARCH_PUZZLES.starsFrom). */
export const puzzleStars = (rating: number): number => 1 + SEARCH_PUZZLES.starsFrom.filter((r) => rating >= r).length;

export interface PuzzleState {
  puzzle: Puzzle;
  line: readonly string[];
  /** How many of the line's moves are on the board. Odd: your move. */
  ply: number;
  /** The board's position (with a wrong move: the position after it, until it's taken back). */
  fen: string;
  lastMove: string | null;
  /** Your side: the side to move after the first move. */
  you: "w" | "b";
  /** A wrong move on the board, waiting to be taken back (`before`: the position to go back to). */
  wrong: { move: string; before: string; lastMove: string | null } | null;
  solved: boolean;
}

/** A puzzle as it loads: the other side's first move not played yet. */
export function startPuzzle(puzzle: Puzzle): PuzzleState {
  const line = puzzle.moves.split(" ");
  return { puzzle, line, ply: 0, fen: puzzle.fen, lastMove: null, you: sideToMove(puzzle.fen) === "w" ? "b" : "w", wrong: null, solved: false };
}

/** It's the other side's move (the first, or a reply): play it. Otherwise the same state. */
export function autoMove(s: PuzzleState): PuzzleState {
  if (s.solved || s.wrong || s.ply % 2 === 1 || s.ply >= s.line.length) return s;
  const move = s.line[s.ply]!;
  return { ...s, ply: s.ply + 1, fen: applyMove(s.fen, move), lastMove: move };
}

/** Your turn, nothing waiting: the board takes your move. */
export const yourTurn = (s: PuzzleState) => !s.solved && !s.wrong && s.ply % 2 === 1;

const mates = (fen: string) => inCheck(fen) && legalMoves(fen).length === 0;

/**
 * Your move. The line's move is right, and so is any checkmate (as Lichess takes one); the last right move solves the puzzle. Any
 * other move is wrong: it shows on the board until `takeBack`.
 */
export function tryMove(s: PuzzleState, uci: string): PuzzleState {
  if (!yourTurn(s)) return s;
  const want = s.line[s.ply]!;
  const fen = applyMove(s.fen, uci);
  // (A promotion the board names in full, "e7e8q", is the line's "e7e8q"; one without a piece is a queen.)
  const same = uci === want || (uci.length === 4 && want === `${uci}q`);
  if (same || mates(fen)) {
    const ply = s.ply + 1;
    return { ...s, ply, fen, lastMove: uci, solved: ply >= s.line.length || mates(fen) };
  }
  return { ...s, fen, lastMove: uci, wrong: { move: uci, before: s.fen, lastMove: s.lastMove } };
}

/** The wrong move taken back: your turn again, from where you were. */
export function takeBack(s: PuzzleState): PuzzleState {
  return s.wrong ? { ...s, fen: s.wrong.before, lastMove: s.wrong.lastMove, wrong: null } : s;
}

/**
 * The next puzzle after `current`: at random among those not solved on this device (`solved`, their ids), never `current`; once every
 * one is solved, at random among all but `current`. `rand`: 0 to 1.
 */
export function nextPuzzle(solved: ReadonlySet<string>, current: string | null, rand: number, list: readonly Puzzle[]): Puzzle {
  const others = list.filter((p) => p.id !== current);
  const fresh = others.filter((p) => !solved.has(p.id));
  const from = fresh.length ? fresh : others.length ? others : list;
  return from[Math.min(from.length - 1, Math.floor(rand * from.length))]!;
}

export type SolvedWord = (typeof SEARCH_PUZZLES.solvedWords)[number];

/** A solved word (SEARCH_PUZZLES.solvedWords) at random, never `last` again. */
export function solvedWord(last: SolvedWord | null, rand: number): SolvedWord {
  const words = SEARCH_PUZZLES.solvedWords.filter((w) => w !== last);
  return words[Math.min(words.length - 1, Math.floor(rand * words.length))]!;
}

// ---- This device's solved puzzles (their ids), and the puzzle up now (kept while the app is open, so Back and in again is the same one) ----

const SOLVED_KEY = "hunchess.searchPuzzles.solved";

export function solvedHere(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SOLVED_KEY) ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function markSolved(id: string): void {
  try {
    const all = solvedHere();
    all.add(id);
    localStorage.setItem(SOLVED_KEY, JSON.stringify([...all]));
  } catch {
    // (No storage: the next puzzle may be one solved before.)
  }
}

let upNow: string | null = null;
/** The puzzle up now (a search's board mounting again: the same one, from its start). */
export function puzzleUpNow(list: readonly Puzzle[]): Puzzle {
  const p = (upNow && list.find((x) => x.id === upNow)) || nextPuzzle(solvedHere(), null, Math.random(), list);
  upNow = p.id;
  return p;
}
/** The puzzle after the one up now. */
export function puzzleAfter(current: string, list: readonly Puzzle[]): Puzzle {
  const p = nextPuzzle(solvedHere(), current, Math.random(), list);
  upNow = p.id;
  return p;
}
