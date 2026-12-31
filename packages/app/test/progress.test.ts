import { afterEach, describe, expect, it, vi } from "vitest";
import { MARK_STEP_MS, RoundProgress } from "../src/progress.ts";

describe("who has moved this round (progress.ts)", () => {
  afterEach(() => void vi.useRealTimers());

  it("back in a round already under way: the bots past their time are done at once, the rest at their own time (Dec 22: the count began again at 0)", () => {
    vi.useFakeTimers();
    const p = new RoundProgress(() => {});
    p.start({ a: 2_000, b: 9_000, c: 12_000 }, -10_000);
    expect([...p.done]).toEqual(["a", "b"]);
    vi.advanceTimersByTime(1_900);
    expect(p.done.has("c")).toBe(false);
    vi.advanceTimersByTime(200);
    expect(p.done.has("c")).toBe(true);
    // A round about to begin: nobody yet, each from the clock's start.
    p.start({ a: 2_000 }, 3_000);
    vi.advanceTimersByTime(4_900);
    expect(p.done.size).toBe(0);
    vi.advanceTimersByTime(200);
    expect(p.done.size).toBe(1);
  });

  it("a turn's end lights up 99 marks in a few redraws, everyone done in time (Dec 31: each mark redrew the whole match, about 100 times in 0.9 s)", async () => {
    vi.useFakeTimers();
    let drawn = 0;
    const p = new RoundProgress(() => void drawn++);
    const ids = Array.from({ length: 99 }, (_, i) => `p${i}`);
    const all = p.finishAll(ids, 900);
    vi.advanceTimersByTime(500);
    expect(p.done.size).toBeGreaterThan(20);
    expect(p.done.size).toBeLessThan(75);
    vi.advanceTimersByTime(460);
    await all;
    expect(p.done.size).toBe(99);
    expect(drawn).toBeLessThanOrEqual(Math.ceil(900 / MARK_STEP_MS));
  });

  it("the reveal on (rest): the marks still to come are made at once, and nothing is redrawn for them", () => {
    vi.useFakeTimers();
    let drawn = 0;
    const p = new RoundProgress(() => void drawn++);
    void p.finishAll(["a", "b", "c"], 900);
    p.rest();
    expect(p.done.size).toBe(3);
    vi.advanceTimersByTime(2_000);
    expect(drawn).toBe(0);
  });
});
