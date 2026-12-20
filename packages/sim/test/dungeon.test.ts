// The token maze's balance sim (packages/sim/src/dungeon/): the best line's search on a maze small enough to work by hand, and the runs
// going through the game's own rules (state.ts), with the swept settings reaching them.
import { describe, expect, it } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { placeOf, type MazeData } from "../../app/src/dungeon-tokens/rules.ts";
import { HOLIDAY_MAZE } from "../../app/src/dungeon-tokens/maze.ts";
import { solve } from "../src/dungeon/bestline.ts";
import { matchRewards, winChance, withKnobs } from "../src/dungeon/model.ts";
import { Moves, deadEnds, playRun } from "../src/dungeon/run.ts";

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
    expect(runs.every((r) => r.reached && r.side === 0)).toBe(true);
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
