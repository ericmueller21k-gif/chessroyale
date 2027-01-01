// Review probe: honest players on a page from before a deploy, on a day whose checks are spent (never merged).
import { describe, expect, it } from "vitest";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { ringMatch } from "./judges-ring.ts";

/** A whole honest match (at most 30 min on its clock), the engine server refusing every check: who pays as a solo game, and who scored it. */
async function match(k: number, build: (id: string) => string | undefined, seed: number) {
  const L = ringMatch({ k, timed: true, replay: true, judgeSeed: seed, build } as never);
  let jobs = 0;
  const until = L.now + 30 * 60_000;
  while (L.now < until && L.core.record.phase !== "results") {
    jobs += (await L.playOn(500)).length;
    L.serve("refused");
  }
  const r = L.core.record;
  return { jobs, solo: Object.keys(r.unaudited ?? {}).length, unvouched: !!r.unvouched, queued: L.replays.length, over: r.phase === "results" };
}

describe("F: an older page on a spent day", () => {
  for (const k of [2, 6])
    it(`${k} honest devices: what each is paid`, { timeout: 100_000 }, async () => {
      for (const [name, build] of [["this build", () => duelJudgeVersion()], ["older page", () => undefined], ["half older", (id: string) => (Number(id.slice(1)) % 2 ? undefined : duelJudgeVersion())]] as const)
        for (const seed of [3, 4, 5]) console.log("F", k, name, JSON.stringify(await match(k, build, seed)));
      expect(true).toBe(true);
    });
});
