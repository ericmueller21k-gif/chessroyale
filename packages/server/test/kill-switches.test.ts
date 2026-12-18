import { describe, expect, it, vi } from "vitest";
import { BOSS_ROSTER, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, allPausable, bossFinalOption, chooseBoss, crowdFinalBoss, isPlayable, pausedLine, pauseVariable, playableBosses, rosterWithout } from "@chessroyale/core";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";
import { library } from "./lobby-fixture.ts";
import { handleAccountApi } from "../src/api.ts";
import { friendsOn } from "../src/friends-api.ts";
import { CACHE_MS, isPaused, pausedBosses, pausedResponse, switchStatus } from "../src/kill-switches.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/**
 * The kill switches (docs/areas/ops.md, "Kill switches"): Worker variables PAUSE_<NAME> rest one part of the game; the
 * server refuses anything new for it with its line; MAINTENANCE_BANNER is the message on every screen.
 */

const playable = playableBosses()[0]!.id;

describe("reading the switches", () => {
  it("one variable each: PAUSE_ and the part's name, a boss's by its id", () => {
    expect(pauseVariable("squads")).toBe("PAUSE_SQUADS");
    expect(pauseVariable("ranked1v1")).toBe("PAUSE_RANKED1V1");
    expect(pauseVariable("shop")).toBe("PAUSE_SHOP");
    expect(pauseVariable("payments")).toBe("PAUSE_PAYMENTS");
    expect(pauseVariable("boss:pig")).toBe("PAUSE_BOSS_PIG");
    expect(allPausable()).toEqual(expect.arrayContaining(["classic", "crowd", "raid", "squads", "ranked1v1", "solo", "shop", "friends", "payments", ...BOSS_ROSTER.map((b) => `boss:${b.id}`)]));
  });

  it("on with 1, true, yes or on (or a JSON true or 1); anything else, or unset, leaves it running", () => {
    for (const v of ["1", "true", "TRUE", " yes ", "on", true, 1]) expect(switchStatus({ PAUSE_SQUADS: v }).paused).toEqual(["squads"]);
    for (const v of ["0", "", "false", "off", "no", "2", false, 0]) expect(switchStatus({ PAUSE_SQUADS: v }).paused).toEqual([]);
    expect(switchStatus({}).paused).toEqual([]);
    expect(switchStatus({ PAUSE_CROWD: "1", PAUSE_BOSS_PIG: "1", PAUSE_NOTHING: "1" }).paused).toEqual(["crowd", "boss:pig"]);
    expect(pausedBosses({ PAUSE_BOSS_PIG: "1", PAUSE_SHOP: "1" })).toEqual(["pig"]);
  });

  it("the banner: its message, trimmed, at most 200 characters; empty is none", () => {
    expect(switchStatus({ MAINTENANCE_BANNER: "  Back at 6 pm.  " }).banner).toBe("Back at 6 pm.");
    expect(switchStatus({ MAINTENANCE_BANNER: "x".repeat(300) }).banner).toHaveLength(200);
    expect(switchStatus({ MAINTENANCE_BANNER: "   " }).banner).toBeNull();
    expect(switchStatus({}).banner).toBeNull();
  });

  it("read once a minute: a change shows after CACHE_MS (a new deploy's instances start fresh)", () => {
    const env: Record<string, string> = {};
    expect(isPaused(env, "squads", 1000)).toBe(false);
    env.PAUSE_SQUADS = "1";
    expect(isPaused(env, "squads", 1000 + CACHE_MS - 1)).toBe(false);
    expect(isPaused(env, "squads", 1000 + CACHE_MS)).toBe(true);
    expect(CACHE_MS).toBe(60_000);
  });

  it("the friendly lines, and the server's refusal: 503 with the line and which part", async () => {
    expect(pausedLine("squads")).toBe("Squads is resting for a bit. Back soon.");
    expect(pausedLine("raid")).toBe("Online Boss Battles are resting for a bit. Back soon.");
    expect(pausedLine("solo")).toBe("Solo and Boss alone are resting for a bit. Back soon.");
    expect(pausedLine("shop")).toBe("The shop is resting for a bit. Back soon.");
    expect(pausedLine("ranked1v1")).toBe("1 v 1 is resting for a bit. Back soon.");
    // (Buying coins: the payments design's own line, section 1.)
    expect(pausedLine("payments")).toBe("Buying is paused for a moment.");
    expect(pausedLine(`boss:${playable}`)).toBe(`${BOSS_ROSTER.find((b) => b.id === playable)!.name} is resting for a bit. Back soon.`);
    // (A name that's a title takes "the", as every sentence says him.)
    expect(pausedLine("boss:recluse")).toBe("The Hidden Boss is resting for a bit. Back soon.");
    expect(pausedLine("boss:pig")).toBe("Wrangler is resting for a bit. Back soon.");
    const res = pausedResponse("squads");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ message: pausedLine("squads"), paused: "squads" });
  });

  it("friends: off with PAUSE_FRIENDS", () => {
    expect(friendsOn({})).toBe(true);
    expect(friendsOn({ PAUSE_FRIENDS: "1" })).toBe(false);
  });
});

describe("the server refuses new matches for a part that's resting", () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  const call = async (env: object, method: string, path: string) => {
    const res = await worker.fetch(new Request(`https://hunchess.test${path}`, { method, headers: { "cf-connecting-ip": `10.1.0.${++ip}` } }), env as never, ctx);
    return { status: res.status, body: (await res.json()) as { message?: string; paused?: string; banner?: string | null } };
  };

  it("GET /api/status: what's resting and the banner", async () => {
    expect((await call({}, "GET", "/api/status")).body).toEqual({ paused: [], banner: null });
    expect((await call({ PAUSE_SQUADS: "1", MAINTENANCE_BANNER: "Maintenance at 6 pm." }, "GET", "/api/status")).body).toEqual({ paused: ["squads"], banner: "Maintenance at 6 pm." });
  });

  it("PLAY, a new lobby, Squads' queue and a new party, the 1 v 1 queue", async () => {
    const cases: [object, string, string][] = [
      [{ PAUSE_CROWD: "1" }, "/api/play", "crowd"],
      [{ PAUSE_RAID: "1" }, "/api/play?mode=raid", "raid"],
      [{ PAUSE_CROWD: "1" }, "/api/lobby?mode=crowd", "crowd"],
      [{ PAUSE_CLASSIC: "1" }, "/api/lobby?mode=classic", "classic"],
      [{ PAUSE_RAID: "1" }, "/api/lobby?mode=raid", "raid"],
      [{ [pauseVariable(`boss:${playable}`)]: "1" }, `/api/lobby?mode=raid&boss=${playable}`, `boss:${playable}`],
      [{ PAUSE_SQUADS: "1" }, "/api/squads/play", "squads"],
      [{ PAUSE_SQUADS: "1" }, "/api/squads/party", "squads"],
      [{ PAUSE_RANKED1V1: "1" }, "/api/1v1/play", "ranked1v1"],
    ];
    // (A refusal, not an error: the Worker's error capture, problems.ts, would answer 500 "Something went wrong".)
    for (const [env, path, part] of cases) {
      const r = await call(env, "POST", path);
      expect(r.status, path).toBe(503);
      expect(r.body, path).toEqual({ message: pausedLine(part as never), paused: part });
    }
    // Another part resting doesn't stop this one.
    const PARTIES = { idFromName: (c: string) => c, get: () => ({ create: async () => true }) };
    const party = await call({ PAUSE_RAID: "1", PARTIES }, "POST", "/api/squads/party");
    expect(party.status).toBe(200);
    expect(party.body).toEqual({ code: expect.stringMatching(/^[A-Z2-9]{5}$/) });
  });

  it("ranked's leave rules (L1): a locked-out player's 1 v 1 search is refused with when; PAUSE_LEAVE_PENALTIES lifts it", async () => {
    expect(pauseVariable("leave-penalties")).toBe("PAUSE_LEAVE_PENALTIES");
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const guest = await createGuest(sql, Date.now(), "Player");
    const now = Date.now();
    // Two dodges a minute apart: dodge level 2, locked 5 minutes from the second.
    for (const [i, at] of [now - 2 * 60_000, now - 60_000].entries())
      await sql.run("INSERT INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce) VALUES (?, ?, ?, '1v1', 'dodge', 0, 0, 'n')", guest.user.id, `G${i}`, at);
    const play = async (env: object) => {
      const res = await worker.fetch(new Request("https://hunchess.test/api/1v1/play", { method: "POST", headers: { cookie: `hc_session=${guest.token}`, "cf-connecting-ip": `10.1.0.${++ip}` } }), { DB: d1, ...env } as never, ctx);
      return { status: res.status, body: (await res.json()) as { message?: string; lockedUntil?: number; lock?: string } };
    };
    const locked = await play({});
    expect(locked.status).toBe(403);
    expect(locked.body).toMatchObject({ lock: "dodge", lockedUntil: now - 60_000 + 5 * 60_000 });
    // Off: no lockout (the queue isn't there in this test, so it gets as far as asking it).
    expect((await play({ PAUSE_LEAVE_PENALTIES: "1" })).status).not.toBe(403);
  });

  it("the shop: nothing new from it while it rests; equipping what you have still works", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const guest = await createGuest(sql, Date.now(), "Player");
    const env = { DB: d1, PAUSE_SHOP: "1" };
    const post = async (path: string, body: unknown) => {
      const res = (await handleAccountApi(new Request(`https://hunchess.test${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie: `hc_session=${guest.token}` } }), env as never))!;
      return { status: res.status, body: (await res.json()) as { message?: string } };
    };
    expect(await post("/api/shop/buy", { item: "anything" })).toEqual({ status: 503, body: { message: pausedLine("shop"), paused: "shop" } });
    expect(await post("/api/shop/key", { request: "tap-00000001" })).toEqual({ status: 503, body: { message: pausedLine("shop"), paused: "shop" } });
    expect(await post("/api/shop/crate", { offer: "bundle", request: "tap-00000001" })).toEqual({ status: 503, body: { message: pausedLine("shop"), paused: "shop" } });
    expect(await post("/api/locker/open", { crate: "winter-1" })).toEqual({ status: 503, body: { message: pausedLine("shop"), paused: "shop" } });
    expect((await post("/api/locker/equip", { slot: "head", item: null })).status).toBe(200);
  });
});

describe("a boss that's resting is never met", () => {
  it("not even in a lobby made before he was rested (a raid picked for him): the lobby's object passes the live list", () => {
    const boss = playable;
    const meets = (bossesOff: string[] | undefined) => {
      let now = 1_000_000;
      // (Made with that boss picked, and nothing resting then.)
      const record = newLobbyRecord("ABCDE", now, JSON.parse(JSON.stringify({ ...RAID_SETTINGS, bossId: boss, bossPicked: boss, bossesOff: [] })));
      const core = new LobbyCore(record, { now: () => now, send: () => undefined }, library, mulberry32(7), { ...DEFAULT_SETTINGS, boardIntroSeconds: 0, ...(bossesOff ? { bossesOff } : {}) });
      core.connect(undefined, "P1", "computer", false, 1500);
      core.message("p1", { t: "start" });
      now += 1000;
      if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
      return core.save().runner?.state.boss?.id;
    };
    expect(meets(undefined)).toBe(boss);
    expect(meets([])).toBe(boss);
    expect(meets([boss])).not.toBe(boss);
    expect(meets([boss])).toBeTruthy();
  });

  it("the roster without him: never picked, never at random; if that left none, the whole roster", () => {
    const off = [playable];
    const roster = rosterWithout(off);
    expect(roster.some((b) => b.id === playable)).toBe(false);
    for (let i = 0; i < 20; i++) expect(chooseBoss(i / 20, playable, null, roster).id).not.toBe(playable);
    expect(rosterWithout(BOSS_ROSTER.filter(isPlayable).map((b) => b.id))).toBe(BOSS_ROSTER);
    expect(rosterWithout([])).toBe(BOSS_ROSTER);
  });

  it("the Crowd's boss final: while his boss rests, another stands in and the vote's card names none", () => {
    const final = crowdFinalBoss();
    if (!final) return;
    const roster = rosterWithout([final.id]);
    expect(crowdFinalBoss(roster)).toBeNull();
    expect(bossFinalOption().label).toBe(final.name);
    expect(bossFinalOption(roster).label).toBe("Boss final");
    expect(bossFinalOption(roster).blurb).toMatch(/against a boss$/);
  });
});
