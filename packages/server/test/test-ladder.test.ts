import { describe, expect, it } from "vitest";
import { RANKED_1V1, TEST_LADDER, rankView } from "@chessroyale/core";
import { Chess } from "chess.js";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, publicProfile, type Sql } from "../src/accounts.ts";
import { DuelCore, newDuelRecord, type DuelIO, type DuelOutgoing, type DuelRecord } from "../src/duel-room.ts";
import { duelInputs, residentsJudgeList } from "../src/fairplay-duel.ts";
import { rankedRecordOf, type FinishedDuel } from "../src/ranked.ts";
import { forgetTopPlaces, rankedSummary, shownAbove } from "../src/ranked-schema.ts";
import { handleTestLadder, recordTestLadder, seatTestLadder, testBotMove, testLadderOn, type TestLadderMark } from "../src/test-ladder.ts";
import { memoryDb } from "./memory-db.ts";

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
    // No longer an admin (ADMIN_EMAILS changed): the switch does nothing.
    expect(await testLadderOn(sql, { ...e, ADMIN_EMAILS: "" }, admin.user)).toBe(false);
    // An admin's session older than ADMIN.sessionHours: refused, as every admin route.
    expect((await handleTestLadder(ask("/api/admin/test-ladder", admin.token, { on: false }), e, { now: T0 + 400 * 3_600_000 }))?.status).not.toBe(200);
  });
});

/** A room for a test-ladder game: the tester connects (the bot is always here); a clock we move. */
function tlRoom(tester: Color = "w") {
  let now = T0;
  const conn: Record<Color, boolean> = { w: false, b: false };
  const inbox: Record<Color, DuelOutgoing[]> = { w: [], b: [] };
  const io: DuelIO = { now: () => now, send: (c, msg) => void (conn[c] && inbox[c].push(msg)), connected: (c) => conn[c] };
  const p = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });
  const players = tester === "w" ? { w: p("me", "Me"), b: p(TEST_LADDER.botId, "Bot") } : { w: p(TEST_LADDER.botId, "Bot"), b: p("me", "Me") };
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
    r.until(voteAt + RANKED_1V1.voteSeconds * 1000 + RANKED_1V1.overlayMs + 10);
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
  function inPlay() {
    const r = tlRoom("w");
    r.until(r.record.game!.voteAt + RANKED_1V1.voteSeconds * 1000 + RANKED_1V1.overlayMs + 10);
    r.send({ t: "move", uci: "e2e4", ply: 0 });
    r.until(r.now() + TEST_LADDER.moveMs[1]);
    expect(r.record.game!.moves).toHaveLength(2);
    return r;
  }

  it("refused before both first moves, and from anyone but the tester", () => {
    const r = tlRoom("w");
    r.until(r.record.game!.voteAt + RANKED_1V1.voteSeconds * 1000 + RANKED_1V1.overlayMs + 10);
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
    for (let i = 0; i < RANKED_1V1.placements.games; i++) await recordTestLadder(sql, tlGame(uid, "w", "1-0", { endedAt: T0 + i * MIN }), T0 + i * MIN);
    const before = (await rankedRecordOf(sql, uid)).record.ladder!;
    const lost = await recordTestLadder(sql, tlGame(uid, "b", "1-0", { endedAt: T0 + 10 * MIN }), T0 + 10 * MIN);
    expect(lost!.b.change!.points).toBeLessThan(0);
    expect((await rankedRecordOf(sql, uid)).record.ladder).toBe(before + lost!.b.change!.points!);
    expect(await recordTestLadder(sql, tlGame(uid, "w", "aborted", { reason: "abort", conduct: { b: "dodge" } }))).toBeNull();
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
    const me: DuelPlayerView = { uid: admin.user.id, name: "Admin", look: null, rank: rankView(null) };
    const code = await seatTestLadder(
      sql as Sql,
      { player: me, rating: 1500, colors: ["w", "w"] },
      async (_c, players, opts) => ((made = { players, opts }), true),
      () => 0.5,
      async (ms) => void waits.push(ms),
    );
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(waits[0]).toBeGreaterThanOrEqual(TEST_LADDER.waitMs[0]);
    expect(waits[0]).toBeLessThanOrEqual(TEST_LADDER.waitMs[1]);
    // (Two Whites in a row: Black this time, as the queue gives colors.)
    expect(made!.opts.testLadder.tester).toBe("b");
    expect(made!.players.b.uid).toBe(admin.user.id);
    expect(made!.players.w).toMatchObject({ uid: TEST_LADDER.botId, name: TEST_LADDER.fallbackName });
    expect(Math.abs(made!.opts.testLadder.botRating - 1500)).toBeLessThanOrEqual(TEST_LADDER.ratingSpread);
  });
});
