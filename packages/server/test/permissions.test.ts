import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ADMIN, BOARD_SKINS, BOSS_CRATES, GUEST_LINES, PAYMENTS, SHOP, TOWER_ITEM_IDS, TRADES, TUTORIAL, boardPrice, championPrice, boardItemId, guestMayCall, keyPrice, offerPrice } from "@chessroyale/core";
import { createSession, ensureSchema, grantReward, setChatOn, signInWithIdentity } from "../src/accounts.ts";
import { STALE_ADMIN } from "../src/admin.ts";
import { forgetSecrets } from "../src/api.ts";
import { LiveHub } from "../src/live-hub.ts";
import { addTester } from "../src/testers.ts";
import { saveContact } from "../src/contact.ts";
import { memoryDb } from "./memory-db.ts";
import { CONTROL_ROUTES } from "../src/control-routes.ts";
import { ROUTES, TOO_BIG, type Answer, type Row } from "./permissions-table.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null, warmEngine: async () => true }));
const { default: worker } = await import("../src/index.ts");

/**
 * The server's routes as permissions-table.ts has them, each asked through the whole Worker with sign-in set up and the test switches off,
 * as on the live site: the right person gets the right answer, everyone else the refusal written for them, a field outside its limits is
 * refused with a message, and a request sent twice counts once.
 */

const site = "https://hunchess.com";
const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), passThroughOnException() {} } as unknown as ExecutionContext;
const now = Date.now();
const nameOf = (r: Row) => `${r.method} ${r.path}`;

/** A Durable Object's stub: the calls a route makes on it, answered as a waiting lobby, party or game would. */
const stubs = (calls: Record<string, unknown>) => ({
  idFromName: (n: string) => n,
  get: () => new Proxy({}, { get: (_, k) => (k === "then" ? undefined : k === "fetch" ? async () => new Response("Expected a WebSocket", { status: 426 }) : async (...a: unknown[]) => (typeof calls[k as string] === "function" ? (calls[k as string] as (...a: unknown[]) => unknown)(...a) : (calls[k as string] ?? null))) }),
});

async function world() {
  forgetSecrets();
  vi.stubGlobal("fetch", async () => new Response("{}"));
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const store = new Map<string, unknown>();
  const storage = {
    get: async (k: string) => store.get(k),
    put: async (k: string, v: unknown) => void store.set(k, structuredClone(v)),
    delete: async (k: string | string[]) => [k].flat().forEach((x) => store.delete(x)),
    list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))),
    getAlarm: async () => null,
    setAlarm: async () => undefined,
  };
  let ready: Promise<unknown> = Promise.resolve();
  const hub = new LiveHub({ storage, blockConcurrencyWhile: (fn: () => Promise<unknown>) => (ready = fn()) } as never, {} as never);
  await ready;
  const waiting = { searching: true, ticket: "ticket-0001", waitedMs: 0 };
  /** Whose Auto Chess game it is, as the game would say. */
  const plays = { uid: "" };
  const env: Record<string, unknown> = {
    DB: d1,
    LOAD_TEST: "1",
    RESEND_API_KEY: "re_test",
    PASSWORD_KEY: "a-test-key-0123456789-0123456789-0123",
    ADMIN_EMAILS: "boss@example.com, boss2@example.com",
    LIVE: { idFromName: () => "g", get: () => hub },
    MATCHMAKER: stubs({ next: { code: "ABCDE" }, duelNext: waiting, autochessNext: waiting, cancel: {} }),
    LOBBIES: stubs({ create: true, exists: true, status: { phase: "waiting" }, refereeing: false, holdsTowerFloor: false }),
    PARTIES: stubs({ create: true, status: { kind: "boss", members: 1, state: "open" } }),
    SQUADS: stubs({ create: true, exists: true, status: { phase: "waiting" } }),
    DUELS: stubs({ create: true, exists: true, status: { phase: "play" } }),
    AUTOCHESS: stubs({ status: (uid: string) => ({ phase: "buy", yours: uid === plays.uid }) }),
    EVENTS: stubs({}),
  };
  const account = async (email: string, sessionAt = now, madeAt = now) => {
    const u = await signInWithIdentity(sql, null, "email", email, {}, madeAt);
    await setChatOn(sql, u.id, true);
    return { id: u.id, token: await createSession(sql, u.id, sessionAt) };
  };
  const [ann, bob, cy, boss, boss2] = [await account("ann@example.com"), await account("bob@example.com"), await account("cy@example.com"), await account("boss@example.com"), await account("boss2@example.com")];
  const stale = { id: boss.id, token: await createSession(sql, boss.id, now - (ADMIN.sessionHours + 1) * 3_600_000) };
  const tess = await account("tess@example.com");
  await addTester(sql, "tess@example.com", 1, "", now);
  // Two who may trade: the admins until TRADES.enabled, then two players past the new account's and the new device's waits.
  const weeksAgo = now - 14 * 86_400_000;
  const [trader, trader2] = TRADES.enabled ? [await account("tia@example.com", weeksAgo, weeksAgo), await account("tom@example.com", weeksAgo, weeksAgo)] : [boss, boss2];
  // The two traders' open trade, and Ann's kept 1 v 1 game.
  const trade = "a".repeat(24);
  await sql.run("INSERT INTO trades (id, a, b, status, version, nonce, created_at, updated_at) VALUES (?, ?, ?, 'open', 1, 'n', ?, ?)", trade, trader.id, trader2.id, now, now);
  await sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, 1), (?, ?, 1)", trader.id, trader2.id, trader2.id, trader.id);
  await sql.run("INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce) VALUES ('duel-0001', ?, ?, 'blitz', '1-0', 'resign', 'e2e4 e7e5', '', 1, 2, 'n')", ann.id, bob.id);
  const board = BOARD_SKINS.find((b) => boardPrice(b) > 0 && !b.rank && !b.unlock)!;
  const message = await saveContact(sql, { topic: "other", message: "Hello", lang: null, userId: bob.id, email: null }, now);
  const things: Record<string, unknown> = {
    message,
    ann: ann.id,
    bob: bob.id,
    cy: cy.id,
    trade,
    tradeVersion: 1,
    duel: "duel-0001",
    lobby: "ABCDE",
    party: "ABCDE",
    cup: "wc-2030-01-05",
    keyPrice: keyPrice(),
    cratePrice: offerPrice("boss"),
    championPrice: championPrice(),
    champions: SHOP.champions.roll,
    board: boardItemId(board.id),
    boardPrice: boardPrice(board),
    crate: "winter-1",
    bossCrate: BOSS_CRATES[0]!.id,
    boss: BOSS_CRATES[0]!.boss,
    towerItem: TOWER_ITEM_IDS[0],
    part: TUTORIAL.parts[0],
    pack: PAYMENTS.packs[0]!.id,
    packCents: PAYMENTS.packs[0]!.cents,
  };
  let n = 0;
  /** A new player with coins and crates, so no row meets another's leftovers. */
  const player = async () => {
    const p = await account(`player${n++}@example.com`);
    await grantReward(sql, p.id, 5000, 20);
    return p;
  };
  type Asker = { id: string; token: string } | null;
  /** A name nobody has: the same one each time for one player, who has one name change. */
  const names = new Map<string, string>();
  const newName = (me: Asker) => {
    const name = (me && names.get(me.id)) ?? `Newby${n++}`;
    if (me) names.set(me.id, name);
    return name;
  };
  const fill = (v: unknown, me: Asker): unknown => {
    if (typeof v === "string" && v.startsWith("@") && v !== TOO_BIG) return v === "@me" ? me?.id : v === "@email" ? `new${n++}@example.com` : v === "@name" ? newName(me) : things[v.slice(1)];
    // (A new purchase each time: the same id again would answer the first one's.)
    if (typeof v === "string" && v.startsWith("request-")) return `${v}-${n++}`;
    return Array.isArray(v) || !v || typeof v !== "object" ? v : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, me)]));
  };
  const ask = async (method: string, path: string, me: Asker, body?: Record<string, unknown>, o: { form?: boolean; env?: object; headers?: Record<string, string> } = {}) => {
    const to = path.replace(/:(\w+)/g, (_, k: string) => String(things[k]));
    const headers: Record<string, string> = { ...(me ? { cookie: `hc_session=${me.token}` } : {}), ...(method === "GET" ? {} : { origin: site }), ...o.headers };
    let sent: BodyInit | undefined;
    if (method !== "GET" && o.form) sent = new URLSearchParams(body as Record<string, string>);
    else if (method !== "GET") {
      headers["content-type"] = "application/json";
      sent = JSON.stringify(body ?? {}).replaceAll(JSON.stringify(TOO_BIG), "1e999");
    }
    const writes = async () => (await sql.first<{ n: number }>("SELECT total_changes() AS n"))!.n;
    const before = await writes();
    const res = await worker.fetch(new Request(site + to, { method, headers, body: sent, redirect: "manual" }), { ...env, ...o.env } as never, ctx);
    const text = await res.text();
    let read: Record<string, unknown> | null = null;
    try {
      read = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // (A page, a file or nothing.)
    }
    return { status: res.status, body: read, text, message: typeof read?.message === "string" ? read.message : null, wrote: (await writes()) - before };
  };
  /** The row's allowed request by `me`, one field changed if given (a "?name" is the address's). */
  const askRow = async (r: Row, me: Asker, change?: { field: string; value: unknown }, o: { env?: object } = {}) => {
    // (The trade as it was first: open, nothing said yet.)
    if (r.path.includes(":trade")) await sql.run("UPDATE trades SET status = 'open', version = 1, a_ready = 0, b_ready = 0 WHERE id = ?", trade);
    const body = r.body && { ...(fill(r.body, me) as Record<string, unknown>) };
    let path = r.path;
    if (change?.field.startsWith("?")) {
      const url = new URL(site + path);
      url.searchParams.set(change.field.slice(1), String(change.value));
      path = url.pathname + url.search;
    } else if (change) body![change.field] = change.value;
    return ask(r.method, path, me, body, { form: r.form, ...o });
  };
  /** Everything a row needs asked first, by the one who asks. */
  const prepare = async (r: Row, me: NonNullable<Asker>) => {
    for (const [m, p, b] of r.first ?? []) {
      const a = await ask(m, p, me, b && (fill(b, me) as Record<string, unknown>));
      expect(a.status, `${nameOf(r)}: first ${m} ${p}: ${a.text.slice(0, 200)}`).toBe(200);
      if (p === "/api/quests") things.quest = (a.body as { quests: { id: string; canReroll: boolean }[] }).quests.find((q) => q.canReroll)!.id;
    }
  };
  /** Someone the row lets in. */
  const allowed = async (r: Row) => {
    if (r.path.startsWith("/api/1v1/games/") || r.path === "/api/1v1/judge") return ann;
    if (r.path === "/api/autochess/game/:lobby") return (plays.uid = ann.id), ann;
    if (r.path === "/api/me/email") {
      const u = await signInWithIdentity(sql, null, "google", `google-${n++}`, {}, now);
      return { id: u.id, token: await createSession(sql, u.id, now) };
    }
    if (r.by === "trader") return trader;
    if (r.by === "boss" || r.who === "admin") return boss;
    return r.who === "tester" ? tess : player();
  };
  return { sql, env, things, ann, bob, cy, boss, boss2, trader, trader2, stale, tess, player, ask, askRow, prepare, allowed };
}

let w: Awaited<ReturnType<typeof world>>;
beforeAll(async () => {
  w = await world();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The server a row is asked on: a test server for what's only there (`live`: the live site even so), Stripe set up for its webhook. */
const envOf = (r: Row, live = false) => (r.who === "test" && !live ? { TEST_SWITCHES: "1" } : r.path === "/api/stripe/webhook" || r.path === "/api/buy/checkout" ? { STRIPE_SECRET_KEY: "sk_test_0123456789", STRIPE_WEBHOOK_SECRET: "whsec_0123456789" } : {});
const said = (a: { status: number; message: string | null; text: string }, no: Answer): Answer => [a.status, no[1] === null ? null : (a.message ?? a.text)];

describe("the table", () => {
  it("has a row for every address the server's code names (the Control Room's are its own list, asked below)", () => {
    const src = new URL("../src/", import.meta.url);
    const rows = new Set(ROUTES.map((r) => r.path.split("?")[0]));
    const missing = new Set<string>();
    for (const f of readdirSync(src).filter((x) => x.endsWith(".ts"))) {
      const code = readFileSync(new URL(f, src), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      for (const [, path] of code.matchAll(/["'`](\/(?:api|admin)\/[\w./-]*\w)["'`]/g)) if (!rows.has(path!) && path !== "/api/admin/fairplay" && !path!.startsWith("/api/control/")) missing.add(`${path} (${f})`);
    }
    expect([...missing]).toEqual([]);
  });
});

describe("who may ask", () => {
  // (Every row the Control Room has, as it runs them: control.test.ts asks them on its own address.)
  it.each(CONTROL_ROUTES.map((r) => [`${r.method} ${r.path}`, r] as const))("%s: not here, whoever asks", async (_, r) => {
    for (const who of [null, w.cy, w.tess, w.boss]) {
      const a = await w.askRow({ method: r.method, path: r.path.replace(/:\w+/g, "x1"), who: "admin", body: {} }, who);
      expect([a.status, a.message]).toEqual([404, "Not found"]);
    }
  });
  it.each(ROUTES.map((r) => [nameOf(r), r] as const))("%s", async (_, r) => {
    // Signed out: in for "anyone"; else asked to sign up, before the route runs. The admins' and the programs' own say what they say to anyone else.
    const [path] = r.path.split("?");
    const guest = await w.askRow(r, null);
    if (r.who === "anyone") {
      expect(guestMayCall(r.method, path!.replace(":lobby", "ABCDE"))).toBe(true);
      expect(guest.status, guest.text.slice(0, 200)).toBe(r.ok ?? 200);
      expect(guest.body?.signUp).toBeUndefined();
    } else if (r.signedOut) expect([guest.status, guest.message]).toEqual(r.signedOut);
    else if (path!.startsWith("/api/admin/") || path!.startsWith("/admin/")) expect([guest.status, guest.message ?? guest.text]).toEqual([404, "Not found"]);
    else if (r.path === "/api/stripe/webhook") expect(guest.body?.signUp).toBeUndefined();
    else expect([guest.status, guest.body]).toEqual([403, { message: GUEST_LINES.account, signUp: true }]);

    // Signed in, but not one it's for.
    if (r.who === "admin") {
      const no = r.others ?? [404, "Not found"];
      for (const who of [w.cy, w.tess]) expect(said(await w.askRow(r, who), no)).toEqual(no);
      const old = await w.askRow(r, w.stale);
      if (r.stale === "hidden") expect([old.status, old.message ?? old.text]).toEqual([404, "Not found"]);
      else if (r.stale === "in") expect(old.status, old.text.slice(0, 200)).toBe(r.ok ?? 200);
      else if (r.method === "GET" && r.path.startsWith("/admin/")) expect(old.text).toContain("<h1>Sign in again</h1>");
      else expect([old.status, old.message]).toEqual([401, STALE_ADMIN]);
    }
    if (r.others && r.who !== "admin") {
      // (`allowed` first: it says whose the thing is.)
      await w.allowed(r);
      expect(said(await w.askRow(r, w.cy, undefined, { env: envOf(r, true) }), r.others)).toEqual(r.others);
      if (r.who === "test") expect(said(await w.askRow(r, w.boss), r.others), "an admin, on the live site").toEqual(r.others);
    }

    // Someone it's for.
    if (r.who === "machine") return;
    const me = await w.allowed(r);
    await w.prepare(r, me);
    const a = await w.askRow(r, me, undefined, { env: envOf(r) });
    expect(a.status, a.text.slice(0, 300)).toBe(r.ok ?? 200);
    expect(a.body?.signUp).toBeUndefined();
  });

  it("a page on another site changes nothing: every request but a GET is refused by its Origin", async () => {
    for (const r of ROUTES.filter((x) => x.method !== "GET")) {
      const a = await w.ask(r.method, r.path, w.boss, {}, { headers: { origin: "https://example.com" } });
      expect([nameOf(r), a.status, a.message]).toEqual([nameOf(r), 403, "Not from here."]);
    }
  });
});

describe("what a field may hold", () => {
  const rows = ROUTES.filter((r) => r.fields);
  it.each(rows.map((r) => [nameOf(r), r] as const))("%s", async (_, r) => {
    const wrong: string[] = [];
    for (const [name, f] of Object.entries(r.fields!))
      for (const { bad, no, counted } of f.outside) {
        const me = r.who === "anyone" ? null : await w.allowed(r);
        if (me) await w.prepare(r, me);
        for (const value of bad) {
          const a = await w.askRow(r, me, { field: name, value }, { env: envOf(r) });
          const got = `${name} = ${JSON.stringify(value).slice(0, 40)}: ${a.status} ${(a.message ?? a.text).slice(0, 120)}`;
          if (no && (a.status !== no[0] || (!a.message && !a.text && no[0] !== 303) || (no[1] !== null && (a.message ?? a.text) !== no[1]))) wrong.push(`${got} (wanted ${no.join(" ")})`);
          if (no && !counted && a.wrote) wrong.push(`${got}: refused, but it wrote ${a.wrote} rows`);
          if (!no && a.status !== (r.ok ?? 200)) wrong.push(`${got} (wanted ${r.ok ?? 200}, as if it weren't sent)`);
        }
      }
    expect(wrong).toEqual([]);
  });
});

describe("the same request twice counts once", () => {
  /** What's counted for an account: its wallet, its things and what it asked for. */
  const COUNTS = {
    coins: "SELECT coins AS n FROM wallets WHERE user_id = ?",
    keys: "SELECT crate_keys AS n FROM wallets WHERE user_id = ?",
    items: "SELECT COUNT(*) AS n FROM items WHERE user_id = ?",
    results: "SELECT COUNT(*) AS n FROM results WHERE user_id = ?",
    requests: "SELECT COUNT(*) AS n FROM friend_requests WHERE from_id = ?",
    reports: "SELECT COUNT(*) AS n FROM reports WHERE reporter = ?",
    blocks: "SELECT COUNT(*) AS n FROM blocks WHERE user_id = ?",
    ledger: "SELECT COUNT(*) AS n FROM ledger WHERE account = (SELECT account FROM ledger_accounts WHERE user_id = ?)",
  };
  const counts = async (id: string) => Object.fromEntries(await Promise.all(Object.entries(COUNTS).map(async ([k, q]) => [k, (await w.sql.first<{ n: number }>(q, id))?.n ?? 0]))) as Record<keyof typeof COUNTS, number>;

  it.each([
    ["a crate key", "/api/shop/key", { request: "once-0001", price: "@keyPrice" }, ["coins", "keys", "ledger"]],
    ["crates", "/api/shop/crate", { offer: "boss", request: "once-0002", price: "@cratePrice" }, ["coins", "ledger"]],
    ["a champion", "/api/shop/champion", { request: "once-0003", price: "@championPrice", champions: "@champions" }, ["coins", "ledger"]],
    ["a board", "/api/shop/buy", { item: "@board", price: "@boardPrice" }, ["coins", "ledger"]],
    ["a crate opened", "/api/locker/open", { crate: "@crate", request: "once-0004" }, ["keys"]],
    ["a friend request", "/api/friends/request", { id: "@bob" }, ["requests"]],
    ["a report", "/api/report", { target: "@bob", reason: "Cheating" }, ["reports"]],
    ["a block", "/api/friends/block", { id: "@bob" }, ["blocks"]],
    ["a solo game's result", "/api/results", { mode: "boss", placement: 1, players: 1, moves: 5, game: "@game" }, ["results"]],
  ] as const)("%s", async (_, path, body, moved) => {
    const me = await w.player();
    if (path === "/api/locker/open") for (const i of [1, 2]) expect((await w.ask("POST", "/api/shop/key", me, { request: `twokeys-${i}`, price: w.things.keyPrice })).status).toBe(200);
    if (path === "/api/results") w.things.game = (await w.ask("POST", "/api/xp/solo/start", me, { mode: "boss" })).body!.game;
    const sent = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, typeof v === "string" && v.startsWith("@") ? w.things[v.slice(1)] : v]));
    const before = await counts(me.id);
    expect((await w.ask("POST", path, me, sent)).status).toBe(200);
    const once = await counts(me.id);
    for (const k of moved) expect(once[k], `${k} after the first`).not.toBe(before[k]);
    const again = await w.ask("POST", path, me, sent);
    expect(again.status, again.text.slice(0, 200)).toBeLessThan(500);
    expect(await counts(me.id)).toEqual(once);
    // (An opening's items aren't counted here: a bonus crate comes by chance.)
    // (And the two at the same moment, as a double tap sends them.)
    const other = await w.player();
    if (path === "/api/locker/open") for (const i of [1, 2]) await w.ask("POST", "/api/shop/key", other, { request: `twokeys-${i}`, price: w.things.keyPrice });
    if (path === "/api/results") sent.game = (await w.ask("POST", "/api/xp/solo/start", other, { mode: "boss" })).body!.game;
    const start = await counts(other.id);
    await Promise.all([w.ask("POST", path, other, sent), w.ask("POST", path, other, sent)]);
    const both = await counts(other.id);
    for (const k of moved) expect(both[k] - start[k], `${k} after two at once`).toBe(once[k] - before[k]);
  });

  it("an admin's grant of crate keys", async () => {
    const grant = () => w.ask("POST", "/api/locker/grant", w.boss, { keys: 2, request: "once-grant-1" });
    const before = await counts(w.boss.id);
    await Promise.all([grant(), grant()]);
    expect((await grant()).status).toBeLessThan(500);
    expect((await counts(w.boss.id)).keys - before.keys).toBe(2);
  });

  it("a beta tester added: one mark, its starting coins paid once", async () => {
    const add = () => w.ask("POST", "/admin/testers/add", w.boss, { email: "tess@example.com", coins: "300", note: "" }, { form: true });
    const count = async () => [(await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM testers WHERE user_id = ?", w.tess.id))!.n, (await counts(w.tess.id)).coins];
    expect((await add()).status).toBe(303);
    const once = await count();
    expect(once[0]).toBe(1);
    expect((await add()).status).toBe(303);
    expect(await count()).toEqual(once);
  });

  it("a trade opened: the open one answers", async () => {
    const [a, b] = [w.trader, w.trader2];
    const open = async () => (await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM trades WHERE status = 'open'"))!.n;
    await w.sql.run("UPDATE sessions SET created_at = ? WHERE user_id IN (?, ?)", now - 100 * 3_600_000, a.id, b.id);
    await w.sql.run("UPDATE trades SET status = 'canceled'");
    const first = await w.ask("POST", "/api/trades", a, { with: b.id });
    expect(first.status, first.text.slice(0, 200)).toBe(200);
    const again = await w.ask("POST", "/api/trades", b, { with: a.id });
    expect((again.body!.trade as { id: string }).id).toBe((first.body!.trade as { id: string }).id);
    expect(await open()).toBe(1);
  });
});
