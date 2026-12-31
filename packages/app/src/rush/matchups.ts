import type { PieceId } from "@chessroyale/chess/rush";

/**
 * Who stops whom, for the Pieces page: what a piece stops by itself, and what stops it (or comes nearest) with how many of them, the cheapest first. Measured on the rules by
 * packages/sim/scripts/rush-matchups.ts, which writes this file: run it again when a piece's numbers change.
 */
export const MATCHUPS: Record<PieceId, { good: PieceId[]; stops: [PieceId, number][] }> = {
  pawn: { good: ["clock", "passer", "hand"], stops: [["pawn", 1]] },
  passer: { good: ["hand"], stops: [["pawn", 1], ["passer", 1], ["hand", 1]] },
  knight: { good: [], stops: [["jester", 1], ["king", 1]] },
  bishop: { good: [], stops: [["king", 1], ["jester", 2]] },
  rook: { good: ["king", "jester", "clock", "pawn"], stops: [["pawn", 2], ["clock", 1], ["fork", 1], ["broker", 1]] },
  queen: { good: ["rook", "king", "fork", "broker"], stops: [["pawn", 2], ["jester", 1], ["clock", 2], ["broker", 2]] },
  king: { good: ["knight", "bishop", "jester", "clock"], stops: [["jester", 1], ["clock", 1], ["pawn", 3], ["fork", 1]] },
  jester: { good: ["queen", "king", "knight", "clock"], stops: [["pawn", 2], ["clock", 1], ["fork", 1], ["broker", 1]] },
  clock: { good: ["rook", "king", "fork", "jester"], stops: [["pawn", 1], ["hand", 1], ["passer", 2], ["jester", 1]] },
  hand: { good: ["clock", "passer"], stops: [["pawn", 1], ["passer", 1], ["hand", 1]] },
  fork: { good: ["rook", "king", "broker", "jester"], stops: [["clock", 1], ["fork", 1]] },
  broker: { good: ["rook", "jester", "clock", "pawn"], stops: [["fork", 1], ["clock", 2]] },
};
