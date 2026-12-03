import { describe, expect, it } from "vitest";
import { timerColor, timerFrac, timerKeyframes, timerLeft, timerNextChange, type TimerTimes } from "../src/components/Countdown.tsx";

/**
 * The move clock's bar (Countdown.tsx, TimerBar; Dec 3, perf-battle-1): its shrink is one animation from keyframes and it renders only
 * when its seconds, color or ticking change. Both must draw what the old bar drew every frame: the length `timerFrac(t)` at every
 * moment, and the words and color of `t` as soon as they change.
 */

/** The animation's value at `t`, as the browser's linear interpolation between keyframes gives it. */
function animated(now: number, c: TimerTimes, t: number): number {
  const k = timerKeyframes(now, c);
  if (!k) return timerFrac(t, c);
  const x = Math.min(1, Math.max(0, (t - now) / k.duration));
  const v = k.frames.map((f) => ({ o: f.offset, s: Number(/scaleX\(([^)]+)\)/.exec(f.transform)![1]) }));
  for (let i = 1; i < v.length; i++) {
    const [a, b] = [v[i - 1]!, v[i]!];
    if (x <= b.o) return b.o === a.o ? b.s : a.s + ((b.s - a.s) * (x - a.o)) / (b.o - a.o);
  }
  return v.at(-1)!.s;
}

const T0 = 1_700_000_000_000;
const cases: [string, number, TimerTimes][] = [
  ["a running clock", T0, { startsAt: T0 - 5000, deadline: T0 + 25_000, total: 30_000 }],
  ["one that starts in 2 s (a reveal before it)", T0, { startsAt: T0 + 2000, deadline: T0 + 32_000, total: 30_000 }],
  ["extra time past its total (the full bar's cap)", T0, { startsAt: T0 - 1000, deadline: T0 + 40_000, total: 30_000 }],
  ["frozen now by the God King's strike", T0, { startsAt: T0 - 9000, deadline: T0 + 26_000, total: 30_000, frozen: { at: T0 - 500, until: T0 + 4500 } }],
  ["a freeze that starts later", T0, { startsAt: T0 - 9000, deadline: T0 + 26_000, total: 30_000, frozen: { at: T0 + 3000, until: T0 + 8000 } }],
  ["a short vote", T0, { startsAt: T0, deadline: T0 + 8000, total: 8000 }],
];

describe("the move clock's bar", () => {
  it.each(cases)("%s: the animation's length is the clock's at every moment", (_, now, c) => {
    for (let t = now; t <= c.deadline + 500; t += 37) expect(animated(now, c, t)).toBeCloseTo(timerFrac(t, c), 6);
  });

  it.each(cases)("%s: it renders again exactly when its seconds, color or ticking change", (_, now, c) => {
    const key = (t: number) => `${Math.ceil(timerLeft(t, c) / 1000)}|${timerColor(timerFrac(t, c))}|${t >= c.startsAt}`;
    let t = now;
    let renders = 0;
    while (true) {
      const next = timerNextChange(t, c);
      // (Nothing changes between the two: every ms checked.)
      const until = Math.min(next, c.deadline + 2000);
      for (let u = t; u < until; u++) expect(key(u)).toBe(key(t));
      if (next === Infinity) break;
      expect(key(next)).not.toBe(key(t));
      t = next;
      renders++;
    }
    // (Far fewer than a frame each: a 30 s clock's seconds and 135 steps of color.)
    expect(renders).toBeLessThan(200);
  });
});
