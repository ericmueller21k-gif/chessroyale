import type { AutoChessSettings } from "@chessroyale/core";
import { tookAfter, type Took } from "../captures.ts";
import { moveMs, moveStars, playFight, thinFight, withPiece, type StarCount } from "@chessroyale/chess/autochess";

/** What the board shows from `at` ms into the fight, until the next frame. */
export interface FilmFrame {
  at: number;
  fen: string;
  last: string | null;
  plies: number;
  stars: Record<string, StarCount>;
  /** The pieces taken so far. */
  took: Took;
  /** A pawn that cashes in with this frame's move: its square. */
  cashIn?: string;
}

/**
 * An online fight as this device shows it: the server's moves, each at the time the bot game would play it, counted from the fight's
 * beginning. A player who comes back in the middle so lands where the other one is, and both see the end as the server's result comes.
 * The moves are played by the fight's own code (`playFight`), with the server's in place of the engine's.
 */
export async function filmOf(fight: { fen: string; stars: Readonly<Record<string, StarCount>>; moves: readonly string[] }, cfg: AutoChessSettings): Promise<FilmFrame[]> {
  const frames: FilmFrame[] = [{ at: 0, fen: fight.fen, last: null, plies: 0, stars: { ...fight.stars }, took: [] }];
  let fen = fight.fen;
  let at = 0;
  let n = 0;
  await playFight(fight.fen, {
    cfg,
    pick: async () => fight.moves[n] ?? null,
    wait: async () => {},
    rng: () => 0,
    cancelled: () => n >= fight.moves.length,
    onStep: (s) => {
      at += moveMs(n, cfg, thinFight(fen, cfg));
      n++;
      const stars = moveStars(frames.at(-1)!.stars, s.move);
      const took = tookAfter(frames.at(-1)!.took, fen, s.move);
      fen = s.fen;
      const frame = { at, fen, last: s.move, plies: s.ply, stars, took };
      if (!s.cashIn) return void frames.push(frame);
      const square = s.move.slice(2, 4);
      // (It stands on the last rank for that long, then leaves the board; the next move waits for it, as in the bot game.)
      at += cfg.cashInMs;
      frames.push({ ...frame, fen: withPiece(s.fen, square, s.cashIn === "w" ? "P" : "p"), cashIn: square }, { ...frame, at });
    },
  });
  return frames;
}

/** The frame showing `ms` into the fight: its place in the film. */
export function frameAt(film: readonly FilmFrame[], ms: number): number {
  let i = 0;
  while (i + 1 < film.length && film[i + 1]!.at <= ms) i++;
  return i;
}
