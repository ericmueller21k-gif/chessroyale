import { afterEach, describe, expect, it, vi } from "vitest";
import { RoundProgress } from "../src/progress.ts";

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
});
