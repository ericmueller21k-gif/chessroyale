import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "@chessroyale/core";
import { adminCsp } from "../src/admin.ts";
import { API_CSP, BASE_HEADERS, appCsp, headersFile, inlineScripts, secured } from "../src/security-headers.ts";

/** One directive of a policy: its sources, or null when the policy hasn't it. */
const directive = (csp: string, name: string): string[] | null => {
  const d = csp.split(";").map((s) => s.trim().split(/\s+/)).find((p) => p[0] === name);
  return d ? d.slice(1) : null;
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
    expect(script.filter((s) => !s.startsWith("'"))).toEqual(["https://challenges.cloudflare.com"]);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(directive(csp, "default-src")).toEqual(["'self'"]);
    expect(directive(csp, "object-src")).toEqual(["'none'"]);
    expect(directive(csp, "base-uri")).toEqual(["'none'"]);
    expect(directive(csp, "worker-src")).toEqual(["'self'"]);
  });

  it("the app's sockets, frames and framing: its own (the production hosts named for Safari), Turnstile's, and only this site frames it", () => {
    const csp = appCsp([]);
    expect(directive(csp, "connect-src")).toEqual(["'self'", ...SECURITY_HEADERS.socketHosts.map((h) => `wss://${h}`), "https://challenges.cloudflare.com"]);
    expect(SECURITY_HEADERS.socketHosts).toEqual(["hunchess.com", "www.hunchess.com"]);
    expect(directive(csp, "frame-src")).toEqual(["'self'", "https://challenges.cloudflare.com"]);
    expect(directive(csp, "frame-ancestors")).toEqual(["'self'"]);
    // (No hash with nothing to hash: an empty list stays empty, never a stray quote.)
    expect(directive(csp, "script-src")).toEqual(["'self'", "'wasm-unsafe-eval'", "https://challenges.cloudflare.com"]);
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
