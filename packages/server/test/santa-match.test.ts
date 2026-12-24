import { describe, expect, it, vi } from "vitest";
import { BOSS_POWERS, CLAUS_CRATE, DEFAULT_SETTINGS, FAIRPLAY, RECLUSE_ONLINE, SANTA_MATCH, SNOWMAN_MATCH, cpFromExpected, expectedFromCp, mulberry32, santaMatchSettings, type Settings } from "@chessroyale/core";
import { legalMoves, type MatchRunner, type MoveScore, type ScoreJob, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, PARTY_ONLY, lobbyClosing, newLobbyRecord, refereeBoard, type LobbyRecord, type PendingResult } from "../src/lobby.ts";
import type { Phase2SearchRequest } from "../src/bosses/recluse.ts";
import { rideAnswer, rideAsks, rideHeard, rideStart, rideTop } from "../src/bosses/santa-ride.ts";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { handleAdmin } from "../src/admin.ts";
import { caseOf, decide, raiseCase, setCase, type FairRecord } from "../src/fairplay.ts";
import { clausCrateWon, lockerState } from "../src/locker.ts";
import { SANTA_DAY_FULL, SANTA_MATCH_ON, SIGN_IN_FOR_SANTA, TOO_FEW_JUDGED, TOO_MANY_UNCOUNTED, clausHoldOf, pruneSantaMatches, releaseClausHold, santaMatchId, santaParty, santaPrize, santaPrizeResponse, settleSantaWin, startSantaMatch, voidClausHold, type SantaLimits } from "../src/santa-match.ts";
import { askedRun } from "../src/santa-run.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it. As recluse-online.test.ts.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, serverAllMovesAt: async () => null, warmEngine: async () => false }));
const { Lobby, santaWin, writeResult } = await import("../src/lobby-do.ts");

/**
 * Santa's match refereed on the server and its prize (Eric, Dec 18; santa-match.ts; lobby.ts "A refereed match"): the server plays his
 * moves and scores the player's turns from the engine server's searches; a vouched win grants the Claus Crate once per account, or
 * holds it for a person when fair play found something.
 */

type Msg = ServerMessage;
const T0 = 1_800_000_000_000;

/**
 * A refereed match of one seat. `engine: false`: no engine server here. `auto`: each search answered as it's asked (every legal move
 * scored by `score`, default the first best); otherwise the test answers them (`searches`, `answer`). `ride`: the engine server's
 * answer to each search of his Sleigh Ride's (ids "rr-…"), by the look ("g": the glance, "l": the proper look) and the position's
 * index (0: the position before; `i`: candidate `i - 1`): his expected score there, null for "it couldn't answer", or undefined
 * for no answer at all. Without it a ride's searches are answered as any other (`score`).
 */
type RideAsk = { look: "g" | "l"; i: number; fen: string };
function match(o: { engine?: boolean; auto?: boolean; score?: (m: string, i: number) => number; ride?: (a: RideAsk) => number | null | undefined; base?: Partial<Settings>; settings?: Partial<Settings> } = {}) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const searches: Phase2SearchRequest[] = [];
  const asked: Phase2SearchRequest[] = [];
  const overrides = JSON.parse(JSON.stringify({ ...santaMatchSettings(), ...o.settings }));
  const core = new LobbyCore(
    newLobbyRecord("SANTA", now, overrides, santaParty("u0", "pass0", now)),
    {
      now: () => now,
      send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]),
      ...(o.engine === false
        ? {}
        : {
            phase2Search: (req: Phase2SearchRequest) => {
              searches.push(req);
              asked.push(req);
              if (req.id.startsWith("rr-")) ride.most = Math.max(ride.most, ++ride.out);
            },
            warmEngine: () => {},
            phase2NoResult: () => {},
          }),
    },
    library,
    mulberry32(7),
    // (`base`: what the room is handed each time it wakes, as the bosses resting now.)
    { ...DEFAULT_SETTINGS, ...overrides, boardIntroSeconds: 0, ...o.base } as Settings,
  );
  const all = <K extends Msg["t"]>(t: K) => (inbox.get("p1") ?? []).filter((m) => m.t === t) as Extract<Msg, { t: K }>[];
  /** How many of a ride's searches are out now (asked, not yet answered or dropped), and the most that ever were. */
  const ride = { out: 0, most: 0 };
  // (His own move's search ("p1-"): one move far ahead of the rest, so his looser draw (SANTA_MATCH.serverDraw) plays it and each test's game is the same.)
  const answer = (s: { id: string; fen: string }, score: (m: string, i: number) => number = o.score ?? ((_m, i) => (i === 0 ? 0.6 : s.id.startsWith("p1-") ? -0.4 : 0.4))) => {
    const r = /^rr-.+\.([gl])(\d+)$/.exec(s.id);
    if (r) ride.out--;
    if (r && o.ride) {
      const his = o.ride({ look: r[1] as "g" | "l", i: Number(r[2]), fen: s.fen });
      if (his === undefined) return;
      // (His best move scores `his`, every other a little less.)
      return core.phase2Searched(s.id, his === null ? null : legalMoves(s.fen).map((m, i) => ({ move: m, expected: i === 0 ? his : Math.max(0.001, his - 0.05) })));
    }
    const moves: MoveScore[] = legalMoves(s.fen).map((m, i) => ({ move: m, expected: score(m, i) }));
    core.phase2Searched(s.id, moves);
  };
  const drain = () => {
    for (let i = 0; o.auto && i < 20 && searches.length; i++) for (const s of searches.splice(0)) answer(s);
  };
  const advance = (ms: number) => {
    const to = now + ms;
    drain();
    while (core.nextAlarm !== null && core.nextAlarm <= to) {
      now = Math.max(now, core.nextAlarm);
      core.alarm();
      drain();
    }
    now = to;
  };
  expect(core.connect(undefined, "Maya", "computer", false, 1500, undefined, "u0", null, null, false, { pass: "pass0", seat: 0 })).toMatchObject({ ok: true });
  const runner = () => (core as unknown as { runner: MatchRunner }).runner;
  const fen = () => runner().boards.get(runner().state.boards[0]!)!.fen;
  /** On to the player's turn (the round open). */
  const toTurn = () => {
    for (let i = 0; i < 200 && !(core.record.phase === "play" && core.record.round && !core.record.round.picks["p1"]); i++) advance(500);
    expect(core.record.phase).toBe("play");
    return core.record.round!;
  };
  const pick = (move = legalMoves(fen())[0]!) => core.message("p1", { t: "pick", key: core.record.round!.key, move });
  /** `turns` of the player's own, each thought over for a few seconds and not always the engine server's best: their fair-play moves. */
  const play = (turns: number) => {
    for (let t = 0; t < turns; t++) {
      toTurn();
      const moves = legalMoves(fen());
      advance(4000);
      pick(moves[t % 3 === 0 ? 1 : 0]!);
      advance(3000);
    }
    return core.record.fair!["p1"]!;
  };
  return {
    core,
    all,
    searches,
    asked,
    ride,
    answer,
    advance,
    runner,
    fen,
    toTurn,
    pick,
    play,
    get now() {
      return now;
    },
  };
}

describe("a refereed match: the server plays Santa's moves and scores the player's turns", () => {
  it("is a lobby of one seat that only its account can take, against Santa at his own strength", () => {
    const party = santaParty("u0", "pass0", T0);
    expect(party).toMatchObject({ size: 1, bots: 0, referee: true, admits: { pass0: { seat: 0, userId: "u0" } } });
    expect(santaMatchSettings()).toMatchObject({ bossId: SANTA_MATCH.boss, lobbySize: 1, bossAloneMaia: SANTA_MATCH.maia });
    const m = match({ auto: true });
    // (Another account with the pass, and anyone without it, are refused the seat.)
    expect(m.core.connect(undefined, "Other", "phone", false, 1500, undefined, "u9", null, null, false, { pass: "pass0", seat: 0 })).toMatchObject({ ok: false });
    expect(m.core.connect(undefined, "Other", "phone", false, 1500, undefined, "u9")).toMatchObject({ ok: false });
    m.toTurn();
    expect(m.runner().boss?.id).toBe(SANTA_MATCH.boss);
  });

  it("asks the engine server for each turn's scores as the turn begins, and asks the device for nothing", () => {
    const m = match({ auto: true });
    const round = m.toTurn();
    const first = m.asked.find((s) => s.id.startsWith("rs-"))!;
    expect(first).toMatchObject({ id: `rs-${round.key}.1`, fen: m.fen(), referee: true });
    expect(first.boss).toBeUndefined();
    for (let i = 0; i < 12; i++) {
      m.toTurn();
      m.pick();
      m.advance(3000);
    }
    // (His moves too: each a search of its own, on the referee's row of the day, never the Hidden Boss's.)
    const his = m.asked.filter((s) => s.id.startsWith("p1-"));
    expect(his.length).toBeGreaterThanOrEqual(10);
    expect(his.every((s) => s.referee === true && !s.boss)).toBe(true);
    expect(m.all("scoreRequest")).toEqual([]);
    expect(m.all("bossBrain")).toEqual([]);
    expect(m.all("prefetch")).toEqual([]);
    expect(m.all("bossRequest")).toEqual([]);
    expect(m.core.record.unvouched).toBeUndefined();
  });

  it("scores the locked pick from the engine server's numbers, and keeps them as the player's fair-play record", () => {
    // (The second legal move is the engine server's best; the player plays the first.)
    const m = match({ auto: true, score: (_m, i) => (i === 1 ? 0.7 : i === 0 ? 0.5 : 0.3) });
    m.toTurn();
    const fen = m.fen();
    const [mine, best] = legalMoves(fen);
    m.pick(mine);
    m.advance(3000);
    const fair = m.core.record.fair!["p1"]!;
    expect(fair[0]).toMatchObject({ fen, move: mine, best, bestExp: 0.7 });
    // (The loss in points of a hundred, as fair play keeps it.)
    expect(fair[0]!.loss).toBeCloseTo(20, 3);
    // (The move played on the board is the player's own pick: one seat, no crowd.)
    expect(m.all("reveal")[0]!.board?.lastMove).toBe(mine);
  });

  it("waits for scores that come after the lock, and asks again when a try comes back empty", () => {
    const m = match();
    m.toTurn();
    const ask = m.searches.find((s) => s.id.startsWith("rs-"))!;
    m.searches.length = 0;
    m.pick();
    m.advance(500);
    // (Locked, not scored: the round waits, and nothing was asked of the device.)
    expect(m.core.record.phase).toBe("scoring");
    expect(m.all("scoreRequest")).toEqual([]);
    // (An empty answer: the next try, a little later.)
    m.core.phase2Searched(ask.id, null);
    m.advance(RECLUSE_ONLINE.retryMaxMs + 100);
    const again = m.searches.find((s) => s.id.startsWith("rs-"))!;
    expect(again).toMatchObject({ fen: ask.fen, referee: true, again: true });
    expect(again.id).not.toBe(ask.id);
    m.answer(again);
    expect(m.core.record.phase).not.toBe("scoring");
    expect(m.core.record.fair!["p1"]).toHaveLength(1);
    expect(m.core.record.unvouched).toBeUndefined();
  });

  it("your clock run out with no move in, the engine server silent: the results come then, never after a wait for scores that can't change them (Dec 24)", () => {
    const m = match();
    const r = m.toTurn();
    const plies = m.runner().boards.get(m.runner().state.boards[0]!)!.history.length;
    m.searches.length = 0;
    // (The turn's scores were asked for as it began and never came: before, the end waited 20 s a try, a minute at most, then "no result".)
    m.advance(r.deadline - m.now + 1000);
    expect(m.core.record.phase).toBe("results");
    expect(m.all("results")[0]).toMatchObject({ timeout: true, bossResult: "boss" });
    expect(m.runner().boards.get(m.runner().state.boards[0]!)!.history).toHaveLength(plies);
    expect(m.core.record.recluse1?.none).toBeUndefined();
    expect(m.core.record.unvouched).toBeUndefined();
  });

  it("plays Santa even when he's rested after the match was made: the room's resting bosses don't reach a refereed match", () => {
    // (The POST checked his switch. Before, the room read the resting bosses again and dealt someone else: the review of #1542, B1.)
    const m = match({ auto: true, base: { bossesOff: [SANTA_MATCH.boss] } });
    m.toTurn();
    expect(m.runner().boss?.id).toBe(SANTA_MATCH.boss);
  });

  it("ends with no result when the engine server never answers a turn: nothing counts, nothing rests on the device", () => {
    const m = match();
    m.toTurn();
    m.pick();
    m.advance(RECLUSE_ONLINE.serverWaitMs + 5000);
    expect(m.core.record.phase).toBe("results");
    expect(m.core.record.recluse1?.none).toEqual(["p1"]);
    expect(m.all("scoreRequest")).toEqual([]);
    const results = m.core.humanResults();
    expect(results).toHaveLength(1);
    for (const r of results) expect(r.noResult).toBe(true);
  });

  // ---- His Ultimate Sleigh Ride in a refereed match: the engine server's pick (bosses/santa-ride.ts; the director, Dec 19) ----
  // (Before Dec 19 the ride's step asked the host's device for its pick, which took the match off the server's word, so a refereed
  // win that saw a ride could never reach the Claus Crate: found when the Sleigh Ride and this match met on main. Its first fix
  // landed the ride by its fallback, each rider hopping a rank, which no engine had looked at. Now the engine server searches the
  // same candidates a device would, a few at a time, and picks by the same rule.)

  type Ride = { at: number; before: string; moves: { from: string; to: string; piece: string }[]; gain: number | null };
  const powersOf = (m: ReturnType<typeof match>) => m.runner().state.boss!.powers as unknown as { ults: number; ride: Ride };
  /** The searches of the first ride of a match, by look, in the order asked. */
  const rideAsked = (m: ReturnType<typeof match>) => {
    const all = m.asked.filter((r) => r.id.startsWith("rr-"));
    const key = all[0]?.id.split(".")[0];
    const mine = all.filter((r) => r.id.startsWith(`${key}.`));
    return { glance: mine.filter((r) => /\.g\d+$/.test(r.id)), look: mine.filter((r) => /\.l\d+$/.test(r.id)) };
  };
  /** His expected score for a gain of `cp` centipawns over an even position before. */
  const gained = (cp: number) => expectedFromCp(cpFromExpected(0.5) + cp);
  const S = BOSS_POWERS.santa;

  it("his Ultimate Sleigh Ride is the engine server's pick among the step's candidates: no device is asked, and the match stays refereed", () => {
    // (The engine server's numbers: even before; candidate 7 a gain of 100, the target; every other too big a swing either way.)
    const m = match({ auto: true, ride: ({ i }) => (i === 0 ? 0.5 : i === 7 ? gained(100) : i % 2 ? gained(400) : gained(-200)) });
    const fair = m.play(20);
    const powers = powersOf(m);
    expect(powers.ults).toBe(1);
    const { glance, look } = rideAsked(m);
    // The glance: the position before and every candidate, each once, in order, on the refereed matches' row, at the glance's nodes.
    expect(glance.length).toBeGreaterThan(8);
    expect(glance.map((r) => r.id.split(".g")[1])).toEqual(glance.map((_, i) => String(i)));
    for (const r of glance) expect(r).toMatchObject({ referee: true, nodes: S.rideScreenNodes });
    expect(glance[0]!.fen).toBe(powers.ride.before);
    // The proper look: the position before and the nearest few, at the proper look's nodes; candidate 7 among them.
    expect(look.length).toBe(1 + S.rideConfirm);
    for (const r of look) expect(r).toMatchObject({ referee: true, nodes: S.rideNodes });
    expect(look[0]!.fen).toBe(powers.ride.before);
    expect(look.map((r) => r.fen)).toContain(glance[7]!.fen);
    // Never more out at once than the engine server's one queue is given.
    expect(m.ride.most).toBe(S.rideServerAtOnce);
    // The ride that landed is candidate 7: its position is on the board's record, with riders aboard.
    expect(powers.ride.moves.length).toBeGreaterThan(0);
    const board = m.runner().boards.get(m.runner().state.boards[0]!)!;
    expect((board.bases ?? []).map((b) => b.fen)).toContain(glance[7]!.fen);
    // No device was asked for anything of his, the match is still the server's alone, and every turn of the player's was judged.
    expect(m.all("bossRequest")).toHaveLength(0);
    expect(m.core.record.unvouched).toBeUndefined();
    expect(m.core.record.refRide).toBeUndefined();
    expect(fair).toHaveLength(20);
  });

  it("a ride no smaller than a crushing one: nobody rides, and the sleigh crosses empty", () => {
    const m = match({ auto: true, ride: ({ i }) => (i === 0 ? 0.5 : gained(400)) });
    m.play(20);
    const powers = powersOf(m);
    expect(powers.ults).toBe(1);
    expect(powers.ride.moves).toEqual([]);
    // (The whole search ran: it looked, and found no ride small enough.)
    expect(rideAsked(m).look).toHaveLength(1 + S.rideConfirm);
    expect(m.core.record.unvouched).toBeUndefined();
  });

  it("the engine server silent on his ride: at the deadline nobody rides (never the hop, which nothing searched), and the match goes on refereed", () => {
    const m = match({ auto: true, ride: () => undefined });
    const fair = m.play(20);
    const powers = powersOf(m);
    expect(powers.ults).toBe(1);
    expect(powers.ride.moves).toEqual([]);
    // Only the first few searches ever went out: nothing more is sent while they are unanswered.
    const { glance, look } = rideAsked(m);
    expect(glance).toHaveLength(S.rideServerAtOnce);
    expect(look).toHaveLength(0);
    expect(m.core.record.unvouched).toBeUndefined();
    expect(fair).toHaveLength(20);
  });

  it("the engine server can't score the position before his ride: nobody rides, at once", () => {
    const m = match({ auto: true, ride: ({ i }) => (i === 0 ? null : gained(100)) });
    m.play(20);
    expect(powersOf(m).ride.moves).toEqual([]);
    expect(rideAsked(m).glance.length).toBeLessThanOrEqual(S.rideServerAtOnce);
    expect(rideAsked(m).look).toHaveLength(0);
  });

  it("his ride's deadline passes with the glance half in: the pick is made from the glance", () => {
    // (The first ten positions answer, candidate 3 with the target's gain; the rest never do.)
    const m = match({ auto: true, ride: ({ i }) => (i >= 10 ? undefined : i === 0 ? 0.5 : i === 3 ? gained(100) : gained(400)) });
    m.play(20);
    const { glance, look } = rideAsked(m);
    expect(glance).toHaveLength(10 + S.rideServerAtOnce);
    expect(look).toHaveLength(0);
    const board = m.runner().boards.get(m.runner().state.boards[0]!)!;
    expect(powersOf(m).ride.moves.length).toBeGreaterThan(0);
    expect((board.bases ?? []).map((b) => b.fen)).toContain(glance[3]!.fen);
    expect(m.core.record.unvouched).toBeUndefined();
  });

  it("the ride's search waits for its deadline, santa.rideServerMs, and no longer; a device's answer for it isn't heard", () => {
    const m = match({ auto: true, ride: () => undefined });
    for (let i = 0; i < 4000 && !m.core.record.refRide; i++) {
      if (m.core.record.phase === "play" && m.core.record.round && !m.core.record.round.picks["p1"]) m.pick();
      m.advance(250);
    }
    const a = m.core.record.refRide!;
    expect(a).toBeDefined();
    expect(m.core.record.phase).toBe("boss");
    // A device's own answer for the step isn't heard while the search is out, were it the host's and a real candidate.
    const key = m.core.record.bossKey!;
    const candidate = (m.core.record.step!.ask as { candidates: string[] }).candidates[0]!;
    expect(m.core.record.hostId).toBe("p1");
    m.core.message("p1", { t: "bossMove", key, move: candidate });
    expect(m.core.record.bossKey).toBe(key);
    expect(m.core.record.refRide).toBe(a);
    m.advance(a.since + S.rideServerMs - m.now - 300);
    expect(m.core.record.refRide).toBeDefined();
    m.advance(600);
    expect(m.core.record.refRide).toBeUndefined();
    expect(powersOf(m).ride.moves).toEqual([]);
    // (Each of the ride's searches may take only the ride's time left: the review of #1567, N1.)
    const rr = m.asked.filter((r) => r.id.startsWith("rr-"));
    expect(rr.length).toBeGreaterThan(0);
    for (const r of rr) expect(r.withinMs).toBeGreaterThanOrEqual(1_000), expect(r.withinMs).toBeLessThanOrEqual(S.rideServerMs);
  });

  describe("the ride's search, on its own (santa-ride.ts)", () => {
    const before = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
    // Positions with him (White) to move: two quiet ones, and one where he mates on the spot (Qxf7: a ride he couldn't be left to play on from).
    const quietA = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2";
    const quietB = "rnbqkbnr/pppp1ppp/8/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 2";
    const mating = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4";
    const scores = (fen: string, his: number): MoveScore[] => legalMoves(fen).map((move, i) => ({ move, expected: i === 0 ? his : his - 0.1 }));
    /** A whole search over `cands`, each answered with `his(i)` at both looks. */
    const run = (cands: string[], his: (i: number, look: string) => number | null) => {
      const a = rideStart("x-1", before, 0);
      for (let n = 0; n < 200; n++) {
        const asks = rideAsks(a, cands);
        if (!asks.length) break;
        for (const r of asks) {
          const [, look, i] = /\.([gl])(\d+)$/.exec(r.id)!;
          const e = his(Number(i), look!);
          if (rideHeard(a, cands, r.id, e === null ? null : scores(r.fen, e))) return { a, pick: rideAnswer(a, cands) };
        }
      }
      return { a, pick: rideAnswer(a, cands) };
    };

    it("rideTop: his expected score in a position is the best of his legal moves', and nothing else's", () => {
      const legal = legalMoves(before);
      expect(rideTop(before, [{ move: legal[0]!, expected: 0.4 }, { move: legal[1]!, expected: 0.7 }, { move: "a1a8", expected: 0.99 }, { move: legal[2]!, expected: Number.NaN }])).toBe(0.7);
      expect(rideTop(before, null)).toBeNull();
      expect(rideTop(before, [{ move: "a1a8", expected: 0.9 }])).toBeNull();
    });

    it("picks from the proper look's numbers, which can overrule the glance", () => {
      // (At a glance B is the nearer the target; looked at properly it is far too big, and A is the one.)
      const { a, pick } = run([quietA, quietB], (i, look) => (i === 0 ? 0.5 : look === "g" ? (i === 2 ? gained(100) : gained(70)) : i === 2 ? gained(400) : gained(90)));
      expect(a.near).toEqual([0, 2, 1]);
      expect(pick).toEqual({ answer: quietA, gain: 90, from: "look" });
    });

    it("cut off inside the proper look: a ride the look already found too big is never picked on the glance's word (the review of #1567, S1)", () => {
      // (At a glance B is the nearer the target (+100) and A a little short (+70); B's proper look is in, and it is +450.)
      const cands = [quietA, quietB];
      const a = rideStart("x-1", before, 0);
      for (const r of rideAsks(a, cands)) rideHeard(a, cands, r.id, scores(r.fen, Number(r.id.slice(-1)) === 0 ? 0.5 : r.id.endsWith("2") ? gained(100) : gained(70)));
      expect(a.near).toEqual([0, 2, 1]);
      for (const r of rideAsks(a, cands).slice(0, 2)) rideHeard(a, cands, r.id, scores(r.fen, r.id.endsWith("l0") ? 0.5 : gained(450)));
      expect(Object.keys(a.looked!)).toEqual(["0", "2"]);
      // (The deadline passes with A's look still out: B is out on its look's number, and A rides on the glance's.)
      expect(rideAnswer(a, cands)).toEqual({ answer: quietA, gain: 70, from: "glance" });
    });

    it("cut off with the position before's proper look in: the candidates' gains are measured from it (the delta review of #1567, nit 2)", () => {
      // (At a glance B (+100) is the pick; looked at properly, the position before is 60 lower, so B's gain is 160, past the band, and A's 130.)
      const cands = [quietA, quietB];
      const a = rideStart("x-1", before, 0);
      for (const r of rideAsks(a, cands)) rideHeard(a, cands, r.id, scores(r.fen, r.id.endsWith("g0") ? 0.5 : r.id.endsWith("2") ? gained(100) : gained(70)));
      const l0 = rideAsks(a, cands).find((r) => r.id.endsWith("l0"))!;
      rideHeard(a, cands, l0.id, scores(l0.fen, gained(-60)));
      expect(rideAnswer(a, cands)).toMatchObject({ answer: quietA, from: "glance" });
    });

    it("cut off with a candidate's look in but not the position before's: the look only rules it out, its gain stays the glance's (nit 1)", () => {
      const cands = [quietA, quietB];
      const start = (bLook: number) => {
        const a = rideStart("x-1", before, 0);
        for (const r of rideAsks(a, cands)) rideHeard(a, cands, r.id, scores(r.fen, r.id.endsWith("g0") ? 0.5 : r.id.endsWith("2") ? gained(100) : gained(70)));
        const l2 = rideAsks(a, cands).find((r) => r.id.endsWith("l2"))!;
        rideHeard(a, cands, l2.id, scores(l2.fen, bLook));
        return rideAnswer(a, cands);
      };
      // (B's look within the band: B rides at its glance's gain. B's look past the band: B is out, and A rides.)
      expect(start(gained(40))).toEqual({ answer: quietB, gain: 100, from: "glance" });
      expect(start(gained(200))).toEqual({ answer: quietA, gain: 70, from: "glance" });
    });

    it("a pick he couldn't be left to play on from is passed over for the next best, never for an unsearched hop", () => {
      const { pick } = run([mating, quietA], (i) => (i === 0 ? 0.5 : i === 1 ? gained(100) : gained(80)));
      expect(pick).toEqual({ answer: quietA, gain: 80, from: "look" });
      expect(run([mating], (i) => (i === 0 ? 0.5 : gained(100))).pick).toEqual({ answer: "stay", gain: null, from: "look" });
    });

    it("a decided position, before or after, is never ridden into or out of (the engine server never says mate)", () => {
      // Before: decided either way, no ride, and nothing more is asked.
      for (const b of [0.9999, 0.0001]) {
        const { a, pick } = run([quietA, quietB], (i) => (i === 0 ? b : 0.5));
        expect(pick).toEqual({ answer: "stay", gain: null, from: "none" });
        expect(a.near).toBeUndefined();
      }
      // After: a candidate at the bounds is never picked, though from 0.999 before its gain in centipawns reads as small.
      expect(run([quietA], (i) => (i === 0 ? 0.999 : 0.9999)).pick.answer).toBe("stay");
    });

    it("an answer that isn't this search's, or one already in, changes nothing", () => {
      const a = rideStart("x-1", before, 0);
      const asks = rideAsks(a, [quietA, quietB]);
      expect(asks.map((r) => r.id)).toEqual(["rr-x-1.g0", "rr-x-1.g1", "rr-x-1.g2"]);
      expect(rideHeard(a, [quietA, quietB], "rr-x-2.g0", scores(before, 0.5))).toBe(false);
      expect(rideHeard(a, [quietA, quietB], "rr-x-1.l0", scores(before, 0.5))).toBe(false);
      expect(a.seen).toEqual({});
      expect(rideHeard(a, [quietA, quietB], "rr-x-1.g1", scores(quietA, 0.6))).toBe(false);
      expect(rideHeard(a, [quietA, quietB], "rr-x-1.g1", scores(quietA, 0.9))).toBe(false);
      expect(a.seen).toEqual({ 1: 0.6 });
    });
  });

  it("with no engine server it plays on the device as a battle of one, unvouched: no prize rests on it", () => {
    const m = match({ engine: false });
    m.toTurn();
    expect(m.core.record.unvouched).toMatch(/no engine server/);
    m.pick();
    m.advance(500);
    expect(m.all("scoreRequest").length).toBe(1);
  });

  it("refereeBoard: the engine server's best among the moves the player may play, every scored move's number kept", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const scores: MoveScore[] = [
      { move: "e2e4", expected: 0.58 },
      { move: "d2d4", expected: 0.57 },
      { move: "a2a3", expected: 0.48 },
    ];
    const job = { boardId: 0, fen, bots: [] } as unknown as ScoreJob;
    expect(refereeBoard(job, scores)).toMatchObject({ boardId: 0, bestMove: "e2e4", bestExpected: 0.58, expectedAfter: { e2e4: 0.58, d2d4: 0.57, a2a3: 0.48 }, botPicks: {} });
    // (The move the God King's Last Stand took back is never the best the player is measured against.)
    expect(refereeBoard({ ...job, barred: "e2e4" } as unknown as ScoreJob, scores)).toMatchObject({ bestMove: "d2d4", bestExpected: 0.57 });
  });

  it("Santa's moves on the server are drawn loosely (SANTA_MATCH.serverDraw), past what the blunder guard allows; the Abominable Snowman's keep the guard (Dec 23)", () => {
    // (One move 12 points better than every other: the guard, 10 points, never lets another play.)
    const bests = (settings: Partial<Settings> = {}) => {
      const m = match({ auto: true, settings, score: (_m, i) => (i === 0 ? 0.6 : 0.48) });
      const his: boolean[] = [];
      for (let t = 0; t < 6 && m.core.record.phase !== "results"; t++) {
        m.toTurn();
        const n = m.asked.length;
        m.pick();
        m.advance(3000);
        m.toTurn();
        const ask = m.asked.slice(n).find((x) => x.id.startsWith("p1-"));
        const last = m.runner().boards.get(m.runner().state.boards[0]!)!.history.at(-1);
        if (ask && last) his.push(last === legalMoves(ask.fen)[0]);
      }
      expect(his.length).toBeGreaterThan(2);
      return his;
    };
    expect(bests()).toContain(false);
    expect(bests({ bossId: SNOWMAN_MATCH.boss })).not.toContain(false);
  });
});

describe("a refereed lobby nobody comes to (the delta review of #1542, Dec 19)", () => {
  it("closes at its start time, not after the idle hour: its account isn't held in a match by a lost answer or a join that failed", () => {
    const now = 5_000_000;
    const party = santaParty("u0", "pass0", now);
    const rec = newLobbyRecord("SANTA", now, JSON.parse(JSON.stringify(santaMatchSettings())), party);
    expect(lobbyClosing(rec, false)).toEqual({ at: party.startBy, reason: "idle" });
    expect(party.startBy).toBe(now + SANTA_MATCH.joinWaitSec * 1000);
    // (Any other party's battle keeps the idle rule: its members may still be on their way.)
    const { referee: _r, ...plain } = party;
    const other = newLobbyRecord("PARTY", now, JSON.parse(JSON.stringify(santaMatchSettings())), plain);
    expect(lobbyClosing(other, false)!.at).toBeGreaterThan(party.startBy + 30 * 60_000);
    // (Once its player is in, it's a match like any other: no closing at the start time.)
    const m = match();
    expect(m.core.record.party!.referee).toBe(true);
    const c = lobbyClosing(m.core.record, true);
    expect(c === null || c.at > m.core.record.party!.startBy).toBe(true);
  });

  it("a connect that's refused doesn't count as activity: nobody with the code can push a lobby's closing back", () => {
    let now = 5_000_000;
    const core = new LobbyCore(newLobbyRecord("SANTA", now, JSON.parse(JSON.stringify(santaMatchSettings())), santaParty("u0", "pass0", now)), { now: () => now, send: () => {} }, library, mulberry32(7), { ...DEFAULT_SETTINGS, ...santaMatchSettings() } as Settings);
    const before = lobbyClosing(core.record, false);
    now += 30_000;
    // (Another account with the right pass, and the right account with a wrong one: both refused, as before.)
    expect(core.connect(undefined, "Bo", "computer", false, 1500, undefined, "u9", null, null, false, { pass: "pass0", seat: 0 })).toMatchObject({ ok: false, message: PARTY_ONLY });
    expect(core.connect(undefined, "Maya", "computer", false, 1500, undefined, "u0", null, null, false, { pass: "nope", seat: 0 })).toMatchObject({ ok: false, message: PARTY_ONLY });
    expect(core.record.activeAt).toBeUndefined();
    expect(lobbyClosing(core.record, false)).toEqual(before);
    // (The one who gets in does count.)
    expect(core.connect(undefined, "Maya", "computer", false, 1500, undefined, "u0", null, null, false, { pass: "pass0", seat: 0 })).toMatchObject({ ok: true });
    expect(core.record.activeAt).toBe(now);
  });

  it("the room's own answer, Lobby.refereeing: on for its account until it closes or ends, never for another account or another kind of room", async () => {
    vi.useFakeTimers({ now: T0, toFake: ["Date"] });
    try {
      const room = async (store = new Map<string, unknown>()) => {
        let loading: Promise<unknown> = Promise.resolve();
        const ctx = {
          storage: {
            get: async (k: string) => store.get(k),
            list: async () => new Map(),
            put: async (k: string | Record<string, unknown>, v?: unknown) => {
              for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, JSON.parse(JSON.stringify(val)));
            },
            delete: async (k: string) => store.delete(k),
            setAlarm: async () => {},
            deleteAlarm: async () => {},
            deleteAll: async () => store.clear(),
          },
          getWebSockets: () => [],
          acceptWebSocket: () => {},
          waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
          blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
        };
        const lobby = new Lobby(ctx as unknown as DurableObjectState, {} as never);
        await loading;
        return { lobby, store };
      };
      const overrides = () => JSON.parse(JSON.stringify(santaMatchSettings())) as NonNullable<LobbyRecord["overrides"]>;
      // No lobby here yet.
      const a = await room();
      expect(await a.lobby.refereeing("u0")).toBe(false);
      // Santa's lobby for u0: on for u0 alone.
      expect(await a.lobby.create("SANTA", overrides(), undefined, undefined, santaParty("u0", "pass0", Date.now()))).not.toBe(false);
      expect(await a.lobby.refereeing("u0")).toBe(true);
      expect(await a.lobby.refereeing("u9")).toBe(false);
      // Nobody came by its start time: it closes as it's asked, and the place is free.
      vi.setSystemTime(T0 + SANTA_MATCH.joinWaitSec * 1000);
      expect(await a.lobby.refereeing("u0")).toBe(false);
      expect(a.store.get("lobby")).toBeUndefined();
      // A room that isn't a refereed match (another lobby has the code since): never on.
      const b = await room();
      await b.lobby.create("OTHER", overrides());
      expect(await b.lobby.refereeing("u0")).toBe(false);
      // A refereed match at its results: over.
      const c = await room();
      await c.lobby.create("ENDED", overrides(), undefined, undefined, santaParty("u0", "pass0", Date.now()));
      // (The room woken again from what it stored: still on, so the next line's "over" is the phase's doing.)
      expect(await (await room(c.store)).lobby.refereeing("u0")).toBe(true);
      c.store.set("lobby", { ...(c.store.get("lobby") as LobbyRecord), phase: "results", endedAt: Date.now() });
      expect(await (await room(c.store)).lobby.refereeing("u0")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, T0, "Maya");
  return { sql, db, user };
}
const crates = async (sql: Sql, id: string) => (await lockerState(sql, id)).seriesCrates[CLAUS_CRATE.id] ?? 0;
const clean: FairRecord = { summary: { score: 0, counted: 30, perf: 1500 } as FairRecord["summary"], verdict: { level: "none", reasons: [] } as FairRecord["verdict"], acted: "none" };
const flagged: FairRecord = { ...clean, summary: { ...clean.summary, score: FAIRPLAY.levels.watch } };

describe("the prize: the Claus Crate on a vouched win, or a hold for a person", () => {
  it("grants the crate once per account ever: a retried save answers the same, a second win grants nothing more", async () => {
    const { sql, user } = await world();
    expect(await santaPrize(sql, user.id)).toBe("open");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean })).toBe("granted");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0 + 1, fair: clean })).toBe("granted");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 2, fair: clean })).toBe("had");
    expect(await crates(sql, user.id)).toBe(1);
    expect(await santaPrize(sql, user.id)).toBe("granted");
    expect(await clausHoldOf(sql, user.id)).toBeNull();
  });

  it("holds a win with too few of the player's own judged moves to clear it: none, or fewer than fair play weighs", async () => {
    // (Before: a win with no judged move was granted. The hat rule lets a player skip their own judged turns: the review of #1542, S3.)
    const few: FairRecord = { ...clean, summary: { ...clean.summary, counted: FAIRPLAY.score.minCounted - 1 } };
    for (const fair of ["none", few] as const) {
      const { sql, user } = await world();
      expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair })).toBe("held");
      expect(await crates(sql, user.id)).toBe(0);
      expect((await clausHoldOf(sql, user.id))!.why).toContain(TOO_FEW_JUDGED);
    }
    const { sql, user } = await world();
    const enough: FairRecord = { ...clean, summary: { ...clean.summary, counted: FAIRPLAY.score.minCounted } };
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: enough })).toBe("granted");
  });

  it("holds a win with more turns left out for his powers than judged: the player chooses those turns (the delta review, Dec 19)", async () => {
    // (A piece of theirs aimed at his nice pawn makes the turn a "bossPower" skip, so a player could keep one there, use an engine on
    // those turns and play the floor's eight honestly. Before: such a win was granted.)
    const ten: FairRecord = { ...clean, summary: { ...clean.summary, counted: 10 } };
    const a = await world();
    expect(await settleSantaWin(a.sql, { userId: a.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: ten, powerSkips: 11 })).toBe("held");
    expect(await crates(a.sql, a.user.id)).toBe(0);
    const why = (await clausHoldOf(a.sql, a.user.id))!.why;
    expect(why).toContain(TOO_MANY_UNCOUNTED);
    expect(why).toContain("11");
    // (As many left out as judged, or fewer, or none said: granted as before.)
    for (const powerSkips of [10, 3, undefined]) {
      const b = await world();
      expect(await settleSantaWin(b.sql, { userId: b.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: ten, ...(powerSkips === undefined ? {} : { powerSkips }) })).toBe("granted");
    }
  });

  it("a watch that only a held crate opened doesn't hold a later clean win; anyone else's watch does", async () => {
    // (The page said a later clean win closes a hold, and the hold's own watch case held that win too: the review of #1542, N3.)
    const own = await world();
    expect(await settleSantaWin(own.sql, { userId: own.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: "none" })).toBe("held");
    expect((await caseOf(own.sql, own.user.id))?.status).toBe("watch");
    expect(await settleSantaWin(own.sql, { userId: own.user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: clean })).toBe("granted");
    expect(await clausHoldOf(own.sql, own.user.id)).toMatchObject({ status: "granted", decided_by: "a later clean win" });
    const log = await own.sql.all<{ by: string; reason: string }>("SELECT by, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", own.user.id);
    expect(log.at(-1)).toMatchObject({ by: "santa" });
    expect(log.at(-1)!.reason).toMatch(/granted by a later clean win .*lobby:BBBBB:2.*lobby:AAAAA:1/);
    // (A hold a person closed without the crate: their note doesn't make the watch theirs.)
    const closed = await world();
    await settleSantaWin(closed.sql, { userId: closed.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: "none" });
    await voidClausHold(closed.sql, closed.user.id, "admin:a@example.com", "A win in four skipped turns.", T0 + 5);
    expect(await settleSantaWin(closed.sql, { userId: closed.user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: clean })).toBe("granted");
    // (Detection's watch, and detection's note on Santa's watch: each holds the clean win.)
    const theirs = await world();
    await setCase(theirs.sql, theirs.user.id, "watch", "detection", "a strong run of matches", T0 - 1000);
    expect(await settleSantaWin(theirs.sql, { userId: theirs.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean })).toBe("held");
    const both = await world();
    await settleSantaWin(both.sql, { userId: both.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: "none" });
    await raiseCase(both.sql, both.user.id, "watch", "detection", "a strong run of matches", T0 + 5);
    expect(await settleSantaWin(both.sql, { userId: both.user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: clean })).toBe("held");
    expect(await crates(both.sql, both.user.id)).toBe(0);
  });

  it("holds it when fair play found something: nothing granted, a watch case that says why, once", async () => {
    const { sql, user } = await world();
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged })).toBe("held");
    expect(await crates(sql, user.id)).toBe(0);
    expect(await clausCrateWon(sql, user.id)).toBe(false);
    expect(await santaPrize(sql, user.id)).toBe("held");
    expect(await clausHoldOf(sql, user.id)).toMatchObject({ match_id: "lobby:AAAAA:1", status: "held", held_at: T0 });
    expect((await caseOf(sql, user.id))?.status).toBe("watch");
    const notes = async () => (await sql.all<{ by: string; reason: string }>("SELECT by, reason FROM fairplay_log WHERE user_id = ? ORDER BY at, rowid", user.id)).filter((l) => l.reason?.includes("Claus Crate held"));
    expect(await notes()).toHaveLength(1);
    expect((await notes())[0]).toMatchObject({ by: "santa" });
    // (The save retried, and another flagged win while it waits: the one hold, the one note.)
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0 + 1, fair: flagged })).toBe("held");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 2, fair: flagged })).toBe("held");
    expect(await notes()).toHaveLength(1);
    expect((await clausHoldOf(sql, user.id))!.match_id).toBe("lobby:AAAAA:1");
  });

  it("holds it when the check couldn't run, when its level or action says so, and when the account's case is open", async () => {
    for (const fair of ["failed", { ...clean, verdict: { level: "watch", reasons: ["x"] } } as unknown as FairRecord, { ...clean, acted: "review" } as FairRecord] as const) {
      const { sql, user } = await world();
      expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair })).toBe("held");
      expect(await crates(sql, user.id)).toBe(0);
    }
    const { sql, user } = await world();
    await setCase(sql, user.id, "review", "reports", "three players reported cheating", T0 - 1000);
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean })).toBe("held");
    expect((await clausHoldOf(sql, user.id))!.why).toMatch(/case is open \(review\)/);
    // (Never lowered: the review stays a review.)
    expect((await caseOf(sql, user.id))?.status).toBe("review");
  });

  it("a person releases a hold: the crate for the held match, once, with the reason on the record", async () => {
    const { sql, user } = await world();
    await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    expect(await releaseClausHold(sql, user.id, "admin:a@example.com", "no", T0 + 5)).toMatchObject({ ok: false });
    expect(await releaseClausHold(sql, user.id, "admin:a@example.com", "Looked at the match: a clean win.", T0 + 5)).toEqual({ ok: true, granted: true });
    expect(await crates(sql, user.id)).toBe(1);
    expect(await clausHoldOf(sql, user.id)).toMatchObject({ status: "granted", decided_at: T0 + 5, decided_by: "admin:a@example.com" });
    expect(await santaPrize(sql, user.id)).toBe("granted");
    // (Decided once.)
    expect(await releaseClausHold(sql, user.id, "admin:a@example.com", "Again, by mistake.", T0 + 6)).toMatchObject({ ok: false });
    expect(await voidClausHold(sql, user.id, "admin:a@example.com", "Again, by mistake.", T0 + 6)).toMatchObject({ ok: false });
    expect(await crates(sql, user.id)).toBe(1);
    const log = await sql.all<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND by = 'admin:a@example.com'", user.id);
    expect(log.map((l) => l.reason).join(" ")).toMatch(/Claus Crate released \(granted\): Looked at the match/);
  });

  it("a hold closed without the crate grants nothing; cleared, a later clean win still earns it; flagged again, it waits again", async () => {
    const { sql, user } = await world();
    await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    expect(await voidClausHold(sql, user.id, "admin:a@example.com", "The engine's moves, every one.", T0 + 5)).toEqual({ ok: true });
    expect(await crates(sql, user.id)).toBe(0);
    expect(await santaPrize(sql, user.id)).toBe("open");
    // (Another flagged win: the hold waits again, for the new match.)
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: flagged })).toBe("held");
    expect(await clausHoldOf(sql, user.id)).toMatchObject({ match_id: "lobby:BBBBB:2", status: "held", decided_at: null });
    expect(await voidClausHold(sql, user.id, "admin:a@example.com", "The same again.", T0 + 11)).toEqual({ ok: true });
    // (The case cleared by a person, then a clean win: granted.)
    expect(await decide(sql, user.id, "clear", "admin:a@example.com", "Cleared after a talk.", T0 + 20, {})).toMatchObject({ ok: true });
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:CCCCC:3", at: T0 + 30, fair: clean })).toBe("granted");
    expect(await crates(sql, user.id)).toBe(1);
  });

  it("a clean win while an earlier one still waits gives the crate and closes the old hold", async () => {
    const { sql, user } = await world();
    await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    await decide(sql, user.id, "clear", "admin:a@example.com", "Cleared: nothing in it.", T0 + 5, {});
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: clean })).toBe("granted");
    expect(await clausHoldOf(sql, user.id)).toMatchObject({ status: "granted", decided_by: "a later clean win" });
    expect(await releaseClausHold(sql, user.id, "admin:a@example.com", "Too late to matter.", T0 + 11)).toMatchObject({ ok: false });
    expect(await crates(sql, user.id)).toBe(1);
  });
});

describe("the account's data: a hold is in the download and goes with the account", () => {
  it("downloads the hold (the match, when, how it was decided; never fair play's reason) and deletes it with the account", async () => {
    const { sql, user } = await world();
    await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    const d = (await accountDownload(sql, user, T0 + 20)) as { santaPrize: { clausCrateHold: Record<string, unknown> } };
    expect(d.santaPrize.clausCrateHold).toEqual({ match_id: "lobby:AAAAA:1", held_at: new Date(T0).toISOString(), status: "held", decided_at: null });
    // (And the matches they started in the last day, the two limits' rows.)
    expect((await startSantaMatch(user.id, async () => true, { sql, live: async () => true }, T0 + 10)).status).toBe(200);
    const d2 = (await accountDownload(sql, user, T0 + 20)) as { santaPrize: { santaMatches: Record<string, unknown>[] } };
    expect(d2.santaPrize.santaMatches).toMatchObject([{ started_at: new Date(T0 + 10).toISOString(), over_at: null }]);
    await deleteAccount(sql, user, T0 + 40);
    expect(await sql.all("SELECT * FROM claus_crate_holds")).toEqual([]);
    expect(await sql.all("SELECT * FROM santa_matches")).toEqual([]);
    // (A win settled after the deletion writes nothing about the account.)
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 50, fair: flagged })).toBe("gone");
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 50, fair: clean })).toBe("gone");
    expect(await sql.all("SELECT * FROM claus_crate_holds")).toEqual([]);
  });
});

describe("the lobby's result writer: only a vouched, refereed win against Santa reaches the prize", () => {
  const rec = (o: Partial<LobbyRecord> = {}): LobbyRecord =>
    ({ ...newLobbyRecord("SANTA", T0, JSON.parse(JSON.stringify(santaMatchSettings())), santaParty("u0", "pass0", T0)), startedAt: T0 + 1000, humans: [{ id: "p1", name: "Maya" }], ...o }) as LobbyRecord;
  const pending = (userId: string, r: Partial<PendingResult["result"]> = {}): PendingResult => ({
    playerId: "p1",
    userId,
    result: { playerId: "p1", placement: 1, players: 1, team: null, teamWon: true, avgScore: 0.5, rating: null, brilliant: 0, bestMove: null, ranked: false, evalBar: null, bossId: SANTA_MATCH.boss, ...r } as PendingResult["result"],
    at: T0 + 600_000,
    span: { moves: 30, ms: 500_000 },
    opponents: [],
    battle: { moves: 30, ms: 500_000 },
  });

  it("santaWin: refereed, vouched, won, not left, Santa asked for and Santa played, and no admin's test", () => {
    expect(santaWin(rec(), pending("u"))).toBe(true);
    expect(santaWin(rec({ unvouched: "the boss's move was the server's quick move" }), pending("u"))).toBe(false);
    expect(santaWin(rec(), pending("u", { teamWon: false }))).toBe(false);
    expect(santaWin(rec(), pending("u", { teamWon: null }))).toBe(false);
    expect(santaWin(rec(), pending("u", { abandoned: true }))).toBe(false);
    const plain = rec();
    plain.party = { ...plain.party!, referee: undefined };
    expect(santaWin(plain, pending("u"))).toBe(false);
    expect(santaWin(rec({ overrides: { ...rec().overrides, bossId: "pig" } }), pending("u"))).toBe(false);
    // (The boss the match played, not only the one the lobby asked for: the review of #1542, B1.)
    expect(santaWin(rec(), pending("u", { bossId: "pig" }))).toBe(false);
    expect(santaWin(rec(), pending("u", { bossId: null }))).toBe(false);
    expect(santaWin(rec({ overrides: { ...rec().overrides, tested: true } }), pending("u"))).toBe(false);
    expect(santaMatchId(rec())).toBe(`lobby:SANTA:${T0 + 1000}`);
  });

  it("an admin's Win this form in his match marks it a test: its win is no santaWin, so a test never uses up the admin's own crate", () => {
    const m = match({ auto: true });
    m.toTurn();
    expect(santaWin(m.core.record, pending("u"))).toBe(true);
    expect(m.core.winFormTrigger("p1", true)).toBe(true);
    expect(m.core.record.overrides?.tested).toBe(true);
    expect(santaWin(m.core.record, pending("u"))).toBe(false);
  });

  const ctx = (sql: Sql) => ({ sql, mode: "raid" as const, mail: undefined, signedInOnly: false, paused: false, off: false });
  /**
   * A match's worth of the player's own judged moves, as the room keeps them: enough for fair play to weigh the win (turns with a real
   * choice, the second move the best by a little: fair play leaves out a turn with one move far ahead).
   */
  const judged = () => ({ p1: match({ auto: true, score: (_m, i) => (i === 1 ? 0.6 : i === 0 ? 0.55 : 0.4) }).play(20) });

  it("writes the result and grants the crate on a win; a loss, an unvouched win and a match with no result grant nothing", async () => {
    const fair = judged();
    const won = await world();
    await writeResult(ctx(won.sql) as never, rec({ fair }), pending(won.user.id));
    expect(await crates(won.sql, won.user.id)).toBe(1);
    // (Written again, a retried save: still one.)
    await writeResult(ctx(won.sql) as never, rec({ fair }), pending(won.user.id));
    expect(await crates(won.sql, won.user.id)).toBe(1);
    // (A win with none of the player's own judged moves behind it: held for a person, nothing granted.)
    const thin = await world();
    await writeResult(ctx(thin.sql) as never, rec(), pending(thin.user.id));
    expect(await crates(thin.sql, thin.user.id)).toBe(0);
    expect((await clausHoldOf(thin.sql, thin.user.id))!.why).toContain(TOO_FEW_JUDGED);
    // (A win against someone else, and an admin's test win: neither reaches the prize.)
    const other = await world();
    await writeResult(ctx(other.sql) as never, rec({ fair }), pending(other.user.id, { bossId: "pig" }));
    await writeResult(ctx(other.sql) as never, rec({ fair, overrides: { ...rec().overrides, tested: true } }), pending(other.user.id));
    expect(await crates(other.sql, other.user.id)).toBe(0);
    expect(await clausHoldOf(other.sql, other.user.id)).toBeNull();
    const lost = await world();
    await writeResult(ctx(lost.sql) as never, rec({ fair }), pending(lost.user.id, { teamWon: false, placement: 2 }));
    expect(await crates(lost.sql, lost.user.id)).toBe(0);
    const device = await world();
    await writeResult(ctx(device.sql) as never, rec({ fair, unvouched: "no engine server here to referee the match" }), pending(device.user.id));
    expect(await crates(device.sql, device.user.id)).toBe(0);
    const none = await world();
    await writeResult(ctx(none.sql) as never, rec(), pending(none.user.id, { noResult: true }));
    expect(await crates(none.sql, none.user.id)).toBe(0);
    expect(await clausHoldOf(none.sql, none.user.id)).toBeNull();
  });

  it("the prize's step stays strict when the save has turned lenient: a failed step is retried, never swallowed as held", async () => {
    // (Before: a lenient save answered a failed step as "held" with nothing held. The review of #1542, N2.)
    const { sql, user } = await world();
    let down = true;
    const flaky: Sql = { ...sql, first: (async (q: string, ...p: unknown[]) => (down && q.includes("claus_crate_holds") ? Promise.reject(new Error("D1 is down")) : sql.first(q, ...p))) as Sql["first"] };
    const late = { ...pending(user.id), failedAt: T0 - 86_400_000 };
    await expect(writeResult(ctx(flaky) as never, rec(), late)).rejects.toThrow(/D1 is down/);
    expect(await clausHoldOf(sql, user.id)).toBeNull();
    down = false;
    await writeResult(ctx(flaky) as never, rec(), late);
    expect(await clausHoldOf(sql, user.id)).toMatchObject({ status: "held" });
  });
});

describe("the routes", () => {
  it("POST starts a one-seat refereed lobby for the account and answers its code, pass and seat; no account, no match", async () => {
    const made: { code: string; overrides: unknown; party: unknown }[] = [];
    const make = async (code: string, overrides: unknown, party: unknown) => (made.push({ code, overrides, party }), true);
    const none = await startSantaMatch(undefined, make, null, T0);
    expect(none.status).toBe(401);
    expect(await none.json()).toEqual({ message: SIGN_IN_FOR_SANTA });
    expect(made).toEqual([]);
    const r = await startSantaMatch("u0", make, null, T0);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const body = (await r.json()) as { lobby: string; pass: string; seat: number };
    expect(body).toMatchObject({ lobby: made[0]!.code, seat: 0 });
    expect(body.pass).toMatch(/^[0-9a-f]{24}$/);
    expect(made[0]!.party).toMatchObject({ referee: true, size: 1, admits: { [body.pass]: { seat: 0, userId: "u0" } }, startBy: T0 + SANTA_MATCH.joinWaitSec * 1000 });
    expect(made[0]!.overrides).toMatchObject({ bossId: SANTA_MATCH.boss, lobbySize: 1 });
    // (Every code taken: an error, never a match under someone else's code.)
    const taken = await startSantaMatch("u0", async () => false, null, T0);
    expect(taken.status).toBe(500);
  });

  /** The POST with its limits: the lobbies made, and which of them still hold a match that's on (`on`). */
  async function limited() {
    const { sql, user } = await world();
    const made: string[] = [];
    const on = new Set<string>();
    const limits: SantaLimits = { sql, live: async (lobby, userId) => userId === user.id && on.has(lobby) };
    const post = async (now: number, ok = true) => {
      const r = await startSantaMatch(user.id, async (code) => (ok ? (made.push(code), on.add(code), true) : false), limits, now);
      return { status: r.status, body: (await r.json()) as { lobby?: string; message?: string; limit?: string } };
    };
    const rows = () => sql.all<{ lobby: string; at: number; over_at: number | null }>("SELECT lobby, at, over_at FROM santa_matches WHERE user_id = ? ORDER BY at", user.id);
    return { sql, user, made, on, post, rows };
  }

  it("one match at a time for an account: a second POST is refused while the first is on, and goes through once it's over", async () => {
    const w = await limited();
    const first = await w.post(T0);
    expect(first.status).toBe(200);
    expect(await w.post(T0 + 1000)).toEqual({ status: 409, body: { message: SANTA_MATCH_ON, limit: "on" } });
    expect(w.made).toHaveLength(1);
    // (Its lobby over or closed: the place is free, and the row says when the server saw it.)
    w.on.delete(first.body.lobby!);
    expect((await w.post(T0 + 2000)).status).toBe(200);
    expect(await w.rows()).toMatchObject([{ lobby: w.made[0], over_at: T0 + 2000 }, { lobby: w.made[1], over_at: null }]);
    expect(SANTA_MATCH.atOnce).toBe(1);
  });

  it("POSTs side by side can't both pass: one match is made", async () => {
    const w = await limited();
    const all = await Promise.all([w.post(T0), w.post(T0), w.post(T0)]);
    expect(all.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(w.made).toHaveLength(1);
  });

  it("a day's matches for an account: refused past SANTA_MATCH.perDay in any 24 hours, and let in again as the oldest ages out", async () => {
    const w = await limited();
    for (let i = 0; i < SANTA_MATCH.perDay; i++) {
      const r = await w.post(T0 + i * 60_000);
      expect(r.status).toBe(200);
      w.on.delete(r.body.lobby!);
    }
    expect(await w.post(T0 + 3_600_000)).toEqual({ status: 429, body: { message: SANTA_DAY_FULL, limit: "day" } });
    expect(w.made).toHaveLength(SANTA_MATCH.perDay);
    expect(SANTA_DAY_FULL).toContain(String(SANTA_MATCH.perDay));
    // (A day after the first: one place back, and the rows older than a day are gone.)
    expect((await w.post(T0 + 86_400_000 + 1)).status).toBe(200);
    expect(await w.post(T0 + 86_400_000 + 2)).toMatchObject({ status: 409 });
    expect((await w.rows()).length).toBeLessThanOrEqual(SANTA_MATCH.perDay + 1);
    // (Another account has its own count.)
    const { user: other } = await createGuest(w.sql, T0, "Bo");
    const r = await startSantaMatch(other.id, async () => true, { sql: w.sql, live: async () => true }, T0 + 3_600_000);
    expect(r.status).toBe(200);
  });

  it("a start that makes no lobby gives its place back; a place never given its lobby frees itself after the join wait", async () => {
    const w = await limited();
    expect((await w.post(T0, false)).status).toBe(500);
    expect(await w.rows()).toEqual([]);
    // (A Worker that stopped between taking the place and making the lobby: on for the join wait, then free.)
    await w.sql.run("INSERT INTO santa_matches (user_id, lobby, at) VALUES (?, '', ?)", w.user.id, T0);
    expect((await w.post(T0 + 1000)).status).toBe(409);
    expect((await w.post(T0 + SANTA_MATCH.joinWaitSec * 1000)).status).toBe(200);
  });

  it("a POST that loses a race for a freed place answers that a match is on, never that the day is full (the delta review, Dec 19)", async () => {
    // (Two POSTs find the same stale row. The other frees it and takes the place it left, here as the lobby is asked whether it's on.
    // Before: this one counted the row as freed by itself and answered 429 "day".)
    const { sql, user } = await world();
    await sql.run("INSERT INTO santa_matches (user_id, lobby, at) VALUES (?, 'STALE', ?)", user.id, T0);
    const limits: SantaLimits = {
      sql,
      live: async (lobby) => {
        if (lobby !== "STALE") return true;
        await sql.run("UPDATE santa_matches SET over_at = ? WHERE lobby = 'STALE' AND over_at IS NULL", T0 + 5000);
        await sql.run("INSERT INTO santa_matches (user_id, lobby, at) VALUES (?, 'OTHER', ?)", user.id, T0 + 5000);
        return false;
      },
    };
    const r = await startSantaMatch(user.id, async () => true, limits, T0 + 5000);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ message: SANTA_MATCH_ON, limit: "on" });
  });

  it("the schedule prunes a match's row a day after it began once it's over, and one never seen over after two", async () => {
    const { sql, user } = await world();
    const DAY = 86_400_000;
    const add = (lobby: string, at: number, over: number | null) => sql.run("INSERT INTO santa_matches (user_id, lobby, at, over_at) VALUES (?, ?, ?, ?)", user.id, lobby, at, over);
    await add("OLDER", T0 - DAY - 1, T0 - DAY);
    await add("TODAY", T0 - 1000, T0 - 500);
    await add("OPEN1", T0 - DAY - 1, null);
    await add("OPEN2", T0 - 2 * DAY - 1, null);
    await pruneSantaMatches(sql, T0);
    expect((await sql.all<{ lobby: string }>("SELECT lobby FROM santa_matches ORDER BY lobby")).map((r) => r.lobby)).toEqual(["OPEN1", "TODAY"]);
  });

  it("GET says where the account's prize is", async () => {
    const { sql, user } = await world();
    expect(await (await santaPrizeResponse(sql, user.id)).json()).toEqual({ prize: "open" });
    await settleSantaWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    expect(await (await santaPrizeResponse(sql, user.id)).json()).toEqual({ prize: "held" });
    await releaseClausHold(sql, user.id, "admin:a@example.com", "A clean win after all.", T0 + 1);
    expect(await (await santaPrizeResponse(sql, user.id)).json()).toEqual({ prize: "granted" });
    expect(await (await santaPrizeResponse(null, undefined)).json()).toEqual({ prize: "open" });
  });
});

describe("the review page: a person decides a held crate on the player's case", () => {
  async function desk() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const g = await createGuest(sql, 1000, "Eric");
    const admin = await signInWithIdentity(sql, g.user, "email", "eric@example.com", {}, 1000);
    // (Signed in just now: an admin's session counts for the admin pages only for a while after its sign-in.)
    const cookie = `hc_session=${await createSession(sql, admin.id, Date.now())}`;
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
    const call = (path: string, init: RequestInit = {}) => handleAdmin(new Request(`https://hunchess.test${path}`, { ...init, headers: { cookie, origin: "https://hunchess.test" } }), env);
    const held = async (name: string) => {
      const { user } = await createGuest(sql, T0, name);
      await settleSantaWin(sql, { userId: user.id, matchId: `lobby:${name.toUpperCase()}:1`, at: Date.now(), fair: flagged });
      return user;
    };
    const decideHold = async (id: string, action: string, reason: string) => {
      const form = new FormData();
      form.set("action", action);
      form.set("claus_reason", reason);
      return decodeURIComponent((await call(`/admin/fairplay/case/${id}`, { method: "POST", body: form }))!.headers.get("location") ?? "");
    };
    return { sql, call, held, decideHold };
  }

  it("shows the hold with its two decisions, and granting it there puts the crate in the locker", async () => {
    const { sql, call, held, decideHold } = await desk();
    const maya = await held("Maya");
    const page = await (await call(`/admin/fairplay/case/${maya.id}`))!.text();
    expect(page).toContain("<h2>Santa's prize</h2>");
    expect(page).toContain('value="claus:grant">Grant the Claus Crate</button>');
    expect(page).toContain('value="claus:void">Close without the crate</button>');
    // (A decision needs its reason, as every other on this page.)
    expect(await decideHold(maya.id, "claus:grant", "ok")).not.toContain("Claus Crate granted; Santa unlocked in Boss Battle.");
    expect(await crates(sql, maya.id)).toBe(0);
    expect(await decideHold(maya.id, "claus:grant", "watched the match: clean play")).toContain("Claus Crate granted; Santa unlocked in Boss Battle.");
    expect(await crates(sql, maya.id)).toBe(1);
    expect(await clausHoldOf(sql, maya.id)).toMatchObject({ status: "granted", decided_by: "admin:eric@example.com" });
    const after = await (await call(`/admin/fairplay/case/${maya.id}`))!.text();
    expect(after).toContain("Granted");
    expect(after).not.toContain('value="claus:grant"');
  });

  it("shows a clean win waiting for its run through the maze, and lets a person give the crate", async () => {
    const { sql, call, decideHold } = await desk();
    const { user } = await createGuest(sql, T0, "Lou");
    await setCase(sql, user.id, "cleared", "admin:eric@example.com", "a look", T0);
    expect(await settleSantaWin(sql, { userId: user.id, matchId: "lobby:LOU:1", at: Date.now(), fair: clean, run: { lives: null, at: null } })).toBe("waiting");
    expect(await (await call(`/admin/fairplay/case/${user.id}`))!.text()).toContain("Waiting for a run");
    expect(await decideHold(user.id, "claus:grant", "their saves never landed")).toContain("Claus Crate granted");
    expect(await crates(sql, user.id)).toBe(1);
  });

  it("closing a hold grants nothing; a player with no hold has no such card", async () => {
    const { sql, call, held, decideHold } = await desk();
    const dee = await held("Dee");
    expect(await decideHold(dee.id, "claus:void", "engine play through the whole match")).toContain("Hold closed: no Claus Crate for that match.");
    expect(await crates(sql, dee.id)).toBe(0);
    expect(await clausHoldOf(sql, dee.id)).toMatchObject({ status: "void" });
    expect(await (await call(`/admin/fairplay/case/${dee.id}`))!.text()).toContain("Closed without the crate");
    const { user: sam } = await createGuest(sql, T0, "Sam");
    await setCase(sql, sam.id, "watch", "admin:eric@example.com", "a look", T0);
    expect(await (await call(`/admin/fairplay/case/${sam.id}`))!.text()).not.toContain("Santa's prize");
  });
});

/**
 * Santa's prize needs a run that got to him (Dec 21; dungeon.ts "Santa's right", santa-run.ts). Each test goes through what a player's app
 * calls: the maze's saves (POST /api/dungeon/run), the match's POST, the lobby's result writer, and where the crate is (GET).
 */
describe("his crate needs a run that got to him", () => {
  const WAY = ["jingle", "tinsel", "sprout", "cocoa", "nutmeg", "holly"];
  const START = { at: { c: 10, r: 1 }, beaten: [] as string[], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [] as string[], golden: false, seen: "01", done: false, id: 7 };
  type Run = typeof START;
  const REACHED: Run = { ...START, at: { c: 17, r: 24 }, beaten: WAY };
  const DONE: Run = { ...REACHED, beaten: [...WAY, "santa"], done: true };
  /** (One match's worth of the player's own judged moves, clean and enough to weigh: worked out once, for every win here.) */
  let judgedMoves: LobbyRecord["fair"];
  const judged = () => (judgedMoves ??= { p1: match({ auto: true, score: (_m, i) => (i === 1 ? 0.6 : i === 0 ? 0.55 : 0.4) }).play(20) });

  async function maze() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const user = await signInWithIdentity(sql, (await createGuest(sql, T0 - 1000, "Maya")).user, "email", "maya@example.com", {}, T0 - 500);
    const cookie = `hc_session=${await createSession(sql, user.id, Date.now())}`;
    let stamp = T0;
    let base: number[] = [];
    let games = 0;
    /** The device's checkpoint, over the copy it last agreed on (or `over`). */
    const save = async (run: Run, over = base) => {
      const res = await handleAccountApi(new Request("https://hunchess.com/api/dungeon/run", { method: "POST", headers: { cookie }, body: JSON.stringify({ dungeon: "holiday", run, savedAt: ++stamp, base: over }) }), { DB: d1 } as never);
      const b = (await res!.json()) as { saved: boolean };
      if (b.saved) base = [stamp];
      return b.saved;
    };
    /** His match asked for as he sees you: the lobby's record as the server made it. */
    const meet = async () => {
      let made: LobbyRecord | null = null;
      const at = T0 + 60_000 * ++games;
      const r = await startSantaMatch(user.id, async (code, overrides, party) => ((made = { ...newLobbyRecord(code, at, overrides, party), startedAt: at + 1000, humans: [{ id: "p1", name: "Maya" }] } as LobbyRecord), true), { sql, live: async () => false }, at);
      expect(r.status).toBe(200);
      return made!;
    };
    /** The match over: its result written, as the lobby does. */
    const end = (rec: LobbyRecord, how: "won" | "lost" | "none" | "flagged") =>
      writeResult({ sql, mode: "raid" as const, mail: undefined, signedInOnly: false, paused: false, off: false } as never, how === "flagged" ? rec : { ...rec, fair: judged() }, {
        playerId: "p1",
        userId: user.id,
        result: { playerId: "p1", placement: 1, players: 1, team: null, teamWon: how !== "lost", avgScore: 0.5, rating: null, brilliant: 0, bestMove: null, ranked: false, evalBar: null, bossId: SANTA_MATCH.boss, ...(how === "none" ? { noResult: true } : {}) } as PendingResult["result"],
        at: rec.createdAt + 600_000,
        span: { moves: 30, ms: 500_000 },
        opponents: [],
        battle: { moves: 30, ms: 500_000 },
      });
    const prize = async () => ((await (await santaPrizeResponse(sql, user.id)).json()) as { prize: string }).prize;
    /** His match asked for with what the device has of its run: the server's answer, with the lobbies and places it made for it. */
    const ask = async (asked: unknown) => {
      let lobbies = 0;
      const places = async () => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM santa_matches"))!.n;
      const before = await places();
      const r = await startSantaMatch(user.id, async () => (lobbies++, true), { sql, live: async () => false }, T0 + 60_000 * ++games, askedRun(asked));
      return { body: (await r.json()) as { lobby?: string; left?: number }, lobbies, places: (await places()) - before };
    };
    return { sql, user, save, meet, ask, end, prize, crates: () => crates(sql, user.id) };
  }

  it("the whole way: a run saved past Holly, his match won, the crate", async () => {
    const m = await maze();
    await m.save(START);
    await m.save(REACHED);
    const rec = await m.meet();
    await m.end(rec, "won");
    expect(await m.prize()).toBe("granted");
    expect(await m.crates()).toBe(1);
    // (Written again, a retried save, and his win saved in the maze after: still one.)
    await m.end(rec, "won");
    await m.save(DONE);
    expect(await m.crates()).toBe(1);
    expect(await clausHoldOf(m.sql, m.user.id)).toBeNull();
  });

  it("the maze skipped: he can be fought and beaten, and the win gives no crate, no Santa in Boss Battle and no fair-play case until a run gets there", async () => {
    const m = await maze();
    await m.end(await m.meet(), "won");
    expect(await m.crates()).toBe(0);
    expect(await clausCrateWon(m.sql, m.user.id)).toBe(false);
    expect(await m.sql.all("SELECT boss FROM boss_unlocks WHERE user_id = ?", m.user.id)).toEqual([]);
    expect(await caseOf(m.sql, m.user.id)).toBeNull();
    expect(await m.prize()).toBe("waiting");
    // Part of the way isn't there: every minion on the way, whichever is missing.
    await m.save(START);
    for (const missing of WAY) await m.save({ ...REACHED, beaten: WAY.filter((x) => x !== missing) });
    expect(await m.crates()).toBe(0);
    // The run that gets to him proves it: the crate, with that save.
    await m.save(REACHED);
    expect(await m.crates()).toBe(1);
    expect(await m.prize()).toBe("granted");
    expect((await m.sql.all<{ boss: string }>("SELECT boss FROM boss_unlocks WHERE user_id = ?", m.user.id)).map((r) => r.boss)).toEqual([SANTA_MATCH.boss]);
  });

  it("another account's run proves nothing for yours", async () => {
    const m = await maze();
    const { user: bo } = await createGuest(m.sql, T0, "Bo");
    await m.save(REACHED);
    await m.sql.run("UPDATE dungeon_runs SET user_id = ? WHERE user_id = ?", bo.id, m.user.id);
    await m.end(await m.meet(), "won");
    expect(await m.prize()).toBe("waiting");
  });

  it("a save still on its way, or none all run long (offline): he fights, and the save that lands during the match or after it gives the crate", async () => {
    const during = await maze();
    const rec = await during.meet();
    await during.save(REACHED);
    await during.end(rec, "won");
    expect(await during.crates()).toBe(1);
    // (Nothing landed until the end card: the finished run is the first save the server ever sees.)
    const after = await maze();
    await after.end(await after.meet(), "won");
    expect(await after.crates()).toBe(0);
    await after.save(DONE);
    expect(await after.crates()).toBe(1);
    // (The finished run lands before the win is written: the two are sent within a second of each other.)
    const before = await maze();
    const r2 = await before.meet();
    await before.save(DONE);
    await before.end(r2, "won");
    expect(await before.crates()).toBe(1);
  });

  it("a failed read as he's asked for never stops his match, and the run saved proves the win", async () => {
    const m = await maze();
    await m.save(REACHED);
    let made: LobbyRecord | null = null;
    const down: Sql = { ...m.sql, first: (async (q: string, ...p: unknown[]) => (q.includes("dungeon_runs") ? Promise.reject(new Error("D1 is down")) : m.sql.first(q, ...p))) as Sql["first"] };
    const r = await startSantaMatch(m.user.id, async (code, overrides, party) => ((made = { ...newLobbyRecord(code, T0, overrides, party), startedAt: T0 + 1000, humans: [{ id: "p1", name: "Maya" }] } as LobbyRecord), true), { sql: down, live: async () => false }, T0);
    expect(r.status).toBe(200);
    await m.end(made!, "won");
    expect(await m.crates()).toBe(1);
  });

  it("used once a life: each loss spends one, and a run whose lives are all lost proves nothing more, saved again or not", async () => {
    const m = await maze();
    await m.save(REACHED);
    await m.end(await m.meet(), "lost");
    // (The page closed before the loss was saved, and another device played on from the copy from before it: one life left all the same.)
    await m.save({ ...REACHED, at: { c: 17, r: 25 } });
    await m.end(await m.meet(), "lost");
    await m.save({ ...REACHED, at: { c: 17, r: 26 } });
    await m.end(await m.meet(), "won");
    expect(await m.crates()).toBe(0);
    await m.save({ ...DONE });
    expect(await m.prize()).toBe("waiting");
    // A new run that gets there proves it.
    await m.save(START);
    expect(await m.prize()).toBe("waiting");
    await m.save(REACHED);
    expect(await m.prize()).toBe("granted");
  });

  it("an honest second try: the loss saved, the last life's win gives the crate; so does a new run, its start saved or not", async () => {
    const m = await maze();
    await m.save(REACHED);
    await m.end(await m.meet(), "lost");
    await m.save({ ...REACHED, lives: 0 });
    await m.end(await m.meet(), "won");
    expect(await m.crates()).toBe(1);
    for (const saved of [true, false]) {
      const n = await maze();
      await n.save({ ...REACHED, lives: 0 });
      await n.end(await n.meet(), "lost");
      if (saved) await n.save(START);
      await n.save(REACHED);
      await n.end(await n.meet(), "won");
      expect(await n.crates(), `start saved: ${saved}`).toBe(1);
    }
  });

  it.each([2, 1, 0])("a loss the device missed (the app closed), %i extra lives left: the answer says what's left, and claims no place and makes no lobby", async (lives) => {
    const m = await maze();
    await m.save({ ...REACHED, lives });
    await m.end(await m.meet(), "lost");
    expect(await m.ask({ run: { id: REACHED.id, lives } })).toEqual({ body: { left: lives - 1 }, lobbies: 0, places: 0 });
    // The device took it: the next one is a match, and its win gives the crate. (Below zero the run started over: a new one that gets there.)
    if (lives > 0) await m.save({ ...REACHED, lives: lives - 1 });
    else {
      await m.save({ ...START, id: 8 });
      await m.save({ ...REACHED, id: 8 });
    }
    const next = await m.ask({ run: lives > 0 ? { id: REACHED.id, lives: lives - 1 } : { id: 8, lives: 1 } });
    expect(next).toMatchObject({ body: { seat: 0 }, lobbies: 1, places: 1 });
    await m.end(await m.meet(), "won");
    expect(await m.prize()).toBe("granted");
  });

  it("one loss missed and the rest lost as usual: every loss counts once", async () => {
    const m = await maze();
    await m.save({ ...REACHED, lives: 2 });
    await m.end(await m.meet(), "lost");
    expect((await m.ask({ run: { id: REACHED.id, lives: 2 } })).body).toEqual({ left: 1 });
    await m.save({ ...REACHED, lives: 1 });
    await m.end(await m.meet(), "lost");
    await m.save({ ...REACHED, lives: 0 });
    expect((await m.ask({ run: { id: REACHED.id, lives: 0 } })).body).toMatchObject({ seat: 0 });
    await m.end(await m.meet(), "won");
    expect(await m.prize()).toBe("granted");
  });

  it("a new run whose saves haven't landed, a run with no name (an older app) and a device already lower: none is told of a loss", async () => {
    const m = await maze();
    await m.save({ ...REACHED, lives: 0 });
    await m.end(await m.meet(), "lost");
    for (const asked of [{ run: { id: 8, lives: 1 } }, {}, { run: null }, { run: { lives: 1 } }, { run: { id: "7", lives: 1 } }, { run: { id: 7, lives: -3 } }]) expect((await m.ask(asked)).body, JSON.stringify(asked)).toMatchObject({ seat: 0 });
    const lower = await maze();
    await lower.save(REACHED);
    await lower.end(await lower.meet(), "lost");
    expect((await lower.ask({ run: { id: REACHED.id, lives: 0 } })).body).toMatchObject({ seat: 0 });
  });

  it.each([0, 1])("a new run whose first save to land is already past Holly, %i extra lives: the old run's loss is never told to it", async (lives) => {
    const m = await maze();
    await m.save({ ...REACHED, lives });
    await m.end(await m.meet(), "lost");
    await m.save({ ...REACHED, id: 8, lives });
    expect((await m.ask({ run: { id: 8, lives } })).body).toMatchObject({ seat: 0 });
    await m.end(await m.meet(), "won");
    expect(await m.prize()).toBe("granted");
  });

  it("an old run's loss written once a new run has got to him spends nothing of the new run's", async () => {
    const m = await maze();
    await m.save({ ...REACHED, lives: 0 });
    const old = await m.meet();
    await m.save({ ...REACHED, id: 8, lives: 0 });
    await m.end(old, "lost");
    expect((await m.ask({ run: { id: 8, lives: 0 } })).body).toMatchObject({ seat: 0 });
  });

  it("a win whose result screen was closed is never told as a loss", async () => {
    const m = await maze();
    await m.save({ ...REACHED, lives: 0 });
    await m.end(await m.meet(), "won");
    expect((await m.ask({ run: { id: REACHED.id, lives: 0 } })).body).toMatchObject({ seat: 0 });
  });

  it("a failed read tells nobody of a loss: he fights", async () => {
    const m = await maze();
    await m.save(REACHED);
    await m.end(await m.meet(), "lost");
    const down: Sql = { ...m.sql, first: (async (q: string, ...p: unknown[]) => (q.includes("dungeon_runs") ? Promise.reject(new Error("D1 is down")) : m.sql.first(q, ...p))) as Sql["first"] };
    const r = await startSantaMatch(m.user.id, async () => true, { sql: down, live: async () => false }, T0, { id: REACHED.id, lives: 1 });
    expect(await r.json()).toMatchObject({ seat: 0 });
  });

  it("a match with no result, or one nobody came to, spends nothing", async () => {
    const m = await maze();
    await m.save({ ...REACHED, lives: 0 });
    await m.meet();
    await m.end(await m.meet(), "none");
    await m.end(await m.meet(), "won");
    expect(await m.crates()).toBe(1);
  });

  it("a run already finished proves no later win: he's beaten there, and a new match needs a new run", async () => {
    // (Its win was on the device, which gives no crate.)
    const m = await maze();
    await m.save(DONE);
    await m.end(await m.meet(), "won");
    expect(await m.prize()).toBe("waiting");
    await m.save(START);
    await m.save(REACHED);
    expect(await m.prize()).toBe("granted");
  });

  it("two devices: the run started over on one while the other fights him: the run that met him is what counts", async () => {
    const m = await maze();
    await m.save(REACHED);
    const rec = await m.meet();
    await m.save(START);
    await m.end(rec, "won");
    expect(await m.crates()).toBe(1);
  });

  it("a match made before this shipped is settled as it was then", async () => {
    const m = await maze();
    const rec = { ...newLobbyRecord("OLDER", T0, JSON.parse(JSON.stringify(santaMatchSettings())), santaParty(m.user.id, "pass0", T0)), startedAt: T0 + 1000, humans: [{ id: "p1", name: "Maya" }] } as LobbyRecord;
    await m.end(rec, "won");
    expect(await m.crates()).toBe(1);
  });

  it("fair play comes first: a flagged win with no run is held for a person, who is told, and no save releases it", async () => {
    const m = await maze();
    await m.end(await m.meet(), "flagged");
    expect(await m.prize()).toBe("held");
    expect((await clausHoldOf(m.sql, m.user.id))!.why).toMatch(/too few judged.*no saved run/);
    await m.save(REACHED);
    expect(await m.crates()).toBe(0);
    expect(await m.prize()).toBe("held");
  });

  it("a win waiting for its run, and a fair-play case opened meanwhile: the run's save holds it for a person", async () => {
    const m = await maze();
    await m.end(await m.meet(), "won");
    await setCase(m.sql, m.user.id, "review", "detection", "a strong run of matches", T0 + 1);
    await m.save(REACHED);
    expect(await m.crates()).toBe(0);
    expect(await clausHoldOf(m.sql, m.user.id)).toMatchObject({ status: "held" });
  });

  it("the run's save landing as the win is written, between its look for a run and its wait: the crate all the same", async () => {
    const m = await maze();
    const rec = await m.meet();
    let landed = false;
    const race: Sql = {
      ...m.sql,
      first: (async (q: string, ...p: unknown[]) => {
        if (!landed && q.includes("INSERT INTO claus_crate_holds")) (landed = true), await m.save(REACHED);
        return m.sql.first(q, ...p);
      }) as Sql["first"],
    };
    expect(await settleSantaWin(race, { userId: m.user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean, run: rec.party!.santaRun! })).toBe("granted");
    expect(landed).toBe(true);
    expect(await m.crates()).toBe(1);
  });

  it("an admin's test match spends no life of the run", async () => {
    const m = await maze();
    await m.save({ ...REACHED, lives: 0 });
    const rec = await m.meet();
    await m.end({ ...rec, overrides: { ...rec.overrides, tested: true } }, "lost");
    await m.end(await m.meet(), "won");
    expect(await m.crates()).toBe(1);
  });

  it("a clean win waiting gives way to a flagged one, held for a person; a held one gives way to a clean win waiting for its run", async () => {
    const m = await maze();
    await m.end(await m.meet(), "won");
    await m.end(await m.meet(), "flagged");
    expect(await m.prize()).toBe("held");
    expect((await caseOf(m.sql, m.user.id))?.status).toBe("watch");
    await m.end(await m.meet(), "won");
    expect(await m.prize()).toBe("waiting");
    await m.save(REACHED);
    expect(await m.crates()).toBe(1);
  });

  it("a person can give a crate that waits for its run", async () => {
    const m = await maze();
    await m.end(await m.meet(), "won");
    expect(await releaseClausHold(m.sql, m.user.id, "admin:a@example.com", "Their saves never landed.", T0 + 1)).toEqual({ ok: true, granted: true });
    expect(await m.prize()).toBe("granted");
  });

  it("a failed grant never fails the run's save, and the next question for the crate gives it", async () => {
    const m = await maze();
    await m.end(await m.meet(), "won");
    await m.sql.run("ALTER TABLE claus_crate_holds RENAME TO away");
    expect(await m.save(REACHED)).toBe(true);
    await m.sql.run("ALTER TABLE away RENAME TO claus_crate_holds");
    expect(await m.crates()).toBe(0);
    expect(await m.prize()).toBe("granted");
  });
});
