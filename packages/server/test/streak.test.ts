import { describe, expect, it, vi } from "vitest";
import { SOLO_PAY, STREAK, XP, streakLine, xpDayStart } from "@chessroyale/core";
import { createGuest, ensureSchema, profile, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { lockerState } from "../src/locker.ts";
import { streakOwed, userStreak } from "../src/rewards.ts";
import { grantXp, type XpGame } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The day streak's prizes (Dec 3; Eric's pick "A": a crate key on day 3 and a boss crate to choose on day 7, every week; server
 * rewards.ts payStreak, xp.ts grantXp): paid by the server only, by the game that paid the daily reward, once a day per account, never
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
    expect(grants[2]?.rewards?.streak).toEqual({ days: [3], keys: 1, bossPicks: 0 });
    expect(grants[6]?.rewards?.streak).toEqual({ days: [7], keys: 0, bossPicks: 1 });
    expect(grants[9]?.rewards?.streak).toEqual({ days: [10], keys: 1, bossPicks: 0 });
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
    expect(both.filter((g) => g?.rewards?.streak).map((g) => g?.rewards?.streak)).toEqual([{ days: [7], keys: 0, bossPicks: 1 }]);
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
    expect((await grantXp(sql, ann.id, game("lobby:F:1", 7)))?.rewards?.streak).toEqual({ days: [3], keys: 1, bossPicks: 0 });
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
    expect((await grantXp(sql, again.id, game("lobby:E:1", 4)))?.rewards?.streak).toEqual({ days: [3], keys: 1, bossPicks: 0 });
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

/**
 * A day whose daily reward a game on one device's word paid (SOLO_PAY, Dec 3; docs/decisions/2026-12-03-streak-prizes-wait.md) still
 * counts, but its key or boss crate pick waits as that game's levels do: the games that earn coins pay those owed, oldest first,
 * SOLO_PAY.waitingPerGame a game beside their own, each once (its day's op). So a solo-only player, or a script posting device games,
 * keeps a streak but gets no key or pick without a checked game.
 */
describe("the day streak's prizes wait on a game on one device's word (SOLO_PAY, Dec 3)", () => {
  // (After the prizes began: STREAK.prizesFrom.)
  const T1 = Date.UTC(2026, 11, 10, 12, 0);
  const at1 = (day: number, plus = 0) => xpDayStart(T1) + day * DAY + 4 * 3_600_000 + plus;
  const device = (key: string, day: number, plus = 0): XpGame => ({ key, facts: { ms: 30 * MIN, moves: 30, won: false }, cap: "solo", soloPay: "device", signedInOnly: true, now: at1(day, plus) });
  const room = (key: string, day: number, plus = 0) => game(key, 0, { now: at1(day, plus) });
  /** What the wallet holds (device games pay no level's key or pick either: SOLO_PAY.levelsWait). */
  const held = (sql: Sql, id: string) => lockerState(sql, id).then((l) => ({ keys: l.keys, picks: l.bossPicks }));
  /** What the streak's prizes paid, from the ledger (a room game also pays waiting levels' keys). */
  const streakPaid = async (sql: Sql) => {
    const p = await prizes(sql);
    return { keys: p.filter((x) => x.kind === "keys").reduce((n, x) => n + x.n, 0), picks: p.filter((x) => x.kind === "boss_pick").reduce((n, x) => n + x.n, 0) };
  };
  const paidDays = async (sql: Sql) => [...new Set((await prizes(sql)).map((p) => p.day - Math.round((xpDayStart(T1) - xpDayStart(T0)) / DAY)))];

  it("14 days of device games only: the streak counts every day, no key or pick is paid, and each card says within how many games that earn coins it comes", async () => {
    const sql = await world();
    const bot = await signedIn(sql, "farm@example.com", T1);
    const grants = [];
    for (let d = 0; d < 14; d++) grants.push(await grantXp(sql, bot.id, device(`solo:${d}`, d)));
    expect(grants.every((g) => g?.parts.some((p) => p.label === "Daily reward"))).toBe(true);
    expect(await prizes(sql)).toEqual([]);
    // (Only #1218's first daily key, once per account: XP.firstDailyKeys.)
    expect(await held(sql, bot.id)).toEqual({ keys: XP.firstDailyKeys, picks: 0 });
    // (Owed oldest first, 2 a game: days 3 and 7 with the next game that earns coins, 10 and 14 within the next 2.)
    expect(grants[2]?.rewards?.streak).toEqual({ days: [3], keys: 1, bossPicks: 0, wait: 1 });
    expect(grants[6]?.rewards?.streak).toEqual({ days: [7], keys: 0, bossPicks: 1, wait: 1 });
    expect(grants[9]?.rewards?.streak).toEqual({ days: [10], keys: 1, bossPicks: 0, wait: 2 });
    expect(grants[13]?.rewards?.streak).toEqual({ days: [14], keys: 0, bossPicks: 1, wait: 2 });
    expect(grants[3]?.rewards?.streak).toBeUndefined();
    expect(streakLine(grants[6]?.rewards?.streak)).toBe("Day 7 of your streak: the boss crate comes with your next game that earns full coins.");
    expect(streakLine(grants[13]?.rewards?.streak)).toBe("Day 14 of your streak: the boss crate comes within your next 2 games that earn full coins.");
    // (The day's own reward card: no boss crate to choose yet.)
    expect(grants[6]?.rewards?.bossPicks).toBe(0);
    expect(await ledgerMismatches(sql, bot.id)).toEqual([]);
  });

  it("then games that earn coins pay them, the oldest 2 a game beside their own, each once; a replay pays nothing more; a device card read again tells what still waits", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com", T1);
    for (let d = 0; d < 14; d++) await grantXp(sql, ann.id, device(`solo:${d}`, d));
    // Day 15 of the streak, a room game: its own day pays nothing more; it pays days 3 and 7.
    const first = await grantXp(sql, ann.id, room("lobby:R1:1", 14));
    expect(first?.parts.some((p) => p.label === "Daily reward")).toBe(true);
    expect(first?.rewards?.streak).toEqual({ days: [3, 7], keys: 1, bossPicks: 1 });
    expect(first?.rewards?.bossPicks).toBe(0);
    expect(await streakPaid(sql)).toEqual({ keys: 1, picks: 1 });
    expect((await grantXp(sql, ann.id, room("lobby:R1:1", 14)))?.rewards).toEqual(first?.rewards);
    expect(await streakPaid(sql)).toEqual({ keys: 1, picks: 1 });
    // (Day 3's device game, read again: paid now, so none waits; day 14's: now with the next game.)
    expect((await grantXp(sql, ann.id, device("solo:2", 2)))?.rewards?.streak).toBeUndefined();
    expect((await grantXp(sql, ann.id, device("solo:13", 13)))?.rewards?.streak).toEqual({ days: [14], keys: 0, bossPicks: 1, wait: 1 });
    // A second room game that day: no daily reward, days 10 and 14. A third: nothing left.
    expect((await grantXp(sql, ann.id, room("lobby:R2:1", 14, 30 * MIN)))?.rewards?.streak).toEqual({ days: [10, 14], keys: 1, bossPicks: 1 });
    expect((await grantXp(sql, ann.id, room("lobby:R3:1", 14, 60 * MIN)))?.rewards?.streak).toBeUndefined();
    expect(await streakPaid(sql)).toEqual({ keys: 2, picks: 2 });
    expect(await paidDays(sql)).toEqual([2, 6, 9, 13]);
    expect(SOLO_PAY.waitingPerGame).toBe(2);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a device game on day 7's morning and a room game that evening: the room game pays day 7's boss crate; the day's daily reward stays the device game's", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com", T1);
    for (let d = 0; d < 6; d++) await grantXp(sql, ann.id, room(`lobby:D${d}:1`, d));
    expect(await paidDays(sql)).toEqual([2]);
    const morning = await grantXp(sql, ann.id, device("solo:am", 6));
    expect(morning?.rewards?.streak).toEqual({ days: [7], keys: 0, bossPicks: 1, wait: 1 });
    const evening = await grantXp(sql, ann.id, room("lobby:PM:1", 6, 10 * 3_600_000));
    expect(evening?.parts.some((p) => p.label === "Daily reward")).toBe(false);
    expect(evening?.rewards?.streak).toEqual({ days: [7], keys: 0, bossPicks: 1 });
    expect(await streakPaid(sql)).toEqual({ keys: 1, picks: 1 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("7 days of games on a device's word (device, a Boss Battle party, a raid of one): a 7-day streak, no streak rows, days 3 and 7 owed; one room game then pays those 2", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com", T1);
    const kinds: XpGame["soloPay"][] = ["device", "device", "party", "device", "device", "device", "alone"];
    const grants = [];
    for (let d = 0; d < 7; d++) {
      const kind = kinds[d]!;
      grants.push(await grantXp(sql, ann.id, kind === "device" ? device(`solo:${d}`, d) : { ...room(`lobby:P${d}:1`, d), soloPay: kind }));
    }
    expect((await userStreak(sql, ann.id, at1(6, MIN))).days).toBe(7);
    expect(await prizes(sql)).toEqual([]);
    expect(await held(sql, ann.id)).toEqual({ keys: XP.firstDailyKeys, picks: 0 });
    expect(grants[2]?.rewards?.streak).toEqual({ days: [3], keys: 1, bossPicks: 0, wait: 1 });
    expect(grants[6]?.rewards?.streak).toEqual({ days: [7], keys: 0, bossPicks: 1, wait: 1 });
    // (Day 8, a room game that earns coins: those 2, no more.)
    const paid = await grantXp(sql, ann.id, room("lobby:R8:1", 7));
    expect(paid?.rewards?.streak).toEqual({ days: [3, 7], keys: 1, bossPicks: 1 });
    expect(await streakPaid(sql)).toEqual({ keys: 1, picks: 1 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("S1 (the review of #1221): a result written late, after the next day's game took its day of the streak, keeps the streak but pays no second prize", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com", T1);
    for (let d = 0; d < 6; d++) await grantXp(sql, ann.id, room(`lobby:D${d}:1`, d));
    // Day 6's room ended just before 08:00 UTC and its write failed; day 7's duel is granted first: day 6 forgiven, day 7 its 7th, a pick.
    expect((await grantXp(sql, ann.id, room("duel:SEVEN", 7)))?.rewards?.streak).toEqual({ days: [7], keys: 0, bossPicks: 1 });
    // The retry writes day 6 (its XP day: the game's own time): the daily reward, no second "day 7" pick, now or at a later game.
    const late = await grantXp(sql, ann.id, room("lobby:LATE:1", 6, 3 * 3_600_000 + 59 * MIN));
    expect(late?.parts.some((p) => p.label === "Daily reward")).toBe(true);
    expect(late?.rewards?.streak).toBeUndefined();
    expect((await grantXp(sql, ann.id, room("lobby:D8:1", 8)))?.rewards?.streak).toBeUndefined();
    expect(await paidDays(sql)).toEqual([2, 7]);
    expect(await streakPaid(sql)).toEqual({ keys: 1, picks: 1 });
    // (The streak counts day 6 now: 9 days on day 8.)
    expect((await userStreak(sql, ann.id, at1(8, MIN))).days).toBe(9);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("only days since the prizes began (STREAK.prizesFrom) can owe one: the streak counts older days, but they paid no prize", () => {
    const week = (from: number) => Array.from({ length: 7 }, (_, i) => xpDayStart(from) + i * DAY);
    expect(streakOwed(week(STREAK.prizesFrom - 7 * DAY), new Set())).toEqual([]);
    const after = week(STREAK.prizesFrom);
    expect(streakOwed(after, new Set()).map((o) => [o.day, o.keys, o.bossPicks])).toEqual([
      [3, 1, 0],
      [7, 0, 1],
    ]);
    expect(streakOwed(after, new Set([after[2]!])).map((o) => o.day)).toEqual([7]);
    // (A streak begun before: its day 7 falls after, and is owed.)
    expect(streakOwed([...week(STREAK.prizesFrom - 4 * DAY)], new Set()).map((o) => o.day)).toEqual([7]);
  });
});
