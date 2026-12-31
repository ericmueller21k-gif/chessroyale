import { describe, expect, it, vi } from "vitest";
import { BOSS_TOKENS, QUESTS, SQUADS_LOBBY, TOWER_PARTY, coinStripView, finishFloor, newRun, towerPool, xpDayStart } from "@chessroyale/core";
import { createGuest, ensureSchema, grantReward, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { countBossBattle } from "../src/boss-tokens.ts";
import { caseOf, setCase } from "../src/fairplay.ts";
import { ON_HOLD } from "../src/fairplay-schema.ts";
import { lockPool } from "../src/fairplay-pool.ts";
import { heldGamesOf, onHold } from "../src/held-games.ts";
import { payHeldGames } from "../src/held-pay.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { counted } from "../src/query-count.ts";
import { questsAnswer, setTestQuests } from "../src/quests.ts";
import { squadsDailyCap } from "../src/squads-cap.ts";
import { commitPartyFloor, preparePartyFloor } from "../src/tower.ts";
import { grantXp, type XpGame } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { writeTowerEnds } = await import("../src/lobby-do.ts");
const { writeRewardQueue } = await import("../src/squads-do.ts");

/**
 * Held games (Dec 31; held-games.ts, held-pay.ts): what each fair-play status earns, a held game's answer, everything paid back once when
 * the case is decided (the same balances as an account that was never held), a cleared review's coins, runs cut short and run twice, and
 * nobody else losing by it.
 */
const MIN = 60_000;
const DAY = 86_400_000;
// (Monday Nov 9, 2026, 12:00 UTC: the XP day and the quest week began at 08:00.)
const T0 = Date.UTC(2026, 10, 9, 12);
const ADMIN = "admin:someone@example.com";

async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  return { sql, db };
}
const player = async (sql: Sql, name: string) => signInWithIdentity(sql, (await createGuest(sql, T0 - 30 * DAY, name)).user, "email", `${name.toLowerCase()}@example.com`, {}, T0 - 30 * DAY);
async function lock(sql: Sql, id: string, at = T0 - DAY) {
  await setCase(sql, id, "pool", "detection", "test", at);
  expect(await lockPool(sql, id, at)).toBe(true);
}
const game = (key: string, now: number, over: Partial<XpGame> = {}, facts: Partial<XpGame["facts"]> = {}): XpGame => ({ key, facts: { ms: 12 * MIN + 30_000, moves: 20, won: false, ...facts }, signedInOnly: true, now, quest: "squads", ...over });
const KINDS = ["xp", "coins", "keys", "series_crate", "tokens", "boss_pick"] as const;
/** What the ledger says an account has, by kind; and its wallet agreeing with it. */
async function has(sql: Sql, id: string): Promise<Record<string, number>> {
  expect(await ledgerMismatches(sql, id)).toEqual([]);
  const rows = await sql.all<{ kind: string; n: number }>("SELECT l.asset_kind AS kind, SUM(l.delta) AS n FROM ledger l JOIN ledger_accounts a ON a.account = l.account WHERE a.user_id = ? GROUP BY 1", id);
  return Object.fromEntries(rows.filter((r) => r.n).map((r) => [r.kind, r.n]));
}
const heldRows = async (sql: Sql, id: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM held_games WHERE user_id = ?", id))!.n;
const ALL = 1_000_000;

describe("what each status earns from play", () => {
  it.each([
    ["none", true, true],
    ["watch", true, true],
    ["pool", true, true],
    ["review", true, false],
    ["lock", false, false],
  ] as const)("%s: XP and the daily reward %s, coins %s", async (status, xp, coins) => {
    const { sql } = await world();
    const ann = await player(sql, "Ann");
    if (status === "lock") await lock(sql, ann.id);
    else if (status !== "none") await setCase(sql, ann.id, status, "detection", "test", T0 - DAY);
    const x = (await grantXp(sql, ann.id, game("squads:AAAAA:1", T0, {}, { won: true })))!;
    const got = await has(sql, ann.id);
    expect(x.after - x.before > 0).toBe(xp);
    expect(!!got.xp).toBe(xp);
    expect(!!got.series_crate).toBe(xp);
    expect(!!got.coins).toBe(coins);
    expect(await grantReward(sql, ann.id, 0, 2, "squads:AAAAA:1", T0)).toBe(status === "lock" ? "held" : "applied");
    expect(await countBossBattle(sql, ann.id, T0, { battle: "AAAAA", op: "drop:1", rng: () => 0 })).toEqual(status === "lock" ? null : expect.any(String));
    expect(await heldRows(sql, ann.id)).toBe(status === "lock" ? 3 : status === "review" ? 1 : 0);
  });

  it("holdFrom \"pool\" would hold the whole pool, \"lock\" only the locked", async () => {
    const { sql } = await world();
    const ann = await player(sql, "Ann");
    const asked = async (from: "pool" | "lock") => !!(await sql.first<{ n: number }>(`SELECT ${ON_HOLD("?1", from)} AS n`, ann.id))!.n;
    await setCase(sql, ann.id, "pool", "detection", "test", T0);
    expect([await asked("pool"), await asked("lock"), await onHold(sql, ann.id)]).toEqual([true, false, false]);
    await lockPool(sql, ann.id, T0);
    expect([await asked("pool"), await asked("lock"), await onHold(sql, ann.id)]).toEqual([true, true, true]);
  });

  it("a held game's answer: the account's own numbers, no reason and nothing earned; a game that pays nobody says why as ever", async () => {
    const { sql } = await world();
    const ann = await player(sql, "Ann");
    await grantXp(sql, ann.id, game("squads:AAAAA:0", T0 - 2 * DAY));
    const before = await has(sql, ann.id);
    await setTestQuests(sql, ann.id, [{ kind: "squad-up", progress: 1 }], T0);
    await lock(sql, ann.id);
    const x = (await grantXp(sql, ann.id, game("squads:AAAAA:1", T0, {}, { won: true })))!;
    expect(x).toMatchObject({ before: before.xp, after: before.xp, parts: [], coins: { play: 0, bonus: 0, parts: [], today: { play: 0, bonus: 0 } } });
    expect(x.none).toBeUndefined();
    expect(x.rewards).toBeUndefined();
    expect(x.coins!.none).toBeUndefined();
    expect(coinStripView(x)).toMatchObject({ total: 0, parts: [] });
    expect((await questsAnswer(sql, ann.id, T0)).quests.map((q) => q.progress)).toEqual([1]);
    expect(await has(sql, ann.id)).toEqual(before);
    // (A game paid before the hold, written again, answers what it was paid.)
    expect((await grantXp(sql, ann.id, game("squads:AAAAA:0", T0 - 2 * DAY)))!.parts.length).toBeGreaterThan(0);
    expect(await has(sql, ann.id)).toEqual(before);
    expect((await grantXp(sql, ann.id, game("squads:AAAAA:2", T0, {}, { moves: 0, ms: 0 })))!.none).toBeDefined();
    expect(await heldRows(sql, ann.id)).toBe(1);
  });

  it("a held game's answer makes as many trips to the database as a paid one's", async () => {
    const { sql } = await world();
    const ann = await player(sql, "Ann");
    const bo = await player(sql, "Bo");
    // (Both past level 2 with their daily reward and quests done, so nothing new falls due in the games compared.)
    for (const p of [ann, bo]) {
      await setTestQuests(sql, p.id, [{ kind: "regular", progress: 0 }], T0);
      for (let k = 0; k < 4; k++) await grantXp(sql, p.id, game(`squads:AAAAA:${k}`, T0 + k, { quest: undefined }, { won: true }));
    }
    await lock(sql, ann.id, T0 + 4);
    const trips = async (id: string, key: string, over: Partial<XpGame>) => {
      const c = counted(sql);
      await grantXp(c.sql, id, game(key, T0 + 5 * MIN, over));
      return c.used();
    };
    for (const [key, over] of [["squads:B:1", {}], ["lobby:B:2", { quest: "boss" }], ["duel:B:3", { quest: undefined }]] as const) expect(await trips(ann.id, key, over), key).toBe(await trips(bo.id, key, over));
  });
});

/** Three days of games of every kind, the third day past the day's coins; the same for whoever plays it. */
async function play(sql: Sql, id: string, vs: string) {
  for (let d = 0; d < 8; d++) {
    const at = T0 + d * DAY;
    for (let k = 0; k < (d === 2 ? 14 : 2); k++) await grantXp(sql, id, game(`squads:S${d}:${k}`, at + k * 20 * MIN, { coin: { squads: k % 2 ? 1 : 5 } }, { won: k % 2 === 1 }));
    await grantXp(sql, id, game(`lobby:B${d}:1`, at + 5 * 60 * MIN, { quest: "boss" }, { won: true }));
    await grantXp(sql, id, game(`lobby:F${d}:1`, at + 5 * 60 * MIN + 1, { quest: "crowd", cap: { vs: [vs] } }, { won: true }));
    await grantXp(sql, id, game(`lobby:F${d}:2`, at + 5 * 60 * MIN + 2, { quest: "crowd", cap: { vs: [vs] } }, { won: true }));
    await grantXp(sql, id, game(`solo:${d}`, at + 6 * 60 * MIN, { quest: "soloBoss", cap: "solo", soloPay: "device" }, { won: true }));
    for (let k = 0; k <= SQUADS_LOBBY.rewardsPerDay; k++) await grantReward(sql, id, 0, 1, `squads:S${d}:${k}:x${id}`, at + k * 20 * MIN, squadsDailyCap(at));
    for (let k = 0; k < 3; k++) await countBossBattle(sql, id, at + k * MIN, { battle: `B${d}${k}`, op: `drop:B${d}:${k}:${id}`, rng: () => 0 });
  }
  await grantReward(sql, id, 0, 1, `tower:25:${id}`, T0);
}

describe("paid back once the case is decided", () => {
  it("everything a never-held account got for the same games, at their own times: caps, the streak and levels alike, and never twice", async () => {
    const { sql } = await world();
    const [ann, bo, vs] = [await player(sql, "Ann"), await player(sql, "Bo"), await player(sql, "Vic")];
    await lock(sql, ann.id);
    await play(sql, bo.id, vs.id);
    await play(sql, ann.id, vs.id);
    expect(await has(sql, ann.id)).toEqual({});
    // Still locked, in review or banned: nothing moves.
    expect(await payHeldGames(sql, T0 + 9 * DAY, ALL)).toEqual({ rows: 0, accounts: 0 });
    await setCase(sql, ann.id, "watch", ADMIN, "a person looked", T0 + 9 * DAY);
    const kept = await heldRows(sql, ann.id);
    const r = await payHeldGames(sql, T0 + 9 * DAY, ALL);
    expect(r).toEqual({ rows: kept, accounts: 1 });
    const sums = async (id: string, sql_ = "") =>
      Object.fromEntries(
        (
          await sql.all<{ k: string; n: number }>(
            `SELECT l.reason || ' ' || l.asset_kind || ' ' || CAST((l.created_at - ${xpDayStart(T0)}) / ${DAY} AS INTEGER) AS k, SUM(l.delta) AS n FROM ledger l JOIN ledger_accounts a ON a.account = l.account
             WHERE a.user_id = ? AND l.reason NOT IN ('quest', 'level', 'crate-bonus') ${sql_} GROUP BY 1`,
            id,
          )
        ).map((x) => [x.k, x.n]),
      );
    // (Bo's token drops are drawn by the test, a held battle's as it's paid: compared by their first a day, always given.)
    const noDrops = "AND l.reason <> 'drop'";
    expect(await sums(ann.id, noDrops)).toEqual(await sums(bo.id, noDrops));
    expect((await has(sql, ann.id)).coins).toBe((await has(sql, bo.id)).coins);
    const drops = await sql.first<{ n: number; most: number }>("SELECT COUNT(*) AS n, MAX(d) AS most FROM (SELECT COUNT(*) AS d FROM boss_token_drops WHERE user_id = ? GROUP BY CAST(at / 86400000 AS INTEGER))", ann.id);
    expect(drops!.n).toBe(8);
    expect(drops!.most).toBeLessThanOrEqual(3 * BOSS_TOKENS.chance + 3);
    // The rows are gone, a line on the case says so, and another run (or the same games written again) pays nothing.
    const after = await has(sql, ann.id);
    expect(await heldRows(sql, ann.id)).toBe(0);
    expect(await sql.first("SELECT action, by, reason FROM fairplay_log WHERE user_id = ? AND by = 'schedule'", ann.id)).toMatchObject({ action: "note", by: "schedule" });
    expect(await payHeldGames(sql, T0 + 9 * DAY + MIN, ALL)).toEqual({ rows: 0, accounts: 0 });
    expect(await has(sql, ann.id)).toEqual(after);
  });

  it("quests: the days' own dealt again, a kind once a day at most, the week's over every game of it", async () => {
    const { sql } = await world();
    const ann = await player(sql, "Ann");
    // (Four of the week's ten games before the hold, three a day held after it.)
    for (let k = 0; k < 4; k++) await grantXp(sql, ann.id, game(`squads:P:${k}`, T0 + k * 20 * MIN));
    await lock(sql, ann.id, T0 + 2 * 60 * MIN);
    for (let d = 1; d < 4; d++) for (let k = 0; k < 3; k++) await grantXp(sql, ann.id, game(`squads:H${d}:${k}`, T0 + d * DAY + k * 20 * MIN, {}, { won: true }));
    await setCase(sql, ann.id, "cleared", ADMIN, "a person looked", T0 + 4 * DAY);
    await payHeldGames(sql, T0 + 4 * DAY, ALL);
    const paid = await sql.all<{ kind: string; day: number; n: number }>(
      `SELECT substr(op_id, 7, instr(substr(op_id, 7), ':') - 1) AS kind, CAST((created_at - ${xpDayStart(T0)}) / ${DAY} AS INTEGER) AS day, COUNT(DISTINCT op_id) AS n FROM ledger WHERE reason = 'quest' GROUP BY 1, 2`,
    );
    expect(paid.filter((p) => p.kind === "regular")).toEqual([{ kind: "regular", day: expect.any(Number), n: 1 }]);
    expect(paid.every((p) => p.n === 1)).toBe(true);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    // The week's quest on their list is done with it, so this week's next games can't pay it again.
    expect((await questsAnswer(sql, ann.id, T0 + 4 * DAY)).quests.filter((q) => q.period === "weekly").map((q) => [q.progress, q.target])).toEqual([[QUESTS.weekly[0]!.target, QUESTS.weekly[0]!.target]]);
    for (let k = 0; k < 10; k++) await grantXp(sql, ann.id, game(`squads:N:${k}`, T0 + 4 * DAY + k * 20 * MIN));
    expect((await sql.all("SELECT DISTINCT op_id FROM ledger WHERE reason = 'quest' AND op_id LIKE 'quest:regular:%'")).length).toBe(1);
  });

  it("cut short at any query, or run twice at once, it ends the same", async () => {
    const results: Record<string, number>[] = [];
    for (const way of ["whole", "small", "failing", "twice"] as const) {
      const { sql } = await world();
      // (A fixed id: the quests' seeds are the account's.)
      const [ann, vs] = [{ id: "fixed-ann" }, await player(sql, "Vic")];
      await sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES (?, 'Ann', 'ann@example.com', ?, ?)", ann.id, T0 - 30 * DAY, T0);
      await sql.run("INSERT INTO ledger_accounts (user_id, account) VALUES (?, 'aaaaaaaaaaaaaaaaaaaaaaaa')", ann.id);
      await lock(sql, ann.id);
      for (let d = 0; d < 3; d++) for (let k = 0; k < 3; k++) await grantXp(sql, ann.id, game(`squads:S${d}:${k}`, T0 + d * DAY + k * 20 * MIN, { cap: k === 2 ? { vs: [vs.id] } : null }, { won: k > 0 }));
      await setCase(sql, ann.id, "watch", ADMIN, "a person looked", T0 + 3 * DAY);
      const now = T0 + 3 * DAY;
      if (way === "whole") await payHeldGames(sql, now, ALL);
      if (way === "small") for (let i = 0; i < 60 && (await heldRows(sql, ann.id)); i++) await payHeldGames(sql, now + i, 60);
      if (way === "twice") await Promise.all([payHeldGames(sql, now, ALL), payHeldGames(sql, now, ALL)]);
      if (way === "failing") {
        let n = 0;
        let runs = 0;
        // (Every 23rd call fails, a different one each run.)
        const bad = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => (...a: A) => (++n % 23 === 0 ? Promise.reject(new Error("D1 is away")) : f(...a));
        const flaky: Sql = { run: bad(sql.run), first: bad(sql.first) as Sql["first"], all: bad(sql.all) as Sql["all"], batch: bad(sql.batch) };
        while ((await heldRows(sql, ann.id)) && runs++ < 200) await payHeldGames(flaky, now + runs, ALL).catch(() => undefined);
      }
      expect(await heldRows(sql, ann.id), way).toBe(0);
      results.push(await has(sql, ann.id));
    }
    for (const r of results.slice(1)) expect(r).toEqual(results[0]);
  });

  it("held again before it's paid: it waits; a ban keeps the rows, and lifting it pays them; a deleted account's go", async () => {
    const { sql } = await world();
    const ann = await player(sql, "Ann");
    await lock(sql, ann.id);
    await grantXp(sql, ann.id, game("squads:AAAAA:1", T0));
    await setCase(sql, ann.id, "banned", ADMIN, "engine", T0 + MIN);
    await payHeldGames(sql, T0 + 2 * MIN, ALL);
    expect(await has(sql, ann.id)).toEqual({});
    expect(await heldGamesOf(sql, ann.id)).toEqual({ games: 1, since: T0 });
    await setCase(sql, ann.id, "cleared", ADMIN, "a mistake", T0 + 3 * MIN);
    await payHeldGames(sql, T0 + 4 * MIN, ALL);
    expect((await has(sql, ann.id)).coins).toBeGreaterThan(0);
    const bo = await player(sql, "Bo");
    await lock(sql, bo.id);
    await grantXp(sql, bo.id, game("squads:AAAAA:1", T0));
    await deleteAccount(sql, bo, T0 + MIN);
    expect((await caseOf(sql, bo.id))?.status).toBe("pool");
    expect(await heldRows(sql, bo.id)).toBe(0);
  });

  it("a review cleared pays the coins it withheld, at the game's own day, and nothing else again", async () => {
    const { sql } = await world();
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    await setCase(sql, ann.id, "review", "detection", "test", T0 - DAY);
    for (const p of [ann, bo]) for (let k = 0; k < 14; k++) await grantXp(sql, p.id, game(`squads:S:${k}`, T0 + k * 20 * MIN, { coin: { squads: 1 } }, { won: true }));
    expect((await has(sql, ann.id)).coins).toBeUndefined();
    const { coins } = await has(sql, bo.id);
    // (By the automatic closing too, which is nobody's decision: "watch" by detection.)
    await setCase(sql, ann.id, "watch", "detection", "today's rule wouldn't open it", T0 + 2 * DAY);
    await payHeldGames(sql, T0 + 2 * DAY, ALL);
    const got = await has(sql, ann.id);
    expect(got.coins).toBe(coins);
    const xp = async (id: string) => sql.all("SELECT reason, asset_kind, SUM(delta) AS n FROM ledger l JOIN ledger_accounts a ON a.account = l.account WHERE a.user_id = ? AND reason IN ('xp', 'xp-win', 'daily', 'streak') GROUP BY 1, 2", id);
    expect(await xp(ann.id)).toEqual(await xp(bo.id));
  });
});

describe("nobody else loses by it", () => {
  it("a party's won tower floor and a squad's placement pay everyone else as usual; the held player's wait", async () => {
    const { sql } = await world();
    const [ann, bo, cy] = [await player(sql, "Ann"), await player(sql, "Bo"), await player(sql, "Cy")];
    await lock(sql, ann.id);
    const reward = (userId: string, playerId: string) => ({ playerId, userId, squadId: 0, placement: 1 as const, coins: 0, crates: 2, recorded: true, playMs: 20 * MIN, moves: 20, queuedAt: T0 });
    const rec = { code: "SQUAD", createdAt: T0 - MIN, rewardQueue: [reward(ann.id, "p1"), reward(bo.id, "p2"), reward(cy.id, "p3")] };
    expect(await writeRewardQueue(sql, rec as never, true, false)).toEqual({ written: 3, refused: [], held: ["p1"], failure: null });
    // (The one-time Welcome Crate comes to everyone.)
    expect(await has(sql, ann.id)).toEqual({ welcome: 1 });
    expect(await has(sql, bo.id)).toEqual(await has(sql, cy.id));
    expect(await has(sql, bo.id)).toMatchObject({ welcome: 1, coins: expect.any(Number), xp: expect.any(Number) });
    expect((await has(sql, bo.id)).series_crate).toBeGreaterThanOrEqual(2);
  });

  it("a party's crate floor: every member's floor counts and the others get their crate; the held player's crate waits, once", async () => {
    const { sql } = await world();
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    await lock(sql, ann.id);
    const read = await preparePartyFloor(sql, [ann.id, bo.id], T0, { pool: towerPool(), seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight = { id: "f00000000000000001", startedAt: T0, lobby: "ROOMA" };
    expect(await commitPartyFloor(sql, read.prep, fight, T0, new Set())).toBe(true);
    const floor = TOWER_PARTY.crateFloors[0]!;
    const climb = Array.from({ length: floor - 1 }).reduce<ReturnType<typeof newRun>>((r) => finishFloor(r, "won", towerPool()), newRun(777, towerPool()));
    await sql.run("UPDATE tower_runs SET floor = ?, met = ?", floor, JSON.stringify({ floors: climb.floors, deck: climb.deck, decks: climb.decks }));
    const ends = () => ({ code: "ROOMA", towerQueue: [ann.id, bo.id].map((uid) => ({ fight: fight.id, end: { uid, outcome: "won" } })) }) as never;
    for (let k = 0; k < 2; k++) expect(await writeTowerEnds({ sql, paused: false, off: [] }, ends(), T0 + MIN)).toMatchObject({ failure: null });
    expect((await sql.all<{ floor: number }>("SELECT floor FROM tower_runs")).map((r) => r.floor)).toEqual([floor + 1, floor + 1]);
    expect((await has(sql, bo.id)).series_crate).toBe(1);
    expect((await has(sql, ann.id)).series_crate).toBeUndefined();
    expect(await heldRows(sql, ann.id)).toBe(1);
    await setCase(sql, ann.id, "cleared", ADMIN, "a mistake", T0 + 2 * MIN);
    await payHeldGames(sql, T0 + 3 * MIN, ALL);
    expect((await has(sql, ann.id)).series_crate).toBe(1);
  });
});
