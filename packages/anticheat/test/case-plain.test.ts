import { describe, expect, it } from "vitest";
import { duelLevel } from "../src/index.ts";
import { caseDuelGame, type CaseGame, type CaseMove, type CasePlayer } from "../src/case-reader/format.ts";
import { caseCounts, moveChances, PLAIN_START, plainReading } from "../src/case-reader/plain.ts";

/** A small seeded source (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const draw = (w: readonly number[], r: number): number => {
  let x = r * w.reduce((a, b) => a + b, 0);
  return Math.max(0, w.findIndex((p) => (x -= p) < 0));
};

/** Made-up positions: five scored moves, a person's chances spread over them, `engine` of the moves the engine's best. */
function player(seed: number, engine: number, games: number): CasePlayer {
  const rand = seeded(seed);
  const game = (day: number): CaseGame => ({
    mode: "1v1", speed: "blitz", day, before: 200 + day, rating: 1500, rd: 60, opp: 1500, score: 0.5, levels: [1220, 1620, 2020], own: 1,
    moves: Array.from({ length: 15 }, (_, i): CaseMove => {
      const loss = [0, 1 + 2 * rand(), 3 + 3 * rand(), 7 + 5 * rand(), 12 + 9 * rand()];
      const w = [1.6, 1.2, 1, 0.7, 0.5].map((x) => x * (0.3 + rand()));
      const z = w.reduce((a, b) => a + b, 0);
      const maia = w.map((x) => Math.floor((10_000 * x) / z));
      const at = rand() < engine ? 0 : draw(maia, rand());
      return { ply: 20 + 2 * i, loss, at, exp: 0.5, legal: 30, maia: [maia, maia, maia], think: 4000, clock: 90_000 };
    }),
  });
  return { v: 1, id: String(seed), games: Array.from({ length: games }, (_, i) => game(i)) };
}

describe("the case reader's plain version", () => {
  it("reads a person's moves as a person's, and an engine user's as an engine's, the more games the surer", () => {
    const people = Array.from({ length: 200 }, (_, i) => plainReading(player(i + 1, 0, 10)).evidence);
    // (Average odds of a model against the one the moves were drawn from are at most even: few people pass e^3.)
    expect(people.filter((e) => e > 3).length).toBeLessThanOrEqual(20);
    expect(people.reduce((a, b) => a + b, 0) / people.length).toBeLessThan(0);
    const [few, many] = [3, 20].map((n) => plainReading(player(7, 0.6, n)).evidence);
    expect(many!).toBeGreaterThan(few!);
    expect(many!).toBeGreaterThan(20);
  });

  it("finds the engine's share, and its games and heaviest moves", () => {
    const r = plainReading(player(11, 0.5, 30));
    expect(Math.abs(r.share - 0.5)).toBeLessThan(0.15);
    expect(r.byGame).toHaveLength(30);
    expect(r.moves).toBe(450);
    expect(r.top).toHaveLength(10);
  });

  it("says nothing without moves it can read", () => {
    const p = player(3, 1, 2);
    for (const g of p.games) for (const m of g.moves) delete m.maia;
    expect(plainReading(p)).toMatchObject({ evidence: 0, share: 0, moves: 0, games: 0 });
  });

  it("counts what today's rules count, and never theory", () => {
    const m = player(5, 0, 1).games[0]!.moves[0]!;
    expect(caseCounts(m)).toBe(true);
    expect(caseCounts({ ...m, book: true })).toBe(false);
    expect(caseCounts({ ...m, ply: 2 })).toBe(false);
    expect(caseCounts({ ...m, exp: 0.99 })).toBe(false);
    expect(caseCounts({ ...m, loss: [0, 60], at: 0 })).toBe(false);
  });

  it("gives chances that add up to one over the moves", () => {
    const m = { ...player(5, 0, 1).games[0]!.moves[0]!, legal: 5, maia: [[4000, 3000, 1500, 1000, 500]] };
    for (const who of ["person", "engine"] as const) expect(m.loss.reduce((t, _, at) => t + moveChances({ ...m, at }, 0, PLAIN_START)![who], 0)).toBeCloseTo(1, 6);
  });

  it("turns a game back into what today's 1 v 1 rules read", () => {
    const now = Date.UTC(2027, 0, 1);
    const level = (p: CasePlayer) => duelLevel(p.games.map((g, i) => caseDuelGame(g, now - (p.games.length - i) * 3_600_000)), 1500, now).level;
    expect(level(player(21, 0, 10))).toBe("none");
    expect(level(player(21, 1, 10))).toBe("review");
  });
});
