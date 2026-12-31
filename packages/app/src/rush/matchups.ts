import type { PieceId } from "@chessroyale/chess/rush";

/**
 * Who stops whom, for the Pieces page: what a piece stops by itself, and what stops it (or comes nearest) with how many of them, the cheapest first. Measured on the rules by
 * packages/sim/scripts/rush-matchups.ts, which writes this file: run it again when a piece's numbers change.
 */
export const MATCHUPS: Record<PieceId, { good: PieceId[]; stops: [PieceId, number][] }> = {
  pawn: { good: ["clock", "hand"], stops: [["pawn", 1]] },
  passer: { good: ["hand"], stops: [["passer", 1]] },
  knight: { good: [], stops: [["jester", 1], ["passer", 3]] },
  bishop: { good: [], stops: [["jester", 1]] },
  rook: { good: ["king", "fork", "broker", "clock"], stops: [["pawn", 3], ["clock", 3], ["fork", 2], ["broker", 2]] },
  queen: { good: ["rook", "king", "fork", "broker"], stops: [["clock", 3], ["queen", 1], ["broker", 3], ["rook", 2]] },
  king: { good: ["clock", "pawn", "hand"], stops: [["pawn", 2], ["clock", 2], ["fork", 1], ["broker", 1]] },
  jester: { good: ["knight", "bishop", "hand"], stops: [["king", 1]] },
  clock: { good: ["hand"], stops: [["pawn", 1], ["hand", 1], ["clock", 1], ["passer", 2]] },
  hand: { good: ["clock"], stops: [["pawn", 1], ["passer", 1], ["hand", 1], ["clock", 1]] },
  fork: { good: ["king", "broker", "clock", "pawn"], stops: [["clock", 2], ["fork", 1]] },
  broker: { good: ["king", "clock", "pawn", "hand"], stops: [["clock", 2], ["fork", 1]] },
};
