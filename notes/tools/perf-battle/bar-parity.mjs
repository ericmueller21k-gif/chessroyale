// The move clock's bar in two builds: its length against the clock over 4 s, its color, and a still at 40 s left.
//   node .perf-tmp/bar-parity.mjs <dist> <label> <outdir>
import { chromium, devices } from "@playwright/test";
import { preview } from "vite";
import { resolve } from "node:path";
const [dist, label, out] = process.argv.slice(2);
const server = await preview({ root: "packages/app", configFile: "packages/app/vite.config.ts", preview: { port: 5300 + Math.floor(Math.random() * 200), strictPort: false }, logLevel: "error", build: { outDir: resolve(dist) } });
const url = server.resolvedUrls.local[0];
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const p = await b.newPage({ ...devices["iPhone 13"] });
await p.addInitScript(() => { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); });
await p.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: false, google: false, email: false, testSwitches: true } }));
await p.goto(url + "bosses?debug&clock=60&nolanding&boss=gingerbread");
await p.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: /Gingerbread|Ginger/ }).first().click();
await p.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120000 });
const deadline = await p.evaluate(() => window.match.phase.deadline);
const rows = [];
for (let i = 0; i < 20; i++) {
  rows.push(await p.evaluate(() => new Promise((res) => requestAnimationFrame(() => { const bar = document.querySelector(".timer-bar:not(.below)"); const f = bar.firstElementChild; const rb = bar.getBoundingClientRect(), rf = f.getBoundingClientRect(); res({ t: Date.now(), ratio: rf.width / rb.width, mid: (rf.left + rf.width / 2) - (rb.left + rb.width / 2), color: getComputedStyle(f).backgroundColor }); }))));
  await p.waitForTimeout(200);
}
// Fit ratio = a + s t: the bar's zero (its deadline) and its total, and the scatter around the line.
const n = rows.length, mt = rows.reduce((s, r) => s + r.t, 0) / n, mr = rows.reduce((s, r) => s + r.ratio, 0) / n;
const s = rows.reduce((x, r) => x + (r.t - mt) * (r.ratio - mr), 0) / rows.reduce((x, r) => x + (r.t - mt) ** 2, 0);
const zero = mt - mr / s;
const resid = Math.max(...rows.map((r) => Math.abs(r.ratio - (mr + s * (r.t - mt)))));
console.log(`${label}: total ${(-1 / s / 1000).toFixed(2)} s, zero at deadline ${(zero - deadline).toFixed(0)} ms, scatter ±${(resid * 100).toFixed(3)}% of the bar, off-center ${Math.max(...rows.map((r) => Math.abs(r.mid))).toFixed(2)} px; colors ${rows[0].color} … ${rows.at(-1).color}`);
await p.waitForFunction(() => window.match.phase.deadline - Date.now() <= 50000, null, { timeout: 30000, polling: "raf" });
await p.screenshot({ path: `${out}/${label}-50s-left.png` });
const bar = await p.locator(".board-wrap").first().boundingBox();
await p.screenshot({ path: `${out}/${label}-bar-50s.png`, clip: { x: bar.x, y: bar.y - 10, width: bar.width, height: 16 } });
await b.close(); await server.close();
