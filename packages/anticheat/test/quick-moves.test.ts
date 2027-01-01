import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { duelAnchorLevel, duelLevel, duelQuick, isQuick, quickLow, type DuelGameInput, type DuelMove } from "../src/index.ts";

/** 1 v 1's quick moves as a reading (docs/decisions/2027-01-01-quick-move-prices.md): logged only. Bars are read from the settings. */

const d = FAIRPLAY.duel;
const q = d.quick;
const NOW = 400 * 3_600_000;
const move = (ply: number, o: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "a2a3", best: "a2a3", loss: 0, rank: 1, bestExp: 0.55, gap: 3, near: 1, legal: 30, thinkMs: q.maxMs, clockMs: q.leftMs + 1, human: [0.06, 0.24], ...o });
const game = (k: number, n: number, o: Partial<DuelMove>, g: Partial<DuelGameInput> = {}): DuelGameInput => ({ id: `G${k}`, at: NOW - k * 3_600_000, moves: Array.from({ length: n }, (_, i) => move(8 + 2 * i, o)), source: "devices", score: 1, rating: 2200, opp: 2200, rd: 60, level: 2320, low: 1520, ...g });
/** Moves a much weaker player finds and one of this level passes over, and the other way around. */
const weak = { humanPlayed: 0.1, humanLow: 0.3 };
const strong = { humanPlayed: 0.3, humanLow: 0.1 };

describe("1 v 1's quick moves", () => {
  it("a quick move: within maxMs, more than leftMs on the clock, and a choice", () => {
    expect(isQuick(move(8))).toBe(true);
    for (const o of [{ thinkMs: q.maxMs + 1 }, { thinkMs: 0 }, { clockMs: q.leftMs }, { clockMs: undefined }, { legal: 1 }]) expect(isQuick(move(8, o)), JSON.stringify(o)).toBe(false);
  });

  it("the lower level is `below` under theirs, and there's none below Maia's range", () => {
    expect(quickLow(d.human.levelMin + q.below)).toBe(d.human.levelMin);
    expect(quickLow(d.human.levelMin + q.below - 1)).toBeNull();
  });

  it("moves that fit the weaker player read above 0, moves that fit their level below it", () => {
    const n = Math.ceil(q.least / q.games);
    const at = (o: Partial<DuelMove>) => duelQuick(Array.from({ length: q.games }, (_, k) => game(k, n, o)))!;
    expect(at(weak)).toMatchObject({ games: q.games, moves: n * q.games, from: NOW - (q.games - 1) * 3_600_000, to: NOW });
    expect(at(weak).evidence).toBeGreaterThan(3);
    expect(at(weak).said).toContain("fit a much weaker player better");
    expect(at(strong).evidence).toBeLessThan(-3);
    expect(at({ humanPlayed: 0.2, humanLow: 0.2 }).evidence).toBe(0);
  });

  it("its evidence levels off, as honest people of one level differ a little however many moves there are", () => {
    const slight = { humanPlayed: 0.2, humanLow: 0.2 * Math.exp(q.people) };
    const at = (games: number) => duelQuick(Array.from({ length: games }, (_, k) => game(k, 20, slight)))!.evidence;
    expect(at(100)).toBeGreaterThan(at(2));
    expect(at(1000)).toBeLessThan(1.1 * at(100));
  });

  it("says nothing on too few moves, one game, or moves that were never priced at the lower level", () => {
    expect(duelQuick([])).toBeNull();
    expect(duelQuick([game(0, 100, weak)])).toBeNull();
    expect(duelQuick([game(0, 1, weak), game(1, q.least - 2, weak)])).toBeNull();
    expect(duelQuick([game(0, 20, { humanPlayed: 0.1 }), game(1, 20, { humanPlayed: 0.1 })])).toBeNull();
    expect(duelQuick([game(0, 20, weak, { low: undefined }), game(1, 20, weak, { low: undefined })])).toBeNull();
    // (Slow moves aren't read, however they're priced.)
    expect(duelQuick([game(0, 20, { ...weak, thinkMs: q.maxMs + 1 }), game(1, 20, { ...weak, thinkMs: q.maxMs + 1 })])).toBeNull();
  });

  it("a new account isn't read: its level is the top of a wide range, far above an honest beginner", () => {
    const level = duelAnchorLevel({ r: 1500, rd: 350 }, null);
    expect(level - 1500).toBeGreaterThan(q.over);
    const at = (g: Partial<DuelGameInput>) => duelQuick([0, 1].map((k) => game(k, 20, weak, g)));
    expect(at({ rating: 1500, rd: 350, level, low: level - q.below })).toBeNull();
    expect(at({ rating: null })).toBeNull();
    // (A settled 2200, read at 2320.)
    expect(at({ rating: 2200, rd: 60, level: duelAnchorLevel({ r: 2200, rd: 60 }, null) })).not.toBeNull();
  });

  it("bullet isn't read: it wasn't measured", () => {
    expect(duelQuick([0, 1].map((k) => game(k, 20, weak, { speed: "bullet" })))).toBeNull();
    expect(duelQuick([0, 1].map((k) => game(k, 20, weak, { speed: "rapid" })))).not.toBeNull();
  });

  it("logged only: the live level reads the same with the logged numbers and without them", () => {
    // (An engine user's games, so there's a level to change.)
    const at = (o: Partial<DuelMove>, g: Partial<DuelGameInput>) => duelLevel(Array.from({ length: 8 }, (_, k) => game(k, 24, { humanPlayed: 0.1, ...o }, g)), 2200, NOW);
    const live = at({}, { low: undefined });
    expect(live.level).toBe("review");
    expect(at({ humanLow: 0.9 }, {})).toEqual(live);
    expect(at({ humanLow: 0 }, {})).toEqual(live);
  });
});
