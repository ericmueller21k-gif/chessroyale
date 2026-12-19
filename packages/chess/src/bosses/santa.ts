/**
 * Santa, the holiday dungeon's boss (BOSS_ROSTER "santa"; Eric's brief, Dec 17: docs/briefs/holiday-dungeon.md): his rules. So far
 * they are his opening alone, the missing piece. The battle starts from the starting position with one of his own pawns gone (any of
 * the eight, by the battle's seed). Before move 1 he pulls a knight or a bishop (even odds) out of his bag and throws it onto an empty
 * square picked at random, his missing pawn's square included (Eric: "Just make it randomly, it'll be funnier that way"). Many squares
 * lose him the piece at once, and that is the joke. The square only has to pass the guards every drop passes (tiger.ts `hoopsGuard`,
 * the engine's own limits: `landRefused`): the new piece never gives check, neither side is left with a mate in one, and the engine
 * plays the position. He adds no other limit: where a balloon never lands on a square you attack (`landCheck`), his piece may.
 *
 * His powers (naughty and nice, the Sleigh Ride) come in their own changes; until then the roster gives him none, so `passive` and
 * `ultimate` are never asked. His art and the intro's scene are the app's (characters/santa.ts, dungeon/holiday/SantaMissing.tsx).
 */
import { BOSS_OPENING, newBoard } from "../boards.ts";
import { pieceAt, withPiece, withoutPiece } from "../rules.ts";
import { other, powerRoll, type BossRules, type Side } from "./base.ts";
import { hoopsGuard, landRefused } from "./tiger.ts";

/**
 * His missing piece in the intro (after his card, before "START!"), beat by beat in ms from its start (the app's MissingPiece draws
 * it; his `missingKnight` and `missingBishop` animations are cut to the same beats):
 *   askAt      he looks about and asks where his piece went.
 *   bagAt      he swings his bag round to his front.
 *   reachAt    his arm goes into the bag, and he rummages.
 *   pullAt     he pulls a knight or a bishop out and holds it up.
 *   throwAt    he throws it; it flies for `flyMs`.
 *   landAt     it lands on its square (the board shows it from then).
 *   verdictAt  he looks it over and says it will do.
 *   ms         the scene's whole length: the intro is that much longer for him (bossIntroTimeline).
 */
export const SANTA_MISSING = { askAt: 150, bagAt: 900, reachAt: 1300, pullAt: 2300, throwAt: 2900, flyMs: 520, landAt: 3420, verdictAt: 3600, ms: 4400 } as const;

/** What his opening did: the pawn of his that's gone, the piece he threw and its square, and the position after. */
export interface MissingPiece {
  pawn: string;
  piece: "n" | "b";
  square: string;
  fen: string;
}

const FILES = "abcdefgh";
const SQUARES: readonly string[] = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`));

/**
 * His opening on `fen` (a starting position, either side to move), for the battle's `seed`, `his` side: one of his pawns gone, and a
 * knight or a bishop on the first empty square, in the seed's order, that passes the guards. Null: he has no pawn, or no square passes
 * (no starting position: the battle then starts as any other).
 */
export function missingPiece(fen: string, his: Side, seed: number): MissingPiece | null {
  const pawns = SQUARES.filter((sq) => {
    const p = pieceAt(fen, sq);
    return p?.type === "p" && p.color === his;
  });
  if (!pawns.length) return null;
  const pawn = pawns[Math.floor(powerRoll(seed, "missing", "pawn") * pawns.length)]!;
  const piece = powerRoll(seed, "missing", "piece") < 0.5 ? "n" : "b";
  const bare = withoutPiece(fen, pawn);
  if (landRefused(bare, piece, his)) return null;
  // (Every empty square, his pawn's own among them, in the seed's order.)
  const order = SQUARES.filter((sq) => !pieceAt(bare, sq))
    .map((sq) => [powerRoll(seed, "missing", "square", sq), sq] as const)
    .sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  for (const [, square] of order) {
    const after = withPiece(bare, square, { color: his, type: piece });
    if (hoopsGuard(after, [])) return { pawn, piece, square, fen: after };
  }
  return null;
}

export const SANTA: BossRules = {
  id: "santa",
  // (No powers yet: the roster gives him none, so neither of these is ever asked. Each power fills its own in, in its own change.)
  ultimate: () => false,
  passive: () => {},
  opening: {
    fromStart: true,
    setUp(b, at) {
      const board = newBoard(at.boardId, BOSS_OPENING, 0, at.generation);
      const made = missingPiece(board.fen, other(at.crowdSide), at.seed);
      if (!made) return {};
      const { fen, ...missing } = made;
      b.boards.set(at.boardId, { ...board, fen, bases: [{ ply: 0, fen }] });
      return { missing };
    },
  },
};
