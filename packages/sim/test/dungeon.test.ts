// The token maze's balance sim (packages/sim/src/dungeon/): the best line's search on a maze small enough to work by hand, and the runs
// going through the game's own rules (state.ts), with the swept settings reaching them.
import { describe, expect, it } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { groupOf, placeOf, sightOf, type MazeData } from "../../app/src/dungeon-tokens/rules.ts";
import { HOLIDAY_MAZE } from "../../app/src/dungeon-tokens/maze.ts";
import { mainOrder, solve } from "../src/dungeon/bestline.ts";
import { fightCap, matchRewards, winChance, withKnobs } from "../src/dungeon/model.ts";
import { BOTS, Moves, deadEnds, playRun } from "../src/dungeon/run.ts";

// A corridor one tile wide, three tiles from the start to the goal.
const CORRIDOR: MazeData = { id: "corridor", music: "x", rows: ["###", "#G#", "#.#", "#.#", "#S#", "###"], minions: {} };
const ZERO = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };

describe("the best line", () => {
  it("finds the expected tokens a corridor costs, worked by hand", () => {
    // Equal odds for the five pieces. Two tiles below the goal, the way north last: a rook or queen goes there for 1, the king steps for 0
    // and leaves one tile, a knight or bishop leaves only the pawn's one step (1, then 0.8). One below: the free king, else 1, so 0.8.
    // From the start (no way yet, so the pawn can go two): rook or queen 1; king to the next tile, 1.28; else the pawn two, 1.8.
    // 0.4 * 1 + 0.2 * 1.28 + 0.4 * 1.8 = 1.376.
    const p = placeOf(CORRIDOR);
    const b = withKnobs({ roll: { knight: 1, bishop: 1, rook: 1, queen: 1, king: 1 } }, () => solve(p, new Moves(p)));
    expect(b.start).toBeCloseTo(1.376, 6);
    expect(b.best(p.start, null, 0, "rook")).toEqual({ piece: "rook", to: { c: 1, r: 4 } });
    expect(b.best(p.start, null, 0, "knight")).toEqual({ piece: "pawn", to: { c: 1, r: 3 } });
  });

  it("gets cheaper when the free king comes up more", () => {
    const p = placeOf(CORRIDOR);
    const even = withKnobs({ roll: { knight: 1, bishop: 1, rook: 1, queen: 1, king: 1 } }, () => solve(p, new Moves(p)).start);
    const kings = withKnobs({ roll: { knight: 1, bishop: 1, rook: 1, queen: 1, king: 4 } }, () => solve(p, new Moves(p)).start);
    expect(kings).toBeLessThan(even);
  });

  it("takes the Holiday maze's minions in order and never the side boss", () => {
    const p = placeOf(HOLIDAY_MAZE);
    const b = solve(p, new Moves(p));
    // (Santa, the boss at the end of the last stretch, is the last of them: beating him ends the run.)
    // (The pair, Cocoa and Nutmeg, fought together, counts once.)
    expect(b.order).toEqual(["jingle", "tinsel", "sprout", "cocoa", "holly", "santa"]);
    expect(b.start).toBeGreaterThan(10);
    const runs = Array.from({ length: 20 }, (_, i) => playRun(p, new Moves(p), deadEnds(p), { bot: "careful", rating: 1200, seed: i + 1, policy: b, alwaysWin: true }));
    expect(runs.every((r) => r.reached && r.end === "goal" && r.side === 0)).toBe(true);
    // (Its line ends on the move Santa's sight stops: beating him ends the run, so nothing walks on to the door.)
    expect(runs.every((r) => r.moves === r.movesToSanta)).toBe(true);
  });
});

// Dec 21: the maze had changed under the sim (Santa a fight, the minimap down to one tile, the Snowman's wall) and its report read 0%. A map
// change that breaks the sim fails here, not in a report.
describe("the sim walks today's real maze", () => {
  const p = placeOf(HOLIDAY_MAZE);
  const moves = new Moves(p);
  const pockets = deadEnds(p);

  it("every bot gets from the start to Santa, every fight won", () => {
    for (const bot of BOTS)
      for (let seed = 1; seed <= 8; seed++) {
        const r = playRun(p, moves, pockets, { bot, rating: 1200, seed, alwaysWin: true });
        expect({ bot, seed, reached: r.reached, end: r.end }).toEqual({ bot, seed, reached: true, end: "goal" });
        // (Lost in the maze would show here: on Dec 21 the careful bot paced two tiles for 400 moves.)
        expect(r.movesToSanta).toBeLessThan(bot === "careless" ? 250 : 100);
        expect(r.side).toBe(0);
      }
  });

  it("the wall of ice keeps every bot from the Snowman and his present while it stands", () => {
    // (The careless bot goes for the golden present whenever it can: behind the wall it can't.)
    const standing = Array.from({ length: 10 }, (_, i) => playRun(p, moves, pockets, { bot: "careless", rating: 1600, seed: i + 1, alwaysWin: true }));
    expect(standing.every((r) => r.reached && r.side === 0 && !r.golden)).toBe(true);
    const down = new Moves(p, false);
    const broken = Array.from({ length: 10 }, (_, i) => playRun(p, down, deadEnds(p, false), { bot: "careless", rating: 1600, seed: i + 1, alwaysWin: true }));
    expect(broken.some((r) => r.side > 0 && r.golden)).toBe(true);
  });

  it("Santa's sight stopping a walk counts as reaching him, whether his fight is won or not", () => {
    // (A 1200 player rarely beats him (Maia 1600; 1800 until Dec 23): on Dec 21 the sim counted only a beaten Santa and read 0%.)
    const runs = withKnobs({}, () => Array.from({ length: 60 }, (_, i) => playRun(p, moves, pockets, { bot: "careful", rating: 1200, seed: i + 1 })));
    const met = runs.filter((r) => r.reached);
    expect(met.length).toBeGreaterThan(15);
    expect(met.filter((r) => r.end === "goal").length).toBeLessThan(met.length / 4);
    expect(met.every((r) => (r.lostBy.santa ?? 0) > 0 || r.end === "goal")).toBe(true);
  });
});

describe("the four presents at the mouths of their pockets (Dec 21)", () => {
  it("each is a step or two off the way to Santa, never on it, and in no minion's sight", () => {
    const p = placeOf(HOLIDAY_MAZE);
    const moves = new Moves(p);
    const heat = new Float64Array(p.w * p.d);
    const best = solve(p, moves);
    const n = 300;
    withKnobs({}, () => Array.from({ length: n }, (_, i) => playRun(p, moves, deadEnds(p), { bot: "careful", rating: 1200, seed: 100000 + i, policy: best, alwaysWin: true, heat })));
    const line = [...heat].flatMap((x, i) => (x / n >= 0.1 ? [{ c: i % p.w, r: Math.floor(i / p.w) }] : []));
    expect(line.length).toBeGreaterThan(20);
    const seen = new Set(p.minions.flatMap((m) => sightOf(m, p)).map((t) => `${t.c},${t.r}`));
    for (const now of Object.values(HOLIDAY_MAZE.moved!)) {
      const [c, r] = now.split(",").map(Number) as [number, number];
      const steps = Math.min(...line.map((t) => Math.max(Math.abs(t.c - c), Math.abs(t.r - r))));
      expect([1, 2], now).toContain(steps);
      expect(heat[r * p.w + c]! / n, now).toBeLessThan(0.01);
      expect(seen.has(now), now).toBe(false);
    }
  });
});

describe("the fights alone", () => {
  const p = placeOf(HOLIDAY_MAZE);
  // (Each main fight's chance, the pair's two boards together, Santa last.)
  const qs = (rating: number) => mainOrder(p).map((id) => groupOf(p, p.minions.find((m) => m.id === id)!).reduce((x, m) => x * winChance(rating, m.maia), 1));

  it("works out the chance to reach Santa with one extra life and with today's two, by hand", () => {
    const q = qs(1200);
    const before = q.slice(0, -1);
    const all = before.reduce((a, b) => a * b, 1);
    // (No loss, or exactly one: lost once at any of the fights before him.)
    const hand = all * (1 + before.reduce((a, b) => a + (1 - b), 0));
    expect(fightCap(p, 1200, 1).reach).toBeCloseTo(hand, 10);
    // (Two: or exactly two losses, at any two of the fights, the same one twice included.)
    const twice = before.reduce((a, x, i) => a + before.slice(i).reduce((b, y) => b + (1 - x) * (1 - y), 0), 0);
    expect(DUNGEON_TOKENS.lives).toBe(2);
    expect(fightCap(p, 1200).reach).toBeCloseTo(hand + all * twice, 10);
    expect(fightCap(p, 1200, 0).reach).toBeCloseTo(all, 10);
    // (Beating him: two tries with no loss before him, one with one.)
    const s = q[q.length - 1]!;
    expect(fightCap(p, 1200, 1).beat).toBeCloseTo(all * (1 - (1 - s) ** 2) + (hand - all) * s, 10);
  });

  it("is what the sim's runs reach with tokens unlimited", () => {
    const runs = withKnobs({}, () => Array.from({ length: 400 }, (_, i) => playRun(p, new Moves(p), deadEnds(p), { bot: "careful", rating: 1200, seed: 500 + i })));
    expect(Math.abs(runs.filter((r) => r.reached).length / 400 - fightCap(p, 1200).reach)).toBeLessThan(0.08);
  });
});

describe("the runs use the game's own rules", () => {
  const p = placeOf(HOLIDAY_MAZE);
  const moves = new Moves(p);
  const pockets = deadEnds(p);

  it("an empty tray walks the free king today, and ends the run with outOfTokens over", () => {
    const today = withKnobs({ start: ZERO }, () => playRun(p, moves, pockets, { bot: "typical", rating: 1200, seed: 3, alwaysWin: true }));
    expect(today.reached).toBe(true);
    // (Moves made with no tokens at all: the stuck roll ended on the free king. Pieces picked up and match rewards pay for the rest.)
    expect(today.brokeMoves).toBeGreaterThan(10);
    const over = withKnobs({ start: ZERO, stuck: "held", outOfTokens: "over" }, () => playRun(p, moves, pockets, { bot: "typical", rating: 1200, seed: 3, alwaysWin: true }));
    expect(over.end).toBe("tokens");
    expect(over.moves).toBe(1);
    // (The settings are put back after.)
    expect(DUNGEON_TOKENS.outOfTokens).toBe("play");
    expect(DUNGEON_TOKENS.start.pawn).toBeNull();
  });

  it("presents pay by the swept odds", () => {
    const coal = DUNGEON_TOKENS.presents.map((e) => ({ ...e, weight: e.kind === "coal" ? 1 : 0 }));
    const runs = withKnobs({ presents: coal }, () => Array.from({ length: 20 }, (_, i) => playRun(p, moves, pockets, { bot: "careless", rating: 1600, seed: i + 1 })));
    expect(runs.some((r) => r.opened > 0)).toBe(true);
    expect(runs.every((r) => r.presents === 0 && r.presentLoss === 0)).toBe(true);
  });

  it("replays a run from its seed", () => {
    const a = playRun(p, moves, pockets, { bot: "typical", rating: 1200, seed: 42 });
    const b = playRun(p, moves, pockets, { bot: "typical", rating: 1200, seed: 42 });
    expect(b).toEqual(a);
  });

  it("models fights and match rewards by rating", () => {
    expect(winChance(1200, 1200)).toBeCloseTo(0.475, 3);
    expect(winChance(1600, 600)).toBeGreaterThan(0.95);
    // (A match pays only once its mandatory challenge is done, by the real table.)
    let r = 0;
    for (let s = 0; s < 400; s++) r += Object.values(matchRewards(s, 0, () => 0).tokens).reduce((a, b) => a + (b ?? 0), 0);
    expect(r / 400).toBeGreaterThan(2);
    expect(Object.keys(matchRewards(1, 0, () => 0.999999).tokens)).toEqual([]);
  });
});
