import { describe, expect, it } from "vitest";
import { CROWD_MIDGAME, DEFAULT_SETTINGS, WEAK_BOTS, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { START_FEN, legalMoves, sanLineToUci, type BoardScore, type MatchRunner, type Opening, type ServerMessage } from "@chessroyale/chess";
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

function setup(settings: Partial<Settings>, seed = 7) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const core = new LobbyCore(
    newLobbyRecord("ABCDE", now),
    { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]) },
    library,
    mulberry32(seed),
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
  const runner = () => (core as unknown as { runner: MatchRunner }).runner;
  /** Time passes but the alarm is late (a Durable Object's alarm can run after its time). */
  const late = (ms: number) => void (now += ms);
  /** Everything sent to `id`, in order. */
  const log = (id: string) => inbox.get(id) ?? [];
  return { core, all, last, advance, playUntil, runner, late, log, get now() { return now; } };
}

describe("the 50 v 50's votes during the game online (CROWD_MIDGAME)", () => {
  it("someone back in the match is told what its votes changed, once with the lobby; a match with no vote says nothing", () => {
    const L = setup({ ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 30 });
    L.core.connect(undefined, "Ann", "computer");
    const token = L.last("p1", "welcome")!.token;
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    L.core.resendTo("p1");
    expect(L.last("p1", "lobby")!.voted).toBeUndefined();
    L.playUntil(() => L.core.record.phase === "play");
    const pregame = L.core.record.voted!;
    expect(Object.keys(pregame)).toEqual(expect.arrayContaining(["crowdPick", "timeBankSeconds"]));
    L.core.disconnect("p1");
    L.core.connect(token, "Ann", "computer");
    L.core.resendTo("p1");
    expect(L.last("p1", "lobby")!.voted).toEqual(pregame);
    // (And the vote during the game: a restart's cut countdown starts from its own move.)
    L.playUntil(() => L.core.record.phase === "vote");
    L.core.message("p1", { t: "vote", key: L.last("p1", "midVote")!.vote.key, option: 2 });
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    L.core.resendTo("p2");
    expect(L.last("p2", "lobby")!.voted).toEqual({ ...pregame, ...L.last("p1", "midVote")!.vote.patch });
    expect(L.last("p2", "lobby")!.voted!.crowdStageFrom).toBeDefined();
  });

  it("the results carry the board as the game ended, for a page that comes back at the end", () => {
    const L = setup({ ...modeSettings("crowd", { augments: false }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 8, crowdMidgame: undefined });
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    L.playUntil(() => L.core.record.phase === "results");
    const end = L.last("p1", "results")!;
    expect(end.podium).toBeDefined();
    expect(end.slots?.map((x) => x.fen)).toEqual([L.runner().boards.get(L.runner().state.boards[0]!)!.fen]);
  });

  it("after the first cut and the cut to 4 a side: the people still in vote (bots don't), the winner's change on the board, in the overrides and in the message", () => {
    // (A cut every ply: ?rounds=1. People rank first, so both people are still in at the 6th cut.)
    const L = setup({ ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 30 });
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    const midVote = () => L.core.record.phase === "vote" && !!L.core.record.vote?.mid;
    L.playUntil(midVote);
    // "Play on or start over?", held over the game's position after the first cut; no bot votes.
    const v1 = L.last("p2", "midVote")!.vote;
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
    const counted = L.last("p1", "midVote")!.vote;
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
    const v2 = L.last("p1", "midVote")!.vote;
    expect(v2.id).toBe("time");
    expect(L.core.save().runner!.state.stage).toBe(CROWD_MIDGAME.timeAfterCut);
    L.core.message("p1", { t: "vote", key: v2.key, option: 2 });
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    expect(L.last("p2", "midVote")!.vote).toMatchObject({ result: 2, patch: { crowdExtraTime: true } });
    expect(L.core.save().runner!.state.players.filter((p) => p.alive).every((p) => p.extraTimes === CROWD_MIDGAME.extraTimes)).toBe(true);
    // (Their own message: an app from before these votes never reads one as a pre-game vote. The review of #1186, S3.)
    for (const id of ["p1", "p2"]) expect(L.all(id, "vote").filter((m) => m.vote.id === "restart" || m.vote.id === "time" || m.vote.fen)).toEqual([]);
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
    expect(L.core.record.round!.picks.p2).toBeDefined();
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

// The review of #1186 (its probes, now tests): the turn ends once nobody who can still pick is left (M1), only a player of the turn
// starts Extra time (S4), and the guards no test caught (S5).
const S = { ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 30 };

/** A lobby with both people on one side (`same`) or on opposite sides, still in, and Extra time won at the time vote. */
function withExtraTime(same: boolean) {
  for (let seed = 1; seed < 200; seed++) {
    const L = setup(S, seed);
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    const r = L.runner();
    if (!r || (r.player("p1").colour === r.player("p2").colour) !== same) continue;
    L.playUntil(() => L.core.record.vote?.mid === "time" && L.core.record.vote.result === null);
    L.core.message("p1", { t: "vote", key: L.core.record.vote!.key, option: 2 });
    // (The last vote closes it: Dec 21.)
    L.core.message("p2", { t: "vote", key: L.core.record.vote!.key, option: 2 });
    expect(L.last("p1", "midVote")!.vote.patch).toEqual({ crowdExtraTime: true });
    if (!L.runner().player("p1").alive || !L.runner().player("p2").alive) continue;
    return L;
  }
  throw new Error("no seed puts both people on the sides asked");
}

/** Both people's side to move, nobody picked yet. */
const bothTurn = (L: ReturnType<typeof setup>) => () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !!L.core.record.round?.deadlines.p2;

/** Ann's side to move (Bo watching), nobody picked yet. */
const annTurn = (L: ReturnType<typeof setup>) => () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !L.core.record.round?.deadlines.p2;

/** Both people's turn with Bo out of extras (an idle player who burned both): neither picks, the move's time runs out, Ann's first extra starts. */
function annOnExtraBoOut() {
  const L = withExtraTime(true);
  L.runner().spendExtraTimes({ p2: CROWD_MIDGAME.extraTimes });
  L.playUntil(bothTurn(L));
  const r = L.last("p1", "round")!;
  expect([r.extras, L.last("p2", "round")!.extras]).toEqual([CROWD_MIDGAME.extraTimes, 0]);
  L.advance(Math.max(...Object.values(L.core.record.round!.deadlines)) + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
  expect(L.core.record.phase).toBe("play");
  expect(L.core.record.round!.extra).toEqual({ p1: 1 });
  // (Bo can't pick any more.)
  L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
  expect(L.core.record.round!.picks.p2).toBeUndefined();
  return { L, r };
}

describe("the review of #1186: Extra time ends the turn right, and only for the turn's own players", () => {
  it("M1: the last pick on Extra time ends the turn at once, though a teammate out of time and extras is still here", () => {
    const { L, r } = annOnExtraBoOut();
    L.advance(5000);
    L.core.message("p1", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(L.core.record.round!.picks.p1).toBeDefined();
    // (Before the fix: "play", the board waiting the rest of Ann's 30 s for nobody.)
    expect(L.core.record.phase).toBe("scoring");
    expect(L.runner().extraTimesLeft("p1")).toBe(CROWD_MIDGAME.extraTimes - 1);
  });

  it("M1: so does the player on Extra time leaving", () => {
    const { L } = annOnExtraBoOut();
    L.advance(5000);
    L.core.disconnect("p1");
    expect(L.core.record.phase).toBe("scoring");
  });

  it("M1: an extra that's due but not started (the lock's alarm late) still counts as time left", () => {
    const L = withExtraTime(true);
    L.playUntil(bothTurn(L));
    const r = L.last("p1", "round")!;
    L.late(Math.max(...Object.values(L.core.record.round!.deadlines)) + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    // (Bo picks late, his first extra starting with it; Ann has hers to come: the turn waits.)
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(L.core.record.round!.picks.p2).toBeDefined();
    expect(L.core.record.phase).toBe("play");
  });

  it("S4: a pick from the side not moving never starts Extra time, even before a late lock", () => {
    const L = withExtraTime(false);
    L.playUntil(annTurn(L));
    const key = L.last("p1", "round")!.key;
    // Ann doesn't pick: at the lock her extra starts. It runs out; the lock's alarm is late, and Bo (watching) sends a pick then.
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    L.late(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 50 - L.now);
    const bo = L.last("p2", "round")!;
    expect([bo.watching, bo.key]).toEqual([true, key]);
    const told = L.all("p1", "extraTime").length;
    L.core.message("p2", { t: "pick", key, move: legalMoves(bo.board!.fen)[0]! });
    expect(L.core.record.round!.picks.p2).toBeUndefined();
    expect(L.core.record.round!.extra?.p2).toBeUndefined();
    expect(L.core.record.round!.deadlines.p2).toBeUndefined();
    expect(L.all("p1", "extraTime").length).toBe(told);
  });

  it("a player on Extra time who leaves doesn't hold the board: it locks as they go, their extra spent", () => {
    const L = withExtraTime(true);
    L.playUntil(bothTurn(L));
    const r = L.last("p2", "round")!;
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    expect(L.core.record.phase).toBe("play");
    L.advance(3000);
    L.core.disconnect("p1");
    expect(L.core.record.phase).toBe("scoring");
    expect(L.runner().extraTimesLeft("p1")).toBe(CROWD_MIDGAME.extraTimes - 1);
  });

  it("a player away never starts Extra time", () => {
    const L = withExtraTime(true);
    L.playUntil(bothTurn(L));
    const r = L.last("p2", "round")!;
    L.core.disconnect("p1");
    L.advance(Math.max(...Object.values(L.core.record.round!.deadlines)) + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p2: 1 });
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(L.core.record.phase).toBe("scoring");
    expect([L.runner().extraTimesLeft("p1"), L.runner().extraTimesLeft("p2")]).toEqual([CROWD_MIDGAME.extraTimes, CROWD_MIDGAME.extraTimes - 1]);
  });

  it("N7: back mid-turn, the Extra time running is told again after the round's message", () => {
    const L = withExtraTime(false);
    L.playUntil(annTurn(L));
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    const from = L.log("p2").length;
    L.core.resendTo("p2");
    const sent = L.log("p2").slice(from).map((m) => m.t);
    expect(sent.indexOf("extraTime")).toBeGreaterThan(sent.indexOf("round"));
    expect(L.last("p2", "extraTime")).toMatchObject({ key: L.core.record.round!.key, playerId: "p1", until: L.core.record.round!.deadlines.p1, left: CROWD_MIDGAME.extraTimes - 1 });
  });

  it("the lobby restored mid Extra time: the pick in it still counts, and the extra is spent", () => {
    const L = withExtraTime(true);
    L.playUntil(bothTurn(L));
    const r = L.last("p2", "round")!;
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    const now = L.now + 5000;
    const back = new LobbyCore(structuredClone(L.core.save()), { now: () => now, send: () => undefined }, library, mulberry32(3), { ...DEFAULT_SETTINGS, boardIntroSeconds: 0, ...S });
    back.message("p1", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(back.record.round!.picks.p1).toBeDefined();
    expect(back.record.phase).toBe("scoring");
    expect(back.save().runner!.state.players.find((p) => p.id === "p1")!.extraTimes).toBe(CROWD_MIDGAME.extraTimes - 1);
  });
});

describe("the review of #1186: who votes during the game", () => {
  /** Played to the first cut's break, the vote to follow it: `out` are cut (as a cut leaves them on the runner). */
  function atRestartBreak(out: string[]) {
    const L = setup(S, 5);
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    L.playUntil(() => L.core.record.phase === "stageBreak");
    expect(L.core.record.timer?.kind).toBe("midVote");
    const r = L.runner();
    r.state = { ...r.state, players: r.state.players.map((p) => (out.includes(p.id) ? { ...p, alive: false } : p)) };
    return L;
  }

  it("nobody still in is a person: no vote, the game goes on", () => {
    const L = atRestartBreak(["p1", "p2"]);
    L.advance(L.core.record.timer!.at - L.now);
    expect(L.core.record.phase).toBe("play");
    expect(L.core.record.vote?.mid).toBeUndefined();
  });

  it("N5: nobody still in is here: no vote either", () => {
    const L = atRestartBreak(["p1"]);
    L.core.disconnect("p2");
    L.advance(L.core.record.timer!.at - L.now);
    expect(L.core.record.phase).toBe("play");
    expect(L.core.record.vote?.mid).toBeUndefined();
  });

  it("a cut player's vote isn't counted; a player still in's is", () => {
    const L = atRestartBreak(["p2"]);
    L.advance(L.core.record.timer!.at - L.now);
    const v = L.last("p2", "midVote")!.vote;
    expect(v.id).toBe("restart");
    L.core.message("p2", { t: "vote", key: v.key, option: 2 });
    L.core.message("p1", { t: "vote", key: v.key, option: 1 });
    // (Ann's was the last vote it waited for, so it's counted now: everyone else in it joined the winner.)
    expect(Object.entries(L.core.record.vote!.votes).filter(([, x]) => !x.joined).map(([id]) => id)).toEqual(["p1"]);
    expect(L.all("p1", "voteCast").map((m) => m.playerId)).toEqual(["p1"]);
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    expect(L.last("p2", "midVote")!.vote.result).toBe(1);
  });

  it("it closes once everyone who can vote has: not while one of them is still to vote, a dropped connection included, and at once when that one leaves (Dec 21)", () => {
    const L = atRestartBreak([]);
    L.advance(L.core.record.timer!.at - L.now);
    const v = L.last("p1", "midVote")!.vote;
    L.core.message("p1", { t: "vote", key: v.key, option: 1 });
    expect(L.core.record.vote!.result).toBeNull();
    const M = atRestartBreak([]);
    M.advance(M.core.record.timer!.at - M.now);
    M.core.message("p1", { t: "vote", key: M.core.record.vote!.key, option: 1 });
    // (Both here have voted, seconds before its time is up.)
    L.core.message("p2", { t: "vote", key: v.key, option: 1 });
    expect(L.last("p2", "midVote")!.vote).toMatchObject({ result: 1, until: L.now });
    expect(L.now).toBeLessThan(v.until);
    // (The one it waits for drops for a second: still waited for, and their vote counts once they're back.)
    const token = M.core.record.humans[1]!.token;
    M.core.disconnect("p2");
    expect(M.core.record.vote!.result).toBeNull();
    M.advance(1000);
    M.core.connect(token, "Bo", "phone");
    M.core.message("p2", { t: "vote", key: M.core.record.vote!.key, option: 0 });
    expect(M.core.record.vote!.votes.p2).toMatchObject({ option: 0 });
    expect(M.core.record.vote!.result).not.toBeNull();
    // (Down already as the other votes: waited for the same.)
    const D = atRestartBreak([]);
    D.advance(D.core.record.timer!.at - D.now);
    D.core.disconnect("p2");
    D.core.message("p1", { t: "vote", key: D.core.record.vote!.key, option: 1 });
    expect(D.core.record.vote!.result).toBeNull();
    // (One who resigns isn't waited for.)
    const N = atRestartBreak([]);
    N.advance(N.core.record.timer!.at - N.now);
    N.core.message("p1", { t: "vote", key: N.core.record.vote!.key, option: 1 });
    N.core.message("p2", { t: "resign" });
    expect(N.last("p1", "midVote")!.vote.result).toBe(1);
  });

  it("a turn of bots alone shows the seconds they take, never \"0 s\" (Dec 21)", () => {
    const L = atRestartBreak(["p2"]);
    const botsTurn = () => L.core.record.phase === "play" && !Object.keys(L.core.record.round!.deadlines).length;
    L.playUntil(botsTurn);
    const m = L.last("p1", "round")!;
    expect(m.deadline - m.startsAt).toBe(5000);
    expect(L.core.record.timer).toEqual({ kind: "lock", at: m.deadline });
  });

  it("Double time online: every clock doubled from the next move, in the message and on the board", () => {
    const L = setup(S, 7);
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    L.playUntil(() => L.core.record.vote?.mid === "time" && L.core.record.vote.result === null);
    const clock = L.runner().moveClock();
    L.core.message("p1", { t: "vote", key: L.core.record.vote!.key, option: 1 });
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    const patch = L.last("p1", "midVote")!.vote.patch!;
    expect(patch.moveClockSeconds).toBe(clock * CROWD_MIDGAME.doubleBy);
    L.playUntil(() => L.core.record.phase === "play");
    expect((L.last("p1", "round")!.moveClock)).toBe(clock * CROWD_MIDGAME.doubleBy);
  });
});

describe("coming back to a 50 v 50 (Dec 21; docs/decisions/2026-12-21-coming-back.md)", () => {
  it("your turn's round comes back with your pick and who has moved, the lock if it's locked, and your own judged moves, never anyone else's", () => {
    let L!: ReturnType<typeof setup>;
    for (let seed = 1; ; seed++) {
      L = setup(S, seed);
      L.core.connect(undefined, "Ann", "computer");
      L.core.connect(undefined, "Bo", "phone");
      L.core.message("p1", { t: "start" });
      if (L.runner().player("p1").colour !== L.runner().player("p2").colour) break;
    }
    // (On opposite sides, so each has a turn of their own: one judged by the time Ann's comes again.)
    L.playUntil(() => annTurn(L)() && L.all("p1", "reveal").length >= 2);
    const token = L.core.record.humans[0]!.token;
    const back = () => {
      const seen = L.log("p1").length;
      L.core.connect(token, "Ann", "computer");
      L.core.resendTo("p1");
      return L.log("p1").slice(seen);
    };
    const of = <T extends Msg["t"]>(msgs: Msg[], t: T) => msgs.filter((m) => m.t === t) as Extract<Msg, { t: T }>[];
    // Not picked yet: nothing said to be yours, and the round isn't locked.
    let got = back();
    expect(of(got, "round").at(-1)!.back).toEqual({ moved: [] });
    const r = L.last("p1", "round")!;
    // Your own moves alone, as your reveals said them.
    const mine = of(got, "myMoves").at(-1)!;
    const reveals = L.all("p1", "reveal").filter((m, i, all) => m.picks.some((p) => p.playerId === "p1") && all.findIndex((x) => x.key === m.key) === i);
    expect(mine.moves.length).toBeGreaterThan(0);
    expect(mine.moves.map((m) => [m.fen, m.move, m.loss, m.roundScore])).toEqual(reveals.map((m) => [m.fenBefore, ...m.picks.filter((p) => p.playerId === "p1").flatMap((p) => [p.move, p.loss, p.roundScore])]));
    expect(mine.moves.map((m) => [m.stage, m.round])).toEqual(reveals.map((m) => [m.stage, m.roundsPlayed - 1]));
    expect(mine.moves.map((m) => m.decided)).toEqual(reveals.map((m) => m.decided));
    expect(mine.moves.every((m) => typeof m.decided === "boolean")).toBe(true);
    expect(JSON.stringify(mine)).not.toContain("p2");
    // Picked (Ann's the side's one person, so the turn locks): the round with the pick, then its lock.
    const move = legalMoves(r.board!.fen)[3]!;
    L.core.message("p1", { t: "pick", key: r.key, move });
    expect(L.core.record.phase).toBe("scoring");
    got = back();
    expect(of(got, "round").at(-1)).toMatchObject({ key: r.key, back: { moved: ["p1"], pick: move } });
    expect(got.map((m) => m.t).lastIndexOf("locked")).toBeGreaterThan(got.map((m) => m.t).lastIndexOf("round"));
    // (Bo, watching, hears no pick of anyone's in it.)
    L.core.resendTo("p2");
    expect(L.last("p2", "round")!.back).toEqual({ moved: ["p1"] });
  });
});

describe("a new player's first games online (Dec 3, the first-hour review; FIRST_HOUR.steadyBotGames)", () => {
  it("a lobby of only people in their first games (hello's firstGames): its bots vote Strong, Normal, then Rapid (Dec 23); with anyone else, as ever", () => {
    for (const allNew of [true, false]) {
      const L = setup({ ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS });
      const join = (name: string, firstGames: boolean) =>
        L.core.connect(undefined, name, "computer", false, null, undefined, undefined, null, null, false, {}, false, false, false, firstGames);
      join("Ann", true);
      join("Bo", allNew);
      L.core.message("p1", { t: "start" });
      const options = (index: number) => {
        L.playUntil(() => L.core.record.phase === "vote" && L.core.record.vote?.index === index);
        return new Set(L.core.record.vote!.bots.map((b) => b.option));
      };
      const pick = options(0);
      const start = options(1);
      const speed = options(2);
      if (allNew) {
        expect(pick).toEqual(new Set([0])); // Strong
        expect(start).toEqual(new Set([0])); // Normal
        expect(speed).toEqual(new Set([2])); // Rapid
      } else {
        expect(pick.size).toBeGreaterThan(1);
        expect(start.size).toBeGreaterThan(1);
        expect(speed.size).toBeGreaterThan(1);
      }
    }
  });
});
