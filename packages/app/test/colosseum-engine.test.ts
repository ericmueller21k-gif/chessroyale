import { afterEach, describe, expect, it, vi } from "vitest";
import { START_FEN, legalMoves } from "@chessroyale/chess";
import { floorEngine } from "../src/colosseum/floor-engine.ts";
import { FLOOR } from "../src/colosseum/match.ts";

/** The Colosseum's engine when its worker dies or goes silent in the middle of a search (Dec 31): no error ever comes. */
class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror = null;
  silent = false;
  ended = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(c: string) {
    const say = c === "uci" ? "uciok" : c === "isready" ? "readyok" : c.startsWith("go") ? "bestmove e2e4" : null;
    if (say && !this.silent) setTimeout(() => this.onmessage?.({ data: say }), 10);
  }
  terminate() {
    this.ended = true;
  }
}
const after = async <T>(p: Promise<T>, ms: number): Promise<T> => {
  await vi.advanceTimersByTimeAsync(ms);
  return Promise.race([p, new Promise<never>((_, no) => (setTimeout(() => no(new Error(`no answer in ${ms} ms`)), 0), void vi.advanceTimersByTimeAsync(1)))]);
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the Colosseum's engine", () => {
  it("gone silent: the move asked for is a legal one a moment past its time, a fresh engine plays on, and closing the screen ends them all", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", FakeWorker);
    FakeWorker.made = [];
    const e = (await after(floorEngine(), 200))!;
    expect(await after(e.move(START_FEN, 1800, 500), 200)).toBe("e2e4");
    FakeWorker.made[0]!.silent = true;
    expect(legalMoves(START_FEN)).toContain(await after(e.move(START_FEN, 1800, 500), 500 + FLOOR.lateMs + 10));
    expect(FakeWorker.made[0]!.ended).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    expect(FakeWorker.made).toHaveLength(2);
    expect(await after(e.move(START_FEN, 1800, 500), 200)).toBe("e2e4");
    // Closed as another fresh one is starting: that one is ended too.
    FakeWorker.made[1]!.silent = true;
    await after(e.move(START_FEN, 1800, 500), 500 + FLOOR.lateMs + 10);
    e.close();
    await vi.advanceTimersByTimeAsync(200);
    expect(FakeWorker.made).toHaveLength(3);
    expect(FakeWorker.made.every((w) => w.ended)).toBe(true);
  });
});
