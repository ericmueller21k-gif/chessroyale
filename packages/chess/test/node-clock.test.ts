import { expect, it } from "vitest";
import { START_FEN, applyMove } from "../src/index.ts";
import { createNodeEngine } from "../src/node.ts";

// The sims' repeatable runs (Nov 30): Stockfish seeds UCI_LimitStrength's draw from its clock, so two engines with the same
// pinned clock play the same moves at a strength, move after move.
it("a pinned clock repeats Stockfish's draw at a strength", async () => {
  const play = async () => {
    const engine = await createNodeEngine({ nodes: 20_000, hashMb: 16 }, undefined, 12345);
    const moves: string[] = [];
    let fen = START_FEN;
    for (let i = 0; i < 12; i++) {
      const move = await engine.playAtElo(fen, 1320);
      moves.push(move);
      fen = applyMove(fen, move);
    }
    engine.close();
    return moves;
  };
  const [a, b] = await Promise.all([play(), play()]);
  expect(a).toEqual(b);
}, 60_000);
