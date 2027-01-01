import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type HumanUciEngine } from "@chessroyale/chess";
import type { HumanAsk } from "../../../scripts/residents/human-price.ts";
import { quickSide } from "../../../scripts/residents/human.ts";

/** Review probe (never for merging). Fails on 3eb8e2d3c. */
describe("review: a side with many quick moves", () => {
  it("R3: keeps the answers that came in time (55 quick moves at the 80 ms a position ops.md gives)", async () => {
    const moves: string[] = [];
    for (let fen = START_FEN, i = 0; i < 126; i++) {
      const all = legalMoves(fen).sort();
      const m = all.find((x) => legalMoves(applyMove(fen, x)).length > 3 && !moves.includes(x)) ?? all[0]!;
      moves.push(m);
      fen = applyMove(fen, m);
    }
    const plies = Array.from({ length: 55 }, (_, i) => ({ ply: 8 + 2 * i, near: [], good: [], quick: 1 as const }));
    const maia = { candidates: (() => new Promise((r) => setTimeout(() => r({ best: "a", moves: [{ move: "zz", p: 0.5 }], ms: 80 }), 80))) as unknown as HumanUciEngine["candidates"] };
    const ask: HumanAsk = { game: "g", side: "w", moves, level: 2200, low: 1400, plies };
    const t = Date.now();
    const got = Object.keys(await quickSide(maia, ask)).length;
    console.log(`kept ${got} of 55 in ${Date.now() - t} ms (limit ${FAIRPLAY.duel.quick.limitMs})`);
    expect(got).toBeGreaterThan(0);
  }, 20_000);
});
