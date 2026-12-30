import { describe, expect, it, vi } from "vitest";
import { XP, coinStripView, readPlayCoins, xpDayStart } from "@chessroyale/core";
import { createGuest, ensureSchema, profile, publicProfile, recordResult, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { askWithin, endSoloGame, gameXpOf, grantXp, setTestXp, startSoloGame, xpOf, type XpGame } from "../src/xp.ts";
import { writeResult, type SaveContext } from "../src/lobby-do.ts";
import { newLobbyRecord, type LobbyRecord, type PendingResult } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * XP (server/xp.ts; core's xp.ts has the rules): a game's XP decided from the server's facts and granted through the ledger once
 * (replays, races, two tabs), the win's caps (a friends' lobby once an XP day per set of opponents, solo XP.soloWinsPerDay a day),
 * no XP for a guest where sign-in is set up or a banned account, the XP kept on the result row for the result screen to ask for,
 * the solo clock, the test switch, and XP through a guest's merge, the download and deleting an account.
 */
const T0 = Date.UTC(2026, 10, 9, 12, 0);
const MIN = 60_000;

async function world() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  return { sql, db };
}
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
const game = (key: string, over: Partial<XpGame> = {}, facts: Partial<XpGame["facts"]> = {}): XpGame => ({
  key,
  facts: { ms: 12 * MIN + 30_000, moves: 14, won: false, ...facts },
  signedInOnly: true,
  now: T0,
  ...over,
});

describe("granting a game's XP", () => {
  it("a counted game: 10 a whole minute plus the win, before and after with both levels, into the wallet through the ledger", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    expect(await setTestXp(sql, ann.id, 6_900, T0)).toBe(6_900);
    const x = await grantXp(sql, ann.id, game("lobby:ABCDE:1", {}, { won: true }));
    expect(x).toEqual({
      before: 6_900,
      after: 7_070,
      levelBefore: 14,
      levelAfter: 15,
      parts: [
        { label: "12 min", xp: 120 },
        { label: "Win", xp: 50 },
      ],
      // (Phase 2: a 12-move game is short of the daily reward's 15; the levels owed are paid, every 2nd (levels of 500 since Nov 20):
      // level 15 pays none, and of the test switch's 2 to 14 the two lowest (SOLO_PAY.waitingPerGame from before a game, since Dec 3).)
      rewards: { crate: XP.rewardCrate, daily: 0, crates: 2 * XP.levelCrates, keys: 2 * XP.levelKeys, bossPicks: 0, levels: [2, 4] },
      // (Its coins with it, Nov 25: 1.8 of its 12 minutes and the win's 15.)
      coins: { play: 22, bonus: 15, parts: [{ label: "Win", coins: 15 }], step: 0, today: { play: 22, bonus: 15 } },
    });
    expect(await xpOf(sql, ann.id)).toBe(7_070);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("once per game: a replay, and two at once, grant once and answer the same parts", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const first = await grantXp(sql, ann.id, game("lobby:ABCDE:1", {}, { won: true }));
    const again = await grantXp(sql, ann.id, game("lobby:ABCDE:1", {}, { won: true }));
    expect(first?.parts).toEqual(again?.parts);
    expect(again).toMatchObject({ before: 0, after: 170 });
    const both = await Promise.all([grantXp(sql, ann.id, game("squads:QWERT:5")), grantXp(sql, ann.id, game("squads:QWERT:5"))]);
    expect(both.map((b) => b?.parts)).toEqual([[{ label: "12 min", xp: 120 }], [{ label: "12 min", xp: 120 }]]);
    expect(await xpOf(sql, ann.id)).toBe(290);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("no XP, and why: too few moves, resigned early, left, a test game, a guest where sign-in is set up, banned", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const none = async (g: XpGame, userId = ann.id) => (await grantXp(sql, userId, g))?.none;
    expect(await none(game("a", {}, { moves: 9, won: true }))).toBe("short");
    expect(await none(game("b", {}, { moves: 3, resigned: true }))).toBe("resigned");
    expect(await none(game("c", {}, { abandoned: true }))).toBe("left");
    expect(await none(game("d", {}, { test: true }))).toBe("test");
    const guest = (await createGuest(sql, T0, "Player")).user;
    expect(await none(game("e"), guest.id)).toBe("guest");
    // (Where sign-in isn't set up (local, the e2e server), a guest earns as anyone.)
    expect(await none(game("f", { signedInOnly: false }), guest.id)).toBeUndefined();
    db.prepare("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, 'banned', ?, ?)").run(ann.id, T0, T0);
    expect(await none(game("g"))).toBe("banned");
    expect(await xpOf(sql, ann.id)).toBe(0);
    expect(await xpOf(sql, guest.id)).toBe(120);
  });

  it("no such account (deleted mid-match): nothing, and nothing written", async () => {
    const { sql } = await world();
    expect(await grantXp(sql, "nobody", game("a"))).toBeNull();
  });

  it("minutes are capped at 30; under a minute is +0 with nothing written; a win alone still pays", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    expect((await grantXp(sql, ann.id, game("a", {}, { ms: 3 * 3_600_000 })))?.parts).toEqual([{ label: "30 min", xp: XP.maxMinutes * XP.perMinute }]);
    // (Its coins: an online counted game's 1 at least, Nov 25.)
    expect(await grantXp(sql, ann.id, game("b", {}, { ms: 40_000 }))).toEqual({ before: 300, after: 300, levelBefore: 1, levelAfter: 1, parts: [], coins: { play: 1, bonus: 0, parts: [], step: null, today: { play: 55, bonus: 0 } } });
    expect((await grantXp(sql, ann.id, game("c", {}, { ms: 40_000, won: true })))?.parts).toEqual([{ label: "Win", xp: 50 }]);
    expect(await xpOf(sql, ann.id)).toBe(350);
  });
});

describe("the win's caps", () => {
  it("a friends' lobby: once an XP day per opponent (any one already beaten today blocks it); others, or the next day, pay again", async () => {
    const { sql } = await world();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com"), await signedIn(sql, "cy@example.com")];
    const win = (key: string, vs: string[], now = T0) => grantXp(sql, ann.id, game(key, { cap: { vs }, now }, { won: true }));
    expect((await win("lobby:AAAAA:1", [bo.id]))?.parts.at(-1)).toEqual({ label: "Win", xp: 50 });
    expect((await win("lobby:AAAAA:2", [bo.id]))?.parts.at(-1)).toEqual({ label: "Win (paid once today)", xp: 0 });
    // (The time still counts.)
    expect((await win("lobby:AAAAA:2", [bo.id]))?.parts[0]).toEqual({ label: "12 min", xp: 120 });
    expect((await win("lobby:AAAAA:3", [cy.id]))?.parts.at(-1)).toEqual({ label: "Win", xp: 50 });
    // (Review m4: a new set that shares anyone beaten today pays nothing more: with alts B and C, 2 wins a day, not 2^n − 1.)
    expect((await win("lobby:AAAAA:4", [cy.id, bo.id]))?.parts.at(-1)).toEqual({ label: "Win (paid once today)", xp: 0 });
    expect((await win("lobby:AAAAA:5", [bo.id, cy.id]))?.parts.at(-1)).toEqual({ label: "Win (paid once today)", xp: 0 });
    const dee = await signedIn(sql, "dee@example.com");
    expect((await win("lobby:AAAAA:9", [dee.id, bo.id]))?.parts.at(-1)).toEqual({ label: "Win (paid once today)", xp: 0 });
    // (Someone new, alone: pays; then a set with them in it doesn't.)
    expect((await win("lobby:AAAAA:10", [dee.id]))?.parts.at(-1)).toEqual({ label: "Win", xp: 50 });
    expect((await win("lobby:AAAAA:11", [cy.id, dee.id]))?.parts.at(-1)).toEqual({ label: "Win (paid once today)", xp: 0 });
    expect((await win("lobby:AAAAA:6", [bo.id], xpDayStart(T0) + 86_400_000))?.parts.at(-1)).toEqual({ label: "Win", xp: 50 });
    // (No other account against you, bots only: as a matchmade game.)
    expect((await win("lobby:AAAAA:7", []))?.parts.at(-1)).toEqual({ label: "Win", xp: 50 });
    // (Bo's own win over Ann is his.)
    expect((await grantXp(sql, bo.id, game("lobby:AAAAA:8", { cap: { vs: [ann.id] } }, { won: true })))?.parts.at(-1)).toEqual({ label: "Win", xp: 50 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("solo: XP.soloWinsPerDay wins an XP day, even at once; the time always", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const wins = await Promise.all(Array.from({ length: XP.soloWinsPerDay + 3 }, (_, i) => grantXp(sql, ann.id, game(`solo:${i}`, { cap: "solo" }, { won: true }))));
    expect(wins.filter((w) => w?.parts.some((p) => p.label === "Win" && p.xp === XP.win)).length).toBe(XP.soloWinsPerDay);
    expect(wins.every((w) => w?.parts[0]?.xp === 120)).toBe(true);
    expect(await xpOf(sql, ann.id)).toBe((XP.soloWinsPerDay + 3) * 120 + XP.soloWinsPerDay * XP.win);
  });
});

describe("a win written late (Dec 23)", () => {
  it("yesterday's win written after today's wins still pays: solo's count and a friends' lobby's opponents are the day's own", async () => {
    const { sql } = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const win = async (key: string, cap: XpGame["cap"], now: number) => (await grantXp(sql, ann.id, game(key, { cap, now }, { won: true })))?.parts.find((p) => p.label.startsWith("Win"));
    const next = xpDayStart(T0) + 86_400_000;
    for (let i = 0; i < XP.soloWinsPerDay; i++) await win(`solo:${i}`, "solo", next + i);
    expect(await win("solo:late", "solo", next - 1)).toEqual({ label: "Win", xp: XP.win });
    expect((await win("solo:more", "solo", next + 60_000))?.xp).toBe(0);
    await win("lobby:NEW:1", { vs: [bo.id] }, next);
    expect(await win("lobby:LATE:1", { vs: [bo.id] }, next - 1)).toEqual({ label: "Win", xp: XP.win });
    expect((await win("lobby:MORE:1", { vs: [bo.id] }, next + 60_000))?.xp).toBe(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("the solo time cap (review M2): XP.soloMinutesPerDay minutes an XP day", () => {
  it("full games until the cap, then what's left (\"Daily solo limit\"), then none; the win still pays; the next day again; not online", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const limit = XP.soloMinutesPerDay * XP.perMinute;
    const solo = (key: string, minutes: number, won = false, now = T0) => grantXp(sql, ann.id, game(key, { cap: "solo", now }, { ms: minutes * MIN, won }));
    // (Four 30-minute games fill 120 minutes.)
    for (let i = 0; i < XP.soloMinutesPerDay / XP.maxMinutes - 1; i++) expect((await solo(`solo:a${i}`, 30))?.parts).toEqual([{ label: "30 min", xp: 300 }]);
    expect((await solo("solo:b", 20))?.parts).toEqual([{ label: "20 min", xp: 200 }]);
    // (Its coins, Nov 25: only the 10 minutes XP paid, 18; solo coins stay inside the cap: 216 a day.)
    const c = await solo("solo:c", 25);
    expect(c?.parts).toEqual([{ label: "Daily solo limit", xp: limit - 1_100 }]);
    expect(c?.coins).toEqual({ play: 18, bonus: 0, parts: [], step: null, today: { play: 216, bonus: 0 } });
    expect(await xpOf(sql, ann.id)).toBe(limit);
    // (Nothing left: the reason, not a box of +0s; with a win, the win alone. No coins: none for time, and solo pays no bonus.)
    expect(await solo("solo:d", 12)).toEqual({ before: limit, after: limit, levelBefore: 3, levelAfter: 3, parts: [], none: "limit", coins: { play: 0, bonus: 0, parts: [], step: null, today: { play: 216, bonus: 0 }, none: "limit" } });
    const e = await solo("solo:e", 12, true);
    expect(e?.parts).toEqual([
      { label: "Daily solo limit", xp: 0 },
      { label: "Win", xp: XP.win },
    ]);
    expect(e?.coins).toMatchObject({ play: 0, bonus: 0 });
    // (Online games aren't capped by it.)
    expect((await grantXp(sql, ann.id, game("lobby:ABCDE:1")))?.parts).toEqual([{ label: "12 min", xp: 120 }]);
    // (The next XP day: again.)
    expect((await solo("solo:f", 12, false, xpDayStart(T0) + 86_400_000))?.parts).toEqual([{ label: "12 min", xp: 120 }]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("at once: results arriving together never pass the cap (the guard is in the same statement)", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const all = await Promise.all(Array.from({ length: 8 }, (_, i) => grantXp(sql, ann.id, game(`solo:${i}`, { cap: "solo" }, { ms: 30 * MIN }))));
    expect(await xpOf(sql, ann.id)).toBeLessThanOrEqual(XP.soloMinutesPerDay * XP.perMinute);
    expect(all.reduce((n, g) => n + (g?.after ?? 0) - (g?.before ?? 0), 0)).toBe(await xpOf(sql, ann.id));
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("a private room's daily minutes (Dec 23): XP.roomMinutesPerDay an XP day", () => {
  const limit = XP.roomMinutesPerDay * XP.perMinute;
  const room = (sql: Sql, id: string, key: string, minutes: number, over: Partial<XpGame> = {}, won = false) => grantXp(sql, id, game(key, { cap: { vs: [] }, ...over }, { ms: minutes * MIN, won }));

  it("full games until the limit, then what's left, then none; a win still pays; other games and the next day aren't touched", async () => {
    expect(XP.roomMinutesPerDay).toBe(240);
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let i = 0; i < XP.roomMinutesPerDay / XP.maxMinutes - 1; i++) expect((await room(sql, ann.id, `lobby:A${i}:1`, 30))?.parts).toEqual([{ label: "30 min", xp: 300 }]);
    expect((await room(sql, ann.id, "lobby:B:1", 20))?.parts).toEqual([{ label: "20 min", xp: 200 }]);
    expect((await room(sql, ann.id, "lobby:C:1", 25))?.parts).toEqual([{ label: "Daily limit", xp: 100 }]);
    expect(await xpOf(sql, ann.id)).toBe(limit);
    expect(await room(sql, ann.id, "lobby:D:1", 25)).toMatchObject({ before: limit, after: limit, parts: [{ label: "Daily limit", xp: 0 }] });
    expect((await room(sql, ann.id, "lobby:E:1", 12, {}, true))?.parts).toEqual([
      { label: "Daily limit", xp: 0 },
      { label: "Win", xp: XP.win },
    ]);
    // (A matchmade game, a solo one, and a room on the next XP day.)
    expect((await room(sql, ann.id, "lobby:F:1", 12, { cap: null }))?.parts).toEqual([{ label: "12 min", xp: 120 }]);
    expect((await room(sql, ann.id, "solo:a", 12, { cap: "solo" }))?.parts).toEqual([{ label: "12 min", xp: 120 }]);
    expect((await room(sql, ann.id, "lobby:G:1", 12, { now: xpDayStart(T0) + 86_400_000 }))?.parts).toEqual([{ label: "12 min", xp: 120 }]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("at once: rooms ending together never pass it, and a replay answers the same parts", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await Promise.all(Array.from({ length: 12 }, (_, i) => room(sql, ann.id, `lobby:A${i}:1`, 30)));
    expect(await xpOf(sql, ann.id)).toBeLessThanOrEqual(limit);
    const first = await room(sql, ann.id, "lobby:Z:1", 30, { now: T0 + 86_400_000 });
    expect((await room(sql, ann.id, "lobby:Z:1", 30, { now: T0 + 86_400_000 }))?.parts).toEqual(first?.parts);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("a capped game written again, or written late (the review of #1734)", () => {
  const DAY = 86_400_000;

  it("a private room whose result row failed once, at the limit: the second try saves the XP the first one paid", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let fails = 0;
    const flaky: Sql = {
      ...sql,
      run: (q, ...a) => (fails > 0 && /INTO results\b/.test(q) ? (fails--, Promise.reject(new Error("boom"))) : sql.run(q, ...a)),
      batch: (st) => (fails > 0 && st.some((x) => /INTO results\b/.test(x.sql)) ? (fails--, Promise.reject(new Error("boom"))) : sql.batch(st)),
    };
    const c = { sql: flaky, mode: "crowd", mail: null, signedInOnly: true, paused: false, off: [], modeRanks: false, penalties: true } as unknown as SaveContext;
    const save = (i: number) => {
      const rec: LobbyRecord = { ...newLobbyRecord(`ROOM${i}`, T0 + i, { mode: "crowd" } as LobbyRecord["overrides"]), accounts: { p1: ann.id } };
      const result = { playerId: "p1", placement: 2, players: 100, team: "w", teamWon: false, avgScore: null, rating: null, brilliant: 0, bestMove: null, ranked: false, evalBar: null } as never;
      return writeResult(c, rec, { playerId: "p1", userId: ann.id, result, at: T0 + i, span: { moves: 12, ms: 30 * MIN }, opponents: [], battle: null } as PendingResult);
    };
    // (Time XP alone: the day's quests are dealt by account, and a room's game may finish one.)
    const timeXp = async () => (await sql.first<{ n: number }>("SELECT SUM(delta) AS n FROM ledger WHERE asset_kind = 'xp' AND reason = 'xp'"))!.n;
    for (let i = 1; i <= 7; i++) await save(i);
    expect(await timeXp()).toBe(2_100);
    fails = 1;
    await expect(save(8)).rejects.toThrow("boom");
    expect(await timeXp()).toBe(2_400);
    await save(8);
    const saved = (await gameXpOf(sql, ann.id, "ROOM8", T0))!;
    expect(saved.parts[0]).toEqual({ label: "30 min", xp: 300 });
    expect(saved.after - saved.before).toBe(saved.parts.reduce((n, p) => n + p.xp, 0));
    expect(await timeXp()).toBe(2_400);
  });

  it("a solo game granted again at its limit answers the same XP and coins", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const solo = (i: number) => grantXp(sql, ann.id, game(`solo:${i}`, { cap: "solo" }, { ms: 30 * MIN }));
    for (let i = 1; i <= 3; i++) await solo(i);
    const first = await solo(4);
    expect(first).toMatchObject({ before: 900, after: 1_200, parts: [{ label: "30 min", xp: 300 }], coins: { play: 54 } });
    expect(await solo(4)).toEqual(first);
  });

  it("yesterday's game written after the day turned counts yesterday's minutes only", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const room = (key: string, now: number) => grantXp(sql, ann.id, game(key, { cap: { vs: [] }, now }, { ms: 30 * MIN }));
    for (let i = 1; i <= XP.roomMinutesPerDay / 30; i++) await room(`lobby:NEW${i}:1`, T0 + DAY);
    expect((await room("lobby:LATE:1", T0))?.parts).toEqual([{ label: "30 min", xp: 300 }]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("where the XP is kept", () => {
  it("on the result row, for the result screen to ask by its lobby code (not someone else's, not a stale one)", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const bo = await signedIn(sql, "bo@example.com");
    expect(await gameXpOf(sql, ann.id, "ABCDE", T0)).toBeNull();
    const xp = await grantXp(sql, ann.id, game("lobby:ABCDE:1", {}, { won: true }));
    await recordResult(sql, ann.id, { mode: "crowd", online: true, placement: 1, players: 100, lobby: "ABCDE", playMs: 12 * MIN, moves: 14, xp }, T0);
    expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 5_000)).toEqual(xp);
    expect(await gameXpOf(sql, bo.id, "ABCDE", T0)).toBeNull();
    // (A 50 v 50 left after a cut is asked for up to a week later, Dec 26; the end page's ask still looks 2 hours back.)
    const DAY = 86_400_000;
    expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 2 * DAY, askWithin(null))).toBeNull();
    expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 2 * DAY, askWithin(String(2 * DAY + 60_000)))).toEqual(xp);
    expect([askWithin("x"), askWithin("-5"), askWithin("1e15")]).toEqual([2 * 3_600_000, 2 * 3_600_000, 7 * DAY]);
    expect(await gameXpOf(sql, ann.id, "ABCDE", T0 + 3 * 3_600_000)).toBeNull();
    expect(await gameXpOf(sql, ann.id, "nope", T0)).toBeNull();
    const none = await grantXp(sql, ann.id, game("lobby:FGHJK:1", {}, { abandoned: true }));
    await recordResult(sql, ann.id, { mode: "crowd", online: true, placement: 9, players: 100, lobby: "FGHJK", xp: none }, T0);
    expect(await gameXpOf(sql, ann.id, "FGHJK", T0)).toEqual({
      before: 170,
      after: 170,
      levelBefore: 1,
      levelAfter: 1,
      parts: [],
      none: "left",
      coins: { play: 0, bonus: 0, parts: [], step: null, today: { play: 22, bonus: 15 }, none: "left" },
    });
  });

  it("the solo clock: the server's time between start and result, once; a new start replaces the last; the test switch's minutes; the mode the start named", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const a = await startSoloGame(sql, ann.id, T0);
    expect(await endSoloGame(sql, ann.id, a, T0 + 7 * MIN)).toEqual({ id: a, ms: 7 * MIN, testMinutes: null, mode: null });
    expect(await endSoloGame(sql, ann.id, a, T0 + 8 * MIN)).toBeNull();
    const b = await startSoloGame(sql, ann.id, T0);
    const c = await startSoloGame(sql, ann.id, T0 + MIN, 12, null, "crowd");
    expect(await endSoloGame(sql, ann.id, b, T0 + 9 * MIN)).toBeNull();
    expect(await endSoloGame(sql, ann.id, c, T0 + 2 * MIN)).toEqual({ id: c, ms: MIN, testMinutes: 12, mode: "crowd" });
    expect(await endSoloGame(sql, ann.id, "x", T0)).toBeNull();
  });

  it("profiles: your XP on your own, the level on the public one", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await setTestXp(sql, ann.id, 6_750, T0);
    expect((await profile(sql, ann)).xp).toBe(6_750);
    expect((await publicProfile(sql, ann.id, T0))?.level).toBe(14);
    // (The test switch sets it, down too; never below 0 or past XP.testMax.)
    expect(await setTestXp(sql, ann.id, 10, T0)).toBe(10);
    expect(await setTestXp(sql, ann.id, -1, T0)).toBeNull();
    expect(await setTestXp(sql, ann.id, XP.testMax + 1, T0)).toBeNull();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("download my data has the XP, each game's XP and an open solo game; deleting removes them and closes the balance", async () => {
    const { sql, db } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const xp = await grantXp(sql, ann.id, game("lobby:ABCDE:1", {}, { won: true }));
    await recordResult(sql, ann.id, { mode: "crowd", online: true, placement: 1, players: 100, lobby: "ABCDE", playMs: 12 * MIN, moves: 14, xp }, T0);
    await startSoloGame(sql, ann.id, T0);
    const d = (await accountDownload(sql, ann, T0)) as { shop: { wallet: { xp: number } }; results: Record<string, unknown>[]; xp: { soloGame: unknown } };
    expect(d.shop.wallet.xp).toBe(170);
    expect(d.results[0]).toMatchObject({ play_ms: 12 * MIN, moves: 14, xp_before: 0, xp_none: null });
    expect(JSON.parse(d.results[0]!.xp_parts as string)).toEqual(xp!.parts);
    expect(d.xp.soloGame).toBeTruthy();
    const account = (await ledgerAccount(sql, ann.id))!.account;
    await deleteAccount(sql, ann, T0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM solo_games").get()).toEqual({ n: 0 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM wallets WHERE user_id = ?").get(ann.id)).toEqual({ n: 0 });
    expect(db.prepare("SELECT SUM(delta) AS n FROM ledger WHERE account = ? AND asset_kind = 'xp'").get(account)).toEqual({ n: 0 });
  });
});

describe("each match room's XP", () => {
  it("lobby-do (Classic, Crowd, 50 v 50, raids, friends' lobbies): the room's facts, a win by mode, the test switches, the friends' cap", async () => {
    const { newLobbyRecord } = await import("../src/lobby.ts");
    const { lobbyXpGame } = await import("../src/lobby-do.ts");
    const rec = newLobbyRecord("ABCDE", T0);
    rec.startedAt = T0 + 5_000;
    rec.accounts = { p1: "ua", p2: "ub", p3: "uc" };
    rec.humans = [{ id: "p1", name: "Ann", token: "t", connected: true, device: "phone" }];
    const span = { moves: 12, ms: 9 * MIN };
    const x = (over: Partial<Parameters<typeof lobbyXpGame>[1]> = {}, mode = "crowd", opponents = ["p2", "b7"]) =>
      lobbyXpGame(rec, { playerId: "p1", placement: 3, teamWon: true, ...over }, "ua", span, mode, opponents, true, T0);
    expect(x()).toEqual({ key: `lobby:ABCDE:${T0 + 5_000}`, facts: { ms: 9 * MIN, moves: 12, won: true, resigned: false, abandoned: false, test: false }, cap: { vs: ["ub"] }, signedInOnly: true, now: T0, quest: "crowd" });
    // (Classic: a win is 1st; a raid: the crowd's, as its team.)
    expect(x({ placement: 1, teamWon: null }, "classic").facts.won).toBe(true);
    expect(x({ placement: 2, teamWon: null }, "classic").facts.won).toBe(false);
    expect(x({ teamWon: true }, "boss", []).cap).toEqual({ vs: [] });
    expect(x({ abandoned: true }).facts.abandoned).toBe(true);
    // (Matchmade: strangers, no cap.)
    rec.auto = { fillAt: null };
    expect(x().cap).toBeNull();
    // (A lobby a test switch made, or practice: a test game; ?xpgame=MINUTES counts it, that long, with enough moves.)
    rec.overrides = { tested: true };
    expect(x().facts.test).toBe(true);
    rec.overrides = { tested: true, xpGame: 12 };
    expect(x().facts).toMatchObject({ ms: 12 * MIN, moves: 12, test: false });
    rec.overrides = {};
    rec.humans[0]!.practice = true;
    expect(x().facts.test).toBe(true);
    rec.humans[0]!.practice = false;
    rec.left = [{ id: "p1", name: "Ann", token: "t", how: "resigned", at: T0, result: null }];
    expect(x().facts.resigned).toBe(true);
    // (What the room says of a cut and of how far the game got goes on to core's gameXp: Dec 30.)
    const cut = lobbyXpGame(rec, { playerId: "p1", placement: 60, teamWon: false }, "ua", { moves: 6, ms: 6 * MIN, cutTurns: 6, pastMin: true }, "crowd", [], true, T0);
    expect(cut.facts).toMatchObject({ moves: 6, cutTurns: 6, pastMin: true });
  });

  it("cut from a 50 v 50 at 6 of 6 turns: its XP and coins, no daily reward (that still needs 15 moves); at 2 of 5, none of them", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const paid = (await grantXp(sql, ann.id, game("lobby:CUTAA:1", {}, { ms: 6 * MIN, moves: 6, cutTurns: 6, pastMin: true })))!;
    expect(paid).toMatchObject({ before: 0, after: 60, parts: [{ label: "6 min", xp: 60 }] });
    expect(paid.none).toBeUndefined();
    expect(paid.coins!.play).toBeGreaterThan(0);
    const none = (await grantXp(sql, ann.id, game("lobby:CUTBB:1", {}, { ms: 6 * MIN, moves: 2, cutTurns: 5, pastMin: true })))!;
    expect(none).toMatchObject({ before: 60, after: 60, none: "missed", coins: { play: 0, none: "missed" } });
  });

  it("SOLO_PAY's rooms (the director's call 1, Dec 3): a Boss Battle party, a tower party's floor, the Hidden Boss's room and a raid with one person pay as a device's game; a raid of two (one who left after move 1 too) and an honest room that lost its checker don't", async () => {
    const { newLobbyRecord } = await import("../src/lobby.ts");
    const { lobbyXpGame, soloPayRoom } = await import("../src/lobby-do.ts");
    const human = (id: string) => ({ id, name: id, token: `t${id}`, connected: true, device: "phone" as const });
    const raid = (...ids: string[]) => {
      const rec = newLobbyRecord("ABCDE", T0);
      rec.startedAt = T0;
      rec.overrides = { raid: true };
      rec.humans = ids.map(human);
      rec.accounts = Object.fromEntries(ids.map((id) => [id, `u-${id}`]));
      return rec;
    };
    const party = (extra: Partial<NonNullable<ReturnType<typeof raid>["party"]>> = {}) => {
      const rec = raid("p1", "p2");
      rec.party = { admits: {}, size: 2, bots: 0, leaderSeat: 0, startBy: T0, seats: { p1: 0, p2: 1 }, partyCode: "PARTY", startId: 1, ...extra };
      return rec;
    };
    const gameOf = (rec: ReturnType<typeof raid>) => lobbyXpGame(rec, { playerId: "p1", placement: 1, teamWon: true }, "u-p1", { moves: 12, ms: 9 * MIN }, "boss", ["p2"], true, T0);
    // A Boss Battle party: its friends only, never a checker.
    expect(soloPayRoom(party())).toBe("party");
    expect(gameOf(party()).soloPay).toBe("party");
    // Its Battle Tower floors and the Hidden Boss's room too, until our server plays their bosses (the outside audit of Dec 4, finding
    // 1): no checker is drawn from a party, so the host's device plays every boss move alone.
    expect(soloPayRoom(party({ tower: { fight: "f1" } }))).toBe("tower");
    expect(gameOf(party({ tower: { fight: "f1" } })).soloPay).toBe("tower");
    expect(soloPayRoom(party({ room: true, partyCode: "" }))).toBe("room");
    expect(gameOf(party({ room: true, partyCode: "" })).soloPay).toBe("room");
    // A refereed match (Santa's, the Abominable Snowman's) is played alone: the same pay, and never "with friends".
    expect(soloPayRoom(party({ referee: true, size: 1, partyCode: "" }))).toBe("room");
    expect(gameOf(party({ referee: true, size: 1, partyCode: "" })).soloPay).toBe("room");
    // (Our server plays its boss, so its coins never say a player's device did: no (i), its row read back too. The Hidden Boss's room keeps it.)
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const paid = async (rec: ReturnType<typeof raid>, code: string) => (await grantXp(sql, ann.id, { ...gameOf(rec), key: `lobby:${code}:1` }))!;
    const santa = await paid(party({ referee: true, size: 1, partyCode: "" }), "SANTA");
    expect(coinStripView(santa)).toMatchObject({ total: 16, line: "This boss fight earns up to 30 coins a day." });
    expect(coinStripView(santa).info).toBeUndefined();
    expect(readPlayCoins(JSON.stringify(santa.coins))).toEqual(santa.coins);
    expect(coinStripView(await paid(party({ room: true, partyCode: "" }), "HIDDE")).info).toEqual({ kind: "room", pays: true });
    const later = await paid(party({ referee: true, size: 1, partyCode: "" }), "LATER");
    expect(coinStripView(later)).toEqual({ total: 0, parts: [], today: "", why: "You've earned today's 30 coins, shared with solo games." });
    // A raid of one person, one who left included, or one account on two devices: alone.
    expect(soloPayRoom(raid("p1"))).toBe("alone");
    expect(gameOf(raid("p1")).soloPay).toBe("alone");
    const twoSeats = raid("p1", "p2");
    twoSeats.accounts = { p1: "u-p1", p2: "u-p1" };
    expect(soloPayRoom(twoSeats)).toBe("alone");
    const leftAlone = raid("p1");
    leftAlone.left = [{ id: "p1b", name: "p1b", token: "t", how: "resigned", at: T0, result: null }];
    leftAlone.accounts = { p1: "u-p1", p1b: "u-p1" };
    expect(soloPayRoom(leftAlone)).toBe("alone");
    // Two people: not alone, and one who left after move 1 counts too (an honest checker who dropped looks the same). One who left
    // before move 1 (`early`) never checked a boss move, so doesn't (the review of #1204, S1: a second account resigning at the start).
    expect(soloPayRoom(raid("p1", "p2"))).toBeNull();
    const left = raid("p1");
    left.left = [{ id: "p2", name: "p2", token: "t", how: "resigned", at: T0, result: null }];
    left.accounts = { p1: "u-p1", p2: "u-p2" };
    expect(soloPayRoom(left)).toBeNull();
    const early = raid("p1");
    early.left = [{ id: "p2", name: "p2", token: "t", how: "early", at: T0, result: null }];
    early.accounts = { p1: "u-p1", p2: "u-p2" };
    expect(soloPayRoom(early)).toBe("alone");
    expect(gameOf(early).soloPay).toBe("alone");
    const blip = raid("p1", "p2");
    blip.unvouched = "the checker didn't answer: the boss's move with no second device to check it";
    expect(gameOf(blip)).toMatchObject({ cap: "solo" });
    expect(gameOf(blip)).not.toHaveProperty("soloPay");
    // Not a raid: a 50 v 50 or Classic lobby of one is neither.
    const crowd = raid("p1");
    crowd.overrides = { mode: "crowd" };
    expect(soloPayRoom(crowd)).toBeNull();
  });

  it("squads-do: XP with the result row, once, whatever the retries; a test lobby's (not recorded) none", async () => {
    const { writeReward } = await import("../src/squads-do.ts");
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const reward = { playerId: "p1", userId: ann.id, squadId: 0, placement: 1 as const, coins: 0, crates: 0, recorded: true, moves: 12, playMs: 14 * MIN };
    await writeReward(sql, "SQUAD", T0, reward, T0 + MIN, true);
    await writeReward(sql, "SQUAD", T0, reward, T0 + 2 * MIN, true);
    expect(await xpOf(sql, ann.id)).toBe(190);
    // (Its coins, Nov 25: 1.8 of its 14 minutes and 1st place's 40, never the win's 15 too; once, whatever the retries.)
    expect(await gameXpOf(sql, ann.id, "SQUAD", T0 + 3 * MIN)).toEqual({
      before: 0,
      after: 190,
      levelBefore: 1,
      levelAfter: 1,
      parts: [{ label: "14 min", xp: 140 }, { label: "Win", xp: 50 }],
      coins: { play: 25, bonus: 40, parts: [{ label: "1st place", coins: 40 }], step: 0, today: { play: 25, bonus: 40 } },
    });
    expect((await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", ann.id))!.coins).toBe(65);
    const bo = await signedIn(sql, "bo@example.com");
    await writeReward(sql, "SQUAB", T0, { ...reward, userId: bo.id, recorded: false }, T0, true);
    expect(await xpOf(sql, bo.id)).toBe(0);
    await writeReward(sql, "SQUAC", T0, { ...reward, userId: bo.id, placement: 5 as const, resigned: true, moves: 4 }, T0, true);
    expect(await gameXpOf(sql, bo.id, "SQUAC", T0)).toMatchObject({ none: "resigned", coins: { play: 0, bonus: 0, none: "resigned" } });
    await writeReward(sql, "SQUAD", T0, { ...reward, userId: bo.id, abandoned: true }, T0, true);
    expect(await gameXpOf(sql, bo.id, "SQUAD", T0)).toMatchObject({ none: "left" });
  });
});
