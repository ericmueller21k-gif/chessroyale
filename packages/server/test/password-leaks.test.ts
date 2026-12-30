import { afterEach, describe, expect, it, vi } from "vitest";
import { RANKED_EMAIL_LINE } from "@chessroyale/core";
import { createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { forgetSecrets } from "../src/api.ts";
import worker from "../src/index.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * A password, its hash and the key it's sealed with show up nowhere but where they belong (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md):
 * the whole Worker is run as players and an admin use it, with everything it answers, logs and stores read back.
 */

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

const origin = "https://hunchess.test";
const KEY = "a-key-only-the-test-knows-0123456789abcdef";
const PASS = "Tr0ub4dor lantern";
const NEXT = "quiet harbor N1ne";
const WRONG = "wr0ng guess Marmalade";

async function setUp() {
  forgetSecrets();
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const said: string[] = [];
  for (const m of ["log", "error", "warn", "info", "debug"] as const) {
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void said.push(a.map((x) => (x instanceof Error ? `${x.message} ${x.stack}` : typeof x === "string" ? x : JSON.stringify(x))).join(" ")));
  }
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    said.push(`email: ${String(init?.body)}`);
    return new Response("{}");
  });
  const queued: string[] = [];
  const MATCHMAKER = { idFromName: (n: string) => n, get: (n: string) => ({ duelNext: async () => (queued.push(n), { searching: true, ticket: "ticket-0001", waitedMs: 0 }) }) };
  const env: Record<string, unknown> = { DB: d1, PASSWORD_KEY: KEY, RESEND_API_KEY: "re", ADMIN_EMAILS: "eric@example.com", MATCHMAKER, ASSETS: { fetch: async () => new Response("app") } };
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p.catch(() => undefined)), passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  const browser = () => {
    const jar = new Map<string, string>();
    const addr = `10.9.0.${++ip}`;
    const call = async (method: string, path: string, body?: unknown) => {
      const headers = new Headers({ origin, "cf-connecting-ip": addr, "content-type": "application/json" });
      if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
      const res = await worker.fetch(new Request(origin + path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), env as never, ctx);
      for (const c of res.headers.getSetCookie()) {
        const [k, v] = [c.slice(0, c.indexOf("=")), c.slice(c.indexOf("=") + 1).split(";")[0]!];
        if (/max-age=0/i.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      const text = await res.text();
      said.push(`${method} ${path} ${res.status} ${JSON.stringify([...res.headers])} ${text}`);
      // (What it does after answering, but not the error log's wait before its next write.)
      await Promise.race([Promise.all(pending.splice(0)), new Promise((r) => setTimeout(r, 100))]);
      return { status: res.status, text };
    };
    return { jar, call };
  };
  return { db, sql, env, said, browser, queued };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a password and its hash", () => {
  it("are in no answer, header, log, error, email, data download or admin page, and in no table but the hash's own", async () => {
    const w = await setUp();
    const b = w.browser();
    const made = await b.call("POST", "/api/auth/signup", { name: "Ann Lee", password: PASS, email: "ann@example.com" });
    expect(made.status).toBe(200);
    const id = (JSON.parse(made.text) as { user: { id: string } }).user.id;
    const hashes = [(await w.sql.first<{ hash: string }>("SELECT hash FROM passwords"))!.hash];
    await w.browser().call("POST", "/api/auth/password", { who: "Ann Lee", password: PASS });
    await w.browser().call("POST", "/api/auth/password", { who: "Ann Lee", password: WRONG });
    await w.browser().call("POST", "/api/auth/password", { who: "Nobody", password: WRONG });
    await w.browser().call("POST", "/api/auth/signup", { name: "Ann Lee", password: PASS });
    expect((await b.call("POST", "/api/me/password", { user: id, password: NEXT, now: PASS })).status).toBe(200);
    hashes.push((await w.sql.first<{ hash: string }>("SELECT hash FROM passwords"))!.hash);
    for (const path of ["/api/me", "/api/me/data", "/api/auth/config", `/api/profile/${id}`, "/api/friends", "/api/shop", "/api/live"]) await b.call("GET", path);
    expect(w.said.some((s) => s.startsWith("GET /api/me/data 200"))).toBe(true);
    // The database failing in the middle of each: the thrown error's words, logged and stored.
    const real = w.env.DB as { batch: unknown; prepare: (q: string) => unknown };
    w.env.DB = { ...real, prepare: (q: string) => real.prepare(q), batch: async () => Promise.reject(new Error("D1_ERROR: the batch failed")) };
    await w.browser().call("POST", "/api/auth/signup", { name: "Bo Ray", password: PASS });
    await b.call("POST", "/api/me/password", { user: id, password: PASS, now: NEXT });
    w.env.DB = { ...real, prepare: (q: string) => (/\bpasswords\b/.test(q) ? (() => { throw new Error(`D1_ERROR: near ${q}`); })() : real.prepare(q)), batch: real.batch };
    await w.browser().call("POST", "/api/auth/password", { who: "Ann Lee", password: NEXT });
    w.env.DB = real;
    // A key this Worker doesn't have.
    w.env.PASSWORD_KEY = "another-key-0123456789-0123456789-abcdef";
    forgetSecrets();
    expect((await w.browser().call("POST", "/api/auth/password", { who: "Ann Lee", password: NEXT })).status).toBe(503);
    w.env.PASSWORD_KEY = KEY;
    forgetSecrets();
    // The admin's pages about the account, and ops'.
    const eric = await signInWithIdentity(w.sql, null, "email", "eric@example.com", {}, 1);
    const a = w.browser();
    a.jar.set("hc_session", await createSession(w.sql, eric.id, Date.now()));
    for (const path of [`/admin/fairplay/case/${id}`, `/api/admin/fairplay/cases/${id}`, `/admin/payments/account/${id}`, "/admin/payments", "/admin/ops", "/admin/fairplay"]) {
      const r = await a.call("GET", path);
      if (path.startsWith("/admin")) expect(r.status, path).toBe(200);
    }
    // Everything said, against every form of the secrets: as typed, encoded, the stored hash whole and its salt and seal alone.
    const secrets = [PASS, NEXT, WRONG, KEY, ...hashes, ...hashes.flatMap((h) => h.split("$").filter((x) => x.length >= 16))];
    const forms = secrets.flatMap((s) => [s, encodeURIComponent(s), btoa(s)]);
    const all = w.said.join("\n");
    expect(all.length).toBeGreaterThan(20_000);
    for (const f of forms) expect(all.includes(f), `${f.slice(0, 6)}… was said`).toBe(false);
    // And the database: no password as typed anywhere, the hash in its own table alone.
    for (const { name } of await w.sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")) {
      const rows = JSON.stringify(await w.sql.all(`SELECT * FROM "${name}"`));
      for (const s of [PASS, NEXT, WRONG, KEY]) expect(rows.includes(s), `${name} holds a password or the key`).toBe(false);
      if (name !== "passwords") for (const h of hashes) expect(rows.includes(h), `${name} holds a hash`).toBe(false);
    }
  }, 15_000);
});

describe("ranked 1 v 1", () => {
  it("needs a confirmed email; Google's counts, and nothing else asks for one", async () => {
    const w = await setUp();
    const b = w.browser();
    const id = (JSON.parse((await b.call("POST", "/api/auth/signup", { name: "Ann Lee", password: PASS })).text) as { user: { id: string } }).user.id;
    const no = await b.call("POST", "/api/1v1/play");
    expect([no.status, JSON.parse(no.text)]).toEqual([403, { message: RANKED_EMAIL_LINE, confirmEmail: true }]);
    expect(w.queued).toEqual([]);
    for (const [col, value] of [["email", "ann@example.com"], ["google_sub", "g-ann"]]) {
      await w.sql.run(`UPDATE users SET email = NULL, google_sub = NULL, ${col} = ? WHERE id = ?`, value, id);
      expect((await b.call("POST", "/api/1v1/play")).status, col).toBe(200);
    }
    expect(w.queued).toHaveLength(2);
  });
});
