import { describe, expect, it } from "vitest";
import { HumanUciEngine, START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { priceSide, type HumanAsk } from "../../../scripts/residents/human-price.ts";
import { maiaProcess } from "../../sim/src/maia-process.ts";

/**
 * The human-move check's pricing (scripts/residents/human-price.ts, run by human.ts; docs/decisions/2026-12-01-duel-detection-v2.md): our residents' program
 * sums Maia's chances over each ply's scored moves near the engine's best and good. Its numbers must be the same every time for the same
 * build and input (a restarted program, or a second host, prices a game exactly as the first did: the cross-check), proven here on the
 * real model in two separate processes.
 */

/** A short legal game, the same every run. */
function line(seed: number, plies = 30): string[] {
  let x = seed;
  const moves: string[] = [];
  let fen = START_FEN;
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    x = (x * 1103515245 + 12345) % 2147483648;
    const m = legal[x % legal.length]!;
    moves.push(m);
    fen = applyMove(fen, m);
  }
  return moves;
}

describe("pricing a side", () => {
  it("sums Maia's chances over the near-best and good moves, takes the played move's, rounds to 4 places, near + good at most 1", async () => {
    const moves = line(1, 12);
    const fake = {
      candidates: async () => ({ best: "a", moves: [{ move: moves[8]!, p: 0.41237 }, { move: "zz", p: 0.3 }, { move: "yy", p: 0.2 }, { move: "xx", p: 0.08763 }], ms: 1 }),
    } as unknown as HumanUciEngine;
    const ask: HumanAsk = { game: "g", side: "w", moves, level: 1500, plies: [{ ply: 8, near: [moves[8]!, "zz"], good: ["yy", "qq"] }, { ply: 99, near: [], good: [] }] };
    expect(await priceSide(fake, ask)).toEqual({ "8": [0.7124, 0.2, 0.4124] });
  });

  it("where the judge's top moves are all sound (the ask's `best`), Maia's likely moves it didn't score are scored by the judge first (Fable's point 7)", async () => {
    const moves = line(1, 12);
    const fake = {
      candidates: async () => ({ best: "a", moves: [{ move: moves[8]!, p: 0.4 }, { move: "zz", p: 0.3 }, { move: "yy", p: 0.2 }, { move: "xx", p: 0.01 }], ms: 1 }),
    } as unknown as HumanUciEngine;
    const asked: string[][] = [];
    // (The judge's numbers for them: "zz" half a point off the best, "yy" 4 points off: near the best, and good.)
    const judge = {
      scoreMoves: async (_fen: string, ms: readonly string[]) => {
        asked.push([...ms]);
        return ms.map((m) => ({ move: m, expected: m === "zz" ? 0.555 : m === "yy" ? 0.52 : 0.3 }));
      },
    };
    const plies = [{ ply: 8, near: [moves[8]!], good: [] }];
    // (Without `best`: unscored, so their chance reads as a mistake's.)
    expect(await priceSide(fake, { game: "g", side: "w", moves, level: 1500, plies }, judge)).toEqual({ "8": [0.4, 0, 0.4] });
    expect(asked).toEqual([]);
    expect(await priceSide(fake, { game: "g", side: "w", moves, level: 1500, plies: [{ ...plies[0]!, best: 0.56 }] }, judge)).toEqual({ "8": [0.7, 0.2, 0.4] });
    // (Only Maia's moves of `human.scoreChance` or more, never the move played: "xx" at 1% isn't asked.)
    expect(asked).toEqual([["zz", "yy"]]);
  });

  it("the same build and input price the same, to the last digit, in two separate Maia processes (the cross-check)", async () => {
    const moves = line(7, 40);
    const fens = duelPositions(moves);
    const plies = [8, 13, 20, 27, 34, 39].map((ply) => {
      const legal = legalMoves(fens[ply]!);
      return { ply, near: legal.slice(0, 2), good: legal.slice(2, 5) };
    });
    const run = async () => {
      const maia = new HumanUciEngine(maiaProcess());
      expect(await maia.init(120_000)).toBe(true);
      try {
        const out = [];
        for (const level of [1100, 1700, 2400]) out.push(await priceSide(maia, { game: "g", side: "w", moves, level, plies }));
        return out;
      } finally {
        maia.close();
      }
    };
    const [a, b] = await Promise.all([run(), run()]);
    expect(a).toEqual(b);
    // (And the levels differ: the level is read.)
    expect(a[0]).not.toEqual(a[2]);
  }, 180_000);
});
