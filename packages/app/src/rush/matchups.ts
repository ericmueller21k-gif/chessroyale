import type { PieceId } from "@chessroyale/chess/rush";

/**
 * Who stops whom, for the Pieces page: what a piece stops by itself, and what stops it (or comes nearest) with how many of them, the cheapest first. Measured on the rules by
 * packages/sim/scripts/rush-matchups.ts, which writes this file: run it again when a piece's numbers change.
 */
export const MATCHUPS: Record<PieceId, { good: PieceId[]; stops: [PieceId, number][] }> = {
  pawn: { good: ["clock", "hand"], stops: [["pawn", 1]] },
  passer: { good: [], stops: [["fork", 1], ["king", 1]] },
  knight: { good: [], stops: [["jester", 1], ["fork", 1]] },
  bishop: { good: [], stops: [["pawn", 1], ["jester", 1]] },
  rook: { good: ["queen", "king", "broker", "fork"], stops: [["pawn", 3], ["fork", 2], ["clock", 3], ["broker", 2]] },
  queen: { good: ["rook", "king", "broker", "fork"], stops: [["jester", 3], ["clock", 3], ["rook", 1], ["broker", 3]] },
  king: { good: ["knight", "broker", "fork", "clock"], stops: [["pawn", 2], ["fork", 1], ["clock", 2], ["broker", 2]] },
  jester: { good: ["knight", "hand"], stops: [["clock", 1], ["king", 1]] },
  clock: { good: ["fork", "pawn", "hand"], stops: [["pawn", 1], ["clock", 1], ["hand", 2], ["fork", 1]] },
  hand: { good: [], stops: [["pawn", 1], ["hand", 1]] },
  fork: { good: ["king", "knight", "broker", "clock"], stops: [["clock", 1], ["fork", 1]] },
  broker: { good: ["clock", "pawn", "hand"], stops: [["fork", 1], ["clock", 2]] },
};
