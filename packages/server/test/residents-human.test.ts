/// <reference path="../../../scripts/residents/ws.d.ts" />
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine, START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { priceSide, type HumanAsk, type QuickPrices } from "../../../scripts/residents/human-price.ts";
import { judgeLoop } from "../../../scripts/residents/judge.ts";
import { EngineStart, humanPass, humanStats, humanWork, quickSide } from "../../../scripts/residents/human.ts";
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

describe("the quick moves at the lower level (logged only)", () => {
  const moves = line(1, 12);
  const fens = duelPositions(moves);
  const ask: HumanAsk = { game: "g", side: "w", moves, level: 1800, low: 1000, plies: [{ ply: 6, near: [], good: [], quick: 1 }, { ply: 8, near: [], good: [] }, { ply: 10, near: [], good: [], quick: 1 }] };
  const maia = (answer: (n: number) => Promise<unknown>) => {
    const asked: [string, number][] = [];
    return { asked, candidates: (async (fen: string, level: number) => answer(asked.push([fen, level]))) as unknown as HumanUciEngine["candidates"] };
  };
  const at = (fenPly: number) => ({ best: "a", moves: [{ move: "zz", p: 0.1 }, { move: moves[fenPly]!, p: 0.71239 }], ms: 1 });

  it("asks each quick move once, at the lower level; nothing for a side with none or no lower level", async () => {
    const m = maia(async (n) => at(n === 1 ? 6 : 10));
    expect(await quickSide(m, ask)).toEqual({ "6": 0.7124, "10": 0.7124 });
    expect(m.asked).toEqual([[fens[6], 1000], [fens[10], 1000]]);
    const idle = maia(async () => at(6));
    expect(await quickSide(idle, { ...ask, low: undefined })).toEqual({});
    expect(await quickSide(idle, { ...ask, plies: [ask.plies[1]!] })).toEqual({});
    expect(idle.asked).toEqual([]);
  });

  it("never takes longer than its limit: slow answers keep those that came in time, and a question never answered throws", async () => {
    const t = Date.now();
    expect(await quickSide(maia((n) => new Promise((r) => setTimeout(() => r(at(n === 1 ? 6 : 10)), 90))), ask, 100)).toEqual({ "6": 0.7124 });
    await expect(quickSide(maia(() => new Promise(() => {})), ask, 100)).rejects.toThrow(/didn't answer/);
    await expect(quickSide(maia(async () => null), ask, 100)).rejects.toThrow(/didn't answer/);
    expect(Date.now() - t).toBeLessThan(2000);
  });

  it("a fast player's long game keeps the answers that came in time (55 quick moves at 80 ms each)", async () => {
    const long = line(3, 126);
    const plies = Array.from({ length: 55 }, (_, i) => ({ ply: 8 + 2 * i, near: [], good: [], quick: 1 as const }));
    const got = await quickSide(maia(() => new Promise((r) => setTimeout(() => r({ best: "a", moves: [{ move: "zz", p: 0.5 }], ms: 80 }), 80))), { ...ask, moves: long, plies });
    expect(Object.keys(got).length).toBeGreaterThan(20);
    expect(Object.keys(got)).toEqual(plies.slice(0, Object.keys(got).length).map((p) => String(p.ply)));
  }, 20_000);

  it("the real program: a Maia stuck on a quick move costs neither the prices nor the next side, which gets a fresh one", async () => {
    const { work, eng } = humanWork();
    try {
      await work.start("price");
      const quick: QuickPrices = {};
      const prices = await work.price(ask, quick);
      expect(Object.keys(prices)).toEqual(["6", "8", "10"]);
      expect(Object.keys(quick)).toEqual(["6", "10"]);
      // (Stuck from the first question at the lower level on.)
      const stuck = eng.maia!;
      const real = stuck.candidates.bind(stuck);
      stuck.candidates = ((...q: Parameters<typeof real>) => (q[1] === 1000 ? new Promise(() => {}) : real(...q))) as typeof real;
      const none: QuickPrices = {};
      const lost = humanStats.quickLost;
      const t = Date.now();
      expect(await work.price(ask, none)).toEqual(prices);
      expect(Date.now() - t).toBeLessThan(FAIRPLAY.duel.quick.limitMs + 5000);
      expect(none).toEqual({});
      expect(eng.maia).toBeNull();
      expect(humanStats.quickLost).toBe(lost + 1);
      const again: QuickPrices = {};
      expect(await work.price(ask, again)).toEqual(prices);
      expect(again).toEqual(quick);
    } finally {
      work.reset("all");
    }
  }, 120_000);
});

describe("the judge's loop (scripts/residents/judge.ts, judgeLoop)", () => {
  it("after a long game it reads the list again, so what's more urgent comes first; one the server failed on holds up no other", async () => {
    const moves = Array.from({ length: 16 }, (_, i) => ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4]!);
    const long = Array.from({ length: 13 }, (_, i) => i + 2);
    const posts: string[] = [];
    const done = new Set<string>();
    let reads = 0;
    const api = {
      async request(method: string, _path: string, opts: { body?: { game: string } } = {}) {
        if (method === "GET") {
          reads++;
          const listed = [...(reads > 1 ? [{ game: "URGENT", plies: [2] }] : []), { game: "A", plies: long }, { game: "B", plies: long }];
          return { status: 200, body: { games: listed.filter((g) => !done.has(g.game)).map((g) => ({ ...g, moves })) } };
        }
        const id = opts.body!.game;
        if (posts.at(-1) !== id) posts.push(id);
        if (id === "A") return { status: 500, body: null };
        done.add(id);
        return { status: 200, body: { ok: true, settled: true } };
      },
    };
    await judgeLoop(api as unknown as Parameters<typeof judgeLoop>[0], { stopping: () => reads >= 5, error: () => {}, log: () => {}, paused: () => {} }, 0, 1, 1);
    expect(posts).toEqual(["A", "URGENT", "B"]);
  }, 60_000);

  it("other plies of a game it just scored are new work, scored at once; the same plies, refused, aren't asked again", async () => {
    const moves = ["e2e4", "e7e5", "g1f3", "b8c6"];
    const posts: string[][] = [];
    let reads = 0;
    const api = {
      async request(method: string, _path: string, opts: { body?: { reports: object } } = {}) {
        if (method === "POST") return posts.push(Object.keys(opts.body!.reports)), { status: 200, body: { ok: true, settled: false } };
        reads++;
        return { status: 200, body: { games: [{ game: "G1", moves, plies: posts.length ? [1, 3] : [2] }] } };
      },
    };
    await judgeLoop(api as unknown as Parameters<typeof judgeLoop>[0], { stopping: () => reads >= 5, error: () => {}, log: () => {}, paused: () => {} }, 0, 1, 1);
    expect(posts).toEqual([["2"], ["1", "3"]]);
  }, 60_000);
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

  it("posts the quick moves' chances beside the prices, and no key when there are none", async () => {
    const { api, calls } = server([{ ...side, low: 1000 }], []);
    const filled = { ...work(false), price: async (_ask: HumanAsk, quick?: QuickPrices) => (Object.assign(quick!, { "8": 0.2 }), { "8": [0.5, 0.3, 0.5] as [number, number, number] }) };
    await humanPass(api, world, filled, new Map());
    const body = (c: typeof calls) => c.find((x) => x.method === "POST" && x.path === "/api/admin/residents/human")!.body;
    expect(body(calls)).toEqual({ game: "G1", side: "w", level: 1800, fixed: 0, prices: { "8": [0.5, 0.3, 0.5] }, quick: { "8": 0.2 }, low: 1000 });
    const bare = server([side], []);
    await humanPass(bare.api, world, work(false), new Map());
    expect(body(bare.calls)).not.toHaveProperty("quick");
  });

  it("sends back when the side's moves last changed, a failed try too; refused since they changed again (409), it's asked for at once", async () => {
    const posts: { fixed?: number; failed?: boolean }[] = [];
    let fixed = 5;
    const api = {
      async request(method: string, path: string, opts: { body?: unknown } = {}) {
        if (method === "GET") return { status: 200, body: { sides: path.includes("/human") ? [{ ...side, fixed }] : [] } };
        posts.push(opts.body as { fixed?: number });
        if (fixed === 6) return { status: 200, body: { ok: true, done: false } };
        fixed = 6;
        return { status: 409, body: null };
      },
    } as unknown as Parameters<typeof humanPass>[0];
    const tried = new Map<string, number>();
    for (let i = 0; i < 4; i++) await humanPass(api, world, work(false), tried);
    // (Taken the second time, yet still listed: not again before RETRY_MS.)
    expect(posts.map((p) => p.fixed)).toEqual([5, 6]);
    await humanPass(api, world, work(true), new Map());
    expect(posts.at(-1)).toMatchObject({ fixed: 6, failed: true });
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
      const tried = new Map<string, number>();
      await expect(humanPass(api, world, work(false, true), tried)).rejects.toThrow("Maia didn't load");
      expect([...tried.keys()]).toEqual([]);
      expect(calls.filter((c) => c.method === "POST")).toEqual([]);
    }
  });

  describe("pricing between two positions of a deep read (Dec 31)", () => {
    const every = FAIRPLAY.duel.deep.priceEvery * 1000;
    /** The deep read as the real one goes: two positions, `between` at the end of the first, `every` ms after the last ask. */
    const reading = (w: ReturnType<typeof work>, ends?: () => Promise<never>) => ({
      ...w,
      deep: async (_: unknown, between: () => Promise<void>) => {
        vi.setSystemTime(Date.now() + every);
        await between();
        await between();
        await ends?.();
        return { scores: { "9": [["e7e5", 0.5]] as [string, number][] }, prices: {} };
      },
    });
    const posts = (calls: { method: string; path: string; body?: unknown }[]) => calls.filter((c) => c.method === "POST").map((c) => [c.path.split("/").pop(), !!(c.body as { failed?: boolean }).failed]);
    /** A side that comes in once the deep read has begun: none at the pass's start. */
    const arriving = () => {
      const human: object[] = [];
      const s = server(human, [deepSide]);
      const { request } = s.api;
      s.api.request = (async (...a: Parameters<typeof request>) => {
        const r = await request(...a);
        if (a[1].startsWith("/api/admin/residents/deep?")) human.push(side);
        return r;
      }) as typeof request;
      return s;
    };
    beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"] }));
    afterEach(() => void vi.useRealTimers());

    it("a side that comes in meanwhile is priced before the read ends, with one ask every priceEvery seconds", async () => {
      const { api, calls } = arriving();
      await humanPass(api, world, reading(work(false)), new Map());
      expect(posts(calls)).toEqual([["human", false], ["deep", false]]);
      expect(calls.filter((c) => c.path.startsWith("/api/admin/residents/human?"))).toHaveLength(2);
    });

    it("a pricing that fails, or whose engine won't start, leaves the read's work as it was", async () => {
      const a = arriving();
      await humanPass(a.api, world, reading(work(true)), new Map());
      expect(posts(a.calls)).toEqual([["human", true], ["deep", false]]);
      const b = arriving();
      const w = work(false);
      await humanPass(b.api, world, reading({ ...w, start: (async (kind: string) => { if (kind === "price") throw new EngineStart("the judge"); }) as typeof w.start }), new Map());
      expect(posts(b.calls)).toEqual([["deep", false]]);
    });

    it("an engine that won't start is tried once a read, closes no other engine, and leaves its side free to be asked again", async () => {
      const a = arriving();
      const w = work(false);
      const starts: string[] = [];
      const resets: string[] = [];
      const tried = new Map<string, number>();
      const start = async (kind: string) => void (starts.push(kind), kind === "price" ? await Promise.reject(new EngineStart("the judge")) : null);
      await humanPass(a.api, world, reading({ ...w, start: start as typeof w.start, reset: ((what: string) => void resets.push(what)) as typeof w.reset, }, async () => { vi.setSystemTime(Date.now() + every); return undefined as never; }), tried);
      expect(starts).toEqual(["deep", "price"]);
      expect(resets).toEqual([]);
      expect([...tried.keys()].filter((k) => k.includes(":h:"))).toEqual([]);
    });

    it("a read longer than the wait before a side is asked for again keeps its own place in that wait", async () => {
      const a = arriving();
      const tried = new Map<string, number>();
      let held = false;
      const w = { ...work(false), deep: async (_: unknown, between: () => Promise<void>) => {
        vi.setSystemTime(Date.now() + 11 * 60_000);
        await between();
        held = [...tried.keys()].some((k) => k.includes(":d:"));
        return { scores: {}, prices: {} };
      } };
      await humanPass(a.api, world, w, tried);
      expect(posts(a.calls)).toEqual([["human", false], ["deep", false]]);
      expect(held).toBe(true);
    });

    it("a read that fails after a pricing keeps the prices; one whose engine won't start again is charged to nobody", async () => {
      const a = arriving();
      await humanPass(a.api, world, reading(work(false), async () => { throw new Error("the full network didn't answer"); }), new Map());
      expect(posts(a.calls)).toEqual([["human", false], ["deep", true]]);
      const b = arriving();
      const tried = new Map<string, number>();
      await expect(humanPass(b.api, world, reading(work(false), async () => { throw new EngineStart("Maia didn't load"); }), tried)).rejects.toThrow("Maia didn't load");
      expect(posts(b.calls)).toEqual([["human", false]]);
      expect([...tried.keys()].some((k) => k.includes(":d:"))).toBe(false);
    });
  });
});

describe("the loop's real engines (humanWork)", () => {
  const moves = "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6a5 b3c2 c7c5 d2d4 d8c7 b1d2 c5d4 c3d4 a5c6 d2b3 a6a5 c1e3 a5a4 b3d2 c8d7".split(" ");
  /** The engine's process dies, whatever it was doing. */
  const kill = (e: unknown) => (e as { transport: { close(): void } }).transport.close();

  it("a deep read is the same to the last digit with pricing between its positions, and when the pricing's engines die there", async () => {
    // (Enough for a position on a loaded test machine; a process that died costs one wait each time.)
    const { work, eng } = humanWork(8_000, 100_000);
    try {
      const ask = { game: "G", side: "w" as const, moves, level: 1800, top: 1900, plies: [24, 28].map((ply) => ({ ply, best: null })) };
      const price: HumanAsk = { game: "H", side: "b", moves, level: 1500, plies: [21, 23].map((ply) => ({ ply, near: [moves[ply]!], good: [], best: 0.5 })) };
      await work.start("deep");
      const alone = await work.deep(ask, async () => {});
      expect(Object.keys(alone.scores)).toEqual(["24", "28"]);
      let prices: unknown;
      const beside = await work.deep(ask, async () => {
        await work.start("price");
        prices = await work.price(price);
      });
      expect(beside).toEqual(alone);
      // (Every engine dies between two positions: the read goes on with fresh ones, and so does the next pricing.)
      const after = await work.deep(ask, async () => {
        kill(eng.maia);
        kill(eng.judge);
        kill(eng.deep);
      });
      expect(after).toEqual(alone);
      expect(await work.price(price)).toEqual(prices);
      // (Dead while the loop was idle, which starts them again on the next side: priced as ever, charged to nobody.)
      kill(eng.maia);
      kill(eng.judge);
      await new Promise((r) => setTimeout(r, 300));
      await work.start("price");
      expect(await work.price(price)).toEqual(prices);
    } finally {
      work.reset("all");
    }
  }, 120_000);
});
