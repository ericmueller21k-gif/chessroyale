import { describe, expect, it } from "vitest";
import { JUDGES } from "@chessroyale/core";
import { pairMatch } from "./probe-harness.ts";

/**
 * Review of #1194, M1. engine.md and the PR: "the late answer can still settle it first by matching". When the engine server can't
 * take the lone check (the day's budget spent: serverScoreAt returns null at once, before any fetch; or no engine server at all), the
 * late answer gets no such chance: the match is unvouched the moment the grace ends, so it pays as a solo game and builds no fair-play
 * case for anyone in it (lobby-do.ts writeResult). Before #1194 an honest late answer cost nothing.
 */
describe("probe: a late honest answer when the engine server can't take the lone check", () => {
  it("the day's budget spent (the server refuses at once): the partner's answer 300 ms after the grace still settles the job, nothing unvouched", async () => {
    const L = pairMatch();
    L.pickWorst();
    await L.answer("p1");
    L.advance(JUDGES.graceMs + 50);
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["lone"]);
    // takeBudget false: serverScoreAt's null comes back within a D1 round trip.
    L.serve("none");
    L.advance(300);
    await L.answer("p2");
    for (let i = 0; i < 5 && L.serverAsks.length; i++) L.serve();
    expect(L.core.record.unvouched, "an honest partner 1.3 s late unvouches the whole match").toBeUndefined();
  });

  it("no engine server: the partner's answer 300 ms after the grace (1.3 s in all, well inside the 15 s timeout) still settles it", async () => {
    const L = pairMatch({ server: false });
    L.pickWorst();
    await L.answer("p1");
    L.advance(JUDGES.graceMs + 300);
    await L.answer("p2");
    expect(L.core.record.unvouched, "an honest partner 1.3 s late unvouches the whole match").toBeUndefined();
  });
});
