import { describe, expect, it } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import { SQUADS_LATER, duelExpected, duelHonest, squadsEvidence, squadsReading, squadsTally, type FairMove } from "../src/index.ts";

const pick = (over: Partial<FairMove>): FairMove => ({ ply: 20, fen: "", move: "e2e4", best: "e2e4", loss: 0, bestExp: 0.5, near: 1, gap: 3, crowd: 0, crowdFound: 0, thinkMs: 5000, away: 0, legal: 30, ...over });
/** One match with the same pick `n` times. */
const match = (at: number, n: number, over: Partial<FairMove>) => ({ at, tally: squadsTally(Array.from({ length: n }, () => pick(over))) });

describe("Squads' reading", () => {
  it("tallies counted picks by when, position and pick", () => {
    const t = squadsTally([pick({}), pick({ loss: 3 }), pick({ loss: 9, gap: 0.5 }), pick({ gap: 8, ply: 40 })]);
    expect(t).toHaveLength(18);
    expect(t[0]).toBe(1);
    expect(t[1]).toBe(1);
    expect(t[5]).toBe(1);
    expect(t[9 + 6]).toBe(1);
    expect(t.reduce((a, b) => a + b)).toBe(4);
  });

  it("leaves out what fair play leaves out: the book, a teammate's pick, a token's lines, a single scored move", () => {
    const t = squadsTally([pick({ ply: 4 }), pick({ teammate: true }), pick({ engineToken: true }), pick({ power: true }), pick({ gap: null })]);
    expect(t.every((n) => n === 0)).toBe(true);
  });

  it("leaves out flat positions, where every scored move is about as good", () => {
    expect(squadsTally([pick({ near: 8, gap: 0 }), pick({ near: 5, gap: 0, legal: 5 })]).every((n) => n === 0)).toBe(true);
    expect(squadsTally([pick({ near: 7, gap: 0 })])[3]).toBe(1);
  });

  it("says nothing on one match or a few picks", () => {
    expect(squadsReading([match(1, 40, {})])).toBeNull();
    expect(squadsReading([match(1, 5, {}), match(2, 5, {})])).toBeNull();
  });

  it("reads engine picks as an engine user's and ordinary mistakes as a person's", () => {
    const engine = squadsReading([match(5, 25, { ply: 40, gap: 6 }), match(9, 25, { ply: 40, gap: 6 })])!;
    expect(engine.evidence).toBeGreaterThan(3);
    expect(engine).toMatchObject({ games: 2, moves: 50, from: 5, to: 9 });
    expect(engine.said).toContain("50 of 50 picks were the engine's best or as good");
    const person = [0, 3, 8, 0, 8].map((loss, i) => match(i, 10, { ply: 40, loss, gap: 2 }));
    expect(squadsReading(person)!.evidence).toBeLessThan(0);
  });

  it("never reads prepared openings alone as an engine user", () => {
    const prepared = [1, 2, 3, 4].map((at) => ({ at, tally: squadsTally([...Array.from({ length: 12 }, () => pick({ ply: 12, gap: 6 })), ...[0, 3, 8, 8, 12, 0].map((loss) => pick({ ply: 40, loss }))]) }));
    const all = Array.from({ length: 9 }, (_, i) => prepared.reduce((t, m) => t + m.tally[i]! + m.tally[9 + i]!, 0));
    expect(squadsEvidence(all)).toBeGreaterThan(3);
    expect(squadsReading(prepared)!.evidence).toBeLessThan(1);
  });

  it("calls an honest person 20 to 1 at most once in 20, whatever their level, when they play by its own chances", () => {
    const rng = mulberry32(3);
    for (const level of [1000, 1700, 2400]) {
      let over = 0;
      for (let k = 0; k < 400; k++) {
        const counts = new Array<number>(9).fill(0);
        for (let i = 0; i < 120; i++) {
          const s = Math.floor(rng() * 3);
          const h = duelHonest({ gap: [2, 0, 8][s]!, near: [1, 2, 1][s]! }, duelExpected(level));
          const x = rng();
          counts[3 * s + (x < h[0] ? 0 : x < h[0] + h[1] ? 1 : 2)]!++;
        }
        if (squadsEvidence(counts) >= Math.log(20)) over++;
      }
      expect(over / 400).toBeLessThanOrEqual(0.05);
    }
  });

  it("keeps a match in 18 small numbers", () => {
    expect(JSON.stringify(match(1, 40, {}).tally).length).toBeLessThan(60);
    expect(SQUADS_LATER).toBe(28);
  });
});
