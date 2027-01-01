import { afterEach, describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, FAIRPLAY, floorBossCount, floorStrength, towerPool } from "@chessroyale/core";
import { type FairMove } from "@chessroyale/anticheat";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { fairPlayDigest, handleAdmin, poolPlayers, poolRelease } from "../src/admin.ts";
import { APPEAL_LIFTED, appeal, caseOf, decide, decideAppeal, latestAppeal, onReleaseWatch, recordFairPlay, relevel, setCase, type CaseMailer } from "../src/fairplay.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { NOT_BOSS_FLAGGED, bossBattleStmt, bossFlagOf, bossGuardRun, clearBossFlag, recordBossBattle, weighBosses, type BossRecord } from "../src/fairplay-bosses.ts";
import { onlineBossBattle } from "../src/lobby-do.ts";
import type { LobbyRecord, PendingResult } from "../src/lobby.ts";
import { finishTowerFloor, newTowerRun, startTowerFloor, stopTower, useFloorItem } from "../src/tower.ts";
import { applyOp, ledgerAccount, leg } from "../src/ledger.ts";
import { oneAfterTheOther } from "./at-once-lib.ts";
import { deletedMeanwhile } from "./gone-lib.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));

/**
 * The boss results guard (Eric, Nov 29; FAIRPLAY.bosses; server fairplay-bosses.ts; docs/decisions/2026-11-30-boss-results-guard.md):
 * every boss battle's result recorded where the server takes it, weighed on the schedule against the player's online strength, a flag
 * a line on the review page and in the digest (never a ban, never the pool); and the way out of the engine pool (FAIRPLAY.release):
 * "Looks human now: Release?" after 10 clearly human pooled matches, never on a second pooling, and a closer watch after a Release.
 */

const T0 = Date.UTC(2026, 10, 30, 12);
const DAY = 86_400_000;
const HOUR = 3_600_000;
/** A lobby code for a player's `i`th match (five letters, a prefix of three). */
const lobbyOf = (prefix: string, i: number) => prefix + "BCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(i / 23) % 23]! + "BCDEFGHJKLMNPQRSTUVWXYZ"[i % 23]!;
const POOL = towerPool();
afterEach(() => void vi.useRealTimers());

async function world() {
  const m = memoryDb();
  const { sql, d1 } = m;
  await ensureSchema(sql, d1);
  const player = async (name: string): Promise<User & { cookie: string }> => {
    const g = await createGuest(sql, 1000, name);
    const u = await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
    // (Signed in just now: an admin's session counts for the admin pages only ADMIN.sessionHours after its sign-in, since Dec 3.)
    return { ...u, cookie: `hc_session=${await createSession(sql, u.id, Date.now())}` };
  };
  const battles = (id: string) => sql.all<Record<string, unknown>>("SELECT kind, battle, boss, level, floor, outcome, moves, ms, host, checked, why, strength, solid, duel, seen FROM fairplay_bosses WHERE user_id = ? ORDER BY id", id);
  return { m, sql, d1, player, battles };
}

/** `n` judged online matches at `perf` (fair play's own rows: a strength resting on that many matches). */
async function judgedAt(sql: Sql, userId: string, perf: number, n: number) {
  for (let i = 0; i < n; i++)
    await sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary) VALUES (?, ?, 'crowd', ?, 12, ?, 0, 'none', '{}')", userId, `J${i}`, T0 - DAY + i, perf);
}

/** `n` Battle Tower floors won in a row from `from`, each a minute apart (as the tower records them). */
async function floorsWon(sql: Sql, userId: string, from: number, n: number, at = T0) {
  for (let i = 0; i < n; i++) {
    const f = from + i;
    const r: BossRecord = { kind: "tower", battle: `tower:f${f}:${at}`, boss: null, level: floorStrength(f, floorBossCount(f)).rating, floor: f, outcome: "won", moves: 35, ms: 240_000 };
    await recordBossBattle(sql, userId, r, at + i * 60_000);
  }
}

describe("recording each boss battle where the server takes its result", () => {
  it("Boss alone (POST /api/results): the device's level and moves, the server's time; once a game; never a tower floor's post or a test game", async () => {
    const { sql, d1, player, battles } = await world();
    const ann = await player("Ann");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
    const call = async (path: string, body: unknown) =>
      (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie: ann.cookie } }), { DB: d1 } as never, fetch, () => {}))!.json() as Promise<Record<string, unknown>>;
    const game = (await call("/api/xp/solo/start", {})).game as string;
    vi.setSystemTime(T0 + 9 * 60_000);
    const result = { mode: "boss", placement: 1, players: 1, teamWon: true, moves: 31, won: true, bossId: "gingerbread", bossLevel: 2050, game };
    await call("/api/results", result);
    await call("/api/results", { ...result, resent: true });
    // (A tower floor's own post (the tower's routes record it) and a test game: nothing.)
    await call("/api/results", { ...result, game: undefined, tower: true });
    await call("/api/results", { ...result, game: undefined, test: true });
    // (A Solo raid, bots beside you: recorded, never weighed. With no game id it's keyed by what it says and its 10 minutes: the same post
    // sent again then, or in the 10 minutes after, writes nothing (N6); another 20 minutes on, it's another battle.)
    const raid = { ...result, game: undefined, players: 50, teamWon: false, bossLevel: undefined, bossElo: 1800 };
    await call("/api/results", raid);
    vi.setSystemTime(T0 + 19 * 60_000);
    await call("/api/results", { ...raid, resent: true });
    expect(await battles(ann.id)).toEqual([
      { kind: "alone", battle: `solo:${game}`, boss: "gingerbread", level: 2050, floor: null, outcome: "won", moves: 31, ms: 9 * 60_000, host: null, checked: null, why: null, strength: null, solid: null, duel: null, seen: null },
      expect.objectContaining({ kind: "raid", battle: `solo:untimed:gingerbread:-:lost:31:50:${Math.floor((T0 + 9 * 60_000) / 600_000)}`, level: null, outcome: "lost", ms: null }),
    ]);
    vi.setSystemTime(T0 + 40 * 60_000);
    await call("/api/results", raid);
    expect(await battles(ann.id)).toHaveLength(3);
  });

  it("a Boss alone game left after SOLO_ABANDON.minMoves is its loss here too, at the mark's level; a late result for it writes nothing (S4)", async () => {
    const { d1, player, battles } = await world();
    const al = await player("Al");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
    const call = async (path: string, body: unknown) =>
      (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie: al.cookie } }), { DB: d1 } as never, fetch, () => {}))!;
    const game = (await (await call("/api/xp/solo/start", {})).json() as { game: string }).game;
    vi.setSystemTime(T0 + 60_000);
    expect((await call("/api/xp/solo/real", { game, mode: "boss", players: 1, team: null, bossId: "gingerbread", bossElo: 1600, bossLevel: 2250 })).status).toBe(200);
    // (The next start records the game left: its loss, with the mark's level and the boss.)
    vi.setSystemTime(T0 + 5 * 60_000);
    await call("/api/xp/solo/start", {});
    expect(await battles(al.id)).toEqual([expect.objectContaining({ kind: "alone", battle: `solo:${game}`, boss: "gingerbread", level: 2250, outcome: "lost", moves: null, ms: null })]);
    await call("/api/results", { mode: "boss", placement: 1, players: 1, teamWon: true, moves: 31, won: true, bossId: "gingerbread", bossLevel: 2250, game, resent: true });
    expect(await battles(al.id)).toEqual([expect.objectContaining({ battle: `solo:${game}`, outcome: "lost" })]);
  });

  it("a tower floor: the server's floor, bosses, level and clock, the device's moves; a retry adds nothing; a counted leave is a loss; a free one nothing", async () => {
    const { sql, player, battles } = await world();
    const bo = await player("Bo");
    await newTowerRun(sql, bo.id, T0, { confirm: true, pool: POOL, seed: 7 });
    const s1 = (await startTowerFloor(sql, bo.id, T0 + 1, { pool: POOL })).body as { fight: { id: string } };
    const fin = { fight: s1.fight.id, outcome: "won", moves: 22 };
    expect((await finishTowerFloor(sql, bo.id, T0 + 90_001, fin, { pool: POOL, minWinMs: BATTLE_TOWER.soloWinMinSeconds * 1000 })).status).toBe(200);
    expect((await finishTowerFloor(sql, bo.id, T0 + 95_000, fin, { pool: POOL, minWinMs: 0 })).status).toBe(200);
    const s2 = (await startTowerFloor(sql, bo.id, T0 + 100_000, { pool: POOL })).body as { fight: { id: string } };
    expect((await stopTower(sql, bo.id, T0 + 101_000, { fight: s2.fight.id, moves: 0 }, { pool: POOL })).body).toMatchObject({ stopped: "free" });
    const s3 = (await startTowerFloor(sql, bo.id, T0 + 102_000, { pool: POOL })).body as { fight: { id: string } };
    expect((await stopTower(sql, bo.id, T0 + 160_000, { fight: s3.fight.id, moves: 9 }, { pool: POOL })).body).toMatchObject({ stopped: "lost" });
    const rows = await battles(bo.id);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ kind: "tower", battle: `tower:${s1.fight.id}`, floor: 1, level: floorStrength(1, floorBossCount(1)).rating, outcome: "won", moves: 22, ms: 90_000 });
    expect(String(rows[0]!.boss).split(",")).toHaveLength(floorBossCount(1));
    expect(rows[1]).toMatchObject({ kind: "tower", battle: `tower:${s3.fight.id}`, floor: 2, outcome: "lost", moves: 9, ms: 58_000 });
  });

  it("a tower floor won with a piece item landed carries the item (the ledger's use for the floor); the review page shows it; the guard's strongest boss and highest floor leave it out (the review of #1283, finding 6)", async () => {
    const { sql, d1, player } = await world();
    const eric = await player("Eric");
    const bo = await player("Bo");
    const MIN = BATTLE_TOWER.soloWinMinSeconds * 1000;
    await newTowerRun(sql, bo.id, T0, { confirm: true, pool: POOL, seed: 7 });
    // (Floor 1 won alone; floor 2 won with the Bishop landed: the device's call used it as it landed.)
    const s1 = (await startTowerFloor(sql, bo.id, T0 + 1, { pool: POOL })).body as { fight: { id: string; items?: string[] } };
    expect(s1.fight.items).toBeUndefined();
    expect((await finishTowerFloor(sql, bo.id, T0 + 1 + MIN, { fight: s1.fight.id, outcome: "won", moves: 30 }, { pool: POOL, minWinMs: MIN })).status).toBe(200);
    const a = (await ledgerAccount(sql, bo.id))!;
    expect(await applyOp(sql, a, { id: `test-give:${a.account}`, reason: "test", now: T0, legs: [leg.towerItems(bo.id, "reinforcement-bishop", 1)] })).toBe("applied");
    const s2 = (await startTowerFloor(sql, bo.id, T0 + 2 + MIN, { pool: POOL })).body as { fight: { id: string; items?: string[] } };
    expect(s2.fight.items).toEqual(["reinforcement-bishop"]);
    expect((await useFloorItem(sql, bo.id, T0 + 3 + MIN, { fight: s2.fight.id }, {})).body).toEqual({ used: true });
    expect((await finishTowerFloor(sql, bo.id, T0 + 3 + 2 * MIN, { fight: s2.fight.id, outcome: "won", moves: 30, used: true }, { pool: POOL, minWinMs: MIN })).status).toBe(200);
    expect(await sql.all("SELECT floor, outcome, item FROM fairplay_bosses WHERE user_id = ? ORDER BY id", bo.id)).toEqual([
      { floor: 1, outcome: "won", item: null },
      { floor: 2, outcome: "won", item: "reinforcement-bishop" },
    ]);
    // (Weighed: both wins count, and in the run; the strongest boss and the highest floor are floor 1's, won alone.)
    const { verdict } = await weighBosses(sql, bo.id, T0 + DAY);
    expect(verdict.numbers).toMatchObject({ battles: 2, wins: 2, topFloor: 1, topLevel: floorStrength(1, floorBossCount(1)).rating, floorRun: 2 });
    // (A person sees the item on the player's page.)
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
    const page = await (await handleAdmin(new Request(`https://hunchess.test/admin/fairplay/case/${bo.id}`, { headers: { cookie: eric.cookie, origin: "https://hunchess.test" } }), env))!.text();
    expect(page).toContain("<th>Floor</th><th>Item</th>");
    expect(page).toContain("<td>2</td><td>Reinforcement Bishop</td>");
    expect(page).toContain("<td>1</td><td></td>");
  });

  it("an online boss battle: the brain's strength, the room's count, who hosted him and whether his moves stood on one device's word", async () => {
    const rec = {
      code: "BOSSY",
      createdAt: T0,
      startedAt: T0 + 5000,
      hostId: "p-host",
      accounts: { "p-host": "u-host", "p-me": "u-me" },
      bossBrain: { brain: "maia-raw", rating: 1900 },
      unvouched: "the boss's move with no second device to check it",
    } as unknown as LobbyRecord;
    const p = { playerId: "p-me", userId: "u-me", result: { teamWon: true, bossId: "tiger", bossElo: 2000 }, span: { moves: 40, ms: 600_000 }, battle: { moves: 30, ms: 500_000 } } as unknown as PendingResult;
    expect(onlineBossBattle(rec, p)).toEqual({ kind: "raid", battle: `lobby:BOSSY:${T0 + 5000}`, boss: "tiger", level: 1900, floor: null, outcome: "won", moves: 30, ms: 500_000, host: "u-host", checked: false, why: "the boss's move with no second device to check it" });
    const party = { ...rec, unvouched: undefined, overrides: { towerFloor: 12 } } as unknown as LobbyRecord;
    expect(onlineBossBattle(party, p)).toMatchObject({ kind: "party", floor: 12, checked: true, why: null });
    // (Written once: its key.)
    const { sql, player, battles } = await world();
    const me = await player("Me");
    for (let i = 0; i < 2; i++) {
      const s = bossBattleStmt(me.id, onlineBossBattle(rec, p), T0);
      await sql.run(s.sql, ...s.params);
    }
    expect(await battles(me.id)).toHaveLength(1);
  });
});

describe("the schedule's check", () => {
  it("an account deleted while it's weighed keeps no flag, the deletion before each database call in turn (Dec 24)", async () => {
    const { left, done } = await deletedMeanwhile(async () => {
      const w = await world();
      const weak = await w.player("Weak");
      await judgedAt(w.sql, weak.id, 1200, FAIRPLAY.bosses.solidMatches);
      await floorsWon(w.sql, weak.id, 51, 25);
      return { m: w.m, who: weak, now: T0 + DAY, run: (sql) => bossGuardRun(sql, T0 + DAY) };
    });
    expect(left).toEqual([]);
    expect(await bossFlagOf(done.m.sql, done.who.id)).toMatchObject({ status: "flagged" });
  });

  it("weighs the battles it hasn't read: strength filled in, an improbable climb flagged with its reasons, an ordinary one not", async () => {
    const { sql, player, battles } = await world();
    const weak = await player("Weak");
    const fine = await player("Fine");
    // (Weak: a 1,200 player online, over 5 judged matches; Stockfish's floors 51 to 75 won in a row. Fine: floors 1 to 30, the climb most
    // players make.)
    await judgedAt(sql, weak.id, 1200, FAIRPLAY.bosses.solidMatches);
    await floorsWon(sql, weak.id, 51, 25);
    await floorsWon(sql, fine.id, 1, 30);
    expect(await bossGuardRun(sql, T0 + DAY)).toEqual({ players: 2, flagged: 1 });
    expect((await battles(weak.id)).every((b) => b.seen === 1 && b.strength === 1200 && b.solid === 1)).toBe(true);
    const flag = await bossFlagOf(sql, weak.id);
    expect(flag).toMatchObject({ status: "flagged", flagged_at: T0 + DAY, numbers: { strength: 1200, unknown: false, battles: 25, wins: 25, topFloor: 75, floorRun: 25 } });
    expect(flag!.reasons[0]).toMatch(/^won 25 of 25 boss battles with online strength 1,200; an honest player expects about [\d.]+: 1 in /);
    expect(await bossFlagOf(sql, fine.id)).toBeNull();
    // (Never a ban, never the pool: no case at all.)
    expect(await caseOf(sql, weak.id)).toBeNull();
    // (Nothing new to read: nobody weighed again.)
    expect(await bossGuardRun(sql, T0 + DAY)).toEqual({ players: 0, flagged: 0 });
    // Left off a tower leaderboard while flagged.
    expect((await sql.all<{ id: string }>(`SELECT id FROM users WHERE id IN (?, ?) AND ${NOT_BOSS_FLAGGED("id")} ORDER BY id`, weak.id, fine.id)).map((r) => r.id)).toEqual([fine.id]);
  });

  it("a thin online strength (a lone rating, fewer than solidMatches judged matches) is weighed thinMargin above it, up to unknownStrength (S3, SF1)", async () => {
    const { sql, player, battles } = await world();
    const thin = await player("Thin");
    await sql.run("UPDATE users SET rating = 1200 WHERE id = ?", thin.id);
    await judgedAt(sql, thin.id, 1200, FAIRPLAY.bosses.solidMatches - 1);
    await floorsWon(sql, thin.id, 51, 25);
    expect(await bossGuardRun(sql, T0 + DAY)).toEqual({ players: 1, flagged: 0 });
    expect((await battles(thin.id)).every((b) => b.strength === 1200 && b.solid === 0)).toBe(true);
    expect((await weighBosses(sql, thin.id, T0 + DAY)).verdict.numbers).toMatchObject({ strength: 1200 + FAIRPLAY.bosses.thinMargin, thin: true });
    // (A 1 v 1 rating with duelGames games is solid: weighed at it.)
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws) VALUES (?, 1200, 80, ?, 2, 3, 0)", thin.id, FAIRPLAY.bosses.duelGames);
    expect((await weighBosses(sql, thin.id, T0 + DAY)).verdict).toMatchObject({ flag: true, numbers: { strength: 1200, thin: false } });
  });

  it("takes the players waiting longest first: more players than one run weighs, every one within a few runs (S1); its queries use their indexes", async () => {
    const { sql } = await world();
    const ids: string[] = [];
    for (let i = 0; i < 120; i++) ids.push((await createGuest(sql, T0, `P${i}`)).user.id);
    for (const id of ids) await floorsWon(sql, id, 1, 1);
    // (The 30 lowest ids play again before every run: before, the run took the lowest ids, so the rest waited for good.)
    const busy = [...ids].sort().slice(0, 30);
    for (let run = 1; run <= 3; run++) {
      for (const id of busy) await floorsWon(sql, id, 1, 1, T0 + run * 1000);
      expect((await bossGuardRun(sql, T0 + DAY + run)).players).toBeLessThanOrEqual(FAIRPLAY.bosses.perRun);
    }
    const waiting = await sql.all<{ user_id: string }>("SELECT DISTINCT f.user_id FROM fairplay_bosses f WHERE f.seen IS NULL AND f.at = ?", T0);
    expect(waiting).toEqual([]);
    const plan = async (q: string, ...p: unknown[]) => JSON.stringify(await sql.all(`EXPLAIN QUERY PLAN ${q}`, ...p));
    expect(await plan("SELECT user_id, MIN(id) AS first FROM (SELECT id, user_id FROM fairplay_bosses WHERE seen IS NULL ORDER BY id LIMIT ?) GROUP BY user_id ORDER BY first LIMIT ?", 1000, 50)).toContain("fairplay_bosses_waiting");
    expect(await plan("UPDATE fairplay_bosses SET host = NULL WHERE host = ?", "x")).toContain("fairplay_bosses_host");
  });

  it("one player's weigh that throws is skipped and counted: the players after them are weighed and the purge still runs (N-a)", async () => {
    const { sql, player, battles } = await world();
    const bad = await player("Bad");
    const weak = await player("Weak");
    const old = await player("Old");
    // (Bad's battle waits longest, so every run takes them first; Old's is past keepDays; Weak's climb is improbable for a solid 1,200.)
    await floorsWon(sql, bad.id, 1, 1, T0 - 2 * DAY);
    await floorsWon(sql, old.id, 1, 1, T0 - (FAIRPLAY.bosses.keepDays + 10) * DAY);
    await judgedAt(sql, weak.id, 1200, FAIRPLAY.bosses.solidMatches);
    await floorsWon(sql, weak.id, 51, 25);
    // (Bad's online strength can't be read, every run: their weigh throws.)
    const broken: Sql = {
      ...sql,
      first: async (q: string, ...p: unknown[]) => {
        if (q.includes("ranked_1v1") && p.includes(bad.id)) throw new Error("D1_ERROR: the database went away");
        return sql.first(q, ...p);
      },
    };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await bossGuardRun(broken, T0 + DAY)).toEqual({ players: 3, flagged: 1, failed: 1 });
    expect(quiet).toHaveBeenCalledWith(expect.stringContaining(`weighing ${bad.id} failed: Error: D1_ERROR`));
    expect(await bossFlagOf(sql, weak.id)).toMatchObject({ status: "flagged" });
    expect(await battles(old.id)).toHaveLength(0);
    // (Bad's battle waits, unread, for a run that can weigh it; a new player behind them is still weighed meanwhile.)
    expect((await battles(bad.id)).map((b) => b.seen)).toEqual([null]);
    const next = await player("Next");
    await floorsWon(sql, next.id, 1, 1, T0 + DAY);
    expect(await bossGuardRun(broken, T0 + DAY + 1)).toEqual({ players: 2, flagged: 0, failed: 1 });
    expect((await battles(next.id)).map((b) => b.seen)).toEqual([1]);
    expect(await bossGuardRun(sql, T0 + DAY + 2)).toEqual({ players: 1, flagged: 0 });
    quiet.mockRestore();
  });

  it("a weigh whose flag write fails leaves the battles unread: the next healthy run weighs them again and flags them (N1)", async () => {
    const { sql, player, battles } = await world();
    const weak = await player("Weak");
    // (A solid 1,200 player wins floors 51 to 75: improbable.)
    await judgedAt(sql, weak.id, 1200, FAIRPLAY.bosses.solidMatches);
    await floorsWon(sql, weak.id, 51, 25);
    // (The flag's write fails once, a D1 blip, alone or in its batch: a batch that fails is undone, as D1's.)
    let blips = 1;
    const flagWrite = (q: string) => q.includes("INSERT INTO fairplay_boss_flags") && blips-- > 0;
    const blip: Sql = {
      ...sql,
      run: async (q: string, ...p: unknown[]) => (flagWrite(q) ? Promise.reject(new Error("D1_ERROR: a blip")) : sql.run(q, ...p)),
      batch: async (st) => sql.batch(st.map((x) => (flagWrite(x.sql) ? { ...x, sql: "INSERT INTO fairplay_no_such_table VALUES (1)" } : x))),
    };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await bossGuardRun(blip, T0 + DAY)).toEqual({ players: 1, flagged: 0, failed: 1 });
    expect(await bossFlagOf(sql, weak.id)).toBeNull();
    expect(new Set((await battles(weak.id)).map((b) => b.seen))).toEqual(new Set([null]));
    // The next healthy run weighs them again, and flags them.
    expect(await bossGuardRun(sql, T0 + DAY + 1)).toEqual({ players: 1, flagged: 1 });
    expect(await bossFlagOf(sql, weak.id)).toMatchObject({ status: "flagged", numbers: { battles: 25 } });
    expect(new Set((await battles(weak.id)).map((b) => b.seen))).toEqual(new Set([1]));
    // (A battle recorded during a weigh, after its battles were read: it waits, unread, for the next run.)
    await floorsWon(sql, weak.id, 76, 1, T0 + 2 * DAY);
    let during = true;
    const busy: Sql = {
      ...sql,
      all: async <T,>(q: string, ...p: unknown[]) => {
        const rows = await sql.all<T>(q, ...p);
        if (during && q.includes("FROM fairplay_bosses WHERE user_id = ? AND at >")) (during = false), await floorsWon(sql, weak.id, 77, 1, T0 + 2 * DAY + 1000);
        return rows;
      },
    };
    expect(await bossGuardRun(busy, T0 + 2 * DAY + 2000)).toEqual({ players: 1, flagged: 0 });
    expect((await battles(weak.id)).slice(-2).map((b) => [b.floor, b.seen])).toEqual([[76, 1], [77, null]]);
    expect(await bossGuardRun(sql, T0 + 2 * DAY + 3000)).toEqual({ players: 1, flagged: 0 });
    expect((await battles(weak.id)).at(-1)).toMatchObject({ floor: 77, seen: 1 });
    expect(await bossFlagOf(sql, weak.id)).toMatchObject({ status: "flagged", numbers: { battles: 27 } });
    quiet.mockRestore();
  });

  it("a person's clearing: the battles weighed stay weighed; new ones raise it again; residents are never flagged", async () => {
    const { sql, player } = await world();
    const cy = await player("Cy");
    const res = await player("Res");
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", res.id);
    await floorsWon(sql, cy.id, 76, 24);
    await floorsWon(sql, res.id, 76, 24);
    await bossGuardRun(sql, T0 + DAY);
    expect(await bossFlagOf(sql, res.id)).toBeNull();
    expect(await clearBossFlag(sql, cy.id, "admin:eric@example.com", "ok", T0 + DAY)).toEqual({ ok: false, message: "a written reason is required" });
    expect(await clearBossFlag(sql, cy.id, "admin:eric@example.com", "a strong player new to the site", T0 + DAY)).toEqual({ ok: true });
    await floorsWon(sql, cy.id, 87, 1, T0 + DAY + 1000);
    await bossGuardRun(sql, T0 + DAY + 2000);
    expect(await bossFlagOf(sql, cy.id)).toMatchObject({ status: "cleared", decided_by: "admin:eric@example.com" });
    await floorsWon(sql, cy.id, 88, 12, T0 + DAY + 3000);
    await bossGuardRun(sql, T0 + DAY + DAY / 2);
    expect(await bossFlagOf(sql, cy.id)).toMatchObject({ status: "flagged", flagged_at: T0 + DAY + DAY / 2, numbers: { battles: 13 } });
  });

  it("battles past keepDays go, a flagged player's kept; deleting takes them, the flag and the host it was", async () => {
    const { sql, player, battles } = await world();
    const old = await player("Old");
    const kept = await player("Kept");
    await floorsWon(sql, old.id, 1, 3);
    await floorsWon(sql, kept.id, 76, 24);
    await bossGuardRun(sql, T0 + DAY);
    await bossGuardRun(sql, T0 + (FAIRPLAY.bosses.keepDays + 1) * DAY);
    expect(await battles(old.id)).toHaveLength(0);
    expect(await battles(kept.id)).toHaveLength(24);
    // (Old plays again and is flagged; an online battle of Kept's that Old's device hosted is blanked once Old is deleted, N3.)
    await floorsWon(sql, old.id, 76, 24);
    await recordBossBattle(sql, kept.id, { kind: "raid", battle: "lobby:HOSTD:1", boss: null, level: 2000, outcome: "won", moves: 30, ms: 1000, host: old.id, checked: false }, T0);
    await bossGuardRun(sql, T0 + DAY);
    expect(await battles(old.id)).toHaveLength(24);
    expect(await bossFlagOf(sql, old.id)).toMatchObject({ status: "flagged" });
    const host = async () => (await sql.first<{ host: string | null }>("SELECT host FROM fairplay_bosses WHERE battle = 'lobby:HOSTD:1'"))!.host;
    expect(await host()).toBe(old.id);
    await deleteAccount(sql, old, T0 + 2 * DAY);
    expect(await battles(old.id)).toHaveLength(0);
    expect(await bossFlagOf(sql, old.id)).toBeNull();
    expect(await host()).toBeNull();
  });
});

describe("the review page and the digest", () => {
  it("the bosses tab lists flags with their reasons; a player's page lists their battles and a person clears the flag there", async () => {
    const { sql, d1, player } = await world();
    const eric = await player("Eric");
    const dee = await player("Dee");
    await floorsWon(sql, dee.id, 76, 24);
    await bossGuardRun(sql, T0 + DAY);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
    const call = (path: string, init: RequestInit = {}) => handleAdmin(new Request(`https://hunchess.test${path}`, { ...init, headers: { cookie: eric.cookie, origin: "https://hunchess.test", ...(init.headers ?? {}) } }), env);
    const tab = await (await call("/admin/fairplay?status=bosses"))!.text();
    expect(tab).toContain("Boss results (1 flagged)");
    expect(tab).toContain(`<a href="/admin/fairplay/case/${dee.id}">Dee</a>`);
    expect(tab).toContain("won 24 of 24 boss battles with no online strength (counted as 1,800)");
    const page = await (await call(`/admin/fairplay/case/${dee.id}`))!.text();
    expect(page).toContain("<h2>Boss results</h2>");
    expect(page).toContain('value="boss:clear">Clear the boss flag</button>');
    expect(page).toContain("<td>Tower floor</td>");
    const form = new FormData();
    form.set("action", "boss:clear");
    form.set("boss_reason", "checked their games: a strong newcomer");
    const done = (await call(`/admin/fairplay/case/${dee.id}`, { method: "POST", body: form }))!;
    expect(decodeURIComponent(done.headers.get("location") ?? "")).toContain("Boss flag cleared.");
    expect(await bossFlagOf(sql, dee.id)).toMatchObject({ status: "cleared", decided_by: "admin:eric@example.com", decided_why: "checked their games: a strong newcomer" });
    expect(await caseOf(sql, dee.id)).toBeNull();
  });
});

/** A judged match's picks: an honest one (the best move a third of the time, 10 points off otherwise: strength about 1,900) or engine play. */
function judged(engine: boolean, deep: boolean): FairMove[] {
  return Array.from({ length: 20 }, (_, i) => {
    const off = !engine && i % 3 !== 0;
    return {
      ply: 14 + 2 * i,
      fen: "8/8/8/8/8/8/8/K6k w - - 0 1",
      move: off ? "a1b1" : "a1a2",
      best: "a1a2",
      loss: off ? 10 : 0,
      bestExp: 0.55,
      near: 2,
      gap: 3,
      crowd: 40,
      crowdFound: i % 4 === 0 ? 2 : 24,
      thinkMs: 3500,
      away: 0,
      legal: 3,
      top: ["a1a2", "a1b1", "a1b2"],
      // (Deep-checked: the engine's very best on 4 of the 20, its top 3 on 14, as an honest 1,900's.)
      ...(deep ? { deep: { best: "a1a2", rank: off ? (i % 2 ? 2 : 6) : i % 2 ? 2 : 1, loss: off ? 10 : 0, top: ["a1a2", "a1b1", "a1b2"] } } : {}),
    };
  });
}

describe("the way out of the engine pool", () => {
  it("10 clearly human pooled matches: 'Looks human now: Release?' on the pool tab and in the digest; a second pooling: never", async () => {
    const { sql, player } = await world();
    const pat = await player("Pat");
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0);
    for (let i = 1; i <= 9; i++) await recordFairPlay(sql, pat.id, { lobby: `HUMA${"BCDEFGHJK"[i - 1]}`, mode: "crowd", moves: judged(false, true) }, T0 + i * DAY);
    const done = () => sql.run("UPDATE fairplay_matches SET deep_done = 1 WHERE user_id = ?", pat.id);
    await done();
    expect((await poolPlayers(sql))[0]).toMatchObject({ userId: pat.id, release: null, poolings: 1 });
    await recordFairPlay(sql, pat.id, { lobby: "HUMAZ", mode: "crowd", moves: judged(false, true) }, T0 + 10 * DAY);
    // (Not until the 10th is deep-checked too: N2.)
    expect((await poolPlayers(sql))[0]).toMatchObject({ release: null });
    await done();
    expect((await poolPlayers(sql))[0]).toMatchObject({ release: "suggest" });
    expect(await poolRelease(sql, 1)).toEqual({ count: 1, suggest: [pat.id], locked: [] });
    const line = await fairPlayDigest(sql, T0 + 11 * DAY);
    expect(line).toContain(`Engine pool: 1; looks human now: Release? 1: <https://hunchess.com/admin/fairplay/case/${pat.id}>`);
    expect(line).toContain("**Fair play:** boss results flagged: 0 <https://hunchess.com/admin/fairplay?status=bosses>.");
    // (Released, then pooled again: from then on a person decides from the whole history.)
    await decide(sql, pat.id, "release", "admin:eric@example.com", "", T0 + 11 * DAY);
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0 + 12 * DAY);
    for (let i = 1; i <= 10; i++) await recordFairPlay(sql, pat.id, { lobby: `AGAI${"BCDEFGHJKL"[i - 1]}`, mode: "crowd", moves: judged(false, true) }, T0 + (12 + i) * DAY);
    await done();
    expect((await poolPlayers(sql))[0]).toMatchObject({ release: "twice", poolings: 2 });
    expect(await fairPlayDigest(sql, T0 + 23 * DAY)).toContain("Engine pool: 1 <");
  });

  it("the crowd's release, and a person's Review at the same moment: in review, its rows as one after the other", async () => {
    const { m, sql, player } = await world();
    const pat = await player("Pat");
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    for (let i = 1; i <= FAIRPLAY.release.lookAt; i++) await recordFairPlay(sql, pat.id, { lobby: lobbyOf("HUP", i), mode: "crowd", moves: judged(false, true) }, T0 + i * HOUR);
    await sql.run("UPDATE fairplay_matches SET deep_done = 1");
    await oneAfterTheOther(m, pat.id, ["review"], [(q) => relevel(q, pat.id, T0 + DAY), (q) => decide(q, pat.id, "review", "admin:x", "a closer look", T0 + DAY)], 60);
  });

  it("the crowd's own pooling is released on its own once it looks human (a first pooling); 1 v 1's or a person's pooling, or a second one, waits (the #1139 review's M1 and design gap)", async () => {
    const { sql, player } = await world();
    const [pat, one, per] = [await player("Pat"), await player("One"), await player("Per")];
    const look = FAIRPLAY.release.lookAt;
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    await setCase(sql, one.id, "pool", "detection", "1 v 1: a test", T0, null, "1v1");
    await setCase(sql, per.id, "pool", "evasion", "signed in with a pooled account's email", T0);
    for (const p of [pat, one, per]) for (let i = 1; i <= look; i++) await recordFairPlay(sql, p.id, { lobby: lobbyOf(`HU${p.name.slice(0, 1)}`, i), mode: "crowd", moves: judged(false, true) }, T0 + i * HOUR);
    // (Not until every one of their first `lookAt` is deep-checked: the deep re-check reads them, then the level again.)
    for (const p of [pat, one, per]) expect((await caseOf(sql, p.id))?.status).toBe("pool");
    await sql.run("UPDATE fairplay_matches SET deep_done = 1");
    for (const p of [pat, one, per]) await relevel(sql, p.id, T0 + DAY);
    expect(await caseOf(sql, pat.id)).toMatchObject({ status: "watch", decided_by: "anticheat", reason: `released from the engine pool: released: looks human now (their first ${look} pooled matches)` });
    expect(await onReleaseWatch(sql, pat.id, T0 + 2 * DAY, await caseOf(sql, pat.id))).toBe(true);
    expect(await sql.first("SELECT 1 AS n FROM anticheat_pool WHERE user_id = ?", pat.id)).toBeNull();
    for (const p of [one, per]) expect((await caseOf(sql, p.id))?.status).toBe("pool");
    // (Pooled by the crowd again: a second pooling, for a person.)
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0 + 2 * DAY, null, "crowd");
    for (let i = 1; i <= look; i++) await recordFairPlay(sql, pat.id, { lobby: lobbyOf("AGA", i), mode: "crowd", moves: judged(false, true) }, T0 + 2 * DAY + i * HOUR);
    await sql.run("UPDATE fairplay_matches SET deep_done = 1");
    await relevel(sql, pat.id, T0 + 3 * DAY);
    expect((await caseOf(sql, pat.id))?.status).toBe("pool");
  });

  it("the crowd's release looks once, at their first `lookAt` pool matches: later clean matches never free a player those didn't (the delta review's D2)", async () => {
    const { sql, player } = await world();
    const eve = await player("Eve");
    const look = FAIRPLAY.release.lookAt;
    await setCase(sql, eve.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    // (Their first `lookAt`: clean, but for three too strong for a person at their level (not at the bar: no lock), among the newest ten.)
    for (let i = 1; i <= look; i++) await recordFairPlay(sql, eve.id, { lobby: lobbyOf("EVE", i), mode: "crowd", moves: judged(false, true) }, T0 + i * HOUR);
    await sql.run("UPDATE fairplay_matches SET perf = 3200 WHERE user_id = ? AND lobby IN (?, ?, ?)", eve.id, lobbyOf("EVE", look - 1), lobbyOf("EVE", look - 3), lobbyOf("EVE", look - 5));
    await sql.run("UPDATE fairplay_matches SET deep_done = 1");
    await relevel(sql, eve.id, T0 + DAY);
    expect((await caseOf(sql, eve.id))?.status).toBe("pool");
    // (Ten clean matches more: the newest ten look human now, and the pool tab suggests it to a person; the automatic release read its one
    // look already. Before, a look after every match released them here.)
    for (let i = 1; i <= FAIRPLAY.release.matches; i++) await recordFairPlay(sql, eve.id, { lobby: lobbyOf("EVF", i), mode: "crowd", moves: judged(false, true) }, T0 + DAY + i * HOUR);
    await sql.run("UPDATE fairplay_matches SET deep_done = 1");
    await relevel(sql, eve.id, T0 + 2 * DAY);
    expect((await caseOf(sql, eve.id))?.status).toBe("pool");
    expect(await sql.first<{ locked_at: number | null }>("SELECT locked_at FROM anticheat_pool WHERE user_id = ?", eve.id)).toEqual({ locked_at: null });
    expect((await poolPlayers(sql)).find((r) => r.userId === eve.id)).toMatchObject({ release: "suggest", mode: "crowd" });
  });

  it("the one look waits until every one of their first `lookAt` is deep-checked, then locks on any of them at the ban level, as after each match (the delta 2 review's m1)", async () => {
    const { sql, player } = await world();
    const kim = await player("Kim");
    const look = FAIRPLAY.release.lookAt;
    await setCase(sql, kim.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    for (let i = 1; i <= look; i++) await recordFairPlay(sql, kim.id, { lobby: lobbyOf("KIM", i), mode: "crowd", moves: judged(false, true) }, T0 + i * HOUR);
    // (The deep re-check goes newest first: the newest ten done and looking human, the first ten still waiting. The look waits.)
    await sql.run("UPDATE fairplay_matches SET deep_done = 1 WHERE user_id = ? AND played_at > ?", kim.id, T0 + (look - FAIRPLAY.release.matches) * HOUR);
    await relevel(sql, kim.id, T0 + DAY);
    expect((await caseOf(sql, kim.id))?.status).toBe("pool");
    // (Ten more played; then the first ten are deep-checked, and the 4th was at the one-match ban bar. The lock after each match reads
    // only the newest ones by now; the lock before the look reads the first ones as it would have after each of them.)
    for (let i = look + 1; i <= look + 10; i++) await recordFairPlay(sql, kim.id, { lobby: lobbyOf("KIM", i), mode: "crowd", moves: judged(false, true) }, T0 + DAY + i * HOUR);
    await sql.run(
      "UPDATE fairplay_matches SET perf = 3000, summary = json_set(summary, '$.deepChecked', 20, '$.deepMatch', 20, '$.evidence', 15) WHERE user_id = ? AND lobby = ?",
      kim.id,
      lobbyOf("KIM", 4),
    );
    await sql.run("UPDATE fairplay_matches SET deep_done = 1 WHERE user_id = ?", kim.id);
    await relevel(sql, kim.id, T0 + 3 * DAY);
    expect(await caseOf(sql, kim.id)).toMatchObject({ status: "pool", reason: expect.stringMatching(/^locked in the pool \(a pool match at the ban level\): one match: /) });
    expect(await sql.first("SELECT locked_at FROM anticheat_pool WHERE user_id = ?", kim.id)).toEqual({ locked_at: T0 + 3 * DAY });
  });

  it("the pool tab's \"Pooled by\": the crowd's pooling is released on its own until its one look; past it, or pooled again, a person's (the delta 2 review's n1)", async () => {
    const { sql, d1, player } = await world();
    const eric = await player("Eric");
    const [ana, bo, cy] = [await player("Ana"), await player("Bo"), await player("Cy")];
    const look = FAIRPLAY.release.lookAt;
    for (const p of [ana, bo]) {
      await setCase(sql, p.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
      for (let i = 1; i <= look; i++) await recordFairPlay(sql, p.id, { lobby: lobbyOf(`N${p.name.slice(0, 1)}`, i), mode: "crowd", moves: judged(false, true) }, T0 + i * HOUR);
    }
    // (Bo's one look: every one deep-checked, three too strong for a person at their level (as D2's): still pooled.)
    await sql.run("UPDATE fairplay_matches SET perf = 3200 WHERE user_id = ? AND lobby IN (?, ?, ?)", bo.id, lobbyOf("NB", look - 1), lobbyOf("NB", look - 3), lobbyOf("NB", look - 5));
    await sql.run("UPDATE fairplay_matches SET deep_done = 1 WHERE user_id = ?", bo.id);
    await relevel(sql, bo.id, T0 + DAY);
    // (Cy: released, then pooled by the crowd again.)
    await setCase(sql, cy.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    await decide(sql, cy.id, "release", "admin:eric@example.com", "", T0 + HOUR);
    await setCase(sql, cy.id, "pool", "detection", "level ban: one match", T0 + 2 * HOUR, null, "crowd");
    for (const p of [ana, bo, cy]) expect((await caseOf(sql, p.id))?.status).toBe("pool");
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" };
    const tab = await (await handleAdmin(new Request("https://hunchess.test/admin/fairplay?status=pool", { headers: { cookie: eric.cookie } }), env))!.text();
    // (The pool tab's own table: from Dec 14 (T0 + personAfterDays) the page's "Pooled 14 days or more" block above it lists them too.)
    const poolTable = tab.slice(tab.indexOf("<th>Pooled by</th>"));
    const rowOf = (id: string) => poolTable.split("<tr>").find((r) => r.includes(`/admin/fairplay/case/${id}"`)) ?? "";
    expect(rowOf(ana.id)).toContain("<td>The crowd (released on its own)</td>");
    expect(rowOf(bo.id)).toContain("<td>The crowd (its one look is done: a person releases them)</td>");
    expect(rowOf(cy.id)).toContain("<td>The crowd (pooled again: a person releases them)</td>");
  });

  it("any person's decision that takes a case out of the pool but a ban is logged as a release and starts the closer watch (S5)", async () => {
    const { sql, player } = await world();
    const [clr, wat, rev] = [await player("Clr"), await player("Wat"), await player("Rev")];
    for (const p of [clr, wat, rev]) await setCase(sql, p.id, "pool", "detection", "level ban: one match", T0);
    // (A clear still needs a written reason; the reviewer never decides a pooled case.)
    expect(await decide(sql, clr.id, "clear", "admin:eric@example.com", "", T0 + DAY)).toMatchObject({ ok: false, status: 400 });
    expect(await decide(sql, clr.id, "clear", "reviewer", "plays like a person", T0 + DAY)).toMatchObject({ ok: false, status: 409 });
    await decide(sql, clr.id, "clear", "admin:eric@example.com", "plays like a person", T0 + DAY);
    await decide(sql, wat.id, "watch", "admin:eric@example.com", "keep an eye on them", T0 + DAY);
    await decide(sql, rev.id, "review", "admin:eric@example.com", "a closer look", T0 + DAY);
    expect(await caseOf(sql, clr.id)).toMatchObject({ status: "cleared", reason: "released from the engine pool: plays like a person" });
    for (const p of [clr, wat, rev]) expect(await onReleaseWatch(sql, p.id, T0 + 2 * DAY, await caseOf(sql, p.id))).toBe(true);
    expect(await onReleaseWatch(sql, clr.id, T0 + (FAIRPLAY.release.watchDays + 2) * DAY, await caseOf(sql, clr.id))).toBe(false);
    // (Pooled again, then a ban: no release line, and a banned case is never on the watch.)
    await setCase(sql, clr.id, "pool", "detection", "level ban: one match", T0 + 3 * DAY);
    await decide(sql, clr.id, "ban", "admin:eric@example.com", "engine moves again", T0 + 4 * DAY);
    expect(await caseOf(sql, clr.id)).toMatchObject({ status: "banned", reason: "engine moves again" });
    // (Every pooled player counted by pages (N1): none here now, as all three left.)
    expect(await poolRelease(sql, 1)).toEqual({ count: 0, suggest: [], locked: [] });
    await setCase(sql, wat.id, "pool", "detection", "again", T0 + 5 * DAY);
    await setCase(sql, rev.id, "pool", "detection", "again", T0 + 5 * DAY);
    expect((await poolRelease(sql, 1)).count).toBe(2);
  });

  it("a person's Clear decides the open appeal: an old appeal can't take a case pooled since out of the pool, or email it \"lifted\" (P1)", async () => {
    const { sql, player } = await world();
    const ada = await player("Ada");
    const sent: string[] = [];
    const mail: CaseMailer = async (_u, kind) => void sent.push(kind);
    await setCase(sql, ada.id, "banned", "admin:eric@example.com", "engine moves", T0);
    await appeal(sql, ada.id, "I never used an engine, please look again.", T0 + 1000);
    const old = (await latestAppeal(sql, ada.id))!;
    // (Cleared by a person: the appeal is decided with it. Then pooled by detection; the old appeal can't be overturned now.)
    await decide(sql, ada.id, "clear", "admin:eric@example.com", "a second look: they're a strong player", T0 + DAY, { mail });
    expect(await latestAppeal(sql, ada.id)).toMatchObject({ id: old.id, status: "overturned", decided_at: T0 + DAY, decided_by: "admin:eric@example.com", reply: APPEAL_LIFTED });
    await setCase(sql, ada.id, "pool", "detection", "level ban: one match", T0 + 2 * DAY);
    expect(await decideAppeal(sql, old.id, "overturned", "admin:eric@example.com", "you're right, sorry", T0 + 3 * DAY, mail)).toEqual({ ok: false, message: "no open appeal with that id" });
    expect(await caseOf(sql, ada.id)).toMatchObject({ status: "pool", reason: "level ban: one match" });
    expect(sent).toEqual(["lifted"]);
  });

  it("a person's Watch on a pooled case: the matches that pooled them were weighed by it, and don't put them back (the pre-existing case)", async () => {
    const { sql, player } = await world();
    const wes = await player("Wes");
    // Three engine matches, the engine server agreeing on every move: pooled.
    const search: DeepSearch = async (_fen, moves) => moves!.map((move) => ({ move, expected: move === "a1a2" ? 0.55 : 0.4 }));
    const peak = Date.UTC(2026, 11, 2, 18);
    for (let i = 0; i < 3; i++) await recordFairPlay(sql, wes.id, { lobby: `ENGI${"BCD"[i]}`, mode: "crowd", moves: judged(true, false) }, T0 + i * 60_000);
    await deepCheckRun(sql, search, peak, { perRun: 500 });
    expect(await caseOf(sql, wes.id)).toMatchObject({ status: "pool" });
    // A person watches instead: a decision (its date set), logged as a release, so the closer watch starts.
    await decide(sql, wes.id, "watch", "admin:eric@example.com", "keep an eye on them", T0 + DAY);
    expect(await caseOf(sql, wes.id)).toMatchObject({ status: "watch", decided_at: T0 + DAY, decided_by: "admin:eric@example.com" });
    expect(await onReleaseWatch(sql, wes.id, T0 + 2 * DAY, await caseOf(sql, wes.id))).toBe(true);
    // One honest match after it: still a watch (before, the pooled matches still counted and put them back in review).
    await recordFairPlay(sql, wes.id, { lobby: "HONES", mode: "crowd", moves: judged(false, false) }, T0 + 2 * DAY);
    await deepCheckRun(sql, search, peak + DAY, { perRun: 500 });
    expect(await caseOf(sql, wes.id)).toMatchObject({ status: "watch" });
    // (A watch by detection or the reviewer is still no decision: the evidence it watches keeps counting.)
    await setCase(sql, wes.id, "watch", "detection", "a score above watch", T0 + 3 * DAY);
    expect((await caseOf(sql, wes.id))!.decided_at).toBe(T0 + DAY);
  });

  it("after a Release, a closer watch: each match kept and deep-checked at once, in full; one at the one-match bar pools them again", async () => {
    const { sql, player } = await world();
    const quinn = await player("Quinn");
    const later = await player("Later");
    for (const p of [quinn, later]) await setCase(sql, p.id, "pool", "detection", "level ban: one match", T0);
    await decide(sql, quinn.id, "release", "admin:eric@example.com", "plays like a person now", T0 + DAY);
    // (Later: released before the watch's days, for comparison.)
    await decide(sql, later.id, "release", "admin:eric@example.com", "", T0 - FAIRPLAY.release.watchDays * DAY);
    // An honest-looking match scores under deep.queueScore: Quinn's is queued anyway and kept the full evidence time; Later's isn't.
    const at = T0 + 2 * DAY;
    for (const p of [quinn, later]) await recordFairPlay(sql, p.id, { lobby: "WATCH", mode: "crowd", moves: judged(false, false) }, at);
    const row = (id: string) => sql.first<{ deep_queued: number | null; keep_until: number; score: number; moves: string }>("SELECT deep_queued, keep_until, score, moves FROM fairplay_matches WHERE user_id = ? ORDER BY id DESC", id);
    expect((await row(quinn.id))!.score).toBeLessThan(FAIRPLAY.deep.queueScore);
    expect(await row(quinn.id)).toMatchObject({ deep_queued: 1, keep_until: at + FAIRPLAY.evidenceDays * DAY });
    expect((await row(later.id))!.deep_queued).not.toBe(1);
    // At the peak hour (watch cases wait for off-peak): checked at once, every counted move (past levels.banMatchChecked).
    const search: DeepSearch = async (_fen, moves) => moves!.map((move) => ({ move, expected: move === "a1a2" ? 0.55 : 0.4 }));
    const peak = Date.UTC(2026, 11, 2, 18);
    expect(await caseOf(sql, quinn.id)).toMatchObject({ status: "cleared" });
    await deepCheckRun(sql, search, peak, { perRun: 500 });
    const checked = (JSON.parse((await row(quinn.id))!.moves) as FairMove[]).filter((m) => m.deep).length;
    expect(checked).toBe(20);
    expect(checked).toBeGreaterThan(FAIRPLAY.levels.banMatchChecked);
    // The engine back on: one match the engine server agrees with on every move pools them again.
    await recordFairPlay(sql, quinn.id, { lobby: "BACKO", mode: "crowd", moves: judged(true, false) }, at + 60_000);
    await deepCheckRun(sql, search, peak + 60_000, { perRun: 500 });
    expect(await caseOf(sql, quinn.id)).toMatchObject({ status: "pool" });
  });
});

describe("the migration", () => {
  it("a database from before gets the two tables on its next schema run, every row kept", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const g = await createGuest(sql, T0, "Old");
    await sql.run("DROP TABLE fairplay_bosses");
    await sql.run("DROP TABLE fairplay_boss_flags");
    await sql.run("UPDATE meta SET value = 'before' WHERE key = 'schema'");
    await ensureSchema(sql, {});
    expect((await sql.first<{ name: string }>("SELECT name FROM users WHERE id = ?", g.user.id))!.name).toBe("Old");
    await recordBossBattle(sql, g.user.id, { kind: "alone", battle: "solo:x", boss: null, level: 1600, outcome: "won", moves: 30, ms: 1000 }, T0);
    expect(await sql.first("SELECT kind FROM fairplay_bosses WHERE user_id = ?", g.user.id)).toEqual({ kind: "alone" });
    expect(await sql.all("SELECT * FROM fairplay_boss_flags")).toEqual([]);
  });

  it("a table from before the tower items gains `item` on its next schema run, its rows kept with none (the review of #1283)", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const g = await createGuest(sql, T0, "Old");
    await recordBossBattle(sql, g.user.id, { kind: "alone", battle: "solo:y", boss: null, level: 1600, outcome: "won", moves: 30, ms: 1000 }, T0);
    await sql.run("ALTER TABLE fairplay_bosses DROP COLUMN item");
    await sql.run("UPDATE meta SET value = 'before' WHERE key = 'schema'");
    await ensureSchema(sql, {});
    expect(await sql.all("SELECT battle, item FROM fairplay_bosses WHERE user_id = ?", g.user.id)).toEqual([{ battle: "solo:y", item: null }]);
  });
});
