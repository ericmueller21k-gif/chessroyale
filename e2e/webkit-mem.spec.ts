import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { devices, expect, test, webkit } from "@playwright/test";
/** What pages weigh in WebKit, one after another in one tab, and whether one crashes. By hand only. */
const OUT = process.env.SHOTS || "webkit-shots";
mkdirSync(OUT, { recursive: true });
const mb = () => execSync("ps -eo rss,args").toString().split("\n").filter((l) => /WebProcess|WebKitGPU|GPUProcess/.test(l) && !/ps -eo/.test(l)).map((l) => Math.round(parseInt(l) / 1024));
const PATHS: Record<string, string[]> = {
  town: ["/town?sky=night", "/town?sky=day", "/town?sky=night", "/town?sky=dusk", "/town?sky=night", "/town?sky=day"],
  rooms: ["/", "/dungeon-tokens", "/", "/dungeon-tokens", "/town?sky=night", "/"],
  boards: ["/?scene=boss-win", "/?scene=squads", "/?scene=home", "/?scene=crowd", "/?scene=locker", "/?scene=trade", "/?scene=home"],
  resize: ["/"],
};
for (const [name, paths] of Object.entries(PATHS)) test(`memory: ${name} @mem`, async () => {
  test.setTimeout(170_000);
  const b = await webkit.launch({ env: { ...process.env, DEBUG: "" } });
  const ctx = await b.newContext({ ...devices["iPhone 13"], baseURL: test.info().project.use.baseURL, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const log: string[] = [];
  let crashed = "";
  page.on("crash", () => { crashed ||= log.at(-1) ?? "first"; log.push("CRASH"); });
  for (const p of paths) {
    log.push(p);
    try { await page.goto(p); for (let i = 0; i < 4; i++) { await page.waitForTimeout(2500); log.push(`  ${mb().join("+")} MB`); } } catch (e) { log.push(String(e).slice(0, 160)); break; }
  }
  if (name === "resize") for (const w of [390, 768, 835, 988, 1100, 1366, 1920, 835, 988, 390]) {
    try { await page.setViewportSize({ width: w, height: 800 }); await page.reload(); await page.waitForTimeout(1500); log.push(`${w}: ${mb().join("+")} MB`); } catch (e) { log.push(`${w}: ${String(e).slice(0, 160)}`); break; }
  }
  writeFileSync(`${OUT}/mem-${name}.txt`, log.join("\n"));
  console.log(name, log.join("\n"));
  await b.close();
  expect(crashed).toBe("");
});
