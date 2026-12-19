import { describe, expect, it, vi } from "vitest";
import { CLAUS_CRATE, DEFAULT_SETTINGS, FAIRPLAY, RECLUSE_ONLINE, SANTA_MATCH, levelForMaia, mulberry32, santaMatchSettings, type Settings } from "@chessroyale/core";
import { legalMoves, type MatchRunner, type MoveScore, type ScoreJob, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, PARTY_ONLY, lobbyClosing, newLobbyRecord, refereeBoard, type LobbyRecord, type PendingResult } from "../src/lobby.ts";
import type { Phase2SearchRequest } from "../src/bosses/recluse.ts";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAdmin } from "../src/admin.ts";
import { caseOf, decide, raiseCase, setCase, type FairRecord } from "../src/fairplay.ts";
import { clausCrateWon, lockerState } from "../src/locker.ts";
import { SANTA_DAY_FULL, SANTA_MATCH_ON, SIGN_IN_FOR_SANTA, TOO_FEW_JUDGED, TOO_MANY_UNCOUNTED, clausHoldOf, pruneSantaMatches, releaseClausHold, santaMatchId, santaParty, santaPrize, santaPrizeResponse, settleSantaWin, startSantaMatch, voidClausHold, type SantaLimits } from "../src/santa-match.ts";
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
 * scored by `score`, default the first best); otherwise the test answers them (`searches`, `answer`).
 */
function match(o: { engine?: boolean; auto?: boolean; score?: (m: string, i: number) => number; base?: Partial<Settings> } = {}) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const searches: Phase2SearchRequest[] = [];
  const asked: Phase2SearchRequest[] = [];
  const overrides = JSON.parse(JSON.stringify(santaMatchSettings()));
  const core = new LobbyCore(
    newLobbyRecord("SANTA", now, overrides, santaParty("u0", "pass0", now)),
    {
      now: () => now,
      send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]),
      ...(o.engine === false ? {} : { phase2Search: (req: Phase2SearchRequest) => void (searches.push(req), asked.push(req)), warmEngine: () => {}, phase2NoResult: () => {} }),
    },
    library,
    mulberry32(7),
    // (`base`: what the room is handed each time it wakes, as the bosses resting now.)
    { ...DEFAULT_SETTINGS, ...overrides, boardIntroSeconds: 0, ...o.base } as Settings,
  );
  const all = <K extends Msg["t"]>(t: K) => (inbox.get("p1") ?? []).filter((m) => m.t === t) as Extract<Msg, { t: K }>[];
  const answer = (s: { id: string; fen: string }, score: (m: string, i: number) => number = o.score ?? ((_m, i) => (i === 0 ? 0.6 : 0.4))) => {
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

  it("his Ultimate Sleigh Ride lands on the server by its own fallback, and the match stays refereed", () => {
    // (Before: the ride's step asked the host's device for its pick, which took the match off the server's word, so a refereed win
    // that saw a ride could never reach the Claus Crate. Found when the Sleigh Ride and this match met on main, Dec 19. No device is
    // asked now: nothing searched, so each rider hops one rank, the ride's own answer for no engine. A ride picked by the engine
    // server is the next step.)
    const m = match({ auto: true, score: (_m, i) => (i === 1 ? 0.6 : i === 0 ? 0.55 : 0.4) });
    const fair = m.play(20);
    const powers = m.runner().state.boss!.powers as unknown as { ults: number; ride: { at: number; moves: { from: string; to: string; piece: string }[]; gain: number | null } };
    // He rode once in those twenty turns, with riders aboard, and nothing was searched for it (no gain worked out).
    expect(powers.ults).toBe(1);
    expect(powers.ride.moves.length).toBeGreaterThan(0);
    expect(powers.ride.gain).toBeNull();
    // Each rider hopped one rank toward you, on its own file.
    for (const r of powers.ride.moves) expect([r.to[0], Number(r.to[1])], `${r.from}-${r.to}`).toEqual([r.from[0], Number(r.from[1]) - 1]);
    // The match is still the server's alone, and every one of the player's turns was judged by it.
    expect(m.core.record.unvouched).toBeUndefined();
    expect(fair).toHaveLength(20);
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

  it("Santa's strength on the server is the stand-in for his Maia rating", () => {
    expect(levelForMaia(SANTA_MATCH.maia)).toBeGreaterThan(0);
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
    expect(await decideHold(maya.id, "claus:grant", "ok")).not.toContain("Claus Crate granted.");
    expect(await crates(sql, maya.id)).toBe(0);
    expect(await decideHold(maya.id, "claus:grant", "watched the match: clean play")).toContain("Claus Crate granted.");
    expect(await crates(sql, maya.id)).toBe(1);
    expect(await clausHoldOf(sql, maya.id)).toMatchObject({ status: "granted", decided_by: "admin:eric@example.com" });
    const after = await (await call(`/admin/fairplay/case/${maya.id}`))!.text();
    expect(after).toContain("Granted");
    expect(after).not.toContain('value="claus:grant"');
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
