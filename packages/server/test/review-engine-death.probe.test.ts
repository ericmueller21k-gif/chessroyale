/// <reference path="../../../scripts/residents/ws.d.ts" />
import { describe, expect, it } from "vitest";
import type { JudgeWorld } from "../../../scripts/residents/judge.ts";
import { EngineStart, humanPass, humanWork, type HumanWork } from "../../../scripts/residents/human.ts";

const moves = "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6a5 b3c2 c7c5 d2d4 d8c7 b1d2 c5d4 c3d4 a5c6 d2b3 a6a5 c1e3 a5a4 b3d2 c8d7".split(" ");
const world: JudgeWorld = { stopping: () => false, error: () => {}, log: () => {}, paused: () => {} };
const side = { game: "H", side: "b", moves, level: 1500, plies: [21, 23].map((ply) => ({ ply, near: [moves[ply]!], good: [], best: 0.5 })) };
const deepSide = { game: "G", side: "w", moves, level: 1800, plies: [24, 28].map((ply) => ({ ply, best: null })) };
function server(human: object[], deep: object[]) {
  const posts: string[] = [];
  const request = async (method: string, path: string, o: { body?: { game: string; failed?: boolean } } = {}) => {
    if (method === "POST") return posts.push(`${path.split("/").pop()} ${o.body!.game} ${o.body!.failed ? "failed" : "read"}`), { status: 200, body: { ok: true } };
    return { status: 200, body: { sides: path.includes("/human?") ? human : deep } };
  };
  return { api: { request } as never, posts };
}
const kill = (e: unknown) => (e as { transport: { close(): void } }).transport.close();

describe("probe: an engine's process that dies is ours, not the side's", () => {
  it("the full network dies between two positions of a read", async () => {
    const { work, eng } = humanWork(8_000, 100_000);
    try {
      const { api, posts } = server([], [deepSide]);
      const w: HumanWork = { ...work, deep: (ask) => work.deep(ask, async () => kill(eng.deep)) };
      await humanPass(api, world, w, new Map());
      expect(posts).toEqual(["deep G read"]);
    } finally { work.reset("all"); }
  }, 90_000);

  it("Maia died while the loop was idle: the next side priced", async () => {
    const { work, eng } = humanWork(8_000, 100_000);
    try {
      await work.start("price");
      kill(eng.maia);
      await new Promise((r) => setTimeout(r, 500));
      const { api, posts } = server([side], []);
      await humanPass(api, world, work, new Map());
      expect(posts).toEqual(["human H read"]);
    } finally { work.reset("all"); }
  }, 90_000);

  it("an engine that won't start leaves the side free to be asked again (as the comment on EngineStart says)", async () => {
    const { work } = humanWork();
    const { api } = server([side], []);
    const tried = new Map<string, number>();
    await expect(humanPass(api, world, { ...work, start: async () => { throw new EngineStart("the judge"); } }, tried)).rejects.toThrow("the judge");
    expect([...tried.keys()]).toEqual([]);
  });
});
