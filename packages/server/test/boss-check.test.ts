/**
 * The boss's move, played by two devices with one seed (BOSS_CHECK; docs/decisions/2026-11-10-boss-and-lone-devices.md), and a
 * match that rests on one device's word paying as a solo game (LobbyRecord.unvouched). The outside review's lying-host proof
 * (notes/fable-lying-host.test.ts: a host that sent the boss's worst move each turn won the raid in 8 moves) turned around.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { BOSS_CHECK, BOSS_POWERS, BOSS_STAND_IN, DEFAULT_SETTINGS, JUDGES, RAID_SETTINGS, floorDraw, floorSettings, mulberry32, newRun, towerPartySettings, towerPool, type JudgeConfig, type Settings } from "@chessroyale/core";
import { bossGuardFrom, bossMoveFrom, bossMoveFromScores, easyDraw, legalMoves, pieceAt, runJudgeJob, type BoardScore, type EngineLike, type HumanEngineLike, type MatchRunner, type MoveScore, type ServerMessage } from "@chessroyale/chess";
import type { Phase2SearchRequest } from "../src/bosses/recluse.ts";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";
import { library } from "./lobby-fixture.ts";
import { serveAll } from "./engine-fake.ts";

// (The stand-in judge here scores every quiet move 1.0 for its mover, so the danger line (BOSS_POWERS.dangerAt, Nov 26) would read
// every crowd move as a battle won and bring the boss's ultimate at once: these are the boss check's turns, without it.)
const dangerAt = BOSS_POWERS.dangerAt;
beforeAll(() => {
  (BOSS_POWERS as { dangerAt: number }).dangerAt = 2;
});
afterAll(() => {
  (BOSS_POWERS as { dangerAt: number }).dangerAt = dangerAt;
});

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { lobbyXpGame } = await import("../src/lobby-do.ts");

type Msg = ServerMessage;
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const after = (fen: string, uci: string) => {
  const c = new Chess(fen);
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return c;
};
/** What the side to move can win at once: a mate 100, else its best capture's value. */
function gain(fen: string): number {
  let best = 0;
  for (const m of legalMoves(fen)) {
    const cap = new Chess(fen).get(m.slice(2, 4) as never) as { type: string } | null;
    let v = cap ? VAL[cap.type]! : 0;
    if (after(fen, m).isCheckmate()) v = 100;
    best = Math.max(best, v);
  }
  return best;
}
/** A move's worth to its mover, 0 to 1: what it leaves the other side to win at once (a mate: nothing left; a queen: 0.1). */
const worth = (fen: string, m: string) => {
  const c = after(fen, m);
  if (c.isCheckmate()) return 1;
  const g = gain(c.fen());
  return g >= 100 ? 0 : Math.max(0, 1 - g / 10);
};
/** The honest boss move here (what every honest device with the seed plays, in this test): the one leaving the crowd least. */
const honestMove = (fen: string, allowed: readonly string[]) => [...allowed].sort((a, b) => worth(fen, b) - worth(fen, a) || (a < b ? -1 : 1))[0]!;
/** The thrower's: the one leaving the crowd most. */
const worstMove = (fen: string, allowed: readonly string[]) => [...allowed].sort((a, b) => worth(fen, a) - worth(fen, b) || (a < b ? -1 : 1))[0]!;
/** The crowd's greedy pick: the biggest capture, a mate first. */
const greedy = (fen: string, allowed: readonly string[]) => {
  let best = { m: allowed[0]!, v: -1 };
  for (const m of allowed) {
    const cap = new Chess(fen).get(m.slice(2, 4) as never) as { type: string } | null;
    const v = after(fen, m).isCheckmate() ? 100 : cap ? VAL[cap.type]! : 0;
    if (v > best.v) best = { m, v };
  }
  return best.m;
};
/** A judge's engine for the vouched case: any fixed numbers do (both judges give the same). */
const fixed: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: worth(fen, move) })).sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1)).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: worth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: worth(fen, move) })),
};

function raid(opts: { server?: boolean; searches?: Phase2SearchRequest[]; judges?: Partial<JudgeConfig>; settings?: Partial<Settings>; seed?: number } = {}) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const asks: ServerScoreRequest[] = [];
  const core = new LobbyCore(
    newLobbyRecord("RAIDS", now),
    {
      now: () => now,
      send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]),
      judges: { ...JUDGES, on: false, ...opts.judges },
      judgeRng: mulberry32(3),
      serverEngine: !!opts.server,
      serverScore: (req) => void asks.push(req),
      ...(opts.searches ? { phase2Search: (req: Phase2SearchRequest) => void opts.searches!.push(req) } : {}),
    },
    library,
    mulberry32(opts.seed ?? 7),
    { ...DEFAULT_SETTINGS, boardIntroSeconds: 0, ...RAID_SETTINGS, raidOpening: true, ...opts.settings },
  );
  const all = <T extends Msg["t"]>(id: string, t: T) => (inbox.get(id) ?? []).filter((m) => m.t === t) as Extract<Msg, { t: T }>[];
  const last = <T extends Msg["t"]>(id: string, t: T) => all(id, t).at(-1);
  const take = <T extends Msg["t"]>(id: string, t: T) => {
    const out = all(id, t);
    inbox.set(id, (inbox.get(id) ?? []).filter((m) => m.t !== t));
    return out;
  };
  const advance = (ms: number) => {
    now += ms;
    while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  /** The engine server answers what it was asked (the moves' worth to the mover). */
  const serve = () => {
    serveAll(core, asks, worth);
  };
  return { core, last, take, advance, serve, asks, now: () => now };
}

/** Someone joins with an up-to-date app (it plays the boss's seed: hello's `seeded`). */
const join = (L: ReturnType<typeof raid>, name: string, device: "phone" | "computer", userId?: string) => L.core.connect(undefined, name, device, false, 1500, undefined, userId, null, null, false, {}, true);

/** A device's speed known (it can judge and check) and its Maia loaded (it can check Maia's moves). */
function ready(L: ReturnType<typeof raid>, ids: string[]) {
  for (const id of ids) {
    L.core.message(id, { t: "speed", nps: 800_000 });
    L.core.message(id, { t: "maiaReady" });
  }
}

/** Two people in a raid: `p1` a computer (the host), `p2` a phone; both up-to-date apps (their speed known, Maia loaded: they can check). */
function twoPeople(L: ReturnType<typeof raid>, speed = true) {
  join(L, "Cheat", "computer");
  join(L, "Friend", "phone");
  if (speed) ready(L, ["p1", "p2"]);
  L.core.message("p1", { t: "start" });
  L.advance(1000);
}

/** Plays the crowd's turns (greedy) and the host's scoring (honest numbers) until the boss is asked for a move. */
function untilBoss(L: ReturnType<typeof raid>, ids = ["p1", "p2"]) {
  // (Not the battle's intro: the boss's turn, its request out.)
  for (let i = 0; i < 300 && !(L.core.record.phase === "boss" && L.core.record.bossKey) && L.core.record.phase !== "results"; i++) {
    const phase = L.core.record.phase;
    if (phase === "play") {
      for (const id of ids) {
        const r = L.last(id, "round");
        if (r?.board && !L.core.record.round?.picks[id]) L.core.message(id, { t: "pick", key: r.key, move: greedy(r.board.fen, r.boss?.powers?.allowed ?? legalMoves(r.board.fen)) });
      }
    } else if (phase === "scoring") hostScores(L, ids);
    L.advance(1000);
  }
}

/** The host scores the round as a device would (its own numbers, every pick and bot scored). */
function hostScores(L: ReturnType<typeof raid>, ids: string[]) {
  for (const id of ids) {
    for (const req of L.take(id, "scoreRequest")) {
      const boards: BoardScore[] = req.jobs.map((j) => {
        const legal = j.allowed ?? legalMoves(j.fen);
        const bots = Object.fromEntries(j.bots.map((b) => [b.id, greedy(j.fen, legal)]));
        const moves = [...new Set([...legal])];
        const scored = Object.fromEntries(moves.map((m) => [m, worth(j.fen, m)]));
        const best = [...moves].sort((a, b) => scored[b]! - scored[a]!)[0]!;
        return { boardId: j.boardId, bestMove: best, bestExpected: scored[best]!, expectedAfter: scored, botPicks: bots, botThinkMs: {} };
      });
      L.core.message(id, { t: "scores", key: req.key, boards });
    }
  }
}

describe("the boss's move, played by two devices with one seed (the review's lying-host proof, turned around)", () => {
  it("a host that throws the boss's move each turn: the checker's honest move plays (the engine server's pick), the host is struck for each throw-sized one, and the crowd hasn't won in 8 moves", () => {
    const L = raid({ server: true });
    twoPeople(L);
    const played: { honest: string; got: string | null }[] = [];
    let crowdMoves = 0;
    let throws = 0;
    for (let i = 0; i < 600 && L.core.record.phase !== "results" && crowdMoves < 8; i++) {
      const phase = L.core.record.phase;
      if (phase === "boss" && L.core.record.bossKey) {
        const key = L.core.record.bossKey;
        const asked = ["p1", "p2"].flatMap((id) => L.take(id, "bossRequest").filter((r) => r.key === key).map((r) => ({ id, r })));
        for (const { id, r } of asked) {
          const allowed = r.allowed ?? legalMoves(r.fen);
          // (Both asked with one seed; once the thrower is benched, the other alone, with none.)
          if (asked.length === 2) expect(r.draw).toBe(asked[0]!.r.draw);
          const move = id === "p1" ? worstMove(r.fen, allowed) : honestMove(r.fen, allowed);
          L.core.message(id, { t: "bossMove", key: r.key, move });
          if (id === "p2") played.push({ honest: move, got: null });
        }
        // (A strike for each move BOSS_CHECK.throwLoss worse than the honest one: a throw. Smaller lies just never play.)
        for (const a of L.asks) if (a.moves.length === 2 && Math.abs(worth(a.fen, a.moves[0]!) - worth(a.fen, a.moves[1]!)) >= BOSS_CHECK.throwLoss) throws++;
        L.serve();
        const b = L.last("p2", "boss");
        if (played.length && played.at(-1)!.got === null && b?.boss.lastMove) played.at(-1)!.got = b.boss.lastMove.move;
      } else if (phase === "play") {
        for (const id of ["p1", "p2"]) {
          const r = L.last(id, "round");
          if (r?.board && !L.core.record.round?.picks[id]) L.core.message(id, { t: "pick", key: r.key, move: greedy(r.board.fen, r.boss?.powers?.allowed ?? legalMoves(r.board.fen)) });
        }
        if (Object.keys(L.core.record.round?.picks ?? {}).length === 2) crowdMoves++;
      } else if (phase === "scoring") hostScores(L, ["p1", "p2"]);
      L.advance(1000);
    }
    const asked = played.filter((p) => p.got !== null);
    expect(asked.length).toBeGreaterThanOrEqual(4);
    // Every boss move that played was the honest one: the thrower's never.
    for (const p of asked) expect(p.got).toBe(p.honest);
    // A strike for each throw (benched at JUDGES.strikes: it hosts nothing more), none for the smaller lies.
    expect(L.core.record.judges!.devices.p1!.strikes).toBe(Math.min(throws, JUDGES.strikes));
    // The crowd hasn't won in 8 moves (the review's host won in 8).
    const won = L.core.record.phase === "results" && L.core.humanResults().every((r) => r.teamWon === true);
    expect(won).toBe(false);
  });

  it("two honest devices: one seed to both, the same move plays at once, the engine server isn't asked, and the match stays vouched", async () => {
    const L = raid({ server: true, judges: { on: true } });
    twoPeople(L);
    let bossMoves = 0;
    const draws: number[] = [];
    for (let i = 0; i < 400 && L.core.record.phase !== "results" && bossMoves < 3; i++) {
      const phase = L.core.record.phase;
      if (phase === "boss" && L.core.record.bossKey) {
        const key = L.core.record.bossKey;
        const reqs = ["p1", "p2"].flatMap((id) => L.take(id, "bossRequest").filter((r) => r.key === key).map((r) => ({ id, r })));
        if (reqs.length) {
          expect(reqs.map((x) => x.id).sort()).toEqual(["p1", "p2"]);
          expect(reqs[0]!.r.draw).toBe(reqs[1]!.r.draw);
          draws.push(reqs[0]!.r.draw!);
          for (const { id, r } of reqs) L.core.message(id, { t: "bossMove", key: r.key, move: honestMove(r.fen, r.allowed ?? legalMoves(r.fen)) });
          bossMoves++;
        }
      } else if (phase === "play") {
        for (const id of ["p1", "p2"]) {
          const r = L.last(id, "round");
          if (r?.board && !L.core.record.round?.picks[id]) L.core.message(id, { t: "pick", key: r.key, move: greedy(r.board.fen, r.boss?.powers?.allowed ?? legalMoves(r.board.fen)) });
        }
      } else if (phase === "scoring") {
        // (Judging on: both devices judge each round, honestly.)
        for (const id of ["p1", "p2"]) {
          for (const m of L.take(id, "judge")) for (const job of m.jobs) L.core.message(id, { t: "judged", key: m.key, id: job.id, report: await runJudgeJob(fixed, job) });
        }
      }
      L.advance(1000);
    }
    expect(bossMoves).toBe(3);
    // A fresh seed each move.
    expect(new Set(draws).size).toBe(3);
    expect(L.asks.filter((a) => a.id.startsWith("boss:"))).toEqual([]);
    expect(L.core.record.unvouched).toBeUndefined();
  });

  it("a weak boss's move is asked with the easy stand-in's rating, the same to the host and the checker; one in the bridge band isn't (Dec 23)", () => {
    const asked = (settings: Partial<Settings>) => {
      // (Hollow: a boss 100 under the lobby's strength, which the ratings below are of.)
      const L = raid({ server: true, settings: { bossId: "hollow", ...settings } });
      twoPeople(L);
      untilBoss(L);
      return ["p1", "p2"].map((id) => L.last(id, "bossRequest")!.easy);
    };
    // (Two people pick, so his rating comes from his strength, not `bossAloneMaia`: BOSS_BRAIN.maiaRating.)
    expect(asked({ bossDifficulty: -800 })).toEqual([600, 600]);
    expect(asked({ bossDifficulty: 500 })).toEqual([2000, 2000]);
    expect(asked({ bossDifficulty: 750 })).toEqual([2500, 2500]);
    expect(asked({ bossDifficulty: 1150 })).toEqual([undefined, undefined]);
  });

  it("two different moves and no engine server: the host's plays, and the match is unvouched (it pays as a solo game)", () => {
    const L = raid();
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    const r = L.last("p1", "bossRequest")!;
    const allowed = r.allowed ?? legalMoves(r.fen);
    const [a, b] = [honestMove(r.fen, allowed), allowed.find((m) => m !== honestMove(r.fen, allowed))!];
    // (The host scored the rounds before it (judging off here): cleared, to see the boss's own reason.)
    L.core.record.unvouched = undefined;
    L.core.message("p2", { t: "bossMove", key, move: b });
    // (One answer in: the host's still to come.)
    expect(L.core.record.bossKey).toBe(key);
    L.core.message("p1", { t: "bossMove", key, move: a });
    expect(L.core.record.bossKey).toBeUndefined();
    L.advance(20_000);
    expect(L.last("p2", "boss")!.boss.lastMove!.move).toBe(a);
    expect(L.core.record.unvouched).toMatch(/differently/);
  });

  it("a junk answer (a move the turn can't play) gets its device a strike and is dropped: the other's stands alone, unvouched", () => {
    const L = raid();
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    const r = L.last("p1", "bossRequest")!;
    const move = honestMove(r.fen, r.allowed ?? legalMoves(r.fen));
    L.core.record.unvouched = undefined;
    L.core.message("p2", { t: "bossMove", key, move: "a1a8" });
    expect(L.core.record.judges!.devices.p2!.strikes).toBe(1);
    expect(L.core.record.bossCheck!.answers).toEqual({});
    L.core.message("p1", { t: "bossMove", key, move });
    L.advance(BOSS_CHECK.waitMs + 100);
    expect(L.last("p2", "boss")!.boss.lastMove!.move).toBe(move);
    expect(L.core.record.unvouched).toMatch(/no second device/);
  });

  it("the held pieces' rule (Eric, Dec 4): an answer taking a piece his power held on the crowd's last turn is junk (a strike); the other's plays", () => {
    const L = raid();
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    // (The board as his turn stands, set up for it: his knight beside your queen, which his power held on your last turn.)
    const runner = (L.core as unknown as { runner: MatchRunner }).runner;
    const board = runner.boards.get(runner.state.boards[0]!)!;
    const fen = runner.state.boss!.crowdSide === "w" ? "4k3/8/8/8/8/4n3/6PP/3Q3K b - - 0 1" : "3q3k/6pp/4N3/8/8/8/8/4K3 w - - 0 1";
    const [take, queen] = runner.state.boss!.crowdSide === "w" ? ["e3d1", "d1"] : ["e6d8", "d8"];
    runner.boards.set(board.id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen }] });
    runner.state = { ...runner.state, boss: { ...runner.state.boss!, heldSafe: { at: runner.state.boss!.crowdMoves, squares: [queen] } } };
    expect(legalMoves(fen)).toContain(take);
    expect(runner.bossAllowed()).not.toContain(take);
    L.core.record.unvouched = undefined;
    L.core.message("p2", { t: "bossMove", key, move: take });
    expect(L.core.record.judges!.devices.p2!.strikes).toBe(1);
    expect(L.core.record.bossCheck!.answers).toEqual({});
    const move = honestMove(fen, runner.bossAllowed()!);
    L.core.message("p1", { t: "bossMove", key, move });
    L.advance(BOSS_CHECK.waitMs + 100);
    expect(L.last("p2", "boss")!.boss.lastMove!.move).toBe(move);
    expect(pieceAt(runner.boards.get(board.id)!.fen, queen)?.type).toBe("q");
  });

  it("the held pieces' rule's swing (the review of #1241, finding 1): two answers differ and the better takes a held pawn for too big a swing: the other plays, nobody is struck", () => {
    const L = raid({ server: true, settings: { bossId: "gingerbread" } });
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    // (The reviewer's board: his queen can take your pawn on d4, which Ginger held on your last turn, or step aside; the pawn then
    // takes his rook. The same board turned around when the crowd plays black.)
    const runner = (L.core as unknown as { runner: MatchRunner }).runner;
    const board = runner.boards.get(runner.state.boards[0]!)!;
    const white = runner.state.boss!.crowdSide === "w";
    const fen = white ? "2k5/8/8/2q1r3/3P4/8/8/7K b - - 0 1" : "7k/8/8/3p4/2Q1R3/8/8/2K5 w - - 0 1";
    const [rule, take, pawn] = white ? ["c5a7", "c5d4", "d4"] : ["c4a2", "c4d5", "d5"];
    runner.boards.set(board.id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen }] });
    runner.state = { ...runner.state, boss: { ...runner.state.boss!, heldSafe: { at: runner.state.boss!.crowdMoves, squares: [pawn] } } };
    // (A held pawn taken without check: the hard rule allows it; only the swing bars it.)
    expect(runner.bossAllowed() ?? legalMoves(fen)).toContain(take);
    expect(runner.bossHeldPawns()).toEqual([pawn]);
    // (The checker drops and comes back: both asked again, on this board.) The request carries the held pawns, for his move's swing check.
    const token = L.core.record.humans.find((h) => h.id === "p2")!.token;
    L.core.disconnect("p2");
    L.core.connect(token, "Friend", "phone", false, 1500, undefined, undefined, null, null, false, {}, true);
    for (const id of ["p1", "p2"]) expect(L.last(id, "bossRequest")).toMatchObject({ key, fen, held: [pawn] });
    L.core.record.unvouched = undefined;
    // The host followed the rule; the checker (an older app, which ignores `held`) took the pawn.
    L.core.message("p1", { t: "bossMove", key, move: rule });
    L.core.message("p2", { t: "bossMove", key, move: take });
    expect(L.asks.map((a) => [...a.moves].sort())).toEqual([[rule, take].sort()]);
    // The engine server scores the capture far better for him (as the reviewer's 0.95 and 0.1): a throw-sized gap.
    expect(0.95 - 0.1).toBeGreaterThanOrEqual(BOSS_CHECK.throwLoss);
    serveAll(L.core, L.asks, (_fen, m) => (m === take ? 0.95 : 0.1));
    L.advance(20_000);
    expect(L.last("p2", "boss")!.boss.lastMove!.move).toBe(rule);
    expect(pieceAt(runner.boards.get(board.id)!.fen, pawn)?.type).toBe("p");
    expect(L.core.record.judges?.devices.p1?.strikes ?? 0).toBe(0);
    expect(L.core.record.judges?.devices.p2?.strikes ?? 0).toBe(0);
  });

  it("a page back from a phone's sleep on a second socket (hello's `awake`): the host stays ready with Maia and is told its work once, another player's waking asks nobody; a seat that dropped comes back as ever", () => {
    const L = raid();
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    const person = (id: string) => L.core.record.humans.find((h) => h.id === id)!;
    const hello = (id: string) => {
      for (const p of ["p1", "p2"]) for (const t of ["bossRequest", "welcome"] as const) L.take(p, t);
      expect(L.core.connect(person(id).token, person(id).name, "computer", false, 1500, undefined, undefined, null, null, false, {}, true, false, false, false, true)).toEqual({ ok: true, playerId: id });
      L.core.resendTo(id);
      return ["p1", "p2"].map((p) => L.take(p, "bossRequest").length);
    };
    const timer = { ...L.core.record.timer };
    // (The host: once, as what it was asked during the sleep may have gone with the old socket. Its app does it once: net.ts `work`.)
    expect(hello("p1")[0]).toBe(1);
    expect(hello("p2")[0]).toBe(0);
    expect([person("p1").maiaReady, person("p2").maiaReady, L.core.record.hostId, L.core.record.bossKey]).toEqual([true, true, "p1", key]);
    expect(L.core.record.timer).toEqual(timer);
    // Truly gone, and back, its hello still saying `awake`: the server goes by the seat it saw drop. Its Maia is asked about anew, and the work with it.
    L.core.disconnect("p2");
    expect(hello("p2").every((n) => n > 0)).toBe(true);
    expect(person("p2").maiaReady).toBeUndefined();
  });

  it("the boss's checker back, waking or after a drop: once its new socket is known it's asked its unanswered check again and told to load Maia; once it has answered, nothing", () => {
    for (const awake of [true, false]) {
      const L = raid();
      twoPeople(L);
      untilBoss(L);
      const key = L.core.record.bossKey!;
      expect(L.core.record.bossCheck!.asked).toEqual(["p1", "p2"]);
      L.core.record.bossBrain ??= { brain: "maia", rating: 1500 } as never;
      L.core.record.bossLoaders = ["p2"];
      const back = () => {
        const { token, name } = L.core.record.humans.find((h) => h.id === "p2")!;
        if (!awake) L.core.disconnect("p2");
        L.core.connect(token, name, "phone", false, 1500, undefined, undefined, null, null, false, {}, true, false, false, false, awake);
        // (What connect() says goes to the sockets the server already knew: this one is known from here, as lobby-do.ts has it.)
        for (const t of ["bossRequest", "bossBrain"] as const) L.take("p2", t);
        L.core.resendTo("p2");
        return [L.take("p2", "bossRequest").map((m) => m.key), L.take("p2", "bossBrain").map((m) => m.check)];
      };
      expect(back(), `awake: ${awake}`).toEqual([[key], [true]]);
      L.core.record.bossCheck!.answers.p2 = { move: "a1a2" } as never;
      expect(back()[0], `awake: ${awake}, answered`).toEqual([]);
    }
  });

  it("the checker silent: the host's move waits BOSS_CHECK.waitMs, then plays alone (unvouched); a stranger's answer counts for nothing", () => {
    const L = raid();
    twoPeople(L);
    join(L, "Stranger", "computer");
    untilBoss(L);
    const key = L.core.record.bossKey!;
    const r = L.last("p1", "bossRequest")!;
    const move = honestMove(r.fen, r.allowed ?? legalMoves(r.fen));
    L.core.record.unvouched = undefined;
    // (The third person, with no speed known, isn't asked: its answer is ignored.)
    L.core.message("p3", { t: "bossMove", key, move });
    L.core.message("p1", { t: "bossMove", key, move });
    expect(L.core.record.bossKey).toBe(key);
    L.advance(BOSS_CHECK.waitMs - 500);
    expect(L.core.record.bossKey).toBe(key);
    L.advance(1000);
    expect(L.core.record.bossKey).toBeUndefined();
    expect(L.core.record.unvouched).toMatch(/no second device/);
  });

  // (The crash hunt online, Dec 23: two devices slower than their window were asked in turn forever, each late answer dropped.)
  it("no device answers in its window: each is asked once, the third too, then the battle goes on; never the first two in turn forever", () => {
    const L = raid();
    join(L, "Third", "phone");
    twoPeople(L);
    L.core.message(L.core.record.hostId!, { t: "start" });
    L.advance(1000);
    ready(L, ["p3"]);
    untilBoss(L, ["p1", "p2", "p3"]);
    const key = L.core.record.bossKey!;
    const hosts = new Set<string | null>();
    for (let i = 0; i < 90 && L.core.record.bossKey === key; i++) {
      hosts.add(L.core.record.hostId);
      L.advance(1000);
    }
    expect([...hosts].sort()).toEqual(["p1", "p2", "p3"]);
    expect(L.core.record.bossKey).not.toBe(key);
  });

  it("no device answers in its window, but one's answer came late: it's the move that plays, never a random one; the match is unvouched", () => {
    const L = raid();
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    const r = L.last("p1", "bossRequest")!;
    const move = honestMove(r.fen, r.allowed ?? legalMoves(r.fen));
    L.core.record.unvouched = undefined;
    const first = L.core.record.hostId!;
    for (let i = 0; i < 40 && L.core.record.hostId === first; i++) L.advance(1000);
    expect(L.core.record.bossKey).toBe(key);
    // (The first host's, its window over, the second's running.)
    const second = L.core.record.hostId!;
    L.core.record.bossCheck!.asked = [second];
    L.core.message(first, { t: "bossMove", key, move });
    for (let i = 0; i < 40 && L.core.record.bossKey === key; i++) L.advance(1000);
    expect(L.last("p1", "boss")!.boss.lastMove!.move).toBe(move);
    expect(L.core.record.unvouched).toMatch(/late/);
  });

  /** A raid of two at the boss's turn, both devices' windows over with no answer; the engine server's searches in `searches`. */
  function unanswered(searches?: Phase2SearchRequest[], opts: Parameters<typeof raid>[0] = {}, atTurn?: (L: ReturnType<typeof raid>) => void) {
    const L = raid({ ...opts, searches });
    twoPeople(L);
    untilBoss(L);
    atTurn?.(L);
    const key = L.core.record.bossKey!;
    const r = L.last("p1", "bossRequest")!;
    const best = honestMove(r.fen, r.allowed ?? legalMoves(r.fen));
    L.core.record.unvouched = undefined;
    for (let i = 0; i < 60 && L.core.record.bossKey === key && !searches?.length; i++) L.advance(1000);
    return { L, key, r, best };
  }

  it("when no device answers in time, the engine server plays the boss's move: one search on the matches' own budget, the match still vouched", () => {
    const searches: Phase2SearchRequest[] = [];
    const { L, key, r, best } = unanswered(searches);
    expect(L.core.record.bossKey).toBe(key);
    expect(searches).toHaveLength(1);
    expect(searches[0]).toMatchObject({ fen: r.fen });
    expect([searches[0]!.boss, searches[0]!.referee]).toEqual([undefined, undefined]);
    // (Its best move scored 1 and every other 0: the one it plays, whatever the strength's draw.)
    L.core.phase2Searched(searches[0]!.id, legalMoves(r.fen).map((move) => ({ move, expected: move === best ? 1 : 0 })));
    expect(L.last("p1", "boss")!.boss.lastMove!.move).toBe(best);
    expect(L.core.record.unvouched).toBeUndefined();
  });

  // (The review of the crash hunt's third PR, Dec 24: a floor 1 boss gave away 13.5 points a move on a device and 1.0 on the server.)
  it("the engine server's move is as weak as a device's: a low floor's boss draws as the easy stand-in does, for a slip too", () => {
    const at = (kind: "elo" | "stumble") => {
      const lost = { server: 0, device: 0, strong: 0 };
      const searches: Phase2SearchRequest[] = [];
      const { L, r } = unanswered(searches, { settings: { ...towerPartySettings(floorSettings(newRun(5, towerPool()))), towerFloor: 1 } }, (L) => (L.core.record.bossKind = kind));
      const scores = (r.allowed ?? legalMoves(r.fen)).map((move, i) => ({ move, expected: 0.6 - i * 0.02 }));
      const loss = (move: string) => (0.6 - scores.find((x) => x.move === move)!.expected) * 100;
      expect(r.easy).toBeLessThan(BOSS_STAND_IN.upTo);
      // (One turn's answer drawn many times over: the move it would play, noted instead of played.)
      (L.core as unknown as { playBoss(move: string): void }).playBoss = (move) => void (lost.server += loss(move));
      const rng = mulberry32(11);
      for (let i = 0; i < 400; i++) {
        L.core.phase2Searched(searches[0]!.id, scores);
        lost.device += loss(easyDraw(r.fen, scores, r.easy!, rng));
        lost.strong += loss(bossMoveFromScores(scores, kind, r.elo, rng)!);
      }
      return lost;
    };
    for (const kind of ["elo", "stumble"] as const) {
      const { server, device, strong } = at(kind);
      expect(device, kind).toBeGreaterThan(strong * 2);
      expect(server / device, kind).toBeGreaterThan(0.75);
      expect(server / device, kind).toBeLessThan(1.33);
    }
  });

  it("the engine server is asked at the strength the devices were: his own rules' for this move (Armored Birdie's), not his level's", () => {
    const searches: Phase2SearchRequest[] = [];
    // (After his fall: BossRules.brainNow, armoredBrain.)
    const { L } = unanswered(searches, { settings: { bossId: "birdie", bossUnfinished: true } }, (L) => {
      const runner = (L.core as unknown as { runner: MatchRunner }).runner;
      (runner.state.boss!.powers!.birdie as { fell?: unknown }).fell = true;
    });
    const runner = (L.core as unknown as { runner: MatchRunner }).runner;
    const asked = runner.brainNow(L.core.record.bossBrain?.rating ?? null).elo;
    expect(asked).toBeGreaterThan(runner.bossEloNow());
    expect(L.core.record.recluse1!.elo).toBe(asked);
  });

  it("a raid where nobody answers asks 3 devices, not everyone; a late answer plays as soon as the window running then is over", () => {
    const eight = (late: boolean) => {
      const L = raid();
      for (let i = 3; i <= 8; i++) join(L, `Seat ${i}`, "phone");
      twoPeople(L);
      const ids = L.core.record.humans.map((h) => h.id);
      untilBoss(L, ids);
      const key = L.core.record.bossKey!;
      const first = L.core.record.hostId!;
      const r = L.last(first, "bossRequest")!;
      const from = L.now();
      const hosts = new Set<string | null>();
      for (let i = 0; i < 200 && L.core.record.bossKey === key; i++) {
        hosts.add(L.core.record.hostId);
        if (late && hosts.size === 2 && !L.core.record.bossLate) L.core.message(first, { t: "bossMove", key, move: (r.allowed ?? legalMoves(r.fen))[0]! });
        L.advance(1000);
      }
      return { asked: hosts.size, seconds: (L.now() - from) / 1000 };
    };
    expect(eight(false).asked).toBe(JUDGES.hostAsks);
    expect(eight(true).asked).toBe(2);
  });

  it("the last device asked answers late, while the server searches: kept, and it plays if the server can't (a party of 1 and of 2)", () => {
    for (const people of [1, 2]) {
      const searches: Phase2SearchRequest[] = [];
      const L = raid({ searches });
      if (people === 2) twoPeople(L);
      else {
        join(L, "Alone", "computer");
        ready(L, ["p1"]);
        L.core.message("p1", { t: "start" });
        L.advance(1000);
      }
      untilBoss(L, people === 2 ? undefined : ["p1"]);
      const key = L.core.record.bossKey!;
      for (let i = 0; i < 60 && !searches.length; i++) L.advance(1000);
      const last = L.core.record.hostId!;
      const r = L.last(last, "bossRequest")!;
      const move = honestMove(r.fen, r.allowed ?? legalMoves(r.fen));
      L.core.record.unvouched = undefined;
      L.core.message(last, { t: "bossMove", key, move });
      expect(L.core.record.bossKey, "the server's search still runs").toBe(key);
      L.core.phase2Searched(searches[0]!.id, null);
      expect(L.last("p1", "boss")!.boss.lastMove!.move, `${people}`).toBe(move);
      expect(L.core.record.unvouched).toMatch(/late/);
    }
  });

  it("a late answer in a checked raid: the engine server is asked as that window ends, so the match stays vouched; the late answer plays only if the server can't", () => {
    for (const can of [true, false]) {
      const searches: Phase2SearchRequest[] = [];
      const L = raid({ searches, seed: 8 });
      join(L, "Third", "phone");
      twoPeople(L);
      ready(L, ["p3"]);
      untilBoss(L, ["p1", "p2", "p3"]);
      const key = L.core.record.bossKey!;
      const first = L.core.record.hostId!;
      const r = L.last(first, "bossRequest")!;
      const allowed = r.allowed ?? legalMoves(r.fen);
      const best = honestMove(r.fen, allowed);
      const late = allowed.find((m) => m !== best)!;
      expect(late).toBeTruthy();
      L.core.record.unvouched = undefined;
      expect(L.core.record.bossCheck!.draw).toBeGreaterThan(0);
      for (let i = 0; i < 40 && L.core.record.hostId === first; i++) L.advance(1000);
      const second = L.core.record.hostId!;
      // (The first isn't this window's checker, whose answer would count as one in time.)
      L.core.record.bossCheck!.asked = L.core.record.bossCheck!.asked.filter((id) => id !== first);
      L.core.message(first, { t: "bossMove", key, move: late });
      expect(L.core.record.bossLate?.move).toBe(late);
      for (let i = 0; i < 40 && !searches.length && L.core.record.bossKey === key; i++) L.advance(1000);
      expect(searches).toHaveLength(1);
      expect(L.core.record.hostId, "no third window").toBe(second);
      L.core.phase2Searched(searches[0]!.id, can ? legalMoves(r.fen).map((move) => ({ move, expected: move === best ? 1 : 0 })) : null);
      expect(L.last("p1", "boss")!.boss.lastMove!.move).toBe(can ? best : late);
      if (can) expect(L.core.record.unvouched).toBeUndefined();
      else expect(L.core.record.unvouched).toMatch(/late/);
    }
  });

  it("the engine server's move keeps the held pieces' rule: a held pawn whose capture swings the game is never taken, however well it scores", () => {
    const searches: Phase2SearchRequest[] = [];
    // (The board of the held pieces' swing, above.)
    let [fen, take] = ["", ""];
    const { L } = unanswered(searches, { settings: { bossId: "gingerbread" } }, (L) => {
      const runner = (L.core as unknown as { runner: MatchRunner }).runner;
      const board = runner.boards.get(runner.state.boards[0]!)!;
      const white = runner.state.boss!.crowdSide === "w";
      fen = white ? "2k5/8/8/2q1r3/3P4/8/8/7K b - - 0 1" : "7k/8/8/3p4/2Q1R3/8/8/2K5 w - - 0 1";
      take = white ? "c5d4" : "c4d5";
      runner.boards.set(board.id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen }] });
      runner.state = { ...runner.state, boss: { ...runner.state.boss!, heldSafe: { at: runner.state.boss!.crowdMoves, squares: [take.slice(2)] } } };
      expect(runner.bossHeldPawns()).toEqual([take.slice(2)]);
      expect(runner.bossAllowed() ?? legalMoves(fen)).toContain(take);
    });
    expect(searches[0]!.fen).toBe(fen);
    // (Drawn many times over: the move it would play, noted instead of played.)
    const played: string[] = [];
    (L.core as unknown as { playBoss(move: string): void }).playBoss = (move) => void played.push(move);
    for (let i = 0; i < 100; i++) L.core.phase2Searched(searches[0]!.id, legalMoves(fen).map((move) => ({ move, expected: move === take ? 0.98 : 0.3 })));
    expect(played).toHaveLength(100);
    expect(played).not.toContain(take);
  });

  it("a late answer the turn doesn't allow is never kept: the next device's window runs on, and the server's move plays", () => {
    const searches: Phase2SearchRequest[] = [];
    const L = raid({ searches });
    twoPeople(L);
    untilBoss(L);
    const key = L.core.record.bossKey!;
    const first = L.core.record.hostId!;
    const r = L.last(first, "bossRequest")!;
    for (let i = 0; i < 40 && L.core.record.hostId === first; i++) L.advance(1000);
    L.core.record.bossCheck!.asked = [L.core.record.hostId!];
    for (const move of ["e4e4", "zz", "a1h8q", ""]) L.core.message(first, { t: "bossMove", key, move });
    expect(L.core.record.bossLate).toBeUndefined();
    for (let i = 0; i < 40 && !searches.length; i++) L.advance(1000);
    expect(searches).toHaveLength(1);
    const best = honestMove(r.fen, r.allowed ?? legalMoves(r.fen));
    L.core.phase2Searched(searches[0]!.id, legalMoves(r.fen).map((move) => ({ move, expected: move === best ? 1 : 0 })));
    expect(L.last("p1", "boss")!.boss.lastMove!.move).toBe(best);
  });

  it("the engine server can't either (refused, never back, none set up): the battle goes on after its one search, unvouched, and never ends as no result", () => {
    for (const how of ["refused", "lost", "none"] as const) {
      const searches: Phase2SearchRequest[] = [];
      const { L, key } = unanswered(how === "none" ? undefined : searches);
      if (how === "refused") L.core.phase2Searched(searches[0]!.id, null);
      for (let i = 0; i < 40 && L.core.record.bossKey === key; i++) L.advance(1000);
      expect(searches, how).toHaveLength(how === "none" ? 0 : 1);
      expect(L.last("p1", "boss")!.boss.lastMove, how).toBeTruthy();
      expect(L.core.record.unvouched, how).toMatch(/no device/);
      expect(L.last("p1", "boss")!.boss.result, how).toBeFalsy();
    }
  });

  it("one person alone: their device's move plays at once; the match is unvouched, unranked, and its XP game is capped as a solo game's", () => {
    const L = raid();
    join(L, "Alone", "computer", "user-1");
    L.core.message("p1", { t: "speed", nps: 800_000 });
    L.core.message("p1", { t: "start" });
    L.advance(1000);
    untilBoss(L, ["p1"]);
    const r = L.last("p1", "bossRequest")!;
    // (Nobody to check it: no seed, the device plays as it always has.)
    expect(r.draw).toBeUndefined();
    L.core.message("p1", { t: "bossMove", key: r.key, move: honestMove(r.fen, r.allowed ?? legalMoves(r.fen)) });
    expect(L.core.record.bossKey).toBeUndefined();
    expect(L.core.record.unvouched).toBeTruthy();
    expect(L.core.ranked()).toBe(false);
    const game = lobbyXpGame(L.core.record, { playerId: "p1", placement: 1, teamWon: true }, "user-1", { moves: 20, ms: 600_000 }, "boss", [], true, L.now());
    expect(game.cap).toBe("solo");
  });

  it("a round the host scores alone (under two judging devices) unvouches the match; a judged one doesn't", () => {
    const L = raid({ judges: { on: true } });
    L.core.connect(undefined, "Alone", "computer", false, 1500);
    L.core.message("p1", { t: "start" });
    L.advance(1000);
    expect(L.core.record.unvouched).toBeUndefined();
    untilBoss(L, ["p1"]);
    // (It's the boss's turn or a round was scored: either way one device alone.)
    for (let i = 0; i < 100 && !L.core.record.unvouched; i++) {
      if (L.core.record.phase === "boss") {
        const r = L.last("p1", "bossRequest");
        if (r && r.key === L.core.record.bossKey) L.core.message("p1", { t: "bossMove", key: r.key, move: honestMove(r.fen, r.allowed ?? legalMoves(r.fen)) });
      }
      untilBoss(L, ["p1"]);
      L.advance(1000);
    }
    expect(L.core.record.unvouched).toBeTruthy();
    const game = lobbyXpGame(L.core.record, { playerId: "p1", placement: 1, teamWon: true }, "user-1", { moves: 20, ms: 600_000 }, "boss", [], true, L.now());
    expect(game.cap).toBe("solo");
    const vouched = lobbyXpGame({ ...L.core.record, unvouched: undefined, auto: { fillAt: null } }, { playerId: "p1", placement: 1, teamWon: true }, "user-1", { moves: 20, ms: 600_000 }, "boss", [], true, L.now());
    expect(vouched.cap).toBeNull();
  });
});

describe("a Battle Tower floor online (the review of #991: the floor's draw to both devices; no throw strike on a looser draw)", () => {
  type Req = Extract<Msg, { t: "bossRequest" }>;
  /** A tower floor's room (its first floor's bosses; `floor`: the floor it plays as), two people on up-to-date apps, Maia loaded. */
  function floorRoom(floor = 1) {
    const L = raid({ server: true, settings: { ...towerPartySettings(floorSettings(newRun(5, towerPool()))), towerFloor: floor } });
    twoPeople(L);
    return L;
  }
  /** Boss turns (both devices honest) until one asks both for Maia's move: its key and the two requests. */
  function maiaTurn(L: ReturnType<typeof raid>): { key: string; reqs: { id: string; r: Req }[] } {
    for (let i = 0; i < 8; i++) {
      untilBoss(L);
      const key = L.core.record.bossKey!;
      const reqs = ["p1", "p2"].flatMap((id) => L.take(id, "bossRequest").filter((r) => r.key === key).map((r) => ({ id, r })));
      if (reqs.length === 2 && reqs.every((x) => x.r.brain)) return { key, reqs };
      for (const { id, r } of reqs) L.core.message(id, { t: "bossMove", key, move: honestMove(r.fen, r.allowed ?? legalMoves(r.fen)) });
      L.advance(1000);
    }
    throw new Error("no boss turn on Maia");
  }
  /** A Maia box as the app's: its likeliest moves (by worth) and its own draw from the seed at the temperature asked; `asked` records how. */
  const maiaBox = (asked: { temperature: number; topP: number }[]): HumanEngineLike => ({
    ready: () => true,
    candidates: async (fen, _rating, allowed, o) => {
      asked.push({ temperature: o.temperature, topP: o.topP });
      const moves = [...(allowed ?? legalMoves(fen))].sort((a, b) => worth(fen, b) - worth(fen, a) || (a < b ? -1 : 1)).slice(0, 8);
      const w = moves.map((_, i) => Math.pow(1 / (i + 1), 1 / o.temperature));
      let r = mulberry32(o.seed!)() * w.reduce((a, b) => a + b, 0);
      const best = moves.find((_, i) => (r -= w[i]!) < 0) ?? moves.at(-1)!;
      return { best, moves: moves.map((move, i) => ({ move, p: w[i]! })), ms: 50 };
    },
  });
  const struck = (L: ReturnType<typeof raid>) => ["p1", "p2"].map((id) => L.core.record.judges!.devices[id]!.strikes);
  const played = (L: ReturnType<typeof raid>) => L.last("p2", "boss")?.boss.lastMove?.move;

  it("floor 1: the host's and the checker's requests carry the floor's draw (brain.draw); from one position and seed, the two pick the same move, Maia asked at the floor's temperature", async () => {
    const L = floorRoom(1);
    expect(L.core.record.bossBrain).toMatchObject({ draw: floorDraw(1) });
    const { reqs } = maiaTurn(L);
    const [host, checker] = [reqs.find((x) => x.id === L.core.record.hostId)!.r, reqs.find((x) => x.id !== L.core.record.hostId)!.r];
    expect(host.brain).toEqual({ brain: L.core.record.bossBrain!.brain, rating: expect.any(Number), draw: floorDraw(1) });
    expect(checker.brain).toEqual(host.brain);
    expect([checker.fen, checker.draw]).toEqual([host.fen, host.draw]);
    // (Each device's pick as the app's hostBoss makes it: the request's brain, its seed for the random source and Maia's draw.)
    const asked: { temperature: number; topP: number }[] = [];
    const pick = (r: Req) => bossMoveFrom(fixed, r.fen, r.elo, r.nodes, r.stumble ? "stumble" : "elo", mulberry32(r.draw!), DEFAULT_SETTINGS.kingStrikeLoss, bossGuardFrom(DEFAULT_SETTINGS), r.allowed ?? null, { ...r.brain!, seed: r.draw!, engine: maiaBox(asked) }, null, null, true);
    const [a, b] = [await pick(host), await pick(checker)];
    expect(b).toBe(a);
    expect(asked).toEqual([0, 1].map(() => ({ temperature: floorDraw(1).temperature, topP: floorDraw(1).topP })));
  });

  it("floor 1 (a looser draw): two different moves, one throw-sized worse, Maia's against a fallback or two Maia (an older app's draw): the better plays, nobody struck; floor 10 (BOSS_BRAIN's own draw): struck as anywhere", () => {
    for (const [floor, both] of [[1, false], [1, true], [10, true]] as const) {
      const L = floorRoom(floor);
      const { key, reqs } = maiaTurn(L);
      const r = reqs[0]!.r;
      const allowed = r.allowed ?? legalMoves(r.fen);
      const good = honestMove(r.fen, allowed);
      const slip = allowed.find((m) => m !== good)!;
      // (p1's Maia slips; p2's is a fallback to Stockfish, or Maia too.)
      for (const { id } of reqs) L.core.message(id, { t: "bossMove", key, move: id === "p1" ? slip : good, ...(id === "p1" || both ? { by: "maia" as const } : {}) });
      serveAll(L.core, L.asks, (_, move) => (move === slip ? 0.9 - BOSS_CHECK.throwLoss - 0.01 : 0.9));
      expect([floor, both, played(L)]).toEqual([floor, both, good]);
      expect([floor, both, struck(L)]).toEqual([floor, both, floor === 1 ? [0, 0] : [1, 0]]);
    }
  });
});
