import { describe, expect, it } from "vitest";
import { START_FEN } from "@chessroyale/chess";
import { NetMatch } from "../src/net.ts";

// The 50 v 50's votes during the game and Extra time in the online app (the review of #1186): a cut player can't vote (S1), "X is on
// extra time" goes once they've moved or the turn locks (S2), and a vote during the game comes as its own message (S3).

const standing = (id: string, name: string, team: "w" | "b", out = false) => ({ id, name, team, out, points: 0, stageScore: 0, avg: 0, bankMs: 60_000, avgThinkMs: 0, rating: null, powerUps: 0, powerUpsUsed: 0, practice: false, isBot: false, placement: null });
const board = { id: 0, fen: START_FEN, lastMove: null, openingName: "", generation: 0, ply: 0, recent: [], recentFrom: START_FEN, history: [] };

function app(standings: ReturnType<typeof standing>[]) {
  const m = new NetMatch("TEST", "Ann", async () => []);
  const tell = (msg: object) => (m as unknown as { onMessage(x: object): void }).onMessage({ now: Date.now(), ...msg });
  tell({ t: "welcome", playerId: "me", token: "t", code: "TEST" });
  return { m, tell, standings };
}

/** A vote during the game, open, with `standings`. */
function midVote(standings: ReturnType<typeof standing>[]) {
  const now = Date.now();
  return { t: "midVote", vote: { key: "mv-restart-1", index: 0, id: "restart", count: 1, startsAt: now, until: now + 10_000, votes: [], result: null, fen: START_FEN }, standings };
}

describe("the 50 v 50's votes during the game online (the review of #1186)", () => {
  it("S3: a vote during the game comes as its own message, `midVote`, and the app shows it", () => {
    const { m, tell } = app([]);
    tell(midVote([standing("me", "Ann", "w"), standing("p2", "Bo", "b")]));
    expect(m.phase).toMatchObject({ kind: "vote", vote: { id: "restart", fen: START_FEN } });
  });

  it("S1: a cut player's tap doesn't vote, even on their own screen; a player still in's does", () => {
    const cut = app([]);
    cut.tell(midVote([standing("me", "Ann", "w", true), standing("p2", "Bo", "b")]));
    cut.m.castVote(2);
    expect(cut.m.phase.kind === "vote" && cut.m.phase.vote.votes).toEqual([]);
    const still = app([]);
    still.tell(midVote([standing("me", "Ann", "w"), standing("p2", "Bo", "b")]));
    still.m.castVote(2);
    expect(still.m.phase.kind === "vote" && still.m.phase.vote.votes.map((v) => [v.playerId, v.option])).toEqual([["me", 2]]);
  });

  it("S2: \"Bo is on extra time\" goes once Bo has moved, or the turn locks", () => {
    const { m, tell } = app([]);
    const now = Date.now();
    const standings = [standing("me", "Ann", "w"), standing("p2", "Bo", "b"), standing("p3", "Cy", "b")];
    tell({ t: "round", key: "k1", stage: 1, round: 0, startsAt: now, deadline: now + 15_000, board, standings, cutoff: null, alive: true, botsDoneIn: {}, slots: [], watching: true, moveClock: 15, increment: 0 });
    expect(m.phase.kind).toBe("watching");
    tell({ t: "extraTime", key: "k1", playerId: "p2", until: now + 45_000, left: 1 });
    tell({ t: "extraTime", key: "k1", playerId: "p3", until: now + 40_000, left: 1 });
    expect(m.extraWait).toMatchObject({ playerId: "p2", name: "Bo" });
    // Bo moves: Cy is still on hers.
    tell({ t: "moved", key: "k1", playerId: "p2" });
    expect(m.extraWait).toMatchObject({ playerId: "p3", name: "Cy" });
    tell({ t: "locked", key: "k1" });
    expect(m.extraWait).toBeNull();
    // (A new turn starts with nobody on it.)
    tell({ t: "round", key: "k2", stage: 1, round: 1, startsAt: now, deadline: now + 15_000, board, standings, cutoff: null, alive: true, botsDoneIn: {}, slots: [], watching: true, moveClock: 15, increment: 0 });
    tell({ t: "extraTime", key: "k1", playerId: "p2", until: now + 45_000, left: 0 });
    expect(m.extraWait).toBeNull();
  });
});
