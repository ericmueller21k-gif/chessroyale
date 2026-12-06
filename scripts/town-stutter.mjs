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
// `profile=1`: V8's sampling CPU profiler over the walk: self time by function, ms a frame (in `allocTop`'s place).
const PROFILE = arg("profile", "") === "1";
// Along the street in front of Folio's Folded House (the camera's focus on it is about (26.5, 14.5): `__townGlide("folio")`) and back.
const ROUTE = JSON.parse(arg("route", "[[16,16],[36,16]]"));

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
  // `css=...`: a style sheet added (to try a change without a build).
  if (arg("css", "")) await page.addStyleTag({ content: arg("css", "") });
  // `heading=D`: the camera held facing D degrees from north (90: along the street, as walking it by the keys turns it).
  if (arg("heading", "") !== "") await page.evaluate((d) => window.__townHeading?.(d), Number(arg("heading", "0")));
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
  if (PROFILE) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
    await cdp.send("Profiler.start");
  }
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
  let jsMsPerFrame = null;
  if (PROFILE) {
    // Self time by function (ms a frame), the top 30.
    const { profile } = await cdp.send("Profiler.stop");
    const self = new Map();
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const dt = profile.timeDeltas;
    for (let i = 0; i < profile.samples.length; i++) {
      const n = byId.get(profile.samples[i]);
      const f = n.callFrame;
      const k = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}`;
      self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0) / 1000);
    }
    const frames = Math.max(1, (await page.evaluate(() => window.__ts?.length ?? 1)) - 1);
    // (Our JS alone: the self time of every function in the app's own files, ms a frame; the GPU's waits and the browser's natives left out.)
    let js = 0;
    for (let i = 0; i < profile.samples.length; i++) if (byId.get(profile.samples[i]).callFrame.url.includes("/assets/")) js += (dt[i] ?? 0) / 1000;
    jsMsPerFrame = Math.round((js / frames) * 100) / 100;
    allocTop =[...self].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, ms]) => `${(ms / frames).toFixed(2)} ms/frame  ${k}`);
  }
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
  // Our own time a frame (the recorded parts, outside left out): its tail, and the part that made each of the slowest frames slow.
  const raw = await page.evaluate(() => window.__townReport?.(true)?.raw ?? null).catch(() => null);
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
  let oursTail = null;
  if (raw) {
    const SHORT = ["Logic", "Camera", "Sky", "Ground", "Placing", "Buildings", "Props", "Bosses", "You", "Others", "Lights", "Labels", "Submit", "Chips", "Minimap", "Painting", "Sight", "Uploads", "Outside"];
    const NP = SHORT.length;
    const n = raw.total.length;
    const rows = [];
    for (let i = 0; i < n; i++) {
      let s = 0;
      let top = 0;
      for (let k = 0; k < NP - 1; k++) {
        const v = raw.part[i * NP + k];
        s += v;
        if (v > raw.part[i * NP + top]) top = k;
      }
      rows.push({ s, top: SHORT[top], topMs: raw.part[i * NP + top] });
    }
    const s = rows.map((x) => x.s);
    oursTail = {
      p50: r1(pct(s, 0.5)), p90: r1(pct(s, 0.9)), p99: r1(pct(s, 0.99)), max: r1(Math.max(...s)),
      worst: [...rows].sort((a, b) => b.s - a.s).slice(0, 8).map((x) => `${r1(x.s)} (${x.top} ${r1(x.topMs)})`).join(", "),
    };
  }
  // (Round 3) The browser's own work on the page's main thread, ms a frame (the thread with the most animation frames): style, Layerize
  // (and its `UpdateLayer` count), prepaint + paint + layout; and the whole main thread a frame (every task between two frames' starts).
  const fired = new Map();
  for (const e of chunks) if (e.name === "FireAnimationFrame") fired.set(`${e.pid}:${e.tid}`, (fired.get(`${e.pid}:${e.tid}`) ?? 0) + 1);
  const mainKey = [...fired].sort((a, b) => b[1] - a[1])[0]?.[0];
  let browserWork = null;
  if (mainKey) {
    const on = chunks.filter((e) => `${e.pid}:${e.tid}` === mainKey);
    // (A frame's start: `BeginMainThreadFrame` in the headless shell, `WidgetBase::WillBeginMainFrame` in the full browser.)
    let starts = on.filter((e) => e.name === "BeginMainThreadFrame").map((e) => e.ts);
    if (starts.length < 3) starts = on.filter((e) => e.name === "WidgetBase::WillBeginMainFrame").map((e) => e.ts);
    starts.sort((a, b) => a - b);
    const nf = Math.max(1, starts.length - 1);
    const sum = (names) => on.filter((e) => e.ph === "X" && names.includes(e.name)).reduce((s, e) => s + (e.dur ?? 0) / 1000, 0) / nf;
    const busy = new Array(nf).fill(0);
    for (const e of on) {
      // (The commit left out: headless, it reads the WebGL canvas back each frame, tens of ms in software, a real GPU's job.)
      const sign = e.name === "RunTask" ? 1 : e.name === "Commit" ? -1 : 0;
      if (e.ph !== "X" || !sign || e.ts < starts[0] || e.ts >= starts[nf]) continue;
      let lo = 0, hi = nf - 1;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (starts[m] <= e.ts) lo = m;
        else hi = m - 1;
      }
      busy[lo] += (sign * (e.dur ?? 0)) / 1000;
    }
    const r2 = (x) => Math.round(x * 100) / 100;
    browserWork = {
      frames: nf,
      style: r2(sum(["UpdateLayoutTree"])),
      layerize: r2(sum(["Layerize"])),
      updateLayers: r1(on.filter((e) => e.name === "UpdateLayer").length / nf),
      paint: r2(sum(["PrePaint", "Paint", "Layout"])),
      commit: r2(sum(["Commit"])),
      mainP50: r1(pct(busy, 0.5)), mainP90: r1(pct(busy, 0.9)), mainP99: r1(pct(busy, 0.99)),
    };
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
    jsMsPerFrame,
    heapNetMB: r1((heap1 - heap0) / 1048576),
    gc: { ...gc, minorMs: r1(gc.minorMs), majorMs: r1(gc.majorMs), worstMs: r1(gc.worstMs), freedMB: r1(gc.freedMB) },
    longTasks: long.sort((a, b) => b - a).slice(0, 10),
    oursTail,
    browserWork,
    report: sum,
    allocTop,
  };
}

// `chrome=full`: Playwright's full Chromium (new headless: the compositor's layers as a real browser has them) instead of the headless
// shell; `chrome=PATH` any other build. (The shell repaints the WebGL canvas through the main thread each frame: a Layerize every frame.)
const CHROME = arg("chrome", process.env.PW_CHROMIUM ?? "");
const browser = await chromium.launch(CHROME === "full" ? { channel: "chromium" } : CHROME ? { executablePath: CHROME } : {});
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
