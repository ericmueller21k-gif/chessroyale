import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEVICE_ENGINES } from "@chessroyale/core";

/**
 * This device's engines, where one of them never starts (the crash hunt, Dec 23: a phone short of memory; the director: "check whether
 * anything else waits on a second engine with no limit"): a battle starts on the ones that did, and the loading step doesn't wait for it.
 */
class FakeWorker {
  static made: FakeWorker[] = [];
  /** Which workers never answer, by the order they're made. */
  static dead = new Set<number>();
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror = null;
  ended = false;
  private readonly n = FakeWorker.made.push(this) - 1;
  postMessage(c: string) {
    const say = c === "uci" ? "uciok" : c === "isready" ? "readyok" : null;
    if (say && !FakeWorker.dead.has(this.n)) setTimeout(() => this.onmessage?.({ data: say }), 10);
  }
  terminate() {
    this.ended = true;
  }
}

/** The engines' module, fresh, on a device with `cores`. */
async function engines(dead: number[], cores = 4) {
  FakeWorker.made = [];
  FakeWorker.dead = new Set(dead);
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("navigator", { hardwareConcurrency: cores });
  vi.resetModules();
  return import("../src/engine.ts");
}
/** What `p` came to within `ms`, or "waiting". */
async function within<T>(p: Promise<T>, ms: number): Promise<T | "waiting"> {
  let got: T | "waiting" = "waiting";
  void p.then((v) => (got = v));
  await vi.advanceTimersByTimeAsync(ms);
  return got;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the engine pool", () => {
  it("every engine, as soon as they've all started", async () => {
    const { enginePool } = await engines([]);
    expect(await within(enginePool(), 100)).toHaveLength(3);
  });

  it.each([[[1]], [[0]], [[0, 2]]])("engines %j never start: the others, startLateMs after the first did, and those are ended", async (dead) => {
    const { enginePool } = await engines(dead);
    expect(await within(enginePool(), DEVICE_ENGINES.startLateMs - 100)).toBe("waiting");
    expect(await within(enginePool(), 300)).toHaveLength(3 - dead.length);
    expect(FakeWorker.made.map((w) => w.ended)).toEqual([0, 1, 2].map((i) => dead.includes(i)));
  });
});

describe("a battle's loading step beside an engine of its own that never started (Wrangler's scout's)", () => {
  it("pauses the others once startLateMs is up, never waiting for it forever", async () => {
    const { enginePool, ownEngine, pauseEngines } = await engines([3]);
    await within(enginePool(), 100);
    void ownEngine();
    const paused = pauseEngines(new Promise(() => undefined)).then(() => "paused");
    expect(await within(paused, DEVICE_ENGINES.startLateMs + 100)).toBe("paused");
    expect(FakeWorker.made.slice(0, 3).every((w) => w.ended)).toBe(true);
  });
});
