import { test } from "../../e2e/helpers.ts";
import { expect } from "@playwright/test";
import { execSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { tmpdir } from "node:os";
// Sign-up over https, as the site is (WebKit keeps no Secure cookie from http://localhost): a self-signed address in front of the test server.
test("sign up over https", async ({ browser }, info) => {
  const base = new URL(info.project.use.baseURL!); const d = mkdtempSync(tmpdir() + "/ob-"); const out: string[] = [];
  execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${d}/k -out ${d}/c -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost`, { stdio: "ignore" });
  const front = https.createServer({ key: readFileSync(d + "/k"), cert: readFileSync(d + "/c") }, (q, r) => { const h = { ...q.headers, host: base.host }; if (h.origin) h.origin = base.origin; delete h.referer; q.pipe(http.request({ host: base.hostname, port: base.port, path: q.url, method: q.method, headers: h }, (a) => { r.writeHead(a.statusCode!, a.headers); a.pipe(r); }).on("error", () => r.destroy())); });
  await new Promise<void>((ok) => front.listen(8943, ok)); const u = "https://localhost:8943";
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: "block", viewport: { width: 1366, height: 768 } }); const page = await ctx.newPage(); page.on("response", (r) => { if (/\/api\/(auth|signup|account)/.test(r.url())) out.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.route("**/api/auth/config", async (r) => { const real = (await (await r.fetch()).json()) as object; await r.fulfill({ json: { ...real, google: true, email: true, onlineNeedsSignIn: true } }); });
  const who = `Kim${Date.now().toString(36).slice(-6)}`; const me = () => page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => ({ signedIn: p.user?.signedIn ?? p.signedIn, name: p.user?.name ?? p.name })));
  await page.goto(u + "/"); await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByLabel(/Username/i).first().fill(who); await page.locator('input[type="password"]').first().fill("correct horse battery"); await page.getByRole("button", { name: "Play", exact: true }).click(); await page.waitForTimeout(3000);
  out.push("after " + JSON.stringify(await me()) + " as " + who); await page.goto(u + "/shop"); await page.waitForTimeout(1500); out.push("another page " + JSON.stringify(await me()) + " cookies " + (await ctx.cookies()).map((c) => c.name + (c.secure ? "(secure)" : "")).join(" "));
  const dir = `${process.env.OUT ?? "shots"}/${info.project.name}`; mkdirSync(dir, { recursive: true }); await page.screenshot({ path: dir + "/https-signed-in.png" });
  console.log(`HTTPS ${info.project.name}\n  ` + out.join("\n  ")); await ctx.close(); front.close();
});
