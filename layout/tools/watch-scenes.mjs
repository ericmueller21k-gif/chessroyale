// Every scene (packages/app/src/scenes.ts), at the nine sizes, light and dark, from a running local server with the test switches on.
//   node scripts/screen-stills/watch-scenes.mjs <out> [--base http://localhost:8788] [--only id,id] [--theme light|dark] [--resize]
// --resize: opens each scene at one size, changes the window to the next one, and compares the boxes with a fresh open there.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import KEY from "../../packages/app/src/sizes/key-sizes.json" with { type: "json" };
const a = process.argv.slice(2), opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const OUT = a[0], BASE = opt("--base", "http://localhost:8788"), THEME = opt("--theme", "light");
const RESIZE = a.includes("--resize");
const src = readFileSync("packages/app/src/scenes.ts", "utf8");
let ids = [...src.matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
if (opt("--only")) ids = opt("--only").split(",");
const SIZES = [...KEY, { name: "eric laptop", width: 1536, height: 730, mobile: false }];
const idOf = (s) => `${s.name.replace(/ /g, "-")}-${s.width}x${s.height}`;
const only = opt("--sizes")?.split(",");
// The page's measuring code is shared with the stills tool.
const { watchMeasure } = await import("./watch-measure.ts");
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const ctxFor = async (s) => {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, colorScheme: THEME, deviceScaleFactor: 1, serviceWorkers: "block" });
  await ctx.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); } catch {} });
  return ctx;
};
const url = (id) => `${BASE}/?scene=${encodeURIComponent(id)}&theme=${THEME}`;
const go = async (page, id) => { await page.goto(url(id), { waitUntil: "load" }); await page.waitForTimeout(3000); };
const jobs = [];
const sizes = SIZES.filter((s) => !only || only.includes(idOf(s)));
if (!RESIZE) for (const id of ids) for (const s of sizes) jobs.push(async () => {
  const ctx = await ctxFor(s), page = await ctx.newPage();
  await go(page, id);
  const f = `${OUT}/${id}--${idOf(s)}`;
  await page.screenshot({ path: `${f}.png`, scale: "css" });
  writeFileSync(`${f}.json`, JSON.stringify({ screen: id, size: idOf(s), url: page.url(), page: await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight })), watch: await watchMeasure(page) }, null, 1));
  await ctx.close();
});
else {
  // (Same kind of device both ways: a computer's window dragged, a tablet turned.)
  const by = (n) => SIZES.find((s) => s.name === n);
  const PAIRS = [["desktop", "small window"], ["small window", "laptop"], ["laptop", "eric laptop"], ["eric laptop", "small window"], ["tablet", "tablet across"], ["tablet across", "tablet"]].map((p) => p.map(by));
  for (const id of ids) for (const [from, to] of PAIRS) jobs.push(async () => {
    const c1 = await ctxFor(from), p1 = await c1.newPage();
    await go(p1, id); await p1.setViewportSize({ width: to.width, height: to.height }); await p1.waitForTimeout(1500);
    const f = `${OUT}/${id}--${idOf(from)}--to--${idOf(to)}`;
    const m1 = await watchMeasure(p1); await p1.screenshot({ path: `${f}.png`, scale: "css" }); await c1.close();
    const c2 = await ctxFor(to), p2 = await c2.newPage(); await go(p2, id); await p2.waitForTimeout(1500);
    const m2 = await watchMeasure(p2); await p2.screenshot({ path: `${f}--fresh.png`, scale: "css" }); await c2.close();
    const diff = [];
    for (const k of new Set([...Object.keys(m1.parts ?? {}), ...Object.keys(m2.parts ?? {})])) {
      const x = m1.parts[k], y = m2.parts[k];
      if (!x || !y) { diff.push({ k, resized: x ?? null, fresh: y ?? null }); continue; }
      if (["x", "y", "w", "h"].some((d) => Math.abs(x[d] - y[d]) > 3)) diff.push({ k, resized: x, fresh: y });
    }
    writeFileSync(`${f}.json`, JSON.stringify({ screen: id, from: idOf(from), to: idOf(to), diff }, null, 1));
  });
}
let n = 0, bad = 0;
await Promise.all(Array.from({ length: Number(opt("--workers", "3")) }, async () => {
  while (n < jobs.length) { const j = jobs[n++]; try { await j(); } catch (e) { bad++; console.log(String(e).slice(0, 200)); } }
}));
await browser.close();
console.log(`${jobs.length} done, ${bad} failed`);
