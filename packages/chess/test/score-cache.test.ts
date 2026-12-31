import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ScoreCache, type UciEngine } from "../src/index.ts";
import { createNodeEngine } from "../src/node.ts";

const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const MOVES = ["a2a3", "h2h4", "b1a3", "g2g4"];

describe("ScoreCache, with the real engine", () => {
  let a: UciEngine, b: UciEngine;
  beforeAll(async () => {
    [a, b] = await Promise.all([createNodeEngine({ nodes: 60_000, hashMb: 16 }), createNodeEngine({ nodes: 60_000, hashMb: 16 })]);
  }, 30_000);
  afterAll(() => {
    a?.close();
    b?.close();
  });

  it("hands one engine's search to the other, its numbers the ones the other would have found; any other moves, nodes or round search anew", async () => {
    const cache = new ScoreCache();
    const early = cache.over(b).scoreMoves(FEN, MOVES);
    const asked = cache.over(a);
    expect(asked.scoreMoves(FEN, [...MOVES].reverse().concat("a2a3"))).toBe(early);
    expect(await early).toEqual(await a.scoreMoves(FEN, MOVES));
    const deep = cache.over(b).scoreMovesAt!(FEN, MOVES, 90_000);
    expect(asked.scoreMovesAt!(FEN, MOVES, 90_000)).toBe(deep);
    expect(await deep).toEqual(await a.scoreMovesAt(FEN, MOVES, 90_000));
    expect(asked.scoreMovesAt!(FEN, MOVES, 80_000)).not.toBe(deep);
    expect(asked.scoreMoves(FEN, MOVES.slice(1))).not.toBe(early);
    cache.clear();
    const again = asked.scoreMoves(FEN, MOVES);
    expect(again).not.toBe(early);
    await again;
  }, 30_000);
});
