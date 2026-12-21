import { describe, expect, it, vi } from "vitest";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { guestGate } from "../src/guest-gate.ts";
import { DUNGEON_LIMITS, dungeonRun, dungeonRunOf, saveDungeonRun } from "../src/dungeon.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The Holiday Dungeon's saving (server dungeon.ts; docs/decisions/2026-12-18-dungeon-server-save.md): a run is checked field by field and
 * rebuilt (anything else dropped, a fight stored as null), the newer save wins, each account and dungeon is its own, guests and requests
 * with no session are refused as the tower's are, and the download and Delete account cover the table.
 */
const T0 = 1_800_000_000_000;

/** A run as the app keeps it (state.ts `Run`), on a 21 by 31 maze. */
const RUN = {
  at: { c: 10, r: 29 },
  beaten: ["jingle"],
  tokens: { pawn: null, knight: null, bishop: 3, rook: 0, queen: null },
  lives: 1,
  fight: null,
  opened: ["18,19", "3,20"],
  golden: false,
  seen: "01".repeat(325) + "1",
  done: false,
};

/**
 * The fields the maze's second playtest added (Dec 19): the trail, the last way, the lit piece and its seed, the pickups; and the
 * Abominable Snowman's wall of ice down (Dec 21).
 */
const NEWER = { trail: "10".repeat(325) + "0", last: "N", roll: "rook", seed: 4_000_000_000, next: null, grabbed: ["14,7", "3,12"], wallDown: true };

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, d1 };
}
const signedIn = async (sql: Sql, email: string) => signInWithIdentity(sql, (await createGuest(sql, T0 - 1000, "Player")).user, "email", email, {}, T0 - 500);
/** (A second maze, "spring", is kept here too, so the tests can tell one dungeon's row from another's.) */
const KEPT = ["holiday", "spring"];
const save = (sql: Sql, userId: string, body: Record<string, unknown>, now = T0 + 60_000) => saveDungeonRun(sql, userId, body, now, KEPT);

describe("a run is checked", () => {
  it("a good run round-trips as it was sent", () => {
    expect(dungeonRunOf(RUN)).toEqual(RUN);
    expect(dungeonRunOf(JSON.parse(JSON.stringify(RUN)))).toEqual(RUN);
  });

  it("the maze's newer fields are kept when sent, and a run from before them still saves", () => {
    expect(dungeonRunOf({ ...RUN, ...NEWER })).toEqual({ ...RUN, ...NEWER });
    expect(dungeonRunOf({ ...RUN, ...NEWER, last: null, next: "queen", roll: "king", seed: 0, grabbed: [], wallDown: false })).toEqual({ ...RUN, ...NEWER, last: null, next: "queen", roll: "king", seed: 0, grabbed: [], wallDown: false });
    // (Sent one at a time, each is kept by itself; none is made up when it isn't sent.)
    for (const [k, v] of Object.entries(NEWER)) expect(dungeonRunOf({ ...RUN, [k]: v }), k).toEqual({ ...RUN, [k]: v });
    expect(Object.keys(dungeonRunOf(RUN)!)).toEqual(Object.keys(RUN));
  });

  it("fields it doesn't know are dropped, and a fight is kept as null", () => {
    const sent = { ...RUN, extra: "x", tokens: { ...RUN.tokens, king: 5 }, at: { ...RUN.at, z: 1 }, fight: { minion: "holly", from: { c: 1, r: 1 }, at: { c: 1, r: 2 }, piece: "rook" } };
    expect(dungeonRunOf(sent)).toEqual(RUN);
  });

  it("each kind of bad field is refused", () => {
    const bad: [string, unknown][] = [
      ["not an object", "run"],
      ["an array", [RUN]],
      ["no tile", { ...RUN, at: undefined }],
      ["a tile off the map", { ...RUN, at: { c: 256, r: 0 } }],
      ["a negative tile", { ...RUN, at: { c: -1, r: 0 } }],
      ["a fractional tile", { ...RUN, at: { c: 1.5, r: 0 } }],
      ["a tile as text", { ...RUN, at: { c: "1", r: 0 } }],
      ["beaten not a list", { ...RUN, beaten: "jingle" }],
      ["a beaten id that isn't a slug", { ...RUN, beaten: ["Jingle!"] }],
      ["a beaten id too long", { ...RUN, beaten: ["a".repeat(41)] }],
      ["a minion beaten twice", { ...RUN, beaten: ["jingle", "jingle"] }],
      ["too many beaten", { ...RUN, beaten: Array.from({ length: DUNGEON_LIMITS.beaten + 1 }, (_, i) => `m${i}`) }],
      ["no tokens", { ...RUN, tokens: null }],
      ["a token missing", { ...RUN, tokens: { pawn: null, knight: null, bishop: 3, rook: 0 } }],
      ["a negative count", { ...RUN, tokens: { ...RUN.tokens, pawn: -1 } }],
      ["a count too high", { ...RUN, tokens: { ...RUN.tokens, pawn: DUNGEON_LIMITS.tokens + 1 } }],
      ["a count as text", { ...RUN, tokens: { ...RUN.tokens, pawn: "3" } }],
      ["lives as text", { ...RUN, lives: "1" }],
      ["lives too high", { ...RUN, lives: DUNGEON_LIMITS.lives + 1 }],
      ["negative lives", { ...RUN, lives: -1 }],
      ["an opened present that isn't a tile", { ...RUN, opened: ["north"] }],
      ["an opened present off the map", { ...RUN, opened: ["300,1"] }],
      ["too many opened", { ...RUN, opened: Array.from({ length: DUNGEON_LIMITS.opened + 1 }, (_, i) => `${i % 200},${Math.floor(i / 200)}`) }],
      ["golden as text", { ...RUN, golden: "false" }],
      ["done as a number", { ...RUN, done: 0 }],
      ["seen with other characters", { ...RUN, seen: "0120" }],
      ["seen too long", { ...RUN, seen: "1".repeat(DUNGEON_LIMITS.seen + 1) }],
      ["seen not text", { ...RUN, seen: [1, 0] }],
      ["a trail with other characters", { ...RUN, trail: "0120" }],
      ["a trail too long", { ...RUN, trail: "1".repeat(DUNGEON_LIMITS.seen + 1) }],
      ["a trail not text", { ...RUN, trail: null }],
      ["a last way that isn't one", { ...RUN, last: "NE" }],
      ["a last way as a number", { ...RUN, last: 0 }],
      ["a lit piece that can't be lit", { ...RUN, roll: "pawn" }],
      ["no lit piece where one is sent", { ...RUN, roll: null }],
      ["a negative seed", { ...RUN, seed: -1 }],
      ["a fractional seed", { ...RUN, seed: 1.5 }],
      ["a seed past 32 bits", { ...RUN, seed: 2 ** 32 }],
      ["a seed as text", { ...RUN, seed: "7" }],
      ["a picked-up piece that can't be", { ...RUN, next: "king" }],
      ["grabbed not a list", { ...RUN, grabbed: "14,7" }],
      ["a grabbed piece that isn't a tile", { ...RUN, grabbed: ["knight"] }],
      ["a grabbed piece off the map", { ...RUN, grabbed: ["1,300"] }],
      ["a piece grabbed twice", { ...RUN, grabbed: ["14,7", "14,7"] }],
      ["too many grabbed", { ...RUN, grabbed: Array.from({ length: DUNGEON_LIMITS.grabbed + 1 }, (_, i) => `${i},1`) }],
      ["the wall down as text", { ...RUN, wallDown: "true" }],
      ["the wall down as a number", { ...RUN, wallDown: 1 }],
      ["the wall down as null", { ...RUN, wallDown: null }],
    ];
    for (const [why, run] of bad) expect(dungeonRunOf(run), why).toBeNull();
  });

  it("a run too big as a whole is refused, though each field is within its bounds", () => {
    const big = { ...RUN, seen: "1".repeat(DUNGEON_LIMITS.seen), beaten: Array.from({ length: DUNGEON_LIMITS.beaten }, (_, i) => `${i}`.padStart(40, "m")), opened: Array.from({ length: DUNGEON_LIMITS.opened }, (_, i) => `${100 + (i % 100)},${100 + Math.floor(i / 100)}`) };
    expect(JSON.stringify(big).length).toBeGreaterThan(DUNGEON_LIMITS.run);
    expect(dungeonRunOf(big)).toBeNull();
    // (The Holiday maze's biggest honest run (21 by 48 tiles with its last stretch, Dec 21) is under a third of the cap: every tile seen and
    // walked, every present opened, every piece picked up, every minion beaten.)
    const full = { ...RUN, ...NEWER, seen: "1".repeat(21 * 48), trail: "1".repeat(21 * 48), grabbed: ["14,7", "3,12", "9,24", "17,3", "5,16", "19,27"], opened: ["13,1", "7,6", "13,6", "18,19", "3,20", "5,29", "1,22"], beaten: ["jingle", "tinsel", "sprout", "holly", "abominable-snowman", "cocoa", "nutmeg", "santa"] };
    expect(dungeonRunOf(full)).toEqual(full);
    expect(JSON.stringify(full).length).toBeLessThan(DUNGEON_LIMITS.run / 3);
  });
});

describe("saving", () => {
  it("the newer save wins: an older or equal one is refused and the server answers what it holds", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    expect(await dungeonRun(sql, ann.id, "holiday")).toEqual({ run: null, savedAt: null });
    expect(await save(sql, ann.id, { dungeon: "holiday", run: RUN, savedAt: T0 })).toEqual({ status: 200, body: { saved: true, run: RUN, savedAt: T0 } });
    const later = { ...RUN, at: { c: 10, r: 25 }, beaten: ["jingle", "tinsel"] };
    expect((await save(sql, ann.id, { dungeon: "holiday", run: later, savedAt: T0 + 10 })).body).toEqual({ saved: true, run: later, savedAt: T0 + 10 });
    // (An older device's copy, and a tie: what's held stays, and the answer shows it.)
    expect((await save(sql, ann.id, { dungeon: "holiday", run: RUN, savedAt: T0 + 5 })).body).toEqual({ saved: false, run: later, savedAt: T0 + 10 });
    expect((await save(sql, ann.id, { dungeon: "holiday", run: RUN, savedAt: T0 + 10 })).body).toEqual({ saved: false, run: later, savedAt: T0 + 10 });
    expect(await dungeonRun(sql, ann.id, "holiday")).toEqual({ run: later, savedAt: T0 + 10 });
  });

  it("a savedAt ahead of the server's clock is held to it, so a fast clock can't put a save out of reach", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const now = T0 + 60_000;
    expect((await save(sql, ann.id, { dungeon: "holiday", run: RUN, savedAt: now + 86_400_000 }, now)).body).toEqual({ saved: true, run: RUN, savedAt: now });
    const next = { ...RUN, lives: 0 };
    expect((await save(sql, ann.id, { dungeon: "holiday", run: next, savedAt: now + 1 }, now + 1)).body).toEqual({ saved: true, run: next, savedAt: now + 1 });
  });

  it("stores the checked run: unknown fields and a fight never reach the table", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await save(sql, ann.id, { dungeon: "holiday", run: { ...RUN, note: "hi", fight: { minion: "holly" } }, savedAt: T0, extra: 1 });
    expect(await sql.all("SELECT dungeon, run, saved_at FROM dungeon_runs")).toEqual([{ dungeon: "holiday", run: JSON.stringify(RUN), saved_at: T0 }]);
  });

  it("a bad body is a 400 and writes nothing", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const bad: Record<string, unknown>[] = [
      {},
      { dungeon: "holiday", run: RUN },
      { dungeon: "holiday", run: RUN, savedAt: "1" },
      { dungeon: "holiday", run: RUN, savedAt: -1 },
      { dungeon: "holiday", run: RUN, savedAt: 1.5 },
      { dungeon: "Holiday", run: RUN, savedAt: T0 },
      // (A maze the server keeps no runs for: an account can't make rows under ids of its own.)
      { dungeon: "summer", run: RUN, savedAt: T0 },
      { dungeon: "a".repeat(41), run: RUN, savedAt: T0 },
      { dungeon: "holiday", run: { ...RUN, lives: "x" }, savedAt: T0 },
    ];
    for (const b of bad) expect(await save(sql, ann.id, b), JSON.stringify(b).slice(0, 60)).toEqual({ status: 400, body: { message: "That dungeon save couldn't be read." } });
    expect(await sql.all("SELECT * FROM dungeon_runs")).toEqual([]);
  });

  it("each account and each dungeon is its own", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const bo = await signedIn(sql, "bo@example.com");
    const other = { ...RUN, at: { c: 1, r: 1 } };
    await save(sql, ann.id, { dungeon: "holiday", run: RUN, savedAt: T0 + 5 });
    // (An older savedAt on another account or dungeon still saves: newest wins only within the same row.)
    expect((await save(sql, bo.id, { dungeon: "holiday", run: other, savedAt: T0 })).body).toMatchObject({ saved: true });
    expect((await save(sql, ann.id, { dungeon: "spring", run: other, savedAt: T0 })).body).toMatchObject({ saved: true });
    expect(await dungeonRun(sql, ann.id, "holiday")).toEqual({ run: RUN, savedAt: T0 + 5 });
    expect(await dungeonRun(sql, ann.id, "spring")).toEqual({ run: other, savedAt: T0 });
    expect(await dungeonRun(sql, bo.id, "holiday")).toEqual({ run: other, savedAt: T0 });
    expect(await dungeonRun(sql, bo.id, "spring")).toEqual({ run: null, savedAt: null });
  });
});

describe("the API", () => {
  const call = async (d1: unknown, cookie: string | null, path: string, body?: unknown, env: Record<string, unknown> = {}) => {
    const headers: Record<string, string> = cookie ? { cookie } : {};
    const init = body === undefined ? { headers } : { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers };
    const res = (await handleAccountApi(new Request(`https://hunchess.com${path}`, init), { DB: d1, ...env } as never))!;
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  const cookieOf = async (sql: Sql, id: string) => `hc_session=${await createSession(sql, id, Date.now())}`;

  it("GET and POST /api/dungeon/run for a signed-in account; a bad id, body or size is a 400; no session is a 401", async () => {
    const { sql, d1 } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const cookie = await cookieOf(sql, ann.id);
    expect(await call(d1, cookie, "/api/dungeon/run?dungeon=holiday")).toEqual({ status: 200, body: { run: null, savedAt: null } });
    const at = Date.now() - 1000;
    expect(await call(d1, cookie, "/api/dungeon/run", { dungeon: "holiday", run: RUN, savedAt: at })).toEqual({ status: 200, body: { saved: true, run: RUN, savedAt: at } });
    expect(await call(d1, cookie, "/api/dungeon/run?dungeon=holiday")).toEqual({ status: 200, body: { run: RUN, savedAt: at } });
    expect((await call(d1, cookie, "/api/dungeon/run?dungeon=Bad!")).status).toBe(400);
    // (Only the mazes in core's DUNGEON_TOKENS.saved have runs kept: any other id, well formed or not, is a 400 on both routes.)
    expect((await call(d1, cookie, "/api/dungeon/run?dungeon=summer")).status).toBe(400);
    expect((await call(d1, cookie, "/api/dungeon/run", { dungeon: "summer", run: RUN, savedAt: at })).status).toBe(400);
    expect((await call(d1, cookie, "/api/dungeon/run")).status).toBe(400);
    expect((await call(d1, cookie, "/api/dungeon/run", "not json")).status).toBe(400);
    // (A body past the route's cap is never read whole: a 400, nothing written.)
    expect((await call(d1, cookie, "/api/dungeon/run", { dungeon: "holiday", run: RUN, savedAt: at + 1, pad: "x".repeat(DUNGEON_LIMITS.body) })).status).toBe(400);
    expect(await call(d1, cookie, "/api/dungeon/run?dungeon=holiday")).toEqual({ status: 200, body: { run: RUN, savedAt: at } });
    expect((await call(d1, null, "/api/dungeon/run?dungeon=holiday")).status).toBe(401);
    expect((await call(d1, null, "/api/dungeon/run", { dungeon: "holiday", run: RUN, savedAt: at + 2 })).status).toBe(401);
    expect(await sql.all("SELECT user_id, saved_at FROM dungeon_runs")).toEqual([{ user_id: ann.id, saved_at: at }]);
  });

  it("where sign-in is set up, the guest gate refuses a guest before the route runs, as the tower's", async () => {
    const { sql, d1 } = await world();
    const env = { DB: d1, GOOGLE_CLIENT_ID: "g", RESEND_API_KEY: "r" } as never;
    for (const req of [new Request("https://hunchess.com/api/dungeon/run?dungeon=holiday"), new Request("https://hunchess.com/api/dungeon/run", { method: "POST", body: JSON.stringify({ dungeon: "holiday", run: RUN, savedAt: T0 }) })]) {
      const res = await guestGate(sql, env, req, new URL(req.url), T0);
      expect(res?.status).toBe(403);
      expect(await res!.json()).toMatchObject({ signUp: true });
    }
    // (The tower's route, refused the same way.)
    expect((await guestGate(sql, env, new Request("https://hunchess.com/api/tower"), new URL("https://hunchess.com/api/tower"), T0))?.status).toBe(403);
  });
});

describe("download my data and deleting the account", () => {
  it("the download has your saved runs; deleting removes them and leaves everyone else's", async () => {
    const { sql } = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const bo = await signedIn(sql, "bo@example.com");
    await save(sql, ann.id, { dungeon: "holiday", run: RUN, savedAt: T0 });
    await save(sql, bo.id, { dungeon: "holiday", run: RUN, savedAt: T0 });
    const d = (await accountDownload(sql, ann, T0 + 1)) as { dungeon: unknown };
    expect(d.dungeon).toEqual({ runs: [{ dungeon: "holiday", run: RUN, saved_at: new Date(T0).toISOString() }] });
    await deleteAccount(sql, ann, T0 + 2);
    expect(await sql.all("SELECT user_id FROM dungeon_runs")).toEqual([{ user_id: bo.id }]);
  });
});
