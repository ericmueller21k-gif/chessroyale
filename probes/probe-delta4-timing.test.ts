// Delta review 4 of #1194: the judges' requests in groups on the real (serial) container, timed. Copy to packages/server/test/ and run
// with vitest. The container answers one search at a time (engine/server.mjs `serial`): here each search takes 0.1 s plus 2.5 s per 2M
// nodes (engine-container.yml's measure). serverJudgeAt is the code under test; the clock is vitest's fake one.
import { afterEach, describe, expect, it, vi } from "vitest";
import { START_FEN, legalMoves } from "@chessroyale/chess";

const box = vi.hoisted(() => ({ free: 0, log: [] as { start: number; end: number; moves: number }[] }));
vi.mock("@cloudflare/containers", () => ({
  Container: class {},
  getContainer: () => ({
    fetch: async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as { moves: string[]; nodes: number };
      if (new Set(body.moves).size > 8) return new Response("{}", { status: 400 });
      const start = Math.max(Date.now(), box.free);
      const end = start + 100 + (2500 * body.nodes) / 2_000_000;
      box.free = end;
      box.log.push({ start, end, moves: body.moves.length });
      await new Promise((r) => setTimeout(r, end - Date.now()));
      return new Response(JSON.stringify({ moves: body.moves.map((move) => ({ move, expected: 0.5 })) }));
    },
  }),
}));

import { serverJudgeAt } from "../src/engine.ts";

afterEach(() => vi.useRealTimers());

describe("delta review 4 of #1194: the judges' groups against the container's queue", () => {
  it("T1: an owed audit of 3 groups (sent as the round locks, at full nodes: N3) and that round's 3-group audit asked 1 s later: the round's audit is answered", async () => {
    vi.useFakeTimers();
    box.free = 0;
    box.log = [];
    const all = legalMoves(START_FEN); // 20 moves: the anchor and 19 others, 3 groups
    const t0 = Date.now();
    let owed: unknown = "pending";
    let round: unknown = "pending";
    void serverJudgeAt({ ENGINE: {} as never }, START_FEN, all, 2_000_000, "audit").then((x) => (owed = x));
    await vi.advanceTimersByTimeAsync(1_000);
    const asked = Date.now();
    void serverJudgeAt({ ENGINE: {} as never }, START_FEN, all, 2_000_000, "audit").then((x) => (round = x));
    await vi.advanceTimersByTimeAsync(30_000);
    console.log(`T1: searches ${JSON.stringify(box.log.map((s) => [(s.start - t0) / 1000, (s.end - t0) / 1000]))}; owed ${owed ? "answered" : "null"}, the round's audit ${round ? "answered" : "null (its 12 s ran out: the lobby rests 5 minutes and owes it)"}, asked at ${(asked - t0) / 1000} s`);
    expect(owed).not.toBeNull();
    expect(round).not.toBeNull();
  });

  it("T2: two lobbies' 3-group verdicts at once on the one container: both answered within 12 s", async () => {
    vi.useFakeTimers();
    box.free = 0;
    box.log = [];
    const all = legalMoves(START_FEN);
    const out: unknown[] = ["pending", "pending"];
    void serverJudgeAt({ ENGINE: {} as never }, START_FEN, all, 2_000_000, "match").then((x) => (out[0] = x));
    void serverJudgeAt({ ENGINE: {} as never }, START_FEN, all, 2_000_000, "match").then((x) => (out[1] = x));
    await vi.advanceTimersByTimeAsync(30_000);
    console.log(`T2: ${out.map((x) => (x ? "answered" : "null")).join(", ")}; searches end at ${JSON.stringify(box.log.map((s) => s.end / 1000 - box.log[0]!.start / 1000))}`);
    expect(out.every((x) => x)).toBe(true);
  });
});
