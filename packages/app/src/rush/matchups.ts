import type { PieceId } from "@chessroyale/chess/rush";

/**
 * Who stops whom, for the Pieces page: what a piece stops by itself, and what stops it (or comes nearest) with how many of them, the cheapest first. Measured on the rules by
 * packages/sim/scripts/rush-matchups.ts, which writes this file: run it again when a piece's numbers change.
 */
export const MATCHUPS: Record<PieceId, { good: PieceId[]; stops: [PieceId, number][] }> = {
  pawn: { good: ["clock", "hand"], stops: [["pawn", 1]] },
  passer: { good: ["hand"], stops: [["passer", 2], ["king", 1]] },
  knight: { good: [], stops: [["pawn", 3], ["king", 1]] },
  bishop: { good: [], stops: [["jester", 1]] },
  rook: { good: ["queen", "king", "broker", "fork"], stops: [["pawn", 2], ["broker", 1], ["clock", 2], ["fork", 2]] },
  queen: { good: ["rook", "king", "broker", "fork"], stops: [["clock", 2], ["jester", 3], ["broker", 2], ["fork", 3]] },
  king: { good: ["knight", "broker", "clock", "pawn"], stops: [["pawn", 2], ["clock", 1], ["fork", 1], ["broker", 2]] },
  jester: { good: ["bishop", "hand"], stops: [["king", 1]] },
  clock: { good: ["king", "fork", "pawn", "hand"], stops: [["pawn", 1], ["hand", 1], ["clock", 1], ["fork", 1]] },
  hand: { good: ["clock"], stops: [["pawn", 1], ["passer", 1], ["hand", 1]] },
  fork: { good: ["king", "broker", "clock", "pawn"], stops: [["clock", 1], ["fork", 1]] },
  broker: { good: ["rook", "clock", "pawn", "hand"], stops: [["fork", 1], ["clock", 2]] },
};
