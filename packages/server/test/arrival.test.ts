import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { d1Sql, ensureSchema } from "../src/accounts.ts";
import { forgetSecrets } from "../src/api.ts";
import { forgetBanChecks } from "../src/ban-cache.ts";
import { forgetToken } from "../src/presence.ts";
import { forgetKept } from "../src/events-api.ts";
import { ADMIN, NOW, everything, holdClock, put, signedIn } from "./arrival-fixture.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

type Db = ReturnType<typeof memoryDb>;
beforeEach(() => void holdClock());
afterEach(() => void vi.useRealTimers());

/** D1 over the test's database, each statement and round trip (a statement alone, or a batch) counted. */
function counting(d1: D1Database) {
  const n = { statements: 0, trips: 0, asked: [] as string[] };
  type S = { sql: string; bind(...p: unknown[]): S; run(): Promise<unknown>; first(): Promise<unknown>; all(): Promise<unknown> };
  const ask = (sqls: string[]) => (n.trips++, (n.statements += sqls.length), n.asked.push(...sqls.map((q) => q.trim().replace(/\s+/g, " "))));
  const inner = new WeakMap<S, S>();
  const wrap = (s: S): S => {
    const out: S = { sql: s.sql, bind: (...p) => wrap(s.bind(...p)), run: () => (ask([s.sql]), s.run()), first: () => (ask([s.sql]), s.first()), all: () => (ask([s.sql]), s.all()) };
    inner.set(out, s);
    return out;
  };
  const real = d1 as unknown as { prepare(q: string): S; batch(s: unknown[]): Promise<unknown> };
  const db = { prepare: (q: string) => wrap(real.prepare(q)), batch: (ss: S[]) => (ask(ss.map((s) => s.sql)), real.batch(ss.map((s) => inner.get(s)!))) } as unknown as D1Database;
  return { db, n };
}

/** The live hub, answering nothing in particular: presence goes to it, never to D1, as on the live site. */
const LIVE = { idFromName: () => "hub", get: () => new Proxy({}, { get: (_t, k) => (k === "then" ? undefined : async () => ({})) }) };

async function world(env: Record<string, unknown> = { RESEND_API_KEY: "k", ADMIN_EMAILS: ADMIN }) {
  const db = memoryDb();
  await ensureSchema(db.sql);
  forgetSecrets();
  const { db: DB, n } = counting(db.d1);
  await ensureSchema(d1Sql(DB), DB);
  const call = async (method: string, path: string, cookie?: string) => {
    const headers = new Headers({ ...(cookie ? { cookie } : {}), "x-cc": "US" });
    const req = new Request(`https://hunchess.com${path}`, { method, headers });
    Object.assign(n, { statements: 0, trips: 0, asked: [] });
    const res = await (worker as unknown as { fetch(r: Request, e: unknown, c: unknown): Promise<Response> }).fetch(req, { DB, LIVE, TEST_SWITCHES: "1", ...env }, { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined) });
    return { status: res.status, res, body: await res.text() };
  };
  return { db, call, n };
}
void forgetBanChecks; void forgetKept; void put; void NOW;

describe("GET /api/me answers what it did before its reads were joined (Dec 21)", () => {
  it("a new account, one with a bit of everything, and an admin, letter for letter", async () => {
    const { db, call } = await world();
    const fresh = await signedIn(db, "fresh", "Ann", "ann@example.com");
    const full = await signedIn(db, "full", "Bo", "bo@example.com");
    everything(db, "full");
    const admin = await signedIn(db, "admin", "Cy", ADMIN);
    everything(db, "admin");
    const pretty = (t: string) => JSON.stringify(JSON.parse(t), null, 1);
    let out = "";
    for (const [name, c, path] of [["new", fresh, "/api/me"], ["new, again", fresh, "/api/me"], ["everything", full, "/api/me?resume=abcdefgh-1234"], ["everything, again", full, "/api/me"], ["admin", admin, "/api/me"]] as const) {
      const r = await call("GET", path, c);
      expect(r.status).toBe(200);
      expect(pretty(r.body).length).toBeGreaterThan(500);
      out += `// ${name}\n${pretty(r.body)}\n`;
    }
    await expect(out).toMatchFileSnapshot("./golden/me-answers.txt");
  });
});

it("count", async () => {
  const { db, call, n } = await world();
  let out = "";
  const visit = async (who: string, cookie: string) => {
    let all = 0;
    for (const [m, p] of [["GET", "/api/auth/config"], ["GET", "/api/status"], ["POST", "/api/me?settle=1"], ["GET", "/api/events"], ["GET", "/api/quests"], ["GET", "/api/friends"], ["GET", "/api/live"], ["GET", "/api/trades"]] as const) {
      // (Each on a Worker instance that hasn't seen this player.)
      forgetBanChecks(who); forgetToken(cookie.split("=")[1]!); forgetKept();
      const r = await call(m, p, cookie);
      all += n.statements;
      out += `${who} ${m} ${p} ${r.status} ${n.statements}/${n.trips}\n`;
      if (p.startsWith("/api/me") || p === "/api/events" || p === "/api/friends" || p === "/api/quests" || p === "/api/trades") out += n.asked.map((q) => "    " + q.slice(0, 130)).join("\n") + "\n";
    }
    out += `${who} total ${all}\n`;
  };
  const a = await signedIn(db, "fresh", "Ann", "a@example.com");
  await visit("fresh", a);
  await visit("fresh", a);
  const b = await signedIn(db, "full", "Bo", "b@example.com");
  everything(db, "full");
  await visit("full", b);
  await visit("full", b);
  (await import("node:fs")).writeFileSync("/tmp/claude-0/s/011505937044/scratchpad/count.txt", out);
});
type _ = Db;
