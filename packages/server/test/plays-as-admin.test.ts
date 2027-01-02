import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN, AUTOCHESS_PVP, TRACKERS, TRADES, TUTORIAL, isAdminCopy } from "@chessroyale/core";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { isAdmin, playsAsAdmin, seenAsPlayer, testSwitchesOn } from "../src/admin.ts";
import { forgetSecrets } from "../src/api.ts";
import { forgetLook } from "../src/town-here-api.ts";
import { testLadderOn } from "../src/test-ladder.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * "See the game as a player" on the server (docs/decisions/2026-12-30-admin-as-player.md): with ADMIN.viewCookie "0" from the device, an
 * admin's plays, rolls and lists are a player's. Through the whole Worker, each place both ways: with the tools on, and as a player.
 */

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));

/** What each roll, buy or list was last asked with. */
const calls = vi.hoisted(() => new Map<string, unknown[]>());
const watched = vi.hoisted(() => (real: Record<string, unknown>, names: string[]) => ({
  ...real,
  ...Object.fromEntries(names.map((n) => [n, (...a: unknown[]) => (calls.set(n, a), (real[n] as (...x: unknown[]) => unknown)(...a))])),
}));
vi.mock("../src/accounts.ts", async (real) => watched(await real(), ["buyItem", "equipItem", "buyKey", "buyShopCrates", "setChatPicks"]));
vi.mock("../src/locker.ts", async (real) => watched(await real(), ["openCrate", "equipLocker", "wornLook"]));
vi.mock("../src/boss-tokens.ts", async (real) => watched(await real(), ["buyBossCrate", "openBossCrate"]));
vi.mock("../src/champions.ts", async (real) => watched(await real(), ["buyChampion"]));
vi.mock("../src/claw.ts", async (real) => watched(await real(), ["playClaw"]));
vi.mock("../src/scoresheets.ts", async (real) => watched(await real(), ["buyForge", "useForge", "openForgeCrate"]));
vi.mock("../src/quests.ts", async (real) => watched(await real(), ["questsAnswer"]));
vi.mock("../src/ranked.ts", async (real) => watched(await real(), ["duelEntrant"]));
vi.mock("../src/trades.ts", async (real) => watched(await real(), ["oneTrade"]));

const { default: worker } = await import("../src/index.ts");
const { Lobby } = await import("../src/lobby-do.ts");
const { SquadsLobby } = await import("../src/squads-do.ts");

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const ERIC = "eric@example.com";
const [ON, OFF] = [`${ADMIN.viewCookie}=1`, `${ADMIN.viewCookie}=0`];
const asks = (cookie = "") => new Request("https://hunchess.com/", { headers: cookie ? { cookie } : {} });

/**
 * Every place that asks whether an account is an admin's without asking the device, each a permission, a name or a rule of its own. A new
 * line here needs that reason; anything an admin gets that a player doesn't asks `playsAsAdmin` (a seat: `admin`, never `staff`). `times`: how
 * often the line asks, once unless said, so another ask on a line already here is caught too.
 */
const ASKS_THE_ACCOUNT: Record<string, [line: string, why: string, times?: number][]> = {
  "admin.ts": [
    ["isAdmin(env, user) && !seenAsPlayer(request)", "playsAsAdmin itself"],
    ["!isAdmin(env, user)) return null", "adminSession: the admin pages and APIs"],
  ],
  "api.ts": [
    ["const admins: AdminCheck = (u) => isAdmin(", "the account's own word, for the lines below"],
    ["const adminsFor = (me: Pick<User, \"email\">)", "the person asking by playsAsAdmin; anyone else as they are"],
    ["townHereResponse(", "handed `asPlayer` beside it"],
    ["hiddenRoomResponse(", "handed `asPlayer` beside it"],
    ["read: (reads: Sql) => void (admins(u) &&", "the mark the app's own switch reads, and their test ladder's state"],
    ["const staff = admins(current)", "staff's names"],
    ["checkName(", "staff's names"],
    ["if (!admins(current)) return json({ message: \"Not found\" }, 404)", "the admins' grants"],
    ["townRemoveResponse(", "a moderator's Remove"],
    ["staff: admins(current)", "the tower's jump, and a floor under way that began as an admin's"],
  ],
  "index.ts": [["const open = async (uid: string)", "whether Auto chess is open to somebody else"]],
  "ladder.ts": [
    ["const admins: AdminCheck = (u) => isAdmin(env, u)", "the shared rows: what others see worn"],
    ["stored.filter((r) => admins(r))", "the shared rows"],
    ["admins(user) ? new Set", "handed playsAsAdmin for your own row"],
  ],
  "accounts.ts": [
    ["const admin = admins(user)", "handed the caller's check"],
    ["lockerState(sql, u.id, admins(u))", "handed the caller's check"],
  ],
  "ranked-schema.ts": [["games.filter((g) => admins(g))", "handed the caller's check: opponents' looks"]],
  "test-ladder.ts": [
    ["if (isAdmin(env, user)) return true", "a ladder that is a test's never meets a real player"],
    ["user && isAdmin(env, user) ? user : null", "the test ladder's own switch"],
  ],
  "lobby-do.ts": [
    ["const staff = !guest && isAdmin(secrets, account)", "staff's names; `admin` beside it asks the device too"],
    ["return !!(a?.staff && seat ? seat : a)?.admin", "playsAs: an admin's seat keeps the way it was taken"],
    ["const result = core.connect(", "staff's names"],
    ["...(attached?.staff ? { staff: true } : {})", "the mark itself, kept on the socket"],
  ],
  "squads-do.ts": [
    ["const staff = !guest && isAdmin(secrets, account)", "`admin` beside it asks the device too"],
    ["const seat = a.staff && a.userId ?", "playsAs: an admin's seat keeps the way it was taken"],
  ],
  "tower.ts": [
    ["const admin = env.staff || env.admin ?", "a floor under way that began as an admin's"],
    ["if (!env.staff) return json(", "the jump to a floor"],
  ],
  "trades.ts": [
    ["!TRADES.enabled && (ctx.asPlayer ||", "asks the device too", 2],
    ["ctx.isAdmin(me) !== ctx.isAdmin(them)", "admins trade only with admins, whatever the device says", 2],
    ["!ctx.asPlayer && ctx.isAdmin(me)", "asks the device too"],
    ["(!!ctx.asPlayer || !ctx.isAdmin(me))", "asks the device too"],
  ],
  "trades-api.ts": [["isAdmin: (u) => isAdmin(env, u), asPlayer: seenAsPlayer(request)", "handed `asPlayer` beside it"]],
  "control.ts": [["return isAdmin(env, { email: caller.email })", "the Control Room: may this person do something"]],
  "events-api.ts": [["register(sql, me, id,", "staff's names in the Weekly Cup"]],
};

describe("one helper decides", () => {
  const files = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".ts"));
  const lines = files.flatMap((f) =>
    readFileSync(SRC + f, "utf8")
      .split("\n")
      .map((l) => ({ f, l: l.trim() })),
  );
  const code = lines.filter(({ l }) => !/^(\/\/|\/?\*)/.test(l));

  it("a new place that asks the account alone is listed above with its reason, or asks playsAsAdmin", () => {
    expect(files.length).toBeGreaterThan(80);
    const times = (l: string) => l.replace(/^export function isAdmin\(/, "").match(/\b(?:isAdmin|admins)\(|\.staff\b/g)?.length ?? 0;
    const asking = code.filter(({ l }) => times(l));
    expect(asking.filter(({ f, l }) => !ASKS_THE_ACCOUNT[f]?.some(([line, , n = 1]) => l.includes(line) && times(l) === n))).toEqual([]);
    // (And no line here that the code no longer has.)
    for (const [f, list] of Object.entries(ASKS_THE_ACCOUNT)) for (const [line] of list) expect(asking.some((a) => a.f === f && a.l.includes(line)), `${f}: ${line}`).toBe(true);
  });

  it("the list of admins is read in admin.ts alone", () => {
    expect([...new Set(code.filter(({ f, l }) => /\benv\w*(?:\)|\b)\.ADMIN_EMAILS/.test(l) && f !== "admin.ts").map(({ f }) => f))]).toEqual([]);
  });

  it("the device's word only takes an admin's extras away: nothing for a player, and no permission", () => {
    const env = { ADMIN_EMAILS: ERIC };
    const [eric, ann] = [{ email: ERIC }, { email: "ann@example.com" }];
    expect(ADMIN.toolsShown).toBe(true);
    expect([asks(), asks(ON), asks(OFF), asks(`${ADMIN.viewCookie}=yes`)].map(seenAsPlayer)).toEqual([false, false, true, false]);
    expect([asks(), asks(ON), asks(OFF)].map((r) => playsAsAdmin(env, eric, r))).toEqual([true, true, false]);
    expect([asks(), asks(ON), asks(OFF)].map((r) => testSwitchesOn(env, eric, r))).toEqual([true, true, false]);
    for (const who of [ann, { email: null }, null]) for (const c of ["", ON, OFF]) expect([playsAsAdmin(env, who, asks(c)), testSwitchesOn(env, who, asks(c))]).toEqual([false, false]);
    expect(isAdmin(env, eric)).toBe(true);
  });
});

const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), passThroughOnException() {} } as unknown as ExecutionContext;
type Json = Record<string, unknown>;

async function world() {
  forgetSecrets();
  calls.clear();
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const rooms: Json[] = [];
  const beats: unknown[][] = [];
  const live = new Proxy({} as Record<string, unknown>, {
    get: (_t, k) => (k === "then" ? undefined : k === "hiddenRoom" ? async (a: Json) => (rooms.push(a), {}) : k === "townHere" ? async (...a: unknown[]) => (beats.push(a), {}) : async () => null),
  });
  const queue = new Proxy({} as Record<string, unknown>, { get: (_t, k) => (k === "then" ? undefined : k === "autochessOpen" || k === "duelOpenGame" ? async () => null : async () => ({ searching: true, ticket: "ticket-0001", waitedMs: 0 })) });
  const made: unknown[][] = [];
  const spot = (stub: object) => ({ idFromName: (n: string) => n, get: () => stub });
  const env = { DB: d1, LOAD_TEST: "1", RESEND_API_KEY: "re_test", ADMIN_EMAILS: ERIC, LIVE: spot(live), MATCHMAKER: spot(queue), AUTOCHESS: spot({}), DUELS: spot({}), SQUADS: spot({ create: async (...a: unknown[]) => (made.push(a), true) }) };
  const account = async (email: string) => {
    const user = await signInWithIdentity(sql, null, "email", email, {}, Date.now());
    return { user, id: user.id, cookie: `hc_session=${await createSession(sql, user.id, Date.now())}` };
  };
  const [eric, ann] = [await account(ERIC), await account("ann@example.com")];
  const call = async (cookie: string, path: string, body?: object, method = body ? "POST" : "GET") => {
    const res = await worker.fetch(new Request(`https://hunchess.com${path}`, { method, headers: { cookie, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) }), env as never, ctx);
    return { status: res.status, body: (await res.json().catch(() => ({}))) as Json };
  };
  return { sql, env, eric, ann, call, rooms, beats, made, tools: eric.cookie, player: `${eric.cookie}; ${OFF}` };
}
type World = Awaited<ReturnType<typeof world>>;

describe("an admin's rolls, buys and lists", () => {
  let w: World;
  beforeAll(async () => void (w = await world()));

  /** Each route, the function that rolls or lists for it, and where that takes "an admin's" (or what comes of it). */
  const places: [what: string, path: string, body: object | undefined, fn: string, admin: (a: unknown[]) => unknown][] = [
    ["a crate: its bonus pool", "/api/locker/open", { crate: "winter-1", request: "r-0000001" }, "openCrate", (a) => a[5]],
    ["a crate: its etching", "/api/locker/open", { crate: "winter-1", request: "r-0000002" }, "openCrate", (a) => (a[7] as Json).etch],
    ["a boss crate: its bonus pool", "/api/locker/open", { crate: "boss-clown", request: "r-0000003" }, "openBossCrate", (a) => a[4]],
    ["a boss crate: its etching", "/api/locker/open", { crate: "boss-clown", request: "r-0000004" }, "openBossCrate", (a) => (a[6] as Json).etch],
    ["a Forge Crate: its pool", "/api/locker/open", { crate: "forge-crate" }, "openForgeCrate", (a) => a[3]],
    ["a boss crate for tokens", "/api/shop/boss-crate", { crate: "boss-clown", way: "tokens", request: "r-0000005" }, "buyBossCrate", (a) => a[5]],
    ["the shop's crates", "/api/shop/crate", { offer: "boss", request: "r-0000006", price: 1 }, "buyShopCrates", (a) => a[5]],
    ["a crate key", "/api/shop/key", { request: "r-0000007", price: 1 }, "buyKey", (a) => a[4]],
    ["a champion", "/api/shop/champion", { request: "r-0000008", price: 1, champions: [] }, "buyChampion", (a) => (a[4] as Json).admin],
    ["the claw machine", "/api/shop/claw", { boss: "clown", request: "r-0000009" }, "playClaw", (a) => (a[5] as Json).admin],
    ["a Forge bought", "/api/shop/forge", { request: "r-0000010", price: 1 }, "buyForge", (a) => a[4]],
    ["a Forge used", "/api/locker/forge", { forge: "f", item: "i", replace: [] }, "useForge", (a) => a[4]],
    ["a shop item bought", "/api/shop/buy", { item: "king-red", price: 1 }, "buyItem", (a) => a[4]],
    ["a shop item worn", "/api/shop/equip", { item: "king-red" }, "equipItem", (a) => a[3]],
    ["a locker item worn", "/api/locker/equip", { slot: "head", item: null }, "equipLocker", (a) => a[4]],
    ["the quests: the Item Forger", "/api/quests", undefined, "questsAnswer", (a) => a[4]],
    ["Ranked 1 v 1: what you wear", "/api/1v1/play", {}, "duelEntrant", (a) => a[3]],
    ["Auto chess: what you wear", "/api/autochess/play", {}, "wornLook", (a) => a[2]],
    ["a trade: its copies", "/api/trades/0123456789abcdef01234567", undefined, "oneTrade", (a) => a[4]],
  ];
  /** What an admin gets that every player gets too while its switch is on: the etchings and the Item Forger (TRACKERS.enabled). */
  const EVERYONES = ["a crate: its etching", "a boss crate: its etching", "the quests: the Item Forger"];
  const trackers = TRACKERS as { enabled: boolean };
  const pvp = AUTOCHESS_PVP as { live: boolean };
  const shipped = [trackers.enabled, pvp.live] as const;
  afterEach(() => void ([trackers.enabled, pvp.live] = shipped));
  /** Both off: the admins' alone, as the code still has it. */
  const closed = () => void (trackers.enabled = pvp.live = false);

  it.each(places.filter(([what]) => EVERYONES.includes(what)))("%s: everyone's, in both views", async (_what, path, body, fn, admin) => {
    for (const c of [w.tools, w.player, w.ann.cookie, `${w.ann.cookie}; ${ON}`]) {
      calls.delete(fn);
      await w.call(c, path, body);
      expect(calls.has(fn) && !!admin(calls.get(fn)!), c).toBe(true);
    }
  });
  it("Auto chess: what you wear, an admin's with their tools on alone", async () => {
    for (const [c, admin] of [[w.tools, true], [w.player, false], [w.ann.cookie, false], [`${w.ann.cookie}; ${ON}`, false]] as const) {
      calls.delete("wornLook");
      expect((await w.call(c, "/api/autochess/play", {})).status).toBe(200);
      expect(calls.get("wornLook")![2]).toBe(admin);
    }
  });
  /** The rest as shipped, then every one with both switched off. */
  const OFF_TOO = "the blacksmith and Auto chess switched off";
  const ADMINS_ONLY = places.filter(([what, , , fn]) => !EVERYONES.includes(what) && fn !== "wornLook");
  it.each([...ADMINS_ONLY.map((p) => [...p, "as shipped"] as const), ...places.map((p) => [...p, OFF_TOO] as const)])("%s", async (_what, path, body, fn, admin, when) => {
    if (when === OFF_TOO) closed();
    const asked = async (cookie: string) => {
      calls.delete(fn);
      await w.call(cookie, path, body);
      return calls.has(fn) ? !!admin(calls.get(fn)!) : "not asked";
    };
    expect(await asked(w.tools)).toBe(true);
    expect(await asked(`${w.tools}; ${ON}`)).toBe(true);
    if (fn === "wornLook") expect((await w.call(w.player, path, body)).status).toBe(403);
    else expect(await asked(w.player)).toBe(false);
    if (fn !== "wornLook") for (const c of ["", ON, OFF]) expect(await asked(`${w.ann.cookie}; ${c}`)).toBe(false);
  });

  it("the profile, the shop and the locker: no copies of every item; the account keeps its admin mark, for the switch itself", async () => {
    const copies = (b: Json) => JSON.stringify(b).includes('"admin:');
    const [on, off, ann] = [await w.call(w.tools, "/api/me"), await w.call(w.player, "/api/me"), await w.call(`${w.ann.cookie}; ${ON}`, "/api/me")];
    expect([on, off, ann].map((r) => r.body.admin)).toEqual([true, true, undefined]);
    for (const path of ["/api/me", "/api/shop", "/api/locker", `/api/profile/${w.eric.id}`]) expect(copies((await w.call(w.player, path)).body), path).toBe(false);
    expect(copies((await w.call(w.tools, "/api/locker")).body)).toBe(true);
    const shop = async (c: string) => ((await w.call(c, "/api/shop")).body.admin as string[] | undefined)?.length ?? 0;
    expect(await shop(w.tools)).toBeGreaterThan(0);
    expect(await shop(w.player)).toBe(0);
  });

  it("an admin's own account says whether their test ladder is on, as ranked asks, in both views and however old the sign-in; a player's never has the field", async () => {
    const old = `hc_session=${await createSession(w.sql, w.eric.id, Date.now() - (ADMIN.sessionHours + 1) * 3_600_000)}`;
    const said = async (c: string, method = "GET") => (await w.call(c, "/api/me", undefined, method)).body;
    for (const on of [false, true]) {
      // (Ann's too: an account that was an admin's once. Its answer reads nothing and changes nothing.)
      await w.sql.run("UPDATE users SET test_ladder = ?", on ? 1 : null);
      expect(await testLadderOn(w.sql, w.env as never, w.eric.user)).toBe(on);
      for (const c of [w.tools, w.player, old, `${old}; ${OFF}`]) for (const method of ["GET", "POST"]) expect((await said(c, method)).testLadder, method).toBe(on);
      for (const c of [w.ann.cookie, `${w.ann.cookie}; ${ON}`]) for (const method of ["GET", "POST"]) expect("testLadder" in (await said(c, method))).toBe(false);
      expect((await w.sql.first<{ on: number | null }>("SELECT test_ladder AS \"on\" FROM users WHERE id = ?", w.ann.id))?.on).toBe(on ? 1 : null);
    }
    // Turning it on or off still needs a recent sign-in.
    expect((await w.call(old, "/api/admin/test-ladder", { on: false })).status).toBe(401);
    await w.sql.run("UPDATE users SET test_ladder = NULL");
  });

  it("what isn't open to players yet: trading; and what is: Auto chess, the scoresheets, the tutorials' crates", async () => {
    expect([TRACKERS.enabled, TUTORIAL.live, TRADES.enabled]).toEqual([true, true, false]);
    const open = async (c: string) => [
      (await w.call(c, "/api/autochess/open")).body.open,
      !!((await w.call(c, "/api/locker")).body as { scoresheets?: unknown }).scoresheets,
      (await w.call(c, "/api/trades")).body.off,
      (await w.call(c, "/api/locker/open", { crate: "welcome-chest" })).status !== 404,
    ];
    expect(await open(w.tools)).toEqual([true, true, false, true]);
    for (const c of [w.player, w.ann.cookie]) expect(await open(c)).toEqual([true, true, true, true]);
    // (Switched off: an admin's with their tools on alone.)
    closed();
    expect(await open(w.tools)).toEqual([true, true, false, true]);
    for (const c of [w.player, w.ann.cookie]) expect(await open(c)).toEqual([false, false, true, true]);
  });

  it("the ladder's own row, and a public profile: your own as you wear it, an admin's worn copy still shown to others", async () => {
    const copy = ((await w.call(w.tools, "/api/locker")).body.items as { id: string; slot?: string }[]).find((i) => i.id === "admin:santa-hat")!;
    expect(isAdminCopy(copy.id)).toBe(true);
    expect((await w.call(w.player, "/api/locker/equip", { slot: "head", item: copy.id })).status).toBe(400);
    expect((await w.call(w.tools, "/api/locker/equip", { slot: "head", item: copy.id })).status).toBe(200);
    const hat = async (c: string) => JSON.stringify((await w.call(c, `/api/profile/${w.eric.id}`)).body).includes("santa-hat");
    expect([await hat(w.tools), await hat(w.player), await hat(w.ann.cookie), await hat(`${w.ann.cookie}; ${OFF}`)]).toEqual([true, false, true, true]);
    await w.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1800, 80, 40, 20, 20, 0, 1500, 1)", w.eric.id);
    const you = async (c: string) => JSON.stringify((await w.call(c, "/api/ladder")).body.you).includes("santa-hat");
    expect([await you(w.tools), await you(w.player)]).toEqual([true, false]);
  });

  it("the town: your look, kept apart from the one with your copies; the Hidden Boss's test bots", async () => {
    const beat = async (c: string) => {
      await w.call(c, "/api/town/here", { c: 22, r: 25, idleMs: 0, hidden: false });
      return JSON.stringify(w.beats.at(-1)).includes("santa-hat");
    };
    forgetLook(w.eric.id);
    expect([await beat(w.tools), await beat(w.player), await beat(w.tools)]).toEqual([true, false, true]);
    const room = async (c: string) => {
      const r = await w.call(c, "/api/town/hidden", { action: "look" });
      return [w.rooms.at(-1)!.admin, !!r.body.admin];
    };
    expect([await room(w.tools), await room(w.player), await room(w.ann.cookie)]).toEqual([[true, true], [false, false], [false, false]]);
  });

  it("a Squads test lobby: not found, as for a player", async () => {
    expect([(await w.call(w.tools, "/api/squads/lobby", {})).status, (await w.call(w.player, "/api/squads/lobby", {})).status, (await w.call(w.ann.cookie, "/api/squads/lobby", {})).status]).toEqual([200, 404, 404]);
    expect(w.made).toHaveLength(1);
  });

  it("what an admin may do stays: the admin pages and APIs, the grants, a line's Remove, the tower's jump", async () => {
    for (const c of [w.tools, w.player]) {
      const status = [(await w.call(c, "/admin/fairplay")).status, (await w.call(c, "/api/locker/grant", {})).status, (await w.call(c, "/api/town/chat/remove", {})).status, (await w.call(c, "/api/tower/admin/floor", { floor: 4 })).status];
      expect(status.map((s) => s !== 403 && s !== 404), `${c === w.tools ? "tools on" : "as a player"}: ${status}`).toEqual([true, true, true, true]);
    }
    expect((await w.call(w.ann.cookie, "/api/locker/grant", {})).status).toBe(404);
  });
});

describe("a play keeps what it started with", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    // (The Workers runtime's WebSocketPair and 101 answer, on Node.)
    vi.stubGlobal("WebSocketPair", function () {
      return [new Socket(), new Socket()];
    });
    const Real = Response;
    vi.stubGlobal(
      "Response",
      class extends Real {
        constructor(body?: BodyInit | null, init?: ResponseInit) {
          super(body, init?.status === 101 ? { ...init, status: 200 } : init);
        }
      },
    );
  });

  class Socket {
    sent: Json[] = [];
    private attached: unknown = null;
    serializeAttachment(a: unknown) {
      this.attached = JSON.parse(JSON.stringify(a));
    }
    deserializeAttachment() {
      return this.attached as Json;
    }
    send(text: string) {
      this.sent.push(JSON.parse(text));
    }
    close() {}
  }

  it("the tower: a floor begun as an admin is one to its end, and one begun as a player is a player's, whatever the device says since", async () => {
    const w = await world();
    const start = async (c: string) => ((await w.call(c, "/api/tower/floor/start", {})).body.fight as { id: string }).id;
    const win = (c: string, fight: string) => w.call(c, "/api/tower/floor/finish", { fight, outcome: "won" });
    await w.call(w.tools, "/api/tower/run", {});
    // (An admin's quick win, the 🏆, taken at once; a player's floor only just began.)
    expect((await win(w.player, await start(w.tools))).status).toBe(200);
    const asPlayer = await start(w.player);
    expect(await win(w.tools, asPlayer)).toMatchObject({ status: 409, body: { message: "That floor only just began." } });
    expect((await win(w.player, asPlayer)).status).toBe(409);
    // (The next floor goes by the device again.)
    expect((await w.call(w.tools, "/api/tower/floor/finish", { fight: asPlayer, outcome: "lost" })).status).toBe(200);
    expect((await win(w.tools, await start(w.tools))).status).toBe(200);
  });

  it("a lobby's hello: a page waking from a phone's sleep isn't staff, and staff aren't a waking page; an admin playing as a player keeps a staff name", async () => {
    const w = await world();
    for (const [id, name] of [[w.eric.id, "HunChess Eric"], [w.ann.id, "HunChess Ann"]]) await w.sql.run("UPDATE users SET name = ? WHERE id = ?", name, id);
    for (const [id, cookie, name] of [[w.eric.id, w.player, "HunChess Eric"], [w.ann.id, w.ann.cookie, "Player 1"]] as const)
      for (const awake of [false, true]) {
        const d = await door(Lobby, w, { name: "x", device: "phone" });
        const first = await d.open(cookie);
        await first.hello(undefined, { steps: true, ...(awake ? { awake: true } : {}) });
        expect([d.seat(id).name, !!d.seat(id).admin], `awake: ${awake}`).toEqual([name, false]);
        // (Its page again on a second socket: one that woke changes nothing on its seat; one that loaded afresh says anew what it can do.)
        const { token } = first.ws.sent.find((m) => m.t === "welcome")!;
        await (await d.open(cookie)).hello(token as string, awake ? { awake: true } : {});
        expect([d.seat(id).name, !!d.seat(id).admin, !!d.seat(id).steps], `awake: ${awake}, again`).toEqual([name, false, awake]);
      }
  });

  /** A lobby's object on a fake runtime, and someone's way in: their request (its cookies), then their hello. */
  async function door(Kind: typeof Lobby | typeof SquadsLobby, w: World, hello: Json) {
    const store = new Map<string, unknown>();
    const sockets: Socket[] = [];
    let loading: Promise<unknown> = Promise.resolve();
    const runtime = {
      storage: {
        get: async (k: string | string[]) => (Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, store.get(x)])) : store.get(k)),
        list: async () => new Map(),
        put: async (k: string | Json, v?: unknown) => {
          for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, JSON.parse(JSON.stringify(val)));
        },
        setAlarm: async () => undefined,
        deleteAlarm: async () => undefined,
        deleteAll: async () => store.clear(),
      },
      getWebSockets: () => sockets,
      acceptWebSocket: (ws: Socket) => void sockets.push(ws),
      waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
      blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
    };
    const lobby = new Kind(runtime as unknown as DurableObjectState, w.env as never);
    await loading;
    await (lobby as unknown as { create(code: string, o?: object): Promise<unknown> }).create("ADMIN", Kind === SquadsLobby ? { fillAt: Date.now() + 60_000 } : undefined);
    const open = async (cookie: string) => {
      await lobby.fetch(new Request("https://hunchess.com/api/lobby/ADMIN/ws", { headers: { Upgrade: "websocket", cookie } }));
      const ws = sockets.at(-1)!;
      return { ws, admin: () => !!ws.deserializeAttachment().admin, hello: (token?: string, more: Json = {}) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", ...hello, ...more, ...(token ? { token } : {}) })) };
    };
    const come = async (cookie: string, token?: string) => {
      const { ws, hello: say } = await open(cookie);
      await say(token);
      const welcome = ws.sent.find((m) => m.t === "welcome") as { token?: string } | undefined;
      expect(welcome, JSON.stringify(ws.sent)).toBeTruthy();
      return { socket: !!ws.deserializeAttachment().admin, token: welcome!.token };
    };
    const seat = (id: string) => {
      const r = store.get("lobby") as { humans: { id: string; name: string; admin?: boolean; steps?: boolean }[]; accounts: Record<string, string> };
      return r.humans.find((h) => r.accounts[h.id] === id)!;
    };
    return { come, open, seat };
  }

  for (const [name, Kind, hello] of [
    ["a lobby", Lobby, { name: "Eric", device: "computer" }],
    ["a Squads lobby", SquadsLobby, { v: SQUADS_PROTOCOL, name: "Eric" }],
  ] as const) {
    it(`${name}: a seat taken as an admin stays one, one taken as a player stays a player's; staff keep their name`, async () => {
      for (const [first, then, admin] of [
        [ON, OFF, true],
        [OFF, ON, false],
      ] as const) {
        const w = await world();
        await w.sql.run("UPDATE users SET name = 'Eric' WHERE id = ?", w.eric.id);
        const d = await door(Kind, w, hello);
        const { token, socket } = await d.come(`${w.eric.cookie}; ${first}`);
        expect([socket, !!d.seat(w.eric.id).admin, d.seat(w.eric.id).name]).toEqual([admin, admin, "Eric"]);
        expect((await d.come(`${w.eric.cookie}; ${then}`, token)).socket).toBe(admin);
        expect(!!d.seat(w.eric.id).admin).toBe(admin);
        await d.come(`${w.ann.cookie}; ${ON}`);
        expect(!!d.seat(w.ann.id).admin).toBe(false);
      }
    });

    it(`${name}: two of their devices open before the seat is taken: the first to join decides, whichever it is, and the other plays as the seat does`, async () => {
      for (const [first, second, admin] of [
        [ON, OFF, true],
        [OFF, ON, false],
      ] as const) {
        const w = await world();
        const hat = ((await w.call(w.tools, "/api/locker")).body.items as { id: string }[]).find((i) => i.id === "admin:santa-hat")!;
        await w.call(w.tools, "/api/locker/equip", { slot: "head", item: hat.id });
        for (const together of [false, true]) {
          const d = await door(Kind, w, hello);
          const [a, b] = [await d.open(`${w.eric.cookie}; ${first}`), await d.open(`${w.eric.cookie}; ${second}`)];
          // (One after the other, or the second while the first is still being read.)
          if (together) await Promise.all([a.hello(), b.hello()]);
          else for (const s of [a, b]) await s.hello();
          // (Together, whichever got in first: the seat, both sockets and the look still agree.)
          const is = together ? !!d.seat(w.eric.id).admin : admin;
          expect([!!d.seat(w.eric.id).admin, a.admin(), b.admin(), JSON.stringify(d.seat(w.eric.id)).includes("santa-hat")], together ? "together" : "in turn").toEqual([is, is, is, is]);
        }
      }
    });
  }
});
