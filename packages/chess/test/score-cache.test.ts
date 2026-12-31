import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, ScoreCache, legalMoves, type EngineLike, type UciEngine } from "../src/index.ts";
import { createNodeEngine } from "../src/node.ts";

const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const MOVES = ["a2a3", "h2h4", "b1a3", "g2g4"];

describe("ScoreCache, with the real engine", () => {
  let a: UciEngine, b: UciEngine;
  beforeAll(async () => {
    [a, b] = await Promise.all([createNodeEngine({ nodes: 60_000, hashMb: 16 }), createNodeEngine({ nodes: 60_000, hashMb: 16 })]);
  }, 30_000);
  afterAll(() => {
    a?.close();
    b?.close();
  });

  it("hands one engine's search to the other, its numbers the ones the other would have found; any other moves, nodes or round search anew", async () => {
    const cache = new ScoreCache();
    const early = cache.over(b).scoreMoves(FEN, MOVES);
    const asked = cache.over(a);
    expect(await asked.scoreMoves(FEN, [...MOVES].reverse().concat("a2a3"))).toBe(await early);
    expect(await early).toEqual(await a.scoreMoves(FEN, MOVES));
    const deep = cache.over(b).scoreMovesAt!(FEN, MOVES, 90_000);
    expect(await asked.scoreMovesAt!(FEN, MOVES, 90_000)).toBe(await deep);
    expect(await deep).toEqual(await a.scoreMovesAt(FEN, MOVES, 90_000));
    expect(await asked.scoreMovesAt!(FEN, MOVES, 80_000)).not.toBe(await deep);
    expect(await asked.scoreMoves(FEN, MOVES.slice(1))).not.toBe(await early);
    cache.clear();
    expect(await asked.scoreMoves(FEN, MOVES)).not.toBe(await early);
  }, 30_000);
});

describe("a 50 v 50's turn on the device (MatchRunner)", () => {
  /** An engine whose numbers depend only on the move, and which notes what it's asked. */
  const fake = (asked: string[], fails = false): EngineLike => {
    const worth = (m: string) => 0.9 - ([...m].reduce((a, c) => a * 7 + c.charCodeAt(0), 0) % 24) * 0.02;
    const score = (moves: readonly string[]) => [...new Set(moves)].map((move) => ({ move, expected: worth(move) })).sort((a, b) => b.expected - a.expected);
    const say = async (what: string, moves: readonly string[]) => {
      asked.push(what);
      // (Gone while its search runs, the turn's scoring already waiting for it.)
      if (fails) await new Promise((_, no) => setTimeout(() => no(new Error("engine gone")), 60));
      return score(moves);
    };
    return {
      topMoves: async (fen, n) => score(legalMoves(fen)).slice(0, n),
      scoreMoves: (_fen, moves) => say("moves", moves),
      scoreMovesAt: (_fen, moves) => say("again", moves),
    };
  };
  const settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }) } as Settings;
  /** One turn of a person's team: the bots plan, the person picks the best move, the turn is scored. */
  const turn = async (engines: (first: string[], second: string[]) => EngineLike[]) => {
    const [first, second] = [[] as string[], [] as string[]];
    const entrants = Array.from({ length: 100 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isBot: i !== 0, skill: 8 }));
    const opening = { id: "o", eco: "", name: "Start", family: "Start", unusual: false, moves: ["e2e4", "e7e5"], namedPlies: 2, expected: { 0: 0.5, 1: 0.5, 2: 0.5 } };
    const runner = new MatchRunner({ settings, engines: engines(first, second), rng: mulberry32(7), library: [opening], entrants });
    let [[board, ids]] = [...runner.deal().entries()] as [[number, string[]]];
    if (!ids.includes("p0")) {
      runner.finishRound((await runner.evaluate(new Map())).results, {}, new Set());
      [[board, ids]] = [...runner.deal().entries()] as [[number, string[]]];
    }
    await runner.planBotPicks();
    await new Promise((r) => setTimeout(r, 20));
    const before = first.length;
    const move = (await engines([], [])[0]!.topMoves(runner.boards.get(board)!.fen, 1))[0]!.move;
    const { results } = await runner.evaluate(new Map([["p0", { move, thinkMs: 1000 }]]));
    return { result: results[0]!.result, after: first.length - before, second };
  };

  it("makes the bots' searches while you think, on its second engine: none left once you pick, and the score is the one it would have been", async () => {
    const alone = await turn((a) => [fake(a)]);
    expect(alone.after).toBeGreaterThan(0);
    const ahead = await turn((a, b) => [fake(a), fake(b)]);
    expect(ahead.after).toBe(0);
    expect(ahead.second.length).toBeGreaterThan(0);
    expect(ahead.result).toEqual(alone.result);
  });

  it("the second engine gone in the middle: the first makes the searches itself, as a device with one engine does", async () => {
    const alone = await turn((a) => [fake(a)]);
    const gone = await turn((a, b) => [fake(a), fake(b, true)]);
    expect(gone.after).toBe(alone.after);
    expect(gone.result).toEqual(alone.result);
  });
});
