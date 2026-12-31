import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { SECURITY_HEADERS } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { adminCsp } from "../src/admin.ts";
import { API_CSP, BASE_HEADERS, appCsp, appFile, appHeaders, headersFile, inlineScripts, scriptHashes, secured, type AppFiles } from "../src/security-headers.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/** The app's page as it is in the repository (the build keeps each inline script's text as it is). */
const PAGE = readFileSync(new URL("../../app/index.html", import.meta.url), "utf8");
const PAGE_ETAG = '"page-etag-1"';

/**
 * The app's files as Cloudflare's asset server answers the Worker (ASSETS), for a path that is no file: the app's page, 200, with its
 * type and ETag, and a bodiless 304 when the request's If-None-Match names that ETag (as the asset server does). `extra` is what else
 * arrives on the answer: nothing (as if no rule of `dist/_headers` were applied to a file the Worker fetched), or the build's headers.
 * `seen` keeps every request it got.
 */
const assets = (extra: Record<string, string> = {}, seen: Request[] = []): AppFiles => ({
  fetch: async (request) => {
    seen.push(request);
    const headers = { "content-type": "text/html; charset=utf-8", etag: PAGE_ETAG, "cache-control": "public, max-age=0, must-revalidate", ...extra };
    if (request.headers.get("if-none-match") === PAGE_ETAG) return new Response(null, { status: 304, headers });
    return new Response(request.method === "HEAD" ? null : PAGE, { headers });
  },
});

/** One directive of a policy: its sources, or null when the policy hasn't it. */
const directive = (csp: string, name: string): string[] | null => {
  const d = csp.split(";").map((s) => s.trim().split(/\s+/)).find((p) => p[0] === name);
  return d ? d.slice(1) : null;
};

/** What Stripe's own list asks for (docs.stripe.com/security/guide, read Dec 30), for its script, its form and its calls. */
const STRIPE = {
  script: ["https://js.stripe.com", "https://*.js.stripe.com", "https://checkout.stripe.com"],
  connect: ["https://api.stripe.com", "https://checkout.stripe.com"],
  frame: ["https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com", "https://checkout.stripe.com"],
};

/** The security headers (Dec 17, docs/decisions/2026-12-17-security-headers.md). */
describe("the security headers", () => {
  it("HSTS for a year with subdomains and never preload; nosniff; the referrer's origin only across sites; unused powers off", () => {
    expect(BASE_HEADERS["strict-transport-security"]).toBe(`max-age=${SECURITY_HEADERS.hstsMaxAgeSeconds}; includeSubDomains`);
    expect(SECURITY_HEADERS.hstsMaxAgeSeconds).toBe(365 * 24 * 3600);
    expect(BASE_HEADERS["strict-transport-security"]).not.toMatch(/preload/);
    expect(BASE_HEADERS["x-content-type-options"]).toBe("nosniff");
    expect(BASE_HEADERS["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    const off = BASE_HEADERS["permissions-policy"]!.split(",").map((s) => s.trim());
    for (const f of ["camera", "microphone", "geolocation", "payment"]) expect(off).toContain(`${f}=()`);
    // (What the invite buttons use stays on.)
    expect(BASE_HEADERS["permissions-policy"]).not.toMatch(/clipboard|web-share/);
  });

  it("the app's policy: our scripts and the page's own by hash, WebAssembly without eval, nothing inline or eval'd", () => {
    const csp = appCsp(["abc=", "def="]);
    const script = directive(csp, "script-src")!;
    expect(script).toEqual(expect.arrayContaining(["'self'", "'wasm-unsafe-eval'", "'sha256-abc='", "'sha256-def='"]));
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script.filter((s) => !s.startsWith("'"))).toEqual(["https://challenges.cloudflare.com", ...STRIPE.script]);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(directive(csp, "default-src")).toEqual(["'self'"]);
    expect(directive(csp, "object-src")).toEqual(["'none'"]);
    expect(directive(csp, "base-uri")).toEqual(["'none'"]);
    expect(directive(csp, "worker-src")).toEqual(["'self'"]);
  });

  it("the app's sockets, frames and framing: its own (the production hosts named for Safari), Turnstile's, Stripe's, and only this site frames it", () => {
    const csp = appCsp([]);
    expect(directive(csp, "connect-src")).toEqual(["'self'", ...SECURITY_HEADERS.socketHosts.map((h) => `wss://${h}`), "https://challenges.cloudflare.com", ...STRIPE.connect]);
    expect(SECURITY_HEADERS.socketHosts).toEqual(["hunchess.com", "www.hunchess.com"]);
    expect(directive(csp, "frame-src")).toEqual(["'self'", "https://challenges.cloudflare.com", ...STRIPE.frame]);
    expect(directive(csp, "img-src")).toEqual(["'self'", "data:", "blob:", "https://*.stripe.com"]);
    expect(directive(csp, "frame-ancestors")).toEqual(["'self'"]);
    // (No hash with nothing to hash: an empty list stays empty, never a stray quote.)
    expect(directive(csp, "script-src")).toEqual(["'self'", "'wasm-unsafe-eval'", "https://challenges.cloudflare.com", ...STRIPE.script]);
  });

  it("paying (Apple Pay, Google Pay) is for the app's page and Stripe's frames in it alone; every other power stays off there too", () => {
    const [base, app] = [BASE_HEADERS["permissions-policy"]!, appHeaders([])["permissions-policy"]!];
    expect(app).toBe(base.replace("payment=()", 'payment=(self "https://js.stripe.com" "https://checkout.stripe.com")'));
    expect(app).not.toBe(base);
  });

  it("the inline scripts of a page are found as the browser hashes them, and a script with a src isn't one", () => {
    const html = `<head><script>a()</script><script type="module" crossorigin src="/assets/x.js"></script>
<SCRIPT>
  b();
</SCRIPT></head><body><script src=/y.js></script><script>c()</script ><script data-src="/z.js">d()</script></body>`;
    expect(inlineScripts(html)).toEqual(["a()", "\n  b();\n", "c()", "d()"]);
  });

  it("the real page's inline scripts are three, each hashed into the built policy", () => {
    // (The source page: the build hashes the built one, which keeps each inline script's text as it is.)
    const page = readFileSync(new URL("../../app/index.html", import.meta.url), "utf8");
    const scripts = inlineScripts(page);
    expect(scripts).toHaveLength(3);
    const hashes = scripts.map((s) => createHash("sha256").update(s, "utf8").digest("base64"));
    const file = headersFile(hashes);
    for (const h of hashes) expect(file).toContain(`'sha256-${h}'`);
  });

  it("the _headers file: one rule for every path, each header on its own indented line", () => {
    const lines = headersFile(["abc="]).split("\n");
    expect(lines[0]).toMatch(/^# /);
    expect(lines[1]).toBe("/*");
    const rules = lines.slice(2).filter(Boolean);
    expect(rules.every((l) => /^ {2}[a-z-]+: \S/.test(l))).toBe(true);
    expect(rules.map((l) => l.trim().split(":")[0])).toEqual([...Object.keys(BASE_HEADERS), "content-security-policy", "x-frame-options"]);
    expect(rules).toContain("  x-frame-options: SAMEORIGIN");
  });

  it("a Worker answer gets the base headers, the API's policy and no framing", () => {
    const res = secured(new Response("{}", { headers: { "content-type": "application/json" } }));
    for (const [k, v] of Object.entries(BASE_HEADERS)) expect(res.headers.get(k)).toBe(v);
    expect(res.headers.get("content-security-policy")).toBe(API_CSP);
    expect(directive(API_CSP, "default-src")).toEqual(["'none'"]);
    expect(directive(API_CSP, "frame-ancestors")).toEqual(["'none'"]);
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("content-type")).toBe("application/json");
  });

  it("an admin page keeps its own policy (its nonce) and framing, and nothing is set twice", async () => {
    const own = adminCsp("n0nce");
    const res = secured(new Response("<p>hi</p>", { status: 200, headers: { "content-type": "text/html", "content-security-policy": own, "x-frame-options": "DENY", "x-content-type-options": "nosniff" } }));
    expect(res.headers.get("content-security-policy")).toBe(own);
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    // (Headers.get joins repeats with ", ": one value means one header.)
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect([...res.headers.keys()].filter((k) => k === "content-security-policy")).toHaveLength(1);
    expect(await res.text()).toBe("<p>hi</p>");
  });

  it("a redirect (immutable headers) and an error keep their status, body and own headers", async () => {
    const r = secured(Response.redirect("https://example.test/admin/ops", 303));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://example.test/admin/ops");
    expect(r.headers.get("strict-transport-security")).toBe(BASE_HEADERS["strict-transport-security"]);
    const e = secured(new Response(JSON.stringify({ message: "x" }), { status: 429, headers: { "retry-after": "3", "set-cookie": "a=1" } }));
    expect(e.status).toBe(429);
    expect(e.headers.get("retry-after")).toBe("3");
    expect(e.headers.getSetCookie()).toEqual(["a=1"]);
    expect(await e.json()).toEqual({ message: "x" });
  });

  it("the app's file the Worker hands on (ASSETS) keeps the build's policy and framing", () => {
    const app = appCsp(["abc="]);
    const res = secured(new Response("<html>", { headers: { "content-security-policy": app, "x-frame-options": "SAMEORIGIN" } }));
    expect(res.headers.get("content-security-policy")).toBe(app);
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
  });
});

/**
 * An app page never leaves the Worker under the API's policy, which would blank it (Dec 17, the outside review of #1451): `appFile` sets
 * the app's headers on a page the Worker hands on, whether or not Cloudflare applied `dist/_headers` to it.
 */
describe("an app page the Worker hands on", () => {
  const get = (path: string, headers: Record<string, string> = {}, method = "GET") => new Request(`https://hunchess.test${path}`, { method, headers });

  it("one hashing for the build and the Worker: sha256 of each inline script's UTF-8 text, base64", async () => {
    const hashes = await scriptHashes(PAGE);
    expect(hashes).toHaveLength(3);
    // (Node's own hashing, as the build did it before: the same hashes.)
    expect(hashes).toEqual(inlineScripts(PAGE).map((s) => createHash("sha256").update(s, "utf8").digest("base64")));
    expect(await scriptHashes("<script>const é = '♞';</script><script src=/x.js></script>")).toEqual([createHash("sha256").update("const é = '♞';", "utf8").digest("base64")]);
    expect(await scriptHashes("<p>no script</p>")).toEqual([]);
  });

  it("a page that arrives with no policy at all leaves with the app's, its own scripts hashed, and its body, type and ETag as they were", async () => {
    const res = await appFile(assets(), get("/admin/nothing-here"));
    const want = appHeaders(await scriptHashes(PAGE));
    for (const [k, v] of Object.entries(want)) expect(res.headers.get(k)).toBe(v);
    expect(res.headers.get("content-security-policy")).not.toBe(API_CSP);
    expect(directive(res.headers.get("content-security-policy")!, "script-src")!.filter((s) => s.startsWith("'sha256-"))).toHaveLength(3);
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("etag")).toBe(PAGE_ETAG);
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
    expect(await res.text()).toBe(PAGE);
  });

  it("the same headers whatever it arrived with: the build's, or a policy that isn't the app's", async () => {
    const want = appHeaders(await scriptHashes(PAGE));
    const built = await appFile(assets(appHeaders(await scriptHashes(PAGE))), get("/admin/nothing-here"));
    const wrong = await appFile(assets({ "content-security-policy": API_CSP, "x-frame-options": "DENY", "content-length": "5" }), get("/admin/nothing-here"));
    for (const res of [built, wrong]) {
      for (const [k, v] of Object.entries(want)) expect(res.headers.get(k)).toBe(v);
      expect([...res.headers.keys()].filter((k) => k === "content-security-policy")).toHaveLength(1);
      // (No length of the old body's: the page's own goes out.)
      expect(res.headers.get("content-length")).toBeNull();
      expect(await res.text()).toBe(PAGE);
    }
  });

  it("the browser's conditions never reach the asset server, so the answer is the page and its policy, never a bodiless 304", async () => {
    const seen: Request[] = [];
    const files = assets({}, seen);
    // (The stand-in does answer 304 to a matching If-None-Match, as Cloudflare's does.)
    expect((await files.fetch(get("/admin/nothing-here", { "if-none-match": PAGE_ETAG }))).status).toBe(304);
    const res = await appFile(files, get("/admin/nothing-here", { "if-none-match": PAGE_ETAG, "if-modified-since": "Thu, 17 Dec 2026 10:00:00 GMT", cookie: "a=1", "sec-fetch-mode": "navigate" }));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(PAGE);
    expect(res.headers.get("content-security-policy")).toBe(appCsp(await scriptHashes(PAGE)));
    const asked = seen.at(-1)!;
    expect(asked.headers.get("if-none-match")).toBeNull();
    expect(asked.headers.get("if-modified-since")).toBeNull();
    // (The rest of the request goes on as it came.)
    expect(asked.url).toBe("https://hunchess.test/admin/nothing-here");
    expect(asked.headers.get("cookie")).toBe("a=1");
    expect(asked.headers.get("sec-fetch-mode")).toBe("navigate");
  });

  it("an answer with no body (a HEAD's, a 304 all the same) and a file that isn't a page: the app's policy with nothing to hash, never the API's", async () => {
    const head = await appFile(assets(), get("/admin/nothing-here", {}, "HEAD"));
    expect(head.status).toBe(200);
    expect(head.body).toBeNull();
    expect(head.headers.get("content-security-policy")).toBe(appCsp([]));
    const kept = await appFile({ fetch: async () => new Response(null, { status: 304, headers: { "content-type": "text/html; charset=utf-8", etag: PAGE_ETAG } }) }, get("/admin/nothing-here"));
    expect(kept.status).toBe(304);
    expect(kept.headers.get("content-security-policy")).toBe(appCsp([]));
    const file = await appFile({ fetch: async () => new Response('{"a":1}', { headers: { "content-type": "application/json", "content-length": "7" } }) }, get("/admin/data.json"));
    expect(file.headers.get("content-security-policy")).toBe(appCsp([]));
    expect(file.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(file.headers.get("content-length")).toBe("7");
    expect(await file.text()).toBe('{"a":1}');
    // (A request with a body goes on whole.)
    let body = "";
    const posted = await appFile({ fetch: async (r) => ((body = await r.text()), new Response("Method Not Allowed", { status: 405 })) }, new Request("https://hunchess.test/admin/nothing-here", { method: "POST", body: "x=1" }));
    expect(posted.status).toBe(405);
    expect(body).toBe("x=1");
    expect(posted.headers.get("content-security-policy")).toBe(appCsp([]));
  });
});

/**
 * The same through the Worker's own `fetch` (index.ts), with the asset server sending no security header at all: the worst production
 * could do. Every path under /admin/ that isn't an admin page is the app's page, and it never carries the API's policy.
 */
describe("the Worker: no page under the API's policy", () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  const ask = (env: object, path: string, headers: Record<string, string> = {}) =>
    worker.fetch(new Request(`https://hunchess.test${path}`, { headers: { "cf-connecting-ip": `10.9.0.${++ip}`, ...headers } }), env as never, ctx);
  /** Paths the Worker runs first for (wrangler.jsonc: /admin/*) that are not one of its admin pages: each is the app's page. */
  const APP_PATHS = [
    "/admin/",
    "/admin/nothing-here",
    "/admin/sizes",
    "/admin/index.html",
    "/admin/fairplayx",
    "/admin/ops-old",
    "/admin/payment",
    "/admin/eventsx/1",
    "/admin/OPS",
    "/admin//ops",
    "/admin/a/b/c",
    "/admin/ops.html",
    "/admin/%6Fps",
    "/admin/nothing-here?x=1",
  ];

  it("every /admin/ path that isn't an admin page: the app's page under the app's policy, with or without the build's headers on it", async () => {
    const want = appHeaders(await scriptHashes(PAGE));
    for (const extra of [{}, appHeaders(["0ld="])]) {
      for (const path of APP_PATHS) {
        const res = await ask({ ASSETS: assets(extra) }, path);
        expect(res.status, path).toBe(200);
        expect(res.headers.get("content-type"), path).toBe("text/html; charset=utf-8");
        expect(res.headers.get("content-security-policy"), path).toBe(want["content-security-policy"]);
        expect(res.headers.get("content-security-policy"), path).not.toContain("default-src 'none'");
        expect(res.headers.get("x-frame-options"), path).toBe("SAMEORIGIN");
        for (const [k, v] of Object.entries(BASE_HEADERS)) expect(res.headers.get(k), path).toBe(v);
        expect([...res.headers.keys()].filter((k) => k === "content-security-policy"), path).toHaveLength(1);
        expect(await res.text(), path).toBe(PAGE);
      }
    }
  });

  it("a page the browser kept and asks about again (If-None-Match): the page and its policy again, never a 304 under another policy", async () => {
    const res = await ask({ ASSETS: assets() }, "/admin/nothing-here", { "if-none-match": PAGE_ETAG });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toBe(appCsp(await scriptHashes(PAGE)));
    expect(await res.text()).toBe(PAGE);
  });

  it("the Worker's own admin pages: an admin's page under its nonce policy, anyone else's answer not a page; the API's answers keep the API's policy", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const admin = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Eric")).user, "email", "eric@example.com", {}, Date.now());
    const token = await createSession(sql, admin.id, Date.now());
    const env = { DB: d1, ASSETS: assets(), ADMIN_EMAILS: "eric@example.com" };
    for (const path of ["/admin/ops", "/admin/fairplay", "/admin/payments", "/admin/events"]) {
      const page = await ask(env, path, { cookie: `hc_session=${token}` });
      expect(page.status, path).toBe(200);
      expect(page.headers.get("content-type"), path).toContain("text/html");
      const csp = page.headers.get("content-security-policy")!;
      expect(csp, path).not.toBe(API_CSP);
      expect(directive(csp, "script-src")!.some((s) => /^'nonce-.+'$/.test(s)), path).toBe(true);
      expect(page.headers.get("x-frame-options"), path).toBe("DENY");
      // (Signed out: no page of the Worker's, so nothing a policy could blank.)
      const out = await ask(env, path);
      expect(out.headers.get("content-type") ?? "", path).not.toContain("text/html");
    }
    const api = await ask(env, "/api/status");
    expect(api.headers.get("content-type")).toBe("application/json");
    expect(api.headers.get("content-security-policy")).toBe(API_CSP);
    expect(api.headers.get("x-frame-options")).toBe("DENY");
  });
});
