import { expect, it, vi } from "vitest";
import { SquadsClient } from "../src/squads.ts";

/** This device's two engines: the first never answers, the second always does. */
const asked = vi.hoisted(() => ({ silent: 0, well: 0 }));
vi.mock("../src/engine.ts", async (orig) => {
  const pool = [{ topMovesAt: () => (asked.silent++, new Promise(() => {})) }, { topMovesAt: async () => (asked.well++, [{ move: "e2e4", expected: 0.5 }]) }];
  return { ...(await orig<typeof import("../src/engine.ts")>()), enginePool: async () => pool };
});

it("an engine gone silent keeps only its own job of the bots' work: the others answer the rest, and every job after it (Dec 31)", async () => {
  const c = new SquadsClient("ABCDE");
  const sent: { t: string; id: string }[] = [];
  (c as any).link.ws = { readyState: WebSocket.OPEN, send: (t: string) => sent.push(JSON.parse(t)) };
  const give = async (...ids: string[]) => {
    (c as any).onMessage({ now: Date.now(), t: "botWork", jobs: ids.map((id) => ({ id, fen: "", n: 5, nodes: 1 })) });
    await new Promise((r) => setTimeout(r, 20));
  };
  await give("a", "b", "c");
  expect(sent.map((x) => x.id)).toEqual(["b", "c"]);
  await give("d");
  await give("e", "f");
  expect(sent.map((x) => x.id)).toEqual(["b", "c", "d", "e", "f"]);
  expect(asked).toEqual({ silent: 1, well: 5 });
});
