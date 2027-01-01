import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BENCH, RANKED_1V1 } from "@chessroyale/core";
import { Recorder, isTakeback, longer, quantile, readFile, summarize, type MoveTime, type Run } from "../src/bench/record.ts";

const T = 1_000_000;
const at = (ply: number, ms: number, more: Partial<MoveTime> = {}): MoveTime => ({ ply, ms, clock: 300_000, touch: ms - 400, touches: 1, pre: false, away: 0, aways: 0, drag: false, line: null, ...more });
const run = (mine: MoveTime[], moves: string[] = [], sans: string[] = []): Run => ({ kind: "own", you: "w", control: "blitz-rapid", bot: 1500, moves, sans, times: [], mine, events: [] });

describe("the bench's recorder", () => {
  it("keeps the first touch of the turn, and counts only this turn's", () => {
    const r = new Recorder();
    r.touch(T - 900);
    r.touch(T + 2_000);
    r.touch(T + 2_600);
    r.move({ ply: 4, turnAt: T, ms: 3_000, clock: 250_000 }, 300);
    expect(r.mine[0]).toEqual({ ply: 4, ms: 3_000, clock: 250_000, touch: 2_000, touches: 2, pre: false, away: 0, aways: 0, drag: false, line: null });
    r.touch(T + 9_000);
    r.move({ ply: 6, turnAt: T + 8_000, ms: 1_500, clock: 249_000 }, 300);
    expect(r.mine[1]).toMatchObject({ touch: 1_000, touches: 1 });
  });

  it("a press let go far from where it went down is a drag, a slip within a tap isn't", () => {
    const r = new Recorder();
    for (const [x, drag] of [[60, true], [6, false]] as const) {
      r.touch(T + 500, 0, 0);
      r.lift(x, 0);
      expect(r.move({ ply: 2, turnAt: T, ms: 1_000, clock: 1 }, 300).drag).toBe(drag);
    }
  });

  it("a premove has no touch in its turn and comes at once; a slow move with none isn't one", () => {
    const r = new Recorder();
    r.touch(T - 900);
    r.move({ ply: 2, turnAt: T, ms: 20, clock: 1 }, 300);
    r.move({ ply: 4, turnAt: T + 5_000, ms: 4_000, clock: 1 }, 300);
    expect(r.mine.map((m) => [m.pre, m.touch])).toEqual([[true, null], [false, null]]);
  });

  it("the page left: its time within the turn only, a hide and a blur together once, and one that began before the turn", () => {
    const r = new Recorder();
    r.leave(T - 500);
    r.back(T + 1_000);
    r.leave(T + 2_000);
    r.leave(T + 2_010);
    r.back(T + 5_000);
    r.move({ ply: 2, turnAt: T, ms: 6_000, clock: 1 }, 300);
    expect(r.mine[0]).toMatchObject({ away: 4_000, aways: 1 });
    // Left as the move is made, and still away as the next turn goes by.
    r.leave(T + 7_000);
    r.move({ ply: 4, turnAt: T + 6_500, ms: 1_500, clock: 1 }, 300);
    r.move({ ply: 6, turnAt: T + 9_000, ms: 1_000, clock: 1 }, 300);
    expect(r.mine.slice(1).map((m) => [m.away, m.aways])).toEqual([[1_000, 1], [1_000, 0]]);
  });
});

describe("the bench's numbers", () => {
  it("reads from the ply asked on, premoves left out", () => {
    const s = summarize([run([at(2, 60_000), at(12, 1_000), at(14, 3_000, { away: 500 }), at(16, 5_000), at(18, 10, { pre: true, touch: null, touches: 0 })])], 12);
    expect(s).toMatchObject({ n: 3, premoves: 1, middle: 3, quick: 1 / 3, left: 1 / 3, hand: 0.4, takebacks: 0 });
    expect(s.touch).toBeCloseTo(2.6);
    expect(s.spread).toBeCloseTo((4.6 - 1.4) / 3);
  });

  it("nothing to read gives no number, never a zero", () => {
    const s = summarize([], 12);
    expect([s.n, s.middle, s.quick, s.spread, s.takeback]).toEqual([0, NaN, NaN, NaN, NaN]);
  });

  it("taking back: a capture on the square just captured on", () => {
    const g = { moves: ["e4d5", "d8d5", "b1c3", "d5d2", "e1d2"], sans: ["exd5", "Qxd5", "Nc3", "Qxd2+", "Kxd2"] };
    expect([0, 1, 2, 3, 4].map((p) => isTakeback(g, p))).toEqual([false, true, false, false, true]);
  });

  it("how often one list is longer than the other, and a share of the way up a list", () => {
    expect(longer([5, 6], [1, 2])).toBe(1);
    expect(longer([1, 2], [1, 2])).toBe(0.5);
    expect(longer([], [1])).toBeNaN();
    expect(quantile([4, 1, 3, 2], 0.5)).toBe(2.5);
  });

  it("a file sent back is read; anything else isn't", () => {
    const f = { v: 1, first: "own", device: "mouse", second: "device", level: "Over 1800", runs: { own: [run([at(12, 1_000)])], copy: [] } };
    expect(readFile(JSON.stringify(f))?.runs.own[0]!.mine).toHaveLength(1);
    for (const bad of ["", "{}", "[]", "null", JSON.stringify({ ...f, v: 2 }), JSON.stringify({ ...f, runs: { own: [{ moves: [] }], copy: [] } })]) expect(readFile(bad), bad).toBeNull();
  });

  it("its settings fit together", () => {
    expect(RANKED_1V1.controls.map((c) => c.id)).toContain(BENCH.control);
    expect(BENCH.moves).toBeGreaterThan(BENCH.atLeast);
    // (A game just long enough to be kept still has moves to read.)
    expect(BENCH.atLeast * 2).toBeGreaterThan(BENCH.fromPly + 10);
  });
});

describe("the bench's bot trades when it's even", () => {
  const trade = async (fen: string) => (await import("../src/bench/bench-duel.ts")).evenTrade(fen, () => 0);
  it("takes a piece worth the same that can be taken back, and nothing else", async () => {
    // Knight for knight on c6, taken back by the pawns.
    expect(await trade("r1bqkbnr/pppp1ppp/2n5/4N3/8/8/PPPPPPPP/RNBQKB1R w KQkq - 0 1")).toBe("e5c6");
    // Nothing would take back: a free piece is the engine's business. And a queen for a guarded pawn is no trade.
    expect(await trade("4k3/8/2n5/4N3/8/8/8/4K3 w - - 0 1")).toBeNull();
    expect(await trade("4k3/2p5/3p4/8/8/8/3Q4/4K3 w - - 0 1")).toBeNull();
  });
});

describe("the bench's game", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ now: T });
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("offline")));
    (await import("../src/i18n/index.ts")).loadAllWords();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("starts at its time control with no vote, on the side asked for, and keeps your moves but never the bot's", async () => {
    const { BenchDuel } = await import("../src/bench/bench-duel.ts");
    const d = new BenchDuel("copy", 1500, "w");
    await vi.advanceTimersByTimeAsync(RANKED_1V1.versusMs + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs + 200);
    expect(d.snapshot()).toMatchObject({ phase: "play", you: "w", bot: true, control: BENCH.control, clock: { baseSeconds: 300, incrementSeconds: 3 } });
    await vi.advanceTimersByTimeAsync(2_000);
    d.move("e2e5");
    expect(d.run().mine, "a move that can't be played isn't one").toEqual([]);
    d.move("e2e4");
    d.move("d2d4");
    d.note("check", { right: true });
    const r = d.run();
    expect(r.moves).toEqual(["e2e4"]);
    expect(r.mine).toHaveLength(1);
    expect(r.mine[0]!.ms).toBe(r.times[0]);
    expect(r.mine[0]!.ms).toBeGreaterThanOrEqual(2_000);
    expect(r.events).toMatchObject([{ kind: "check", ply: 1, data: { right: true } }]);
    expect(r).toMatchObject({ kind: "copy", you: "w", bot: 1500 });
    expect(r.mine[0]!.line, "the server didn't answer").toBeNull();
    d.dispose();
  });
});
