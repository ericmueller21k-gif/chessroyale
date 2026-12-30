import { test } from "@playwright/test";
import { execSync, spawn } from "node:child_process";
import http from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
// Real Safari's pictures of the main screens, and where the page and what's under the screen's middle are.
test("safari pictures", async ({}, info) => {
  test.setTimeout(420_000); const base = info.project.use.baseURL!; const dir = (process.env.OUT ?? "shots") + "/safari"; mkdirSync(dir, { recursive: true });
  const d = spawn("safaridriver", ["-p", "4456"], { stdio: "ignore" }); const J = async (m: string, p: string, b?: unknown) => { const r = await fetch("http://localhost:4456" + p, { method: m, ...(b ? { body: JSON.stringify(b), headers: { "content-type": "application/json" } } : {}) }); const v = ((await r.json()) as any).value; if (v?.error) throw new Error(`${v.error}: ${v.message}`); return v; };
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms)); await nap(2500);
  try {
    const s = "/session/" + (await J("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari" } } })).sessionId; const js = (script: string) => J("POST", `${s}/execute/sync`, { script, args: [] });
    const plain = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end(`<!doctype html><title>plain</title><body style="margin:40px;font:28px sans-serif;background:#ffe"><h1>Plain text, no app</h1><p>The quick brown fox</p><div style="width:200px;height:80px;background:teal"></div>` + (q.url === "/layers" ? `<p style="will-change:transform">A layer of its own</p><canvas id=c width=200 height=80></canvas><script>const x=c.getContext("2d");x.fillStyle="red";x.fillRect(0,0,100,80)</script>` : "")); }); await new Promise<void>((ok) => plain.listen(8951, ok));
    await J("POST", `${s}/window/rect`, { x: 0, y: 25, width: 1366, height: 860 });
    for (const [n, u, ms] of [["plain", "http://localhost:8951/", 2000], ["layers", "http://localhost:8951/layers", 2000], ["home", base + "/?nolanding", 4000], ["settings", base + "/settings?nolanding", 3500]] as const) {
      await J("POST", `${s}/url`, { url: u }); await nap(ms); writeFileSync(`${dir}/c-${n}.png`, Buffer.from(await J("GET", `${s}/screenshot`), "base64")); try { execSync(`screencapture -x "${dir}/c-${n}-screen.png" && sips -Z 1400 "${dir}/c-${n}-screen.png"`, { stdio: "ignore", timeout: 20_000 }); } catch (e) { console.log("SAFARI no screencapture " + String(e).slice(0, 100)); } console.log("SAFARI shot " + n);
    }
    plain.close();
    await J("DELETE", s);
  } catch (e) { console.log("SAFARI THROWN " + (e as Error).message); }
  d.kill();
});
