import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { duelDeepGroup } from "@chessroyale/anticheat";
import { DUEL_ENGINE_BUILD, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { legalMoves, type HumanUciEngine } from "@chessroyale/chess";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { duelCheckSummary } from "../src/fairplay-duel.ts";
import { deepSide } from "../../../scripts/residents/deep-check.ts";

/**
 * The deep check's read of one side on our residents' host (scripts/residents/deep-check.ts; Dec 1, simplified: one search a position over
 * the move played, the judge's best and the moves Maia gives a person a real chance), the judge's build every device names, and the case
 * page's summary of a read.
 */

const LINE = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6", "d2d3", "f8c5", "e1g1", "d7d6", "c2c3", "e8g8", "b1d2", "a7a6"];

describe("the deep check's group and read", () => {
  it("the move played, the judge's best, Maia's moves with a real chance, then her next likeliest; at most deep.group, no move twice", () => {
    const maia = [
      { move: "a", p: 0.5 },
      { move: "b", p: 0.2 },
      { move: "c", p: FAIRPLAY.duel.deep.realChance },
      { move: "d", p: 0.01 },
      ...Array.from({ length: 10 }, (_, i) => ({ move: `x${i}`, p: 0.001 })),
    ];
    expect(duelDeepGroup("p", "a", maia)).toEqual(["p", "a", "b", "c", "d", "x0", "x1", "x2"]);
    expect(duelDeepGroup("a", null, maia.slice(0, 2))).toEqual(["a", "b"]);
  });

  it("one search a ply over its group: the scores as searched, and Maia's chances summed over the group's own classes", async () => {
    const fens = duelPositions(LINE);
    const searched: string[][] = [];
    const engine = {
      scoreMoves: async (_fen: string, moves: readonly string[]) => {
        searched.push([...moves]);
        return moves.map((m, i) => ({ move: m, expected: i === 1 ? 0.6 : 0.6 - 0.004 * i - (i > 3 ? 0.1 : 0) }));
      },
    };
    const maia = {
      candidates: async (fen: string) => {
        const legal = legalMoves(fen);
        return { best: legal[0]!, moves: legal.slice(0, 5).map((m, i) => ({ move: m, p: [0.4, 0.3, 0.15, 0.1, 0.05][i]! })), ms: 1 };
      },
    } as unknown as HumanUciEngine;
    const r = await deepSide(maia, engine, { game: "g", side: "w", moves: LINE, level: 2500, plies: [{ ply: 8, best: "d2d4" }, { ply: 12, best: null }] });
    expect(Object.keys(r.scores)).toEqual(["8", "12"]);
    expect(searched[0]!.slice(0, 2)).toEqual([LINE[8], "d2d4"]);
    expect(searched[0]!.length).toBeLessThanOrEqual(FAIRPLAY.duel.deep.group);
    expect(r.scores["8"]![0]).toEqual([LINE[8], 0.6]);
    // (The second move searched is the best; the first and third are within a point of it; the fourth 1.2 points off, good; the rest mistakes.)
    const legal = legalMoves(fens[8]!);
    const p = Object.fromEntries(legal.slice(0, 5).map((m, i) => [m, [0.4, 0.3, 0.15, 0.1, 0.05][i]!]));
    const g = searched[0]!;
    const near = g.slice(0, 3).reduce((t, m) => t + (p[m] ?? 0), 0);
    const good = (p[g[3]!] ?? 0);
    expect(r.prices["8"]![0]).toBeCloseTo(near, 4);
    expect(r.prices["8"]![1]).toBeCloseTo(good, 4);
    expect(r.prices["8"]![2]).toBeCloseTo(p[LINE[8]!] ?? 0, 4);
    expect(r.topPrices).toBeUndefined();
  });

  it("an anchored side (`top`, Fable's point 5): the same group priced at the top of their rating too, Maia asked at that level", async () => {
    const levels: number[] = [];
    const maia = {
      candidates: async (fen: string, level: number) => {
        levels.push(level);
        const legal = legalMoves(fen);
        // (A stronger person puts more on the first move.)
        const ps = level > 2000 ? [0.6, 0.2, 0.1, 0.05, 0.05] : [0.4, 0.3, 0.15, 0.1, 0.05];
        return { best: legal[0]!, moves: legal.slice(0, 5).map((m, i) => ({ move: m, p: ps[i]! })), ms: 1 };
      },
    } as unknown as HumanUciEngine;
    const engine = { scoreMoves: async (_fen: string, moves: readonly string[]) => moves.map((m, i) => ({ move: m, expected: 0.6 - 0.05 * i })) };
    const r = await deepSide(maia, engine, { game: "g", side: "w", moves: LINE, level: 1800, top: 2100, plies: [{ ply: 8, best: null }] });
    expect(levels).toEqual([1800, 2100]);
    expect(Object.keys(r.topPrices!)).toEqual(["8"]);
    // (Only the group's best is near it: each level's chance on that one move.)
    const legal = legalMoves(duelPositions(LINE)[8]!);
    const first = (ps: number[]) => ps[legal.slice(0, 5).indexOf(LINE[8]!)] ?? 0;
    expect(r.prices["8"]![0]).toBeCloseTo(first([0.4, 0.3, 0.15, 0.1, 0.05]), 4);
    expect(r.topPrices!["8"]![0]).toBeCloseTo(first([0.6, 0.2, 0.1, 0.05, 0.05]), 4);
  });
});

describe("the judge's build", () => {
  it("names the engine package's version, so an update of the engine is a new build (two builds are never compared)", () => {
    const pkg = JSON.parse(readFileSync(createRequire(import.meta.url).resolve("stockfish/package.json"), "utf8")) as { version: string };
    expect(DUEL_ENGINE_BUILD).toContain(pkg.version);
    expect(duelJudgeVersion()).toMatch(new RegExp(`^${DUEL_ENGINE_BUILD.replace(/\./g, "\\.")}/n\\d+/h\\d+/c\\d+/r\\d+$`));
  });
});

describe("the case page's summary of a read", () => {
  it("moves checked, near the engine's best, the average loss and the strength it shows", () => {
    expect(duelCheckSummary(null)).toEqual({ checked: 0, best: 0, avgLoss: null, strength: null });
    const m = (loss: number, rank: number) => ({ ply: 8, move: "a2a3", best: "a2a3", loss, rank, bestExp: 0.5, gap: 3, near: 1, legal: 30, thinkMs: 0 });
    const s = duelCheckSummary([m(0, 1), m(4, 2), m(10, 3)]);
    expect(s).toMatchObject({ checked: 3, best: 1, avgLoss: 4.7 });
    expect(s.strength).toBeGreaterThan(0);
  });
});
