// Review probe (branch review/anticheat-judges, never merged): the real serverJudgeAt on the container's one queue.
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


describe("several lobbies' checks at the same instant", () => {
  for (const [n, size] of [[4, 8], [3, 12], [2, 17]] as const)
    for (const extra of [[], all.slice(17, 20)])
      it(`${n} at once, ${size} listed moves, ${extra.length} added: every check is answered`, async () => {
        const t0 = Date.now();
        const asks = Array.from({ length: n }, () => ask(all.slice(0, size), t0, extra));
        await vi.advanceTimersByTimeAsync(40_000);
        console.log(`QUEUE ${n}x${size}+${extra.length}`, JSON.stringify(asks.map((a) => [(a.moves as unknown[] | null)?.length ?? null, a.at])));
        expect(asks.map((a) => a.moves !== null)).toEqual(Array(n).fill(true));
      });
});
