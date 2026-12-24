import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_BRAIN, BOSS_CHECK, BOSS_DIFFICULTY, BOSS_POWERS, BOSS_STAND_IN, SANTA_MATCH, SNOWMAN_MATCH, floorStrength, levelForMaia, maiaTopRating, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, easyDraw, easyDrawT, isGift, looseDraw, type BrainNote, type HumanEngineLike, type MoveScore } from "../src/index.ts";
import { KIT_OPENING, fakeEngine, kitSettings } from "./boss-kit-lib.ts";

/**
 * The easy stand-in for a weak boss while Maia isn't there, Maia taking over mid-battle, and Moo's easier Full Moon (Dec 23;
 * docs/decisions/2026-12-23-easy-stand-in.md).
 */
const very = BOSS_DIFFICULTY[0]!;
const medium = BOSS_DIFFICULTY.find((d) => d.id === "normal")!;
const alone = (d: { elo: number; maia: number }): Partial<Settings> => ({ bossDifficulty: d.elo, bossAloneMaia: d.maia });
/** Where a weak boss is met on this device or as a party's host: a tower floor, Boss Battle or the town's challenge, a dungeon minion. */
const PLACES: [string, Partial<Settings>, number][] = [
  ["the tower's floor 1", { towerFloor: 1 }, 600],
  ["Very easy (Boss Battle, the town, a party)", alone(very), 600],
  ["a dungeon minion", { bossDifficulty: 0, bossAloneMaia: 750 }, 750],
];
const runner = (boss: string, patch: Partial<Settings>, test = "") =>
  new MatchRunner({ settings: kitSettings({ boss, test, maxMoves: 40 }, patch), rng: mulberry32(5), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });

async function crowdMove(r: MatchRunner) {
  while (r.nextStep()) await r.playStep([fakeEngine()]);
  r.deal();
  const move = (await fakeEngine().topMoves(r.boards.get(0)!.fen, 40)).find((m) => (r.crowdAllowed() ?? [m.move]).includes(m.move))!.move;
  await r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
}

describe("the easy stand-in's draw (easyDraw)", () => {
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const top: MoveScore[] = [["e2e4", 0.9], ["d2d4", 0.88], ["g1f3", 0.7], ["a2a3", 0.5], ["h2h4", 0.3], ["f2f3", 0.1]].map(([move, expected]) => ({ move, expected }) as MoveScore);
  const draws = (rating: number, n = 400) => Array.from({ length: n }, (_, seed) => easyDraw(START, top, rating, mulberry32(seed)));
  const loss = (moves: string[]) => moves.reduce((s, m) => s + 90 - 100 * top.find((t) => t.move === m)!.expected, 0) / moves.length;

  it("the same seed draws the same move (the host and the checker)", () => {
    expect(draws(600)).toEqual(draws(600));
  });

  it("weaker plays looser, and never a move past maxLoss, which is under what the check calls a throw", () => {
    expect(loss(draws(600))).toBeGreaterThan(loss(draws(750)));
    expect(loss(draws(750))).toBeGreaterThan(loss(draws(950)));
    expect(new Set(draws(600))).toContain("h2h4");
    expect(new Set(draws(600))).not.toContain("f2f3");
    expect(BOSS_STAND_IN.maxLoss).toBeLessThan(100 * BOSS_CHECK.throwLoss);
  });

  it("a capture is `captures` times as likely as a quiet move just as good, en passant too, and Santa's draw has no such lean", () => {
    // (e5 pawn: takes on d6, en passant, or f6; the king's three steps are quiet. All scored alike.)
    const fen = "4k3/8/5n2/3pP3/8/8/8/4K3 w - d6 0 1";
    const moves = ["e5f6", "e5d6", "e1d1", "e1e2", "e1f1"];
    const even = moves.map((move) => ({ move, expected: 0.5 })) as MoveScore[];
    const taken = (draw: (rng: () => number) => string) => Array.from({ length: 4000 }, (_, seed) => draw(mulberry32(seed))).filter((m) => m.startsWith("e5")).length / 4000;
    const { captures } = BOSS_STAND_IN;
    expect(captures).toBeGreaterThan(1);
    expect(taken((rng) => easyDraw(fen, even, 600, rng))).toBeCloseTo((2 * captures) / (2 * captures + 3), 1);
    expect(taken((rng) => looseDraw(fen, even, 60, rng))).toBeCloseTo(2 / 5, 1);
  });

  const six = ["e2e4", "d2d4", "g1f3", "a2a3", "h2h4", "f2f3"];
  const scored = (...expected: number[]) => six.map((move, i) => ({ move, expected: expected[i] ?? expected.at(-1)! })) as MoveScore[];
  const drawn = (rating: number, top: MoveScore[], n = 400) => Array.from({ length: n }, (_, seed) => easyDraw(START, top, rating, mulberry32(seed)));
  const easy = BOSS_DIFFICULTY[1]!.maia;
  const { above, ahead, decided } = BOSS_STAND_IN;

  it.each([["won", 1, decided.won - 0.01], ["lost", 0, decided.lost + 0.01]])("%s, above `above`: of the moves that tie, only the engine's first; at Very easy and floor 13 any of them, as before", (_, score, open) => {
    expect(new Set(drawn(easy, scored(score)))).toEqual(new Set(six.slice(0, decided.first)));
    for (const rating of [very.maia, floorStrength(13, 1).rating, above]) expect(new Set(drawn(rating, scored(score))).size).toBe(six.length);
    expect(new Set(drawn(easy, scored(open))).size).toBe(six.length);
  });

  it("won: he can still slip, a move that costs him more than a tie is there to draw", () => {
    const moves = drawn(easy, scored(1, 1, 1, 1, 1, 0.9));
    expect(moves).toContain("f2f3");
    expect(moves).not.toContain("a2a3");
  });

  it("ahead, above `above`: `times` as loose as in a level game; at Very easy and floor 13 the same", () => {
    // (Two moves, the second 10 points worse: how often it's drawn says how loosely he draws.)
    const second = (rating: number, best: number) => drawn(rating, scored(best, best - 0.1).slice(0, 2), 4000).filter((m) => m === "d2d4").length / 4000;
    const share = (t: number) => Math.exp(-10 / t) / (1 + Math.exp(-10 / t));
    expect(second(easy, 0.5)).toBeCloseTo(share(easyDrawT(easy)), 1);
    expect(second(easy, ahead.from + 0.05)).toBeCloseTo(share(ahead.times * easyDrawT(easy)), 1);
    expect(second(easy, ahead.from + 0.05)).toBeGreaterThan(second(easy, 0.5) + 0.05);
    for (const rating of [very.maia, above]) expect(second(rating, ahead.from + 0.05)).toBeCloseTo(second(rating, 0.5), 1);
  });

  it("never the queen for nothing, however likely the draw", () => {
    const fen = "4k3/8/4p3/8/8/8/3Q4/4K3 w - - 0 1";
    expect(isGift(fen, "d2d5")).toBe(true);
    const two = [{ move: "d2d4", expected: 0.9 }, { move: "d2d5", expected: 0.89 }] as MoveScore[];
    for (let seed = 0; seed < 100; seed++) expect(easyDraw(fen, two, 600, mulberry32(seed))).toBe("d2d4");
  });
});

describe("Santa's draw on the server (looseDraw)", () => {
  it("the best move is never held back as a gift, whatever it leaves hanging", () => {
    const fen = "4k3/8/4p3/8/8/8/3Q4/4K3 w - - 0 1";
    expect(looseDraw(fen, [{ move: "d2d5", expected: 0.9 }, { move: "d2d4", expected: 0.2 }] as MoveScore[], 1, mulberry32(1))).toBe("d2d5");
  });
});

describe("who gets it (standInRating)", () => {
  it.each(PLACES)("%s: yes, at the rating Maia would play", (_, patch, rating) => {
    expect(runner("clown", patch).standInRating()).toBe(rating);
  });
  it("every other level, and every one of the tower's Maia floors: yes", () => {
    for (const d of BOSS_DIFFICULTY.slice(1)) expect(runner("clown", alone(d)).standInRating()).toBe(d.maia);
    for (let floor = 1; floor < BATTLE_TOWER.stockfishFrom; floor++) expect(runner("clown", { towerFloor: floor }).standInRating()).toBe(floorStrength(floor, 1).rating);
  });
  it("the tower's Stockfish floors: no, Stockfish at the boss's strength as ever", () => {
    expect(runner("clown", { towerFloor: BATTLE_TOWER.stockfishFrom }).standInRating()).toBeNull();
  });
  it("a raid's bridge band: no, some of his moves are Stockfish's by design with Maia there; a raid just under it, yes", () => {
    const raid = (elo: number) => {
      const r = runner("clown", { bossAloneMaia: 0 });
      r.state = { ...r.state, boss: { ...r.state.boss!, elo } };
      return r;
    };
    const band = raid(BOSS_BRAIN.bridgeShareFrom + 50);
    expect(band.bossBrainPlan("", true)!.stockfishShare).toBeGreaterThan(0);
    expect(band.standInRating()).toBeNull();
    const under = raid(BOSS_BRAIN.bridgeShareFrom);
    expect(under.standInRating()).toBe(under.bossBrainPlan("", true)!.rating);
  });
  it("Armored Birdie on Very hard: no, he's Stockfish with Maia too", () => {
    const r = runner("birdie", alone(BOSS_DIFFICULTY.at(-1)!));
    expect(r.standInRating()).toBe(maiaTopRating());
    const powers = r.state.boss!.powers!;
    r.state = { ...r.state, boss: { ...r.state.boss!, powers: { ...powers, birdie: { ...powers.birdie!, fell: { at: 1 } } as never } } };
    expect(r.standInRating()).toBeNull();
  });
  it("never the Hidden Boss (as the child too), Santa or the Abominable Snowman", () => {
    const own: [string, Partial<Settings>][] = [["recluse", { bossHidden: true, recluseChild: true }], ["recluse", { bossHidden: true }], ["santa", { bossDifficulty: 0, bossAloneMaia: SANTA_MATCH.maia }], ["abominable-snowman", { bossDifficulty: 0, bossAloneMaia: SNOWMAN_MATCH.maia }]];
    for (const [boss, patch] of own) {
      const r = runner(boss, patch);
      expect(r.boss!.id).toBe(boss);
      expect(r.standInRating()).toBeNull();
    }
  });
});

describe("the Stranger's own limit (BOSS_STAND_IN.own)", () => {
  it("the stand-in on floors 10 and 20 and Very easy, Stockfish on his later floors", () => {
    for (const floor of [10, 20]) expect(runner("stranger", { towerFloor: floor }).standInRating()).toBe(floorStrength(floor, 1).rating);
    expect(runner("stranger", alone(very)).standInRating()).toBe(very.maia);
    for (const floor of [30, 40, 50]) expect(runner("stranger", { towerFloor: floor }).standInRating()).toBeNull();
  });
});

describe("the levels without Maia climb (reports/easy-stand-in.md)", () => {
  it("every level's stand-in draws tighter than the one below it, to the top level", () => {
    expect(BOSS_DIFFICULTY.at(-1)!.maia).toBeLessThanOrEqual(BOSS_STAND_IN.upTo);
    for (let k = 1; k < BOSS_DIFFICULTY.length; k++) expect(easyDrawT(BOSS_DIFFICULTY[k]!.maia)).toBeLessThan(easyDrawT(BOSS_DIFFICULTY[k - 1]!.maia));
  });
  it("a tower floor never draws looser than the last floor with as many bosses", () => {
    for (const n of [1, 2, 3]) for (let floor = 2; floor < BATTLE_TOWER.stockfishFrom; floor++) expect(easyDrawT(floorStrength(floor, n).rating)).toBeLessThanOrEqual(easyDrawT(floorStrength(floor - 1, n).rating));
  });
});

describe("Maia takes over from the boss's next move once loaded", () => {
  it.each(PLACES)("%s", async (_, patch) => {
    const r = runner("clown", patch);
    let ready = false;
    const maia: HumanEngineLike = {
      ready: () => ready,
      candidates: async (_fen, _rating, allowed) => ({ best: null, moves: (allowed ?? []).slice(0, 1).map((move) => ({ move, p: 1 })), ms: 1 }),
    };
    const legal = maia.candidates;
    maia.candidates = async (fen, rating, allowed, opts) => legal(fen, rating, allowed ?? (await fakeEngine().topMoves(fen, 1)).map((m) => m.move), opts);
    const plan = r.bossBrainPlan("", true)!;
    r.humanBrain = { brain: plan.brain, rating: plan.rating!, engine: maia, ...(plan.draw ? { draw: plan.draw } : {}) };
    const by: BrainNote["by"][] = [];
    for (let k = 0; k < 4; k++) {
      await crowdMove(r);
      ready = k >= 2;
      await r.playBoss();
      by.push(r.brainNote!.by);
    }
    expect(by).toEqual(["stockfish", "stockfish", "maia", "maia"]);
  });
});

describe("Moo's Full Moon on Very easy and the tower's first floors (BOSS_POWERS.fullMoonEasy)", () => {
  /** Moo with his Full Moon on. */
  const lit = (patch: Partial<Settings>) => {
    const r = runner("moo", patch);
    r.state = { ...r.state, boss: { ...r.state.boss!, powers: { ...r.state.boss!.powers!, moo: { ...r.state.boss!.powers!.moo!, full: { at: 1, left: 5 } } } } };
    return r;
  };
  const his = async (r: MatchRunner) => (await r.score(new Map([["h0", { move: "e2e4", thinkMs: 1000 }]])), r);

  it("Maia at 1400, drawn as she usually draws, never the engine's best; Stockfish stands in at the same rating", async () => {
    for (const patch of [alone(very), { towerFloor: 1 }, { towerFloor: BOSS_POWERS.fullMoonEasy.floors }]) {
      const r = lit(patch);
      r.deal();
      await his(r);
      expect(r.bossToMove()).toBe(true);
      expect(r.bossMoveKind()).not.toBe("best");
      expect(r.brainNow(600)).toEqual({ rating: BOSS_POWERS.fullMoonEasy.maia, elo: levelForMaia(BOSS_POWERS.fullMoonEasy.maia), steady: true });
      expect(r.standInRating()).toBe(BOSS_POWERS.fullMoonEasy.maia);
    }
    expect(BOSS_POWERS.fullMoonEasy.maia).toBeLessThan(BOSS_BRAIN.maiaRating.at(-1)![1]);
  });

  it("every other level and floor: the engine's best, as ever; and his own rating once it's over", async () => {
    for (const patch of [alone(BOSS_DIFFICULTY[1]!), alone(medium), { towerFloor: BOSS_POWERS.fullMoonEasy.floors + 1 }, { bossDifficulty: 0, bossAloneMaia: 600 }]) {
      const r = lit(patch);
      r.deal();
      await his(r);
      expect(r.bossMoveKind()).toBe("best");
    }
    expect(runner("moo", alone(very)).brainNow(600)).toMatchObject({ rating: 600 });
  });
});
