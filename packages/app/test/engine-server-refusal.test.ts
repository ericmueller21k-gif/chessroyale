import { afterEach, describe, expect, it, vi } from "vitest";
import type { UciEngine } from "@chessroyale/chess";
import { warmEngineServer, withServerRecheck } from "../src/engine.ts";

/** The review of #610, m5: a refusal from the engine server (401, 429, 404) holds for the rest of the game; a new game asks again. */
describe("the engine server's refusals", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("after a 401 or 429 the device re-checks for the rest of the game, asking nothing more; a new game asks again", async () => {
    const device = { scoreMovesAt: vi.fn(async () => [{ move: "e2e4", expected: 0.5 }]) } as unknown as UciEngine;
    const engine = withServerRecheck(device);
    for (const status of [429, 401]) {
      const calls: string[] = [];
      vi.stubGlobal("fetch", async (url: string) => (calls.push(url), new Response("{}", { status })));
      warmEngineServer();
      await new Promise((r) => setTimeout(r, 0));
      // The game's ping was refused: no score call at all.
      expect(await engine.scoreMovesAt("fen", ["e2e4"], 1000)).toEqual([{ move: "e2e4", expected: 0.5 }]);
      expect(calls).toEqual(["/api/engine/ping"]);
      // A new game whose ping is answered asks; the first refusal ends the asking for that game.
      vi.stubGlobal("fetch", async (url: string) => (calls.push(url), new Response("{}", { status: url.endsWith("ping") ? 200 : status })));
      warmEngineServer();
      await new Promise((r) => setTimeout(r, 0));
      await engine.scoreMovesAt("fen", ["e2e4"], 1000);
      await engine.scoreMovesAt("fen", ["e2e4"], 1000);
      expect(calls).toEqual(["/api/engine/ping", "/api/engine/ping", "/api/engine/score"]);
    }
  });

  it("a server that has gone silent costs two long waits a game, not one at every close call; a new game asks again", async () => {
    vi.useFakeTimers();
    const own = [{ move: "e2e4", expected: 0.5 }];
    const device = { scoreMovesAt: vi.fn(async () => own) } as unknown as UciEngine;
    const engine = withServerRecheck(device);
    let asked = 0;
    // The ping is answered; a score call never is, until the device gives up on it.
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      if (url.endsWith("ping")) return Promise.resolve(new Response("{}", { status: 200 }));
      asked++;
      return new Promise((_, no) => init.signal!.addEventListener("abort", () => no(new Error("aborted"))));
    });
    /** One close call: how long it waited, in ms. */
    const wait = async () => {
      const from = Date.now();
      let took = -1;
      const call = engine.scoreMovesAt("fen", ["e2e4"], 1000).then((r) => (expect(r).toEqual(own), (took = Date.now() - from)));
      await vi.advanceTimersByTimeAsync(20_000);
      await call;
      return took;
    };
    warmEngineServer();
    await vi.advanceTimersByTimeAsync(0);
    expect([await wait(), await wait(), await wait(), await wait()]).toEqual([9000, 9000, 0, 0]);
    expect(asked).toBe(2);
    warmEngineServer();
    await vi.advanceTimersByTimeAsync(0);
    expect(await wait()).toBe(9000);
    expect(asked).toBe(3);
  });

  it("a dropped connection isn't a silent server: the device keeps asking", async () => {
    const device = { scoreMovesAt: vi.fn(async () => []) } as unknown as UciEngine;
    const engine = withServerRecheck(device);
    let asked = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("ping")) return new Response("{}", { status: 200 });
      asked++;
      throw new TypeError("Failed to fetch");
    });
    warmEngineServer();
    await new Promise((r) => setTimeout(r, 0));
    for (let i = 0; i < 4; i++) await engine.scoreMovesAt("fen", ["e2e4"], 1000);
    expect(asked).toBe(4);
  });
});
