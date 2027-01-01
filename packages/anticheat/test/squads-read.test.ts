import { describe, expect, it } from "vitest";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { HELD_LINE, SQUADS_LATER, WOULD_HOLD, playerLevel, squadsHold, duelExpected, duelHonest, squadsEvidence, squadsReading, squadsTally, type FairMove } from "../src/index.ts";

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

describe("the review's hold in Squads (squadsHold)", () => {
  const level = (at: number, over: Partial<FairMove>, squads = true) => ({ at, score: 6, perf: 2000, counted: 20, ...(squads ? { squads: match(at, 20, over).tally } : {}) });
  const human = [0, 4, 9, 0, 4].map((loss, i) => level(5 - i, { ply: 40, loss, gap: 1 }));
  const on = { ...FAIRPLAY.levels, squadsHold: true };

  it("holds a review at watch while the reading is at 0 or below, with the reason first", () => {
    const v = playerLevel(human, 10, on);
    expect(v).toMatchObject({ level: "watch", held: true });
    expect(v.path).toBeUndefined();
    expect(v.reasons[0]!.startsWith(HELD_LINE)).toBe(true);
  });

  it("opens it above 0", () => {
    expect(playerLevel([1, 2, 3, 4, 5].map((at) => level(at, { ply: 40, gap: 6 })), 10, on)).toEqual({ level: "review", reasons: ["5 matches averaged 6"] });
  });

  it("is only logged with the setting off, as it ships: the review opens, and its second reason says it would be held", () => {
    expect(FAIRPLAY.levels.squadsHold).toBe(false);
    const v = playerLevel(human, 10);
    expect(v).toMatchObject({ level: "review", reasons: ["5 matches averaged 6", expect.stringMatching(/ their 5 Squads matches there don't lean to an engine \(evidence -/)] });
    expect(v.held).toBeUndefined();
    expect(v.reasons[1]!.startsWith(WOULD_HOLD)).toBe(true);
    expect(playerLevel([1, 2, 3, 4, 5].map((at) => level(at, { ply: 40, gap: 6 })), 10).reasons).toHaveLength(1);
  });

  it("opens it when the reading can't be made: no counts kept, or under 20 picks", () => {
    expect(squadsHold([{ ...human[0]!, squads: null }, ...human.slice(1)])).toBeNull();
    expect(playerLevel(human.map((m, i) => ({ ...m, squads: match(5 - i, 3, { ply: 40, loss: 9, gap: 1 }).tally })), 10, on).level).toBe("review");
  });

  it("opens it for an engine used only before move 15, though the full file's reading doesn't lean to one", () => {
    const opening = [1, 2, 3, 4, 5].map((at) => ({ at, score: 6, perf: 2000, counted: 20, squads: squadsTally([...Array.from({ length: 12 }, () => pick({ ply: 12, gap: 6 })), ...[0, 3, 8, 8, 12, 0, 8, 3].map((loss) => pick({ ply: 40, loss }))]) }));
    expect(squadsReading(opening.map((m) => ({ at: m.at, tally: m.squads })))!.evidence).toBeLessThanOrEqual(0);
    expect(playerLevel(opening, 10, on).level).toBe("review");
  });

  it("never holds other modes' matches, nor the level that pools", () => {
    expect(squadsHold([1, 2, 3, 4, 5].map((at) => level(at, {}, false)))).toBeNull();
    expect(playerLevel(human.map((m) => ({ ...m, perf: FAIRPLAY.levels.poolStrength })), 10, on)).toMatchObject({ level: "ban", path: "strength" });
  });
});
