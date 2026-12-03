import { describe, expect, it } from "vitest";
import { CROWD_MIDGAME, DEFAULT_SETTINGS, WEAK_BOTS, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { START_FEN, legalMoves, sanLineToUci, type BoardScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

// The 50 v 50's two votes during the game online (Eric, Dec 3; docs/decisions/2026-12-03-crowd-midgame-votes.md): held after the
// first cut and the cut to 4 a side, only the people still in voting, the winner's change on the runner and in every app's settings;
// Extra time's deadlines on the server.

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({
  id: `o${i}`,
  eco: "C95",
  name: `Opening ${i}`,
  family: `Family ${i}`,
  unusual: false,
  moves: line,
  namedPlies: 12,
  expected: Object.fromEntries(Array.from({ length: 13 }, (_, n) => [n, 0.5])),
}));
type Msg = ServerMessage;

function setup(settings: Partial<Settings>) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const core = new LobbyCore(
    newLobbyRecord("ABCDE", now),
    { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]) },
    library,
    mulberry32(7),
    { ...DEFAULT_SETTINGS, boardIntroSeconds: 0, ...settings },
  );
  const all = <T extends Msg["t"]>(id: string, t: T) => (inbox.get(id) ?? []).filter((m) => m.t === t) as Extract<Msg, { t: T }>[];
  const last = <T extends Msg["t"]>(id: string, t: T) => all(id, t).at(-1);
  const advance = (ms: number) => {
    now += ms;
    if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const hostScores = () => {
    for (const host of ["p1", "p2"]) {
      const req = last(host, "scoreRequest");
      if (!req || core.record.phase !== "scoring") continue;
      const boards: BoardScore[] = req.jobs.map((j) => {
        const legal = legalMoves(j.fen);
        const exp = Object.fromEntries(legal.map((m) => [m, 0.3 + 0.4 * hash(j.fen + m)]));
        const best = legal.reduce((a, b) => (exp[b]! > exp[a]! ? b : a));
        return { boardId: j.boardId, bestMove: best, bestExpected: exp[best]!, expectedAfter: exp, botPicks: Object.fromEntries(j.bots.map((b, i) => [b.id, legal[i % legal.length]!])), botThinkMs: Object.fromEntries(j.bots.map((b) => [b.id, 4000])) };
      });
      core.message(host, { t: "scores", key: req.key, boards });
      inbox.set(host, (inbox.get(host) ?? []).filter((m) => m.t !== "scoreRequest"));
    }
  };
  /** Plays on (both people picking at once, unless `idle` says not) until `until` is true. */
  const playUntil = (until: () => boolean, idle: (id: string) => boolean = () => false) => {
    for (let i = 0; i < 2000 && !until(); i++) {
      if (core.record.phase === "play") {
        for (const id of ["p1", "p2"]) {
          const r = last(id, "round");
          if (r?.board && !r.watching && r.alive && !core.record.round?.picks[id] && !idle(id)) core.message(id, { t: "pick", key: r.key, move: legalMoves(r.board.fen)[0]! });
        }
      }
      hostScores();
      if (!until()) advance(1000);
    }
    expect(until()).toBe(true);
  };
  return { core, all, last, advance, playUntil, get now() { return now; } };
}

describe("the 50 v 50's votes during the game online (CROWD_MIDGAME)", () => {
  it("after the first cut and the cut to 4 a side: the people still in vote (bots don't), the winner's change on the board, in the overrides and in the message", () => {
    // (A cut every ply: ?rounds=1. People rank first, so both people are still in at the 6th cut.)
    const L = setup({ ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 30 });
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    const midVote = () => L.core.record.phase === "vote" && !!L.core.record.vote?.mid;
    L.playUntil(midVote);
    // "Play on or start over?", held over the game's position after the first cut; no bot votes.
    const v1 = L.last("p2", "vote")!.vote;
    expect(L.core.save().runner!.state.stage).toBe(1);
    expect(v1).toMatchObject({ id: "restart", index: 0, count: 1, result: null });
    expect(v1.fen).toBe(L.core.save().runner!.boards[0]!.fen);
    expect(v1.fen).not.toBe(START_FEN);
    expect(v1.votes).toEqual([]);
    expect(v1.until - v1.startsAt).toBe(CROWD_MIDGAME.voteSeconds * 1000);
    // (This game's own start: the pre-game vote's, the usual position or a random opening's 4 moves a side.)
    const own = L.core.save().runner!.boards[0]!;
    // Both vote Restart; nothing else counts.
    L.core.message("p1", { t: "vote", key: v1.key, option: 2 });
    L.core.message("p2", { t: "vote", key: v1.key, option: 2 });
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    const counted = L.last("p1", "vote")!.vote;
    expect(counted.result).toBe(2);
    expect(counted.patch).toEqual({ crowdStageFrom: { stage: 1, move: own.openingPlies / 2 } });
    // Everyone still in who didn't vote (the bots) joined the winner; nobody cut is there.
    const alive = L.core.save().runner!.state.players.filter((p) => p.alive).map((p) => p.id);
    expect(counted.votes.map((x) => x.playerId).sort()).toEqual([...alive].sort());
    expect(counted.votes.filter((x) => !x.joined).map((x) => x.playerId).sort()).toEqual(["p1", "p2"]);
    expect(L.core.save().overrides).toMatchObject({ crowdStageFrom: { stage: 1, move: own.openingPlies / 2 } });
    const board = L.core.save().runner!.boards[0]!;
    expect([board.history, board.generation]).toEqual([own.history.slice(0, own.openingPlies), own.generation + 1]);
    expect(own.history.length).toBeGreaterThan(own.openingPlies);
    // The game goes on from the new board once the result has shown.
    L.playUntil(() => L.core.record.phase === "play");
    expect((L.last("p1", "round")!.board ?? L.last("p2", "round")!.board)!.generation).toBe(own.generation + 1);

    // "How much time from here?" after the 6th cut: Extra time wins.
    L.playUntil(midVote);
    const v2 = L.last("p1", "vote")!.vote;
    expect(v2.id).toBe("time");
    expect(L.core.save().runner!.state.stage).toBe(CROWD_MIDGAME.timeAfterCut);
    L.core.message("p1", { t: "vote", key: v2.key, option: 2 });
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    expect(L.last("p2", "vote")!.vote).toMatchObject({ result: 2, patch: { crowdExtraTime: true } });
    expect(L.core.save().runner!.state.players.filter((p) => p.alive).every((p) => p.extraTimes === CROWD_MIDGAME.extraTimes)).toBe(true);
  });

  it("Extra time: past the move's time with no pick, the board waits for that player's next extra 30 s (both on one move), then the timeout move", () => {
    const L = setup({ ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 30 });
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    L.playUntil(() => L.core.record.vote?.mid === "time" && L.core.record.vote.result === null);
    L.core.message("p2", { t: "vote", key: L.core.record.vote!.key, option: 2 });
    // Bo's next turn: Bo doesn't pick.
    const bosTurn = () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p2;
    L.playUntil(bosTurn);
    const r = L.last("p2", "round")!;
    expect(r.extras).toBe(2);
    const base = L.core.record.round!.deadlines.p2!;
    const extraMs = CROWD_MIDGAME.extraSeconds * 1000;
    // Ann (if she's on Bo's side) picks; the lock comes at Bo's deadline: his first extra starts, the board waits.
    if (L.core.record.round!.deadlines.p1) L.core.message("p1", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    L.advance(base + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.phase).toBe("play");
    expect(L.core.record.round!.extra).toEqual({ p2: 1 });
    expect(L.core.record.round!.deadlines.p2).toBe(base + extraMs);
    expect(L.last("p1", "extraTime")).toMatchObject({ key: r.key, playerId: "p2", until: base + extraMs, left: 1 });
    // His second starts as the first runs out; a pick in it counts.
    L.advance(extraMs);
    expect(L.core.record.round!.extra).toEqual({ p2: 2 });
    expect(L.last("p1", "extraTime")).toMatchObject({ playerId: "p2", until: base + 2 * extraMs, left: 0 });
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(L.core.record.round?.picks.p2?.move ?? L.core.record.phase).toBeTruthy();
    expect(L.core.record.phase).toBe("scoring");
    expect(L.core.save().runner!.state.players.find((p) => p.id === "p2")!.extraTimes).toBe(0);
    // With none left, his next turn's time running out locks the board as before (the timeout move).
    L.playUntil(bosTurn, (id) => id === "p2");
    const next = L.core.record.round!.deadlines.p2!;
    expect(L.last("p2", "round")!.extras).toBe(0);
    const r2 = L.last("p2", "round")!;
    if (L.core.record.round!.deadlines.p1) L.core.message("p1", { t: "pick", key: r2.key, move: legalMoves(r2.board!.fen)[0]! });
    L.advance(next + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.phase).toBe("scoring");
    expect(L.core.record.round?.extra).toBeUndefined();
  });
});
