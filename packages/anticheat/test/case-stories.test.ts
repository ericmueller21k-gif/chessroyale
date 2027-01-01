import { describe, expect, it } from "vitest";
import type { CaseGame, CaseMove, CasePlayer } from "../src/case-reader/format.ts";
import { ENOUGH, readCase, STORY_START, stretchLog } from "../src/case-reader/stories.ts";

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
  /** The part of their games with a stretch of 2 to 8 moves in a row played by an engine, or by themselves at this strength. */
  stretch?: { games: number; by: "engine" | number };
}

/** Made-up positions where a stronger person finds better moves: chances fall with a move's loss, faster the stronger they are. */
function player(seed: number, k: Kind): CasePlayer {
  const rand = seeded(seed);
  const chances = (loss: number[], taste: number[], strength: number) => {
    const w = loss.map((l, i) => taste[i]! * Math.exp((-l * strength) / 14_000));
    const z = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / z);
  };
  const game = (i: number): CaseGame => {
    const long = k.stretch && rand() < k.stretch.games ? 2 + Math.floor(7 * rand()) : 0;
    const from = Math.floor((25 - long) * rand());
    return {
    mode: "1v1", speed: "blitz", day: i, before: i, rating: k.rating ?? 1500, rd: k.rd ?? 60, opp: 1500, score: 0.5, levels: LEVELS, own: 1,
    moves: Array.from({ length: k.stretch ? 25 : 15 }, (_, j): CaseMove => {
      const loss = [0, 0.5 + 3 * rand(), 3 + 4 * rand(), 6 + 8 * rand(), 10 + 12 * rand(), 14 + 14 * rand()];
      const taste = loss.map(() => 0.15 + rand() ** 2);
      // (To about move 29; with stretches, 25 moves in a row to move 32.)
      const ply = 14 + 2 * (k.stretch ? j : Math.floor(1.5 * j));
      const inside = j >= from && j < from + long;
      const own = inside && k.stretch!.by === "engine" ? 0 : draw(chances(loss, taste, inside ? (k.stretch!.by as number) : k.strength), rand());
      const at = k.help?.({ loss, ply, game: i, r: rand() }) ?? own;
      return { ply, loss, at, exp: 0.5, legal: 30, maia: LEVELS.map((l) => chances(loss, taste, l).map((p) => Math.floor(10_000 * p))) };
    }),
    };
  };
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

  it("reads an engine on for one stretch in game after game as spikes, and a person's own good runs, or one such game, as a person's", () => {
    const spikes = seeds.map((s) => read(s, { games: 30, strength: 1500, stretch: { games: 0.8, by: "engine" } }));
    expect(Math.min(...spikes.map((r) => r.evidence))).toBeGreaterThan(HONEST_MOST);
    expect(spikes.filter((r) => r.stories.spikes > 0.5).length).toBeGreaterThanOrEqual(30);
    const people = [{ games: 0.4, by: 2000 }, { games: 0.033, by: "engine" as const }].flatMap((stretch) => seeds.map((s) => read(s, { games: 30, strength: 1500, stretch })));
    expect(Math.max(...people.map((r) => r.evidence))).toBeLessThan(HONEST_MOST);
    expect(median(people.map((r) => r.evidence))).toBeLessThan(0);
  });

  it("reads openings prepared to move 20 as preparation, the depth the same or another every game, and an engine to the end as an engine", () => {
    const none = { games: 0, by: 1500 };
    const until = (end: (game: number) => number, share: number): Kind => ({ games: 30, strength: 1500, stretch: none, help: ({ ply, game, r }) => (ply < end(game) && r < share ? 0 : null) });
    // (Followed on nearly every move. Looser than that, 40 or 60% of the moves to move 20 in every game, can read as an engine: a known limit.)
    for (const k of [until(() => 40, 0.9), until((g) => [20, 26, 34, 40, 46][g % 5]!, 0.9)]) {
      const rs = seeds.map((s) => read(s, k));
      expect(Math.max(...rs.map((r) => r.evidence))).toBeLessThan(HONEST_MOST);
      expect(rs.filter((r) => r.stories.prepared > 0.5).length).toBeGreaterThanOrEqual(30);
    }
    for (const s of seeds) expect(read(s, { ...until(() => 999, 0.95), games: 5 }).evidence).toBeGreaterThan(HONEST_MOST);
  });

  it("averages a stretch over every place and length it could have", () => {
    expect(stretchLog([])).toBe(0);
    expect(stretchLog([0, 1, 2, 3].map((at) => ({ at, gain: 0 })))).toBeCloseTo(0, 9);
    // (Two moves: the only stretch holds both.)
    expect(stretchLog([{ at: 5, gain: 1 }, { at: 6, gain: 2 }])).toBeCloseTo(3, 9);
    const run = [0, 0, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0].map((gain, at) => ({ at, gain }));
    expect(stretchLog(run)).toBeGreaterThan(0);
    expect(stretchLog(run)).toBeLessThan(6);
  });

  it("keeps the assumed share with a story switched off", () => {
    const off = { ...STORY_START, prior: { ...STORY_START.prior, spikes: 0 } };
    expect(readCase({ games: [] }, ASSUMED, off).engine).toBeCloseTo(ASSUMED, 9);
    expect(readCase(player(4, { games: 5, strength: 1500 }), ASSUMED, off).stories.spikes).toBe(0);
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
