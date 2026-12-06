import { describe, expect, it, vi } from "vitest";
import { SOLO_PAY, XP, bossCrateOf, isPickableBossCrate, itemChance, levelOf, pickableBossCrates, waitLine, xpDayStart, type XpGrant } from "@chessroyale/core";
import { START_FEN, applyMove, type SoloLog } from "@chessroyale/chess";
import { createGuest, createSession, ensureSchema, recordResult, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { openBossCrate } from "../src/boss-tokens.ts";
import { applyOp, leg, ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { lockerState, openCrate } from "../src/locker.ts";
import { NO_PICK, levelOwed, paidLevels, pickBossCrate } from "../src/rewards.ts";
import { gameXpOf, grantXp, setTestXp, xpOf, type XpGame } from "../src/xp.ts";
import { memoryDb, stockCrates } from "./memory-db.ts";
import { soloLog } from "./solo-log.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * XP phase 2 (Eric, Nov 9: "go with phase two"; server/rewards.ts, xp.ts; docs/decisions/2026-11-09-xp-phase2-*.md): the daily
 * reward once an XP day, every 2nd level's crates and key once (several at once too; levels of 500 since Nov 20, and the levels of
 * 1,000 paid before never paid again), every 20th level's boss crate picked once, a series
 * crate's open taking a key (refused without), the kill switch PAUSE_REWARDS, the old crates' turn into Winter Crates, and the new
 * rows through a guest's merge, the download and deleting the account.
 */
const T0 = Date.UTC(2026, 10, 9, 12, 0);
const MIN = 60_000;
const DAY = 86_400_000;

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, db, d1 };
}
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
/** A counted game: 12 minutes and `moves` of your own moves (the daily reward needs 15). */
const game = (key: string, moves = 20, over: Partial<XpGame> = {}): XpGame => ({ key, facts: { ms: 12 * MIN + 30_000, moves, won: false }, signedInOnly: true, now: T0, ...over });
const holdings = (sql: Sql, id: string) => lockerState(sql, id).then((l) => ({ crates: l.seriesCrates, keys: l.keys, picks: l.bossPicks }));

describe("the daily reward: XP.dailyBonus XP and XP.dailyCrates Winter Crates for the XP day's first counted game of 15 moves", () => {
  it("once a day: a short game first doesn't take it, the 15-move game does, the next game today doesn't, tomorrow's does", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (14 moves: XP, no daily reward.)
    expect((await grantXp(sql, ann.id, game("lobby:AAAAA:1", 14)))?.parts).toEqual([{ label: "12 min", xp: 120 }]);
    const first = await grantXp(sql, ann.id, game("lobby:BBBBB:1"));
    expect(first?.parts).toEqual([
      { label: "12 min", xp: 120 },
      { label: "Daily reward", xp: XP.dailyBonus },
    ]);
    // (A new account's first daily crate comes with its key, Dec 3: XP.firstDailyKeys.)
    expect(first?.rewards).toEqual({ crate: "winter-1", daily: XP.dailyCrates, dailyKeys: XP.firstDailyKeys, crates: 0, keys: 0, bossPicks: 0, levels: [] });
    expect(first).toMatchObject({ before: 120, after: 120 + 120 + XP.dailyBonus });
    // The next game today: its own XP only, no daily reward (its 560 XP reach level 2: that level's crate and key, Nov 20's levels).
    const second = await grantXp(sql, ann.id, game("lobby:CCCCC:1", 20, { now: T0 + 60 * MIN }));
    expect([second?.parts, second?.rewards]).toEqual([[{ label: "12 min", xp: 120 }], { crate: "winter-1", daily: 0, crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0, levels: [2] }]);
    // A replay of the paying game: the same parts and rewards, nothing more.
    const again = await grantXp(sql, ann.id, game("lobby:BBBBB:1"));
    expect([again?.parts, again?.rewards]).toEqual([first?.parts, first?.rewards]);
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 1 + XP.levelCrates }, keys: XP.levelKeys + XP.firstDailyKeys, picks: 0 });
    // The next XP day (08:00 UTC): again, its crate without a key (only the first daily has one).
    const tomorrow = await grantXp(sql, ann.id, game("lobby:DDDDD:1", 20, { now: xpDayStart(T0) + DAY }));
    expect(tomorrow?.parts.at(-1)).toEqual({ label: "Daily reward", xp: XP.dailyBonus });
    expect(tomorrow?.rewards).toMatchObject({ daily: XP.dailyCrates, keys: 0 });
    expect(tomorrow?.rewards?.dailyKeys).toBeUndefined();
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 2 + XP.levelCrates }, keys: XP.levelKeys + XP.firstDailyKeys, picks: 0 });
    expect(await xpOf(sql, ann.id)).toBe(120 * 4 + 2 * XP.dailyBonus);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("two games at once (two rooms): the day's reward is paid once, to one of them", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const both = await Promise.all(["lobby:AAAAA:1", "squads:BBBBB:1", "duel:CCCCC"].map((k) => grantXp(sql, ann.id, game(k))));
    expect(both.filter((g) => g?.parts.some((p) => p.label === "Daily reward")).length).toBe(1);
    expect(both.filter((g) => g?.rewards?.daily).length).toBe(1);
    expect(both.filter((g) => g?.rewards?.dailyKeys).map((g) => g?.rewards?.daily)).toEqual([XP.dailyCrates]);
    // (Their 560 XP reach level 2: its crate and key, once; and the first daily's key, once.)
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 1 + XP.levelCrates }, keys: XP.levelKeys + XP.firstDailyKeys, picks: 0 });
    expect(await xpOf(sql, ann.id)).toBe(3 * 120 + XP.dailyBonus);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("solo: also XP.dailySoloMinMinutes of the server's own time; a game with no XP (a test, left, a guest) never pays it", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const quick = await grantXp(sql, ann.id, { ...game("solo:a"), cap: "solo", facts: { ms: 2 * MIN, moves: 40, won: false } });
    expect(quick?.rewards).toBeUndefined();
    expect((await grantXp(sql, ann.id, { ...game("lobby:AAAAA:1"), facts: { ms: 20 * MIN, moves: 40, won: false, test: true } }))?.none).toBe("test");
    expect((await grantXp(sql, ann.id, { ...game("lobby:BBBBB:1"), facts: { ms: 20 * MIN, moves: 40, won: false, abandoned: true } }))?.none).toBe("left");
    const guest = (await createGuest(sql, T0, "Guest")).user;
    expect((await grantXp(sql, guest.id, game("lobby:CCCCC:1")))?.none).toBe("guest");
    expect((await holdings(sql, guest.id)).crates).toEqual({});
    const timed = await grantXp(sql, ann.id, { ...game("solo:b"), cap: "solo", facts: { ms: XP.dailySoloMinMinutes * MIN, moves: 40, won: false } });
    expect(timed?.rewards?.daily).toBe(XP.dailyCrates);
  });

  it("a new account's first daily crate comes with XP.firstDailyKeys keys (Dec 3), once ever; an account with a daily reward before gets none", async () => {
    expect(XP.firstDailyKeys).toBe(1);
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const first = await grantXp(sql, ann.id, game("lobby:AAAAA:1"));
    expect(first?.rewards).toMatchObject({ daily: XP.dailyCrates, dailyKeys: XP.firstDailyKeys, keys: 0 });
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": XP.dailyCrates }, keys: XP.firstDailyKeys, picks: 0 });
    // A replay of that game: the same rewards, nothing more; the next day's daily: a crate, no key.
    expect((await grantXp(sql, ann.id, game("lobby:AAAAA:1")))?.rewards).toEqual(first?.rewards);
    await setTestXp(sql, ann.id, 0, T0 + DAY);
    const next = await grantXp(sql, ann.id, game("lobby:BBBBB:1", 20, { now: xpDayStart(T0) + DAY }));
    expect(next?.rewards).toMatchObject({ daily: XP.dailyCrates, keys: 0 });
    expect(next?.rewards?.dailyKeys).toBeUndefined();
    expect((await holdings(sql, ann.id)).keys).toBe(XP.firstDailyKeys);
    const account = (await ledgerAccount(sql, ann.id))!.account;
    expect(db.prepare("SELECT op_id, delta, source_id FROM ledger WHERE reason = 'daily-key'").all()).toEqual([{ op_id: `dailykey:${account}`, delta: XP.firstDailyKeys, source_id: "lobby:AAAAA:1" }]);
    // An account whose daily rewards began before Dec 3 (a daily crate in its ledger already): its next daily has no key.
    const bo = await signedIn(sql, "bo@example.com");
    const boMe = (await ledgerAccount(sql, bo.id))!;
    await applyOp(sql, boMe, { id: `daily:1:${boMe.account}`, reason: "daily", now: T0 - 3 * DAY, legs: [leg.seriesCrates(bo.id, "winter-1", 1, "lobby:OLD:1")] });
    const later = await grantXp(sql, bo.id, game("lobby:CCCCC:1"));
    expect(later?.rewards).toMatchObject({ daily: XP.dailyCrates, keys: 0 });
    expect(later?.rewards?.dailyKeys).toBeUndefined();
    expect(await holdings(sql, bo.id)).toEqual({ crates: { "winter-1": 2 }, keys: 0, picks: 0 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    expect(await ledgerMismatches(sql, bo.id)).toEqual([]);
  });

  it("kept on the result row: the result screen's GET /api/xp answers the parts and the rewards", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const xp = await grantXp(sql, ann.id, game("lobby:QWERT:1"));
    await recordResult(sql, ann.id, { mode: "crowd", online: true, placement: 1, players: 100, lobby: "QWERT", xp }, T0 + 1);
    expect(await gameXpOf(sql, ann.id, "QWERT", T0 + 2)).toEqual(xp);
  });
});

describe("level rewards: XP.levelCrates Winter Crates and XP.levelKeys keys every 2nd level; every 20th also a boss crate to pick", () => {
  it("a level-up pays its level once; a replay answers the same; the next game in the same level pays nothing; an odd level pays nothing", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (The levels below 2 were never reached: nothing owed.)
    await setTestXp(sql, ann.id, 450, T0);
    const up = await grantXp(sql, ann.id, game("lobby:AAAAA:1", 14));
    expect(up).toMatchObject({ levelBefore: 1, levelAfter: 2, rewards: { crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0, levels: [2], daily: 0 } });
    expect((await grantXp(sql, ann.id, game("lobby:AAAAA:1", 14)))?.rewards).toEqual(up?.rewards);
    expect((await grantXp(sql, ann.id, game("lobby:BBBBB:1", 14)))?.rewards).toBeUndefined();
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": XP.levelCrates }, keys: XP.levelKeys, picks: 0 });
    // (Level 3: the level-up, no rewards (Nov 20: every 2nd level pays). Level 4: its crate and key.)
    await setTestXp(sql, ann.id, 950, T0);
    const three = await grantXp(sql, ann.id, game("lobby:CCCCC:1", 14));
    expect([three?.levelBefore, three?.levelAfter, three?.rewards]).toEqual([2, 3, undefined]);
    await setTestXp(sql, ann.id, 1_450, T0);
    expect(await grantXp(sql, ann.id, game("lobby:DDDDD:1", 14))).toMatchObject({ levelBefore: 3, levelAfter: 4, rewards: { crates: XP.levelCrates, keys: XP.levelKeys, levels: [4] } });
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 2 * XP.levelCrates }, keys: 2 * XP.levelKeys, picks: 0 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("levels from before a game (a test switch's jump, or a device's games: SOLO_PAY): it pays the level it reaches and SOLO_PAY.waitingPerGame more a game, lowest first; each once, the 20th's boss crate pick too", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (Until the review of #1204's S2, Dec 3, the one game paid all ten, 2 to 20.)
    expect(SOLO_PAY.waitingPerGame).toBe(2);
    await setTestXp(sql, ann.id, 9_400, T0);
    // Level 19, then +120: level 20 (its pick too) and the two lowest owed, 2 and 4.
    const g = await grantXp(sql, ann.id, game("lobby:AAAAA:1", 14));
    expect(g?.rewards).toEqual({ crate: "winter-1", daily: 0, crates: 3 * XP.levelCrates, keys: 3 * XP.levelKeys, bossPicks: 1, levels: [2, 4, 20] });
    // The rest, two a game (no level reached: 9,520 to 10,000 XP); then none.
    const rest: number[][] = [];
    for (const k of ["B", "C", "D", "E", "F"]) rest.push((await grantXp(sql, ann.id, game(`lobby:${k.repeat(5)}:1`, 14)))?.rewards?.levels ?? []);
    expect(rest).toEqual([[6, 8], [10, 12], [14, 16], [18], []]);
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 10 * XP.levelCrates }, keys: 10 * XP.levelKeys, picks: 1 });
    // Down and up again (the test switch): never paid twice.
    await setTestXp(sql, ann.id, 0, T0);
    await setTestXp(sql, ann.id, 9_850, T0);
    expect((await grantXp(sql, ann.id, game("lobby:GGGGG:1", 14)))?.rewards).toBeUndefined();
    expect((await holdings(sql, ann.id)).picks).toBe(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("at most SOLO_PAY.waitingPerGame levels from before a game, the rest at the next ones; two games at once pay each level once", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await setTestXp(sql, ann.id, 40_000, T0);
    const both = await Promise.all([grantXp(sql, ann.id, game("lobby:AAAAA:1", 14)), grantXp(sql, ann.id, game("lobby:BBBBB:1", 14))]);
    const paid = both.flatMap((g) => g?.rewards?.levels ?? []);
    expect(new Set(paid).size).toBe(paid.length);
    // (Until the review of #1204's S2, Dec 3, XP.levelsPerGame (20) a game: the next game paid the rest.)
    // (Each from 40,000 XP again (the test switch): level 81, none reached.)
    const games: number[][] = [];
    for (let i = 0; i < 20; i++) {
      await setTestXp(sql, ann.id, 40_000, T0);
      games.push((await grantXp(sql, ann.id, game(`lobby:C${String(i).padStart(4, "0")}:1`, 14)))?.rewards?.levels ?? []);
    }
    const all = [...paid, ...games.flat()].sort((a, b) => a - b);
    // (Level 81. Every 2nd level from 2 to 80, the 20th, 40th, 60th and 80th with a pick: the same as levels of 1,000.)
    expect(all).toEqual(Array.from({ length: 40 }, (_, i) => 2 * (i + 1)));
    expect([...both.map((g) => g?.rewards?.levels ?? []), ...games].every((l) => l.length <= SOLO_PAY.waitingPerGame)).toBe(true);
    expect(games.at(-1)).toEqual([]);
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 40 * XP.levelCrates }, keys: 40 * XP.levelKeys, picks: 4 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the daily reward's XP can be the level-up's: both in one game's rewards", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await setTestXp(sql, ann.id, 350, T0);
    const g = await grantXp(sql, ann.id, game("lobby:AAAAA:1"));
    expect(g).toMatchObject({ before: 350, after: 350 + 120 + XP.dailyBonus, levelAfter: 2 });
    expect(g?.rewards).toEqual({ crate: "winter-1", daily: XP.dailyCrates, dailyKeys: XP.firstDailyKeys, crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0, levels: [2] });
  });
});

describe("a level's boss crate: picked among the live bosses, once a pick", () => {
  it("refused without a pick; picked once per request (a retry, and twice at once); only a live boss's; then it opens as a boss crate", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const babur = bossCrateOf("tiger")!;
    expect(pickableBossCrates().map((c) => c.id)).toContain(babur.id);
    // (A boss in the game for admins first, Timber: not one to pick.)
    expect(isPickableBossCrate(bossCrateOf("timber")!.id)).toBe(false);
    expect(await pickBossCrate(sql, ann.id, babur.id, "pick-request-1", T0)).toEqual({ ok: false, message: NO_PICK });
    // (From level 19, a game that reaches 20: its pick. Since Dec 3 a game pays the level it reaches and only 2 from before it.)
    await setTestXp(sql, ann.id, 9_400, T0);
    await grantXp(sql, ann.id, game("lobby:AAAAA:1", 14));
    expect((await holdings(sql, ann.id)).picks).toBe(1);
    expect(await pickBossCrate(sql, ann.id, bossCrateOf("timber")!.id, "pick-request-2", T0)).toEqual({ ok: false, message: "No such crate." });
    const picks = await Promise.all([1, 2, 3].map(() => pickBossCrate(sql, ann.id, babur.id, "pick-request-3", T0)));
    expect(picks).toEqual([1, 2, 3].map(() => ({ ok: true, crate: babur.id })));
    const after = await lockerState(sql, ann.id);
    expect([after.bossPicks, after.bossCrates]).toEqual([0, { [babur.id]: 1 }]);
    expect(await pickBossCrate(sql, ann.id, babur.id, "pick-request-4", T0)).toEqual({ ok: false, message: NO_PICK });
    // Opened as any boss crate: no token, no key.
    const opened = await openBossCrate(sql, ann.id, babur.id, T0 + 1);
    expect(itemChance(babur, opened.ok ? opened.item.def : "")).toBeGreaterThan(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("through the API: POST /api/locker/pick answers the crate and the locker", async () => {
    const { sql, d1 } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    const call = async (path: string, body: unknown) => {
      const res = (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), { DB: d1 } as never))!;
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    };
    const folio = bossCrateOf("folio")!;
    expect(await call("/api/locker/pick", { crate: folio.id, request: "pick-request-1" })).toEqual({ status: 400, body: { message: NO_PICK } });
    const me = (await ledgerAccount(sql, ann.id))!;
    await applyOp(sql, me, { id: "test-pick", reason: "test", now: T0, legs: [leg.bossPicks(ann.id, 1)] });
    const r = await call("/api/locker/pick", { crate: folio.id, request: "pick-request-2" });
    expect([r.status, r.body.crate, (r.body.locker as { bossCrates: unknown }).bossCrates, (r.body.locker as { bossPicks: number }).bossPicks]).toEqual([200, folio.id, { [folio.id]: 1 }, 0]);
  });
});

describe("crates need keys (Nov 9: for everyone)", () => {
  it("an open takes the crate and a key, once; refused without either; two at once with one key open one", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    expect((await openCrate(sql, ann.id, "winter-1", {}, T0)).ok).toBe(false);
    // A new account's first daily crate comes with its key (Dec 3): it opens.
    await setTestXp(sql, ann.id, 0, T0);
    await grantXp(sql, ann.id, game("lobby:AAAAA:1"));
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 1 }, keys: XP.firstDailyKeys, picks: 0 });
    expect((await openCrate(sql, ann.id, "winter-1", {}, T0, false, "open-request-0")).ok).toBe(true);
    // The next day's crate and no key: refused, the crate stays. (Its XP kept under level 2, so no level's key.)
    await setTestXp(sql, ann.id, 0, T0 + DAY);
    await grantXp(sql, ann.id, game("lobby:ZZZZZ:1", 20, { now: xpDayStart(T0) + DAY }));
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 1 }, keys: 0, picks: 0 });
    expect(await openCrate(sql, ann.id, "winter-1", {}, T0)).toEqual({ ok: false, message: "You need a Winter Crate and a crate key to open it." });
    // A key and the wrong series: refused.
    await stockCrates(sql, ann.id, "beta-001", 0);
    const me = (await ledgerAccount(sql, ann.id))!;
    await applyOp(sql, me, { id: "test-key", reason: "test", now: T0, legs: [leg.keys(ann.id, 1)] });
    expect((await openCrate(sql, ann.id, "beta-001", {}, T0)).ok).toBe(false);
    // Both: two opens at once, one key: one item.
    const both = await Promise.all([openCrate(sql, ann.id, "winter-1", {}, T0, false, "open-request-1"), openCrate(sql, ann.id, "winter-1", {}, T0, false, "open-request-2")]);
    expect(both.filter((o) => o.ok).length).toBe(1);
    expect(await holdings(sql, ann.id)).toEqual({ crates: {}, keys: 0, picks: 0 });
    expect((await lockerState(sql, ann.id)).items).toHaveLength(2);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("old crates (the wallet's count, before Nov 9) become Winter Crates as the locker is read, once", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const me = (await ledgerAccount(sql, ann.id))!;
    await applyOp(sql, me, { id: "old-reward", reason: "reward", now: T0, legs: [leg.crates(ann.id, 3)] });
    const reads = await Promise.all([lockerState(sql, ann.id), lockerState(sql, ann.id)]);
    expect(reads.at(-1)?.seriesCrates).toEqual({ "winter-1": 3 });
    expect((await lockerState(sql, ann.id)).crates).toBe(3);
    expect((await sql.first<{ crates: number }>("SELECT crates FROM wallets WHERE user_id = ?", ann.id))?.crates).toBe(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("PAUSE_REWARDS (Nov 9): nothing granted while it's on; owed levels and the day's reward come after", () => {
  it("a paused game: \"paused\", no XP, no crate, no key; after it, the next game pays the day's reward and the levels", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await setTestXp(sql, ann.id, 490, T0);
    const paused = await grantXp(sql, ann.id, game("lobby:AAAAA:1", 20, { paused: true }));
    expect(paused).toEqual({ before: 490, after: 490, levelBefore: 1, levelAfter: 1, parts: [], none: "paused" });
    expect(await holdings(sql, ann.id)).toEqual({ crates: {}, keys: 0, picks: 0 });
    const on = await grantXp(sql, ann.id, game("lobby:BBBBB:1"));
    expect(on?.rewards).toEqual({ crate: "winter-1", daily: XP.dailyCrates, dailyKeys: XP.firstDailyKeys, crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0, levels: [2] });
  });

  it("through the API: a solo result while PAUSE_REWARDS is on answers \"paused\"", async () => {
    const { sql, d1 } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const cookie = `hc_session=${await createSession(sql, ann.id, Date.now())}`;
    const env = { DB: d1, PAUSE_REWARDS: "1" };
    const post = async (path: string, body: unknown) =>
      (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), env as never))!.json()) as Record<string, unknown>;
    const { game: id } = (await post("/api/xp/solo/start", { mode: "boss" })) as { game: string };
    await sql.run("UPDATE solo_games SET started_at = started_at - ? WHERE user_id = ?", 20 * MIN, ann.id);
    const r = await post("/api/results", { placement: 1, players: 1, mode: "boss", game: id, moves: 30, won: true, log: soloLog(30, "boss", true) });
    expect((r.xp as { none: string }).none).toBe("paused");
    expect(await xpOf(sql, ann.id)).toBe(0);
  });
});

describe("solo pays nothing on the device's word alone (Dec 3, the money review's probe 1; SOLO_CHECK)", () => {
  /** An account signed in through the API, and its posts (the start's time moved back in place of waiting). */
  async function bot(email: string) {
    const { sql, d1 } = await world();
    const me = await signedIn(sql, email, Date.now());
    const cookie = `hc_session=${await createSession(sql, me.id, Date.now())}`;
    const post = async (path: string, body: unknown) =>
      (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), { DB: d1 } as never))!.json()) as Record<string, unknown>;
    const played = async (minutes: number, start: object, result: object) => {
      const { game } = (await post("/api/xp/solo/start", start)) as { game: string };
      await sql.run("UPDATE solo_games SET started_at = started_at - ? WHERE user_id = ?", minutes * MIN, me.id);
      return (await post("/api/results", { placement: 1, players: 1, mode: "boss", game, moves: 30, won: true, teamWon: true, ...result })) as { xp: { none?: string; parts: { label: string }[] } | null };
    };
    const got = async () => {
      const locker = await lockerState(sql, me.id);
      const wallet = await sql.first<{ coins: number; xp: number }>("SELECT coins, xp FROM wallets WHERE user_id = ?", me.id);
      return { coins: wallet?.coins ?? 0, xp: wallet?.xp ?? 0, crates: locker.crates, keys: locker.keys };
    };
    return { sql, me, post, played, got };
  }

  it("probe 1 (the money review, Dec 3; SOLO_PAY, Eric's option 2; Dec 5: up to 30 coins a day): the tests' own game posted all day, as a script would: XP, the daily crate and quests as ever; the day's 30 coins and no more, no bonus, boost, boss token, level crate or key; the levels it reached wait, and the next game that earns full coins pays them once", async () => {
    const b = await bot("farm@example.com");
    // (A coin boost running: a device game spends none of its minutes.)
    const acct = (await ledgerAccount(b.sql, b.me.id))!;
    await applyOp(b.sql, acct, { id: `boost-test:${acct.account}`, reason: "test", now: Date.now(), legs: [leg.boostMinutes(b.me.id, 120)] });
    const waited: number[] = [];
    for (let i = 0; i < 8; i++) {
      // The boss battle's own start and finish too (its token's path), 6 minutes apart by the server's clock: counted, no token.
      const { battle } = (await b.post("/api/boss/solo/start", {})) as { battle: string };
      await b.sql.run("UPDATE solo_battles SET started_at = started_at - ? WHERE user_id = ?", 6 * MIN, b.me.id);
      expect(await b.post("/api/boss/solo/finish", { battle, log: soloLog(30, "boss", true) })).toEqual({ counted: true, token: null });
      const r = (await b.played(30, { mode: "boss" }, { log: soloLog(30, "boss", true) })).xp as XpGrant | null;
      // (The first 30-minute game pays the day's 30 (54 by its minutes, held to 30); every one after, none: the day's are earned (and,
      // past the day's 120 solo minutes, XP's limit says why).)
      expect(r?.coins).toMatchObject({ play: i ? 0 : SOLO_PAY.coinsPerDay, bonus: 0, parts: [], step: null, today: { solo: SOLO_PAY.coinsPerDay }, soloPay: "device" });
      waited.push(...(r?.rewards?.wait?.levels ?? []));
    }
    const got = await b.got();
    // XP as before: the day's 120 solo minutes, 5 wins and the daily reward (and any quest the games finished).
    expect(got.xp).toBeGreaterThanOrEqual(XP.soloMinutesPerDay * XP.perMinute + XP.soloWinsPerDay * XP.win + XP.dailyBonus);
    expect(got.coins).toBe(SOLO_PAY.coinsPerDay);
    // Nothing more a script could farm went in: the day's 30 as one "play-solo" op; no play coins, bonus, boost, boss token, level
    // reward or Crate Bonus.
    expect(await b.sql.all("SELECT reason, COUNT(*) AS n, SUM(delta) AS sum FROM ledger WHERE reason IN ('play', 'play-solo', 'play-bonus', 'coin-boost', 'drop', 'level', 'crate-bonus') GROUP BY reason")).toEqual([
      { reason: "play-solo", n: 1, sum: SOLO_PAY.coinsPerDay },
    ]);
    expect((await b.sql.first<{ boost_minutes: number }>("SELECT boost_minutes FROM wallets WHERE user_id = ?", b.me.id))?.boost_minutes).toBe(120);
    // The daily reward's crate is there (quests may add theirs); each paying level the day reached was told as waiting, once.
    expect((await lockerState(b.sql, b.me.id)).seriesCrates["winter-1"]).toBeGreaterThanOrEqual(XP.dailyCrates);
    const reached = Array.from({ length: Math.floor(levelOf(got.xp) / XP.levelRewardEvery) }, (_, i) => (i + 1) * XP.levelRewardEvery);
    expect(reached.length).toBeGreaterThan(0);
    expect(waited).toEqual(reached);
    // The next game a room records pays them all, once (with its own level, if its 120 XP reach a paying one). (No Crate Bonus a quest
    // may have dropped, 4% a daily: the counts below are the levels' own.)
    const bonus = (await b.sql.first<{ n: number | null }>("SELECT crate_bonus AS n FROM wallets WHERE user_id = ?", b.me.id))?.n ?? 0;
    if (bonus > 0) await applyOp(b.sql, acct, { id: `bonus-test:${acct.account}`, reason: "test", now: Date.now(), legs: [leg.crateBonus(b.me.id, -bonus)] });
    const room = await grantXp(b.sql, b.me.id, game("lobby:ROOMA:1", 20, { now: Date.now() }));
    const paying = Array.from({ length: Math.floor((room?.levelAfter ?? 0) / XP.levelRewardEvery) }, (_, i) => (i + 1) * XP.levelRewardEvery);
    expect(paying.slice(0, reached.length)).toEqual(reached);
    expect(room?.rewards).toMatchObject({ levels: paying, crates: paying.length * XP.levelCrates, keys: paying.length * XP.levelKeys });
    expect(room?.coins?.play).toBeGreaterThan(0);
    expect((await grantXp(b.sql, b.me.id, game("lobby:ROOMB:1", 20, { now: Date.now() })))?.rewards?.levels ?? []).toEqual([]);
    expect(await ledgerMismatches(b.sql, b.me.id)).toEqual([]);
  });

  it("a script that only calls start, waits and posts a result earns nothing: no XP, coins, crates or keys", async () => {
    const b = await bot("bot@example.com");
    // Four "games" of 30 minutes: no board, no moves sent, no engine, only a number in the body (the probe's).
    for (let i = 0; i < 4; i++) expect((await b.played(30, {}, {})).xp).toMatchObject({ none: "unchecked", parts: [] });
    // The same with the mode named at its start: still no game to replay.
    expect((await b.played(30, { mode: "boss" }, {})).xp).toMatchObject({ none: "unchecked" });
    // A game in another mode than its start named, or with an illegal move: nothing either.
    expect((await b.played(30, { mode: "classic" }, { log: soloLog(30, "boss", true) })).xp).toMatchObject({ none: "unchecked" });
    const bad = soloLog(30, "boss", true);
    bad.boards![0]!.history[5] = "e1e8";
    expect((await b.played(30, { mode: "boss" }, { log: bad })).xp).toMatchObject({ none: "unchecked" });
    expect(await b.got()).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });

  it("a game the server's replay takes pays XP as ever (since Dec 5 coins up to SOLO_PAY.coinsPerDay a day); a win its board doesn't show pays as a game, not a win", async () => {
    const b = await bot("ann@example.com");
    // Won by mate: the minutes and the win (and the day's reward, and a quest it completed).
    expect((await b.played(12, { mode: "boss" }, { log: soloLog(30, "boss", true) })).xp?.parts.map((p) => p.label).slice(0, 3)).toEqual(["12 min", "Win", "Daily reward"]);
    // A win claimed on a board with no mate (and short of the move cap): the minutes, no win (and any quest the game moved: the
    // account's quests are its own draw, so one may complete here).
    const unshown = (await b.played(12, { mode: "boss" }, { log: soloLog(30, "boss") })).xp?.parts.map((p) => p.label) ?? [];
    expect(unshown[0]).toBe("12 min");
    expect(unshown).not.toContain("Win");
    // More moves claimed than the replay holds: counted as the replay's (here under XP.minMoves: no XP).
    expect((await b.played(12, { mode: "boss" }, { log: soloLog(XP.minMoves - 1, "boss", true), moves: 30 })).xp).toMatchObject({ none: "short" });
    const now = await b.got();
    expect(now.xp).toBeGreaterThan(0);
    // (Coins by the minutes, no win bonus: 22 for the first 12 minutes, 8 more for the second (the day's 30), none for the short one.
    // Dec 3 to 5: none, SOLO_PAY, Eric's option 2.)
    expect(now.coins).toBe(SOLO_PAY.coinsPerDay);
  });

  // The review of #1192 (Must 1; its probes R1 to R3): records that aren't games of chess, sent as 30-minute wins, pay nothing.
  /** One position and one move, `n` times. */
  const oneMove = (n: number): SoloLog => ({ turns: Array.from({ length: n }, () => [START_FEN, "e2e4"] as [string, string]) });
  /** The PR's first test helper's game: the knights out and back 26 times, then the Scholar's mate with Black helping. */
  const knightsGame = (): SoloLog => {
    const history: string[] = [];
    const turns: [string, string][] = [];
    let fen = START_FEN;
    const pairs = [...Array.from({ length: 26 }, (_, i) => (i % 2 ? ["f3g1", "f6g8"] : ["g1f3", "g8f6"])), ["e2e4", "e7e5"], ["f1c4", "b8c6"], ["d1h5", "g8f6"], ["h5f7"]];
    for (const [w, b] of pairs) {
      turns.push([fen, w!]);
      for (const m of b ? [w!, b] : [w!]) {
        history.push(m);
        fen = applyMove(fen, m);
      }
    }
    return { turns, boards: [{ history }], side: "w" };
  };

  it("R1: Classic, one position and one move 30 times (no real game has a position three times among its turns; and Classic never pays a win)", async () => {
    const b = await bot("classic@example.com");
    expect((await b.played(30, { mode: "classic" }, { mode: "classic", players: 64, log: oneMove(30) })).xp).toMatchObject({ none: "unchecked" });
    // (A real Classic game's turns: paid as a game, never as a win.)
    const real = (await b.played(30, { mode: "classic" }, { mode: "classic", players: 64, log: soloLog(30, "classic") })).xp?.parts.map((p) => p.label) ?? [];
    expect(real[0]).toBe("30 min");
    expect(real).not.toContain("Win");
  });

  it("R2: a boss battle's board of 60 x e2e4, each put back to the start by a base", async () => {
    const b = await bot("bases@example.com");
    const log: SoloLog = { ...oneMove(30), boards: [{ history: Array.from({ length: 60 }, () => "e2e4"), bases: Array.from({ length: 61 }, (_, ply) => ({ ply, fen: START_FEN })) }], side: "w" };
    expect((await b.played(30, { mode: "boss" }, { log, bossId: "pig" })).xp).toMatchObject({ none: "unchecked" });
    expect(await b.got()).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });

  it("R3: four posts a day of the first helper's game (its knights repeat the start a third time, where the runner ends the battle)", async () => {
    const b = await bot("helper@example.com");
    for (let i = 0; i < 4; i++) expect((await b.played(30, { mode: "boss" }, { log: knightsGame(), bossId: "pig" })).xp).toMatchObject({ none: "unchecked" });
    expect(await b.got()).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });

  // The delta review of #1192 (S1; its probes D1 to D3): fixed lists a script sends as they are, with no chess program behind them.
  /** The knights out and back, 120 plies from `start` (60 of White's moves: the boss cap), and White's turns along them. */
  const shuffle = (start = START_FEN) => {
    const history = Array.from({ length: 120 }, (_, i) => ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4]!);
    const turns: [string, string][] = [];
    let fen = start;
    history.forEach((m, i) => {
      if (i % 2 === 0) turns.push([fen, m]);
      fen = applyMove(fen, m);
    });
    return { history, turns };
  };

  it("D1: the knights out and back to the cap, kept going by a base every 8 plies that changes nothing", async () => {
    const b = await bot("noop@example.com");
    const { history, turns } = shuffle();
    const log: SoloLog = { turns, boards: [{ history, bases: Array.from({ length: 15 }, (_, k) => ({ ply: (k + 1) * 8, fen: START_FEN })) }], side: "w" };
    expect((await b.played(30, { mode: "boss" }, { log, bossId: "pig" })).xp).toMatchObject({ none: "unchecked" });
    expect(await b.got()).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });

  it("D2: the same on a Chess960 board (the usual start with castling rights by file)", async () => {
    const b = await bot("shuffle960@example.com");
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1";
    const { history, turns } = shuffle(start);
    const log: SoloLog = { turns, boards: [{ history, bases: [{ ply: 0, fen: start }] }], side: "w" };
    expect((await b.played(30, { mode: "boss" }, { log, bossId: "pig" })).xp).toMatchObject({ none: "unchecked" });
    expect(await b.got()).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });

  it("D3: a 50 v 50 whose base at ply 0 says move 60 pays no Win (the move limit counts the plies played)", async () => {
    const b = await bot("crowd@example.com");
    const game = soloLog(15, "crowd");
    game.boards![0]!.bases = [{ ply: 0, fen: START_FEN.replace(/ 1$/, " 60") }];
    const labels = (await b.played(30, { mode: "crowd" }, { mode: "crowd", players: 100, log: game })).xp?.parts.map((p) => p.label) ?? [];
    expect(labels[0]).toBe("30 min");
    expect(labels).not.toContain("Win");
  });
});

describe("levels reached in a game whose pay rests on one device's word wait for a game that earns coins (SOLO_PAY.levelsWait, Dec 3)", () => {
  /** A game the device reported (POST /api/results' grant), or a room's with nobody to check the boss. */
  const device = (key: string, now = T0, soloPay: XpGame["soloPay"] = "device") => game(key, 20, { cap: "solo", soloPay, now });

  it("the level a device's game reaches is told as waiting, never paid there; the next room game pays it, once; a replay tells what still waits", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await setTestXp(sql, ann.id, 490, T0);
    // 490 + 120 + the daily 200: level 2. The daily's crate is paid (a new account's first, with its key: the daily reward is paid in a
    // device game too, Dec 3); the level's crate and key wait; 22 of the day's 30 coins for its 12 minutes (Dec 5: they pay no waiting level).
    const first = await grantXp(sql, ann.id, device("solo:a"));
    expect(first).toMatchObject({ levelBefore: 1, levelAfter: 2, coins: { play: 22, bonus: 0, soloPay: "device", today: { solo: 22 } } });
    expect(first?.rewards).toEqual({ crate: "winter-1", daily: XP.dailyCrates, dailyKeys: XP.firstDailyKeys, crates: 0, keys: 0, bossPicks: 0, levels: [], wait: { levels: [2], crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0 } });
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": XP.dailyCrates }, keys: XP.firstDailyKeys, picks: 0 });
    // Its replay: the same.
    expect((await grantXp(sql, ann.id, device("solo:a")))?.rewards).toEqual(first?.rewards);
    // Another device game that reaches no level: nothing told, level 2 still unpaid.
    expect((await grantXp(sql, ann.id, device("solo:b", T0 + 60 * MIN)))?.rewards).toBeUndefined();
    expect((await holdings(sql, ann.id)).keys).toBe(XP.firstDailyKeys);
    // The next room game (no SOLO_PAY): level 2 paid, named by it; the one after pays nothing more.
    const room = await grantXp(sql, ann.id, game("lobby:AAAAA:1", 20, { now: T0 + 2 * 60 * MIN }));
    expect(room?.rewards).toEqual({ crate: "winter-1", daily: 0, crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0, levels: [2] });
    expect(room?.coins?.play).toBeGreaterThan(0);
    expect((await grantXp(sql, ann.id, game("lobby:BBBBB:1", 20, { now: T0 + 3 * 60 * MIN })))?.rewards).toBeUndefined();
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": XP.dailyCrates + XP.levelCrates }, keys: XP.firstDailyKeys + XP.levelKeys, picks: 0 });
    // The device game's replay now: nothing waits (paid since).
    expect((await grantXp(sql, ann.id, device("solo:a")))?.rewards?.wait).toBeUndefined();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a Boss Battle party's room and a lone raid's the same; a 20th level's boss crate waits with its crate and key", async () => {
    const { sql } = await world();
    const bo = await signedIn(sql, "bo@example.com");
    // 9,200 XP; room games of 14 moves (120 XP, under the daily's 15), each from 9,200 (the test switch), pay levels 2 to 18, two a game;
    // then a party's game, 120 + the daily 200, reaches level 20.
    const paid: number[] = [];
    for (const k of ["C", "G", "H", "I", "J"]) {
      await setTestXp(sql, bo.id, 9_200, T0);
      paid.push(...((await grantXp(sql, bo.id, game(`lobby:${k.repeat(5)}:1`, 14, { now: T0 })))?.rewards?.levels ?? []));
    }
    expect(paid).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18]);
    await setTestXp(sql, bo.id, 9_200, T0);
    const party = await grantXp(sql, bo.id, device("lobby:DDDDD:1", T0 + MIN, "party"));
    expect(party?.levelAfter).toBe(20);
    expect(party?.coins).toMatchObject({ play: 22, soloPay: "party", today: { solo: 22 } });
    expect(party?.rewards?.wait).toEqual({ levels: [20], crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 1 });
    expect(waitLine(party?.rewards?.wait)).toBe("The crate, key and boss crate from leveling up come with your next game that earns full coins.");
    // A lone raid's game after it: level 20 still waits, but this game didn't reach it, so it isn't told again.
    const alone = await grantXp(sql, bo.id, device("lobby:EEEEE:1", T0 + 2 * MIN, "alone"));
    // (One allowance for every kind: the party's game took 22 of the day's 30, so this one pays the 8 left.)
    expect([alone?.coins?.play, alone?.coins?.soloPay, alone?.coins?.today.solo, alone?.rewards?.wait]).toEqual([8, "alone", 30, undefined]);
    expect((await holdings(sql, bo.id)).picks).toBe(0);
    // A room's game: level 20 paid, its boss crate pick with it.
    expect((await grantXp(sql, bo.id, game("lobby:FFFFF:1", 14, { now: T0 + 3 * MIN })))?.rewards).toMatchObject({ levels: [20], bossPicks: 1 });
    expect((await holdings(sql, bo.id)).picks).toBe(1);
  });

  // The review of #1204 (Dec 3): its S2 measure and N1 probe, as tests of the cap that answers them (SOLO_PAY.waitingPerGame).
  /** A device's game of `min` minutes by the server's clock, 30 own moves, maybe a win (POST /api/results' grant). */
  const deviceGame = (key: string, now: number, min = 30, won = true): XpGame => ({ key, facts: { ms: min * MIN, moves: 30, won }, cap: "solo", soloPay: "device", signedInOnly: true, now });
  const DAY = 86_400_000;

  it("S2: 12 XP days of device games at the solo caps reach 20 paying levels; the next room game pays 2 of them, not all 20 (crates, keys and 2 boss crate picks before the cap); the rest 2 a game; a replay pays nothing more", async () => {
    const { sql } = await world();
    const bot = await signedIn(sql, "farm@example.com");
    // Each XP day: four 30-minute device games and a fifth, all wins (the solo caps: 120 minutes, 5 wins), and the daily reward.
    let waited = 0;
    for (let d = 0; d < 12; d++) for (let g = 0; g < 5; g++) waited += (await grantXp(sql, bot.id, deviceGame(`solo:${d}:${g}`, T0 + d * DAY + g * 31 * MIN)))?.rewards?.wait?.levels.length ?? 0;
    expect(await xpOf(sql, bot.id)).toBe(12 * (XP.soloMinutesPerDay * XP.perMinute + XP.soloWinsPerDay * XP.win + XP.dailyBonus));
    expect(waited).toBe(20);
    // (No level's key; the first daily's key only, Dec 3: the daily reward is paid in a device game too, a new account's first with a key.)
    expect(await holdings(sql, bot.id)).toMatchObject({ keys: XP.firstDailyKeys, picks: 0 });
    // One 12-minute room game (level 40 to 41, which pays none): the two lowest. Its replay: the same, nothing more.
    const at = T0 + 12 * DAY + 60 * MIN;
    const cash = await grantXp(sql, bot.id, game("lobby:CASH1:1", 20, { now: at }));
    expect(cash?.rewards).toMatchObject({ levels: [2, 4], crates: 2 * XP.levelCrates, keys: 2 * XP.levelKeys, bossPicks: 0 });
    expect(cash?.coins?.play).toBeGreaterThan(0);
    expect((await grantXp(sql, bot.id, game("lobby:CASH1:1", 20, { now: at })))?.rewards).toEqual(cash?.rewards);
    expect(await holdings(sql, bot.id)).toEqual({ crates: { "winter-1": 12 * XP.dailyCrates + XP.dailyCrates + 2 * XP.levelCrates }, keys: XP.firstDailyKeys + 2 * XP.levelKeys, picks: 0 });
    // The rest, 2 a game, beside the level a game reaches itself (42, at 20,500 XP).
    const games: number[][] = [];
    for (let i = 0; i < 10; i++) games.push((await grantXp(sql, bot.id, game(`lobby:CASH${i + 2}:1`, 20, { now: at + (i + 1) * MIN })))?.rewards?.levels ?? []);
    const waitedPaid = games.map((l) => l.filter((n) => n <= 40));
    expect(waitedPaid.every((l) => l.length <= SOLO_PAY.waitingPerGame)).toBe(true);
    expect(waitedPaid.flat()).toEqual(Array.from({ length: 18 }, (_, i) => 6 + 2 * i));
    expect(games.flat().filter((n) => n > 40)).toEqual([42]);
    expect((await holdings(sql, bot.id)).picks).toBe(2);
    expect(await ledgerMismatches(sql, bot.id)).toEqual([]);
  });

  it("N1: with more levels waiting than a game pays, the card says within how many games that earn coins they come, and they do", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // Weeks of device play, never a room game: level 44, 22 paying levels owed. Her next device game reaches level 46.
    await setTestXp(sql, ann.id, 44 * XP.perLevel - 10, T0);
    const dev = await grantXp(sql, ann.id, deviceGame("solo:wk", T0));
    expect(dev?.levelAfter).toBe(46);
    // (23 owed, 2 a game: 12 games.)
    expect(dev?.rewards?.wait).toEqual({ levels: [46], crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0, games: 12 });
    expect(waitLine(dev?.rewards?.wait)).toBe("The crate and key from leveling up come within your next 12 games that earn full coins.");
    const games: number[][] = [];
    for (let i = 0; i < 12; i++) {
      const r = await grantXp(sql, ann.id, game(`lobby:ROOM${String(i).padStart(2, "0")}:1`, 20, { now: T0 + (i + 2) * 60 * MIN }));
      expect(r?.coins?.play).toBeGreaterThan(0);
      games.push(r?.rewards?.levels ?? []);
    }
    expect(games.findIndex((l) => l.includes(46))).toBe(11);
  });
});

describe("level rewards through a guest's merge (the outside review of Nov 10)", () => {
  it("a guest's merge doesn't pay its levels again: the account is owed only levels neither was paid", async () => {
    const { sql } = await world();
    const owner = await signedIn(sql, "owner@example.com");
    const guest = (await createGuest(sql, T0, "Guest")).user;
    // (A guest earns where sign-in isn't set up: the local and e2e servers.) The guest reaches level 5: levels 2 and 4 paid to it.
    await setTestXp(sql, guest.id, 2_000, T0);
    expect((await grantXp(sql, guest.id, { ...game("lobby:AAAAA:1"), signedInOnly: false }))?.rewards?.levels).toEqual([2, 4]);
    // The account reaches level 2: level 2 paid to it.
    await setTestXp(sql, owner.id, 600, T0);
    expect((await grantXp(sql, owner.id, game("lobby:BBBBB:1")))?.rewards?.levels).toEqual([2]);
    const before = await holdings(sql, guest.id);
    const mine = await holdings(sql, owner.id);
    await signInWithIdentity(sql, guest, "email", "owner@example.com", {}, T0 + 1);
    // Together: 920 + 2,320 XP, level 7. Its next game pays level 6 only (before Nov 10: 4 and 6; level 4 the guest's again).
    expect(await xpOf(sql, owner.id)).toBe(3_240);
    const next = await grantXp(sql, owner.id, game("lobby:CCCCC:1", 20, { now: T0 + 60 * MIN }));
    expect(next?.rewards?.levels).toEqual([6]);
    const after = await holdings(sql, owner.id);
    expect(after.keys).toBe(mine.keys + before.keys + XP.levelKeys);
    expect(after.crates["winter-1"]).toBe((mine.crates["winter-1"] ?? 0) + (before.crates["winter-1"] ?? 0) + XP.levelCrates);
    // Nothing more at the game after.
    expect((await grantXp(sql, owner.id, game("lobby:DDDDD:1", 20, { now: T0 + 90 * MIN })))?.rewards?.levels ?? []).toEqual([]);
    expect(await ledgerMismatches(sql, owner.id)).toEqual([]);
  });
});

describe("levels of 500 (Nov 20): what the levels of 1,000 paid is never paid again (docs/decisions/2026-11-20-levels-500.md)", () => {
  /** An old level's op (levels of 1,000 XP, Nov 9 to Nov 20) as the ledger has it: a crate and a key, every 10th also a boss pick. */
  const oldLevels = async (sql: Sql, userId: string, levels: number[]) => {
    const me = (await ledgerAccount(sql, userId))!;
    for (const l of levels) {
      const legs = [leg.seriesCrates(userId, "winter-1", 1, "lobby:OLDGM:1"), leg.keys(userId, 1, "lobby:OLDGM:1"), ...(l % 10 === 0 ? [leg.bossPicks(userId, 1, "lobby:OLDGM:1")] : [])];
      expect(await applyOp(sql, me, { id: `level:${l}:${me.account}`, reason: "level", now: T0, legs })).toBe("applied");
    }
  };
  /** Every game's levels paid, and the holdings after, for games of +120 XP from each of these XPs (the test switch, then a game). */
  const climb = async (sql: Sql, userId: string, from: number[]) => {
    const paid: number[][] = [];
    for (const [i, xp] of from.entries()) {
      await setTestXp(sql, userId, xp, T0);
      paid.push((await grantXp(sql, userId, game(`lobby:CL${String(i).padStart(3, "0")}:1`, 14)))?.rewards?.levels ?? []);
    }
    return { paid, holdings: await holdings(sql, userId) };
  };

  it("the mapping: old level k is today's (k-1)th crate and key (level 2(k-1)); old 10's pick is today's 20th's; a lvl: op is its level", () => {
    const paid = paidLevels([
      { op_id: "level:2:x", pick: 0 },
      { op_id: "level:3:x", pick: 0 },
      { op_id: "level:10:x", pick: 1 },
      { op_id: "lvl:22:x", pick: 0 },
      { op_id: "nonsense", pick: 0 },
    ]);
    expect([[...paid.rewards], [...paid.picks], [...paid.done]]).toEqual([[2, 4, 18], [20], [22]]);
    // (Level 20: its crate and key still owed (old 10's crate was today's 18th level's), its pick paid; 22 done; 3 never pays.)
    expect([20, 22, 3, 6].map((l) => levelOwed(l, paid))).toEqual([
      { crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0 },
      { crates: 0, keys: 0, bossPicks: 0 },
      { crates: 0, keys: 0, bossPicks: 0 },
      { crates: XP.levelCrates, keys: XP.levelKeys, bossPicks: 0 },
    ]);
  });

  it("a fresh account is paid on levels 2, 4, 6, … (the 20th's pick too), each once, nothing on the others", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (Up to 10,120 XP, 250 at a time: level 21.)
    const { paid, holdings: h } = await climb(sql, ann.id, Array.from({ length: 41 }, (_, i) => i * 250));
    expect(paid.flat()).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
    expect(h).toEqual({ crates: { "winter-1": 10 * XP.levelCrates }, keys: 10 * XP.levelKeys, picks: 1 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("2,700 XP, paid levels 2 and 3 of 1,000 (now level 6): its next games pay level 6, then 8; never 2 or 4 again", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await oldLevels(sql, ann.id, [2, 3]);
    const { paid, holdings: h } = await climb(sql, ann.id, [2_700, 2_820, 3_450]);
    expect(paid).toEqual([[6], [], [8]]);
    // (4 crates and keys at 3,570 XP: as a fresh account's, levels 2, 4, 6 and 8.)
    expect(h).toEqual({ crates: { "winter-1": 4 }, keys: 4, picks: 0 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("old level 10 paid with its boss pick (9,200 XP, now level 19): level 20 pays its crate and key but no second pick; 40 pays a pick", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await oldLevels(sql, ann.id, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(await holdings(sql, ann.id)).toEqual({ crates: { "winter-1": 9 }, keys: 9, picks: 1 });
    // (The jump to level 39: the game reaching 40 pays it and the two lowest owed; the rest two a game, since Dec 3.)
    const { paid, holdings: h } = await climb(sql, ann.id, [9_200, 9_450, 19_450, 19_450, 19_450, 19_450, 19_450]);
    expect(paid).toEqual([[], [20], [22, 24, 40], [26, 28], [30, 32], [34, 36], [38]]);
    // (Level 40: 20 crates and keys and 2 picks, as a fresh account's.)
    expect(h).toEqual({ crates: { "winter-1": 20 }, keys: 20, picks: 2 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("old levels past its XP now (the test switch down): nothing owed and no error; up again, only what's past them", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await oldLevels(sql, ann.id, [2, 3, 4, 5]);
    const { paid, holdings: h } = await climb(sql, ann.id, [1_000, 4_600]);
    // (Old 2 to 5 are today's 2, 4, 6 and 8: at level 10 (4,720 XP), only 10.)
    expect(paid).toEqual([[], [10]]);
    expect(h).toEqual({ crates: { "winter-1": 5 }, keys: 5, picks: 0 });
  });

  it("a guest's old levels, merged in, count as paid for the account", async () => {
    const { sql } = await world();
    const owner = await signedIn(sql, "owner@example.com");
    const guest = (await createGuest(sql, T0, "Guest")).user;
    await oldLevels(sql, guest.id, [2, 3]);
    await setTestXp(sql, guest.id, 2_000, T0);
    await setTestXp(sql, owner.id, 600, T0);
    await signInWithIdentity(sql, guest, "email", "owner@example.com", {}, T0 + 1);
    // (2,600 + 120 XP: level 6; the guest's old 2 and 3 are today's 2 and 4.)
    expect((await grantXp(sql, owner.id, game("lobby:AAAAA:1", 14)))?.rewards?.levels).toEqual([6]);
    expect(await ledgerMismatches(sql, owner.id)).toEqual([]);
  });
});

describe("the account's data: the new rows through a merge, the download and deleting", () => {
  it("a guest's series crates and boss picks join the account it signs in to; the download has them; deleting closes them", async () => {
    const { sql } = await world();
    const owner = await signedIn(sql, "owner@example.com");
    const guest = (await createGuest(sql, T0, "Guest")).user;
    // (A guest earns where sign-in isn't set up: the local and e2e servers. From level 19, a game reaching 20: its pick.)
    await setTestXp(sql, guest.id, 9_400, T0);
    await grantXp(sql, guest.id, { ...game("lobby:AAAAA:1"), signedInOnly: false });
    const before = await holdings(sql, guest.id);
    expect(before.picks).toBe(1);
    const merged = await signInWithIdentity(sql, guest, "email", "owner@example.com", {}, T0 + 1);
    expect(merged.id).toBe(owner.id);
    expect(await holdings(sql, owner.id)).toEqual(before);
    expect(await ledgerMismatches(sql, owner.id)).toEqual([]);
    const d = (await accountDownload(sql, owner, T0 + 2)) as unknown as {
      xp: { seriesCrates: unknown[] };
      shop: { wallet: { boss_picks: number } };
      ledger: { changes: { reason: string; asset_kind: string }[] };
    };
    expect(d.xp.seriesCrates).toEqual([{ crate: "winter-1", n: before.crates["winter-1"] }]);
    expect(d.shop.wallet.boss_picks).toBe(1);
    // (The guest's own history stays under its dropped ledger id: the account's has the merge's legs in.)
    expect(d.ledger.changes.filter((c) => c.reason === "merge").map((c) => c.asset_kind)).toEqual(expect.arrayContaining(["series_crate", "boss_pick", "keys", "xp"]));
    await deleteAccount(sql, owner, T0 + 2);
    expect(await sql.all("SELECT * FROM series_crates")).toEqual([]);
    expect(await sql.all("SELECT * FROM wallets")).toEqual([]);
    // (The ledger's rows stay, naming nobody: what's left adds up to nothing.)
    expect((await sql.first<{ n: number }>("SELECT SUM(delta) AS n FROM ledger WHERE asset_kind IN ('series_crate', 'boss_pick')"))?.n).toBe(0);
  });
});
