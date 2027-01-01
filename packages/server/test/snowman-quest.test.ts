import { describe, expect, it, vi } from "vitest";
import { CHROMAS, DEFAULT_SETTINGS, FAIRPLAY, SHOP, SNOWMAN_PRIZE, capsuleRoll, SNOWMAN_MATCH, SNOWMAN_WALL, snowmanClockSeconds, WALL_SHORT, WALL_SIGN_IN, mulberry32, pickWallTokens, pickableBossCrates, snowmanMatchSettings, tokenBosses, wallHave, wallLine, wallTakenLine, type BossDef, type Settings } from "@chessroyale/core";
import { BOSS_MOVE_ALONE_MS, SNOWMAN_BEATS, bossTurnShowMs, legalMoves, type MatchRunner, type MoveScore, type NetBoss, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";
import type { Phase2SearchRequest } from "../src/bosses/recluse.ts";
import { library } from "./lobby-fixture.ts";
import { createGuest, ensureSchema, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { grantTestItems } from "../src/boss-tokens.ts";
import { caseOf, type FairRecord } from "../src/fairplay.ts";
import { championsOf } from "../src/champions-schema.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { lockerState } from "../src/locker.ts";
import { holdOf, prizeOf, refereedParty, releaseHold, voidHold, type SantaLimits } from "../src/santa-match.ts";
import { GOLDEN_PRESENT, SNOWMAN, SNOWMAN_WALL_FIRST, breakSnowmanWall, breakWallResponse, championShownResponse, giveSnowmanTest, grantGoldenPresent, presentChampion, settleSnowmanWin, snowmanQuestResponse, snowmanWallBroken, startSnowmanMatch, wallTaken } from "../src/snowman-quest.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it. As santa-match.test.ts.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, serverAllMovesAt: async () => null, warmEngine: async () => false }));
const { refereedWin, santaWin } = await import("../src/lobby-do.ts");

/**
 * The Abominable Snowman's side quest on the server (snowman-quest.ts; docs/areas/snowman-quest.md): his wall of ice (one token of each
 * live boss spent once, atomically, never short), his refereed match's start (only past a broken wall, his 3-minute settings, Santa's
 * two limits), and the golden present (a boss crate of every live boss, granted once on a clean refereed win, else held for a person).
 */

const T0 = 1_800_000_000_000;

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, T0, "Maya");
  return { sql, user };
}
const tokens = async (sql: Sql, id: string): Promise<Record<string, number>> =>
  Object.fromEntries((await sql.all<{ boss: string; n: number }>("SELECT boss, n FROM boss_tokens WHERE user_id = ?", id)).map((r) => [r.boss, r.n]));
/** `n` tokens of each of `bosses` (an admin's test grant: up to 10 at once). */
async function give(sql: Sql, id: string, bosses: readonly BossDef[], n = 1) {
  for (const b of bosses) expect(await grantTestItems(sql, id, { boss: b.id, tokens: n })).toEqual({ ok: true });
}
const body = async (r: Response) => (await r.json()) as Record<string, unknown>;
const presentCrates = async (sql: Sql, id: string) => (await lockerState(sql, id)).bossCrates;
const clean: FairRecord = { summary: { score: 0, counted: 30, perf: 1500 } as FairRecord["summary"], verdict: { level: "none", reasons: [] } as FairRecord["verdict"], acted: "none" };
const flagged: FairRecord = { ...clean, summary: { ...clean.summary, score: FAIRPLAY.levels.watch } };

/** The bosses whose tokens the tests hand out: the inventory's own list (core tokenBosses), the first `n` of it. */
const bosses = (n?: number): BossDef[] => tokenBosses().slice(0, n);
/** Enough tokens to break the wall: one each of the first five bosses. */
const five = () => bosses(SNOWMAN_WALL.tokens);

describe("his wall: 5 boss tokens picked at random, spent once", () => {
  it("costs 5 tokens, a setting, and the card says so with how many you have", () => {
    expect(SNOWMAN_WALL.tokens).toBe(5);
    expect(wallLine(0)).toBe("Breaking it costs 5 boss tokens. You have 0.");
    expect(wallLine(12)).toBe("Breaking it costs 5 boss tokens. You have 12.");
    expect(WALL_SHORT).toBe("You need 5 boss tokens to break this wall.");
  });

  it("picks 5 of the tokens held, each token once, at random, in the roster's order; fewer than 5 is no pick", () => {
    const [a, b, c] = bosses(3).map((x) => x.id);
    const held = { [a!]: 3, [b!]: 1, [c!]: 2 };
    expect(wallHave(held)).toBe(6);
    // (A token of no boss in the inventory's list never counts.)
    expect(wallHave({ ...held, "not-a-boss": 4 })).toBe(6);
    expect(pickWallTokens({ [a!]: 4 }, mulberry32(1))).toBeNull();
    const order = new Map(tokenBosses().map((x, i) => [x.id, i]));
    const seen = new Set<string>();
    const rand = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const p = pickWallTokens(held, rand)!;
      expect(p).toHaveLength(5);
      // (Never more of a boss than held, and in the roster's order.)
      for (const id of [a!, b!, c!]) expect(p.filter((x) => x === id).length).toBeLessThanOrEqual(held[id]!);
      expect([...p].sort((x, y) => order.get(x)! - order.get(y)!)).toEqual(p);
      seen.add(p.join(","));
    }
    // (Random: each of the three ways to leave one token behind (one of a's, b's or c's) comes up, as a uniform pick of 5 of 6 does.)
    expect(seen.size).toBe(3);
    // (Exactly 5 held: all of them.)
    expect(pickWallTokens({ [a!]: 2, [b!]: 3 }, mulberry32(3))).toEqual([a, a, b, b, b]);
  });

  it("says which tokens it took", () => {
    const [a, b, c, d, e] = bosses(5).map((x) => x.id);
    const name = (id: string) => tokenBosses().find((x) => x.id === id)!;
    expect(wallTakenLine([a!, b!, c!, d!, e!])).toMatch(/^It took one token each from [^,]+, [^,]+, [^,]+, [^,]+ and [^,]+\.$/);
    expect(wallTakenLine([a!, a!, a!, a!, a!])).toMatch(/^It took 5 of your .+ tokens\.$/);
    expect(wallTakenLine([a!, a!, b!, c!, d!])).toMatch(/^It took 2 tokens from .+ and one each from .+, .+ and .+\.$/);
    expect(wallTakenLine([a!, a!, a!, b!, b!])).toMatch(/^It took 3 tokens from .+ and 2 from .+\.$/);
    expect(wallTakenLine([a!, a!, a!, a!, b!])).toMatch(/^It took 4 tokens from .+ and one from .+\.$/);
    expect(name(a!)).toBeTruthy();
  });

  it("refuses under 5, spending nothing, and says how many you have", async () => {
    const { sql, user } = await world();
    expect(await breakSnowmanWall(sql, user.id, T0)).toEqual({ wall: "short", have: 0 });
    await give(sql, user.id, bosses(2), 2);
    const before = await tokens(sql, user.id);
    expect(await breakSnowmanWall(sql, user.id, T0)).toEqual({ wall: "short", have: 4 });
    expect(await tokens(sql, user.id)).toEqual(before);
    expect(await snowmanWallBroken(sql, user.id)).toBe(false);
    expect(await wallTaken(sql, user.id)).toBeNull();
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("with 5 or more, spends exactly 5 of them at random, the ledger agreeing, broken for good; a replay spends nothing", async () => {
    const { sql, user } = await world();
    await give(sql, user.id, bosses(4), 3);
    const before = await tokens(sql, user.id);
    const r = await breakSnowmanWall(sql, user.id, T0, mulberry32(11));
    expect(r.wall).toBe("broken");
    const taken = (r as { taken: string[] }).taken;
    expect(taken).toHaveLength(5);
    const after = await tokens(sql, user.id);
    for (const id of Object.keys(before)) expect(before[id]! - after[id]!, id).toBe(taken.filter((t) => t === id).length);
    expect(await snowmanWallBroken(sql, user.id)).toBe(true);
    expect(await wallTaken(sql, user.id)).toEqual(taken);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
    // Again (a retry, another device): nothing more is spent, and it says what the break took, read alone with nothing written.
    const writes = [vi.spyOn(sql, "run"), vi.spyOn(sql, "batch")];
    expect(await breakSnowmanWall(sql, user.id, T0 + 1, mulberry32(99))).toEqual({ wall: "had", taken });
    for (const w of writes) (expect(w).not.toHaveBeenCalled(), w.mockRestore());
    expect(await tokens(sql, user.id)).toEqual(after);
    // (And with fewer than 5 left by then: still what it took, never "short".)
    await sql.run("UPDATE boss_tokens SET n = 0 WHERE user_id = ?", user.id);
    expect(await breakSnowmanWall(sql, user.id, T0 + 2)).toEqual({ wall: "had", taken });
  });

  it("two taps at once spend once", async () => {
    const { sql, user } = await world();
    await give(sql, user.id, bosses(10), 1);
    const both = await Promise.all([breakSnowmanWall(sql, user.id, T0), breakSnowmanWall(sql, user.id, T0)]);
    expect(both.map((r) => r.wall).sort()).toEqual(["broken", "had"]);
    // (Both answer the one break's tokens.)
    expect((both[0] as { taken: string[] }).taken).toEqual((both[1] as { taken: string[] }).taken);
    expect(Object.values(await tokens(sql, user.id)).reduce((x, y) => x + y, 0)).toBe(5);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("a token spent beside it between its look and its spend: it picks again from what's there, never short of 5", async () => {
    const { sql, user } = await world();
    await give(sql, user.id, bosses(6), 1);
    // (Its first pick, from the same random numbers: one of those tokens goes as the op goes in, as a buy beside it would, so its guard
    // fails and nothing of that try is spent.)
    const gone = pickWallTokens(await tokens(sql, user.id), mulberry32(5))![0]!;
    const realBatch = sql.batch.bind(sql);
    let tries = 0;
    sql.batch = async (stmts) => {
      if (++tries === 1) await sql.run("UPDATE boss_tokens SET n = 0 WHERE user_id = ? AND boss = ?", user.id, gone);
      return realBatch(stmts);
    };
    const r = await breakSnowmanWall(sql, user.id, T0, mulberry32(5));
    sql.batch = realBatch;
    expect(tries).toBe(2);
    expect(r.wall).toBe("broken");
    expect((r as { taken: string[] }).taken).toHaveLength(5);
    expect((r as { taken: string[] }).taken).not.toContain(gone);
    // (No ledger check here: the token taken beside it was this test's own write, outside the ledger.)
    expect(Object.values(await tokens(sql, user.id)).reduce((x, y) => x + y, 0)).toBe(0);
  });

  it("its route: an account needed, under 5 refused with how many you have, then broken with what it took", async () => {
    const { sql, user } = await world();
    expect((await breakWallResponse(sql, undefined, T0)).status).toBe(401);
    expect(await body(await breakWallResponse(null, user.id, T0))).toEqual({ message: WALL_SIGN_IN });
    await give(sql, user.id, bosses(3), 1);
    const short = await breakWallResponse(sql, user.id, T0);
    expect(short.status).toBe(409);
    expect(await body(short)).toEqual({ message: WALL_SHORT, have: 3, cost: 5 });
    await give(sql, user.id, bosses(3), 1);
    const ok = await breakWallResponse(sql, user.id, T0);
    expect(ok.status).toBe(200);
    const got = await body(ok);
    expect(got.wall).toBe("broken");
    expect(got.taken).toHaveLength(5);
  });

  it("GET says the wall, what it costs, how many you have, what it took once broken, and where the golden present is", async () => {
    const { sql, user } = await world();
    expect(await body(await snowmanQuestResponse(null, undefined))).toEqual({ wall: "standing", cost: 5, have: 0, prize: "open", signedIn: false });
    await give(sql, user.id, bosses(2), 3);
    expect(await body(await snowmanQuestResponse(sql, user.id))).toEqual({ wall: "standing", cost: 5, have: 6, prize: "open", signedIn: true });
    const r = (await breakSnowmanWall(sql, user.id, T0)) as { taken: string[] };
    expect(await body(await snowmanQuestResponse(sql, user.id))).toEqual({ wall: "broken", cost: 5, have: 1, taken: r.taken, prize: "open", signedIn: true });
  });
});

describe("his refereed match: only past a broken wall, on his 3-minute clock", () => {
  it("is his own settings: him at Maia 1800, on one 3-minute clock for the whole match", () => {
    const s = snowmanMatchSettings();
    expect([s.bossId, s.bossAloneMaia, s.bossMatchClockSeconds, s.timeBankSeconds, s.timeIncrementSeconds, s.bossClock, s.lobbySize]).toEqual([SNOWMAN_MATCH.boss, 1800, 180, 180, 0, true, 1]);
  });

  it("refuses with no account, and with the wall standing; starts a refereed lobby of one past it", async () => {
    const { sql, user } = await world();
    const made: { overrides: Record<string, unknown>; party: Record<string, unknown> }[] = [];
    const make = async (_code: string, overrides: unknown, party: unknown) => (made.push({ overrides: overrides as Record<string, unknown>, party: party as Record<string, unknown> }), true);
    const limits: SantaLimits = { sql, live: async () => true };
    expect((await startSnowmanMatch(undefined, make, limits, T0)).status).toBe(401);
    const standing = await startSnowmanMatch(user.id, make, limits, T0);
    expect(standing.status).toBe(403);
    expect(await body(standing)).toEqual({ message: SNOWMAN_WALL_FIRST, wall: "standing" });
    expect(made).toEqual([]);
    await give(sql, user.id, five(), 1);
    await breakSnowmanWall(sql, user.id, T0);
    const r = await startSnowmanMatch(user.id, make, limits, T0 + 10);
    expect(r.status).toBe(200);
    expect(await body(r)).toMatchObject({ seat: 0 });
    expect(made[0]!.overrides).toMatchObject({ bossId: SNOWMAN_MATCH.boss, timeBankSeconds: 180 });
    expect(made[0]!.party).toMatchObject({ referee: true, size: 1 });
    // (One at a time: his own table's limit, as Santa's.)
    const again = await startSnowmanMatch(user.id, make, limits, T0 + 20);
    expect(again.status).toBe(409);
    expect(await body(again)).toMatchObject({ message: SNOWMAN.on, limit: "on" });
    expect((await sql.all("SELECT lobby FROM snowman_matches WHERE user_id = ?", user.id)).length).toBe(1);
    expect((await sql.all("SELECT lobby FROM santa_matches WHERE user_id = ?", user.id)).length).toBe(0);
  });

  it("only a vouched, refereed win against him, asked for and played, reaches his prize", () => {
    const rec = { party: { referee: true }, overrides: { bossId: SNOWMAN_MATCH.boss } } as unknown as Parameters<typeof refereedWin>[0];
    const won = { result: { teamWon: true, bossId: SNOWMAN_MATCH.boss } } as unknown as Parameters<typeof refereedWin>[1];
    expect(refereedWin(rec, won, SNOWMAN_MATCH.boss)).toBe(true);
    expect(santaWin(rec, won)).toBe(false);
    expect(refereedWin({ ...rec, unvouched: "no engine server here" } as typeof rec, won, SNOWMAN_MATCH.boss)).toBe(false);
    expect(refereedWin({ ...rec, overrides: { ...rec.overrides, tested: true } } as typeof rec, won, SNOWMAN_MATCH.boss)).toBe(false);
    expect(refereedWin(rec, { result: { teamWon: true, bossId: "gingerbread" } } as typeof won, SNOWMAN_MATCH.boss)).toBe(false);
    expect(refereedWin(rec, { result: { teamWon: true, abandoned: true, bossId: SNOWMAN_MATCH.boss } } as typeof won, SNOWMAN_MATCH.boss)).toBe(false);
  });
});

describe("the golden present: a boss crate of every live boss, once, or a hold for a person", () => {
  const every = () => Object.fromEntries(pickableBossCrates().map((c) => [c.id, 1]));

  it("grants one crate of every live boss once per account ever: a retried save answers the same, a second win grants nothing", async () => {
    const { sql, user } = await world();
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("open");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean })).toBe("granted");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0 + 1, fair: clean })).toBe("granted");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 2, fair: clean })).toBe("had");
    expect(await presentCrates(sql, user.id)).toEqual(every());
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("granted");
    expect(await grantGoldenPresent(sql, user.id, "lobby:BBBBB:2", T0 + 3)).toEqual({ granted: false });
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
  });

  it("holds a flagged win for a person, with a watch case by its own source; a person releases it once", async () => {
    const { sql, user } = await world();
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged })).toBe("held");
    expect(await presentCrates(sql, user.id)).toEqual({});
    expect(await holdOf(GOLDEN_PRESENT, sql, user.id)).toMatchObject({ match_id: "lobby:AAAAA:1", status: "held" });
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("held");
    expect((await caseOf(sql, user.id))?.status).toBe("watch");
    const log = await sql.all<{ by: string; reason: string }>("SELECT by, reason FROM fairplay_log WHERE user_id = ?", user.id);
    expect(log.some((l) => l.by === "snowman" && /^Golden present held \(the Abominable Snowman's match lobby:AAAAA:1\)/.test(l.reason))).toBe(true);
    expect(await releaseHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "Looked at the match: a clean win.", T0 + 5)).toEqual({ ok: true, granted: true });
    expect(await presentCrates(sql, user.id)).toEqual(every());
    expect(await releaseHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "Again, by mistake.", T0 + 6)).toMatchObject({ ok: false });
    expect(await presentCrates(sql, user.id)).toEqual(every());
  });

  it("a hold closed without it grants nothing; its own watch alone doesn't hold a later clean win", async () => {
    const { sql, user } = await world();
    await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    expect(await voidHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "The engine's moves, every one.", T0 + 5)).toEqual({ ok: true });
    expect(await presentCrates(sql, user.id)).toEqual({});
    expect(await prizeOf(GOLDEN_PRESENT, sql, user.id)).toBe("open");
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 10, fair: clean })).toBe("granted");
    expect(await presentCrates(sql, user.id)).toEqual(every());
  });

  it("is in the account's download and goes with the account", async () => {
    const { sql, user } = await world();
    await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:AAAAA:1", at: T0, fair: flagged });
    const data = (await accountDownload(sql, user, T0 + 20)) as { snowmanQuest: { goldenPresentHold: Record<string, unknown>; snowmanMatches: Record<string, unknown>[] } };
    expect(data.snowmanQuest.goldenPresentHold).toEqual({ match_id: "lobby:AAAAA:1", held_at: new Date(T0).toISOString(), status: "held", decided_at: null });
    await give(sql, user.id, five(), 1);
    await breakSnowmanWall(sql, user.id, T0 + 5);
    expect((await startSnowmanMatch(user.id, async () => true, { sql, live: async () => true }, T0 + 10)).status).toBe(200);
    const d2 = (await accountDownload(sql, user, T0 + 20)) as typeof data;
    expect(d2.snowmanQuest.snowmanMatches).toMatchObject([{ started_at: new Date(T0 + 10).toISOString(), over_at: null }]);
    await deleteAccount(sql, user, T0 + 40);
    expect(await sql.all("SELECT * FROM snowman_prize_holds")).toEqual([]);
    expect(await sql.all("SELECT * FROM snowman_matches")).toEqual([]);
    expect(await settleSnowmanWin(sql, { userId: user.id, matchId: "lobby:BBBBB:2", at: T0 + 50, fair: clean })).toBe("gone");
  });
});

describe("him as a champion, in the golden present's own op (Eric, Dec 27)", () => {
  const HIM = SNOWMAN_PRIZE.champion;
  const win = (user: { id: string }, n: number, fair = clean) => ({ userId: user.id, matchId: `lobby:AAAAA:${n}`, at: T0 + n, fair });
  const his = async (sql: Sql, id: string) => (await championsOf(sql, id)).owned.filter((c) => c.champion === HIM);
  const own = (sql: Sql, id: string, chromas: readonly string[]) => Promise.all(chromas.map((c) => sql.run("INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES (?, ?, ?, 1, 0)", id, HIM, c)));

  it("the first clean win gives him once, in one color, never tradeable, with the crates in one op", async () => {
    const { sql, user } = await world();
    expect(await settleSnowmanWin(sql, win(user, 1))).toBe("granted");
    expect(await settleSnowmanWin(sql, win(user, 1))).toBe("granted");
    expect(await settleSnowmanWin(sql, win(user, 2))).toBe("had");
    const got = await his(sql, user.id);
    expect(got).toEqual([{ champion: HIM, chroma: expect.any(String), noTrade: true }]);
    const ops = await sql.all<{ op_id: string; asset_kind: string }>("SELECT op_id, asset_kind FROM ledger WHERE reason = 'golden present'");
    expect(new Set(ops.map((o) => o.op_id)).size).toBe(1);
    expect(ops.filter((o) => o.asset_kind === "champion")).toHaveLength(1);
    expect(ops).toHaveLength(pickableBossCrates().length + 1);
    expect(await ledgerMismatches(sql, user.id)).toEqual([]);
    expect([...SHOP.champions.roll, ...capsuleRoll()]).not.toContain(HIM);
  });

  it("whatever holds the present holds him: nothing while it's held or closed, both when it's released", async () => {
    const { sql, user } = await world();
    await settleSnowmanWin(sql, win(user, 1, flagged));
    expect(await his(sql, user.id)).toEqual([]);
    expect(await presentChampion(sql, user.id)).toBeNull();
    await voidHold(GOLDEN_PRESENT, sql, user.id, "admin:a@example.com", "The engine's moves, every one.", T0 + 5);
    expect(await his(sql, user.id)).toEqual([]);
    const other = await world();
    await settleSnowmanWin(other.sql, win(other.user, 1, flagged));
    await releaseHold(GOLDEN_PRESENT, other.sql, other.user.id, "admin:a@example.com", "Looked at the match: a clean win.", T0 + 5);
    expect(await presentChampion(other.sql, other.user.id)).toEqual((await his(other.sql, other.user.id))[0]);
  });

  it("never a color the account has; one taken between the roll and the op rolls again; with all of them, the crates alone", async () => {
    const all = CHROMAS.map((c) => c.id);
    const one = await world();
    await own(one.sql, one.user.id, all.slice(1));
    // (The first roll's color goes to the account just before its op goes in.)
    let raced = false;
    const { sql, user } = await world();
    const racing: Sql = { ...sql, batch: async (s) => (!raced && s.some((x) => x.sql.includes("INSERT INTO champions")) && ((raced = true), await own(sql, user.id, [all[0]!])), sql.batch(s)) };
    expect(await grantGoldenPresent(racing, user.id, "lobby:AAAAA:1", T0, () => 0)).toEqual({ granted: true });
    expect(raced).toBe(true);
    expect((await his(sql, user.id)).map((c) => c.chroma).sort()).toEqual([all[0], all[1]].sort());
    expect(await grantGoldenPresent(one.sql, one.user.id, "lobby:AAAAA:1", T0)).toEqual({ granted: true });
    expect((await his(one.sql, one.user.id)).map((c) => c.chroma).sort()).toEqual([...all].sort());
    const full = await world();
    await own(full.sql, full.user.id, all);
    expect(await grantGoldenPresent(full.sql, full.user.id, "lobby:AAAAA:1", T0)).toEqual({ granted: true });
    expect(await presentCrates(full.sql, full.user.id)).toEqual(Object.fromEntries(pickableBossCrates().map((c) => [c.id, 1])));
    expect(await presentChampion(full.sql, full.user.id)).toBeNull();
  });

  it("the maze is told of him until his opening was watched, and only an account whose present gave him can say so", async () => {
    const { sql, user } = await world();
    const quest = async () => body(await snowmanQuestResponse(sql, user.id));
    expect((await championShownResponse(sql, undefined)).status).toBe(401);
    await championShownResponse(sql, user.id, T0);
    expect(await sql.all("SELECT * FROM snowman_champion_shown")).toEqual([]);
    expect(await quest()).not.toHaveProperty("champion");
    await settleSnowmanWin(sql, win(user, 1));
    expect((await quest()).champion).toEqual((await his(sql, user.id))[0]);
    await championShownResponse(sql, user.id, T0 + 5);
    await championShownResponse(sql, user.id, T0 + 9);
    expect(await quest()).toMatchObject({ prize: "granted" });
    expect(await quest()).not.toHaveProperty("champion");
    const data = (await accountDownload(sql, user, T0 + 20)) as { snowmanQuest: { snowmanChampionShown: unknown } };
    expect(data.snowmanQuest.snowmanChampionShown).toEqual({ shown_at: new Date(T0 + 5).toISOString() });
    await deleteAccount(sql, user, T0 + 40);
    expect(await sql.all("SELECT * FROM snowman_champion_shown")).toEqual([]);
    expect(await sql.all("SELECT * FROM champions")).toEqual([]);
  });

  it("an admin's test grant gives him once, and leaves the prize to win", async () => {
    const { sql, user } = await world();
    const got = await giveSnowmanTest(sql, user.id, T0);
    expect(got).toMatchObject({ champion: HIM, noTrade: true });
    expect(await giveSnowmanTest(sql, user.id, T0 + 1)).toEqual(got);
    expect(await his(sql, user.id)).toEqual([got]);
    expect(await presentChampion(sql, user.id)).toBeNull();
    expect(await settleSnowmanWin(sql, win(user, 1))).toBe("granted");
    expect(await his(sql, user.id)).toHaveLength(2);
    expect(await giveSnowmanTest(sql, "nobody", T0)).toBeNull();
  });
});

describe("his match on the server: refereed as Santa's, his powers at work, the device asked nothing", () => {
  /**
   * His refereed lobby (as santa-match.test.ts's harness), every search answered at once by a stand-in engine server (`hold.on`: none
   * answered while it's set; `hold.his`: his moves' searches alone held). `clock`: his clock's seconds (a test switch's shorter one), else
   * his 3 minutes. `jump`: time passes with no alarm (a Durable Object's alarm can come late); `answerHeld`: the held searches answered now.
   */
  function snowmanMatch(clock?: number, more: Partial<Settings> = {}) {
    let now = 1_000_000;
    const inbox: ServerMessage[] = [];
    const searches: Phase2SearchRequest[] = [];
    const asked: Phase2SearchRequest[] = [];
    const hold = { on: false, his: false };
    const overrides = JSON.parse(JSON.stringify({ ...snowmanMatchSettings(clock), ...more }));
    const core = new LobbyCore(
      newLobbyRecord("SNOWY", now, overrides, refereedParty(SNOWMAN, "u0", "pass0", now)),
      {
        now: () => now,
        send: (id, msg) => void (id === "p1" && inbox.push({ ...msg, now } as ServerMessage)),
        phase2Search: (req: Phase2SearchRequest) => void (searches.push(req), asked.push(req)),
        warmEngine: () => {},
        phase2NoResult: () => {},
      },
      library,
      mulberry32(11),
      { ...DEFAULT_SETTINGS, ...overrides, boardIntroSeconds: 0 } as Settings,
    );
    const answer = (q: Phase2SearchRequest) => core.phase2Searched(q.id, legalMoves(q.fen).map((m, i): MoveScore => ({ move: m, expected: i === 0 ? 0.6 : 0.4 })));
    const advance = (ms: number) => {
      const to = now + ms;
      const drain = () => {
        for (let i = 0; i < 20 && !hold.on; i++) {
          const due = searches.filter((q) => !(hold.his && q.id.startsWith("p1-")));
          if (!due.length) break;
          for (const q of due) (searches.splice(searches.indexOf(q), 1), answer(q));
        }
      };
      drain();
      while (core.nextAlarm !== null && core.nextAlarm <= to) {
        now = Math.max(now, core.nextAlarm);
        core.alarm();
        drain();
      }
      now = to;
    };
    expect(core.connect(undefined, "Maya", "computer", false, 1500, undefined, "u0", null, null, false, { pass: "pass0", seat: 0 })).toMatchObject({ ok: true });
    const runner = () => (core as unknown as { runner: MatchRunner }).runner;
    const fen = () => runner().boards.get(runner().state.boards[0]!)!.fen;
    const toTurn = () => {
      for (let i = 0; i < 200 && !(core.record.phase === "play" && core.record.round && !core.record.round.picks["p1"]); i++) advance(500);
      return core.record.phase === "play";
    };
    const jump = (ms: number) => void (now += ms);
    const answerHeld = () => {
      for (const q of searches.splice(0)) answer(q);
    };
    return { core, inbox, asked, advance, jump, answerHeld, runner, fen, toTurn, hold, now: () => now };
  }

  it("plays his moves and scores your turns from the engine server's searches alone, freezes your pieces, and stays the server's word", () => {
    const m = snowmanMatch();
    expect(m.toTurn()).toBe(true);
    expect(m.runner().boss?.id).toBe(SNOWMAN_MATCH.boss);
    expect([m.core.record.overrides?.timeBankSeconds, m.core.record.overrides?.timeIncrementSeconds, m.core.record.overrides?.bossMatchClockSeconds]).toEqual([180, 0, 180]);
    const kinds = new Set<string>();
    let frozenTurns = 0;
    for (let t = 0; t < 16 && m.toTurn(); t++) {
      const boss = m.runner().boss!;
      for (const e of boss.powers?.events ?? []) kinds.add(e.kind);
      const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
      if (allowed.length < legalMoves(m.fen()).length) frozenTurns++;
      m.advance(2000);
      m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
      m.advance(3000);
    }
    // (His Snowball came, and its turns left your frozen piece's moves out.)
    expect(kinds.has("snowball")).toBe(true);
    expect(frozenTurns).toBeGreaterThan(0);
    // (Every search the referee's, and nothing asked of a device.)
    expect(m.asked.length).toBeGreaterThan(10);
    expect(m.asked.every((q) => q.referee === true && !q.boss)).toBe(true);
    for (const t of ["scoreRequest", "bossBrain", "prefetch", "bossRequest"]) expect(m.inbox.filter((x) => x.t === t), t).toEqual([]);
    expect(m.core.record.unvouched).toBeUndefined();
    // (Your turns' fair record, the frozen turns among them as his powers' skips.)
    expect(m.core.record.fair!["p1"]!.length).toBeGreaterThan(5);
  });

  /** The results message, if the match has ended. */
  const results = (m: ReturnType<typeof snowmanMatch>) => m.inbox.find((x) => x.t === "results") as (ServerMessage & { t: "results"; now: number; timeout?: boolean; bossResult?: string }) | undefined;
  /** Your turn's round message, the latest. */
  const lastRound = (m: ReturnType<typeof snowmanMatch>) => m.inbox.filter((x) => x.t === "round").at(-1) as ServerMessage & { t: "round"; deadline: number; startsAt: number };

  it("starts with the first turn after his entrance and runs through his turns: every turn's deadline is the clock's one end", () => {
    const m = snowmanMatch();
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    expect(end).toBeGreaterThan(0);
    // (Started as that turn began: all 3 minutes from then, the bank all of it.)
    expect(end - lastRound(m).startsAt).toBeLessThanOrEqual(180_000);
    expect(lastRound(m).deadline).toBe(end);
    // (The app reads it from his view.)
    expect((lastRound(m) as unknown as { boss: { clockEndsAt?: number } }).boss.clockEndsAt).toBe(end);
    for (let t = 0; t < 3 && m.toTurn(); t++) {
      m.advance(4000);
      const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
      m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
      m.advance(3000);
      expect(m.toTurn()).toBe(true);
      // (No increment, no reset after his move: the same end, the bank what's left of it.)
      expect(lastRound(m).deadline).toBe(end);
      expect(m.runner().teamBankMs()).toBe(end - lastRound(m).startsAt);
    }
    expect(m.runner().matchClockEndsAt()).toBe(end);
  });

  it("his clock out on a turn with no move in: that turn is in your moves for the review, before the results (Dec 24)", () => {
    const m = snowmanMatch();
    expect(m.toTurn()).toBe(true);
    const fen = m.fen();
    m.advance(m.runner().matchClockEndsAt()! - m.now() + 60_000);
    const mine = m.inbox.filter((x) => x.t === "myMoves").at(-1) as (ServerMessage & { t: "myMoves" }) | undefined;
    expect(results(m)).toMatchObject({ timeout: true, bossResult: "boss" });
    expect(mine!.moves).toMatchObject([{ fen, move: null, loss: null }]);
  });

  /** His scene's message: the board held for his blizzard, lost on time, until the results. */
  const scene = (m: ReturnType<typeof snowmanMatch>) => m.inbox.find((x) => x.t === "boss" && (x as { timeUp?: boolean }).timeUp) as (ServerMessage & { t: "boss"; now: number; until: number }) | undefined;

  it("run out on your turn: lost on time at the clock's end, no move played for you; his scene, then the results", () => {
    const m = snowmanMatch(10);
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    const plies = m.runner().boards.get(m.runner().state.boards[0]!)!.history.length;
    m.advance(end - m.now() + 2000);
    // (At its end, give or take the late pick's grace and the round's scores: never seconds later.)
    const sc = scene(m)!;
    expect(sc.now - end).toBeLessThan(2000);
    expect(sc.until - sc.now).toBe(SNOWMAN_BEATS.timeUp.total);
    expect((sc as unknown as { boss: { result?: string } }).boss.result).toBe("boss");
    expect(results(m)).toBeUndefined();
    // (A lobby restored during the hold has a fresh runner, which never saw the battle end on time: the results still say so. The browser
    // check found it: the Durable Object restores its lobby between events.)
    m.runner().bossTimedOut = false;
    m.advance(SNOWMAN_BEATS.timeUp.total + 3000);
    const r = results(m);
    expect(r).toMatchObject({ timeout: true, bossResult: "boss" });
    expect(r!.now).toBe(sc.until);
    expect(m.runner().boards.get(m.runner().state.boards[0]!)!.history.length).toBe(plies);
    expect(m.runner().bossTimedOut).toBe(true);
  });

  it("run out on your turn with the engine server silent: his scene still starts within a second, never after a wait for scores (Eric, Dec 22: \"not 20\")", () => {
    const m = snowmanMatch(10);
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    m.hold.on = true;
    // (The turn's scores asked for again and never answered: before, the end waited 20 s for each try, a minute at most, then "no result".)
    m.core.record.refScore = undefined;
    m.advance(end - m.now() + 1000);
    expect(scene(m)!.now - end).toBeLessThan(1000);
    m.advance(SNOWMAN_BEATS.timeUp.total + 3000);
    expect(results(m)).toMatchObject({ timeout: true, bossResult: "boss" });
  });

  it("a move in just before 0:00 whose scores don't come: his scene within two seconds; a mating move is waited for and wins", () => {
    const m = snowmanMatch(10);
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
    m.hold.on = true;
    m.core.record.refScore = undefined;
    m.advance(end - m.now() - 200);
    m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
    m.advance(3000);
    expect(scene(m)!.now).toBe(end + SNOWMAN_MATCH.lateScoreMs);

    const w = snowmanMatch(10);
    expect(w.toTurn()).toBe(true);
    const wEnd = w.runner().matchClockEndsAt()!;
    const id = w.runner().state.boards[0]!;
    const b = w.runner().boards.get(id)!;
    // (A mate in one for you, whichever side you have.)
    const white = b.fen.split(" ")[1] === "w";
    const fen = white ? "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 30" : "r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 30";
    w.runner().boards.set(id, { ...b, fen, bases: [{ ply: b.history.length, fen }] });
    w.core.record.refScore = undefined;
    w.hold.on = true;
    w.advance(wEnd - w.now() - 200);
    w.core.message("p1", { t: "pick", key: w.core.record.round!.key, move: white ? "a1a8" : "a8a1" });
    w.advance(5000);
    expect(scene(w)).toBeUndefined();
    w.hold.on = false;
    w.answerHeld();
    w.advance(20_000);
    expect(results(w)).toMatchObject({ bossResult: "crowd" });
  });

  it("run out during his turn: the battle ends then and there, lost on time, and his move coming later is never played", () => {
    const m = snowmanMatch(10);
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
    // (Your move in with a second left, then the engine server slow with his reply past the clock's end.)
    m.advance(end - m.now() - 1000);
    m.hold.his = true;
    m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
    m.advance(500);
    expect(m.core.record.phase).toBe("boss");
    m.advance(2000);
    // (His scene starts at the clock's end exactly, his move still out.)
    expect(scene(m)?.now).toBe(end);
    const plies = m.runner().boards.get(m.runner().state.boards[0]!)!.history.length;
    // (His move's answer after the end: nothing changes.)
    m.hold.his = false;
    m.answerHeld();
    m.advance(SNOWMAN_BEATS.timeUp.total + 5000);
    const r = results(m);
    expect(r).toMatchObject({ timeout: true, bossResult: "boss" });
    expect(r!.now).toBe(end + SNOWMAN_BEATS.timeUp.total);
    expect(m.runner().boards.get(m.runner().state.boards[0]!)!.history.length).toBe(plies);
    expect(m.inbox.filter((x) => x.t === "results")).toHaveLength(1);
  });

  it("his move answered after 0:00, before the clock's alarm comes, is never played: lost on time, his scene (the review of #1587, S2)", () => {
    const m = snowmanMatch(10);
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
    const ply = () => m.runner().boards.get(m.runner().state.boards[0]!)!.history.length;
    const before = ply();
    m.advance(end - m.now() - 1000);
    m.hold.his = true;
    m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
    m.advance(500);
    // (Your move played, his out to the engine server.)
    expect([m.core.record.phase, ply()]).toEqual(["boss", before + 1]);
    // (The clock's end passes with no alarm yet (a Durable Object's alarm can come late), then his answer lands 50 ms after it.)
    m.jump(end + 50 - m.now());
    m.answerHeld();
    expect(ply()).toBe(before + 1);
    const sc = scene(m)!;
    expect(sc.now).toBe(end + 50);
    expect((sc as unknown as { boss: { result?: string } }).boss.result).toBe("boss");
    m.advance(SNOWMAN_BEATS.timeUp.total + 3000);
    expect(results(m)).toMatchObject({ timeout: true, bossResult: "boss" });
    expect(ply()).toBe(before + 1);
  });

  describe("0:00 with our engine server owing an answer (Dec 31)", () => {
    /** Your move goes in `left` ms before 0:00, and the server answers `after` ms later (null: never): how the match ends. */
    const ends = (owes: "his move" | "your scores", left: number, after: number | null) => {
      const m = snowmanMatch(30);
      expect(m.toTurn()).toBe(true);
      const end = m.runner().matchClockEndsAt()!;
      const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
      m.advance(end - m.now() - left);
      m.hold[owes === "his move" ? "his" : "on"] = true;
      if (owes === "your scores") m.core.record.refScore = undefined;
      m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: [...allowed].sort()[0]! });
      if (after !== null) {
        m.advance(after);
        m.hold.his = m.hold.on = false;
        m.answerHeld();
      }
      m.advance(30_000);
      const { timeout, bossResult, noResult, now } = results(m) as NonNullable<ReturnType<typeof results>> & { noResult?: string };
      return { timeout, bossResult, noResult, late: now - end };
    };
    const none = { timeout: undefined, bossResult: "draw", noResult: "board" };
    const lost = { timeout: true, bossResult: "boss", noResult: undefined };

    it("owed for over 5 s, his move or your move's scores: no result, at once, and no loss", () => {
      expect(ends("his move", 20_000, null)).toEqual({ ...none, late: 0 });
      expect(ends("your scores", 20_000, null)).toEqual({ ...none, late: SNOWMAN_MATCH.lateScoreMs });
    });

    it("a server only slow (1 s, 4 s), or owing for less than 5 s at 0:00, is no way out: lost on time as ever", () => {
      for (const owes of ["his move", "your scores"] as const) {
        for (const slow of [1000, 4000]) expect(ends(owes, 20_000, slow), `${owes}, ${slow} ms`).toMatchObject(lost);
        for (const left of [1000, 4000]) expect(ends(owes, left, null), `${owes}, ${left} ms left`).toMatchObject(lost);
      }
    });

    it("run out while your champion's Last Stand plays: lost on time, the server owes nothing", () => {
      const m = snowmanMatch(undefined, { lastStandLoss: 5, lastStandLossFloor: 5, lastStandFromMove: 1 });
      const stand = () => m.inbox.some((x) => x.t === "reveal" && x.lastStand);
      for (let t = 0; t < 20 && !stand() && m.toTurn(); t++) {
        // (The stand-in scores the first legal move best, so any other is a mistake.)
        const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
        m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: allowed.at(-1)! });
        for (let k = 0; k < 20 && m.core.record.phase !== "reveal" && m.core.record.phase !== "boss"; k++) m.advance(50);
      }
      expect(stand()).toBe(true);
      expect(m.core.record.phase).toBe("reveal");
      m.hold.on = true;
      const boss = m.runner().state.boss!;
      m.runner().state = { ...m.runner().state, boss: { ...boss, clockEndsAt: m.now() + 500 } };
      m.advance(500 + SNOWMAN_BEATS.timeUp.total + 3000);
      expect(results(m)).toMatchObject({ timeout: true, bossResult: "boss" });
    });
  });

  it("flows as solo's Boss alone: no reveal hold, his move shown as briefly; at 4 s a move you get about 30 moves in 3 minutes (the review of #1587, S1)", () => {
    const m = snowmanMatch();
    expect(m.toTurn()).toBe(true);
    let moves = 0;
    for (let t = 0; t < 60 && m.toTurn(); t++) {
      m.advance(4000);
      if (!m.toTurn()) break;
      // (The engine's best each time, so the game lasts: the stand-in scores the first legal move best.)
      const allowed = m.runner().crowdAllowed() ?? legalMoves(m.fen());
      m.core.message("p1", { t: "pick", key: m.core.record.round!.key, move: allowed[0]! });
      moves++;
    }
    const reveals = m.inbox.filter((x) => x.t === "reveal") as (ServerMessage & { t: "reveal"; now: number })[];
    expect(reveals.length).toBeGreaterThan(10);
    // (Your move straight to his reply: the reveal says so and holds nothing; before, 4 s on every move.)
    expect(reveals.every((x) => x.flow === true && x.until === x.now)).toBe(true);
    // (His move: solo's alone time, BOSS_MOVE_ALONE_MS, plus his powers' moments; it was 1.8 s.)
    const shows = m.inbox.filter((x) => x.t === "boss" && !x.thinking && !x.timeUp && !x.intro && x.boss.lastMove) as (ServerMessage & { t: "boss"; now: number; until: number; boss: NetBoss })[];
    expect(shows.some((x) => x.until - x.now === BOSS_MOVE_ALONE_MS)).toBe(true);
    for (const x of shows) expect(x.until - x.now).toBe(bossTurnShowMs(x.boss as Parameters<typeof bossTurnShowMs>[0], true));
    // (Measured with this stand-in engine server, which answers at once: 16 moves at 4 s before.)
    expect(moves).toBeGreaterThanOrEqual(26);
  });

  it("the God King's strike stops nothing: your turn's deadline stays the clock's end", () => {
    const m = snowmanMatch();
    expect(m.toTurn()).toBe(true);
    const end = m.runner().matchClockEndsAt()!;
    expect(m.runner().boss!.kingCharges).toBeGreaterThan(0);
    m.core.message("p1", { t: "king", key: m.core.record.round!.key, strike: true });
    m.advance(100);
    expect(m.core.record.round!.strike).toBeDefined();
    expect(m.core.record.round!.deadline).toBe(end);
  });
});

describe("his clock: one 3-minute clock for the whole match, never stopping, and run out is a loss (Eric, Dec 21)", () => {
  it("is one clock: the whole of it in the bank, no increment, no move clock of its own, and a test switch only shortens it", () => {
    const s = snowmanMatchSettings();
    expect([s.bossClock, s.bossMatchClockSeconds, s.timeBankSeconds, s.timeIncrementSeconds, s.moveClockSeconds]).toEqual([true, 180, 180, 0, 180]);
    expect(snowmanMatchSettings(10).bossMatchClockSeconds).toBe(10);
    expect([snowmanClockSeconds(), snowmanClockSeconds(10), snowmanClockSeconds(1), snowmanClockSeconds(999), snowmanClockSeconds(Number.NaN)]).toEqual([180, 10, SNOWMAN_MATCH.testClockMin, 180, 180]);
  });
});
