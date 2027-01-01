// The queue's pops (screens/Queue.tsx): one sound each 70 ms at most, a bot's quieter, by a clock of the test's own. On a busy machine the page
// draws the 99 bots in few frames and plays fewer (front-door.spec.ts counted them there, and failed on CI: Jan 1).
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fillGap, makePops } from "../src/screens/Queue.tsx";

/** Each pop sound played, and when (ms). */
let heard: { name: string; at: number }[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.advanceTimersByTime(1000);
  heard = [];
  vi.stubGlobal("__soundLog", { push: (line: string) => heard.push({ name: line.split(":")[0]!, at: performance.now() }) });
});
afterEach(() => (vi.useRealTimers(), vi.unstubAllGlobals()));
const gaps = () => heard.slice(1).map((h, i) => h.at - heard[i]!.at);

it("99 bots filling the lobby at once: a pop every 70 ms or so until the last is in, all of them the quiet one, over before the match begins", () => {
  const pops = makePops();
  const delays = Array.from({ length: 99 }, (_, i) => pops.pop(`bot-${i}`, true, fillGap(99)));
  expect(delays[0]).toBe(0);
  expect(delays.at(-1)).toBeGreaterThan(1000);
  // (Drawn again, a seat keeps its delay and pops once.)
  expect(pops.pop("bot-50", true, fillGap(99))).toBe(delays[50]);
  vi.advanceTimersByTime(1800);
  expect(new Set(heard.map((h) => h.name))).toEqual(new Set(["popSoft"]));
  expect(heard.length).toBeGreaterThan(10);
  expect(heard.length).toBeLessThan(20);
  expect(Math.min(...gaps())).toBeGreaterThanOrEqual(70);
  expect(Math.max(...gaps())).toBeLessThan(100);
});

it("a page that stands still while they pop plays one for all it missed; a person's pop is the loud one; a screen that's gone plays none", () => {
  const pops = makePops();
  for (let i = 0; i < 99; i++) pops.pop(`bot-${i}`, true, fillGap(99));
  // (Every timer is due by the time the page runs again, and all of them run at that one moment.)
  const clock = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 3000);
  vi.advanceTimersByTime(3000);
  clock.mockRestore();
  expect(heard.map((h) => h.name)).toEqual(["popSoft"]);
  vi.advanceTimersByTime(1000);
  pops.pop("Bo", false, 40);
  vi.advanceTimersByTime(200);
  expect(heard.map((h) => h.name)).toEqual(["popSoft", "pop"]);
  pops.pop("Cy", false, 40);
  pops.stop();
  vi.advanceTimersByTime(1000);
  expect(heard).toHaveLength(2);
});
