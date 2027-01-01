import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// (The engine server is a Container, which needs the Workers runtime: the deep re-check's search is the fixture's.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/fairplay-engine.ts", () => ({ containerSearch: () => engineSearch }));

import { FAIRPLAY, GUEST, OPS } from "@chessroyale/core";
import worker from "../src/index.ts";
import { createGuest, databaseDown, recordResult, signInWithIdentity } from "../src/accounts.ts";
import { caseOf, raiseCase, reportPlayer } from "../src/fairplay.ts";
import { bossGuardRun } from "../src/fairplay-bosses.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { duelRun } from "../src/fairplay-duel.ts";
import { forgetSecrets } from "../src/api.ts";
import { forgetAlerts } from "../src/alerts.ts";
import { NOW, bossBattles, countingD1, deepMatches, engineSearch, lateGames, outside, shortJobs, world } from "./scheduled-fixture.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal("fetch", outside);
  forgetSecrets();
  forgetAlerts();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ENV = { ENGINE: {}, STRIPE_SECRET_KEY: "sk_test_51Fake", ALERT_WEBHOOK: "https://discord.com/api/webhooks/123456789/abc-DEF_1", ASSETS: { fetch: async () => new Response("{}") } };
/** One scheduled run to the end of all its work. */
async function run(DB: D1Database, at = NOW, env: Record<string, unknown> = {}) {
  vi.setSystemTime(at);
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p), passThroughOnException() {} } as unknown as ExecutionContext;
  await worker.scheduled({ scheduledTime: at } as ScheduledController, { DB, ...ENV, ...env } as never, ctx);
  while (pending.length) {
    let done = false;
    void pending.shift()!.finally(() => (done = true));
    while (!done) await vi.advanceTimersByTimeAsync(100);
  }
}

/** What still waits for the four jobs that share a run's queries. */
const WAITING = `SELECT (SELECT COUNT(*) FROM users WHERE last_seen < ${NOW - GUEST.idleDays * 86_400_000} AND email IS NULL AND id <> 'deleted') AS guests,
  (SELECT COUNT(DISTINCT user_id) FROM fairplay_bosses WHERE seen IS NULL) AS bosses, (SELECT COUNT(*) FROM fairplay_matches WHERE deep_queued = 1) AS deep,
  (SELECT COUNT(*) FROM ranked_1v1_games WHERE fair_at IS NULL AND pre IS NOT NULL) AS games`;
const NONE = { guests: 0, bosses: 0, deep: 0, games: 0 };

// (A whole server's worth of waiting work, run to the end: 60 s, as fairplay-duel-detection's.)
describe("the 15-minute scheduled run's D1 queries", { timeout: 60_000 }, () => {
  it("with every job at its most, one run stays well under D1's 1,000, each job that shares what's left goes on, and in a few runs nothing waits", async () => {
    const w = await world();
    await shortJobs(w);
    await bossBattles(w, 60);
    await deepMatches(w, 10, 5);
    await lateGames(w, 60);
    const { db, n } = countingD1(w.d1);
    const waiting = async () => (await w.sql.first<typeof NONE>(WAITING))!;
    let before = await waiting();
    expect(before).toEqual({ guests: 105, bosses: 60, deep: 10, games: 60 });
    let runs = 0;
    while (Object.values(before).some((x) => x > 0) && runs < 12) {
      n.queries = 0;
      n.by = {};
      await run(db, NOW + runs++ * 15 * 60_000);
      if (runs === 1) console.info(JSON.stringify(n.by));
      expect(n.queries).toBeLessThan(OPS.schedule.queries + 60);
      const after = await waiting();
      for (const k of ["guests", "bosses", "deep", "games"] as const) if (before[k]) expect(after[k], `${k}, run ${runs}`).toBeLessThan(before[k]);
      before = after;
    }
    expect(before).toEqual(NONE);
    // (The short jobs' work was all done in the first run or the next.)
    expect(await w.sql.first("SELECT (SELECT COUNT(*) FROM refunds WHERE status = 'pending') AS refunds, (SELECT COUNT(*) FROM rank_protection WHERE paid_at IS NULL) AS owed")).toEqual({ refunds: 0, owed: 0 });
  });

  it("a cheating report made during a match since ended gets its place, and a case on the rules that ended is let go", async () => {
    const w = await world();
    const [ann, bo] = await Promise.all(["ann", "bo"].map(async (n) => (await signInWithIdentity(w.sql, (await createGuest(w.sql, 1000, n)).user, "email", `${n}@example.com`, {}, 1000))));
    await reportPlayer(w.sql, ann!, bo!.id, "Cheating", "QWERT", NOW - 60_000);
    for (const u of [ann!, bo!]) await recordResult(w.sql, u.id, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "QWERT", ranked: true }, NOW - 1000);
    await raiseCase(w.sql, ann!.id, "review", "detection", "a match scored 9.1", NOW - 86_400_000);
    await run(w.d1);
    expect(await w.sql.all("SELECT user_id FROM fairplay_log WHERE by = 'reports'")).toEqual([{ user_id: bo!.id }]);
    expect((await caseOf(w.sql, ann!.id))?.status).toBe("closed");
  });

  it("fair play's answers are the same with a small count of queries as with a full one: only a run later", async () => {
    /** The same players and games, checked to the end with `queries` a job and run; what fair play decided, by name. */
    const answers = async (queries: number) => {
      const w = await world();
      const bosses = await bossBattles(w, 6);
      // (Half of them weak online, with 25 high floors won in a row: flagged.)
      for (const id of bosses.slice(0, 3)) {
        for (let i = 0; i < FAIRPLAY.bosses.solidMatches; i++)
          await w.sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary) VALUES (?, ?, 'crowd', ?, 12, 1200, 0, 'none', '{}')", id, `J${i}`, NOW - 2 * 86_400_000 + i);
        for (let i = 0; i < 25; i++) await w.sql.run("INSERT INTO fairplay_bosses (user_id, at, kind, battle, level, floor, outcome, moves, ms) VALUES (?, ?, 'tower', ?, 2400, ?, 'won', 35, 240000)", id, NOW - 3_600_000 + i, `h${i}`, 51 + i);
      }
      await deepMatches(w, 6, 12);
      // (Every other one's picks aren't the engine's: `honest` answers another move the best.)
      const people = await w.sql.all<{ id: number }>("SELECT id FROM fairplay_matches WHERE deep_queued = 1 ORDER BY id");
      for (const [i, m] of people.entries()) {
        if (i % 2) await w.sql.run("DELETE FROM fairplay_matches WHERE deep_queued = 0 AND user_id = (SELECT user_id FROM fairplay_matches WHERE id = ?)", m.id);
        if (i % 2) await w.sql.run("UPDATE fairplay_matches SET moves = replace(moves, 'K6k w', 'K5k1 w') WHERE id = ?", m.id);
        // (Two matches each waiting, so a small count reads them in two runs.)
        await w.sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until, deep_done, deep_queued) SELECT user_id, 'M2', mode, played_at + 1, counted, perf, score, level, summary, moves, keep_until, 0, 1 FROM fairplay_matches WHERE id = ?", m.id);
      }
      const search: DeepSearch = async (fen, moves) => (fen.includes("K5k1") ? moves.map((m) => ({ move: m, expected: m === "a1b1" ? 0.6 : 0.4 })) : engineSearch(fen, moves));
      await lateGames(w, 6);
      let runs = 0;
      for (; runs < 60 && Object.values((await w.sql.first<object>(WAITING))!).some((x) => x > 0); runs++) {
        await bossGuardRun(w.sql, NOW, { queries });
        await deepCheckRun(w.sql, search, NOW, { queries, perRun: 500 });
        await duelRun(w.sql, NOW, { queries });
      }
      const all: Record<string, unknown> = {};
      for (const [table, order] of Object.entries({
        // (Not the case's sentence: it says how many moves were read when it was decided.)
        fairplay_cases: "user_id, status, opened_at, updated_at", anticheat_pool: "*", fairplay_boss_flags: "user_id, status, reasons, numbers", fairplay_bosses: "user_id, battle, seen, strength, solid",
        fairplay_matches: "user_id, lobby, score, perf, summary, moves, deep_done, deep_queued", ranked_1v1_games: "white_id, black_id, ended_at, fair_at, checked, server_wait",
      })) all[table] = await w.sql.all(`SELECT ${order} FROM ${table}`);
      let text = JSON.stringify(all);
      for (const u of await w.sql.all<{ id: string; name: string }>("SELECT id, name FROM users")) text = text.replaceAll(u.id, u.name);
      return { runs, said: Object.fromEntries(Object.entries(JSON.parse(text) as Record<string, object[]>).map(([k, rows]) => [k, rows.map((r) => JSON.stringify(r)).sort()])) };
    };
    const full = await answers(Infinity);
    const small = await answers(20);
    expect(full.runs).toBe(1);
    expect(small.runs).toBeGreaterThan(4);
    expect(small.said).toEqual(full.said);
    // (And they decided something: the weak players flagged, the engine's moves pooled, the others' not.)
    expect(full.said.fairplay_boss_flags).toHaveLength(3);
    expect(full.said.anticheat_pool).toHaveLength(3);
  });

  it("a job that throws stops none after it, the secrets' reading among them; the next run does what it left", async () => {
    const w = await world();
    await shortJobs(w);
    await bossBattles(w, 3);
    await deepMatches(w, 2, 2);
    await lateGames(w, 2);
    const { db, n } = countingD1(w.d1);
    n.fail = (job) => ["pruneProblems", "purgeSessions", "eraseClosed", "ledgerCheck", "payPointsBackNow", "purgeIdleGuests", "bossGuardRun"].includes(job);
    const secret = {
      get: () => {
        throw new Error("no secrets store");
      },
    };
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await run(db, NOW, { STRIPE_SECRET_KEY: secret });
    errors.mockRestore();
    const refunds = () => w.sql.first("SELECT COUNT(*) AS n FROM refunds WHERE status = 'pending'");
    expect(await w.sql.first(WAITING)).toEqual({ guests: 105, bosses: 3, deep: 0, games: 0 });
    // (Without the secrets no refund is sent, and none is marked so.)
    expect(await refunds()).toEqual({ n: 25 });
    n.fail = null;
    await run(db, NOW + 15 * 60_000);
    expect(await w.sql.first(WAITING)).toMatchObject({ bosses: 0 });
    expect(await refunds()).toEqual({ n: 5 });
  });

  it("one player's match, level, game or refund that throws doesn't stop the others'", async () => {
    const w = await world();
    const { db, n } = countingD1(w.d1);
    const people = await deepMatches(w, 4, 2);
    const games = await lateGames(w, 25);
    await shortJobs(w);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // (The newest match is first in the queue, so the ones that fail are met before the others. 21 games fail, more than one read's 20.)
    n.fail = (job, q, p) =>
      (job === "deepCheckRun" && ((q.startsWith("SELECT perf") && p[0] === people[3]) || (q.startsWith("SELECT id, perf") && p[0] === people[2]))) ||
      (job === "duelRun" && q.startsWith("SELECT") && games.slice(0, 21).includes(p[0] as string)) ||
      (job === "retryRefunds" && p.includes("fake_0"));
    await run(db);
    errors.mockRestore();
    expect(await w.sql.all("SELECT user_id, deep_fails FROM fairplay_matches WHERE deep_queued = 1")).toEqual([{ user_id: people[3], deep_fails: 1 }]);
    expect((await w.sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_cases WHERE status = 'pool'")).map((c) => c.user_id).sort()).toEqual([people[0], people[1]].sort());
    expect((await w.sql.all<{ id: string }>("SELECT id FROM ranked_1v1_games WHERE fair_at IS NULL AND pre IS NOT NULL ORDER BY ended_at")).map((g) => g.id)).toEqual(games.slice(0, 21));
    expect(await w.sql.all("SELECT op_id FROM refunds WHERE status = 'pending' AND op_id IN ('op0', 'op1', 'op2')")).toEqual([{ op_id: "op0" }]);
    n.fail = null;
    await run(db, NOW + 15 * 60_000);
    expect(await w.sql.first(WAITING)).toMatchObject({ deep: 0 });
  });

  it("the database down for a while counts against no match: nothing waits behind the others for it, and all are read once it answers", async () => {
    for (const down of ["D1_ERROR: D1 DB is overloaded. Requests queued for too long.", "Network connection lost."]) {
      const w = await world();
      const { db, n } = countingD1(w.d1);
      await deepMatches(w, 4, 2);
      const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
      n.fail = (job, q) => job === "deepCheckRun" && q.startsWith("UPDATE fairplay_matches SET moves") && down;
      for (let i = 0; i < 4; i++) await run(db, NOW + i * 15 * 60_000);
      errors.mockRestore();
      expect(await w.sql.first("SELECT COUNT(*) AS waiting, SUM(COALESCE(deep_fails, 0)) AS fails FROM fairplay_matches WHERE deep_queued = 1"), down).toEqual({ waiting: 4, fails: 0 });
      n.fail = null;
      await run(db, NOW + 60 * 60_000);
      expect(await w.sql.first(WAITING)).toMatchObject({ deep: 0 });
    }
  });

  it("tells the database down from a statement it refused, and from an error of ours that names the square d1", () => {
    for (const e of ["D1_ERROR: D1 DB is overloaded. Requests queued for too long.", "D1_ERROR: Network connection lost.", "Network connection lost.", "Error: Internal error in D1 DB storage caused object to be reset."])
      expect(databaseDown(new Error(e)), e).toBe(true);
    for (const e of ["D1_ERROR: not authorized: SQLITE_AUTH", "D1_TYPE_ERROR: Type 'undefined' not supported", "Invalid move: d1d2"]) expect(databaseDown(new Error(e)), e).toBe(false);
  });
});
