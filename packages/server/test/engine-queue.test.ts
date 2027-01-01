// The judges' requests on the engine container's one queue (the delta review 4 of #1194, M1 and m2; its probes T1 and T2, made tests).
// The container searches one at a time for every lobby (engine/server.mjs `serial`), and engine.ts gives a request 12 s from when it's sent,
// its wait in that queue included. Here the real serverJudgeAt meets a container on vitest's clock that holds both: each search queued
// behind the ones before it, taking the shared fake's time by its nodes (engine-fake.ts searchMs, ContainerQueue). Before the fix, a split
// request's groups went one after another at full nodes (about 7.8 s for 3), so two at once, or an owed audit and the round's own, both ran
// out: a timeout, a 5-minute rest and an owed audit. And the container's skip (Dec 4; the review of #1246, E1): a search whose turn comes
// after its caller's wait (`within`) is answered 503 with no search, here as there.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENGINE_SERVER } from "@chessroyale/core";
import { START_FEN, legalMoves } from "@chessroyale/chess";

const box = vi.hoisted(() => ({ queue: null as null | { free: number; search(at: number, nodes: number, within?: number): number | null }, log: [] as { who: string; end: number; nodes: number }[] }));
vi.mock("@cloudflare/containers", () => ({
  Container: class {},
  getContainer: () => ({
    fetch: async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as { fen: string; moves: string[]; nodes: number; within?: number };
      if (new Set(body.moves).size > 8) return new Response("{}", { status: 400 });
      const end = box.queue!.search(Date.now(), body.nodes, body.within);
      if (end === null) {
        // (Its turn came after its caller's wait: answered 503 then, with no search.)
        await new Promise((r) => setTimeout(r, box.queue!.free - Date.now()));
        return new Response(JSON.stringify({ error: "expired" }), { status: 503 });
      }
      box.log.push({ who: body.moves.join(" "), end, nodes: body.nodes });
      await new Promise((r) => setTimeout(r, end - Date.now()));
      return new Response(JSON.stringify({ moves: body.moves.map((move) => ({ move, expected: 0.5 })) }));
    },
  }),
}));

import { serverJudgeAt } from "../src/engine.ts";
import { ContainerQueue, searchMs } from "./engine-fake.ts";

const env = { ENGINE: {} as never };
/** 20 moves: the anchor and 19 others, 3 groups. */
const all = legalMoves(START_FEN);
/** A request sent now; its answer (or null) and when it came, from `t0`. */
function ask(moves: readonly string[], t0: number, extra: readonly string[] = []) {
  const out = { moves: undefined as unknown, at: 0 };
  void serverJudgeAt(env, START_FEN, moves, 2_000_000, "audit", undefined, undefined, extra).then((x) => {
    out.moves = x;
    out.at = Date.now() - t0;
  });
  return out;
}

beforeEach(() => {
  vi.useFakeTimers();
  box.queue = new ContainerQueue();
  box.log = [];
});
afterEach(() => vi.useRealTimers());

describe("the delta review 4 of #1194: the judges' split requests on the container's one queue", () => {
  it("a split request takes about 4 s of the container: its groups share ENGINE_SERVER.splitSearches searches' nodes", async () => {
    const t0 = Date.now();
    const one = ask(all, t0);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(one.moves).not.toBeNull();
    expect(box.log).toHaveLength(3);
    expect(box.log.reduce((a, s) => a + s.nodes, 0)).toBeCloseTo(2_000_000 * ENGINE_SERVER.splitSearches, -2);
    expect(one.at).toBeCloseTo(3 * searchMs(2_000_000 / 2), -1);
    expect(one.at).toBeLessThan(ENGINE_SERVER.requestMs / 2);
  });

  it("T1: an owed audit of 3 groups and the round's 3-group audit asked 1 s later are both answered in time, nothing between a request's groups", async () => {
    const t0 = Date.now();
    const owed = ask(all, t0);
    await vi.advanceTimersByTimeAsync(1_000);
    const round = ask([...all].reverse(), t0);
    await vi.advanceTimersByTimeAsync(30_000);
    console.log(`T1: owed answered at ${owed.at / 1000} s, the round's audit at ${round.at / 1000} s (asked at 1 s); searches end ${JSON.stringify(box.log.map((s) => (s.end - t0) / 1000))}`);
    expect(owed.moves).not.toBeNull();
    expect(round.moves).not.toBeNull();
    expect(round.at - 1_000).toBeLessThanOrEqual(ENGINE_SERVER.requestMs);
    // (Sent together: the owed audit's three searches, then the round's three.)
    expect(box.log.map((s) => s.who.split(" ")[0])).toEqual([all[0], all[0], all[0], all.at(-1), all.at(-1), all.at(-1)]);
  });

  it("T2: two lobbies' 3-group verdicts at once are both answered; a third behind them runs out (the limit, in engine.md)", async () => {
    const t0 = Date.now();
    const out = [ask(all, t0), ask([...all].reverse(), t0)];
    await vi.advanceTimersByTimeAsync(30_000);
    console.log(`T2: answered at ${out.map((x) => x.at / 1000).join(" and ")} s`);
    for (const x of out) expect(x.moves).not.toBeNull();
    expect(Math.max(...out.map((x) => x.at))).toBeLessThanOrEqual(ENGINE_SERVER.requestMs);
    box.queue = new ContainerQueue();
    const three = [ask(all, Date.now()), ask(all, Date.now()), ask(all, Date.now())];
    await vi.advanceTimersByTimeAsync(30_000);
    expect(three.map((x) => x.moves === null)).toEqual([false, false, true]);
  });

  it("the server's added moves (JUDGES.checkExtra) go last, once the listed are in, at ENGINE_SERVER.extraSearch: two such requests at once are both answered in time; out of time alone, the listed moves' answer stands", async () => {
    const listed = all.slice(0, 15);
    const extra = all.slice(15, 18);
    const t0 = Date.now();
    const two = [ask(listed, t0, extra), ask(listed, t0, extra)];
    await vi.advanceTimersByTimeAsync(30_000);
    // (The first's added search finds the second's listed moves on the queue past its ENGINE_SERVER.extraMs: it goes without.)
    expect(box.log.map((s) => s.nodes)).toEqual([1_500_000, 1_500_000, 1_500_000, 1_500_000, 500_000]);
    expect(two.map((x) => (x.moves as unknown[]).length)).toEqual([15, 18]);
    expect(Math.max(...two.map((x) => x.at))).toBeLessThanOrEqual(ENGINE_SERVER.requestMs);
    // (The queue busy so long that only the listed moves are in time.)
    box.queue = new ContainerQueue();
    box.queue.search(Date.now(), 6_000_000);
    const late = ask(listed, Date.now(), extra);
    await vi.advanceTimersByTimeAsync(30_000);
    expect((late.moves as unknown[]).length).toBe(15);
  });

  for (const [n, size] of [[4, 8], [3, 12], [2, 17]] as const)
    it(`${n} lobbies' checks of ${size} moves at the same instant are all answered, with added moves as without`, async () => {
      for (const extra of [[], all.slice(17, 20)]) {
        box.queue = new ContainerQueue();
        const t0 = Date.now();
        const asks = Array.from({ length: n }, () => ask(all.slice(0, size), t0, extra));
        await vi.advanceTimersByTimeAsync(40_000);
        expect(asks.map((a) => a.moves !== null)).toEqual(Array(n).fill(true));
        expect(Math.max(...asks.map((a) => a.at))).toBeLessThanOrEqual(ENGINE_SERVER.requestMs);
      }
    });

  it("the review of #1246, E1: a request whose turn comes after its 12 s takes none of the queue, so the one behind it is answered as if it weren't there", async () => {
    const t0 = Date.now();
    // Four 3-group verdicts at once: the third's groups all start in time and run past its 12 s; the fourth's turn comes after its 12 s.
    const four = [ask(all, t0), ask(all, t0), ask(all, t0), ask(all, t0)];
    await vi.advanceTimersByTimeAsync(12_500);
    const late = ask(all, t0);
    await vi.advanceTimersByTimeAsync(30_000);
    expect([...four, late].map((x) => x.moves === null)).toEqual([false, false, true, true, false]);
    expect(box.log).toHaveLength(4 * 3);
    // (Searched at once, as the queue was free at 12.15 s: about 4 s. Had the fourth's groups run, about 7.75 s.)
    expect(late.at - 12_500).toBeCloseTo(3 * searchMs(2_000_000 / 2), -1);
  });
});
