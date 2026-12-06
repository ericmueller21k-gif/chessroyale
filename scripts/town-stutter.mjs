// The town's stutter on a laptop on battery (Dec 6, notes/briefs/town-stutter.md on claude/director-notes): Eric's walk past Folio's
// Folded House at his window's size (1360 x 948, ratio 1), the CPU slowed as a battery's clocks (`rate`), with `?report` on.
// Per run: every frame's time (rAF), fps median / 5th / 1st percentile, % over 20 and 33 ms, the JS heap allocated per second (from the
// trace's GC events: what each collection freed plus the heap's net growth), the GCs (count, total and worst ms) and the long tasks;
// then the frame report's rows (`__townReport()`). `trace=FILE` keeps the raw trace.
//
//   npm run build && npx wrangler dev --port 8790 --var TEST_SWITCHES:1 --var ENGINE_OFF:1 --enable-containers=false
//   node scripts/town-stutter.mjs [base=http://localhost:8790] [rates=1,2,3] [secs=15] [runs=1] [out=FILE.json] [trace=FILE]
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const RATES = arg("rates", "1,2,3").split(",").map(Number);
const SECS = Number(arg("secs", "15"));
const RUNS = Number(arg("runs", "1"));
const OUT = arg("out", "");
const TRACE = arg("trace", "");
// `alloc=1`: V8's sampling heap profiler over the walk: the top allocating functions (best on an unminified build).
const ALLOC = arg("alloc", "") === "1";
// Along the street in front of Folio's Folded House (its box 25..28 x 17..19, facing south) and back.
const ROUTE = [[18, 21], [34, 21]];

const pct = (a, q) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN;
};
const r1 = (x) => Math.round(x * 10) / 10;

async function run(browser, rate, traceFile) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 948 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
      localStorage.setItem("hunchess.quests.noPop", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/town?report=${SECS + 30}&sky=day`);
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 120_000 });
  const cdp = await ctx.newCDPSession(page);
  // Walk to the route's start at full speed, then settle.
  await page.evaluate((sq) => window.__townWalk?.(sq), ROUTE[0]);
  await page.waitForFunction(() => !window.__townYou?.()?.moving, null, { timeout: 60_000, polling: 200 });
  await page.waitForTimeout(2500);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  await page.waitForTimeout(1500);
  const chunks = [];
  cdp.on("Tracing.dataCollected", (e) => chunks.push(...e.value));
  const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
  await cdp.send("Tracing.start", {
    categories:
      "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-v8.gc,v8,blink.user_timing,gpu" +
      (arg("inval", "") === "1" ? ",disabled-by-default-devtools.timeline.invalidationTracking,disabled-by-default-devtools.timeline.stack" : ""),
    transferMode: "ReportEvents",
  });
  if (ALLOC) await cdp.send("HeapProfiler.startSampling", { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const heap0 = (await cdp.send("Runtime.getHeapUsage")).usedSize;
  const t0 = Date.now();
  await page.evaluate(({ route, secs }) => {
    const w = window;
    w.__ts = [];
    let i = 1;
    const stop = performance.now() + secs * 1000;
    const loop = (t) => {
      w.__ts.push(t);
      if (t < stop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    w.__walkIv = setInterval(() => {
      if (w.__townYou?.()?.moving) return;
      w.__townWalk?.(route[i++ % route.length]);
    }, 50);
  }, { route: ROUTE, secs: SECS });
  await page.waitForTimeout(SECS * 1000 + 300);
  const wall = (Date.now() - t0) / 1000;
  const heap1 = (await cdp.send("Runtime.getHeapUsage")).usedSize;
  let allocTop = null;
  if (ALLOC) {
    // Sampled allocations by the function that made them (self), with the stack's next two frames.
    const { profile } = await cdp.send("HeapProfiler.stopSampling");
    const by = new Map();
    const one = new Map();
    let total = 0;
    const walkNode = (n, stack) => {
      const f = n.callFrame;
      const here = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}`;
      const s = [here, ...stack].slice(0, 3).join(" < ");
      const self = n.selfSize ?? 0;
      if (self) {
        by.set(s, (by.get(s) ?? 0) + self);
        one.set(here, (one.get(here) ?? 0) + self);
        total += self;
      }
      for (const c of n.children ?? []) walkNode(c, [here, ...stack]);
    };
    walkNode(profile.head, []);
    const secs = (Date.now() - t0) / 1000;
    const fmt = ([k, v]) => `${(v / 1048576 / secs).toFixed(2)} MB/s  ${k}`;
    allocTop = [
      `sampled total ${(total / 1048576 / secs).toFixed(2)} MB/s`,
      "-- by function --",
      ...[...one].sort((a, b) => b[1] - a[1]).slice(0, 30).map(fmt),
      "-- by stack --",
      ...[...by].sort((a, b) => b[1] - a[1]).slice(0, 40).map(fmt),
    ];
  }
  await cdp.send("Tracing.end");
  await done;
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const ts = await page.evaluate(() => {
    clearInterval(window.__walkIv);
    return window.__ts;
  });
  // Press Done on the report's pill, then read it.
  const rep = await page.evaluate(async () => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === "Done");
    b?.click();
    await new Promise((r) => setTimeout(r, 500));
    return window.__townReport?.() ?? null;
  });
  await ctx.close();
  if (traceFile) writeFileSync(traceFile, JSON.stringify(chunks));
  const dts = ts.slice(1).map((t, i) => t - ts[i]);
  // GCs: V8's MinorGC / MajorGC (devtools.timeline) carry the heap before and after.
  const gc = { minor: 0, major: 0, minorMs: 0, majorMs: 0, worstMs: 0, freedMB: 0 };
  const long = [];
  for (const e of chunks) {
    if (e.ph !== "X") continue;
    const ms = (e.dur ?? 0) / 1000;
    if (e.name === "MinorGC" || e.name === "MajorGC") {
      const k = e.name === "MinorGC" ? "minor" : "major";
      gc[k]++;
      gc[`${k}Ms`] += ms;
      gc.worstMs = Math.max(gc.worstMs, ms);
      const a = e.args?.usedHeapSizeBefore, b = e.args?.usedHeapSizeAfter;
      if (a != null && b != null) gc.freedMB += (a - b) / 1048576;
    }
    if (e.name === "RunTask" && ms > 16) long.push(r1(ms));
  }
  const allocMBs = (gc.freedMB + (heap1 - heap0) / 1048576) / wall;
  const fps = dts.map((d) => 1000 / d);
  const sum = rep?.summary ?? null;
  return {
    rate,
    frames: dts.length,
    fpsMed: r1(pct(fps, 0.5)),
    fps5: r1(pct(fps, 0.05)),
    fps1: r1(pct(fps, 0.01)),
    over20: r1((100 * dts.filter((d) => d > 20).length) / dts.length),
    over33: r1((100 * dts.filter((d) => d > 33).length) / dts.length),
    worstMs: r1(Math.max(...dts)),
    allocMBs: Math.round(allocMBs * 100) / 100,
    heapNetMB: r1((heap1 - heap0) / 1048576),
    gc: { ...gc, minorMs: r1(gc.minorMs), majorMs: r1(gc.majorMs), worstMs: r1(gc.worstMs), freedMB: r1(gc.freedMB) },
    longTasks: long.sort((a, b) => b - a).slice(0, 10),
    report: sum,
    allocTop,
  };
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const results = [];
for (let k = 0; k < RUNS; k++)
  for (const rate of RATES) {
    const res = await run(browser, rate, TRACE && k === 0 ? TRACE.replace(/(\.json)?$/, `-r${rate}.json`) : "");
    const { report, allocTop, ...short } = res;
    console.log(JSON.stringify(short));
    results.push(res);
  }
await browser.close();
if (OUT) writeFileSync(OUT, JSON.stringify(results, null, 1));
