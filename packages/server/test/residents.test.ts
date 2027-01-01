import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOT_LOOKS, CHROMAS, ITEM_DEFS, RANKED_1V1, SHOP, championTradeable, mulberry32, modeSettings, pairUp, residentCountry } from "@chessroyale/core";
import { type FairMove } from "@chessroyale/anticheat";
import { DUEL_PROTOCOL } from "@chessroyale/chess/duel";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { forgetAccessKeys } from "../src/access.ts";
import { cleanName, createGuest, createSession, ensureSchema, getUser, profile, publicProfile, recordResult, signInWithIdentity, userFromToken, type Sql, type User } from "../src/accounts.ts";
import { banCheck, caseOf, decide, raiseCase, recordFairPlay, relevel, reportPlayer, setCase } from "../src/fairplay.ts";
import { deepCheckRun } from "../src/fairplay-deep.ts";
import { searchPlayers } from "../src/friends.ts";
import { RESIDENTS_PAUSED, residentsPaused, residentsPlay } from "../src/kill-switches.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { ladderTop } from "../src/ladder.ts";
import { forgetTopPlaces, rankedSummary, topPlace } from "../src/ranked-schema.ts";
import { championsOf } from "../src/champions-schema.ts";
import { duelEntrant, rankedRecordOf } from "../src/ranked.ts";
import { BEAT_MAX_BYTES, RESIDENT_ROUTES, SEED_MAX, handleResidents, hostHealth, residentEmail, residentRoster, retireResidents, seedChampion, type ResidentAnswer, type ResidentsReport, type RosterEntry } from "../src/residents.ts";
import { claimIfFree, nameKeyOf } from "../src/names.ts";
import { residentName } from "../src/resident-names.ts";
import { ACROSS, LIST, SWEARS } from "../src/text-filter-list.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { Lobby } = await import("../src/lobby-do.ts");
const { DuelGame } = await import("../src/duel-do.ts");
const { SquadsLobby, SquadsParty } = await import("../src/squads-do.ts");
const { default: worker } = await import("../src/index.ts");

/**
 * Residents (residents.ts; docs/decisions/2026-11-25-residents-server.md): accounts a program plays as people do. The route makes
 * and signs them in (an admin, the e2e's key, or Access with the residents' or the test accounts' token), seeds their lockers through
 * the ledger, reports on them and keeps the program's heartbeat; they count on rankings; the kill switch PAUSE_RESIDENTS refuses them
 * everywhere (every /api/* route, every room); fair play records them and never acts on them.
 */

const T0 = Date.UTC(2026, 10, 25, 12);
const ADMIN = "boss@example.com";
const E2E_KEY = "k".repeat(40);
const URL_ = "https://hunchess.test/api/admin/residents";
const RESIDENTS_CLIENT = "residents-client.access";
const TEST_CLIENT = "demo-client.access";

afterEach(() => forgetAccessKeys());

/** A database and the route, as `as` (headers): `access` names the service token's client ID the request came through Access with. */
async function world(envExtra: Record<string, string> = {}) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const env: Record<string, unknown> = { DB: d1, ADMIN_EMAILS: ADMIN, RESIDENTS_CLIENT_ID: RESIDENTS_CLIENT, TEST_ACCOUNTS_CLIENT_ID: TEST_CLIENT, ...envExtra };
  const call = (method: string, headers: Record<string, string> = {}, body?: unknown, opts: { access?: string; e2e?: string; path?: string; raw?: string; seed?: number } = {}) =>
    handleResidents(
      new Request(`${URL_}${opts.path ?? ""}`, {
        method,
        headers: { ...(body !== undefined || opts.raw ? { "content-type": "application/json" } : {}), ...headers },
        ...(opts.raw !== undefined ? { body: opts.raw } : body !== undefined ? { body: JSON.stringify(body) } : {}),
      }),
      { ...env, ...(opts.e2e ? { E2E_SQL: opts.e2e } : {}) } as never,
      { now: T0, access: async (_r, e) => !!opts.access && e.OPS_ACCESS_CLIENT_ID === opts.access, rng: mulberry32(opts.seed ?? 1) },
    );
  /** The program makes (or finds) a resident through its token. */
  const make = async (name: string, look?: unknown, seed?: number, cookie?: string) => {
    const res = (await call("POST", cookie ? { cookie } : {}, { name, ...(look ? { look } : {}) }, { access: RESIDENTS_CLIENT, seed }))!;
    return { res, body: (await res.clone().json()) as ResidentAnswer & { message?: string } };
  };
  return { sql, d1, env, call, make };
}

async function signedIn(sql: Sql, email: string, now = T0 - 1000) {
  const g = await createGuest(sql, now, email.split("@")[0]!);
  const u = await signInWithIdentity(sql, g.user, "email", email, {}, now);
  return { user: u, cookie: `hc_session=${await createSession(sql, u.id, now)}` };
}

const tokenOf = (res: Response) => decodeURIComponent(res.headers.get("set-cookie")?.match(/hc_session=([^;]+)/)?.[1] ?? "");

describe("residents: who may use the route", () => {
  it("is Not found to anyone but an admin, the e2e's key, or Access with the residents' or the test accounts' token", async () => {
    const { sql, call } = await world();
    const player = await signedIn(sql, "player@example.com");
    for (const headers of [{}, { cookie: player.cookie }, { authorization: "Bearer anything" }] as Record<string, string>[]) {
      for (const [method, path] of [["GET", ""], ["POST", ""], ["POST", "/beat"]] as const) expect((await call(method, headers, method === "POST" ? { name: "Mossy" } : undefined, { path }))!.status).toBe(404);
    }
    // Another token Access issued (the health view's, say): not this route's.
    expect((await call("GET", {}, undefined, { access: "ops-client.access" }))!.status).toBe(404);
    expect((await call("GET", { "x-e2e-sql": "wrong".repeat(10) }, undefined, { e2e: E2E_KEY }))!.status).toBe(404);
    // (A change from another site is refused before any route, by index.ts's one Origin check: accounts-audit.test.ts, Dec 3.)
    const admin = await signedIn(sql, ADMIN);
    // Each that may: the residents' token, the test accounts' (the first runs), the e2e's key, an admin.
    expect((await call("GET", {}, undefined, { access: RESIDENTS_CLIENT }))!.status).toBe(200);
    expect((await call("GET", {}, undefined, { access: TEST_CLIENT }))!.status).toBe(200);
    expect((await call("GET", { "x-e2e-sql": E2E_KEY }, undefined, { e2e: E2E_KEY }))!.status).toBe(200);
    expect((await call("GET", { cookie: admin.cookie }))!.status).toBe(200);
    // (Other paths aren't this route's.)
    expect(await handleResidents(new Request("https://hunchess.test/api/admin/test-accounts"), { DB: memoryDb().d1 })).toBeNull();
  });

  it("an empty RESIDENTS_CLIENT_ID lets no token in through it", async () => {
    const { call } = await world({ RESIDENTS_CLIENT_ID: " ", TEST_ACCOUNTS_CLIENT_ID: "" });
    expect((await call("GET", {}, undefined, { access: " " }))!.status).toBe(404);
    expect((await call("GET", {}, undefined, { access: "" }))!.status).toBe(404);
  });
});

describe("residents: every route the program calls is served (the outside audit of Dec 4, pass 2a, finding 1)", () => {
  it("each path in scripts/residents is one of RESIDENT_ROUTES, and the program's GET there is never Not found", async () => {
    const dir = new URL("../../../scripts/residents/", import.meta.url);
    const called = new Set(
      readdirSync(dir)
        .filter((f) => f.endsWith(".ts"))
        .flatMap((f) => [...readFileSync(new URL(f, dir), "utf8").matchAll(/\/api\/admin\/residents(?:\/[a-z]+)?/g)].map((m) => m[0])),
    );
    expect([...called].sort()).toEqual(expect.arrayContaining(["/api/admin/residents/deep", "/api/admin/residents/human", "/api/admin/residents/judge"]));
    const { call } = await world();
    for (const path of called) {
      expect(RESIDENT_ROUTES as readonly string[], path).toContain(path);
      const res = await call("GET", {}, undefined, { access: RESIDENTS_CLIENT, path: path.slice("/api/admin/residents".length) });
      expect(res, path).not.toBeNull();
      // (The heartbeat and the roster are POST only: their GET is 405, a route all the same.)
      expect(res!.status, path).toBe(/\/(beat|roster)$/.test(path) ? 405 : 200);
    }
  });

  it("the 1 v 1 deep check: GET lists the sides waiting; POST from the program reaches residentDeep (a bad body is its 400, never the route's 404)", async () => {
    const { call } = await world();
    const list = (await call("GET", {}, undefined, { access: RESIDENTS_CLIENT, path: "/deep" }))!;
    expect([list.status, await list.json()]).toEqual([200, { sides: [] }]);
    const post = (await call("POST", {}, { game: "nope" }, { access: RESIDENTS_CLIENT, path: "/deep" }))!;
    expect([post.status, await post.json()]).toEqual([400, { message: "Bad request" }]);
  });
});

describe("residents: making one and signing in", () => {
  it("makes <slug>@resident.hunchess with the resident flag (not a test account), its look, and signs the program in", async () => {
    const { sql, make } = await world();
    const { res, body } = await make("Mossy Bishop", { pawn: "black", icon: "🦊" });
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ name: "Mossy Bishop", email: "mossy-bishop@resident.hunchess", created: true, reused: false });
    const row = await sql.first<{ resident: number; test: number | null; pawn_color: string; icon: string }>("SELECT resident, test, pawn_color, icon FROM users WHERE id = ?", body.id);
    expect(row).toEqual({ resident: 1, test: null, pawn_color: "black", icon: "🦊" });
    // The session cookie is the resident's.
    const me = await userFromToken(sql, tokenOf(res), T0);
    expect(me).toMatchObject({ id: body.id, resident: 1 });
    // Again: found, not made again, its look kept.
    const again = await make("Mossy Bishop", { pawn: "white" });
    expect(again.body).toMatchObject({ id: body.id, created: false, seeded: [] });
    expect((await getUser(sql, body.id))!.pawn_color).toBe("black");
    expect(residentEmail("  PawnStorm77 ")).toBe("pawnstorm77@resident.hunchess");
  });

  it("gives each its own country before its first GET /api/me: two can differ, each keeps its own, the host's is never taken (#1290's review, M1)", async () => {
    const { sql, call, make } = await world();
    const countryOf = async (id: string) => (await sql.first<{ country: string | null }>("SELECT country FROM users WHERE id = ?", id))!.country;
    // (The country comes from the resident's own seed on the roster, never from its name.)
    const { residents } = (await (await call("POST", {}, { count: 20 }, { access: RESIDENTS_CLIENT, path: "/roster" }))!.json()) as { residents: RosterEntry[] };
    const a = residents[0]!;
    const b = residents.find((x) => residentCountry(x.seed) !== residentCountry(a.seed))!;
    const [first, second] = [a.name, b.name];
    const one = await make(first);
    const two = await make(second);
    expect(await countryOf(one.body.id)).toBe(residentCountry(a.seed));
    expect(await countryOf(two.body.id)).toBe(residentCountry(b.seed));
    expect(await countryOf(one.body.id)).not.toBe(await countryOf(two.body.id));
    // The program's GET /api/me from the residents' host (Kosovo here, a country no resident is given) keeps the resident's own.
    const me = await profile(sql, (await getUser(sql, one.body.id))!, undefined, { country: "XK" });
    expect(me.flag).toEqual({ show: true, country: residentCountry(a.seed) });
    // Signing in again keeps it; a resident made before flags (no country yet) gets its own at its next sign-in.
    await make(first);
    expect(await countryOf(one.body.id)).toBe(residentCountry(a.seed));
    await sql.run("UPDATE users SET country = NULL WHERE id = ?", two.body.id);
    await make(second);
    expect(await countryOf(two.body.id)).toBe(residentCountry(b.seed));
  });

  it("refuses a name the filter refuses, an empty one, and an address a real account has", async () => {
    const { sql, make } = await world();
    expect((await make("")).res.status).toBe(400);
    expect((await make("!!!")).res.status).toBe(400);
    // (A hate code: the name filter's, text-filter.ts.)
    expect((await make("Bob1488")).res.status).toBe(400);
    await signedIn(sql, "quiet-rook@resident.hunchess");
    expect((await make("Quiet Rook")).res.status).toBe(409);
  });

  it("seeds 0 to 3 common locker items through one ledger op, once: the ledger stays balanced", async () => {
    const { sql, make } = await world();
    const counts = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const { body } = await make(`Res ${seed}`, undefined, seed);
      expect(body.seeded.length).toBeLessThanOrEqual(SEED_MAX);
      counts.add(body.seeded.length);
      for (const def of body.seeded) expect(ITEM_DEFS.find((d) => d.id === def)!.tier).toBe("common");
      const items = await sql.all<{ def: string }>("SELECT def FROM items WHERE user_id = ? ORDER BY def", body.id);
      expect(items.map((i) => i.def)).toEqual([...body.seeded].sort());
      const ops = await sql.all<{ op_id: string }>("SELECT DISTINCT l.op_id FROM ledger l JOIN ledger_accounts a ON a.account = l.account WHERE a.user_id = ? ORDER BY l.op_id", body.id);
      // (Its items' op and its champion's, each only if it got any: no other op at all.)
      const champion = (await championsOf(sql, body.id)).owned.length > 0;
      expect(ops.map((o) => o.op_id)).toEqual([...(champion ? [expect.stringMatching(/^resident-champion:/)] : []), ...(body.seeded.length ? [expect.stringMatching(/^resident-seed:/)] : [])]);
      expect(await ledgerMismatches(sql, body.id)).toEqual([]);
      // (Found again: nothing more.)
      expect((await make(`Res ${seed}`, undefined, seed)).body.seeded).toEqual([]);
      expect(await sql.all("SELECT id FROM items WHERE user_id = ?", body.id)).toHaveLength(body.seeded.length);
    }
    expect(counts.size).toBeGreaterThan(1);
  });

  it("a champion picked once and stored with the account, like its items: the shop's champions and color odds, his own look and secondary colors too; about half the God King", async () => {
    const { sql, make } = await world();
    type Kept = { on: Awaited<ReturnType<typeof championsOf>>["on"]; owned: number };
    const kept = new Map<string, Kept>();
    const read = async (id: string): Promise<Kept> => championsOf(sql, id).then((c) => ({ on: c.on, owned: c.owned.length }));
    const rng = mulberry32(28);
    for (let i = 0; i < 600; i++) {
      const { user } = await createGuest(sql, T0, `P${i}`);
      await seedChampion(sql, user.id, T0, rng);
      kept.set(user.id, await read(user.id));
    }
    const on = [...kept.values()].flatMap((k) => (k.on ? [k.on] : []));
    const odds = BOT_LOOKS.champion;
    const near = (got: number, want: number, what: string) => expect(Math.abs(got - want), what).toBeLessThan(0.08);
    near(on.length / kept.size, 1 - odds.godKing, "with a champion");
    // (One copy each, the one worn; the God King's have none.)
    for (const k of kept.values()) expect(k.owned).toBe(k.on ? 1 : 0);
    expect(new Set(on.map((w) => w.champion))).toEqual(new Set(SHOP.champions.roll));
    const share = (f: (w: (typeof on)[number]) => boolean) => on.filter(f).length / on.length;
    near(share((w) => w.chroma === null), odds.ownLook, "his own look");
    near(share((w) => w.colors === "secondary"), odds.secondary, "secondary colors");
    // (The colors rolled, his own look's too, by the shop's weights: the common ones the most, more than three of them seen.)
    const rows = await sql.all<{ chroma: string; no_trade: number }>("SELECT chroma, no_trade FROM champions");
    const total = CHROMAS.reduce((s, c) => s + c.weight, 0);
    for (const c of CHROMAS) near(rows.filter((r) => r.chroma === c.id).length / rows.length, c.weight / total, c.id);
    expect(new Set(rows.map((r) => r.chroma)).size).toBeGreaterThan(3);
    // Never tradeable, nothing charged, the ledger balanced.
    expect(rows.every((r) => r.no_trade === 1)).toBe(true);
    expect(championTradeable({ champion: "ninja", chroma: "red", noTrade: true })).toBe(false);
    expect(await sql.all("SELECT reason FROM ledger WHERE asset_kind = 'champion' GROUP BY reason")).toEqual([{ reason: "resident champion" }]);
    expect(await sql.all("SELECT 1 FROM ledger WHERE asset_kind <> 'champion'")).toEqual([]);
    for (const id of [...kept.keys()].slice(0, 20)) expect(await ledgerMismatches(sql, id)).toEqual([]);
    // Picked again, however it rolls: the same, the God King's too.
    let n = 0;
    for (const [id, was] of [...kept].slice(0, 60)) {
      await seedChampion(sql, id, T0 + 1, mulberry32(++n));
      expect(await read(id)).toEqual(was);
    }
    // Through the route: an account made before it had one gets its own at its next sign-in, by the server's own randomness when none is given.
    const first = await make("Before Him", undefined, 3);
    await sql.batch([
      { sql: "DELETE FROM meta WHERE key = ?", params: [`resident-champion:${first.body.id}`] },
      { sql: "DELETE FROM champions WHERE user_id = ?", params: [first.body.id] },
      { sql: "DELETE FROM champion_on WHERE user_id = ?", params: [first.body.id] },
      { sql: "DELETE FROM ledger WHERE op_id LIKE 'resident-champion:%' AND account = (SELECT account FROM ledger_accounts WHERE user_id = ?)", params: [first.body.id] },
    ]);
    expect((await make("Before Him", undefined, 3)).body.created).toBe(false);
    expect(await sql.first("SELECT value FROM meta WHERE key = ?", `resident-champion:${first.body.id}`)).not.toBeNull();
    // Two sign-ins at once: one pick, whichever, whole.
    for (let i = 0; i < 20; i++) {
      const { user } = await createGuest(sql, T0, `T${i}`);
      await Promise.all([seedChampion(sql, user.id, T0, mulberry32(i)), seedChampion(sql, user.id, T0, mulberry32(i + 1000))]);
      const k = await read(user.id);
      expect(k.owned).toBe(k.on ? 1 : 0);
      const row = await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = ?", `resident-champion:${user.id}`);
      expect(row!.value === "god-king").toBe(!k.on);
    }
  });

  it("reuses the program's live session; a new one ends the resident's others, so restarts never pile up sessions", async () => {
    const { sql, make } = await world();
    const first = await make("Pawn Storm");
    const cookie = `hc_session=${tokenOf(first.res)}`;
    // With its cookie: the same session, no new cookie.
    const kept = await make("Pawn Storm", undefined, 1, cookie);
    expect(kept.body.reused).toBe(true);
    expect(kept.res.headers.get("set-cookie")).toBeNull();
    // A restart that lost its cookies: one new session, the old one ended.
    const fresh = await make("Pawn Storm");
    expect(fresh.body.reused).toBe(false);
    expect(await sql.all("SELECT token_hash FROM sessions WHERE user_id = ?", first.body.id)).toHaveLength(1);
    expect(await userFromToken(sql, tokenOf(first.res), T0)).toBeNull();
    expect((await userFromToken(sql, tokenOf(fresh.res), T0))!.id).toBe(first.body.id);
    // Another resident's cookie isn't this one's session: a new one.
    expect((await make("Quiet Rook", undefined, 1, `hc_session=${tokenOf(fresh.res)}`)).body.reused).toBe(false);
  });

  it("an admin on the site isn't signed in as it; a banned resident gets the ban answer, no session", async () => {
    const { sql, call, make } = await world();
    const admin = await signedIn(sql, ADMIN);
    const made = (await call("POST", { cookie: admin.cookie, origin: "https://hunchess.test" }, { name: "Made On Site" }))!;
    expect(made.status).toBe(200);
    expect(made.headers.get("set-cookie")).toBeNull();
    const { body } = await make("Banned Bo");
    await setCase(sql, body.id, "banned", `admin:${ADMIN}`, "by hand, a test", T0);
    const sessions = await sql.all("SELECT token_hash FROM sessions WHERE user_id = ?", body.id);
    const res = (await make("Banned Bo")).res;
    expect(res.status).toBe(403);
    expect(res.headers.getSetCookie().some((c) => /^hc_session=[^;]+/.test(c))).toBe(false);
    expect(await sql.all("SELECT token_hash FROM sessions WHERE user_id = ?", body.id)).toEqual(sessions);
  });
});

describe("residents: the report and the heartbeat", () => {
  it("GET: every resident, today's numbers by mode and 1 v 1, fair play's would-have counts, the last heartbeat", async () => {
    const { sql, call, make } = await world();
    const a = (await make("Mossy Bishop")).body;
    const b = (await make("Pawn Storm")).body;
    const real = await signedIn(sql, "eric@example.com");
    await recordResult(sql, a.id, { mode: "crowd", online: true, placement: 3, players: 100, rating: 1200, ranked: true }, T0 - 1000);
    await recordResult(sql, a.id, { mode: "crowd", online: true, placement: 3, players: 100, rating: 1210, ranked: true }, T0 - 2 * 86_400_000);
    await recordResult(sql, real.user.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 1500, ranked: true }, T0 - 1000);
    const duel = (id: string, w: string, bl: string, at: number) =>
      sql.run("INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce) VALUES (?, ?, ?, 'blitz', '1-0', 'resign', '', '', ?, ?, 'n')", id, w, bl, at - 60_000, at);
    await duel("G1", a.id, b.id, T0 - 1000);
    await duel("G2", a.id, real.user.id, T0 - 500);
    await duel("G3", real.user.id, real.user.id, T0 - 500);
    await sql.run(
      "INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until, would) VALUES (?, 'ABCDE', 'crowd', ?, 10, 2500, 90, 'ban', '{}', NULL, NULL, 'pool'), (?, 'ABCDE', 'crowd', ?, 10, 1200, 1, 'none', '{}', NULL, NULL, NULL)",
      a.id,
      T0,
      b.id,
      T0,
    );
    const beat = (await call("POST", {}, { pool: 3, errors: { judgeLate: 2 } }, { access: RESIDENTS_CLIENT, path: "/beat" }))!;
    expect([beat.status, await beat.json()]).toEqual([200, { ok: true, at: T0, play: true }]);
    const report = (await (await call("GET", {}, undefined, { access: RESIDENTS_CLIENT }))!.json()) as ResidentsReport;
    expect(report.paused).toBe(false);
    expect(report.beat).toEqual({ at: T0, by: "access:residents", beat: { pool: 3, errors: { judgeLate: 2 } } });
    expect(report.today).toEqual({ since: Date.UTC(2026, 10, 25), results: { crowd: 1 }, players: 1, duels: 2, duelsWithPeople: 1 });
    expect(report.fairPlay).toEqual({ matches: 2, would: { watch: 0, review: 0, pool: 1, ban: 0 } });
    expect(report.residents.map((r) => [r.name, r.gamesToday])).toEqual([
      ["Mossy Bishop", 1],
      ["Pawn Storm", 0],
    ]);
  });

  it("the heartbeat keeps the latest only; refuses a body that isn't a JSON object, or is too big", async () => {
    const { sql, call } = await world();
    const beat = (raw: string) => call("POST", {}, undefined, { access: RESIDENTS_CLIENT, path: "/beat", raw });
    expect((await beat(JSON.stringify({ n: 1 })))!.status).toBe(200);
    expect((await beat(JSON.stringify({ n: 2 })))!.status).toBe(200);
    expect(await sql.all("SELECT value FROM meta WHERE key = 'residents:beat'")).toEqual([{ value: JSON.stringify({ at: T0, by: "access:residents", beat: { n: 2 } }) }]);
    // (Which token sent it, so two programs at once show: the host's own, or the test accounts' (the director's runs). The review's M3.)
    expect((await call("POST", {}, { n: 3 }, { access: TEST_CLIENT, path: "/beat" }))!.status).toBe(200);
    expect(((await (await call("GET", {}, undefined, { access: RESIDENTS_CLIENT }))!.json()) as ResidentsReport).beat?.by).toBe("access:test");
    for (const bad of ["[1,2]", "7", "not json", "null"]) expect((await beat(bad))!.status).toBe(400);
    expect((await beat(JSON.stringify({ pad: "x".repeat(BEAT_MAX_BYTES) })))!.status).toBe(413);
    // (Too big by its own word: refused before the body is read, the review's n1.)
    expect((await call("POST", { "content-length": String(BEAT_MAX_BYTES + 1) }, undefined, { access: RESIDENTS_CLIENT, path: "/beat", raw: JSON.stringify({ n: 3 }) }))!.status).toBe(413);
    expect((await call("GET", {}, undefined, { access: RESIDENTS_CLIENT, path: "/beat" }))!.status).toBe(405);
  });
});

describe("residents: on rankings, as anyone", () => {
  it("count in others' Top N% and name search (unlike test accounts), and in 1 v 1's top places (Dec 3, #1195's delta review M1)", async () => {
    const { sql, make } = await world();
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) {
      const u = await signedIn(sql, `p${i}@example.com`);
      ids.push(u.user.id);
      await recordResult(sql, u.user.id, { mode: "crowd", online: true, placement: 2, players: 100, rating: 1000 + 100 * i, ranked: true }, T0);
    }
    const before = (await publicProfile(sql, ids[9]!, T0))!.topPercent;
    const res = (await make("Mossy Bishop")).body;
    await recordResult(sql, res.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 3000, ranked: true }, T0);
    // (The 1900 player is 2nd of 11 now: the resident counts.)
    expect((await publicProfile(sql, ids[9]!, T0))!.topPercent).not.toBe(before);
    for (const [id, ladder] of [[res.id, 3100], [ids[9]!, 3000]] as const)
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2400, 60, 40, 20, 20, 0, ?, ?)", id, ladder, T0);
    forgetTopPlaces();
    // (The resident's 3100 counts: the person at 3000 is second, as the ladder lists them.)
    expect(await topPlace(sql, 3100, T0)).toBe(1);
    expect(await topPlace(sql, 3000, T0)).toBe(2);
    expect((await searchPlayers(sql, ids[0]!, "Mossy", true)).map((p) => p.id)).toEqual([res.id]);
  });

  // The delta review's ladder-tell probe, now a test of its fix: off the ladder, a resident with a placed rank was missing from a board that
  // covers its rank, and a pooled player whose every opponent was missing from it learned they were pooled.
  const row = "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, ?, 60, 40, 20, 20, 0, ?, ?)";
  it("are on the season ladder where their rank puts them: at launch, with everyone listed, a resident sits between the people around it", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [ann, bo, kes] = await Promise.all(["Ann", "Bo", "Kestrel"].map(async (n) => (await createGuest(sql, T0, n)).user));
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", kes!.id);
    for (const [u, ladder] of [[ann!, 1300], [bo!, 1225], [kes!, 1280]] as const) await sql.run(row, u.id, 1500, ladder, T0);
    expect((await ladderTop(sql)).rows.map((r) => r.name)).toEqual(["Ann", "Kestrel", "Bo"]);
    expect((await rankedSummary(sql, kes!.id)).rank.ladder).toBe(1280);
  });

  it("at the top a resident holds its own place: a resident at 3100 is first, the person at 3000 second, both listed in that order", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ann = (await createGuest(sql, T0, "Ann")).user;
    const kes = (await createGuest(sql, T0, "Kestrel")).user;
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", kes.id);
    await sql.run(row, ann.id, 2700, 3000, T0);
    await sql.run(row, kes.id, 2800, 3100, T0);
    forgetTopPlaces();
    expect(await topPlace(sql, 3100, T0)).toBe(1);
    expect(await topPlace(sql, 3000, T0)).toBe(2);
    const top = await ladderTop(sql);
    expect(top.rows.map((r) => [r.name, r.place])).toEqual([["Kestrel", 1], ["Ann", 2]]);
  });
});

describe("residents: a changed label is its 1 v 1 rating, once (Dec 2, the residents' spread)", () => {
  it("a resident moved up the spread has its first ranked game paired and rated at its new label, not its old earned rating", async () => {
    const { sql, call } = await world();
    const signIn = async (label: number) => {
      const res = (await call("POST", {}, { name: "Mossy Bishop", label }, { access: RESIDENTS_CLIENT }))!;
      expect(res.status).toBe(200);
      return ((await res.json()) as ResidentAnswer).id;
    };
    // A bell resident at 1,200, which is where its first game starts, with an earned rating of 1,480 over 50 games. Its label unchanged: nothing written.
    const id = await signIn(1200);
    expect((await rankedRecordOf(sql, id)).record).toMatchObject({ rating: 1200, rd: RANKED_1V1.rating.startRd, games: 0 });
    await sql.run("UPDATE ranked_1v1 SET rating = 1480, rd = 60, games = 50, wins = 26, losses = 24, ladder = 1300, last_at = ? WHERE user_id = ?", T0, id);
    await signIn(1200);
    expect((await rankedRecordOf(sql, id)).record).toMatchObject({ rating: 1480, rd: 60 });
    const user = (await getUser(sql, id))!;
    const honest = { id: "h", uid: "h", rating: 1500, rd: 60, at: T0, device: null };
    const ticket = async () => ({ id: "r", uid: id, ...(await duelEntrant(sql, user, T0)), at: T0, device: null });
    // (At its earned 1,480 it meets an honest 1,500 at once: a 2,700-strength player taking their points, if left there.)
    expect(pairUp([honest, await ticket()], T0)).toHaveLength(1);
    // Moved to 2,700 on the spread: its 1 v 1 rating is the label, as uncertain as a placement's; its games, results and ladder stay.
    await signIn(2700);
    expect((await rankedRecordOf(sql, id)).record).toMatchObject({ rating: 2700, rd: RANKED_1V1.rating.startRd, games: 50, wins: 26, ladder: 1300 });
    const t = await ticket();
    expect(t.rating).toBe(2700);
    // Paired at the label: not with the 1,500 at once, with a 2,600 at once; and its game is rated from 2,700 (the record the game reads).
    expect(pairUp([honest, t], T0)).toHaveLength(0);
    expect(pairUp([{ ...honest, rating: 2600 }, t], T0)).toHaveLength(1);
    // Once: its next sign-in with the same label leaves the rating its games have earned since.
    await sql.run("UPDATE ranked_1v1 SET rating = 2650, rd = 200 WHERE user_id = ?", id);
    await signIn(2700);
    expect((await rankedRecordOf(sql, id)).record).toMatchObject({ rating: 2650, rd: 200 });
    // A new resident: its first game starts at the label too (no row yet: the label, not the 1,500 start).
    const fresh = (await (await call("POST", {}, { name: "Quiet Rook", label: 2400 }, { access: RESIDENTS_CLIENT }))!.json()) as ResidentAnswer;
    expect((await rankedRecordOf(sql, fresh.id)).record).toMatchObject({ rating: 2400, rd: RANKED_1V1.rating.startRd, games: 0 });
    // A label the route can't take is ignored.
    await call("POST", {}, { name: "Quiet Rook", label: 99999 }, { access: RESIDENTS_CLIENT });
    expect((await rankedRecordOf(sql, fresh.id)).record.rating).toBe(2400);
  });
});

describe("residents: the roster (POST /api/admin/residents/roster)", () => {
  const ask = async (w: Awaited<ReturnType<typeof world>>, count: unknown, seed?: number) => {
    const res = (await w.call("POST", {}, { count }, { access: RESIDENTS_CLIENT, path: "/roster", seed }))!;
    return { status: res.status, body: (await res.json()) as { residents: RosterEntry[]; retired: number } };
  };

  it("names each resident once, with a seed of its own: the same answer every time, more added when more are asked for", async () => {
    const w = await world();
    const first = await ask(w, 200, 1);
    expect(first.status).toBe(200);
    expect(first.body.residents).toHaveLength(200);
    expect(new Set(first.body.residents.map((x) => nameKeyOf(x.name))).size).toBe(200);
    expect(new Set(first.body.residents.map((x) => x.seed)).size).toBe(200);
    for (const { name, seed } of first.body.residents) {
      expect(cleanName(name)).toBe(name);
      expect(seed).not.toContain(name);
    }
    // (Another start, with other luck: the ones kept.)
    expect((await ask(w, 200, 2)).body.residents).toEqual(first.body.residents);
    expect((await ask(w, 50, 3)).body).toEqual({ residents: first.body.residents.slice(0, 50), retired: 0 });
    // (No two begin alike.)
    expect(new Set(first.body.residents.map((x) => x.name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 5))).size).toBe(200);
    const more = (await ask(w, 210, 4)).body.residents;
    expect(more).toHaveLength(210);
    expect(more.slice(0, 200)).toEqual(first.body.residents);
    for (const bad of [0, -1, 1.5, "x", null, 100_000]) expect((await ask(w, bad)).status, String(bad)).toBe(400);
  });

  it("two databases never share a name list, and two asks at once keep one", async () => {
    const [a, b] = [await world(), await world()];
    const names = async (sql: Sql) => (await residentRoster(sql, 100, T0)).map((x) => x.name);
    const [one, two] = [await names(a.sql), await names(b.sql)];
    expect(one.filter((n) => two.includes(n)).length).toBeLessThan(5);
    const c = await world();
    const [x, y] = await Promise.all([residentRoster(c.sql, 100, T0), residentRoster(c.sql, 100, T0)]);
    expect(x).toEqual(y);
  });

  it("never gives a name an account has", async () => {
    const dry = await world();
    const wanted = (await residentRoster(dry.sql, 30, T0, mulberry32(9))).map((x) => x.name);
    const { sql } = await world();
    await claimIfFree(sql, wanted[0]!, (await signedIn(sql, "player@example.com")).user.id, T0);
    const got = (await residentRoster(sql, 30, T0, mulberry32(9))).map((x) => x.name);
    expect(got).toHaveLength(30);
    expect(got).not.toContain(wanted[0]);
    expect(got).toContain(wanted[1]);
  });

  it("is the program's alone: an admin's session gets no roster, and one that can't be read is an error that quotes none of it, retiring nobody", async () => {
    const w = await world();
    const admin = await signedIn(w.sql, ADMIN);
    expect((await w.call("POST", { cookie: admin.cookie }, { count: 5 }, { path: "/roster" }))!.status).toBe(405);
    await w.make("Mossy Bishop");
    await w.sql.run("INSERT INTO meta (key, value) VALUES ('residents:roster', '{\"number\":1,\"residents\":[{\"name\":\"Quiet Rook\",\"seed\":\"abc')");
    const why = await ask(w, 5).then(() => "", (e: unknown) => String(e));
    expect(why).toBe("Error: the residents' roster can't be read");
    expect(await w.sql.first("SELECT COUNT(*) AS n FROM users WHERE closed_at IS NOT NULL")).toEqual({ n: 0 });
  });

  it("a resident's id is like anyone's, and its first rating is its label", async () => {
    const w = await world();
    const { user: person } = await createGuest(w.sql, T0, "Ann");
    const shape = (id: string) => [id.length, /^[A-Za-z0-9_-]+$/.test(id)];
    for (const { name } of (await ask(w, 20)).body.residents) {
      const { body } = await w.make(name);
      expect(shape(body.id)).toEqual(shape(person.id));
      expect(body.id).not.toMatch(/^res/i);
    }
  });

  it("a profile says the month an account was made, never the moment", async () => {
    const { sql } = await world();
    for (const at of [T0, Date.UTC(2026, 10, 1), Date.UTC(2026, 11, 1) - 1]) {
      const { user } = await createGuest(sql, at, "Ann");
      expect((await publicProfile(sql, user.id, T0))!.joinedAt).toBe(Date.UTC(2026, 10, 15, 12));
    }
  });

  it("retires every resident not on it: signed out, off the ladder, the search and profiles, their games and fair play's records kept; the new ones and people untouched", async () => {
    const w = await world();
    const { sql } = w;
    const person = await signedIn(sql, "player@example.com");
    const olds = await Promise.all(["Mossy Bishop", "Quiet Rook"].map(async (n) => {
      const { res, body } = await w.make(n);
      return { id: body.id, token: tokenOf(res) };
    }));
    const old = olds[0]!;
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 3000, ?)", old.id, T0);
    expect((await ladderTop(sql)).rows.map((r) => r.name)).toContain("Mossy Bishop");
    const { body } = await ask(w, 10);
    expect(body.retired).toBe(2);
    const made = await w.make(body.residents[0]!.name);
    expect(made.res.status).toBe(200);
    for (const o of olds) {
      expect(await userFromToken(sql, o.token, T0)).toBeNull();
      expect(await publicProfile(sql, o.id, T0)).toBeNull();
      expect(await sql.first("SELECT resident FROM users WHERE id = ? AND closed_at = ?", o.id, T0)).toEqual({ resident: 1 });
    }
    expect((await ladderTop(sql)).rows.map((r) => r.name)).not.toContain("Mossy Bishop");
    expect((await searchPlayers(sql, person.user.id, "Mossy", true)).map((p) => p.name)).toEqual([]);
    expect(await sql.first("SELECT games FROM ranked_1v1 WHERE user_id = ?", old.id)).toEqual({ games: 40 });
    // It can't be signed in again; the new one, and the person, still are.
    expect((await w.make("Mossy Bishop")).res.status).toBe(410);
    expect(await userFromToken(sql, tokenOf(made.res), T0)).toMatchObject({ resident: 1 });
    expect(await userFromToken(sql, person.cookie.slice("hc_session=".length), T0)).toMatchObject({ id: person.user.id });
    expect((await ask(w, 10)).body.retired).toBe(0);
    expect(await retireResidents(sql, T0)).toBe(0);
    const report = (await (await w.call("GET", {}, undefined, { access: RESIDENTS_CLIENT }))!.json()) as ResidentsReport;
    expect(JSON.stringify(report)).not.toContain(old.id);
  });
});

describe("residents: retiring them", () => {
  it("goes a few at a time, takes up again where it stopped, and never closes a person's account, whatever its email", async () => {
    const { sql, make } = await world();
    for (let i = 0; i < 60; i++) await make(`Res ${i}`);
    const person = await signedIn(sql, "someone@resident.hunchess");
    // (No roster kept: nobody.)
    expect(await retireResidents(sql, T0)).toBe(0);
    await residentRoster(sql, 3, T0);
    // (Stopped after its first step.)
    let steps = 0;
    const cut: Sql = { ...sql, batch: async (b) => (steps++ ? Promise.reject(new Error("reset")) : sql.batch(b)) };
    await expect(retireResidents(cut, T0)).rejects.toThrow("reset");
    const closed = async () => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE closed_at IS NOT NULL"))!.n;
    expect(await closed()).toBe(25);
    expect(await retireResidents(sql, T0 + 1)).toBe(35);
    expect(await closed()).toBe(60);
    expect(await sql.first("SELECT COUNT(*) AS n FROM users WHERE closed_at IS NOT NULL AND resident IS NOT 1")).toEqual({ n: 0 });
    expect(await userFromToken(sql, person.cookie.slice("hc_session=".length), T0)).toMatchObject({ id: person.user.id });
    // (Nobody at all with an empty roster.)
    await sql.run("UPDATE meta SET value = '{\"number\":1,\"residents\":[]}' WHERE key = 'residents:roster'");
    await sql.run("UPDATE users SET closed_at = NULL WHERE resident = 1");
    expect(await retireResidents(sql, T0)).toBe(0);
  });

  it("goes by the roster as it's kept when each account is closed, though it grew since the ask began", async () => {
    const { sql, make } = await world();
    await residentRoster(sql, 5, T0);
    let grown: RosterEntry[] = [];
    // (Another start asks for more, and signs them in, between this one's reading of who to retire and its writes.)
    for (let i = 0; i < 3; i++) await make(`Res ${i}`);
    const slow: Sql = {
      ...sql,
      batch: async (b) => {
        if (!grown.length) {
          grown = await residentRoster(sql, 20, T0);
          for (const r of grown) await make(r.name);
        }
        return sql.batch(b);
      },
    };
    expect(await retireResidents(slow, T0)).toBe(3);
    const open = (await sql.all<{ name: string }>("SELECT name FROM users WHERE resident = 1 AND closed_at IS NULL")).map((r) => r.name);
    expect(open.sort()).toEqual(grown.map((r) => r.name).sort());
  });

  it("a higher roster number makes another roster and retires the accounts of the one before; the same or a lower one keeps it", async () => {
    const { sql, make } = await world();
    const roster = (count: number, number: number) => residentRoster(sql, count, T0, undefined, number);
    const one = await roster(12, 1);
    for (const r of one) await make(r.name);
    expect(await roster(12, 1)).toEqual(one);
    expect(await retireResidents(sql, T0)).toBe(0);
    const [two, same] = await Promise.all([roster(12, 2), roster(12, 2)]);
    expect(same).toEqual(two);
    expect(two.filter((r) => one.some((o) => o.name === r.name || o.seed === r.seed))).toEqual([]);
    expect(await retireResidents(sql, T0)).toBe(12);
    for (const r of two) expect((await make(r.name)).res.status).toBe(200);
    // (Rolled back, and forward again.)
    for (const number of [1, 2]) {
      expect(await roster(12, number)).toEqual(two);
      expect(await retireResidents(sql, T0)).toBe(0);
    }
  });
});

describe("residents: their names", () => {
  const keep = (sql: Sql, names: unknown) => sql.run("INSERT INTO meta (key, value) VALUES ('residents:names', ?)", typeof names === "string" ? names : JSON.stringify(names));

  it("come from the database's list when it has one, at random, but none refused, taken or there twice; made ones only once it runs out", async () => {
    const { sql } = await world();
    const listed = Array.from({ length: 40 }, (_, i) => `Listed ${String.fromCharCode(65 + (i % 26))}${i}`);
    await keep(sql, [...listed, "Moderator", 7, null, "listed a0", "a name far too long to be one"]);
    await claimIfFree(sql, listed[3]!, (await signedIn(sql, "player@example.com")).user.id, T0);
    const first = (await residentRoster(sql, 20, T0, mulberry32(1))).map((x) => x.name);
    expect(first).toHaveLength(20);
    for (const n of first) expect(listed.map((l) => l.toLowerCase())).toContain(n.toLowerCase());
    expect(first).not.toEqual(listed.slice(0, 20));
    const all = (await residentRoster(sql, 45, T0, mulberry32(2))).map((x) => x.name);
    expect(all.slice(0, 20)).toEqual(first);
    expect(all.filter((n) => /^listed /i.test(n))).toHaveLength(39);
    expect(all).not.toContain(listed[3]);
    expect(new Set(all.map((n) => nameKeyOf(n))).size).toBe(45);
  });

  it("a listed name for what they are, or for the game's own parts, is never taken; the log says how many came from the list, naming none", async () => {
    const { sql } = await world();
    await keep(sql, ["chessbot99", "resident4", "stockfish", "Quiet Lantern", "Mossy Harbor"]);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const names = (await residentRoster(sql, 6, T0, undefined, 2)).map((x) => x.name);
    await residentRoster(sql, 6, T0, undefined, 2);
    const lines = log.mock.calls.map((c) => String(c[0]));
    log.mockRestore();
    expect(names.slice(0, 2).sort()).toEqual(["Mossy Harbor", "Quiet Lantern"]);
    expect(names.join(" ")).not.toMatch(/chessbot99|resident4|stockfish/);
    expect(lines).toEqual(["roster 2: 2 names from the list, 4 made"]);
  });

  it("a list that can't be read is an error that quotes none of it, and no roster is made", async () => {
    const { sql } = await world();
    await keep(sql, '["Quiet Rook", "Mossy');
    await expect(residentRoster(sql, 5, T0)).rejects.toThrow(/^the residents' names can't be read$/);
    expect(await sql.first("SELECT value FROM meta WHERE key = 'residents:roster'")).toBeNull();
  });

  it("100,000 made names hold no word the filter lists, read across their words too", () => {
    const bad = [LIST.hate, LIST.selfHarm, LIST.threats, LIST.sexual, SWEARS].flatMap((e) => [...("anywhere" in e ? (e.anywhere ?? []) : []), ...(e.words ?? [])]).concat(ACROSS).map((w) => w.replace(/ /g, "")).filter((w) => w.length >= 3);
    expect(bad.length).toBeGreaterThan(50);
    const re = new RegExp(bad.join("|"));
    const rng = mulberry32(11);
    const held: string[] = [];
    for (let i = 0; i < 100_000; i++) {
      const name = residentName(rng);
      if (re.test(name.toLowerCase().replace(/[^a-z]/g, "")) || !/^\w{4,16}$/.test(name)) held.push(name);
    }
    expect(held).toEqual([]);
  });
});

describe("residents: the kill switch, PAUSE_RESIDENTS", () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  const fetchAs = async (env: object, path: string, cookie?: string) => {
    const res = await worker.fetch(new Request(`https://hunchess.test${path}`, { headers: { "cf-connecting-ip": `10.2.0.${++ip}`, ...(cookie ? { cookie } : {}) } }), env as never, ctx);
    return { status: res.status, body: (await res.json().catch(() => null)) as { message?: string; paused?: string } | null };
  };

  it("read as every PAUSE_ variable; never in /api/status (the server's own switch)", async () => {
    for (const v of ["1", "true", "on", " yes "]) expect(residentsPaused({ PAUSE_RESIDENTS: v })).toBe(true);
    for (const v of [undefined, "", "0", "off"]) expect(residentsPaused({ PAUSE_RESIDENTS: v })).toBe(false);
    expect((await fetchAs({ PAUSE_RESIDENTS: "1" }, "/api/status")).body).toEqual({ paused: [], banner: null });
  });

  it("a resident's session gets 503 on every /api/* route, sockets too; nobody else's; off, nothing changes", async () => {
    const { sql, d1, make } = await world();
    const resident = `hc_session=${tokenOf((await make("Mossy Bishop")).res)}`;
    const player = await signedIn(sql, "player@example.com");
    const on = { DB: d1, PAUSE_RESIDENTS: "1" };
    for (const path of ["/api/me", "/api/live", "/api/lobby/ABCDE/ws", "/api/1v1/game/ABCDE/ws", "/api/squads/party/ABCDE/ws"]) {
      expect(await fetchAs(on, path, resident), path).toEqual({ status: 503, body: { message: RESIDENTS_PAUSED, paused: "residents" } });
    }
    expect((await fetchAs(on, "/api/me", player.cookie)).status).toBe(200);
    expect((await fetchAs({ DB: d1 }, "/api/me", `hc_session=${tokenOf((await make("Pawn Storm")).res)}`)).status).toBe(200);
  });

  it("the route: no resident made, signed in or heartbeat while it's on; the report still answers, saying so", async () => {
    const { sql, call } = await world({ PAUSE_RESIDENTS: "1" });
    for (const path of ["", "/beat"]) {
      const res = (await call("POST", {}, { name: "Mossy" }, { access: RESIDENTS_CLIENT, path }))!;
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ message: RESIDENTS_PAUSED, paused: "residents" });
    }
    expect(await sql.first("SELECT id FROM users WHERE resident = 1")).toBeNull();
    const report = (await (await call("GET", {}, undefined, { access: RESIDENTS_CLIENT }))!.json()) as ResidentsReport;
    expect(report.paused).toBe(true);
  });
});

describe("residents: they don't play, RESIDENTS_PLAY 0 (the host only checks games)", () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  const fetchAs = async (env: object, path: string, cookie: string) => {
    const res = await worker.fetch(new Request(`https://hunchess.test${path}`, { headers: { "cf-connecting-ip": `10.3.0.${++ip}`, cookie } }), env as never, ctx);
    return { status: res.status, body: (await res.json().catch(() => null)) as { message?: string } | null };
  };

  it("only 0 (or false, no, off) stops them; unset, they play", () => {
    for (const v of ["0", " 0 ", "false", "no", "OFF"]) expect(residentsPlay({ RESIDENTS_PLAY: v })).toBe(false);
    for (const v of [undefined, "", "1", "true", "yes"]) expect(residentsPlay({ RESIDENTS_PLAY: v })).toBe(true);
  });

  it("nobody can make a resident or sign one in: not the residents' token, the test accounts', the e2e's key or an admin", async () => {
    const { sql, env, call, make } = await world();
    const old = (await make("Mossy Bishop")).body;
    const sessions = () => sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", old.id);
    const admin = await signedIn(sql, ADMIN);
    expect((await sessions())!.n).toBe(1);
    env.RESIDENTS_PLAY = "0";
    const callers: [Record<string, string>, { access?: string; e2e?: string }][] = [
      [{}, { access: RESIDENTS_CLIENT }],
      [{}, { access: TEST_CLIENT }],
      [{ "x-e2e-sql": E2E_KEY }, { e2e: E2E_KEY }],
      [{ cookie: admin.cookie }, {}],
    ];
    for (const name of ["Pawn Storm", "Mossy Bishop"])
      for (const [headers, opts] of callers) {
        const res = (await call("POST", headers, { name }, opts))!;
        expect([res.status, res.headers.get("set-cookie")]).toEqual([503, null]);
      }
    expect(await sql.all("SELECT name FROM users WHERE resident = 1")).toEqual([{ name: "Mossy Bishop" }]);
    expect((await sessions())!.n).toBe(1);
  });

  it("the residents' token still does every check and the heartbeat, and the report says they don't play", async () => {
    const { sql, env, call } = await world({ RESIDENTS_PLAY: "0" });
    for (const path of ["/judge", "/human", "/deep", "/replay"]) {
      expect((await call("GET", {}, undefined, { access: RESIDENTS_CLIENT, path }))!.status, path).toBe(200);
      // (The check's own answer to an empty body, never the switch's 503.)
      expect((await call("POST", {}, {}, { access: RESIDENTS_CLIENT, path }))!.status, path).toBe(400);
    }
    const beat = (await call("POST", {}, { play: false }, { access: RESIDENTS_CLIENT, path: "/beat" }))!;
    expect([beat.status, await beat.json()]).toEqual([200, { ok: true, at: T0, play: false }]);
    const report = (await (await call("GET", {}, undefined, { access: RESIDENTS_CLIENT }))!.json()) as ResidentsReport;
    expect(report).toMatchObject({ paused: false, play: false });
    const HOST = { RESIDENTS_HOST: {}, RESIDENTS_HOST_IMAGE: "1", RESIDENTS_HOST_ON: "1", RESIDENTS_CLIENT_SECRET: "not-real" };
    expect(await hostHealth(sql, { ...env, ...HOST })).toMatchObject({ play: false, beat: { at: T0, play: false }, says: "Residents don't play. The host only checks games." });
    expect((await hostHealth(sql, { ...env, ...HOST, RESIDENTS_PLAY: "1" })).says).toBe("Residents play, and the host checks games.");
    await call("POST", {}, { play: true, accounts: 0 }, { access: RESIDENTS_CLIENT, path: "/beat" });
    expect((await hostHealth(sql, { ...env, ...HOST, RESIDENTS_PLAY: "1" })).says).toBe("Residents have no roster yet, so none play. The host checks games.");
    expect((await hostHealth(sql, { ...env, ...HOST, PAUSE_RESIDENTS: "1" })).says).toBe("The host is stopped, so no games are checked: paused (PAUSE_RESIDENTS).");
  });

  it("a resident's session is refused on every /api/* route, sockets too, and ends; a person's is untouched", async () => {
    const { sql, d1, make } = await world();
    const player = await signedIn(sql, "player@example.com");
    const off = { DB: d1, RESIDENTS_PLAY: "0" };
    for (const [i, path] of ["/api/me", "/api/live", "/api/1v1/game/ABCDE/ws"].entries()) {
      const r = await make(`Rook ${"ABC"[i]}`);
      expect(await fetchAs(off, path, `hc_session=${tokenOf(r.res)}`), path).toEqual({ status: 503, body: { message: RESIDENTS_PAUSED, paused: "residents" } });
      expect(await sql.first("SELECT user_id FROM sessions WHERE user_id = ?", r.body.id), path).toBeNull();
    }
    expect((await fetchAs(off, "/api/me", player.cookie)).status).toBe(200);
    expect(await sql.first("SELECT user_id FROM sessions WHERE user_id = ?", player.user.id)).not.toBeNull();
  });
});

class FakeSocket {
  sent: { t: string; message?: string }[] = [];
  closed: number | null = null;
  private attachment: unknown = null;
  serializeAttachment(a: unknown) {
    this.attachment = JSON.parse(JSON.stringify(a));
  }
  deserializeAttachment() {
    return this.attachment;
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  close(code: number) {
    this.closed = code;
  }
}

/** A Durable Object's fake runtime: storage, sockets (the open ones), waitUntil. */
function runtime() {
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  let loading: Promise<unknown> = Promise.resolve();
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const ctx = {
    storage: {
      get: async (k: string | string[]) => (Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, clone(store.get(x))])) : clone(store.get(k))),
      list: async () => new Map(),
      put: async (k: string | Record<string, unknown>, v?: unknown) => {
        for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, clone(val));
      },
      delete: async (k: string | string[]) => void (Array.isArray(k) ? k : [k]).forEach((x) => store.delete(x)),
      setAlarm: async () => undefined,
      deleteAlarm: async () => undefined,
      getAlarm: async () => null,
      deleteAll: async () => store.clear(),
    },
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  const socket = (attached: Record<string, unknown>) => {
    const ws = new FakeSocket();
    ws.serializeAttachment(attached);
    sockets.push(ws);
    return ws;
  };
  return { store, ctx: ctx as unknown as DurableObjectState, socket, loaded: () => loading };
}

const say = (room: { webSocketMessage(ws: WebSocket, m: string): Promise<void> }, ws: FakeSocket, msg: object) => room.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
const refused = (ws: FakeSocket) => ws.closed === 1008 && ws.sent.some((m) => m.t === "error" && m.message === RESIDENTS_PAUSED);

describe("residents: the kill switch in every room", () => {
  const RealResponse = Response;
  let pair: FakeSocket[] = [];
  beforeEach(() => {
    // (The Workers runtime's WebSocketPair and 101 answer, on Node.)
    vi.stubGlobal("WebSocketPair", function () {
      pair = [new FakeSocket(), new FakeSocket()];
      return pair;
    });
    vi.stubGlobal(
      "Response",
      class extends RealResponse {
        constructor(body?: BodyInit | null, init?: ResponseInit) {
          super(body, init?.status === 101 ? { ...init, status: 200 } : init);
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("the lobby: a resident's socket is marked from its session; its hello is refused while paused; a seated one's next message closes it and leaves its seat", async () => {
    const { sql, d1, make } = await world();
    const env: Record<string, unknown> = { DB: d1 };
    const rt = runtime();
    const lobby = new Lobby(rt.ctx, env as never);
    await rt.loaded();
    await lobby.create("RESID", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"]);
    const res = (await make("Mossy Bishop")).body;
    const real = await signedIn(sql, "eric@example.com");
    // Through the room's own door: the session says who's a resident.
    const join = async (cookie: string) => {
      await lobby.fetch(new Request("https://hunchess.test/api/lobby/RESID/ws", { headers: { upgrade: "websocket", cookie } }));
      return pair[1]!;
    };
    const rWs = await join(`hc_session=${await createSession(sql, res.id, Date.now())}`);
    const eWs = await join(real.cookie);
    expect((rWs.deserializeAttachment() as { resident?: boolean }).resident).toBe(true);
    expect((eWs.deserializeAttachment() as { resident?: boolean }).resident).toBeUndefined();
    // Paused: the resident's hello is refused; the person's isn't.
    env.PAUSE_RESIDENTS = "1";
    await say(lobby, rWs, { t: "hello", name: "Mossy Bishop", device: "computer" });
    expect(refused(rWs)).toBe(true);
    await say(lobby, eWs, { t: "hello", name: "Eric", device: "phone" });
    expect(eWs.closed).toBeNull();
    // Off: the resident sits; on again, its next message closes it and its seat is gone (a bot's by LEAVING.awayMs).
    delete env.PAUSE_RESIDENTS;
    const again = await join(`hc_session=${await createSession(sql, res.id, Date.now())}`);
    await say(lobby, again, { t: "hello", name: "Mossy Bishop", device: "computer" });
    const seat = (again.deserializeAttachment() as { playerId: string }).playerId;
    expect((rt.store.get("lobby") as LobbyRecord).humans.find((h) => h.id === seat)).toMatchObject({ connected: true, resident: true });
    env.PAUSE_RESIDENTS = "1";
    await say(lobby, again, { t: "chat", say: "gg" });
    expect(refused(again)).toBe(true);
    expect((rt.store.get("lobby") as LobbyRecord).humans.find((h) => h.id === seat)).toMatchObject({ connected: false });
    expect(eWs.closed).toBeNull();
  });

  /** A socket opened through a room's own door (its fetch, with a session cookie: the session says who's a resident). */
  const door = async (room: { fetch(r: Request): Promise<Response> }, path: string, cookie: string) => {
    expect((await room.fetch(new Request(`https://hunchess.test${path}`, { headers: { upgrade: "websocket", cookie } }))).status).toBe(200);
    return pair[1]!;
  };

  it("1 v 1: a resident's socket is marked from its session; its hello is refused while paused; a seated one's next message closes it, its side away", async () => {
    const { sql, d1, make } = await world();
    const env: Record<string, unknown> = { DB: d1, PAUSE_RESIDENTS: "1" };
    const rt = runtime();
    const game = new DuelGame(rt.ctx, env as never);
    await rt.loaded();
    const a = (await make("Mossy Bishop")).body;
    const real = await signedIn(sql, "eric@example.com");
    const p = (uid: string, name: string) => ({ uid, name, look: null, rank: null, rating: 1200 }) as never;
    expect(await game.create("DUELR", { w: p(a.id, a.name), b: p(real.user.id, "Eric") })).toBe(true);
    const session = async () => `hc_session=${await createSession(sql, a.id, Date.now())}`;
    const w = await door(game, "/api/duel/DUELR/ws", await session());
    const b = await door(game, "/api/duel/DUELR/ws", real.cookie);
    expect(w.deserializeAttachment()).toMatchObject({ color: "w", uid: a.id, resident: true });
    expect(b.deserializeAttachment()).toMatchObject({ color: "b", uid: real.user.id });
    expect((b.deserializeAttachment() as { resident?: boolean }).resident).toBeUndefined();
    await say(game, w, { t: "hello", v: DUEL_PROTOCOL });
    expect(refused(w)).toBe(true);
    await say(game, b, { t: "hello", v: DUEL_PROTOCOL });
    expect(b.closed).toBeNull();
    // Off: the resident sits. On again, its next message closes it: its side is away (its clock runs on, or the abort rule applies),
    // and the person is told so.
    delete env.PAUSE_RESIDENTS;
    const w2 = await door(game, "/api/duel/DUELR/ws", await session());
    await say(game, w2, { t: "hello", v: DUEL_PROTOCOL });
    expect(w2.closed).toBeNull();
    const goneAt = () => (rt.store.get("game") as { goneAt?: Partial<Record<"w" | "b", number>> }).goneAt ?? {};
    expect(goneAt()).toEqual({});
    env.PAUSE_RESIDENTS = "1";
    b.sent.length = 0;
    await say(game, w2, { t: "chat", say: "gg" });
    expect(refused(w2)).toBe(true);
    expect(goneAt().w).toBeTypeOf("number");
    expect(goneAt().b).toBeUndefined();
    expect(b.sent).toContainEqual(expect.objectContaining({ t: "presence", connected: { w: false, b: true } }));
    expect(b.closed).toBeNull();
  });

  it("RESIDENTS_PLAY 0 refuses them in a game as a pause does: a seated resident's next message closes it, its side away; the person plays on", async () => {
    const { sql, d1, make } = await world();
    const env: Record<string, unknown> = { DB: d1 };
    const rt = runtime();
    const game = new DuelGame(rt.ctx, env as never);
    await rt.loaded();
    const a = (await make("Mossy Bishop")).body;
    const real = await signedIn(sql, "eric@example.com");
    const p = (uid: string, name: string) => ({ uid, name, look: null, rank: null, rating: 1200 }) as never;
    await game.create("DUELR", { w: p(a.id, a.name), b: p(real.user.id, "Eric") });
    const w = await door(game, "/api/duel/DUELR/ws", `hc_session=${await createSession(sql, a.id, Date.now())}`);
    const b = await door(game, "/api/duel/DUELR/ws", real.cookie);
    for (const ws of [w, b]) await say(game, ws, { t: "hello", v: DUEL_PROTOCOL });
    expect([w.closed, b.closed]).toEqual([null, null]);
    env.RESIDENTS_PLAY = "0";
    await say(game, w, { t: "chat", say: "gg" });
    expect(refused(w)).toBe(true);
    expect((rt.store.get("game") as { goneAt?: { w?: number } }).goneAt?.w).toBeTypeOf("number");
    expect(b.closed).toBeNull();
  });

  it("Squads' lobby and party: a resident's socket is marked from its session; its hello is refused while paused; a seated one's next message closes it and its seat leaves", async () => {
    const { sql, d1, make } = await world();
    const env: Record<string, unknown> = { DB: d1, PAUSE_RESIDENTS: "1" };
    const res = (await make("Mossy Bishop")).body;
    const real = await signedIn(sql, "eric@example.com");
    const session = async () => `hc_session=${await createSession(sql, res.id, Date.now())}`;
    type Seat = { id: string; connected: boolean; goneAt?: number };
    // The lobby.
    const rtL = runtime();
    const squads = new SquadsLobby(rtL.ctx, env as never);
    await rtL.loaded();
    expect(await squads.create("SQUAD", { fillAt: Date.now() + 5_000, test: { start: 0 } })).toEqual([]);
    const ws = await door(squads, "/api/squads/SQUAD/ws", await session());
    const person = await door(squads, "/api/squads/SQUAD/ws", real.cookie);
    expect(ws.deserializeAttachment()).toMatchObject({ userId: res.id, resident: true });
    expect((person.deserializeAttachment() as { resident?: boolean }).resident).toBeUndefined();
    await say(squads, ws, { t: "hello", v: SQUADS_PROTOCOL, name: "Mossy" });
    expect(refused(ws)).toBe(true);
    await say(squads, person, { t: "hello", v: SQUADS_PROTOCOL, name: "Eric" });
    expect(person.closed).toBeNull();
    delete env.PAUSE_RESIDENTS;
    const seated = await door(squads, "/api/squads/SQUAD/ws", await session());
    await say(squads, seated, { t: "hello", v: SQUADS_PROTOCOL, name: "Mossy" });
    const seat = (seated.deserializeAttachment() as { playerId: string }).playerId;
    const human = () => (rtL.store.get("lobby") as { humans: Seat[] }).humans.find((h) => h.id === seat);
    expect(human()).toMatchObject({ connected: true });
    env.PAUSE_RESIDENTS = "1";
    await say(squads, seated, { t: "chat", say: "gg" });
    expect(refused(seated)).toBe(true);
    expect(human()).toMatchObject({ connected: false, goneAt: expect.any(Number) });
    expect(person.closed).toBeNull();
    // The party (its seat's leaving runs the tower's upkeep too).
    delete env.PAUSE_RESIDENTS;
    const rtP = runtime();
    const party = new SquadsParty(rtP.ctx, env as never);
    await rtP.loaded();
    expect(await party.create("PARTY", "squads-q", 60_000)).toBe(true);
    env.PAUSE_RESIDENTS = "1";
    const pws = await door(party, "/api/party/PARTY/ws", await session());
    expect(pws.deserializeAttachment()).toMatchObject({ userId: res.id, resident: true });
    await say(party, pws, { t: "hello", v: SQUADS_PROTOCOL, name: "Mossy" });
    expect(refused(pws)).toBe(true);
    delete env.PAUSE_RESIDENTS;
    const member = await door(party, "/api/party/PARTY/ws", await session());
    await say(party, member, { t: "hello", v: SQUADS_PROTOCOL, name: "Mossy" });
    const id = (member.deserializeAttachment() as { playerId: string }).playerId;
    const seatOf = () => (rtP.store.get("party") as { members: Seat[] }).members.find((m) => m.id === id);
    expect(seatOf()).toMatchObject({ connected: true });
    env.PAUSE_RESIDENTS = "1";
    await say(party, member, { t: "ready" });
    expect(refused(member)).toBe(true);
    expect(seatOf()).toMatchObject({ connected: false, goneAt: expect.any(Number) });
  });
});

/** A match's picks: `n` counted middlegame moves, every fourth one hard; `engine` finds them all (fairplay.test.ts's). */
function picks(n: number, engine: boolean): FairMove[] {
  return Array.from({ length: n }, (_, i) => {
    const hard = i % 4 === 0;
    const loss = engine ? 0 : hard ? 15 : i % 3 === 0 ? 10 : 2;
    return { ply: 14 + 2 * i, fen: `fen ${i}`, move: engine ? "e2e4" : "d2d4", best: "e2e4", loss, bestExp: 0.55, near: 2, gap: 3, crowd: 40, crowdFound: hard ? 2 : 24, thinkMs: engine ? 3500 : hard ? 15_000 : 6000, away: 0, legal: 30 };
  });
}

describe("residents: fair play records them and never acts", () => {
  const DAY = 86_400_000;

  it("a resident's engine-like matches are recorded with what detection would have done; no case, no pool, no deep re-check queued", async () => {
    const { sql, make } = await world();
    const res = (await getUser(sql, (await make("Mossy Bishop")).body.id))!;
    const real = await signedIn(sql, "cheat@example.com");
    const t = 50 * DAY;
    // (What detection did for the real account, match by match: what each of the resident's rows says it would have done.)
    const acted: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await recordFairPlay(sql, res.id, { lobby: `AAAA${"ABC"[i]}`, mode: "crowd", moves: picks(20, true) }, t + i * 3_600_000);
      expect(r.acted).toBe("none");
      expect(r.verdict.level).not.toBe("none");
      acted.push((await recordFairPlay(sql, real.user.id, { lobby: `AAAA${"ABC"[i]}`, mode: "crowd", moves: picks(20, true) }, t + i * 3_600_000)).acted);
    }
    expect(await caseOf(sql, res.id)).toBeNull();
    expect(await sql.all("SELECT id FROM fairplay_log WHERE user_id = ?", res.id)).toEqual([]);
    const rows = await sql.all<{ would: string | null; deep_queued: number | null; counted: number }>("SELECT would, deep_queued, counted FROM fairplay_matches WHERE user_id = ? ORDER BY id", res.id);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.counted === 20 && !r.deep_queued)).toBe(true);
    expect(rows.map((r) => r.would)).toEqual(acted);
    expect(acted.every((a) => a !== "none")).toBe(true);
    // The same play from a real account: a case, as ever, and no would-have.
    expect((await caseOf(sql, real.user.id))?.status).toBeTruthy();
    expect(await sql.all("SELECT would FROM fairplay_matches WHERE user_id = ? AND would IS NOT NULL", real.user.id)).toEqual([]);
    // The deep re-check's entry point acts on nothing for them.
    expect((await relevel(sql, res.id, t + DAY)).acted).toBe("none");
    expect(await caseOf(sql, res.id)).toBeNull();
  });

  it("detection, reports, evasion and the automated reviewer never open or move a resident's case; a person still can", async () => {
    const { sql, make } = await world();
    const id = (await make("Mossy Bishop")).body.id;
    for (const by of ["detection", "reports", "evasion", "reviewer"]) await setCase(sql, id, "review", by, "a test", T0);
    expect(await raiseCase(sql, id, "watch", "detection", "a test", T0)).toBe(false);
    expect(await decide(sql, id, "review", "reviewer", "the reviewer's look", T0)).toEqual({ ok: false, status: 409, message: "a resident's case is for a person" });
    expect(await caseOf(sql, id)).toBeNull();
    await setCase(sql, id, "watch", `admin:${ADMIN}`, "Eric looked", T0);
    expect((await caseOf(sql, id))?.status).toBe("watch");
  });

  it("a resident's reports never count (nothing stored); a real player's report of a resident is kept, and opens no case", async () => {
    const { sql, make } = await world();
    const res = (await getUser(sql, (await make("Mossy Bishop")).body.id))!;
    const fresh = await signedIn(sql, "new@example.com");
    expect(await reportPlayer(sql, res, fresh.user.id, "Cheating", "ABCDE", T0)).toEqual({ ok: true });
    expect(await sql.all("SELECT id FROM reports WHERE reporter = ?", res.id)).toEqual([]);
    expect(await caseOf(sql, fresh.user.id)).toBeNull();
    for (const email of ["a@example.com", "b@example.com", "c@example.com"]) expect((await reportPlayer(sql, (await signedIn(sql, email)).user, res.id, "Cheating", null, T0)).ok).toBe(true);
    expect(await sql.all("SELECT id FROM reports WHERE target = ?", res.id)).toHaveLength(3);
    expect(await caseOf(sql, res.id)).toBeNull();
    // (Report rows from residents, however they came, count for nothing, and a cheating report opens no case.)
    const others = await Promise.all(["Res Two", "Res Three"].map(async (n) => (await make(n)).body.id));
    for (const r of others) await sql.run("INSERT INTO reports (reporter, target, reason, at) VALUES (?, ?, 'Cheating', ?)", r, fresh.user.id, T0);
    await reportPlayer(sql, (await signedIn(sql, "d@example.com")).user, fresh.user.id, "Cheating", null, T0 + 1);
    expect(await caseOf(sql, fresh.user.id)).toBeNull();
  });

  it("evasion never touches a resident (a banned account's device), and a resident is never pooled", async () => {
    const { sql, make } = await world();
    const banned = await signedIn(sql, "banned@example.com");
    const device = "d".repeat(20);
    await banCheck(sql, banned.user, device, T0);
    await setCase(sql, banned.user.id, "banned", `admin:${ADMIN}`, "cheating", T0);
    const res = (await getUser(sql, (await make("Mossy Bishop")).body.id))! as User;
    expect(await banCheck(sql, res, device, T0 + 1)).toEqual({ banned: false });
    expect(await caseOf(sql, res.id)).toBeNull();
    // (Its device is recorded, as anyone's.)
    expect(await sql.first("SELECT device FROM fairplay_devices WHERE user_id = ?", res.id)).toEqual({ device });
  });

  it("the deep re-check skips a resident's queued matches", async () => {
    const { sql, make } = await world();
    const id = (await make("Mossy Bishop")).body.id;
    await sql.run(
      "INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until, deep_queued) VALUES (?, 'ABCDE', 'crowd', ?, 1, 2500, 90, 'ban', '{}', ?, ?, 1)",
      id,
      T0,
      JSON.stringify(picks(1, true)),
      T0 + DAY,
    );
    let searched = 0;
    const r = await deepCheckRun(sql, async () => void searched++ as never, T0, { all: true });
    expect(r).toEqual({ searches: 0, matches: 0 });
    expect(searched).toBe(0);
  });
});

describe("residents: a session knows its own", () => {
  it("userFromToken and getUser say resident: 1 for a resident, nothing for anyone else", async () => {
    const { sql, make } = await world();
    const { res, body } = await make("Mossy Bishop");
    expect((await userFromToken(sql, tokenOf(res), T0))!.resident).toBe(1);
    expect((await getUser(sql, body.id))!.resident).toBe(1);
    const other = await signedIn(sql, "x@example.com");
    expect((await getUser(sql, other.user.id))!.resident ?? null).toBeNull();
  });
});
