/**
 * The example case in the 1 v 1 tutorial (Case.tsx): ten made-up games. One side of each was played by our own bots, Maia at 1500 with
 * Stockfish's best move wherever fair play's check calls the moment critical (`duelMoveRatio`, "crit"). The check itself flags these ten.
 * A move is a character: `x` the engine's, `o` an easier move missed (a mistake most players at that level don't make), `.` any other.
 */
export interface CaseGame {
  result: "won" | "lost" | "drew";
  moves: string;
}

/** A name no account can have: one is kept at 16 characters (server text-filter.ts `cut16`), and this is 17. */
export const CASE_NAME = "Not A Real Player";

export const CASE_GAMES: readonly CaseGame[] = [
  { result: "won", moves: ".........xx........x...................." },
  { result: "won", moves: ".....xxo.xx...................." },
  { result: "lost", moves: ".....xx.o..o..........oxoxx....o......." },
  { result: "won", moves: ".....xxo..xxxx....o.........x..o.........x.........." },
  { result: "won", moves: ".....x.xx.xx..xx.................." },
  { result: "won", moves: "...........xx..x..............................." },
  { result: "drew", moves: "o....xx.x.x....x.........................." },
  { result: "won", moves: ".....x......x........................" },
  { result: "won", moves: "..........x...x.xx..............................." },
  { result: "won", moves: "........x..x..x....x.xo.x...x..." },
];

/**
 * The move he points at: White's 20th in the last game, a knight that leaves the queen to be taken. It takes an even game (an expected
 * score of 0.50 with the next best move) to a winning one (0.93); Maia gives a player at 1500 about a 4% chance of finding it.
 */
export const CASE_MOVE = { game: 9, at: 19, fen: "r4r1k/3q2p1/1ppp3p/n3pp1b/P3P3/2PP1N1P/B4PP1/R2QR1K1 w - - 0 20", move: "f3e5" } as const;
