import { describe, expect, it } from "vitest";
import { BOSS_ROSTER, BOSS_TIERS, CROWD_SETTINGS, CROWD_START, QUICK_PACE, WEAK_BOT_SKILL, isPlayable } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, grantReward, signInWithIdentity } from "../src/accounts.ts";
import { grantTestItems } from "../src/boss-tokens.ts";
import { testSwitchesOn } from "../src/admin.ts";
import { handleAccountApi } from "../src/api.ts";
import { LOBBY_TEST_SWITCHES, asksTestSwitches, lobbyOptions } from "../src/lobby-options.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The test switches (docs/areas/ops.md, "Test switches"): playtest shortcuts that would make easy wins work only for an
 * admin or where TEST_SWITCHES is "1"; for anyone else they're ignored, silently, and the creator's own choices stay.
 */

const q = (s: string) => new URLSearchParams(s);
const playable = BOSS_ROSTER.find((b) => isPlayable(b))!.id;

describe("who may use them", () => {
  const env = { ADMIN_EMAILS: "eric@example.com, other@example.com" };
  it("an admin, or anyone where TEST_SWITCHES is exactly 1", () => {
    const plain = new Request("https://hunchess.test/");
    expect(testSwitchesOn(env, { email: "Eric@Example.com" }, plain)).toBe(true);
    expect(testSwitchesOn(env, { email: "player@example.com" }, plain)).toBe(false);
    expect(testSwitchesOn(env, { email: null }, plain)).toBe(false);
    expect(testSwitchesOn(env, null, plain)).toBe(false);
    expect(testSwitchesOn({ ...env, TEST_SWITCHES: "1" }, null, plain)).toBe(true);
    for (const v of ["0", "", "true", "yes"]) expect(testSwitchesOn({ ...env, TEST_SWITCHES: v }, null, plain)).toBe(false);
  });
});

describe("a new lobby's options", () => {
  const all = `rounds=1&clock=5&finalTurns=2&bossMoves=3&draw=weighted&power=candle&format=boss&speed=bullet&weakbots=1&keep=5&pace=quick&augments=0&start=freestyle`;

  it("XP (Nov 9): a lobby a test switch made is marked tested (no XP); ?xpgame=MINUTES alone isn't, and counts the game that long (TEST_SWITCHES on only)", () => {
    expect(lobbyOptions(q("mode=crowd"), true).overrides.tested).toBeUndefined();
    expect(lobbyOptions(q("mode=crowd&rounds=2"), true).overrides.tested).toBe(true);
    expect(lobbyOptions(q(`mode=raid&boss=${BOSS_TIERS[0]}`), true).overrides.tested).toBe(true);
    expect(lobbyOptions(q("mode=crowd&xpgame=12"), true, true).overrides).toMatchObject({ xpGame: 12 });
    expect(lobbyOptions(q("mode=crowd&xpgame=12"), true, true).overrides.tested).toBeUndefined();
    expect(lobbyOptions(q("mode=crowd&xpgame=999&rounds=2"), true, true).overrides).toMatchObject({ xpGame: 30, tested: true });
    // (An admin on production, TEST_SWITCHES off: ?xpgame is a test switch like the others: a test game, no XP. Review m1.)
    expect(lobbyOptions(q("mode=crowd&xpgame=12"), true).overrides).not.toHaveProperty("xpGame");
    expect(lobbyOptions(q("mode=crowd&xpgame=12"), true).overrides.tested).toBe(true);
    // (A player's: dropped, as every switch.)
    expect(lobbyOptions(q("mode=crowd&xpgame=12&rounds=2"), false).overrides).not.toHaveProperty("xpGame");
    expect(lobbyOptions(q("mode=crowd&xpgame=12&rounds=2"), false).overrides).not.toHaveProperty("tested");
  });

  it("for a player, every test switch is dropped: the lobby is exactly the one made without them", () => {
    for (const base of ["mode=crowd", "mode=classic", `mode=raid&boss=${playable}`]) {
      expect(lobbyOptions(q(`${base}&${all}`), false)).toEqual(lobbyOptions(q(base), false));
      expect(lobbyOptions(q(`${base}&${all}`), false).keepMs).toBeUndefined();
    }
    // Each one alone, too.
    for (const k of LOBBY_TEST_SWITCHES) expect(lobbyOptions(q(`mode=crowd&${k}=${k === "draw" ? "weighted" : k === "format" ? "boss" : k === "pace" ? "quick" : k === "augments" ? 0 : 1}`), false)).toEqual(lobbyOptions(q("mode=crowd"), false));
    // A boss's fixed strength, and a boss in a mode that isn't a raid.
    const raid = lobbyOptions(q(`mode=raid&boss=${BOSS_TIERS[0]}`), false).overrides;
    expect(raid.bossFixedElo).toBeUndefined();
    expect(raid.bossFixed).toBeUndefined();
    expect(lobbyOptions(q(`mode=crowd&boss=${playable}`), false)).toEqual(lobbyOptions(q("mode=crowd"), false));
  });

  it("for a player, the creator's own choices stay: the mode, the raid's boss", () => {
    const crowd = lobbyOptions(q(`mode=crowd&${all}`), false).overrides;
    expect(crowd.mode).toBe("crowd");
    // The pre-game votes always (augments=0 is a test switch since Oct 15), at the mode's own pace (pace=quick too).
    expect(crowd.augments).toBe(true);
    expect(crowd.revealSeconds).toBe(CROWD_SETTINGS.revealSeconds);
    // Classic's opening moves are its own (an older app's moves= is ignored, for everyone, since Oct 15).
    expect(lobbyOptions(q("mode=classic&moves=4"), false)).toEqual(lobbyOptions(q("mode=classic"), false));
    expect(lobbyOptions(q("mode=classic&moves=4"), true).overrides.openingMoves).toBeUndefined();
    const raid = lobbyOptions(q(`mode=raid&boss=${playable}&${all}`), false).overrides;
    expect(raid.raid).toBe(true);
    expect(raid.bossId).toBe(playable);
    expect(raid.bossPicked).toBe(playable);
  });

  it("an older app's Crowd choices are ignored: everyone moves (turns=all) is team turns, Relaxed pace off is the mode's pace", () => {
    const old = lobbyOptions(q("mode=crowd&turns=all&augments=1&pace=quick"), false);
    expect(old).toEqual(lobbyOptions(q("mode=crowd&augments=1"), false));
    expect(old.overrides.crowdTeams).toBe(true);
    expect(old.overrides.knockoutsPerStage).toEqual(CROWD_SETTINGS.knockoutsPerStage);
    // Even where the test switches work, turns=all is gone.
    expect(lobbyOptions(q("mode=crowd&turns=all"), true).overrides.crowdTeams).toBe(true);
  });

  it("for those allowed, the switches work", () => {
    const o = lobbyOptions(q(`mode=crowd&${all}`), true);
    // (?format= only skips the votes since the 50 v 50 rework, C2: it has no ending to play. ?limit= sets its move limit.)
    expect(o.overrides).toMatchObject({ roundsPerStage: 1, firstStageRounds: 1, stageRounds: [], finalMaxTurns: 2, bossMaxMoves: 3, drawRuleByStage: ["weighted"], bossPowerTest: "candle", augments: false, botSkillRange: WEAK_BOT_SKILL, peopleFirst: true, crowdStart: "freestyle", openingMoves: 0 });
    expect(o.overrides.finalFormat).toBe(CROWD_SETTINGS.finalFormat);
    expect(lobbyOptions(q("mode=crowd&limit=8"), true).overrides.crowdMoveLimit).toBe(8);
    expect(lobbyOptions(q("mode=crowd&limit=8"), false).overrides.crowdMoveLimit).toBe(60);
    expect(lobbyOptions(q("mode=raid&limit=8"), true).overrides.crowdMoveLimit).toBeUndefined();
    expect(o.keepMs).toBe(5000);
    expect(lobbyOptions(q(`mode=raid&boss=${BOSS_TIERS[0]}`), true).overrides).toMatchObject({ bossFixedElo: BOSS_TIERS[0], bossFixed: BOSS_TIERS[0] });
    expect(lobbyOptions(q(`mode=crowd&boss=${playable}`), true).overrides.bossId).toBe(playable);
    expect(lobbyOptions(q("mode=crowd&pace=quick"), true).overrides).toMatchObject(QUICK_PACE.crowd);
    expect(lobbyOptions(q("mode=classic&pace=quick"), true).overrides).toMatchObject(QUICK_PACE.classic);
    expect(lobbyOptions(q("mode=crowd&augments=0"), true).overrides.augments).toBe(false);
    // ?start= (Eric, Oct 24's start vote): Random opening plays its opening moves; an unknown id is Normal; never a raid's.
    expect(lobbyOptions(q("mode=crowd&format=team&start=random"), true).overrides).toMatchObject({ crowdStart: "random", openingMoves: CROWD_START.randomOpeningMoves });
    expect(lobbyOptions(q("mode=crowd&start=nope"), true).overrides).toMatchObject({ crowdStart: "normal", openingMoves: 0 });
    expect(lobbyOptions(q(`mode=raid&boss=${playable}&start=freestyle`), true).overrides.crowdStart).toBeUndefined();
  });

  it("asks who's asking only when a query has a test switch", () => {
    expect(asksTestSwitches(q("mode=crowd"))).toBe(false);
    expect(asksTestSwitches(q("mode=crowd&augments=0"))).toBe(true);
    expect(asksTestSwitches(q("mode=crowd&pace=quick"))).toBe(true);
    expect(asksTestSwitches(q("mode=classic&moves=3"))).toBe(false);
    expect(asksTestSwitches(q(`mode=raid&boss=${playable}`))).toBe(false);
    expect(asksTestSwitches(q(`mode=raid&boss=${BOSS_TIERS[0]}`))).toBe(true);
    expect(asksTestSwitches(q(`mode=crowd&boss=${playable}`))).toBe(true);
    expect(asksTestSwitches(q("mode=crowd&weakbots=1"))).toBe(true);
  });
});

describe("the account API", () => {
  const call = async (env: object, path: string, init: RequestInit & { cookie?: string } = {}) => {
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set("cookie", init.cookie);
    const res = (await handleAccountApi(new Request(`https://hunchess.com${path}`, { ...init, headers }), env as never))!;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await res.json()) as any;
  };

  it("/api/auth/config says when TEST_SWITCHES is on (the app then honors its switches for everyone)", async () => {
    expect((await call({ DB: memoryDb().d1 }, "/api/auth/config")).testSwitches).toBeUndefined();
    expect((await call({ DB: memoryDb().d1, TEST_SWITCHES: "0" }, "/api/auth/config")).testSwitches).toBeUndefined();
    expect((await call({ DB: memoryDb().d1, TEST_SWITCHES: "1" }, "/api/auth/config")).testSwitches).toBe(true);
  });

  it("a crate's forced roll (Fischer Random, Shiny) only where TEST_SWITCHES is on, never an admin's elsewhere (Eric, Nov 9)", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const guest = await createGuest(sql, Date.now(), "Player");
    // (Every open takes a crate and a key since Nov 9: plenty of both.)
    const stock = async (userId: string) => {
      await grantReward(sql, userId, 0, 20);
      await grantTestItems(sql, userId, { keys: 20 });
    };
    const open = async (env: object, cookie: string) =>
      (await call(env, "/api/locker/open", { method: "POST", body: JSON.stringify({ crate: "winter-1", fischer: true, shiny: true }), cookie })).roll as { fischer: boolean };
    await stock(guest.user.id);
    // A player: ignored (natural odds: not 8 Fischer Randoms in a row).
    const player = `hc_session=${guest.token}`;
    const rolls = [];
    for (let i = 0; i < 8; i++) rolls.push(await open({ DB: d1, ADMIN_EMAILS: "eric@example.com" }, player));
    expect(rolls.filter((r) => r.fischer).length).toBeLessThan(8);
    // TEST_SWITCHES on: forced.
    expect((await open({ DB: d1, TEST_SWITCHES: "1" }, player)).fischer).toBe(true);
    // An admin where TEST_SWITCHES is off (production): ignored, as anyone's.
    const g2 = await createGuest(sql, Date.now(), "Eric");
    const eric = await signInWithIdentity(sql, g2.user, "email", "eric@example.com", {}, Date.now());
    await stock(eric.id);
    const admin = `hc_session=${await createSession(sql, eric.id, Date.now())}`;
    const adminRolls = [];
    for (let i = 0; i < 8; i++) adminRolls.push(await open({ DB: d1, ADMIN_EMAILS: "eric@example.com" }, admin));
    expect(adminRolls.filter((r) => r.fischer).length).toBeLessThan(8);
  });
});
