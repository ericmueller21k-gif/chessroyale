import { test } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
// Real Safari's pictures of the main screens, and where the page and what's under the screen's middle are.
test("safari pictures", async ({}, info) => {
  test.setTimeout(420_000); const base = info.project.use.baseURL!; const dir = (process.env.OUT ?? "shots") + "/safari"; mkdirSync(dir, { recursive: true });
  const d = spawn("safaridriver", ["-p", "4456"], { stdio: "ignore" }); const J = async (m: string, p: string, b?: unknown) => { const r = await fetch("http://localhost:4456" + p, { method: m, ...(b ? { body: JSON.stringify(b), headers: { "content-type": "application/json" } } : {}) }); const v = ((await r.json()) as any).value; if (v?.error) throw new Error(`${v.error}: ${v.message}`); return v; };
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms)); await nap(2500);
  try {
    const s = "/session/" + (await J("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari" } } })).sessionId; const js = (script: string) => J("POST", `${s}/execute/sync`, { script, args: [] });
    for (const [w, h] of [[1366, 860], [1024, 760]]) {
      await J("POST", `${s}/window/rect`, { x: 0, y: 25, width: w, height: h });
      for (const [n, path, ms] of [["settings", "/settings?nolanding", 3500], ["settings-landing-off", "/settings", 3500], ["home", "/?nolanding", 3000], ["shop", "/shop?nolanding", 3000], ["handbook", "/handbook", 2500], ["landing", "/", 3000], ["boss-win", "/?scene=boss-win", 4500], ["town", "/town?nolanding", 14000]] as const) {
        await J("POST", `${s}/url`, { url: base + path }); await nap(ms);
        const r = await js(`const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}; const se=document.scrollingElement; const el=document.elementFromPoint(innerWidth/2,innerHeight/2); return JSON.stringify({win:[innerWidth,innerHeight],vv:[visualViewport.width,visualViewport.height,visualViewport.offsetTop,visualViewport.scale],doc:[se.scrollTop,se.scrollHeight,scrollY],body:R(document.body),root:R(document.querySelector("#app")||document.body.firstElementChild),main:R(document.querySelector("main")),h1:R(document.querySelector("h1")),mid:el&&(el.tagName+"."+el.className).slice(0,60),font:document.fonts.status,vis:document.visibilityState})`);
        writeFileSync(`${dir}/${w}-${n}.png`, Buffer.from(await J("GET", `${s}/screenshot`), "base64")); await nap(600); writeFileSync(`${dir}/${w}-${n}-again.png`, Buffer.from(await J("GET", `${s}/screenshot`), "base64"));
        console.log(`SAFARI ${w} ${n} ${r}`);
      }
    }
    await J("DELETE", s);
  } catch (e) { console.log("SAFARI THROWN " + (e as Error).message); }
  d.kill();
});
