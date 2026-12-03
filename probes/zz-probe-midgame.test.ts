import { describe, expect, it } from "vitest";
import { CROWD_MIDGAME, DEFAULT_SETTINGS, WEAK_BOTS, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { legalMoves, sanLineToUci, type BoardScore, type Opening, type ServerMessage, type MatchRunner } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

// Review probes for #1186 (read-only review; not part of the PR).
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 12, expected: Object.fromEntries(Array.from({ length: 13 }, (_, n) => [n, 0.5])) }));
type Msg = ServerMessage;

function setup(settings: Partial<Settings>, seed: number) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const core = new LobbyCore(newLobbyRecord("ABCDE", now), { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]) }, library, mulberry32(seed), { ...DEFAULT_SETTINGS, boardIntroSeconds: 0, ...settings });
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
  const playUntil = (until: () => boolean, idle: (id: string) => boolean = () => false) => {
    for (let i = 0; i < 3000 && !until(); i++) {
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
  return { core, all, last, advance, playUntil, runner, late, get now() { return now; } };
}

const S = { ...modeSettings("crowd", { augments: true }), ...WEAK_BOTS, stageRounds: [], firstStageRounds: 1, roundsPerStage: 1, crowdMoveLimit: 30 };

/** A lobby with both people on one side (or on opposite sides), Extra time won at the time vote. */
function withExtraTime(same: boolean) {
  for (let seed = 1; seed < 200; seed++) {
    const L = setup(S, seed);
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    const r = L.runner();
    if (!r) continue;
    if ((r.player("p1").colour === r.player("p2").colour) !== same) continue;
    L.playUntil(() => L.core.record.vote?.mid === "time" && L.core.record.vote.result === null);
    L.core.message("p1", { t: "vote", key: L.core.record.vote!.key, option: 2 });
    L.core.message("p2", { t: "vote", key: L.core.record.vote!.key, option: 2 });
    L.advance(CROWD_MIDGAME.voteSeconds * 1000);
    expect(L.last("p1", "vote")!.vote.patch).toEqual({ crowdExtraTime: true });
    if (!L.runner().player("p1").alive || !L.runner().player("p2").alive) continue;
    return L;
  }
  throw new Error("no seed");
}

describe("review probes, #1186", () => {
  it("M1: the last player on extra time picks while a teammate who's out of time (no extras left) hasn't: the turn should end at once", () => {
    const L = withExtraTime(true);
    // Bo has used both extras already (an idle player, as the design's "burns both extras").
    L.runner().spendExtraTimes({ p2: 2 });
    const both = () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !!L.core.record.round?.deadlines.p2;
    L.playUntil(both);
    const r = L.last("p1", "round")!;
    expect(r.extras).toBe(2);
    expect(L.last("p2", "round")!.extras).toBe(0);
    const latest = Math.max(...Object.values(L.core.record.round!.deadlines));
    // Nobody picks; the move's time runs out: Ann goes on extra time, Bo is out of time.
    L.advance(latest + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.phase).toBe("play");
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    // Bo can't pick any more.
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(L.core.record.round!.picks.p2).toBeUndefined();
    // Ann picks 5 s into her extra time: nobody is left who can still pick, so the turn should lock now.
    L.advance(5000);
    L.core.message("p1", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(L.core.record.round!.picks.p1).toBeDefined();
    expect(L.core.record.phase).toBe("scoring"); // FAILS on the PR: "play", the board waits ~25 s more for nobody
  });

  it("S1: a player on the side that isn't moving (or a cut player) who sends a pick past the deadline starts their own Extra time and holds the board", () => {
    const L = withExtraTime(false);
    // A turn of Ann's side, with Bo watching.
    const annTurn = () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !L.core.record.round?.deadlines.p2;
    L.playUntil(annTurn);
    const r = L.last("p1", "round")!;
    const key = r.key;
    const deadline = L.core.record.round!.deadline;
    // Ann doesn't pick: at the lock she goes on her extra time (until deadline + 30 s).
    L.advance(deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    // Ann's extra time runs out; the lock's alarm is a little late, and Bo (watching, same key from his own round message) sends a
    // pick in that moment: it can't count, but...
    L.late(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 50 - L.now);
    const bo = L.last("p2", "round")!;
    expect(bo.watching).toBe(true);
    expect(bo.key).toBe(key);
    L.core.message("p2", { t: "pick", key, move: legalMoves(bo.board!.fen)[0]! });
    expect(L.core.record.round!.picks.p2).toBeUndefined();
    // ...it started Bo's own extra time on a turn that isn't his, and everyone is told the board waits for him.
    expect(L.core.record.round!.extra?.p2 ?? 0).toBe(0); // FAILS on the PR: 1
    expect(L.core.record.round!.deadlines.p2).toBeUndefined(); // FAILS on the PR: set
  });

  it("S1b: the same, the alarm on time: nothing happens (the race is the only way in)", () => {
    const L = withExtraTime(false);
    const annTurn = () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !L.core.record.round?.deadlines.p2;
    L.playUntil(annTurn);
    const key = L.last("p1", "round")!.key;
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    const bo = L.last("p2", "round")!;
    L.core.message("p2", { t: "pick", key, move: legalMoves(bo.board!.fen)[0]! });
    expect(L.core.record.round!.extra?.p2 ?? 0).toBe(0);
  });
});

describe("review probes, #1186 (expected to pass)", () => {
  it("P3: a player on extra time who disconnects doesn't hold the board: it locks as they go", () => {
    const L = withExtraTime(true);
    const both = () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !!L.core.record.round?.deadlines.p2;
    L.playUntil(both);
    const r = L.last("p2", "round")!;
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    expect(L.core.record.phase).toBe("play");
    L.advance(3000);
    L.core.disconnect("p1");
    expect(L.core.record.phase).toBe("scoring");
    // (Spent: the extra started on this move.)
    expect(L.runner().extraTimesLeft("p1")).toBe(1);
  });

  it("P4: nobody still in is a person when the first cut's break ends: no vote, the game goes on", () => {
    const L = setup(S, 5);
    L.core.connect(undefined, "Ann", "computer");
    L.core.connect(undefined, "Bo", "phone");
    L.core.message("p1", { t: "start" });
    L.playUntil(() => L.core.record.phase === "stageBreak");
    expect(L.core.record.timer?.kind).toBe("midVote");
    // (Both people out by now, as if cut: the runner's state, as a cut leaves it.)
    const r = L.runner();
    r.state = { ...r.state, players: r.state.players.map((p) => (p.id === "p1" || p.id === "p2" ? { ...p, alive: false } : p)) };
    L.advance(L.core.record.timer!.at - L.now);
    expect(L.core.record.phase).toBe("play");
    expect(L.core.record.vote?.mid).toBeUndefined();
  });

  it("P6: the Durable Object restored mid Extra time: the pick in it still counts, and the extra is spent", () => {
    const L = withExtraTime(true);
    const both = () => L.core.record.phase === "play" && !!L.core.record.round?.deadlines.p1 && !!L.core.record.round?.deadlines.p2;
    L.playUntil(both);
    const r = L.last("p2", "round")!;
    L.core.message("p2", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    L.advance(L.core.record.round!.deadline + DEFAULT_SETTINGS.lateGraceMs + 1 - L.now);
    expect(L.core.record.round!.extra).toEqual({ p1: 1 });
    const saved = structuredClone(L.core.save());
    const now = L.now + 5000;
    const sent: ServerMessage[] = [];
    const back = new LobbyCore(saved, { now: () => now, send: (_id, m) => void sent.push(m as ServerMessage) }, library, mulberry32(3), { ...DEFAULT_SETTINGS, boardIntroSeconds: 0, ...S });
    back.message("p1", { t: "pick", key: r.key, move: legalMoves(r.board!.fen)[0]! });
    expect(back.record.round!.picks.p1).toBeDefined();
    expect(back.record.phase).toBe("scoring");
    expect(back.save().runner!.state.players.find((p) => p.id === "p1")!.extraTimes).toBe(1);
  });
});
