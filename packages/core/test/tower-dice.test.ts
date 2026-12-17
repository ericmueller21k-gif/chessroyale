import { describe, expect, it } from "vitest";
import { DICE_FACES, DICE_MOVES, DICE_TIERS, TOWER_SHOP, diceDraw, diceFaceBoss, diceMove, diceOdds, diceSeed, isDiceFace, isDiceMove, type DiceCan, type DiceFace } from "../src/index.ts";

/**
 * The Dice Block's roll (Eric, Dec 6; core tower-dice.ts; docs/decisions/2026-12-06-dice-block.md): the faces by TOWER_SHOP.dice.faces, a
 * boss move by its tier, the same for a seed and turn every time, and a face or move that can't land never drawn.
 */
const ALL: DiceCan = { faces: [...DICE_FACES], moves: [...DICE_MOVES] };
const N = 40_000;

function tally(can: DiceCan, seeds = N): { faces: Record<string, number>; moves: Record<string, number>; tiers: Record<string, number> } {
  const out = { faces: {} as Record<string, number>, moves: {} as Record<string, number>, tiers: {} as Record<string, number> };
  for (let i = 0; i < seeds; i++) {
    const d = diceDraw(diceSeed(7, `fight-${i}`, "you"), i % 37, can)!;
    out.faces[d.face] = (out.faces[d.face] ?? 0) + 1;
    if (d.move) out.moves[d.move] = (out.moves[d.move] ?? 0) + 1;
    if (d.tier) out.tiers[d.tier] = (out.tiers[d.tier] ?? 0) + 1;
  }
  return out;
}

describe("the faces (TOWER_SHOP.dice.faces): over many seeds, each face as often as its weight says", () => {
  it("everything can land: pawn 45%, boss move 33%, knight and bishop 7%, rook 5%, queen 3% (within a point)", () => {
    const t = tally(ALL);
    const total = Object.values(TOWER_SHOP.dice.faces).reduce((a, b) => a + b, 0);
    for (const f of DICE_FACES) expect(Math.abs((t.faces[f] ?? 0) / N - TOWER_SHOP.dice.faces[f] / total)).toBeLessThan(0.01);
    // (The odds the note gives are the ones drawn by.)
    const odds = diceOdds(ALL);
    for (const f of DICE_FACES) expect(Math.abs((t.faces[f] ?? 0) / N - odds.faces[f]!)).toBeLessThan(0.01);
  });

  it("a face that can't land is never drawn, and the rest re-weight (all 8 pawns: only the boss move can land)", () => {
    const t = tally({ faces: ["boss"], moves: [...DICE_MOVES] }, 3000);
    expect(t.faces).toEqual({ boss: 3000 });
    const noPawn = tally({ faces: DICE_FACES.filter((f) => f !== "pawn"), moves: [...DICE_MOVES] });
    expect(noPawn.faces.pawn).toBeUndefined();
    expect(Math.abs(noPawn.faces.boss! / N - 33 / 55)).toBeLessThan(0.01);
  });

  it("the boss face needs a boss move that can land; nothing at all: no roll", () => {
    const t = tally({ faces: [...DICE_FACES], moves: [] }, 3000);
    expect(t.faces.boss).toBeUndefined();
    expect(diceDraw(1, 0, { faces: ["boss"], moves: [] })).toBeNull();
    expect(diceDraw(1, 0, { faces: [], moves: [...DICE_MOVES] })).toBeNull();
  });
});

describe("the boss move's tiers (TOWER_SHOP.dice.tiers: the director's 55 / 30 / 12 / 3)", () => {
  it("every tier as often as its weight of a boss-move roll, every move equally likely within its tier", () => {
    const t = tally({ faces: ["boss"], moves: [...DICE_MOVES] });
    const total = Object.values(TOWER_SHOP.dice.tiers).reduce((a, b) => a + b, 0);
    for (const tier of DICE_TIERS) expect(Math.abs((t.tiers[tier] ?? 0) / N - TOWER_SHOP.dice.tiers[tier] / total)).toBeLessThan(0.012);
    for (const tier of DICE_TIERS) {
      const inTier = DICE_MOVES.filter((m) => diceMove(m).tier === tier);
      for (const m of inTier) expect(Math.abs((t.moves[m] ?? 0) / (t.tiers[tier] ?? 1) - 1 / inTier.length)).toBeLessThan(0.05);
    }
    const odds = diceOdds({ faces: ["boss"], moves: [...DICE_MOVES] });
    for (const m of DICE_MOVES) expect(Math.abs((t.moves[m] ?? 0) / N - odds.moves[m]!)).toBeLessThan(0.01);
  });

  it("a tier with no move that can land is left out and the rest re-weight; a move that can't land is never drawn", () => {
    const weakOnly = DICE_MOVES.filter((m) => diceMove(m).tier === "weak");
    const t = tally({ faces: ["boss"], moves: weakOnly }, 3000);
    expect(Object.keys(t.tiers)).toEqual(["weak"]);
    const noTusks = tally({ faces: ["boss"], moves: DICE_MOVES.filter((m) => m !== "tusks") }, 5000);
    expect(noTusks.moves.tusks).toBeUndefined();
  });

  it("every tier holds a move, every move has a boss, a known tier and either a hold or a band", () => {
    for (const tier of DICE_TIERS) expect(DICE_MOVES.some((m) => diceMove(m).tier === tier)).toBe(true);
    for (const m of DICE_MOVES) {
      const d = diceMove(m);
      expect(DICE_TIERS).toContain(d.tier);
      expect(d.boss).toBeTruthy();
      expect(!!d.hold !== !!d.band).toBe(true);
    }
  });
});

describe("the same roll for a seed and turn; different turns and floors differ", () => {
  it("a roll is a pure function of (seed, turn, what can land)", () => {
    for (let i = 0; i < 200; i++) expect(diceDraw(i * 977, i, ALL)).toEqual(diceDraw(i * 977, i, ALL));
    const faces = new Set<DiceFace>();
    for (let at = 0; at < 60; at++) faces.add(diceDraw(12345, at, ALL)!.face);
    expect(faces.size).toBeGreaterThan(3);
    expect(diceSeed(1, "a", "you")).not.toBe(diceSeed(1, "b", "you"));
    expect(diceSeed(1, "a", "you")).not.toBe(diceSeed(1, "a", "ann"));
  });

  it("the test switch forces a face or a move only when it can land", () => {
    expect(diceDraw(1, 0, ALL, "queen")).toEqual({ face: "queen" });
    expect(diceDraw(1, 0, ALL, "tusks")).toEqual({ face: "boss", tier: "strong", move: "tusks" });
    expect(diceDraw(1, 0, { faces: ["pawn"], moves: [] }, "queen")).toEqual({ face: "pawn" });
    expect(diceDraw(1, 0, ALL, "boss")?.face).toBe("boss");
    expect(isDiceFace("rook") && isDiceMove("freeze") && !isDiceFace("ice") && !isDiceMove("boardsaw")).toBe(true);
  });

  it("the boss face's picture: one of the bosses given, the same for a seed", () => {
    const list = ["gingerbread", "moo", "alfil"];
    expect(list).toContain(diceFaceBoss(5, list));
    expect(diceFaceBoss(5, list)).toBe(diceFaceBoss(5, list));
    expect(diceFaceBoss(5, [])).toBeNull();
  });
});
