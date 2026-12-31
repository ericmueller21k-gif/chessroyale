import { describe, expect, it } from "vitest";
import type { CaseGame, CaseMove, CasePlayer } from "../src/case-reader/format.ts";
import { ENOUGH, readCase, STORY_START } from "../src/case-reader/stories.ts";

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

const LEVELS = [1200, 1600, 2000];
interface Kind {
  games: number;
  /** Their real strength, their rating and its deviation. */
  strength: number;
  rating?: number;
  rd?: number;
  /** Which of their moves aren't theirs (a place in `loss`), or null. */
  help?: (m: { loss: number[]; ply: number; game: number; r: number }) => number | null;
}

/** Made-up positions where a stronger person finds better moves: chances fall with a move's loss, faster the stronger they are. */
function player(seed: number, k: Kind): CasePlayer {
  const rand = seeded(seed);
  const chances = (loss: number[], taste: number[], strength: number) => {
    const w = loss.map((l, i) => taste[i]! * Math.exp((-l * strength) / 14_000));
    const z = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / z);
  };
  const game = (i: number): CaseGame => ({
    mode: "1v1", speed: "blitz", day: i, before: i, rating: k.rating ?? 1500, rd: k.rd ?? 60, opp: 1500, score: 0.5, levels: LEVELS, own: 1,
    moves: Array.from({ length: 15 }, (_, j): CaseMove => {
      const loss = [0, 0.5 + 3 * rand(), 3 + 4 * rand(), 6 + 8 * rand(), 10 + 12 * rand(), 14 + 14 * rand()];
      const taste = loss.map(() => 0.15 + rand() ** 2);
      const ply = 14 + 3 * j;
      const own = draw(chances(loss, taste, k.strength), rand());
      const at = k.help?.({ loss, ply, game: i, r: rand() }) ?? own;
      return { ply, loss, at, exp: 0.5, legal: 30, maia: LEVELS.map((l) => chances(loss, taste, l).map((p) => Math.floor(10_000 * p))) };
    }),
  });
  return { v: 1, id: String(seed), games: Array.from({ length: k.games }, (_, i) => game(i)) };
}

const ASSUMED = 0.02;
const read = (seed: number, k: Kind, keep = 0) => readCase(player(seed, k), ASSUMED, STORY_START, keep);
const seeds = Array.from({ length: 40 }, (_, i) => 100 + i);
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
/** No honest player here may read past this evidence. */
const HONEST_MOST = 2;

describe("the case reader's stories", () => {
  it("adds up to one, and says there isn't enough to say without moves", () => {
    const r = read(1, { games: 5, strength: 1500 });
    expect(Object.values(r.stories).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    const none = readCase({ games: [] }, ASSUMED);
    expect(none.enough).toBe(false);
    expect(none.engine).toBeCloseTo(ASSUMED, 9);
    expect(none.evidence).toBeCloseTo(0, 9);
  });

  it("reads people at their level as honest", () => {
    const rs = seeds.map((s) => read(s, { games: 20, strength: 1500 }));
    expect(Math.max(...rs.map((r) => r.evidence))).toBeLessThan(HONEST_MOST);
    expect(median(rs.map((r) => r.evidence))).toBeLessThan(0);
  });

  it("reads a person far stronger than their rating as that, not as an engine: a settled rating and a new account", () => {
    const settled = seeds.map((s) => read(s, { games: 20, strength: 1900 }));
    const fresh = seeds.map((s) => read(s, { games: 20, strength: 2000, rating: 1400, rd: 350 }));
    for (const rs of [settled, fresh]) {
      expect(Math.max(...rs.map((r) => r.evidence))).toBeLessThan(HONEST_MOST);
      expect(median(rs.map((r) => r.evidence))).toBeLessThan(0);
    }
    expect(median(settled.map((r) => r.stories.improver - r.engine))).toBeGreaterThan(0);
  });

  it("tells the engine stories apart from honest ones, and mostly from each other", () => {
    const kinds: Record<string, Kind["help"]> = {
      every: ({ r }) => (r < 0.95 ? 0 : null),
      some: ({ r }) => (r < 0.35 ? 0 : null),
      hidden: ({ r }) => (r < 0.9 ? (r < 0.45 ? 1 : 2) : null),
    };
    for (const [story, help] of Object.entries(kinds)) {
      const rs = seeds.map((s) => read(s, { games: 20, strength: 1500, help }));
      expect(median(rs.map((r) => r.engine))).toBeGreaterThan(0.9);
      // (Every one of those with an engine on nearly every move; of the part-time ones, chance leaves a few short.)
      expect(rs.filter((r) => r.evidence > HONEST_MOST).length).toBeGreaterThanOrEqual(story === "some" ? 34 : rs.length);
      const named = rs.filter((r) => Object.entries(r.stories).every(([k, p]) => k === story || p <= r.stories[story as "every"]));
      expect(named.length).toBeGreaterThanOrEqual(30);
    }
  });

  it("finds an engine switched on late, and its games weigh most", () => {
    const r = read(5, { games: 24, strength: 1500, help: ({ game, r }) => (game >= 16 && r < 0.9 ? 0 : null) }, 5);
    expect(r.weighMost).toHaveLength(5);
    expect(r.engine).toBeGreaterThan(0.9);
    for (const g of r.weighMost.filter((x) => x.evidence > 0)) expect(g.game).toBeGreaterThanOrEqual(16);
  });

  it("restates the chance for another share of engine users, with the same evidence", () => {
    const p = player(9, { games: 6, strength: 1500, help: ({ r }) => (r < 0.3 ? 0 : null) });
    const [low, high] = [readCase(p, 0.01), readCase(p, 0.1)];
    expect(high.evidence).toBe(low.evidence);
    expect(high.engine).toBeGreaterThan(low.engine);
    const odds = (x: number) => x / (1 - x);
    expect(Math.log(odds(low.engine)) - Math.log(odds(0.01))).toBeCloseTo(low.evidence, 6);
    expect(ENOUGH).toBeGreaterThan(0);
  });

  it("reads 90 games in well under a second", () => {
    const p = player(3, { games: 90, strength: 1500 });
    readCase(p, ASSUMED, STORY_START);
    const t = performance.now();
    readCase(p, ASSUMED, STORY_START);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});
