import { describe, expect, it, vi } from "vitest";
import { START_FEN } from "@chessroyale/chess";
import { estimateRating, openRating, ownMoves } from "@chessroyale/core";
import { bossEndAlone } from "../src/game.ts";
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

describe("coming back to a 50 v 50 (Dec 21; docs/decisions/2026-12-21-coming-back.md)", () => {
  const now = Date.now();
  const standings = [standing("me", "Ann", "w"), standing("p2", "Bo", "w")];
  const round = (key: string, more: object = {}) => ({ t: "round", key, stage: 1, round: 0, startsAt: now - 5000, deadline: now + 15_000, board, standings, cutoff: null, alive: true, botsDoneIn: {}, slots: [], moveClock: 15, increment: 0, ...more });
  const wire = (m: NetMatch) => {
    const sent: { t: string }[] = [];
    (m as unknown as { send(x: { t: string }): void }).send = (x) => void sent.push(x);
    return sent;
  };

  it("after a reload your pick is in: the board waits with it, and who has moved is marked", () => {
    const { m, tell } = app([]);
    const sent = wire(m);
    tell(round("k1", { back: { moved: ["me", "p2"], pick: "e2e4" } }));
    expect(m.phase).toMatchObject({ kind: "scoring", move: "e2e4" });
    expect(m.myPick).toBe("e2e4");
    expect([...m.done].sort()).toEqual(["me", "p2"]);
    expect(sent.filter((x) => x.t === "pick")).toEqual([]);
    // Not picked yet: your turn, as before.
    tell(round("k2", { back: { moved: ["p2"] } }));
    expect(m.phase.kind).toBe("play");
  });

  it("a pick made as the connection dropped goes again, once the server's round doesn't have it", () => {
    const { m, tell } = app([]);
    const sent = wire(m);
    tell(round("k1"));
    m.submit("e2e4");
    sent.length = 0;
    tell(round("k1", { back: { moved: [] } }));
    expect(sent.filter((x) => x.t === "pick")).toEqual([{ t: "pick", key: "k1", move: "e2e4" }]);
    expect(m.phase).toMatchObject({ kind: "scoring", move: "e2e4" });
  });

  it("a party's pick changed while the connection was down is kept and sent; on a page that never dropped, the server's stands", () => {
    const party = { seats: { me: 0, p2: 1 }, leader: "me" };
    for (const dropped of [true, false]) {
      const { m, tell } = app([]);
      const sent = wire(m);
      (m as any).party = party;
      tell(round("k1"));
      m.submit("e2e4");
      if (dropped) (m as any).link.host.changed();
      m.submit("d2d4");
      sent.length = 0;
      tell(round("k1", { back: { moved: ["me"], pick: "e2e4" } }));
      expect(m.myPick).toBe(dropped ? "d2d4" : "e2e4");
      expect(m.phase.kind).toBe("play");
      expect(sent.filter((x) => x.t === "pick")).toEqual(dropped ? [{ t: "pick", key: "k1", move: "d2d4" }] : []);
      // (Once back, the next round sent again is the server's word.)
      tell(round("k1", { back: { moved: ["me"], pick: "g1f3" } }));
      expect(m.myPick).toBe("g1f3");
    }
  });

  it("a party's pick the server has shown back is never the newer one: another tab's change stands after this page's drop", () => {
    const { m, tell } = app([]);
    const sent = wire(m);
    (m as any).party = { seats: { me: 0, p2: 1 }, leader: "me" };
    tell(round("k1"));
    m.submit("e2e4");
    tell({ t: "tally", key: "k1", picks: [{ playerId: "me", move: "e2e4", at: now }] });
    (m as any).link.host.changed();
    sent.length = 0;
    tell(round("k1", { back: { moved: ["me"], pick: "d2d4" } }));
    expect(m.myPick).toBe("d2d4");
    expect(sent.filter((x) => x.t === "pick")).toEqual([]);
    // (Changed here while it's down: the newer one again.)
    (m as any).link.host.changed();
    m.submit("g1f3");
    sent.length = 0;
    tell(round("k1", { back: { moved: ["me"], pick: "d2d4" } }));
    expect(sent.filter((x) => x.t === "pick")).toEqual([{ t: "pick", key: "k1", move: "g1f3" }]);
  });

  it("your earlier moves are back for the breakdown, and a reveal sent again isn't counted twice", () => {
    const { m, tell } = app([]);
    const before = { stage: 0, round: 0, fen: START_FEN, move: "e2e4", san: "e4", loss: 0, roundScore: 5 };
    tell({ t: "myMoves", moves: [before], upTo: "k1" });
    expect(m.moves).toEqual([before]);
    tell(round("k1"));
    const reveal = (key: string) => ({ t: "reveal", key, stage: 0, roundsPlayed: 1, board, fenBefore: START_FEN, bestMove: "e2e4", playedMove: "e2e4", picks: [{ playerId: "me", move: "e2e4", loss: 0, roundScore: 5 }], expectedAfter: {}, bestExpected: 0.5, standings, cutoff: null, until: now, slots: [] });
    tell(reveal("k1"));
    expect(m.moves).toHaveLength(1);
    tell(round("k2"));
    tell(reveal("k2"));
    expect(m.moves).toHaveLength(2);
    // Fewer than this page has (a match that began before the server kept them): this page's stay.
    tell({ t: "myMoves", moves: [before], upTo: "k2" });
    expect(m.moves).toHaveLength(2);
  });

  it("the turn missed as a battle is lost on time was never scored: this device finds its best move for the review, and it counts for nothing (Dec 24)", async () => {
    const engine = { topMoves: async () => [{ move: "e2e4", expected: 0.5 }] };
    const m = new NetMatch("TEST", "Ann", async () => [engine as never]);
    const missed = { stage: 0, round: 0, fen: START_FEN, move: null, san: "—", loss: null, roundScore: -25 };
    (m as unknown as { onMessage(x: object): void }).onMessage({ now: Date.now(), t: "myMoves", moves: [missed], upTo: "k1" });
    expect(m.moves).toEqual([missed]);
    await vi.waitFor(() => expect(m.moves).toEqual([{ ...missed, bestMove: "e2e4" }]));
    expect(ownMoves(m.moves)).toBe(0);
    expect(openRating(m.moves, null)).toBeNull();
  });

  it("Est. rating is the same after a reload, and is the estimate from every move when a reveal doesn't say (an older server; Dec 24)", () => {
    const play = (says: boolean) => {
      const { m, tell } = app([]);
      [[1.2, false], [0.4, false], [2, false], [0, true], [0, true]].forEach(([loss, decided], i) => {
        tell(round(`k${i}`));
        tell({ t: "reveal", key: `k${i}`, stage: 0, roundsPlayed: i + 1, board, fenBefore: START_FEN, bestMove: "e2e4", playedMove: "e2e4", picks: [{ playerId: "me", move: "e2e4", loss, roundScore: 5 }], ...(says ? { decided } : {}), expectedAfter: {}, bestExpected: 0.5, drawRule: "random", standings, cutoff: 0, until: now, slots: [] });
      });
      return m;
    };
    const before = play(true);
    expect(openRating(before.moves, 3000)).toBe(estimateRating([1.2, 0.4, 2]));
    const { m: after, tell } = app([]);
    tell({ t: "myMoves", moves: JSON.parse(JSON.stringify(before.moves)), upTo: "k4" });
    expect(openRating(after.moves, 3000)).toBe(openRating(before.moves, 3000));
    expect(openRating(play(false).moves, 3000)).toBe(3000);
  });
});

it("the places are out of everyone the match began with, after somebody left its lobby (Dec 24, finding 125: \"1st of 99\" over \"All 100\")", () => {
  const { m, tell } = app([]);
  const seats = ["me", "p2", "p3"];
  const lobby = (ids: string[]) => tell({ t: "lobby", players: ids.map((id) => ({ id, name: id, isBot: false, connected: true })), hostId: "me", started: true, lobbySize: 100, auto: true });
  lobby(seats);
  expect(m.totalPlayers, "before the match: the lobby").toBe(3);
  tell(midVote(seats.map((id, i) => standing(id, id, i % 2 ? "b" : "w", id === "p3"))));
  // p3, already cut, leaves: out of the lobby's list, their row and place kept.
  lobby(["me", "p2"]);
  expect(m.totalPlayers).toBe(3);
  expect(m.totalPlayers).toBe(m.standings().length);
});

it("a boss battle's end page speaks to you alone once everyone else has left, and keeps a crowd's lines when they were there to the end (Dec 24)", () => {
  const end = (before: string[], after: string[]) => {
    const { m, tell } = app([]);
    const lobby = (ids: string[]) => tell({ t: "lobby", players: ids.map((id) => ({ id, name: id, isBot: false, connected: true })), hostId: "me", started: true, lobbySize: 2 });
    lobby(["me", "p2"]);
    tell(midVote([standing("me", "Ann", "w"), standing("p2", "Bo", "w")]));
    lobby(before);
    tell({ t: "results", placements: { me: 1, p2: 2 }, winner: "Ann", gameWinner: null, bossResult: "boss", lossesByStage: {} });
    lobby(after);
    return { alone: bossEndAlone(m), of: m.totalPlayers };
  };
  expect(end(["me"], ["me"]), "Bo left during the battle").toEqual({ alone: true, of: 2 });
  expect(end(["me", "p2"], ["me", "p2"]), "Bo played to the end").toEqual({ alone: false, of: 2 });
  expect(end(["me", "p2"], ["me"]), "Bo went home from the end page").toEqual({ alone: false, of: 2 });
});
