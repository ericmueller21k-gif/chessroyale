import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { atBanBar, matchSignals, newAccountPool, type FairMove } from "@chessroyale/anticheat";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { createGuest, createSession, ensureSchema, identityHashes, publicProfile, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { BEFORE_POOLING, LINKED, appeal, banCheck, caseOf, decide, eligibleForRanked, isLinked, purgeEvidence, raiseCase, recordFairPlay, reportPlayer, setCase, type CaseMailer } from "../src/fairplay.ts";
import { fairPlayDigest, handleAdmin, longPooled, openCases, poolExport, poolPlayers } from "../src/admin.ts";
import { lockPool, notePooled, poolOf } from "../src/fairplay-pool.ts";
import { purgeDuelGames } from "../src/ranked.ts";
import { forgetTopPlaces, topPlace } from "../src/ranked-schema.ts";
import { deleteAccount } from "../src/account-data.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));
const { default: worker } = await import("../src/index.ts");
const { SquadsParty } = await import("../src/squads-do.ts");

/**
 * The engine pool (Eric, Nov 10; docs/decisions/2026-11-10-engine-pool.md): detection's ban level resting on two matches (so two lobbies;
 * one match at the bar opens a review), or a new account with 2 of its first 10 matches at the one-match ban bar, puts an account in the pool; every queue then seats it only with other pooled accounts or bots,
 * from the account (never the browser); a person's Release takes it out; it's left out of public rankings; its evidence is kept.
 */

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, 1000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
}

/** A match's judged picks: near-perfect engine play, the deep re-check agreeing on every one (at the one-match ban bar) or not run. */
function engineMatch(deep: boolean): FairMove[] {
  return Array.from({ length: 20 }, (_, i) => ({
    ply: 14 + 2 * i,
    fen: "8/8/8/8/8/8/8/K6k w - - 0 1",
    move: "a1a2",
    best: "a1a2",
    loss: 0,
    bestExp: 0.55,
    near: 2,
    gap: 3,
    crowd: 40,
    crowdFound: i % 4 === 0 ? 2 : 24,
    thinkMs: 3500,
    away: 0,
    legal: 3,
    top: ["a1a2", "a1b1", "a1b2"],
    ...(deep ? { deep: { best: "a1a2", rank: 1, loss: 0, top: ["a1a2", "a1b1", "a1b2"] } } : {}),
  }));
}
/** An honest match: the best move half the time, a few points lost otherwise. */
function honestMatch(): FairMove[] {
  return engineMatch(false).map((m, i) => (i % 2 ? { ...m, move: "a1b1", loss: 6 } : m));
}
const bar = engineMatch(true);
const plain = honestMatch();

/** The level path out of the way (no matches in its window), so the new-account rule shows on its own. */
async function withoutLevels<T>(run: () => Promise<T>): Promise<T> {
  const lv = FAIRPLAY.levels as { windowMatches: number };
  const saved = lv.windowMatches;
  lv.windowMatches = 0;
  try {
    return await run();
  } finally {
    lv.windowMatches = saved;
  }
}

describe("into the pool", () => {
  it("the fixtures: an engine match the deep re-check confirmed is at the one-match ban bar; an honest one isn't", () => {
    expect(atBanBar(matchSignals(bar, 1500))).toBe(true);
    expect(atBanBar(matchSignals(engineMatch(false), 1500))).toBe(false);
    expect(atBanBar(matchSignals(plain, 1500))).toBe(false);
    expect(FAIRPLAY.enforcement).toBe("pool");
    expect(FAIRPLAY.pool).toMatchObject({ newGames: 10, newHits: 2 });
  });

  it("the new-account rule (core): 2 of the first 10 at the bar pools; 1 doesn't; nor hits after the 10th, nor ones a decision weighed", () => {
    const at = { ...matchSignals(bar, 1500), counts: true };
    const not = { ...matchSignals(plain, 1500), counts: true };
    expect(newAccountPool([at, not, at])).toBe("new account: 2 of its first 3 matches at the one-match ban bar");
    expect(newAccountPool([at, not, not])).toBeNull();
    expect(newAccountPool([...Array(10).fill(not), at, at])).toBeNull();
    expect(newAccountPool([...Array(9).fill(not), at, at])).toBeNull();
    expect(newAccountPool([...Array(8).fill(not), at, at])).toMatch(/^new account: 2 of its first 10/);
    expect(newAccountPool([{ ...at, counts: false }, at, not])).toBeNull();
  });

  it("the new-account rule (server): a new account's second match at the bar puts it in the pool straight away, no review, no email", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const sent: string[] = [];
    const mail: CaseMailer = async (_u, kind) => void sent.push(kind);
    await withoutLevels(async () => {
      const one = await player(sql, "One");
      await recordFairPlay(sql, one.id, { lobby: "AAAAA", mode: "crowd", moves: bar }, T0, mail);
      for (let i = 0; i < 3; i++) await recordFairPlay(sql, one.id, { lobby: `B${i}BBB`, mode: "crowd", moves: plain }, T0 + (i + 1) * 1000, mail);
      expect((await caseOf(sql, one.id))?.status).not.toBe("pool");
      const two = await player(sql, "Two");
      expect((await recordFairPlay(sql, two.id, { lobby: "AAAAA", mode: "crowd", moves: bar }, T0, mail)).acted).not.toBe("pool");
      await recordFairPlay(sql, two.id, { lobby: "BBBBB", mode: "crowd", moves: plain }, T0 + 1000, mail);
      expect((await recordFairPlay(sql, two.id, { lobby: "CCCCC", mode: "crowd", moves: bar }, T0 + 2000, mail)).acted).toBe("pool");
      expect(await caseOf(sql, two.id)).toMatchObject({ status: "pool", reason: "new account: 2 of its first 3 matches at the one-match ban bar", decided_by: null });
      // Past its first 10: not a new account any more.
      const old = await player(sql, "Old");
      for (let i = 0; i < 10; i++) await recordFairPlay(sql, old.id, { lobby: `O${i}OOO`, mode: "crowd", moves: plain }, T0 + i * 1000, mail);
      for (let i = 0; i < 2; i++) await recordFairPlay(sql, old.id, { lobby: `X${i}XXX`, mode: "crowd", moves: bar }, T0 + (20 + i) * 1000, mail);
      expect((await caseOf(sql, old.id))?.status).not.toBe("pool");
    });
    expect(sent).toEqual([]);
  });

  it("the level path: one deep-checked match past every one-match bar pools any account at once (Eric, Nov 11); results not held, the profile as ever", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const sent: string[] = [];
    const mail: CaseMailer = async (_u, kind) => void sent.push(kind);
    const p = await player(sql, "Pat");
    await recordResult(sql, p.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 2500, ranked: true }, T0 - 1000);
    const before = (await publicProfile(sql, p.id, T0))!;
    const one = await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: bar }, T0, mail);
    expect(one).toMatchObject({ verdict: { level: "ban" }, acted: "pool" });
    expect(await caseOf(sql, p.id)).toMatchObject({ status: "pool", reason: expect.stringMatching(/^level ban: one match: evidence [\d.]+, 20\/20 moves near the engine's best/) });
    const two = await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: bar }, T0 + 1000, mail);
    expect(two).toMatchObject({ verdict: { level: "ban" }, acted: "pool" });
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    expect(sent).toEqual([]);
    expect(await eligibleForRanked(sql, p.id)).toBe(true);
    expect((await sql.first<{ held: number }>("SELECT held FROM results WHERE user_id = ?", p.id))?.held).toBe(0);
    const after = (await publicProfile(sql, p.id, T0))!;
    expect(after).toMatchObject({ banned: false, rating: before.rating, topPercent: before.topPercent });
    // The second match, in the pool, at the ban level again: locked (HunChess AntiCheat; before, only a note: the #1139 review's design
    // gap). More evidence: they stay locked in the pool (only a person takes them out), the log notes it. A cheating report adds no line.
    expect(await sql.first<{ locked: number | null; mode: string | null }>("SELECT locked_at AS locked, mode FROM anticheat_pool WHERE user_id = ?", p.id)).toEqual({ locked: T0 + 1000, mode: "crowd" });
    await recordFairPlay(sql, p.id, { lobby: "CCCCC", mode: "crowd", moves: bar }, T0 + 2000, mail);
    const reporter = await player(sql, "Rae");
    await reportPlayer(sql, reporter, p.id, "Cheating", "CCCCC", T0 + 3000);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    expect((await sql.all<{ action: string }>("SELECT action FROM fairplay_log WHERE user_id = ? ORDER BY id", p.id)).map((l) => l.action)).toEqual(["pool", "locked", "note"]);
  });

  it("a case in review pools with no mode, a person's to release, both ways in: the level path and the new-account rule (the delta review's D5)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const mode = (id: string) => sql.first<{ mode: string | null }>("SELECT mode FROM anticheat_pool WHERE user_id = ?", id);
    // (The level path, actOn: one deep-checked match past every bar.)
    const lv = await player(sql, "Rev");
    await setCase(sql, lv.id, "review", "reports", "reported for cheating", T0 - 1000);
    expect((await recordFairPlay(sql, lv.id, { lobby: "AAAAA", mode: "crowd", moves: bar }, T0)).acted).toBe("pool");
    // (The new-account rule, poolNewAccount: two of its first matches at the bar, the level path out of the way.)
    const na = await player(sql, "Newt");
    await setCase(sql, na.id, "review", "reports", "reported for cheating", T0 - 1000);
    await withoutLevels(async () => {
      for (const [i, lobby] of ["BBBBB", "CCCCC"].entries()) await recordFairPlay(sql, na.id, { lobby, mode: "crowd", moves: bar }, T0 + (i + 1) * 1000);
    });
    expect(await caseOf(sql, na.id)).toMatchObject({ status: "pool", reason: expect.stringMatching(/^new account: 2 of its first/) });
    for (const u of [lv, na]) {
      expect((await caseOf(sql, u.id))?.status).toBe("pool");
      expect(await mode(u.id)).toEqual({ mode: null });
      // (The pool tab and its download say so: D6.)
      expect((await poolPlayers(sql)).find((r) => r.userId === u.id)).toMatchObject({ mode: null });
    }
    // (A case at none pools as the crowd's, for its own release.)
    const fresh = await player(sql, "Fay");
    await recordFairPlay(sql, fresh.id, { lobby: "DDDDD", mode: "crowd", moves: bar }, T0);
    expect(await mode(fresh.id)).toEqual({ mode: "crowd" });
  });

  it("every match of a pooled player is queued for the deep re-check, quiet ones too, past the level's window (the #1139 delta 2 review's P1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    // (Pooled by two engine matches, then 20 quiet ones (an honest match with no hard finds: a score under the queue's): the pooling's
    // matches leave the level's window by the tenth.)
    const quiet = plain.map((m) => ({ ...m, crowdFound: 24 }));
    for (const [i, lobby] of ["AAAAA", "BBBBB"].entries()) await recordFairPlay(sql, p.id, { lobby, mode: "crowd", moves: bar }, T0 + i * 1000);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    for (let i = 0; i < 20; i++) {
      const r = await recordFairPlay(sql, p.id, { lobby: `Q${String.fromCharCode(65 + i)}QQQ`, mode: "crowd", moves: quiet }, T0 + (10 + i) * 1000);
      expect(r.summary.score).toBeLessThan(FAIRPLAY.deep.queueScore);
    }
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    const rows = await sql.all<{ lobby: string; deep_queued: number | null }>("SELECT lobby, deep_queued FROM fairplay_matches WHERE user_id = ? AND lobby LIKE 'Q%' ORDER BY played_at", p.id);
    expect(rows).toHaveLength(20);
    expect(rows.filter((r) => r.deep_queued !== 1).map((r) => r.lobby)).toEqual([]);
  });

  it("sustained strength (Eric, Nov 11): five matches averaging past poolStrength pool with no deep re-check, whatever the top-move share; the pool list says which path", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    // Every pick 0 points off by the judges (strength 3400), never deep-checked: no share to read, only the strength.
    const strong = engineMatch(false);
    expect(matchSignals(strong, 1500)).toMatchObject({ counted: 20, perf: 3400, deepChecked: 0 });
    for (let i = 0; i < FAIRPLAY.levels.poolStrengthMatches - 1; i++) await recordFairPlay(sql, p.id, { lobby: `S${i}SSS`, mode: "crowd", moves: strong }, T0 + i * 1000);
    expect((await caseOf(sql, p.id))?.status).not.toBe("pool");
    const fifth = await recordFairPlay(sql, p.id, { lobby: "S9SSS", mode: "crowd", moves: strong }, T0 + 9000);
    expect(fifth).toMatchObject({ verdict: { level: "ban", reasons: ["strength: 3,400 average over 5 matches"] }, acted: "pool" });
    expect((await poolPlayers(sql)).find((r) => r.userId === p.id)).toMatchObject({ why: "level ban: strength: 3,400 average over 5 matches" });
  });

  it("public rankings leave the pool out: others' Top N% don't count a pooled player; theirs looks as ever", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) {
      const u = await player(sql, `P${i}`);
      ids.push(u.id);
      await recordResult(sql, u.id, { mode: "crowd", online: true, placement: 2, players: 100, rating: 1000 + 100 * i, ranked: true }, T0);
    }
    const top = await player(sql, "Top");
    await recordResult(sql, top.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 3000, ranked: true }, T0);
    // The 1900 player is 2nd of 11; with the 3000 player pooled, 1st of 10.
    const before = (await publicProfile(sql, ids[9]!, T0))!.topPercent;
    const topBefore = (await publicProfile(sql, top.id, T0))!.topPercent;
    await setCase(sql, top.id, "pool", "detection", "level ban: test", T0);
    expect((await publicProfile(sql, ids[9]!, T0))!.topPercent).toBeLessThan(before!);
    expect((await publicProfile(sql, top.id, T0))!.topPercent).toBe(topBefore);
    // 1 v 1's top places (its top tiers): the pooled ladder above takes nobody's place; the pooled player's own counts the same way.
    for (const [id, ladder] of [[top.id, 3100], [ids[9]!, 3000], [ids[8]!, 2900]] as const)
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2400, 60, 40, 20, 20, 0, ?, ?)", id, ladder, T0);
    forgetTopPlaces();
    expect(await topPlace(sql, 3000, T0)).toBe(1);
    expect(await topPlace(sql, 2900, T0)).toBe(2);
    expect(await topPlace(sql, 3100, T0)).toBe(1);
  });
});

describe("every queue sends a pooled account to the pool's own (from the account, never the browser)", () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  async function world() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const names: string[] = [];
    const engines: boolean[] = [];
    const duels: { info?: Record<string, unknown>; recheck?: { pool?: boolean } }[] = [];
    const parties: { queue: string; pool?: string }[] = [];
    /** The account's game that's still open, as the 1 v 1's queue would say. */
    const open: { code: string | null } = { code: null };
    const MATCHMAKER = {
      idFromName: (n: string) => n,
      get: (n: string) => ({
        next: async (_o: unknown, _f: unknown, opts?: { engine?: boolean }) => (names.push(n), engines.push(!!opts?.engine), { code: "ABCDE" }),
        duelNext: async (_t: unknown, info?: Record<string, unknown>, recheck?: { pool?: boolean }) => (names.push(n), duels.push({ info, recheck }), open.code ? { playing: open.code } : { searching: true, ticket: "ticket-0001", waitedMs: 0 }),
        cancel: async () => (names.push(n), {}),
      }),
    };
    const PARTIES = { idFromName: (c: string) => c, get: () => ({ create: async (_c: string, queue: string, _f: number, _k: unknown, pool?: string) => (parties.push({ queue, pool }), true) }) };
    const env = { DB: d1, MATCHMAKER, PARTIES, TEST_SWITCHES: "1" };
    const cheat = await player(sql, "Cheat");
    const honest = await player(sql, "Honest");
    await setCase(sql, cheat.id, "pool", "detection", "level ban: test", Date.now());
    const cookie = async (u: User) => `hc_session=${await createSession(sql, u.id, Date.now())}`;
    const post = async (u: User, path: string) => {
      names.length = 0;
      engines.length = 0;
      duels.length = 0;
      const res = await worker.fetch(new Request(`https://hunchess.test${path}`, { method: "POST", headers: { cookie: await cookie(u), "cf-connecting-ip": `10.2.0.${++ip}` } }), env as never, ctx);
      return { status: res.status, body: (await res.json()) as Record<string, unknown>, names: [...names], engines: [...engines], duels: [...duels] };
    };
    return { sql, cheat, honest, post, parties, open };
  }

  it("50 v 50 and Boss Battle online (Default and Bots off), Squads alone and 1 v 1 (one queue, the pool on the ticket; its Cancel asks both queues); the answers look the same", async () => {
    const w = await world();
    const routes: [string, string][] = [
      ["/api/play", "crowd-default"],
      ["/api/play?type=botsoff", "crowd-botsoff"],
      ["/api/play?mode=raid", "raid-default"],
      ["/api/play?mode=raid&type=botsoff", "raid-botsoff"],
      ["/api/squads/play", "squads-default"],
    ];
    for (const [path, queue] of routes) {
      const cheat = await w.post(w.cheat, path);
      const honest = await w.post(w.honest, path);
      expect(cheat.names, path).toEqual([`${queue}.engine`]);
      expect(honest.names, path).toEqual([queue]);
      // (The pool's queue makes the pool's lobbies: the matchmaker is told, from the account.)
      expect(cheat.engines, path).toEqual(honest.engines.map(() => true));
      expect(honest.engines.every((e) => !e), path).toBe(true);
      expect(Object.keys(cheat.body).sort(), path).toEqual(Object.keys(honest.body).sort());
      expect(cheat.status, path).toBe(honest.status);
    }
    // Ranked 1 v 1 (HunChess AntiCheat, Dec 2): one queue; the pool is on the ticket, from the account, and paired apart there (queue.ts
    // poolMayMeet); asked again with a ticket, the account's pool is read again. The answers look the same.
    const cheat1 = await w.post(w.cheat, "/api/1v1/play");
    const honest1 = await w.post(w.honest, "/api/1v1/play");
    expect([cheat1.names, honest1.names]).toEqual([["ranked1v1-default"], ["ranked1v1-default"]]);
    expect([cheat1.duels[0]!.info!.pool, honest1.duels[0]!.info!.pool]).toEqual([true, undefined]);
    expect(Object.keys(cheat1.body).sort()).toEqual(Object.keys(honest1.body).sort());
    expect((await w.post(w.cheat, "/api/1v1/play?ticket=ticket-0001")).duels[0]!.recheck).toMatchObject({ pool: true });
    expect((await w.post(w.honest, "/api/1v1/play?ticket=ticket-0001")).duels[0]!.recheck).toMatchObject({ pool: false });
    // Cancel asks both queues, whoever asks: a ticket made before a Release, or before the pool, is in the other one (the #618 review, m3).
    for (const u of [w.cheat, w.honest]) expect((await w.post(u, "/api/1v1/cancel?ticket=ticket-0001")).names).toEqual(["ranked1v1-default", "ranked1v1-default.engine"]);
    // A test's own pool keeps the engine pool apart too; the browser can't ask for the pool's queue (?pool=engine is a test's own).
    expect((await w.post(w.cheat, "/api/play?pool=t1")).names).toEqual(["crowd-default-t1.engine"]);
    expect((await w.post(w.honest, "/api/play?pool=engine")).names).toEqual(["crowd-default-engine"]);
    // Released: back in the usual queues.
    await decide(w.sql, w.cheat.id, "release", "admin:eric@example.com", "", Date.now());
    expect((await w.post(w.cheat, "/api/play")).names).toEqual(["crowd-default"]);
  });

  it("ranked 1 v 1's PLAY with your game still on, from another device: into that game, pooled or not", async () => {
    const w = await world();
    w.open.code = "ABCDE";
    for (const u of [w.honest, w.cheat]) expect(await w.post(u, "/api/1v1/play")).toMatchObject({ status: 200, body: { code: "ABCDE", back: true } });
  });

  it("a Squads party is made with both queues; it queues in the pool's when any member is pooled", async () => {
    const w = await world();
    expect((await w.post(w.honest, "/api/squads/party")).status).toBe(200);
    expect(w.parties).toEqual([{ queue: "squads-default", pool: "squads-default.engine" }]);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const a = await player(sql, "Ann");
    const b = await player(sql, "Bea");
    const asked = async (pooled: boolean) => {
      await setCase(sql, b.id, pooled ? "pool" : "cleared", "admin:eric@example.com", "test", Date.now());
      const names: string[] = [];
      const env = { DB: d1, MATCHMAKER: { idFromName: (n: string) => n, get: (n: string) => ({ next: async (_o: unknown, _f: unknown, opts?: { engine?: boolean }) => (names.push(`${n}${opts?.engine ? " (engine)" : ""}`), { code: "LOBBY" }) }) } };
      const party = await partyRuntime(env);
      await party.it.create("PARTY", "squads-default", 1000, undefined, "squads-default.engine");
      const ann = party.socket({ userId: a.id, name: "Ann" });
      const bea = party.socket({ userId: b.id, name: "Bea" });
      await party.send(ann, { t: "hello", v: SQUADS_PROTOCOL });
      await party.send(bea, { t: "hello", v: SQUADS_PROTOCOL });
      await party.send(ann, { t: "queue" });
      await vi.waitFor(() => expect(names).toHaveLength(1));
      return names[0];
    };
    expect(await asked(false)).toBe("squads-default");
    expect(await asked(true)).toBe("squads-default.engine (engine)");
  });
});

describe("Release, the reviewer, the kept evidence and the admin list", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("Release is a person's: back to the usual queues, logged, no email; old evidence doesn't put them back", async () => {
    vi.setSystemTime(T0);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const sent: string[] = [];
    const mail: CaseMailer = async (_u, kind) => void sent.push(kind);
    const p = await player(sql, "Pat");
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: bar }, T0, mail);
    await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: bar }, T0 + 1000, mail);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    // The reviewer's token can't release, clear or move a pooled case; nor ban.
    for (const d of ["release", "clear", "watch", "review", "ban"]) expect(await decide(sql, p.id, d, "reviewer", "looks like a false positive", T0 + 2000)).toMatchObject({ ok: false, status: 409 });
    const q = await player(sql, "Quinn");
    expect(await decide(sql, q.id, "release", "admin:eric@example.com", "", T0 + 2000)).toEqual({ ok: false, status: 409, message: "this player isn't in the engine pool" });
    expect(await decide(sql, p.id, "release", "admin:eric@example.com", "", T0 + 3000, { mail })).toEqual({ ok: true, status: "cleared" });
    expect(await caseOf(sql, p.id)).toMatchObject({ status: "cleared", reason: "released from the engine pool", decided_by: "admin:eric@example.com" });
    expect(sent).toEqual([]);
    // Their next match, an honest one: the matches before the Release were weighed by it.
    await recordFairPlay(sql, p.id, { lobby: "CCCCC", mode: "crowd", moves: plain }, T0 + 4000, mail);
    expect((await caseOf(sql, p.id))?.status).not.toBe("pool");
    // A new one at the bar (detection's level again, from the matches since): back in (one match past every bar pools: Nov 11).
    await recordFairPlay(sql, p.id, { lobby: "DDDDD", mode: "crowd", moves: bar }, T0 + 5000, mail);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
  });

  it("a pooled player's evidence and 1 v 1 games are kept past their dates; deleting the account keeps the case, and a new one goes back in", async () => {
    vi.setSystemTime(T0);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: bar }, T0 - 1000);
    await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: bar }, T0);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    await sql.run(
      "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce) VALUES ('G1', ?, 'x', '5+0', '1-0', 'mate', '[]', '[]', ?, ?, 'n')",
      p.id,
      T0,
      T0,
    );
    const later = T0 + 400 * DAY;
    await purgeEvidence(sql, later, true);
    await purgeDuelGames(sql, later);
    expect((await sql.first<{ moves: string | null }>("SELECT moves FROM fairplay_matches WHERE user_id = ?", p.id))?.moves).not.toBeNull();
    expect(await sql.first("SELECT id FROM ranked_1v1_games WHERE id = 'G1'")).not.toBeNull();
    await deleteAccount(sql, p, later);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    // (Made after the deletion, as a new account is: an account older than the pooling goes to review instead, the delta review's N5.)
    const g = await createGuest(sql, later, "Pat");
    const again = await signInWithIdentity(sql, g.user, "email", "pat@example.com", {}, later);
    const { banCheck } = await import("../src/fairplay.ts");
    expect(await banCheck(sql, again, null, later + 1000)).toEqual({ banned: false, pooled: true });
    expect(await caseOf(sql, again.id)).toMatchObject({ status: "pool", reason: expect.stringMatching(/deleted while in the engine pool$/) });
  });

  it("the Engine pool list (its own tab): when and why, the numbers, the evidence and how they do in the pool; Release; the JSON download, no emails", async () => {
    vi.setSystemTime(T0 + 10 * DAY);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric");
    const p = await player(sql, "Pat");
    const q = await player(sql, "Quinn");
    await recordResult(sql, p.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 2400, ranked: true }, T0 - DAY);
    for (const [u, lobby] of [[p, "AAAAA"], [q, "BBBBB"]] as const) await recordFairPlay(sql, u.id, { lobby, mode: "crowd", moves: bar }, T0);
    // In the pool: Pat loses both 1 v 1 games to Quinn (pooled) and one crowd match.
    for (const [id, at] of [["G1", T0 + DAY], ["G2", T0 + 2 * DAY]] as const)
      await sql.run(
        "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce) VALUES (?, ?, ?, '5+0', '1-0', 'mate', '[]', '[]', ?, ?, 'n')",
        id,
        q.id,
        p.id,
        at,
        at,
      );
    await recordResult(sql, p.id, { mode: "crowd", online: true, placement: 60, players: 100, team: "w", teamWon: false, rating: 2300, ranked: true }, T0 + 3 * DAY);
    const rows = await poolPlayers(sql);
    const pat = rows.find((r) => r.userId === p.id)!;
    expect(pat).toMatchObject({
      name: "Pat",
      since: T0,
      by: "detection",
      mode: "crowd",
      why: expect.stringMatching(/^level ban/),
      games: 2,
      evidence: { matches: 1, atBar: 1, deepMatch: 20, deepChecked: 20, bestPerf: 3400, pooledPerf: 3400 },
      inPool: { games: 1, wins: 0, duelWins: 0, duelLosses: 2, duelDraws: 0, vsPool: 2, vsPoolScore: 0, matches: 0, atBar: 0 },
    });
    const env = { DB: d1, ADMIN_EMAILS: "pat-admin@example.com,eric@example.com" };
    const cookie = `hc_session=${await createSession(sql, eric.id, Date.now())}`;
    const call = (path: string, init: RequestInit = {}) => handleAdmin(new Request(`https://hunchess.test${path}`, { ...init, headers: { cookie, ...(init.headers ?? {}) } }), env);
    // The list is the pool tab's (the main page never reads the pool: the #618 review, M4).
    expect(await (await call("/admin/fairplay"))!.text()).not.toContain("Engine pool");
    const page = await (await call("/admin/fairplay?status=pool"))!.text();
    expect(page).toContain("Engine pool (2)");
    // (Each row's mode: which rule releases them, or a person. The delta review's D6.)
    expect(page).toContain("<th>Pooled by</th>");
    expect(page).toContain("<td>The crowd (released on its own)</td>");
    expect(page).toContain(`action="/admin/fairplay/case/${p.id}"`);
    expect(page).toContain('value="release">Release</button>');
    expect(page).toContain('<a href="/admin/fairplay/pool.json">1–2</a>');
    // A person's decision on Quinn's case (Eric releases them; matches at the bar put them back): the admin is in the log and
    // the case's decided_by. The download: every pooled player's file, moves and all, and no email anywhere (the #618 review, M1).
    expect(await decide(sql, q.id, "release", "admin:eric@example.com", "checking: reach me at eric@example.com", T0 + 4 * DAY)).toEqual({ ok: true, status: "cleared" });
    for (const [lobby, at] of [["BBBBD", T0 + 5 * DAY], ["BBBBE", T0 + 6 * DAY]] as const) await recordFairPlay(sql, q.id, { lobby, mode: "crowd", moves: bar }, at);
    expect(await caseOf(sql, q.id)).toMatchObject({ status: "pool", decided_by: "admin:eric@example.com" });
    const dl = (await call("/admin/fairplay/pool.json"))!;
    expect(dl.headers.get("content-disposition")).toMatch(/^attachment; filename="engine-pool-/);
    const text = await dl.text();
    expect(text).not.toMatch(/@/);
    const json = JSON.parse(text) as Awaited<ReturnType<typeof poolExport>>;
    expect(json.players.map((x) => x.userId).sort()).toEqual([p.id, q.id].sort());
    expect(json).toMatchObject({ after: "", next: null });
    expect(json.players.find((x) => x.userId === p.id)).toMatchObject({ mode: "crowd" });
    expect(json.players.find((x) => x.userId === q.id)!.file).toMatchObject({ case: { decided_by: "admin" } });
    expect(json.players.find((x) => x.userId === q.id)!.file!.log.map((l) => l.by)).toContain("admin");
    expect(json.players.find((x) => x.userId === p.id)!.file!.matches[0]!.moves).toHaveLength(20);
    // Release from the list (no reason needed).
    const origin = "https://hunchess.test";
    const res = (await call(`/admin/fairplay/case/${p.id}`, { method: "POST", body: new URLSearchParams({ action: "release" }), headers: { origin, "content-type": "application/x-www-form-urlencoded" } }))!;
    expect(res.status).toBe(303);
    expect((await caseOf(sql, p.id))?.status).toBe("cleared");
    expect((await poolPlayers(sql)).map((r) => r.userId)).toEqual([q.id]);
  });
});

describe("a pooled player's new account (Fable 1.4)", () => {
  const DEVICE = "dev-shared-0123456789";
  const OTHER = "dev-other-0123456789ab";
  /** An account made at `at`: a guest that signed up with an email. */
  async function made(sql: Sql, name: string, at: number, email = `${name.toLowerCase()}@example.com`): Promise<User> {
    const g = await createGuest(sql, at, name);
    return signInWithIdentity(sql, g.user, "email", email, {}, at);
  }
  /** Pat: an account a month old that played from DEVICE (the day before, or at `deviceAt`), pooled by the crowd at T0. */
  async function pooledPat(sql: Sql, deviceAt = T0 - DAY): Promise<User> {
    const pat = await made(sql, "Pat", T0 - 300 * DAY);
    await banCheck(sql, pat, DEVICE, deviceAt);
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    return pat;
  }
  /** The engine's moves (no deep re-check, so never the ban bar): two such matches are at the crowd's review level; and a quiet one (none). */
  const review = engineMatch(false);
  const quiet = engineMatch(false).map((m) => ({ ...m, move: "a1b1", loss: 12 }));
  /** Two of them, the second the one that reaches the review level: what it came to. */
  const toReview = async (sql: Sql, id: string, lobby: string, at: number, mail?: CaseMailer) => {
    expect(await recordFairPlay(sql, id, { lobby: `${lobby.slice(0, 4)}2`, mode: "crowd", moves: review }, at - 1, mail)).toMatchObject({ verdict: { level: "watch" }, acted: "watch" });
    return recordFairPlay(sql, id, { lobby, mode: "crowd", moves: review }, at, mail);
  };
  const queued = async (sql: Sql, id: string) => (await sql.all<{ q: number | null }>("SELECT deep_queued AS q FROM fairplay_matches WHERE user_id = ?", id)).map((r) => r.q ?? 0);

  it("a new account on a pooled account's device starts at watch, every match of it queued for the deep re-check, and the match that puts it at the review level pools it; nothing it sees differs", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    // (PLAY's answer is anyone's: not pooled, nothing said.)
    expect(await banCheck(sql, alt, DEVICE, T0 + DAY + 1)).toEqual({ banned: false });
    expect(await caseOf(sql, alt.id)).toMatchObject({ status: "watch", decided_at: null, reason: expect.stringMatching(new RegExp(`^${LINKED} ${pat.id}: made after it was pooled, on a device it played from`)) });
    expect(await isLinked(sql, alt.id)).toBe(true);
    expect(await eligibleForRanked(sql, alt.id)).toBe(true);
    // (Once: every later check adds nothing to its file.)
    await banCheck(sql, alt, DEVICE, T0 + DAY + 2);
    await banCheck(sql, alt, OTHER, T0 + DAY + 3);
    expect(await sql.all("SELECT action, by FROM fairplay_log WHERE user_id = ?", alt.id)).toEqual([{ action: "watch", by: "evasion" }]);
    // A quiet match is queued for the deep re-check all the same (and checked first: fairplay-deep.ts).
    expect(await recordFairPlay(sql, alt.id, { lobby: "ALTAA", mode: "crowd", moves: quiet }, T0 + DAY + 4)).toMatchObject({ verdict: { level: "none" }, acted: "none" });
    expect(await queued(sql, alt.id)).toEqual([1]);
    // The match that reaches the review level pools it, quietly, released by the crowd's own look if it looks human; no email.
    const mail = vi.fn<CaseMailer>(async () => {});
    expect(await toReview(sql, alt.id, "ALTAB", T0 + DAY + 5, mail)).toMatchObject({ verdict: { level: "review" }, acted: "pool" });
    expect(await caseOf(sql, alt.id)).toMatchObject({ status: "pool", reason: expect.stringMatching(new RegExp(`^level review \\(${LINKED} ${pat.id}\\): \\d matches averaged [\\d.]+`)) });
    expect(await poolOf(sql, alt.id)).toMatchObject({ mode: "crowd", again: false });
    expect(mail).not.toHaveBeenCalled();
    expect(await eligibleForRanked(sql, alt.id)).toBe(true);
    expect(await banCheck(sql, alt, DEVICE, T0 + DAY + 6)).toEqual({ banned: false, pooled: true });
  });

  it("a new account with a pooled account's email (a +tag), on another device, is linked too; the identity is kept only while the owner is pooled", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    expect((await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", pat.id)).map((r) => (r as { kind: string }).kind)).toEqual(["email"]);
    const alias = await made(sql, "Alias", T0 + DAY, "pat+2@example.com");
    await banCheck(sql, alias, OTHER, T0 + DAY + 1);
    expect(await caseOf(sql, alias.id)).toMatchObject({ status: "watch", reason: expect.stringMatching(new RegExp(`^${LINKED} ${pat.id}: signed in with its email address`)) });
    // Released, Pat's identity goes: a later account with it is left alone.
    await decide(sql, pat.id, "release", "admin:eric@example.com", "", T0 + 2 * DAY);
    expect(await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", pat.id)).toEqual([]);
    const later = await made(sql, "Later", T0 + 3 * DAY, "pat+3@example.com");
    await banCheck(sql, later, OTHER, T0 + 3 * DAY + 1);
    expect(await caseOf(sql, later.id)).toBeNull();
  });

  it("an honest new account on a new device, and an older account on the pooled account's device, are left alone: a review-level match goes to a person", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    // (Families share devices: an account made before the pooling never is linked.)
    const sister = await made(sql, "Sister", T0 - 10 * DAY);
    const fresh = await made(sql, "Fresh", T0 + DAY);
    for (const [u, device] of [[sister, DEVICE], [fresh, OTHER]] as const) {
      expect(await banCheck(sql, u, device, T0 + DAY + 1)).toEqual({ banned: false });
      expect(await caseOf(sql, u.id)).toBeNull();
      expect(await isLinked(sql, u.id)).toBe(false);
      expect(await recordFairPlay(sql, u.id, { lobby: `Q${u.name.slice(0, 4).toUpperCase()}`, mode: "crowd", moves: quiet }, T0 + DAY + 2)).toMatchObject({ acted: "none" });
      expect(await queued(sql, u.id)).toEqual([0]);
      expect(await toReview(sql, u.id, `R${u.name.slice(0, 4).toUpperCase()}`, T0 + DAY + 3)).toMatchObject({ verdict: { level: "review" }, acted: "review" });
      expect((await caseOf(sql, u.id))?.status).toBe("review");
    }
  });

  it("a person's decision ends the link for good: a Watch by a person is never turned back into one", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
    await decide(sql, alt.id, "watch", "admin:eric@example.com", "her brother's tablet: watching as anyone", T0 + DAY + 2);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 3);
    expect(await isLinked(sql, alt.id)).toBe(false);
    // (Never linked again: no new line, so the watch can close. The #1169 review's S6.)
    await banCheck(sql, alt, DEVICE, T0 + 2 * DAY);
    expect(await sql.all("SELECT action, by FROM fairplay_log WHERE user_id = ?", alt.id)).toEqual([
      { action: "watch", by: "evasion" },
      { action: "watch", by: "admin:eric@example.com" },
    ]);
    expect(await toReview(sql, alt.id, "ALTAC", T0 + DAY + 4)).toMatchObject({ acted: "review" });
  });

  it("a linked account is a person's: off the reviewer's open list (a person's list marks it), and the reviewer's decision on it refused, until the link ends (the #1169 review's M1, P1)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const pat = await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
    expect((await openCases(sql, T0 + DAY + 2, "open")).map((c) => [c.userId, c.linked])).toEqual([[alt.id, true]]);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com", FAIRPLAY_REVIEW_TOKEN: "t".repeat(32) };
    const reviewer = { authorization: `Bearer ${"t".repeat(32)}` };
    const list = async () => ((await (await handleAdmin(new Request("https://hunchess.test/api/admin/fairplay/cases?status=open", { headers: reviewer }), env))!.json()) as { cases: { userId: string }[] }).cases.map((c) => c.userId);
    expect(await list()).toEqual([]);
    const post = await handleAdmin(new Request(`https://hunchess.test/api/admin/fairplay/cases/${alt.id}/decision`, { method: "POST", headers: reviewer, body: JSON.stringify({ decision: "watch", reason: "no games yet: watching" }) }), env);
    expect(post!.status).toBe(409);
    expect(await post!.json()).toEqual({ message: "an account linked to a pooled one is for a person" });
    expect(await decide(sql, alt.id, "clear", "reviewer", "looks fine to me", T0 + DAY + 3)).toMatchObject({ ok: false, status: 409 });
    expect(await isLinked(sql, alt.id)).toBe(true);
    // The link ends with Pat's pooling: the reviewer's again.
    await decide(sql, pat.id, "release", "admin:eric@example.com", "honest: deep prep", T0 + 2 * DAY);
    expect(await list()).toEqual([alt.id]);
    expect(await decide(sql, alt.id, "watch", "reviewer", "watching as anyone", T0 + 2 * DAY + 1)).toMatchObject({ ok: true });
  });

  it("a link lives only while its pooled account is pooled: released by a person, the new account is anyone again (the #1169 review's M3 a, P3)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
    await decide(sql, pat.id, "release", "admin:eric@example.com", "honest: deep prep", T0 + 2 * DAY);
    expect(await isLinked(sql, alt.id)).toBe(false);
    await banCheck(sql, alt, DEVICE, T0 + 2 * DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(false);
    // (A link is to one pooling: Pat pooled again doesn't bring the old line back, and Alt, older than that pooling, isn't linked anew.)
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0 + 2 * DAY + 10, null, "crowd");
    expect(await isLinked(sql, alt.id)).toBe(false);
    await banCheck(sql, alt, DEVICE, T0 + 2 * DAY + 11);
    expect(await isLinked(sql, alt.id)).toBe(false);
    expect(await toReview(sql, alt.id, "ALTAE", T0 + 3 * DAY)).toMatchObject({ verdict: { level: "review" }, acted: "review" });
  });

  it("linked once per pooling: the crowd's release holds at the next PLAY; a watch that closed on its own is linked again (the #1169 review's M3 b, P2, P7)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    expect(await toReview(sql, alt.id, "ALTAB", T0 + DAY + 5)).toMatchObject({ acted: "pool" });
    // The crowd's one look releases it (crowdPoolAct's own write).
    await setCase(sql, alt.id, "watch", "anticheat", "released: looks human now (their first 5 pooled matches)", T0 + 5 * DAY);
    expect(await isLinked(sql, alt.id)).toBe(false);
    const lines = (await sql.all("SELECT id FROM fairplay_log WHERE user_id = ?", alt.id)).length;
    await banCheck(sql, alt, DEVICE, T0 + 5 * DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(false);
    expect((await sql.all("SELECT id FROM fairplay_log WHERE user_id = ?", alt.id)).length).toBe(lines);
    // Its next review-level match goes to a person, as anyone's: never a second pooling.
    expect(await toReview(sql, alt.id, "ALTAD", T0 + 6 * DAY)).toMatchObject({ acted: "review" });
    expect(await poolOf(sql, alt.id)).toBeNull();
    // A link whose watch closed on its own (nothing new in evidenceDays) comes back at the next PLAY: waiting it out doesn't end it.
    const kid = await made(sql, "Kid", T0 + DAY);
    await banCheck(sql, kid, DEVICE, T0 + DAY + 1);
    await purgeEvidence(sql, T0 + 40 * DAY, true);
    expect((await caseOf(sql, kid.id))?.status).toBe("closed");
    expect(await isLinked(sql, kid.id)).toBe(false);
    await banCheck(sql, kid, DEVICE, T0 + 40 * DAY + 1);
    expect(await isLinked(sql, kid.id)).toBe(true);
  });

  it("a device links only when the pooled account used it lately and few accounts share it (the #1169 review's S1, P5)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    // (A school's computer Pat used once, 200 days before the pooling, links nobody.)
    const pat = await pooledPat(sql, T0 - 200 * DAY);
    const kid = await made(sql, "Kid", T0 + DAY);
    await banCheck(sql, kid, DEVICE, T0 + DAY + 1);
    expect(await caseOf(sql, kid.id)).toBeNull();
    // Used within deviceRecentDays of the pooling: linked, up to deviceAccounts accounts on the device (Pat, Kid and the new one); past it, none.
    expect(FAIRPLAY.anticheat.link).toEqual({ deviceRecentDays: 30, deviceAccounts: 3 });
    await banCheck(sql, pat, DEVICE, T0 - 29 * DAY);
    const kid2 = await made(sql, "Kid2", T0 + DAY);
    await banCheck(sql, kid2, DEVICE, T0 + DAY + 2);
    expect(await isLinked(sql, kid2.id)).toBe(true);
    const kid3 = await made(sql, "Kid3", T0 + DAY);
    await banCheck(sql, kid3, DEVICE, T0 + DAY + 3);
    expect(await caseOf(sql, kid3.id)).toBeNull();
  });

  it("an account with a variant of a pooled account's email made before the pooling isn't linked: families share mailboxes too (the #1169 review's S2, P6)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    await banCheck(sql, sib, OTHER, T0 + DAY + 1);
    expect(await caseOf(sql, sib.id)).toBeNull();
  });

  it("a pooled guest signing up with a new email keeps its identity, so a later alias is linked (the #1169 review's S3, P10)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const g = await createGuest(sql, T0 - DAY, "Guest");
    await setCase(sql, g.user.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    const acct = await signInWithIdentity(sql, g.user, "email", "newbie@example.com", {}, T0 + DAY);
    expect(acct.id).toBe(g.user.id);
    expect(await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", acct.id)).toEqual([{ kind: "email" }]);
    const alias = await made(sql, "Alias", T0 + 2 * DAY, "newbie+2@example.com");
    await banCheck(sql, alias, OTHER, T0 + 2 * DAY + 1);
    expect(await isLinked(sql, alias.id)).toBe(true);
    // (An honest guest signing up keeps nothing.)
    const h = await createGuest(sql, T0, "Honest");
    await signInWithIdentity(sql, h.user, "email", "honest@example.com", {}, T0 + DAY);
    expect(await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", h.user.id)).toEqual([]);
  });

  it("an identity both a deleted pooled account and a live one hold sends a new account straight to the pool, as the deleted one's (the #1169 review's S6)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    // (The deleted one's id sorts after the live one's, so the order is the query's, not the table's.)
    const gone = "zzzzzzzzzzzzzzzz";
    await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'pool', 'level ban', ?, ?)", gone, T0, T0);
    const [kind, hash] = (await identityHashes({ email: "pat@example.com", google_sub: null }))[0]!;
    await sql.run("INSERT INTO fairplay_identities (kind, hash, user_id, at) VALUES (?, ?, ?, ?)", kind, hash, gone, T0);
    const alias = await made(sql, "Alias", T0 + DAY, "pat+9@example.com");
    expect(await banCheck(sql, alias, OTHER, T0 + DAY + 1)).toEqual({ banned: false, pooled: true });
    expect(await caseOf(sql, alias.id)).toMatchObject({ status: "pool", reason: `signed in with the email address of account ${gone}, deleted while in the engine pool` });
  });
  it(`a link to an account deleted while pooled ends ${FAIRPLAY.anticheat.personAfterDays} days after the deletion: nobody decides that account, so the linked one is anyone's again (the #1169 delta review's S1, D1)`, async () => {
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    await deleteAccount(sql, pat, T0 + DAY);
    // (A sibling's account made on the family tablet after Pat deleted theirs: linked, and a person's while the link lives.)
    const kid = await made(sql, "Kid", T0 + 2 * DAY);
    await banCheck(sql, kid, DEVICE, T0 + 2 * DAY + 1);
    expect(await isLinked(sql, kid.id, T0 + 2 * DAY + 2)).toBe(true);
    expect(await decide(sql, kid.id, "watch", "reviewer", "watching as anyone", T0 + 2 * DAY + 2)).toMatchObject({ ok: false, status: 409 });
    const end = T0 + DAY + FAIRPLAY.anticheat.personAfterDays * DAY;
    expect(await isLinked(sql, kid.id, end - 1)).toBe(true);
    expect(await isLinked(sql, kid.id, end)).toBe(false);
    expect((await openCases(sql, end, "open", 100, { reviewer: true })).map((c) => c.userId)).toEqual([kid.id]);
    // Past it, a newer account on the tablet isn't linked, nor is Kid again once its watch closed on its own.
    vi.setSystemTime(end + 1);
    const kid2 = await made(sql, "Kid2", end + 1);
    await banCheck(sql, kid2, DEVICE, end + 2);
    expect(await caseOf(sql, kid2.id)).toBeNull();
    const later = T0 + 40 * DAY;
    vi.setSystemTime(later);
    await purgeEvidence(sql, later, true);
    expect((await caseOf(sql, kid.id))?.status).toBe("closed");
    await banCheck(sql, kid, DEVICE, later + 1);
    expect((await caseOf(sql, kid.id))?.status).toBe("closed");
    // Its review-level crowd match goes to a person, as anyone's: never the pool.
    expect(await toReview(sql, kid.id, "KIDAA", later + 2)).toMatchObject({ verdict: { level: "review" }, acted: "review" });
  });

  it(`an account deleted while pooled or in review keeps its identities and device markers ${FAIRPLAY.deletedKeepDays} days, or until a person decides it; a ban's stay`, async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const opened = async (name: string, status: "review" | "banned") => {
      const u = await made(sql, name, T0 - 300 * DAY);
      await banCheck(sql, u, `dev-${name.toLowerCase()}-0123456789ab`, T0 - DAY);
      await setCase(sql, u.id, status, status === "banned" ? "admin:eric@example.com" : "detection", "a match scored 20", T0);
      return u;
    };
    const rev = await opened("Rev", "review");
    const ban = await opened("Ban", "banned");
    const dec = await opened("Dec", "review");
    for (const u of [pat, rev, ban, dec]) await deleteAccount(sql, u, T0 + DAY);
    const kept = async (id: string) => [
      (await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", id)).length,
      (await sql.all("SELECT device FROM fairplay_devices WHERE user_id = ?", id)).length,
    ];
    for (const u of [pat, rev, ban, dec]) expect(await kept(u.id)).toEqual([1, 1]);
    // A person decides Dec's review: what was kept for that decision goes with it.
    expect(await decide(sql, dec.id, "clear", "admin:eric@example.com", "nothing there", T0 + 2 * DAY)).toMatchObject({ ok: true });
    expect(await kept(dec.id)).toEqual([0, 0]);
    const end = T0 + DAY + FAIRPLAY.deletedKeepDays * DAY;
    await purgeEvidence(sql, end - 1, true);
    for (const u of [pat, rev, ban]) expect(await kept(u.id)).toEqual([1, 1]);
    await purgeEvidence(sql, end, true);
    expect([await kept(pat.id), await kept(rev.id), await kept(ban.id)]).toEqual([[0, 0], [0, 0], [1, 1]]);
    // The cases and logs stay; a new account with Pat's email is anyone now.
    expect((await caseOf(sql, pat.id))?.status).toBe("pool");
    vi.setSystemTime(end + 1);
    const again = await made(sql, "Again", end + 1, "pat@example.com");
    expect(await banCheck(sql, again, OTHER, end + 2)).toEqual({ banned: false });
    expect(await caseOf(sql, again.id)).toBeNull();
  });

  it("a person's decision on a live account's review, pooling or ban keeps its device markers: only a deleted account's go with it (the #1177 review's S2, F2)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const opened = async (name: string, status: "review" | "pool" | "banned") => {
      const u = await made(sql, name, T0 - 100 * DAY);
      await banCheck(sql, u, `dev-${name.toLowerCase()}-0123456789ab`, T0 - DAY);
      await setCase(sql, u.id, status, status === "banned" ? "admin:eric@example.com" : "detection", "a match scored 20", T0, null, status === "pool" ? "crowd" : null);
      return u;
    };
    const rev = await opened("Rev", "review");
    const pooled = await opened("Pooled", "pool");
    const ban = await opened("Ban", "banned");
    expect(await decide(sql, rev.id, "clear", "admin:eric@example.com", "nothing there", T0 + DAY)).toMatchObject({ ok: true });
    expect(await decide(sql, pooled.id, "release", "admin:eric@example.com", "", T0 + DAY)).toMatchObject({ ok: true });
    expect(await decide(sql, ban.id, "clear", "admin:eric@example.com", "a mistake", T0 + DAY)).toMatchObject({ ok: true });
    for (const u of [rev, pooled, ban]) expect(await sql.all("SELECT device FROM fairplay_devices WHERE user_id = ?", u.id)).toHaveLength(1);
  });

  it("an account deleted while pooled sends a newer account with its email to the pool, and an older one to review for a person (the #1169 delta review's N5, D5)", async () => {
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    await deleteAccount(sql, pat, T0 + DAY);
    expect(await banCheck(sql, sib, OTHER, T0 + 2 * DAY)).toEqual({ banned: false });
    expect(await caseOf(sql, sib.id)).toMatchObject({ status: "review", reason: `${BEFORE_POOLING} ${pat.id}: signed in with its email address (a person decides)` });
    expect(await poolOf(sql, sib.id)).toBeNull();
    const again = await made(sql, "Again", T0 + 2 * DAY, "pat@example.com");
    expect(await banCheck(sql, again, OTHER, T0 + 2 * DAY + 1)).toEqual({ banned: false, pooled: true });
  });

  it("an older account of a deleted pooled one, in review for its identity, is a person's: off the reviewer's list and its decision refused until a person decides it or the deleted account's identities go (the #1177 review's S1 b, F3)", async () => {
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    const sib2 = await made(sql, "Sib2", T0 - 250 * DAY, "pat+sib2@example.com");
    await deleteAccount(sql, pat, T0 + DAY);
    for (const u of [sib, sib2]) await banCheck(sql, u, OTHER, T0 + 2 * DAY);
    const listed = async (at: number, reviewer: boolean) => (await openCases(sql, at, "open", 100, { reviewer })).map((c) => c.userId).sort();
    expect(await listed(T0 + 2 * DAY, false)).toEqual([sib.id, sib2.id].sort());
    expect(await listed(T0 + 2 * DAY, true)).toEqual([]);
    expect(await decide(sql, sib.id, "clear", "reviewer", "no engine use in its games", T0 + 2 * DAY + 1)).toMatchObject({ ok: false, status: 409 });
    expect((await caseOf(sql, sib.id))?.status).toBe("review");
    // A person's decision: the reviewer's from then on, as a linked account's.
    expect(await decide(sql, sib.id, "review", "admin:eric@example.com", "a sibling's account: its games decide", T0 + 2 * DAY + 2)).toMatchObject({ ok: true, status: "review" });
    expect(await listed(T0 + 2 * DAY + 3, true)).toEqual([sib.id]);
    // Sib2's: the reviewer's once the deleted account's identities go, FAIRPLAY.deletedKeepDays after the deletion.
    const end = T0 + DAY + FAIRPLAY.deletedKeepDays * DAY;
    vi.setSystemTime(end);
    await purgeEvidence(sql, end, true);
    expect(await listed(end, true)).toEqual([sib.id, sib2.id].sort());
    expect(await decide(sql, sib2.id, "clear", "reviewer", "no engine use in its games", end + 1)).toMatchObject({ ok: true, status: "cleared" });
  });

  it("a person's or the reviewer's Watch on evasion's review or pooling holds at the next PLAYs, and another owner is weighed afresh (the #1177 review's S1 a, F4, F5)", async () => {
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const FAMILY = "dev-family-0123456789";
    // Pat: pooled, then deleted. Sib: older, with a "+tag" of its email (review). New: newer, with its email (the pool).
    const pat = await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    // Rev: deleted while in review; Cousin has a "+tag" of its email. Ban: banned, on Kid's device.
    const rev = await made(sql, "Rev", T0 - 300 * DAY);
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", T0);
    const cousin = await made(sql, "Cousin", T0 - 250 * DAY, "rev+cousin@example.com");
    const ban = await made(sql, "Ban", T0 - 300 * DAY);
    await banCheck(sql, ban, FAMILY, T0 - DAY);
    await setCase(sql, ban.id, "banned", "admin:eric@example.com", "engine moves", T0);
    const kid = await made(sql, "Kid", T0 - 250 * DAY);
    // (Alt: newer, linked through a "+tag" of Pat's email while Pat was there, and watched by a person. A link isn't weighed as evasion's
    // review or pooling is: it has its own end, and Pat's deletion still sends Alt to the pool, as before.)
    const alt = await made(sql, "Alt", T0 + DAY / 2, "pat+alt@example.com");
    await banCheck(sql, alt, "dev-alt-0123456789ab", T0 + DAY / 2);
    expect(await caseOf(sql, alt.id)).toMatchObject({ status: "watch", reason: expect.stringMatching(new RegExp(`^${LINKED} ${pat.id}: `)) });
    expect(await decide(sql, alt.id, "watch", "admin:eric@example.com", "watching as anyone", T0 + DAY / 2 + 1)).toMatchObject({ ok: true });
    for (const u of [pat, rev]) await deleteAccount(sql, u, T0 + DAY);
    const nu = await made(sql, "New", T0 + 2 * DAY, "pat@example.com");
    expect(await banCheck(sql, alt, "dev-alt-0123456789ab", T0 + 2 * DAY)).toEqual({ banned: false, pooled: true });
    let t = T0 + 2 * DAY;
    const players = [
      [sib, OTHER],
      [cousin, "dev-cousin-0123456789"],
      [kid, FAMILY],
      [nu, "dev-new-0123456789ab"],
    ] as const;
    const play = async () => {
      for (const [u, device] of players) await banCheck(sql, u, device, t);
      return Promise.all(players.map(async ([u]) => (await caseOf(sql, u.id))?.status));
    };
    expect(await play()).toEqual(["review", "review", "review", "pool"]);
    expect(await decide(sql, sib.id, "watch", "admin:eric@example.com", "a sibling's account: watching", t + 1)).toMatchObject({ ok: true });
    expect(await decide(sql, cousin.id, "watch", "reviewer", "unsure: watching", t + 1)).toMatchObject({ ok: true });
    expect(await decide(sql, kid.id, "watch", "reviewer", "unsure: watching", t + 1)).toMatchObject({ ok: true });
    expect(await decide(sql, nu.id, "watch", "admin:eric@example.com", "the family's new account: watching", t + 1)).toMatchObject({ ok: true });
    for (let k = 0; k < 3; k++) {
      t += 7 * DAY;
      vi.setSystemTime(t);
      expect(await play()).toEqual(["watch", "watch", "watch", "watch"]);
    }
    // Another banned account on Kid's device: weighed afresh.
    const ban2 = await made(sql, "Ban2", T0 - 300 * DAY);
    await banCheck(sql, ban2, FAMILY, t);
    await setCase(sql, ban2.id, "banned", "admin:eric@example.com", "engine moves", t + 1);
    await banCheck(sql, kid, FAMILY, t + 2);
    expect(await caseOf(sql, kid.id)).toMatchObject({ status: "review", reason: `plays from a device banned account ${ban2.id} played from` });
  });

  it("a pooled account made with Google keeps the email Google brings at a later sign-in (the #1169 delta review's N1)", async () => {
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const g = await createGuest(sql, T0 - 300 * DAY, "Gee");
    const acct = await signInWithIdentity(sql, g.user, "google", "google-sub-1", {}, T0 - 300 * DAY);
    expect(acct.email).toBeNull();
    await setCase(sql, acct.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    const kinds = async () => (await sql.all<{ kind: string }>("SELECT kind FROM fairplay_identities WHERE user_id = ? ORDER BY kind", acct.id)).map((r) => r.kind);
    expect(await kinds()).toEqual(["google"]);
    expect((await signInWithIdentity(sql, null, "google", "google-sub-1", { email: "gee@gmail.com" }, T0 + DAY)).email).toBe("gee@gmail.com");
    expect(await kinds()).toEqual(["email", "google"]);
  });
});

describe("nobody sits pooled forever (Fable 2)", () => {
  it(`pooled ${FAIRPLAY.anticheat.personAfterDays} days or more with no lock: the review page's own block above the cases, the longest first; the digest counts them; never released`, async () => {
    const now = T0 + 40 * DAY;
    vi.setSystemTime(now);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric");
    const n = FAIRPLAY.anticheat.personAfterDays;
    const pooledAt = async (name: string, daysAgo: number, mode: "1v1" | "crowd" | null) => {
      const u = await player(sql, name);
      await setCase(sql, u.id, "pool", "detection", `level ban: ${name}`, now - daysAgo * DAY, null, mode);
      return u;
    };
    const long = await pooledAt("Long", n + 6, "1v1");
    const just = await pooledAt("Just", n, "crowd");
    const fresh = await pooledAt("Fresh", n - 1, "1v1");
    const locked = await pooledAt("Locked", n + 10, "1v1");
    await lockPool(sql, locked.id, now - 2 * DAY);
    // A review with an open appeal and cheating reports: high on the list, below the long-pooled.
    const rev = await player(sql, "Rev");
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", now - DAY);
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'please look again', 'open')", rev.id, now - DAY);
    // (The open list is reviews, watches and appeals only: the long-pooled never push them off it. The #1169 review's M2.)
    expect((await openCases(sql, now, "open")).map((c) => c.name)).toEqual(["Rev"]);
    expect(await longPooled(sql, now)).toEqual([
      { userId: long.id, name: "Long", reason: "level ban: Long", days: n + 6 },
      { userId: just.id, name: "Just", reason: "level ban: Just", days: n },
    ]);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com", FAIRPLAY_REVIEW_TOKEN: "t".repeat(32) };
    const cookie = `hc_session=${await createSession(sql, eric.id, now)}`;
    const page = await (await handleAdmin(new Request("https://hunchess.test/admin/fairplay", { headers: { cookie } }), env))!.text();
    const block = page.slice(page.indexOf(`<h2>Pooled ${n} days or ${FAIRPLAY.anticheat.release.personAfterGames} games, no lock (2): a person decides</h2>`), page.indexOf("<h2>Cases</h2>"));
    expect(block).toContain(`>Long</a></td><td>${n + 6} days</td><td class="wrap">level ban: Long</td>`);
    expect(block.indexOf(">Long<")).toBeLessThan(block.indexOf(">Just<"));
    for (const name of ["Fresh", "Locked", "Rev"]) expect(block).not.toContain(`>${name}<`);
    const list = page.slice(page.indexOf("<h2>Cases</h2>"), page.indexOf("<h2>Recent decisions</h2>"));
    expect(list).toContain(">Rev<");
    for (const name of ["Long", "Just", "Fresh", "Locked"]) expect(list).not.toContain(`>${name}<`);
    // (The reviewer never decides a pooled case: they're on none of its lists.)
    const api = (await (await handleAdmin(new Request("https://hunchess.test/api/admin/fairplay/cases?status=open", { headers: { authorization: `Bearer ${"t".repeat(32)}` } }), env))!.json()) as { cases: { name: string }[] };
    expect(api.cases.map((c) => c.name)).toEqual(["Rev"]);
    expect(await fairPlayDigest(sql, now)).toContain(`Engine pool: 4; locked, for a person to review for a ban, 1: <https://hunchess.com/admin/fairplay/case/${locked.id}>; pooled ${n} days or ${FAIRPLAY.anticheat.release.personAfterGames} games, no lock, for a person to decide, 2: <https://hunchess.com/admin/fairplay/case/${long.id}> <https://hunchess.com/admin/fairplay/case/${just.id}> <`);
    // Never released on its own: still pooled.
    for (const u of [long, just, fresh]) expect((await caseOf(sql, u.id))?.status).toBe("pool");
  });

  it("a hundred long-pooled players never push a review with an appeal off the open list, the person's or the reviewer's; the page lists 20 of them and links the pool tab for the rest (the #1169 review's M2, P4)", async () => {
    const now = T0 + 40 * DAY;
    vi.setSystemTime(now);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric");
    for (let i = 0; i < 101; i++) await setCase(sql, (await player(sql, `L${i}`)).id, "pool", "detection", "level ban", now - 20 * DAY, null, "1v1");
    const rev = await player(sql, "Rev");
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", now - DAY);
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'please', 'open')", rev.id, now - DAY);
    expect((await openCases(sql, now, "open")).map((c) => c.name)).toEqual(["Rev"]);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com", FAIRPLAY_REVIEW_TOKEN: "t".repeat(32) };
    const api = (await (await handleAdmin(new Request("https://hunchess.test/api/admin/fairplay/cases?status=open", { headers: { authorization: `Bearer ${"t".repeat(32)}` } }), env))!.json()) as { cases: { name: string }[] };
    expect(api.cases.map((c) => c.name)).toEqual(["Rev"]);
    const cookie = `hc_session=${await createSession(sql, eric.id, now)}`;
    const page = await (await handleAdmin(new Request("https://hunchess.test/admin/fairplay", { headers: { cookie } }), env))!.text();
    const block = page.slice(page.indexOf(`<h2>Pooled ${FAIRPLAY.anticheat.personAfterDays} days or ${FAIRPLAY.anticheat.release.personAfterGames} games, no lock (101): a person decides</h2>`), page.indexOf("<h2>Cases</h2>"));
    expect(block.match(/<td>20 days<\/td>/g)?.length).toBe(20);
    expect(block).toContain(`<a href="/admin/fairplay?status=pool">81 more: the pool tab</a>`);
    expect(page.slice(page.indexOf("<h2>Cases</h2>"))).toContain(">Rev<");
  });

  it("a player listed for their games, before the days: first in the block, and it says the games, not 0 days", async () => {
    const now = T0 + 40 * DAY;
    vi.setSystemTime(now);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const eric = await player(sql, "Eric");
    for (let i = 0; i < 25; i++) await setCase(sql, (await player(sql, `L${i}`)).id, "pool", "detection", "level ban", now - 20 * DAY, null, "1v1");
    const busy = await player(sql, "Busy");
    await setCase(sql, busy.id, "pool", "detection", "level ban", now - DAY / 2, null, "1v1");
    const games = FAIRPLAY.anticheat.release.personAfterGames;
    await notePooled(sql, busy.id, now - DAY / 2, games, now);
    expect((await longPooled(sql, now))[0]).toEqual({ userId: busy.id, name: "Busy", reason: "level ban", days: 0, games });
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
    const cookie = `hc_session=${await createSession(sql, eric.id, now)}`;
    const open = async (q: string) => await (await handleAdmin(new Request(`https://hunchess.test/admin/fairplay${q}`, { headers: { cookie } }), env))!.text();
    const page = await open("");
    expect(page.slice(page.indexOf("no lock (26): a person decides</h2>"), page.indexOf("<h2>Cases</h2>"))).toMatch(new RegExp(`^[^]{0,200}>Busy</a></td><td>${games} games</td>`));
    expect(await open("?status=all")).toContain(`pooled ${games} games, no lock`);
    expect(page).not.toContain("0 days,");
  });

  it("500 watches updated since never push a review or a ban's appeal off the open list: the priority's order comes before the limit (the #1169 delta review's S2, D6; the #1177 review's S2, F1)", async () => {
    const now = T0 + 10 * DAY;
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    // (An appeal is a ban's (fairplay.ts appeal), and a ban sorts last by its status: the appeal's own term keeps it on the list.)
    const ban = await player(sql, "Ban");
    await setCase(sql, ban.id, "banned", "admin:eric@example.com", "engine moves", now - 3 * DAY);
    expect(await appeal(sql, ban.id, "please look at my games again", now - 3 * DAY)).toEqual({ ok: true });
    const rev = await player(sql, "Rev");
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", now - 4 * DAY);
    for (let i = 0; i < 500; i++)
      await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'a report', ?, ?)", `w${i}`, now - DAY, now - DAY + i);
    const open = await openCases(sql, now, "open");
    expect(open.length).toBe(100);
    expect(open.slice(0, 2)).toMatchObject([
      { userId: ban.id, openAppeal: true },
      { userId: rev.id, status: "review" },
    ]);
  });

  it("the days count from the pool row's own start; a note doesn't move it (the #1169 review's S4, P8)", async () => {
    const now = T0 + 30 * DAY;
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const kim = await player(sql, "Kim");
    await setCase(sql, kim.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    await raiseCase(sql, kim.id, "watch", "reports", "a cheating report", now - 2 * DAY);
    expect((await caseOf(sql, kim.id))?.updated_at).toBe(now - 2 * DAY);
    expect((await caseOf(sql, kim.id))?.status).toBe("pool");
    expect(await longPooled(sql, now)).toMatchObject([{ userId: kim.id, days: 30 }]);
  });

  it("an account deleted while pooled is left off the long-pooled block: there's no one to decide for, and its kept case still catches a new account (the #1169 review's S5, P9)", async () => {
    const now = T0 + 400 * DAY;
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const gone = await player(sql, "Gone");
    await setCase(sql, gone.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    await deleteAccount(sql, gone, T0 + DAY);
    expect((await caseOf(sql, gone.id))?.status).toBe("pool");
    expect(await longPooled(sql, now)).toEqual([]);
    expect(await openCases(sql, now, "open")).toEqual([]);
    expect((await openCases(sql, now, "all")).map((c) => [c.name, c.pooledDays])).toEqual([["Deleted player", null]]);
  });
});

/** A Squads party's Durable Object on a fake runtime (as boss-party-do.test.ts's). */
async function partyRuntime(env: object) {
  type Sock = { sent: unknown[]; closed: number | null; att: unknown; serializeAttachment(a: unknown): void; deserializeAttachment(): unknown; send(t: string): void; close(c: number): void };
  const store = new Map<string, unknown>();
  const sockets: Sock[] = [];
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage: {
      get: async (k: string) => clone(store.get(k)),
      put: async (k: string, v: unknown) => void store.set(k, clone(v)),
      setAlarm: async () => {},
      deleteAlarm: async () => {},
      deleteAll: async () => store.clear(),
    },
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: Sock) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  const it = new SquadsParty(ctx as unknown as DurableObjectState, env as never);
  await loading;
  const socket = (attached: Record<string, unknown>): Sock => {
    const ws: Sock = {
      sent: [],
      closed: null,
      att: clone(attached),
      serializeAttachment(a) {
        this.att = clone(a);
      },
      deserializeAttachment() {
        return this.att;
      },
      send(t) {
        this.sent.push(JSON.parse(t));
      },
      close(c) {
        this.closed = c;
      },
    };
    sockets.push(ws);
    return ws;
  };
  const send = (ws: Sock, msg: object) => it.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
  return { it, socket, send };
}
