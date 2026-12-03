import { describe, expect, it, vi } from "vitest";
import { STREAK, XP, xpDayStart } from "@chessroyale/core";
import { createGuest, ensureSchema, profile, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { grantXp, type XpGame } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The day streak's prizes (Dec 3; Eric's pick "A": a crate key on day 3 and a boss crate to choose on day 7, every week; server
 * rewards.ts streakOp, xp.ts grantXp): paid by the server only, with the daily reward and only with it, once a day per account, never
 * again on a replay, a second game, two games at once or a retry on another day; an account deleted and made again starts at day 1.
 */
const T0 = Date.UTC(2026, 10, 9, 12, 0);
const MIN = 60_000;
const DAY = 86_400_000;
const at = (day: number, plus = 0) => xpDayStart(T0) + day * DAY + 4 * 3_600_000 + plus;

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return sql;
}
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
/** A counted game of the daily reward's 15 moves on XP day `day`. */
const game = (key: string, day: number, over: Partial<XpGame> = {}): XpGame => ({ key, facts: { ms: 12 * MIN, moves: 20, won: false }, signedInOnly: true, now: at(day), ...over });
/** The streak prizes in the ledger: their days (op keys' XP days, as day numbers from T0's) and what they paid. */
async function prizes(sql: Sql) {
  const rows = await sql.all<{ op_id: string; asset_kind: string; delta: number }>("SELECT op_id, asset_kind, delta FROM ledger WHERE reason = 'streak' ORDER BY created_at, leg");
  return rows.map((r) => ({ day: Math.round((Number(r.op_id.split(":")[1]) - xpDayStart(T0)) / DAY), kind: r.asset_kind, n: r.delta }));
}

describe("the day streak's prizes (Dec 3, Eric's pick A): paid by the server, with the daily reward, once a day", () => {
  it("a key on day 3 and a boss crate pick on day 7 of every week: 14 days in a row pay each twice, and the result says which day", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const grants = [];
    for (let d = 0; d < 14; d++) grants.push(await grantXp(sql, ann.id, game(`lobby:D${d}:1`, d)));
    expect(await prizes(sql)).toEqual([
      { day: 2, kind: "keys", n: 1 },
      { day: 6, kind: "boss_pick", n: 1 },
      { day: 9, kind: "keys", n: 1 },
      { day: 13, kind: "boss_pick", n: 1 },
    ]);
    expect(grants[2]?.rewards?.streak).toEqual({ day: 3, keys: 1, bossPicks: 0 });
    expect(grants[6]?.rewards?.streak).toEqual({ day: 7, keys: 0, bossPicks: 1 });
    expect(grants[9]?.rewards?.streak).toEqual({ day: 10, keys: 1, bossPicks: 0 });
    expect(grants[3]?.rewards?.streak).toBeUndefined();
    // (Every day paid the daily reward as before.)
    expect(grants.every((g) => g?.parts.some((p) => p.label === "Daily reward" && p.xp === XP.dailyBonus))).toBe(true);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    expect(STREAK.prizes).toEqual({ 3: { keys: 1 }, 7: { bossPicks: 1 } });
  });

  it("once: a replay of day 3's game, a second game that day and a retry of it on day 4 pay no second key; day 4 pays nothing extra", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let d = 0; d < 2; d++) await grantXp(sql, ann.id, game(`lobby:D${d}:1`, d));
    const first = await grantXp(sql, ann.id, game("lobby:D2:1", 2));
    const replay = await grantXp(sql, ann.id, game("lobby:D2:1", 2));
    expect(replay?.rewards).toEqual(first?.rewards);
    const second = await grantXp(sql, ann.id, game("lobby:D2:2", 2, { now: at(2, 60 * MIN) }));
    expect(second?.rewards?.streak).toBeUndefined();
    // (The paying game granted again on the next XP day: its daily reward was paid, so nothing again; the day's own game pays day 4.)
    await grantXp(sql, ann.id, game("lobby:D2:1", 3));
    const day4 = await grantXp(sql, ann.id, game("lobby:D3:1", 3));
    expect(day4?.parts.some((p) => p.label === "Daily reward")).toBe(true);
    expect(day4?.rewards?.streak).toBeUndefined();
    expect(await prizes(sql)).toEqual([{ day: 2, kind: "keys", n: 1 }]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("two games at once on day 7 (two rooms): one daily reward and one boss crate pick", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let d = 0; d < 6; d++) await grantXp(sql, ann.id, game(`lobby:D${d}:1`, d));
    const both = await Promise.all(["lobby:AAAAA:1", "squads:BBBBB:1", "duel:CCCCC"].map((k) => grantXp(sql, ann.id, game(k, 6))));
    expect(both.filter((g) => g?.rewards?.streak).map((g) => g?.rewards?.streak)).toEqual([{ day: 7, keys: 0, bossPicks: 1 }]);
    expect((await prizes(sql)).filter((p) => p.kind === "boss_pick")).toEqual([{ day: 6, kind: "boss_pick", n: 1 }]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a game short of the daily reward (14 moves) pays no prize; one missed day is forgiven, two in a row start again at day 1", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (Days 0 and 1 played, day 2 missed, day 3 a game of 14 moves (no daily reward), day 4 played: the streak's day 3, its key.)
    await grantXp(sql, ann.id, game("lobby:A:1", 0));
    await grantXp(sql, ann.id, game("lobby:B:1", 1));
    await grantXp(sql, ann.id, game("lobby:C:1", 3, { facts: { ms: 12 * MIN, moves: 14, won: false } }));
    expect(await prizes(sql)).toEqual([]);
    // (Day 3's short game was a second missed day in a row: the streak starts again on day 4, and day 6 is its day 3.)
    expect((await grantXp(sql, ann.id, game("lobby:D:1", 4)))?.rewards?.streak).toBeUndefined();
    await grantXp(sql, ann.id, game("lobby:E:1", 5));
    expect(await prizes(sql)).toEqual([]);
    // (Day 6 missed and forgiven: day 7 is the streak's day 3.)
    expect((await grantXp(sql, ann.id, game("lobby:F:1", 7)))?.rewards?.streak).toEqual({ day: 3, keys: 1, bossPicks: 0 });
    // (Long ago by the real clock: no streak today, and the longest was 3, days 4, 5 and 7 with 6 forgiven.)
    expect((await profile(sql, ann)).streak).toMatchObject({ days: 0, best: 3 });
  });

  it("an account deleted and made again with the same email starts at day 1: no key on its 3rd day overall", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await grantXp(sql, ann.id, game("lobby:A:1", 0));
    await grantXp(sql, ann.id, game("lobby:B:1", 1));
    await deleteAccount(sql, ann, at(1, MIN));
    const again = await signedIn(sql, "ann@example.com", at(2));
    expect(again.id).not.toBe(ann.id);
    expect((await grantXp(sql, again.id, game("lobby:C:1", 2)))?.rewards?.streak).toBeUndefined();
    await grantXp(sql, again.id, game("lobby:D:1", 3));
    expect((await grantXp(sql, again.id, game("lobby:E:1", 4)))?.rewards?.streak).toEqual({ day: 3, keys: 1, bossPicks: 0 });
    expect(await prizes(sql)).toEqual([{ day: 4, kind: "keys", n: 1 }]);
  });

  it("GET /api/me's profile sends the streak: today's count, today's place in the week and the longest", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const now = Date.now();
    const day = Math.round((xpDayStart(now) - xpDayStart(T0)) / DAY);
    for (const d of [day - 6, day - 5, day - 4, day - 2, day - 1]) await grantXp(sql, ann.id, game(`lobby:N${d}:1`, d));
    expect((await profile(sql, ann)).streak).toMatchObject({ days: 5, today: false, savedYesterday: false, todayCell: 6, played: 5, best: 5 });
  });
});
