import { Chess } from "chess.js";
import { START_FEN, applyMove } from "../src/index.ts";

/**
 * A made-up game of chess for the tests of a solo game's check (solo-check.ts; the server's solo-log.ts sends it as a solo game's
 * record): `turns` moves of White's, each answered by Black, with no position twice, and with `mate` ending in White's mate (the
 * Scholar's: e4, Bc4, Qh5, Qxf7#, its 4 moves among the turns). No position comes twice because one side always moves on: first
 * Black's pawns and pieces step forward while White's queen's knight goes out and back, then White's do while Black's rook goes out
 * and back. None of the moves gets in the mate's way. Every move is played as it's added, so a line that stops being legal throws.
 * At most 30 turns (MAX_TURNS).
 */
export const MAX_TURNS = 30;

/**
 * Black's moves that move on for good, in this order: each makes room for a later one, none guards f7, and his king never gets a way
 * out of the mate (d7 opens only once e7 has, where the queen on f7 covers it).
 */
const BLACK_ON = ["a7a6", "a6a5", "b7b6", "b6b5", "b5b4", "c7c6", "c6c5", "h7h6", "e7e5", "d7d6", "g7g5", "c8b7", "b8d7", "g8f6", "a8a7", "a7a6"];
/** White's, none in the way of the mate's bishop or queen. */
const WHITE_ON = ["a2a4", "b2b3", "d2d4", "g2g3", "c1d2", "d2c3", "f2f4", "g1h3", "h1g1", "a1a3", "a3a2"];
/** The mate: its first three also move White on in a game with no mate. */
const MATE = ["e2e4", "f1c4", "d1h5", "h5f7"];

export function madeUpGame(turns: number, mate = false): { history: string[]; mine: [string, string][]; fen: string } {
  if (turns > MAX_TURNS || (mate && turns < MATE.length)) throw new Error(`madeUpGame makes 4 to ${MAX_TURNS} turns with a mate, up to ${MAX_TURNS} without`);
  const history: string[] = [];
  const mine: [string, string][] = [];
  let fen = START_FEN;
  const play = (m: string) => {
    fen = applyMove(fen, m);
    history.push(m);
  };
  let black = 0;
  let white = 0;
  let knight = false;
  let rook = false;
  for (let k = 0; k < turns; k++) {
    // White: the mate's moves at the end; else the knight out and back while Black moves on; else White moves on.
    const w = mate && k >= turns - MATE.length ? MATE[k - (turns - MATE.length)]! : black < BLACK_ON.length ? ((knight = !knight) ? "b1c3" : "c3b1") : (WHITE_ON[white++] ?? MATE[white - 1 - WHITE_ON.length]!);
    mine.push([fen, w]);
    play(w);
    if (mate && k === turns - 1) break;
    // Black: on while it can; then his rook out and back (home on h8 before the mate, where it can't take on f7).
    const lastBeforeMate = mate && k === turns - 2;
    play(black < BLACK_ON.length ? BLACK_ON[black++]! : lastBeforeMate && !rook ? "a6a7" : (rook = !rook) ? "h8h7" : "h7h8");
  }
  return { history, mine, fen };
}

/**
 * A longer made-up game, `turns` moves a side (the move cap's tests): a walk that never comes to the same position twice and never
 * ends the game (no mate, stalemate, fifty moves or too little material), pawns pushed first so the fifty-move count keeps starting
 * again, pieces moved while none can go, a capture only when nothing else is left. Its moves vary with `seed`; it starts from `start`
 * (a standard position, White to move: `mine` are White's turns).
 */
export function longGame(turns: number, seed = 1, start = START_FEN): { history: string[]; mine: [string, string][] } {
  const game = new Chess(start);
  const place = () => game.fen().split(" ", 4).join(" ");
  const seen = new Set([place()]);
  const history: string[] = [];
  const mine: [string, string][] = [];
  let r = seed;
  for (let ply = 0; ply < 2 * turns; ply++) {
    const moves = game.moves({ verbose: true });
    const kind = (m: (typeof moves)[number]) => (m.captured ? 2 : m.piece === "p" ? 0 : 1);
    r = (r * 1103515245 + 12345) % 2 ** 31;
    const order = [...moves].sort((a, b) => kind(a) - kind(b) || ((moves.indexOf(a) + r) % moves.length) - ((moves.indexOf(b) + r) % moves.length));
    const fen = game.fen();
    const next = order.find((m) => {
      game.move(m.lan);
      const ok = !game.isGameOver() && !seen.has(place());
      game.undo();
      return ok;
    });
    if (!next) throw new Error(`longGame: stuck at ply ${ply}`);
    if (ply % 2 === 0) mine.push([fen, next.lan]);
    game.move(next.lan);
    seen.add(place());
    history.push(next.lan);
  }
  return { history, mine };
}
