/// <reference path="../../../scripts/residents/ws.d.ts" />
import { describe, expect, it } from "vitest";
import { HumanUciEngine, START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { priceSide, type HumanAsk } from "../../../scripts/residents/human-price.ts";
import { humanPass } from "../../../scripts/residents/human.ts";
import { maiaProcess } from "../../sim/src/maia-process.ts";

/**
 * The human-move check's pricing (scripts/residents/human-price.ts, run by human.ts; docs/decisions/2026-12-01-duel-detection-v2.md): our residents' program
 * sums Maia's chances over each ply's scored moves near the engine's best and good. Its numbers must be the same every time for the same
 * build and input (a restarted program, or a second host, prices a game exactly as the first did: the cross-check), proven here on the
 * real model in two separate processes.
 */

/** A short legal game, the same every run. */
function line(seed: number, plies = 30): string[] {
  let x = seed;
  const moves: string[] = [];
  let fen = START_FEN;
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    x = (x * 1103515245 + 12345) % 2147483648;
    const m = legal[x % legal.length]!;
    moves.push(m);
    fen = applyMove(fen, m);
  }
  return moves;
}

describe("pricing a side", () => {
  it("sums Maia's chances over the near-best and good moves, takes the played move's, rounds to 4 places, near + good at most 1", async () => {
    const moves = line(1, 12);
    const fake = {
      candidates: async () => ({ best: "a", moves: [{ move: moves[8]!, p: 0.41237 }, { move: "zz", p: 0.3 }, { move: "yy", p: 0.2 }, { move: "xx", p: 0.08763 }], ms: 1 }),
    } as unknown as HumanUciEngine;
    const ask: HumanAsk = { game: "g", side: "w", moves, level: 1500, plies: [{ ply: 8, near: [moves[8]!, "zz"], good: ["yy", "qq"] }, { ply: 99, near: [], good: [] }] };
    expect(await priceSide(fake, ask)).toEqual({ "8": [0.7124, 0.2, 0.4124] });
  });

  it("where the judge's top moves are all sound (the ask's `best`), Maia's likely moves it didn't score are scored by the judge first (Fable's point 7)", async () => {
    const moves = line(1, 12);
    const fake = {
      candidates: async () => ({ best: "a", moves: [{ move: moves[8]!, p: 0.4 }, { move: "zz", p: 0.3 }, { move: "yy", p: 0.2 }, { move: "xx", p: 0.01 }], ms: 1 }),
    } as unknown as HumanUciEngine;
    const asked: string[][] = [];
    // (The judge's numbers for them: "zz" half a point off the best, "yy" 4 points off: near the best, and good.)
    const judge = {
      scoreMoves: async (_fen: string, ms: readonly string[]) => {
        asked.push([...ms]);
        return ms.map((m) => ({ move: m, expected: m === "zz" ? 0.555 : m === "yy" ? 0.52 : 0.3 }));
      },
    };
    const plies = [{ ply: 8, near: [moves[8]!], good: [] }];
    // (Without `best`: unscored, so their chance reads as a mistake's.)
    expect(await priceSide(fake, { game: "g", side: "w", moves, level: 1500, plies }, judge)).toEqual({ "8": [0.4, 0, 0.4] });
    expect(asked).toEqual([]);
    expect(await priceSide(fake, { game: "g", side: "w", moves, level: 1500, plies: [{ ...plies[0]!, best: 0.56 }] }, judge)).toEqual({ "8": [0.7, 0.2, 0.4] });
    // (Only Maia's moves of `human.scoreChance` or more, never the move played: "xx" at 1% isn't asked.)
    expect(asked).toEqual([["zz", "yy"]]);
  });

  it("the same build and input price the same, to the last digit, in two separate Maia processes (the cross-check)", async () => {
    const moves = line(7, 40);
    const fens = duelPositions(moves);
    const plies = [8, 13, 20, 27, 34, 39].map((ply) => {
      const legal = legalMoves(fens[ply]!);
      return { ply, near: legal.slice(0, 2), good: legal.slice(2, 5) };
    });
    const run = async () => {
      const maia = new HumanUciEngine(maiaProcess());
      expect(await maia.init(120_000)).toBe(true);
      try {
        const out = [];
        for (const level of [1100, 1700, 2400]) out.push(await priceSide(maia, { game: "g", side: "w", moves, level, plies }));
        return out;
      } finally {
        maia.close();
      }
    };
    const [a, b] = await Promise.all([run(), run()]);
    expect(a).toEqual(b);
    // (And the levels differ: the level is read.)
    expect(a[0]).not.toEqual(a[2]);
  }, 180_000);
});

describe("the pricing loop's pass (scripts/residents/human.ts, humanPass)", () => {
  /** A server that lists `human` and `deep` sides and answers posts with `deepStatus`; every request kept. */
  function server(human: object[], deep: object[], deepStatus = 200) {
    const calls: { method: string; path: string; body?: unknown }[] = [];
    const api = {
      async request(method: string, path: string, opts: { body?: unknown } = {}) {
        calls.push({ method, path, body: opts.body });
        if (method === "GET" && path.startsWith("/api/admin/residents/human")) return { status: 200, body: { sides: human } };
        if (method === "GET" && path.startsWith("/api/admin/residents/deep")) return { status: 200, body: { sides: deep } };
        if (path === "/api/admin/residents/deep") return { status: deepStatus, body: null };
        return { status: 200, body: { ok: true } };
      },
    };
    return { api: api as unknown as Pick<import("../../../scripts/residents/client.ts").Api, "request">, calls };
  }
  const world = { stopping: () => false, error: () => {}, log: () => {}, paused: () => {} };
  const side = { game: "G1", side: "w", level: 1800, moves: ["e2e4"], plies: [{ ply: 8, near: [], good: [] }] } as unknown as HumanAsk;
  const deepSide = { game: "G2", side: "b", level: 1800, moves: ["e2e4"], plies: [{ ply: 9, best: null, group: [] }] };
  const work = (priceFails: boolean, startFails = false) => ({
    start: async () => {
      if (startFails) throw new Error("Maia didn't load");
    },
    price: async () => {
      if (priceFails) throw new Error("Maia couldn't");
      return { "8": [0.5, 0.3, 0.5] as [number, number, number] };
    },
    deep: async () => ({ scores: {}, prices: {} }),
    reset: () => {},
  });

  it("M1 (the #1127 review): a side Maia can't price stays listed, and the deep check still reads a side on the same pass", async () => {
    const { api, calls } = server([side], [deepSide]);
    await humanPass(api, world, work(true), new Map());
    expect(calls.some((c) => c.method === "POST" && c.path === "/api/admin/residents/human" && (c.body as { failed?: boolean }).failed)).toBe(true);
    expect(calls.filter((c) => c.method === "POST" && c.path === "/api/admin/residents/deep")).toHaveLength(1);
    // (A pass that priced something leaves the deep check for the next.)
    const ok = server([side], [deepSide]);
    await humanPass(ok.api, world, work(false), new Map());
    expect(ok.calls.some((c) => c.path.startsWith("/api/admin/residents/deep"))).toBe(false);
  });

  it("M1: a deep post the server refuses as malformed (400) is posted again as failed, so it's listed after the rest", async () => {
    const { api, calls } = server([], [deepSide], 400);
    await humanPass(api, world, work(false), new Map());
    const posts = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/residents/deep").map((c) => c.body as { failed?: boolean; scores?: object });
    expect(posts).toHaveLength(2);
    expect(posts[0]!.scores).toBeDefined();
    expect(posts[1]).toEqual({ game: "G2", side: "b", level: 1800, failed: true });
  });

  it("an anchored side's deep read is posted with its prices at the review level (`topPrices`: the #1157 review's N2)", async () => {
    const { api, calls } = server([], [{ ...deepSide, top: 1900 }]);
    const top = { "9": [0.4, 0.3, 0.2] as [number, number, number] };
    await humanPass(api, world, { ...work(false), deep: async (ask) => ({ scores: {}, prices: {}, ...(ask.top !== undefined ? { topPrices: top } : {}) }) }, new Map());
    const posts = calls.filter((c) => c.method === "POST" && c.path === "/api/admin/residents/deep").map((c) => c.body as { topPrices?: object; level?: number });
    expect(posts).toEqual([{ game: "G2", side: "b", level: 1800, scores: {}, prices: {}, topPrices: top }]);
  });

  it("D1 (the #1127 delta review): any other refusal (a network error, a 5xx, a 409) isn't held against the side", async () => {
    for (const status of [0, 409, 500, 503]) {
      const { api, calls } = server([], [deepSide], status);
      await humanPass(api, world, work(false), new Map());
      expect(calls.filter((c) => c.method === "POST" && c.path === "/api/admin/residents/deep")).toHaveLength(1);
    }
  });

  it("D1: an engine that won't start posts nothing (the loop idles); no side is charged for it", async () => {
    for (const [human, deep] of [[[side], []], [[], [deepSide]]] as const) {
      const { api, calls } = server([...human], [...deep]);
      await expect(humanPass(api, world, work(false, true), new Map())).rejects.toThrow("Maia didn't load");
      expect(calls.filter((c) => c.method === "POST")).toEqual([]);
    }
  });
});
