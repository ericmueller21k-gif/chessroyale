import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { START_FEN, chess960Fen, legalMoves, legalMoves960, stockfishRefuses } from "@chessroyale/chess";

/**
 * The engine server's one way in (engine.ts, `containerScore`): a position Stockfish refuses never reaches the
 * container (Stockfish would end its process, and the container with it), from `/api/engine/score`, `serverScoreAt`
 * (every match's re-checks) or fair play's deep search; a legal one, Chess960 included, still does.
 */

// (The real container needs the Workers runtime: a stub that records what it's sent and scores every move 0.5, or by `failing.score`
// (each move, and which search it is). It holds the container's own rule: more than ENGINE_SERVER.movesMax moves is a 400.)
const sent = vi.hoisted(() => [] as { instance: string; fen: string; moves: string[] }[]);
// (Searches that fail, by their number from the test's start (a container still waking: no answer); `hang`: ones never answered.)
const failing = vi.hoisted(() => ({ calls: 0, at: new Set<number>(), hang: new Set<number>(), max: 8, nodes: [] as number[], score: null as null | ((move: string, search: number) => number) }));
vi.mock("@cloudflare/containers", () => ({
  Container: class {},
  getContainer: (_ns: unknown, instance: string) => ({
    fetch: async (_url: string, init: { body: string }) => {
      if (failing.hang.has(failing.calls)) {
        failing.calls++;
        return new Promise<never>(() => undefined);
      }
      if (failing.at.has(failing.calls++)) return new Response("", { status: 503 });
      const body = JSON.parse(init.body) as { fen: string; moves: string[]; nodes: number; top?: number };
      if (body.top) {
        sent.push({ instance, fen: body.fen, moves: [`top ${body.top}`] });
        return new Response(JSON.stringify({ moves: [{ move: "e2e4", expected: 0.5 }] }));
      }
      if (new Set(body.moves).size > failing.max) return new Response(JSON.stringify({ error: "bad request" }), { status: 400 });
      sent.push({ instance, fen: body.fen, moves: body.moves });
      failing.nodes.push(body.nodes);
      const search = sent.length - 1;
      return new Response(JSON.stringify({ moves: body.moves.map((move) => ({ move, expected: failing.score ? failing.score(move, search) : 0.5 })) }));
    },
  }),
}));

import { ENGINE_SERVER, RECLUSE_ONLINE, FAIRPLAY } from "@chessroyale/core";
import worker, { type Env } from "../src/index.ts";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { SESSION_COOKIE } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";
import { JUDGE_BODY_MAX } from "../src/fairplay-duel.ts";
import { checksCap, countRecluseNoResult, engineHealth, serverAllMovesAt, serverJudgeAt, serverScoreAt, soloCap, squadsCap } from "../src/engine.ts";
failing.max = ENGINE_SERVER.movesMax;
import { containerSearch } from "../src/fairplay-engine.ts";

/** Positions Stockfish refuses, one of each kind the game could be handed (stockfishRefuses). */
const REFUSED = {
  ninePawns: "rnbqkbnr/pppppppp/8/8/8/P7/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  notToMoveInCheck: "4k3/8/8/8/8/8/4R3/4K3 w - - 0 1",
  noKing: "8/8/8/8/8/8/8/4K3 w - - 0 1",
  tooManyPieces: "4k3/8/8/8/8/8/PPPPPPPP/QQ2K3 w - - 0 1",
};
const C960 = chess960Fen(0);
const C960_MOVES = legalMoves960(C960).slice(0, 2);

/** D1's stand-in for the day's budget: counts the queries (the budget is a query). */
function budgetDb() {
  const queries: string[] = [];
  const db = {
    prepare(q: string) {
      queries.push(q);
      return { run: async () => ({}), bind: () => ({ first: async () => ({ searches: 1 }) }) };
    },
  };
  return { queries, db: db as unknown as D1Database };
}

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
let ip = 0;
async function score(env: Partial<Env>, body: unknown, cookie?: string) {
  // (A new address each time, so the per-address rate limit never answers instead.)
  const request = new Request("https://hunchess.test/api/engine/score", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "cf-connecting-ip": `10.0.0.${++ip}`, ...(cookie ? { cookie } : {}) },
  });
  return worker.fetch(request, env as Env, ctx);
}
async function ping(env: Partial<Env>, cookie?: string) {
  return worker.fetch(new Request("https://hunchess.test/api/engine/ping", { method: "POST", headers: { "cf-connecting-ip": `10.0.1.${++ip}`, ...(cookie ? { cookie } : {}) } }), env as Env, ctx);
}

/** D1 with accounts: a guest's session cookie and a signed-in account's. */
async function accountsDb() {
  const { sql, d1, db } = memoryDb();
  await ensureSchema(sql, d1);
  // (engine.ts makes this table once per Worker instance: in a test's fresh database, here.)
  db.exec("CREATE TABLE IF NOT EXISTS engine_usage (day TEXT PRIMARY KEY, searches INTEGER NOT NULL)");
  const guest = await createGuest(sql, Date.now(), "Guest");
  const ann = await createGuest(sql, Date.now(), "Ann");
  await signInWithIdentity(sql, ann.user, "email", "ann@example.com", {}, Date.now());
  // (Its own session, as the API's sign-in gives one.)
  const annToken = await createSession(sql, ann.user.id, Date.now());
  const usage = (key: string) => (db.prepare("SELECT searches FROM engine_usage WHERE day = ?").get(key) as { searches: number } | undefined)?.searches ?? 0;
  return { sql, d1, db, usage, guest: `${SESSION_COOKIE}=${guest.token}`, ann: `${SESSION_COOKIE}=${annToken}`, annId: ann.user.id };
}

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  sent.length = 0;
  failing.score = null;
  failing.nodes = [];
  failing.calls = 0;
  failing.at.clear();
  failing.hang.clear();
  log = vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => log.mockRestore());

describe("the container's queue (engine/server.mjs; the outside audit of Dec 4, finding 3)", () => {
  it("a request still queued past its caller's wait (`within`) is answered 503 with no search; one without `within` is searched as ever", async () => {
    const dir = mkdtempSync(join(tmpdir(), "engine-queue-"));
    const goes = join(dir, "go.log");
    const port = 20_000 + Math.floor(Math.random() * 20_000);
    const root = new URL("../../../", import.meta.url);
    const server = spawn(process.execPath, [new URL("engine/server.mjs", root).pathname], {
      env: { ...process.env, ENGINE_PORT: String(port), STOCKFISH: new URL("packages/server/test/fixtures/fake-stockfish.mjs", root).pathname, FAKE_SF_MS: "1500", FAKE_SF_LOG: goes },
      stdio: ["ignore", "ignore", "inherit"],
    });
    try {
      const url = `http://127.0.0.1:${port}`;
      for (let i = 0; i < 100; i++) {
        if (await fetch(`${url}/ping`).then((r) => r.ok, () => false)) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      const ask = (within?: number) =>
        fetch(`${url}/score`, { method: "POST", body: JSON.stringify({ fen: START_FEN, moves: ["e2e4", "d2d4"], nodes: 10_000, ...(within ? { within } : {}) }) }).then(async (r) => ({ status: r.status, body: (await r.json()) as { moves?: unknown[]; error?: string } }));
      // (A searches for 1.5 s; B, behind it, waits only 100 ms; C, behind B, waits as long as it takes. A long search, so a busy runner
      // that delays B by over a second still finds A searching: the review of #1246, E2.)
      const a = ask();
      await new Promise((r) => setTimeout(r, 50));
      const b = ask(100);
      await new Promise((r) => setTimeout(r, 50));
      const c = ask();
      const [ra, rb, rc] = await Promise.all([a, b, c]);
      expect([ra.status, ra.body.moves?.length]).toEqual([200, 2]);
      expect([rb.status, rb.body.error]).toEqual([503, "expired"]);
      expect([rc.status, rc.body.moves?.length]).toEqual([200, 2]);
      expect(readFileSync(goes, "utf8").trim().split("\n")).toHaveLength(2);
    } finally {
      server.kill();
    }
  }, 20_000);
});

describe("the engine server never gets a position Stockfish refuses", () => {
  it("the test positions: each refused, the legal ones not", () => {
    for (const fen of Object.values(REFUSED)) expect(stockfishRefuses(fen), fen).not.toBeNull();
    expect(stockfishRefuses(START_FEN)).toBeNull();
    expect(stockfishRefuses(C960)).toBeNull();
    expect(C960_MOVES).toHaveLength(2);
  });

  it("/api/engine/score: a refused position is a bad request (400), before the budget; nothing sent", async () => {
    for (const fen of Object.values(REFUSED)) {
      const { queries, db } = budgetDb();
      const res = await score({ ENGINE: {} as never, DB: db }, { fen, moves: ["e2e4"] });
      expect(res.status, fen).toBe(400);
      expect(await res.json()).toEqual({ message: "Bad request" });
      expect(queries, "the budget isn't touched").toEqual([]);
    }
    expect(sent).toEqual([]);
  });

  it("/api/engine/score: a legal position is searched, Chess960 too", async () => {
    const { d1, guest, usage } = await accountsDb();
    const res = await score({ ENGINE: {} as never, DB: d1 }, { fen: START_FEN, moves: ["e2e4", "d2d4"] }, guest);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { moves: { move: string }[] }).moves.map((m) => m.move)).toEqual(["e2e4", "d2d4"]);
    expect(usage(new Date().toISOString().slice(0, 10))).toBe(1);
    const res960 = await score({ ENGINE: {} as never, DB: d1 }, { fen: C960, moves: C960_MOVES }, guest);
    expect(res960.status).toBe(200);
    expect(sent).toEqual([
      { instance: "engine-1", fen: START_FEN, moves: ["e2e4", "d2d4"] },
      { instance: "engine-1", fen: C960, moves: C960_MOVES },
    ]);
  });

  it("serverScoreAt (every match's re-checks): a refused position is no answer, never sent, one line logged", async () => {
    for (const fen of Object.values(REFUSED)) expect(await serverScoreAt({ ENGINE: {} as never }, fen, ["e2e4"]), fen).toBeNull();
    expect(sent).toEqual([]);
    expect(log).toHaveBeenCalledTimes(Object.keys(REFUSED).length);
    expect(String(log.mock.calls[0]![0])).toMatch(/^engine server: not sent, a position Stockfish refuses \(White has more than 8 pawns\): /);
  });

  it("serverScoreAt: a legal position is sent, Chess960 too", async () => {
    expect(await serverScoreAt({ ENGINE: {} as never }, START_FEN, ["e2e4"])).toEqual([{ move: "e2e4", expected: 0.5 }]);
    expect(await serverScoreAt({ ENGINE: {} as never }, C960, C960_MOVES)).toHaveLength(2);
    expect(sent.map((s) => s.fen)).toEqual([START_FEN, C960]);
    expect(log).not.toHaveBeenCalled();
  });

  it("the Hidden Boss's phase 2 (serverAllMovesAt): every legal move in groups of 8; the first group tried twice (a container still waking), a later one once", async () => {
    const all = legalMoves960(C960);
    const groups = Math.ceil(all.length / 8);
    expect(groups).toBeGreaterThan(2);
    const o = { withinMs: 15_000 };
    expect((await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, o))?.map((s) => s.move).sort()).toEqual([...all].sort());
    expect(sent).toHaveLength(groups);
    expect(new Set(sent.map((s) => s.instance))).toEqual(new Set(["engine-1"]));
    // (The first group's first try fails: tried again, and the position is scored.)
    sent.length = 0;
    failing.calls = 0;
    failing.at.add(0);
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, o)).toHaveLength(all.length);
    expect(sent).toHaveLength(groups);
    expect(failing.calls).toBe(groups + 1);
    // (Both tries fail: no answer; the device's turn.)
    failing.calls = 0;
    failing.at.add(1);
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, o)).toBeNull();
    expect(failing.calls).toBe(2);
    // (A later group fails: no answer at once, no second try.)
    failing.calls = 0;
    failing.at.clear();
    failing.at.add(1);
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, o)).toBeNull();
    expect(failing.calls).toBe(2);
  });

  it("a try takes at most `withinMs`, every group's wait included: then no answer, nothing more sent (the review of #683, M1)", async () => {
    const all = legalMoves960(C960);
    // (The first group never answered: no answer once the time is up, and no second try with none of it left.)
    failing.hang.add(0);
    let t = Date.now();
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, { withinMs: 60 })).toBeNull();
    expect(Date.now() - t).toBeLessThan(1000);
    expect(failing.calls).toBe(1);
    // (A later group never answered: the same, the try's time counted from its start.)
    failing.calls = 0;
    failing.hang.clear();
    failing.hang.add(2);
    t = Date.now();
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, { withinMs: 60 })).toBeNull();
    expect(Date.now() - t).toBeLessThan(1000);
    expect(failing.calls).toBe(3);
    // (In time: every move scored.)
    failing.hang.clear();
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, { withinMs: 60 })).toHaveLength(all.length);
  });

  it("phase 2's fair-play numbers go to fair play's own instance, never the match engine's (his queue: the review of #683, M1)", async () => {
    expect(await serverAllMovesAt({ ENGINE: {} as never }, C960, 1000, { instance: "fairplay-1", withinMs: 60_000 })).toHaveLength(legalMoves960(C960).length);
    expect(sent.length).toBeGreaterThan(2);
    expect(new Set(sent.map((s) => s.instance))).toEqual(new Set(["fairplay-1"]));
  });

  it("fair play's deep search goes the same way: refused, nothing sent; legal, sent to its own instance", async () => {
    const search = containerSearch({ ENGINE: {} as never })!;
    expect(await search(REFUSED.ninePawns, ["e2e4"])).toBeNull();
    expect(sent).toEqual([]);
    expect(await search(C960, C960_MOVES)).toHaveLength(2);
    expect(sent).toEqual([{ instance: "fairplay-1", fen: C960, moves: C960_MOVES }]);
    // (No moves named: every legal one, the engine's own best 8 asked.)
    expect(await search(REFUSED.ninePawns, null)).toBeNull();
    await search(START_FEN, null);
    expect(sent.at(-1)).toEqual({ instance: "fairplay-1", fen: START_FEN, moves: ["top 8"] });
  });
});

describe("the engine server's open routes need an account and stop at a cap (Nov 10, finding 4)", () => {
  const legal = { fen: START_FEN, moves: ["e2e4", "d2d4"] };

  it("no account (no session, or one that isn't stored): 401, nothing searched, the budget untouched; the ping too", async () => {
    const { d1, usage } = await accountsDb();
    for (const cookie of [undefined, `${SESSION_COOKIE}=${"x".repeat(43)}`]) {
      const res = await score({ ENGINE: {} as never, DB: d1 }, legal, cookie);
      expect(res.status).toBe(401);
      expect((await ping({ ENGINE: {} as never, DB: d1 }, cookie)).status).toBe(401);
    }
    // (And with no D1 at all: no account can be known.)
    expect((await score({ ENGINE: {} as never }, legal)).status).toBe(401);
    expect(sent).toEqual([]);
    expect(usage(new Date().toISOString().slice(0, 10))).toBe(0);
  });

  it("where sign-in is set up, a guest is refused and a signed-in account searches", async () => {
    const { d1, guest, ann } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1, RESEND_API_KEY: "re_test" };
    // (Refused by the guest gate since Dec 14, before the route's own 401: guest-gate.ts. Nothing is searched or counted.)
    expect((await score(env, legal, guest)).status).toBe(403);
    expect((await ping(env, guest)).status).toBe(403);
    expect((await score(env, legal, ann)).status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it("an account's calls a day: ENGINE_SERVER.perAccountDaily (searches and pings alike), then 429; another account isn't held up", async () => {
    const { d1, db, ann, guest, annId } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    db.prepare("INSERT INTO engine_calls (user_id, day, n) VALUES (?, ?, ?)").run(annId, day, ENGINE_SERVER.perAccountDaily - 2);
    expect((await ping(env, ann)).status).toBe(200);
    expect((await score(env, legal, ann)).status).toBe(200);
    const over = await score(env, legal, ann);
    expect(over.status).toBe(429);
    expect((await ping(env, ann)).status).toBe(429);
    expect(sent).toHaveLength(1);
    expect((await score(env, legal, guest)).status).toBe(200);
  });

  it("solo's searches stop at ENGINE_SERVER.soloDailySearches; matches keep the rest of the day's budget", async () => {
    const { d1, db, guest } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    db.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, ?), (?, ?)").run(`${day}:solo`, ENGINE_SERVER.soloDailySearches, day, ENGINE_SERVER.soloDailySearches);
    expect((await score(env, legal, guest)).status).toBe(503);
    expect(sent).toEqual([]);
    // A match's re-check still searches.
    expect(await serverScoreAt(env, START_FEN, ["e2e4"])).toEqual([{ move: "e2e4", expected: 0.5 }]);
    expect(sent).toHaveLength(1);
  });

  it("a lowered day's budget (staging, say): solo never takes more than ENGINE_SERVER.soloShare of it (the review of #610, m5)", async () => {
    const { d1, db, guest, usage } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1, ENGINE_DAILY_SEARCHES: "600" };
    expect(soloCap(600)).toBe(Math.floor(600 * ENGINE_SERVER.soloShare));
    expect(soloCap(600)).toBeLessThan(ENGINE_SERVER.soloDailySearches);
    expect(soloCap(3000)).toBe(ENGINE_SERVER.soloDailySearches);
    const day = new Date().toISOString().slice(0, 10);
    db.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, ?), (?, ?)").run(`${day}:solo`, soloCap(600) - 1, day, soloCap(600) - 1);
    expect((await score(env, legal, guest)).status).toBe(200);
    expect((await score(env, legal, guest)).status).toBe(503);
    expect(sent).toHaveLength(1);
    expect(usage(day)).toBe(soloCap(600));
  });
});

describe("the judges' checks' own slice of the day (the review of #1194, M1)", () => {
  it("solo and the matches' other searches spend theirs: the audits and lone checks still search, within their own slice, and never starve verdicts", async () => {
    const { d1, db, usage } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    const rest = 3000 - checksCap(3000);
    expect(checksCap(3000)).toBe(1000);
    // Everything but the checks spent (solo's share in it): a verdict is refused, a check isn't.
    db.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, ?), (?, ?)").run(day, rest, `${day}:solo`, ENGINE_SERVER.soloDailySearches);
    expect(await serverScoreAt(env, START_FEN, ["e2e4"])).toBeNull();
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "audit")).toEqual([{ move: "e2e4", expected: 0.5 }]);
    expect(usage(`${day}:audit`)).toBe(1);
    // (The day's row: never a check's.)
    expect(usage(day)).toBe(rest + 1);
    // The checks' slice spent: refused, and the day's row still untouched by them.
    db.prepare("UPDATE engine_usage SET searches = ? WHERE day = ?").run(checksCap(3000), `${day}:audit`);
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "audit")).toBeNull();
    expect(usage(day)).toBe(rest + 1);
    expect(sent).toHaveLength(1);
    // The health view counts both against the day's budget.
    expect((await engineHealth(env, Date.now())).searches).toBe(rest + 1 + checksCap(3000) + 1);
  });

  it("Squads' checks of one party's word have their own slice (the outside review of Dec 17): a day of lone Squads lobbies never spends the audits', and the audits spent don't stop them", async () => {
    const { d1, db, usage } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    expect(squadsCap(3000)).toBe(Math.floor(3000 * ENGINE_SERVER.squadsShare));
    expect(squadsCap(3000)).toBeGreaterThan(0);
    // Every Squads check of the day asked, and many more (the reviewer's 34 lone lobbies of 30 samples): each on Squads' row alone.
    for (let i = 0; i < squadsCap(3000); i++) expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "squads")).not.toBeNull();
    let refused = 0;
    for (let i = 0; i < 50; i++) expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "squads", () => void refused++)).toBeNull();
    expect(refused).toBe(50);
    expect(sent).toHaveLength(squadsCap(3000));
    expect(usage(`${day}:squads`)).toBe(squadsCap(3000) + 50);
    // (Never the audits' row, never the day's.)
    expect(usage(`${day}:audit`)).toBe(0);
    expect(usage(day)).toBe(0);
    // 50 v 50's audits have their whole slice still, and a verdict the rest of the day.
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "audit")).not.toBeNull();
    expect(await serverScoreAt(env, START_FEN, ["e2e4"])).not.toBeNull();
    expect(usage(`${day}:audit`)).toBe(1);
    // The other way: the audits' slice and the rest of the day spent, a Squads check still searches while its own slice lasts.
    db.prepare("UPDATE engine_usage SET searches = ? WHERE day = ?").run(checksCap(3000), `${day}:audit`);
    db.prepare("UPDATE engine_usage SET searches = ? WHERE day = ?").run(3000, day);
    db.prepare("UPDATE engine_usage SET searches = 0 WHERE day = ?").run(`${day}:squads`);
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "audit")).toBeNull();
    expect(await serverScoreAt(env, START_FEN, ["e2e4"])).toBeNull();
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "squads")).not.toBeNull();
    // The three slices together are the day's budget, never more: the rest of the day gives up Squads' slice.
    db.prepare("UPDATE engine_usage SET searches = ? WHERE day = ?").run(3000 - checksCap(3000) - squadsCap(3000) - 1, day);
    expect(await serverScoreAt(env, START_FEN, ["e2e4"])).not.toBeNull();
    expect(await serverScoreAt(env, START_FEN, ["e2e4"])).toBeNull();
    // (The health view counts all three rows.)
    expect((await engineHealth(env, Date.now())).searches).toBe(3000 - checksCap(3000) - squadsCap(3000) + 1 + checksCap(3000) + 1 + 1);
  });
});

describe("the judges' word for a spent budget (the delta review of #1194, S3 and N2)", () => {
  it("`refused` is called when the day's checks are spent, and only then: counting that fails is a plain failure, never a spent budget", async () => {
    const { d1, db } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    let refused = 0;
    const onRefused = () => void refused++;
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "audit", onRefused)).toEqual([{ move: "e2e4", expected: 0.5 }]);
    expect(refused).toBe(0);
    db.prepare("UPDATE engine_usage SET searches = ? WHERE day = ?").run(checksCap(3000), `${day}:audit`);
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "audit", onRefused)).toBeNull();
    expect(refused).toBe(1);
    // (D1 erring while counting: no search, and no refusal, so the lobby rests the server as for any failure.)
    const broken = {
      prepare: () => {
        throw new Error("D1 is down");
      },
    } as unknown as D1Database;
    expect(await serverScoreAt({ ENGINE: {} as never, DB: broken }, START_FEN, ["e2e4"], undefined, "audit", onRefused)).toBeNull();
    expect(refused).toBe(1);
    expect(sent).toHaveLength(1);
  });
});

describe("the Hidden Boss's searches: never refused for the day's budget, counted on his own row (the review of #683, M2)", () => {
  it("the day's budget spent by the judges: a match's search stops, his doesn't; his row counts each position once, a try again not", async () => {
    const { d1, db, usage } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    // (His count runs beside his search, handed to the Durable Object's waitUntil: awaited here before reading the row.)
    const counts: Promise<unknown>[] = [];
    const o = { withinMs: RECLUSE_ONLINE.searchMs, background: (p: Promise<unknown>) => void counts.push(p) };
    db.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, ?)").run(day, 3000);
    expect(await serverAllMovesAt(env, C960, 1000, o)).toBeNull();
    expect(sent).toHaveLength(0);
    // (However many he's searched today, and the day's budget long spent: he searches, the day's row untouched.)
    db.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, ?)").run(`${day}:recluse`, 99_999);
    expect(await serverAllMovesAt(env, C960, 1000, { ...o, pool: "recluse" })).toHaveLength(legalMoves960(C960).length);
    await Promise.all(counts);
    expect(usage(`${day}:recluse`)).toBe(100_000);
    expect(usage(day)).toBe(3001);
    // (A try again at the same position (`uncounted`): not counted again.)
    expect(await serverAllMovesAt(env, C960, 1000, { ...o, pool: "recluse", uncounted: true })).not.toBeNull();
    await Promise.all(counts);
    expect(usage(`${day}:recluse`)).toBe(100_000);
  });

  it("a refereed match's searches (Santa's, Dec 18) are never refused either, on their own row, never his nor the day's", async () => {
    const { d1, db, usage } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    const counts: Promise<unknown>[] = [];
    const o = { withinMs: RECLUSE_ONLINE.searchMs, background: (p: Promise<unknown>) => void counts.push(p) };
    db.prepare("INSERT INTO engine_usage (day, searches) VALUES (?, ?)").run(day, 3000);
    expect(await serverAllMovesAt(env, C960, 1000, { ...o, pool: "referee" })).toHaveLength(legalMoves960(C960).length);
    await Promise.all(counts);
    expect(usage(`${day}:referee`)).toBe(1);
    expect(usage(`${day}:recluse`)).toBe(0);
    expect(usage(day)).toBe(3000);
    expect((await engineHealth(env, Date.now())).referee).toEqual({ searches: 1 });
  });

  it("his search never waits on D1's count (the delta review of #683, m1): a D1 that hangs, his groups go at once and he has his answer; the count is handed to the background", async () => {
    const hung = { prepare: () => ({ run: () => new Promise<never>(() => undefined), bind: () => ({ first: () => new Promise<never>(() => undefined) }) }) } as unknown as D1Database;
    const env = { ENGINE: {} as never, DB: hung };
    const counts: Promise<unknown>[] = [];
    expect(await serverAllMovesAt(env, C960, 1000, { pool: "recluse", withinMs: 15_000, background: (p) => void counts.push(p) })).toHaveLength(legalMoves960(C960).length);
    expect(counts).toHaveLength(1);
    // (A match's search still waits on its budget: the hung D1 holds it, nothing sent.)
    const before = sent.length;
    const match = serverAllMovesAt(env, C960, 1000, { withinMs: 15_000 });
    expect(await Promise.race([match, new Promise((r) => setTimeout(() => r("waiting"), 50))])).toBe("waiting");
    expect(sent).toHaveLength(before);
  });

  it("counting fails (D1 down): his search still goes; a match's doesn't", async () => {
    const down = { prepare: () => ({ run: async () => Promise.reject(new Error("D1 down")), bind: () => ({ first: async () => Promise.reject(new Error("D1 down")) }) }) } as unknown as D1Database;
    const env = { ENGINE: {} as never, DB: down };
    expect(await serverAllMovesAt(env, C960, 1000, { withinMs: 15_000 })).toBeNull();
    expect(sent).toHaveLength(0);
    expect(await serverAllMovesAt(env, C960, 1000, { pool: "recluse", withinMs: 15_000 })).not.toBeNull();
  });

  it("the health view: his positions today and the fights with no result", async () => {
    const { d1 } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const counts: Promise<unknown>[] = [];
    await serverAllMovesAt(env, C960, 1000, { pool: "recluse", withinMs: 15_000, background: (p) => void counts.push(p) });
    await serverAllMovesAt(env, C960, 1000, { pool: "recluse", withinMs: 15_000, background: (p) => void counts.push(p) });
    await Promise.all(counts);
    await countRecluseNoResult(env);
    expect((await engineHealth(env, Date.now())).recluse).toEqual({ searches: 2, noResults: 1, noResultsYesterday: 0 });
    // (Yesterday's (UTC) too, for the morning digest: m2.)
    expect((await engineHealth(env, Date.now() + 86_400_000)).recluse).toEqual({ searches: 0, noResults: 0, noResultsYesterday: 1 });
    expect((await engineHealth({ ENGINE: {} as never }, Date.now())).recluse).toEqual({ searches: 0, noResults: 0, noResultsYesterday: 0 });
  });
});

describe("the judges' searches over the container's 8 moves (the delta review 3 of #1194, M1)", () => {
  // (A position with 33 legal moves: the anchor and 32 others.)
  const ITALIAN = "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";

  it("`top`: one search over every legal move, that many lines; over 8, or none and no moves, a 400", async () => {
    const dir = mkdtempSync(join(tmpdir(), "engine-top-"));
    const goes = join(dir, "go.log");
    const port = 20_000 + Math.floor(Math.random() * 20_000);
    const root = new URL("../../../", import.meta.url);
    const server = spawn(process.execPath, [new URL("engine/server.mjs", root).pathname], {
      env: { ...process.env, ENGINE_PORT: String(port), STOCKFISH: new URL("packages/server/test/fixtures/fake-stockfish.mjs", root).pathname, FAKE_SF_LOG: goes },
      stdio: ["ignore", "ignore", "inherit"],
    });
    try {
      const url = `http://127.0.0.1:${port}`;
      for (let i = 0; i < 100; i++) {
        if (await fetch(`${url}/ping`).then((r) => r.ok, () => false)) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      const ask = (body: object) => fetch(`${url}/score`, { method: "POST", body: JSON.stringify({ fen: START_FEN, nodes: 10_000, ...body }) }).then((r) => r.status);
      expect([await ask({ top: 8 }), await ask({ top: 9 }), await ask({ top: 0 }), await ask({ moves: ["e2e4"] })]).toEqual([200, 400, 400, 200]);
      expect(readFileSync(goes, "utf8").trim().split("\n")).toEqual(["multipv 8 go nodes 10000", "multipv 1 go nodes 10000 searchmoves e2e4"]);
    } finally {
      server.kill();
    }
  }, 20_000);

  it("a kept deep answer's key names the Stockfish the container runs (engine/Dockerfile)", () => {
    const release = readFileSync(new URL("../../../engine/Dockerfile", import.meta.url), "utf8").match(/download\/sf_([\d.]+)\//)![1];
    expect(FAIRPLAY.deep.engine).toBe(`sf-${release}`);
  });

  it("the container's own limit is ENGINE_SERVER.movesMax (engine/server.mjs keeps its own copy of the number)", () => {
    const src = readFileSync(new URL("../../../engine/server.mjs", import.meta.url), "utf8");
    expect(Number(/unique\.length > (\d+)/.exec(src)?.[1])).toBe(ENGINE_SERVER.movesMax);
  });

  it("up to 8 moves: one search, as asked. More: groups the container takes, each with the anchor (the first move), near-equal, sharing ENGINE_SERVER.splitSearches searches' nodes, counted once, merged on the first group's scale", async () => {
    const { d1, usage } = await accountsDb();
    const env = { ENGINE: {} as never, DB: d1 };
    const day = new Date().toISOString().slice(0, 10);
    const eight = legalMoves(START_FEN).slice(0, 8);
    expect(await serverJudgeAt(env, START_FEN, eight, 2_000_000, "audit")).toHaveLength(8);
    expect(sent.map((x) => x.moves)).toEqual([eight]);
    expect(usage(`${day}:audit`)).toBe(1);
    // (20 moves: the anchor with 7, 6 and 6 of the rest. Each search reads every move `search` hundredths higher than the first.)
    sent.length = 0;
    const all = legalMoves(START_FEN);
    const anchor = all[5]!;
    const truth = (m: string) => 0.3 + all.indexOf(m) / 100;
    failing.score = (m, search) => truth(m) + search / 100;
    const out = await serverJudgeAt(env, START_FEN, [anchor, ...all.filter((m) => m !== anchor)], 2_000_000, "audit");
    expect(sent.map((x) => x.moves.length)).toEqual([8, 7, 7]);
    for (const x of sent) expect(x.moves[0]).toBe(anchor);
    expect(failing.nodes.slice(1)).toEqual([1_000_000, 1_000_000, 1_000_000]);
    expect(usage(`${day}:audit`)).toBe(2);
    expect(out!.map((m) => m.move).sort()).toEqual([...all].sort());
    for (const m of out!) expect(m.expected).toBeCloseTo(truth(m.move), 9);
  });

  it("any number of groups share ENGINE_SERVER.splitSearches searches' nodes, all sent at once; a group unanswered is no answer", async () => {
    const all = legalMoves(ITALIAN);
    expect(all.length).toBe(33);
    const env = { ENGINE: {} as never };
    expect(await serverJudgeAt(env, ITALIAN, all, 2_000_000, "match")).toHaveLength(33);
    // (32 others: 5 groups of the anchor and 7, 7, 6, 6 and 6.)
    expect(sent.map((x) => x.moves.length)).toEqual([8, 8, 7, 7, 7]);
    expect(new Set(failing.nodes)).toEqual(new Set([Math.round((2_000_000 * ENGINE_SERVER.splitSearches) / 5)]));
    expect(failing.nodes.reduce((a, n) => a + n, 0)).toBeCloseTo(2_000_000 * ENGINE_SERVER.splitSearches, -2);
    sent.length = 0;
    failing.calls = 0;
    failing.at.add(1);
    expect(await serverJudgeAt(env, ITALIAN, all, 2_000_000, "match")).toBeNull();
    // (Sent together: every group went, the second unanswered.)
    expect(failing.calls).toBe(5);
  });

  it("`rejected`: the container's 400 (more than its 8 moves) or a position never sent, and only those; no answer isn't one", async () => {
    const env = { ENGINE: {} as never };
    let rejected = 0;
    const onRejected = () => void rejected++;
    expect(await serverScoreAt(env, START_FEN, legalMoves(START_FEN).slice(0, 9), undefined, "match", undefined, onRejected)).toBeNull();
    expect(rejected).toBe(1);
    expect(await serverScoreAt(env, REFUSED.ninePawns, ["e2e4"], undefined, "match", undefined, onRejected)).toBeNull();
    expect(rejected).toBe(2);
    failing.at.add(failing.calls);
    expect(await serverScoreAt(env, START_FEN, ["e2e4"], undefined, "match", undefined, onRejected)).toBeNull();
    expect(rejected).toBe(2);
    // (Split, the same nine are searched.)
    expect(await serverJudgeAt(env, START_FEN, legalMoves(START_FEN).slice(0, 9), 2_000_000, "match", undefined, onRejected)).toHaveLength(9);
    expect(rejected).toBe(2);
  });
});

describe("bodies read within their caps, never held whole first (the outside audit of Dec 4, pass 2a, finding 6)", () => {
  /** A chunked body of `total` bytes (no content-length to refuse it by), counting the bytes the route pulled. */
  const stream = (total: number) => {
    let pulled = 0;
    const chunk = new Uint8Array(16_384).fill(32);
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (pulled >= total) return c.close();
        pulled += chunk.byteLength;
        c.enqueue(chunk);
      },
    });
    return { body, pulled: () => pulled };
  };
  const post = (path: string, body: ReadableStream<Uint8Array>, env: Partial<Env>, cookie?: string) =>
    worker.fetch(new Request(`https://hunchess.test${path}`, { method: "POST", body, duplex: "half", headers: { "cf-connecting-ip": `10.0.2.${++ip}`, ...(cookie ? { cookie } : {}) } } as RequestInit), env as Env, ctx);

  it("POST /api/engine/score: past 4 KB, 413 and no more read; nothing sent", async () => {
    const s = stream(20_000_000);
    const res = await post("/api/engine/score", s.body, { ENGINE: {} as never });
    expect(res.status).toBe(413);
    // (The stream fills one chunk ahead of the reader: the cap plus at most two chunks. Read whole, all 20 MB.)
    expect(s.pulled()).toBeLessThanOrEqual(4_096 + 2 * 16_384);
    expect(sent).toEqual([]);
  });

  it("POST /api/1v1/judge: past JUDGE_BODY_MAX, 413 and no more read", async () => {
    const { d1, ann } = await accountsDb();
    const s = stream(40_000_000);
    const res = await post("/api/1v1/judge", s.body, { DB: d1 }, ann);
    expect(res.status).toBe(413);
    expect(s.pulled()).toBeLessThanOrEqual(JUDGE_BODY_MAX + 2 * 16_384);
  });
});
