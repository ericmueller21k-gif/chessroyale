import { test } from "@playwright/test";
import { execSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
// Real Safari, by its own driver: the steps that crash Playwright's WebKit, and what the machine's crash reports say.
const sh = (c: string) => { try { return execSync(c, { encoding: "utf8", timeout: 60_000 }); } catch (e) { return String((e as any).stdout ?? e).slice(0, 400); } };
const reports = () => sh(`ls -t ~/Library/Logs/DiagnosticReports /Library/Logs/DiagnosticReports 2>/dev/null | grep -iE "webkit|webcontent|safari|playwright" | head -8`).trim();
test("safari", async ({}, info) => {
  test.setTimeout(360_000); const base = info.project.use.baseURL!; const out: string[] = []; const say = (s: string) => out.push(s);
  say(sh("sw_vers -productVersion; defaults read /Applications/Safari.app/Contents/Info CFBundleShortVersionString; system_profiler SPDisplaysDataType | grep -iE 'chip|vendor|metal|type'").replace(/\s+/g, " ")); say("reports before: " + reports().replace(/\n/g, " "));
  const d = spawn("safaridriver", ["-p", "4455"], { stdio: "ignore" }); const J = async (m: string, p: string, b?: unknown) => { const r = await fetch("http://localhost:4455" + p, { method: m, ...(b ? { body: JSON.stringify(b), headers: { "content-type": "application/json" } } : {}) }); const v = ((await r.json()) as any).value; if (v?.error) throw new Error(`${v.error}: ${v.message}`); return v; };
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms)); await nap(2500);
  try {
    const s = "/session/" + (await J("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari" } } })).sessionId;
    const js = (script: string) => J("POST", `${s}/execute/sync`, { script, args: [] });
    const what = () => js(`return location.pathname + " len " + history.length + " state " + JSON.stringify(history.state) + " nav " + performance.getEntriesByType("navigation")[0].type + " h1 " + (document.querySelector("h1,h2")||{}).textContent + " mark " + sessionStorage.getItem("loads")`);
    for (let i = 0; i < 3; i++) {
      await J("POST", `${s}/url`, { url: base + "/?nolanding" }); await nap(2500);
      const n = await js(`const b=[...document.querySelectorAll("button,a")].find(e=>e.textContent.trim()==="Handbook"); if(b) b.click(); return !!b`); await nap(700); say(`${i} clicked ${n} ${await what()}`);
      await js("history.back()"); await nap(700); await js("history.forward()"); await nap(900); say(`${i} forward ${await what()}`);
      await J("POST", `${s}/refresh`, {}); await nap(2500); say(`${i} reloaded ${await what()}`); await js("history.back()"); await nap(1200); say(`${i} back ${await what()}`);
    }
    await J("POST", `${s}/url`, { url: base + "/settings?nolanding" }); await nap(3000); say("menus " + await js(`return JSON.stringify([location.pathname, ...[...document.querySelectorAll("select")].map(e=>{const r=e.getBoundingClientRect(); return [Math.round(r.width),Math.round(r.height),getComputedStyle(e).appearance]})])`));
    mkdirSync((process.env.OUT ?? "shots") + "/safari", { recursive: true }); writeFileSync((process.env.OUT ?? "shots") + "/safari/settings.png", Buffer.from(await J("GET", `${s}/screenshot`), "base64"));
    await J("DELETE", s);
  } catch (e) { say("THROWN " + (e as Error).message); }
  d.kill(); await nap(4000); say("reports after: " + reports().replace(/\n/g, " "));
  const f = sh(`ls -t ~/Library/Logs/DiagnosticReports/*WebContent*.ips ~/Library/Logs/DiagnosticReports/*WebKit*.ips 2>/dev/null | head -1`).trim();
  if (f) { const raw = sh(`cat "${f}"`); try { const j = JSON.parse(raw.slice(raw.indexOf("\n") + 1)); const t = j.threads[j.faultingThread]; say(`${f} ${JSON.stringify(j.exception)} ${JSON.stringify(j.asi ?? j.termination)}\n    ` + t.frames.slice(0, 24).map((x: any) => `${j.usedImages[x.imageIndex]?.name} ${x.symbol ?? x.imageOffset}`).join("\n    ")); } catch (e) { say(raw.slice(0, 1500)); } }
  console.log("SAFARI\n  " + out.join("\n  "));
});
