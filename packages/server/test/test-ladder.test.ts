import { describe, expect, it, vi } from "vitest";
import { RANKED_1V1, TEST_LADDER, cupId, newModeRecord, newRankedRecord, rankView, ratingNow, startOnOrAfter } from "@chessroyale/core";
import { Chess } from "chess.js";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, publicProfile, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { STALE_ADMIN } from "../src/admin.ts";
import { DuelCore, newDuelRecord, type DuelIO, type DuelOutgoing, type DuelRecord } from "../src/duel-room.ts";
import { ensureEvents, playersOf, register } from "../src/events.ts";
import { duelInputs, residentsJudgeList } from "../src/fairplay-duel.ts";
import { gamesPlayed } from "../src/live.ts";
import { modeRecordOf } from "../src/mode-ranks.ts";
import { rankedRecordOf, type FinishedDuel } from "../src/ranked.ts";
import { LEFT_OUT, SHOWN_ALL_SQL, forgetTopPlaces, rankOf, rankedSummary, shownAbove } from "../src/ranked-schema.ts";
import { badgeOf } from "../src/squads-do.ts";
import { handleTestLadder, recordTestLadder, seatTestLadder, setTestLadder, testBotMove, testLadderOn, type OneGameAtATime, type TestLadderMark } from "../src/test-ladder.ts";
import { memoryDb } from "./memory-db.ts";

// (squads-do.ts, for its turn-order badge, imports the engine's container class: a stand-in, as mode-leaves.test.ts's.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));

/**
 * Ranked 1 v 1's test ladder (test-ladder.ts; docs/decisions/2026-12-12-test-ladder.md): the gate (an admin with it on for their own
 * account, no one else), the bot the room plays, Win and Lose, a game that moves only the tester's rank and is kept marked, fair play never
 * reading it, the account left out of the ladder, and the reset.
 */

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const ADMIN = "boss@example.test";
const env = (db: unknown) => ({ DB: db as D1Database, ADMIN_EMAILS: ADMIN });

async function setup() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const admin = await createGuest(sql, T0, "Admin");
  await sql.run("UPDATE users SET email = ? WHERE id = ?", ADMIN, admin.user.id);
  const other = await createGuest(sql, T0, "Other");
  await sql.run("UPDATE users SET email = ? WHERE id = ?", "player@example.test", other.user.id);
  return { sql, d1, admin: { ...admin, user: { ...admin.user, email: ADMIN } }, other: { ...other, user: { ...other.user, email: "player@example.test" } } };
}

/** The account's switch on, straight in the database (as the route sets it). */
const switchOn = (sql: Sql, uid: string) => sql.run("UPDATE users SET test_ladder = 1 WHERE id = ?", uid);
/** What's kept of the tester's 1 v 1: their rank row, leave marks and games. */
const keptOf = async (sql: Sql, uid: string) => ({
  rank: await sql.first("SELECT 1 AS x FROM ranked_1v1 WHERE user_id = ?", uid),
  marks: await sql.all("SELECT kind FROM ranked_conduct WHERE user_id = ?", uid),
  games: await sql.all("SELECT id FROM ranked_1v1_games WHERE white_id = ?1 OR black_id = ?1", uid),
});
const NOTHING = { rank: null, marks: [], games: [] };

/** A request to the switch with this session. */
const ask = (path: string, token: string, body?: unknown) =>
  new Request(`https://hunchess.test${path}`, { method: body === undefined ? "GET" : "POST", headers: { cookie: `hc_session=${token}`, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

let n = 0;
/** A finished test-ladder game: the tester in `tester`'s seat, the bot in the other. */
const tlGame = (uid: string, tester: Color, result: FinishedDuel["result"], patch: Partial<FinishedDuel> = {}): FinishedDuel & { testLadder: TestLadderMark } => ({
  id: `TL${++n}`,
  players: tester === "w" ? { w: uid, b: TEST_LADDER.botId } : { w: TEST_LADDER.botId, b: uid },
  control: "blitz",
  result,
  reason: "resign",
  moves: Array.from({ length: 40 }, () => "e2e4"),
  times: Array.from({ length: 40 }, () => 1500),
  startedAt: T0,
  endedAt: T0 + 6 * MIN,
  conduct: {},
  testLadder: { tester, botRating: 1500 },
  ...patch,
});

describe("the gate: an admin with the test ladder on, for their own account", () => {
  it("a non-admin, an admin without the switch, an admin with it", async () => {
    const { sql, d1, admin, other } = await setup();
    const e = env(d1);
    expect(await testLadderOn(sql, e, other.user)).toBe(false);
    expect(await testLadderOn(sql, e, admin.user)).toBe(false);
    // (A player's own switch, set straight in the database, is no admin's: still off.)
    await sql.run("UPDATE users SET test_ladder = 1 WHERE id = ?", other.user.id);
    expect(await testLadderOn(sql, e, other.user)).toBe(false);
    // The switch's route: anyone but an admin is answered "Not found" and changes nothing.
    const refused = await handleTestLadder(ask("/api/admin/test-ladder", other.token, { on: true }), e, { now: T0 });
    expect(refused?.status).toBe(404);
    // An admin turns it on for their own account only.
    const on = await handleTestLadder(ask("/api/admin/test-ladder", admin.token, { on: true }), e, { now: T0 });
    expect(await on?.json()).toEqual({ on: true });
    expect(await testLadderOn(sql, e, admin.user)).toBe(true);
    expect(await (await handleTestLadder(ask("/api/admin/test-ladder", admin.token), e, { now: T0 }))?.json()).toEqual({ on: true });
    // An admin's session older than ADMIN.sessionHours: refused, as every admin route, with its "sign in again" line (staleAdmin's 401,
    // Dec 13; it was "Not found", so Settings' switch greyed with no word why). Asking and switching alike.
    for (const body of [undefined, { on: false }]) {
      const stale = await handleTestLadder(ask("/api/admin/test-ladder", admin.token, body), e, { now: T0 + 400 * 3_600_000 });
      expect(stale?.status).toBe(401);
      expect(await stale?.json()).toEqual({ message: STALE_ADMIN });
    }
    expect(await testLadderOn(sql, e, admin.user)).toBe(true);
  });

  it("no longer an admin with it on (the review's 4): switched off as it queues, its climbed rank back to the start; Off twice never wipes a real rank", async () => {
    const { sql, d1, admin } = await setup();
    const uid = admin.user.id;
    await switchOn(sql, uid);
    for (let i = 0; i < RANKED_1V1.placements.games; i++) await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    expect((await keptOf(sql, uid)).rank).not.toBeNull();
    // Its address left ADMIN_EMAILS: the gate (asked before the queue reads the entrant) says no, and the switch is off, the rank gone.
    expect(await testLadderOn(sql, { ...env(d1), ADMIN_EMAILS: "" }, admin.user)).toBe(false);
    expect(await keptOf(sql, uid)).toEqual(NOTHING);
    expect((await sql.first<{ test_ladder: number | null }>("SELECT test_ladder FROM users WHERE id = ?", uid))!.test_ladder).toBeNull();
    // A real rank earned since: a second Off (the route's, or the gate's again) leaves it alone.
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1600, 80, 9, 5, 4, 0, 300)", uid);
    await setTestLadder(sql, uid, false);
    expect(await testLadderOn(sql, { ...env(d1), ADMIN_EMAILS: "" }, admin.user)).toBe(false);
    expect((await keptOf(sql, uid)).rank).not.toBeNull();
  });
});

/** A room for a test-ladder game: the tester connects (the bot is always here); a clock we move. */
function tlRoom(tester: Color = "w", uid = "me") {
  let now = T0;
  const conn: Record<Color, boolean> = { w: false, b: false };
  const inbox: Record<Color, DuelOutgoing[]> = { w: [], b: [] };
  const io: DuelIO = { now: () => now, send: (c, msg) => void (conn[c] && inbox[c].push(msg)), connected: (c) => conn[c] };
  const p = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });
  const players = tester === "w" ? { w: p(uid, "Me"), b: p(TEST_LADDER.botId, "Bot") } : { w: p(TEST_LADDER.botId, "Bot"), b: p(uid, "Me") };
  const record: DuelRecord = newDuelRecord("ABCDE", now, players, { testLadder: { tester, botRating: 1500 } });
  const core = () => new DuelCore(record, io);
  const at = (t: number) => {
    now = t;
    core().alarm();
  };
  /** Runs the room's alarms up to `t`, as the object would. */
  const until = (t: number) => {
    for (let i = 0; i < 200; i++) {
      const next = core().nextAlarm;
      if (next === null || next > t) break;
      at(Math.max(now, next));
    }
    at(t);
  };
  conn[tester] = true;
  core().connect(tester);
  const send = (msg: Parameters<DuelCore["message"]>[1]) => core().message(tester, msg);
  return { record, core, at, until, send, inbox, now: () => now, set: (t: number) => void (now = t) };
}

describe("the room plays the bot", () => {
  it("the game starts with the tester alone (the bot is here), the bot votes, and answers each move on the room's alarm", () => {
    const r = tlRoom("w");
    expect(r.core().phase()).toBe("versus");
    expect(r.core().view()).toMatchObject({ connected: { w: true, b: true }, testLadder: "w" });
    const voteAt = r.record.game!.voteAt;
    // Its pick comes TEST_LADDER.pickMs into the vote, on the alarm.
    expect(r.core().nextAlarm).toBeLessThanOrEqual(voteAt + TEST_LADDER.pickMs[1]);
    r.until(voteAt + TEST_LADDER.pickMs[1]);
    expect(r.record.game!.picks.b).not.toBeNull();
    r.until(voteAt + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs) + 10);
    expect(r.core().phase()).toBe("play");
    // The tester moves; the bot's reply comes within TEST_LADDER.moveMs, legal.
    r.send({ t: "move", uci: "e2e4", ply: 0 });
    const after = r.now();
    expect(r.core().nextAlarm).toBeLessThanOrEqual(after + TEST_LADDER.moveMs[1]);
    r.until(after + TEST_LADDER.moveMs[1]);
    expect(r.record.game!.moves).toHaveLength(2);
    expect(r.inbox.w.filter((m) => m.t === "move")).toHaveLength(2);
  });

  it("the bot's move: a mate when it has one, else its biggest capture, else any legal move", () => {
    // (Black to move: Qh4 mates after f3 and g4.)
    expect(testBotMove("rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2", 0.5)).toBe("d8h4");
    // (A queen to take beats a pawn.)
    expect(testBotMove("4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1", 0)).toBe("e4d5");
    const start = new Chess();
    const m = testBotMove(start.fen(), 0.3)!;
    expect(start.moves({ verbose: true }).some((x) => x.from + x.to === m)).toBe(true);
  });
});

describe("Win and Lose", () => {
  /** In play, both first moves made (the tester White). */
  function inPlay(uid = "me") {
    const r = tlRoom("w", uid);
    r.until(r.record.game!.voteAt + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs) + 10);
    r.send({ t: "move", uci: "e2e4", ply: 0 });
    r.until(r.now() + TEST_LADDER.moveMs[1]);
    expect(r.record.game!.moves).toHaveLength(2);
    return r;
  }

  it("refused before both first moves, and from anyone but the tester", () => {
    const r = tlRoom("w");
    r.until(r.record.game!.voteAt + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs) + 10);
    r.send({ t: "testWin" });
    expect(r.core().end).toBeNull();
    const p = inPlay();
    p.core().message("b", { t: "testWin" });
    expect(p.core().end).toBeNull();
    // (In a game that isn't a test's, nothing at all.)
    const plain = newDuelRecord("FGHJK", T0, { w: { uid: "a", name: "A", look: null, rank: rankView(null) }, b: { uid: "b", name: "B", look: null, rank: rankView(null) } });
    expect(plain.testLadder).toBeUndefined();
  });

  it("Win: the bot resigns, a real win, nobody's leave; Lose: the tester resigns with no leave fee; the finished game carries the mark", () => {
    const w = inPlay();
    w.send({ t: "testWin" });
    expect(w.core().end).toMatchObject({ result: "1-0", reason: "resign", by: "b" });
    expect(w.record.conduct).toEqual({});
    expect(w.core().takeFinished()).toMatchObject({ result: "1-0", testLadder: { tester: "w", botRating: 1500 }, conduct: {} });
    const l = inPlay();
    l.send({ t: "testLose" });
    expect(l.core().end).toMatchObject({ result: "0-1", reason: "resign", by: "w" });
    // (A real Resign this early would be a leave: LEAVES.quickResignMoves. Lose isn't one.)
    expect(l.record.conduct).toEqual({});
  });
});

describe("recording: only the tester's rank, the game kept marked, fair play never reading it", () => {
  it("a win moves the tester's rank as a real one would; nothing of the bot is written", async () => {
    const { sql, admin } = await setup();
    const uid = admin.user.id;
    await switchOn(sql, uid);
    // Placements first: five games place the tester.
    for (let i = 0; i < RANKED_1V1.placements.games; i++) await recordTestLadder(sql, tlGame(uid, i % 2 ? "b" : "w", i % 2 ? "0-1" : "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    const placed = (await rankedRecordOf(sql, uid)).record;
    expect(placed.games).toBe(RANKED_1V1.placements.games);
    expect(placed.ladder).not.toBeNull();
    const out = await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + 10 * MIN }), T0 + 10 * MIN);
    expect(out!.w.change!.points).toBeGreaterThan(0);
    expect(out!.b).toEqual({ change: null, coins: 0 });
    const after = (await rankedRecordOf(sql, uid)).record;
    expect(after.ladder).toBe(placed.ladder! + out!.w.change!.points!);
    // The bot has no rank row, no account, and the game's row is marked, with nothing fair play reads.
    expect(await sql.first("SELECT 1 AS x FROM ranked_1v1 WHERE user_id = ?", TEST_LADDER.botId)).toBeNull();
    const row = await sql.first<{ test_ladder: number; pre: string | null; fair_at: number | null; white_id: string; black_id: string }>("SELECT test_ladder, pre, fair_at, white_id, black_id FROM ranked_1v1_games WHERE id = ?", `TL${n}`);
    expect(row).toMatchObject({ test_ladder: 1, pre: null, white_id: uid, black_id: TEST_LADDER.botId });
    expect(row!.fair_at).not.toBeNull();
    expect((await residentsJudgeList(sql, 20, T0 + 3 * 86_400_000)).games).toEqual([]);
    expect(await duelInputs(sql, uid, T0 + 20 * MIN)).toEqual([]);
    // Recorded twice (a retry): nothing more moves.
    const again = await recordTestLadder(sql, tlGame(uid, "w", "1-0", { id: `TL${n}`, endedAt: T0 + 10 * MIN }), T0 + 10 * MIN);
    expect((await rankedRecordOf(sql, uid)).record.ladder).toBe(after.ladder);
    expect(again!.w.change!.points).toBe(out!.w.change!.points);
    // The profile's recent games name the bot as a test.
    expect((await rankedSummary(sql, uid)).recent[0]!.opponent).toMatchObject({ id: TEST_LADDER.botId, name: TEST_LADDER.recentName });
  });

  it("a loss moves it down; an aborted game is nobody's unless the tester dodged it", async () => {
    const { sql, admin } = await setup();
    const uid = admin.user.id;
    await switchOn(sql, uid);
    for (let i = 0; i < RANKED_1V1.placements.games; i++) await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    const before = (await rankedRecordOf(sql, uid)).record.ladder!;
    const lost = await recordTestLadder(sql, tlGame(uid, "b", "1-0", { endedAt: T0 + 10 * MIN }), T0 + 10 * MIN);
    expect(lost!.b.change!.points).toBeLessThan(0);
    expect((await rankedRecordOf(sql, uid)).record.ladder).toBe(before + lost!.b.change!.points!);
    expect(await recordTestLadder(sql, tlGame(uid, "w", "aborted", { reason: "abort", conduct: { b: "dodge" } }))).toBeNull();
  });

  it("stays out of ops' count of games played (the review's 5): its games and its dodges", async () => {
    const { sql, admin } = await setup();
    const uid = admin.user.id;
    await switchOn(sql, uid);
    await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + MIN }), T0 + MIN);
    await recordTestLadder(sql, tlGame(uid, "w", "aborted", { reason: "abort", conduct: { w: "dodge" }, endedAt: T0 + 2 * MIN }), T0 + 2 * MIN);
    expect((await keptOf(sql, uid)).marks).toEqual([{ kind: "dodge" }]);
    expect(await gamesPlayed(sql, T0 - MIN)).toBe(0);
  });
});

describe("switched off during a game (the review's 2): nothing of it is recorded", () => {
  /** The tester's game in play with the switch on, then Off from Settings (its rank back to the start). */
  async function offMidGame() {
    const { sql, d1, admin } = await setup();
    const uid = admin.user.id;
    const e = env(d1);
    await handleTestLadder(ask("/api/admin/test-ladder", admin.token, { on: true }), e, { now: T0 });
    for (let i = 0; i < RANKED_1V1.placements.games; i++) await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    const r = tlRoom("w", uid);
    r.until(r.record.game!.voteAt + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs) + 10);
    r.send({ t: "move", uci: "e2e4", ply: 0 });
    r.until(r.now() + TEST_LADDER.moveMs[1]);
    expect(r.record.game!.moves).toHaveLength(2);
    await handleTestLadder(ask("/api/admin/test-ladder", admin.token, { on: false }), e, { now: T0 });
    expect(await keptOf(sql, uid)).toEqual(NOTHING);
    return { sql, uid, r };
  }

  it("the game ends by flag: no rank row, no leave mark, no game row, and no throw", async () => {
    const { sql, uid, r } = await offMidGame();
    // (The tester walks away: their clock runs out.)
    r.until(r.now() + 60 * MIN);
    expect(r.core().end).toMatchObject({ result: "0-1" });
    const finished = r.core().takeFinished()!;
    expect(finished.testLadder).toBeTruthy();
    expect(await recordTestLadder(sql, finished as FinishedDuel & { testLadder: TestLadderMark })).toBeNull();
    // (Even as a leave, its fee and mark: nothing.)
    expect(await recordTestLadder(sql, { ...(finished as FinishedDuel & { testLadder: TestLadderMark }), conduct: { w: "leave" } })).toBeNull();
    expect(await keptOf(sql, uid)).toEqual(NOTHING);
  });

  it("the game ends by Win: nothing; a dodge after Off: nothing", async () => {
    const { sql, uid, r } = await offMidGame();
    r.send({ t: "testWin" });
    expect(r.core().end).toMatchObject({ result: "1-0", reason: "resign" });
    expect(await recordTestLadder(sql, r.core().takeFinished() as FinishedDuel & { testLadder: TestLadderMark })).toBeNull();
    expect(await recordTestLadder(sql, tlGame(uid, "w", "aborted", { reason: "abort", conduct: { w: "dodge" } }))).toBeNull();
    expect(await keptOf(sql, uid)).toEqual(NOTHING);
  });

  it("Off between the recording's read and its write: the game row's INSERT needs the switch, so nothing is written", async () => {
    const { sql, admin } = await setup();
    const uid = admin.user.id;
    await switchOn(sql, uid);
    // (The switch goes off just before the recording's batch, as a tap on Off in another tab would.)
    const racing: Sql = { ...sql, batch: async (st) => (await sql.run("UPDATE users SET test_ladder = NULL WHERE id = ?", uid), sql.batch(st)) };
    expect(await recordTestLadder(racing, tlGame(uid, "w", "1-0", { reason: "timeout" }))).toBeNull();
    expect(await keptOf(sql, uid)).toEqual(NOTHING);
  });
});

describe("the ladder's left-out list reads its test-ladder accounts by their index (the review's 1)", () => {
  it("a search of users_test_ladder, never a scan of the users", async () => {
    const { sql } = await setup();
    const plan = async (q: string) => (await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`)).map((r) => r.detail);
    expect(await plan("SELECT id FROM users WHERE test_ladder = 1 AND id IS NOT NULL")).toEqual([expect.stringMatching(/^SEARCH users USING COVERING INDEX users_test_ladder\b/)]);
    for (const q of [SHOWN_ALL_SQL, `SELECT 1 FROM ranked_1v1 WHERE user_id IN ${LEFT_OUT}`]) {
      const details = await plan(q);
      expect(details.some((d) => d.includes("users_test_ladder")), q).toBe(true);
      expect(details.filter((d) => /^SCAN users\b/.test(d)), q).toEqual([]);
    }
  });
});

describe("other players never see or feel the climbed rank while the switch is on (the review's 3)", () => {
  /** The admin with a climbed rank (placed, Silver or so, rating 2300), the switch on. */
  async function climbed() {
    const { sql, d1, admin } = await setup();
    const uid = admin.user.id;
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 2300, 60, 20, 20, 0, 0, 900)", uid);
    await switchOn(sql, uid);
    const off = () => sql.run("UPDATE users SET test_ladder = NULL WHERE id = ?", uid);
    return { sql, d1, uid, off, none: await rankOf(sql, null), real: await rankOf(sql, { games: 20, ladder: 900 }) };
  }

  it("Squads' turn-order badge shows no 1 v 1 emblem", async () => {
    const { d1, uid, off, none, real } = await climbed();
    expect(real.emblem).not.toBe(none.emblem);
    expect((await badgeOf({ DB: d1 as D1Database }, uid))!.emblem).toBe(none.emblem);
    await off();
    expect((await badgeOf({ DB: d1 as D1Database }, uid))!.emblem).toBe(real.emblem);
  });

  it("the Weekly Cup's public lists show no 1 v 1 rank", async () => {
    const { sql, uid, off, none, real } = await climbed();
    expect((await playersOf(sql, [{ user_id: uid, name: "Admin" }], T0)).get(uid)!.rank).toEqual(none);
    await off();
    expect((await playersOf(sql, [{ user_id: uid, name: "Admin" }], T0)).get(uid)!.rank).toEqual(real);
  });

  it("the Weekly Cup seeds the entry as a new player's", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const start = startOnOrAfter(T0 + 40 * 86_400_000);
    const id = cupId(start);
    const before = start - 2 * 3_600_000;
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await ensureEvents(sql, before);
    // (An established, signed-in account in the US with a climbed rank, the switch on.)
    const g = await createGuest(sql, start - 60 * 86_400_000, "Admin");
    const u = await signInWithIdentity(sql, g.user, "email", ADMIN, {}, start - 60 * 86_400_000);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 2300, 60, 20, 20, 0, 0, 900)", u.id);
    await switchOn(sql, u.id);
    expect((await register(sql, u, id, "US", before)).ok).toBe(true);
    const seed = (await sql.first<{ seed: number }>("SELECT seed FROM event_entries WHERE event_id = ? AND user_id = ?", id, u.id))!.seed;
    expect(seed).toBe(Math.round(ratingNow(newRankedRecord(null), before).rating));
    expect(seed).toBeLessThan(2000);
  });

  it("a first ranked 50 v 50 or Squads match seeds from the start, never from the climbed 1 v 1 rating", async () => {
    const { sql, uid, off } = await climbed();
    for (const mode of ["crowd", "squads"] as const) expect((await modeRecordOf(sql, uid, mode))!.record).toEqual(newModeRecord(mode, {}));
    await off();
    expect((await modeRecordOf(sql, uid, "crowd"))!.record.rating).toBeGreaterThan(newModeRecord("crowd", {}).rating);
  });
});

describe("left out of the ladder, and the reset", () => {
  it("while it's on the account is out of the ladder's count and its public profile shows no 1 v 1 rank; reset and off start it again", async () => {
    forgetTopPlaces();
    const { sql, d1, admin } = await setup();
    const uid = admin.user.id;
    const e = env(d1);
    await handleTestLadder(ask("/api/admin/test-ladder", admin.token, { on: true }), e, { now: T0 });
    for (let i = 0; i < RANKED_1V1.placements.games; i++) await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    expect((await rankedRecordOf(sql, uid)).record.ladder).not.toBeNull();
    expect(await shownAbove(sql, null)).toBe(0);
    expect((await publicProfile(sql, uid, T0))!.ranked1v1).toBeNull();
    // Reset (on): the rank back to the start, its test games gone, still on.
    const reset = await handleTestLadder(ask("/api/admin/test-ladder/reset", admin.token, {}), e, { now: T0 });
    expect(await reset?.json()).toEqual({ on: true, reset: true });
    expect((await rankedRecordOf(sql, uid)).stored).toBe(false);
    expect(await sql.first("SELECT 1 AS x FROM ranked_1v1_games WHERE test_ladder = 1")).toBeNull();
    // Off: the rank back to the start again, the mark cleared (a normal account).
    for (let i = 0; i < 2; i++) await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    await handleTestLadder(ask("/api/admin/test-ladder", admin.token, { on: false }), e, { now: T0 });
    expect((await rankedRecordOf(sql, uid)).stored).toBe(false);
    expect((await sql.first<{ test_ladder: number | null }>("SELECT test_ladder FROM users WHERE id = ?", uid))!.test_ladder).toBeNull();
    // (Reset only while it's on.)
    expect((await handleTestLadder(ask("/api/admin/test-ladder/reset", admin.token, {}), e, { now: T0 }))?.status).toBe(409);
  });
});

describe("the queue's seating", () => {
  it("a game against the bot at about the tester's rating, after the wait; the bot's seat is TEST_LADDER.botId", async () => {
    const { sql, admin } = await setup();
    const waits: number[] = [];
    let made: { players: Record<Color, DuelPlayerView>; opts: { testLadder: TestLadderMark } } | null = null;
    // (Scoresheets, part 3: a test game never counts, so the tester's worn etchings aren't seated with them.)
    const me: DuelPlayerView = { uid: admin.user.id, name: "Admin", look: null, rank: rankView(null), etchings: [{ slot: "head", etching: "rooks", tier: "silver", count: 3, moves: 0, checks: 0 }], forged: [{ slot: "head", etching: "pawns", tier: "silver", count: 1, moves: 0, checks: 0 }] };
    const seated: string[] = [];
    const seat = await seatTestLadder(
      sql as Sql,
      { player: me, rating: 1500, colors: ["w", "w"] },
      async (_c, players, opts) => ((made = { players, opts }), true),
      { open: async () => null, seated: async (c) => void seated.push(c) },
      () => 0.5,
      async (ms) => void waits.push(ms),
    );
    const code = seat && "code" in seat ? seat.code : "";
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    // (Kept as the account's latest game, for the queue's one game at a time.)
    expect(seated).toEqual([code]);
    expect(waits[0]).toBeGreaterThanOrEqual(TEST_LADDER.waitMs[0]);
    expect(waits[0]).toBeLessThanOrEqual(TEST_LADDER.waitMs[1]);
    // (Two Whites in a row: Black this time, as the queue gives colors.)
    expect(made!.opts.testLadder.tester).toBe("b");
    expect(made!.players.b.uid).toBe(admin.user.id);
    expect(made!.players.b).not.toHaveProperty("etchings");
    expect(made!.players.b).not.toHaveProperty("forged");
    expect(made!.players.w).toMatchObject({ uid: TEST_LADDER.botId, name: TEST_LADDER.fallbackName });
    expect(Math.abs(made!.opts.testLadder.botRating - 1500)).toBeLessThanOrEqual(TEST_LADDER.ratingSpread);
  });

  it("one game at a time (the review's 2): with a game still open, a test's or a real one, no second game is opened", async () => {
    const { sql, admin } = await setup();
    let opened = 0;
    let waited = 0;
    const games: OneGameAtATime = { open: async () => "QWERT", seated: async () => undefined };
    const me: DuelPlayerView = { uid: admin.user.id, name: "Admin", look: null, rank: rankView(null) };
    const seat = await seatTestLadder(sql as Sql, { player: me, rating: 1500, colors: [] }, async () => (opened++, true), games, () => 0.5, async () => void waited++);
    expect(seat).toEqual({ playing: "QWERT" });
    expect([opened, waited]).toEqual([0, 0]);
  });
});
