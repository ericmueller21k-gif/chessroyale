// The town's render pass (Dec 6, notes/briefs/town-render-pass.md on claude/director-notes): one walk of the town, measured.
// A slowed phone (Playwright's iPhone 13, CPU 4x) or a computer's window (1360 x 948 at 1x, CPU 2x), at day or night, walking the
// route of e2e/perf.spec.ts's "Chess Town" tests under `?report`: the frame report's parts (ms a frame), the frame rate's percentiles,
// the share of frames over 20 ms and the stalls outside our code. `trace=1`: one more run under a browser-wide Chrome trace for
// `traceSecs` of the walk: per frame, the GPU process's busy time (its main thread and Viz's), the renderer's Layerize / UpdateLayers /
// Paint / Commit and GC, and the compositor thread's busy time.
//
//   npm run build && npx wrangler dev --port 8790 --var TEST_SWITCHES:1 --var ENGINE_OFF:1 --enable-containers=false
//   node scripts/town-render-pass.mjs [base=http://localhost:8790] [device=phone|computer] [sky=day|night] [runs=3] [trace=1]
//     [traceSecs=15] [extra=&msaa=0] [out=file.json] [rate=N] [dpr=N] [load=1]
// `load=1` (Dec 8): the page slowed from its start, not only for the walk, and the longest tasks of the load (from the page opening to
// the town's first frame) reported: the loading card's freeze.
// Headless WebGL is software (SwiftShader): GPU-side costs show as the GPU process's time, not as a real GPU's.
import { chromium, devices } from "playwright";
import { writeFileSync } from "node:fs";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const DEV = arg("device", "phone");
const SKY = arg("sky", "day");
const RUNS = Number(arg("runs", "3"));
const TRACE = arg("trace", "") === "1";
const TRACE_SECS = Number(arg("traceSecs", "15"));
const EXTRA = arg("extra", "");
const OUT = arg("out", "");
const PHONE = DEV === "phone";
const RATE = Number(arg("rate", PHONE ? "4" : "2"));
// (`dpr=2`, Dec 6, the town engine: the window's device pixels a CSS pixel; a computer's 1 and the phone's own 3 unless given.)
const DPR = Number(arg("dpr", "0"));
const LOAD = arg("load", "") === "1";
const CTX = PHONE ? { ...devices["iPhone 13"], ...(DPR ? { deviceScaleFactor: DPR } : {}) } : { viewport: { width: 1360, height: 948 }, deviceScaleFactor: DPR || 1 };
// (e2e/perf.spec.ts's walk: the promenade, South Street, Seam Avenue, Fountain Street, the park; START is (22, 17).)
const ROUTE = [[22, 14], [50, 14], [53, 14], [53, 29], [34, 29], [25, 27], [22, 17]];
const P = { outside: 18 };
const NAMES = ["logic", "camera", "sky", "ground", "plan", "buildings", "props", "bosses", "you", "others", "lights", "labels", "submit", "chips", "minimap", "painting", "sight", "uploads", "stall", "wait"];

async function open(browser) {
  const ctx = await browser.newContext(CTX);
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
      localStorage.setItem("hunchess.quests.noPop", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
    } catch {}
    window.__long = [];
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([e.startTime, Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
    } catch {}
    // (When the town's loading card first showed: the load's own tasks are those from then, the app's start before it.)
    new MutationObserver((_, o) => {
      if (document.querySelector(".town-loading")) ((window.__cardAt = performance.now()), o.disconnect());
    }).observe(document, { childList: true, subtree: true });
  });
  const page = await ctx.newPage();
  if (LOAD) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: RATE });
  // (Opened at /town itself: from home's button the address becomes /town and `?sky` is lost, so the town would take the clock's sky.)
  await page.goto(`${BASE}/town?sky=${SKY}&report=300${EXTRA}`);
  const cdp = await ctx.newCDPSession(page);
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 180_000 });
  // (The load's longest tasks under the town's loading card, to the first frame: the longest three, ms; and the app's start's, before it.)
  [open.loadLong, open.bootLong] = await page.evaluate(() => [window.__long.filter((t) => t[0] >= (window.__cardAt ?? 0)), window.__long.filter((t) => t[0] < (window.__cardAt ?? 0))].map((l) => l.map((t) => t[1]).sort((a, b) => b - a).slice(0, 3)));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__townHush(true));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  await page.waitForTimeout(1500);
  return { ctx, page, cdp };
}

async function walk(page, onStart) {
  let first = true;
  for (const sq of ROUTE) {
    const ok = await page.evaluate((s) => window.__townWalk(s), sq);
    if (!ok) throw new Error(`no way to ${sq}`);
    if (first) {
      first = false;
      await onStart?.();
    }
    await page.waitForTimeout(300);
    await page.waitForFunction(() => !window.__townYou()?.moving, null, { timeout: 300_000, polling: 250 });
  }
}

async function run(browser) {
  const { ctx, page } = await open(browser);
  try {
    await walk(page);
    await page.locator(".tfr-pill").getByRole("button", { name: "Done" }).click();
    const s = await page.evaluate(() => window.__townReport().summary);
    const paint = await page.evaluate(() => window.__townPaint());
    // (`extra=&engine=3d`, the world engine: its own draw calls and triangles; null with the old renderer.)
    const three = await page.evaluate(() => window.__town3d?.() ?? null);
    const avg = s.segs[0].avg;
    const parts = Object.fromEntries(NAMES.map((n, i) => [n, +avg[i].toFixed(3)]));
    const ours = avg.slice(0, P.outside).reduce((a, b) => a + b, 0);
    return { frames: s.frames, secs: s.secs, meanFps: s.meanFps, p50: s.p50, p5: s.p5, p1: s.p1, over20: s.over20, over33: s.over33, mean: s.segs[0].mean, ours, parts, uploads: s.uploads, drawCalls: three ? three.calls : paint.drawCalls, triangles: three?.triangles, long: s.long, gpu: s.gpu, loadLong: open.loadLong, bootLong: open.bootLong };
  } finally {
    await ctx.close();
  }
}

/** A browser-wide trace over `TRACE_SECS` of the walk. */
async function traced(browser) {
  const { ctx, page } = await open(browser);
  const bcdp = await browser.newBrowserCDPSession();
  try {
    const chunks = [];
    bcdp.on("Tracing.dataCollected", (e) => chunks.push(...e.value));
    const done = new Promise((r) => bcdp.once("Tracing.tracingComplete", r));
    let frames0 = 0;
    const walking = walk(page, async () => {
      await page.evaluate(() => {
        window.__trF = 0;
        const t = () => {
          window.__trF++;
          if (!window.__trStop) requestAnimationFrame(t);
        };
        requestAnimationFrame(t);
      });
      await bcdp.send("Tracing.start", {
        traceConfig: {
          recordMode: "recordContinuously",
          includedCategories: ["toplevel", "devtools.timeline", "disabled-by-default-devtools.timeline", "gpu", "viz", "cc", "blink", "v8", "disabled-by-default-v8.gc", "benchmark", "disabled-by-default-devtools.timeline.frame"],
        },
        transferMode: "ReportEvents",
      });
      frames0 = await page.evaluate(() => window.__trF);
      await page.waitForTimeout(TRACE_SECS * 1000);
      const frames = (await page.evaluate(() => window.__trF)) - frames0;
      await bcdp.send("Tracing.end");
      traced.frames = frames;
    });
    await walking;
    await done;
    return summarize(chunks, traced.frames, TRACE_SECS);
  } finally {
    await ctx.close();
  }
}

/** Busy time of a thread: the union of its complete events' spans (ms). */
function busy(evs) {
  const spans = evs.filter((e) => e.ph === "X" && e.dur).map((e) => [e.ts, e.ts + e.dur]).sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [s, t] = [-1, -1];
  for (const [a, b] of spans) {
    if (a > t) {
      if (t > s) total += t - s;
      [s, t] = [a, b];
    } else t = Math.max(t, b);
  }
  if (t > s) total += t - s;
  return total / 1000;
}

function summarize(events, frames, secs) {
  const pname = new Map();
  const tname = new Map();
  for (const e of events) {
    if (e.ph !== "M") continue;
    if (e.name === "process_name") pname.set(e.pid, e.args.name);
    if (e.name === "thread_name") tname.set(`${e.pid}:${e.tid}`, e.args.name);
  }
  const byThread = new Map();
  for (const e of events) {
    if (e.ph !== "X") continue;
    const k = `${e.pid}:${e.tid}`;
    (byThread.get(k) ?? byThread.set(k, []).get(k)).push(e);
  }
  const threads = [...byThread.entries()].map(([k, evs]) => ({ k, proc: pname.get(Number(k.split(":")[0])) ?? "?", name: tname.get(k) ?? "?", evs, n: evs.length }));
  const gpu = threads.filter((t) => /GPU/i.test(t.proc));
  const gpuMain = gpu.filter((t) => t.name === "CrGpuMain");
  const viz = gpu.filter((t) => /Viz/i.test(t.name));
  // The renderer of the page: the CrRendererMain with the most events.
  const rmain = threads.filter((t) => t.name === "CrRendererMain").sort((a, b) => b.n - a.n)[0];
  const comp = threads.filter((t) => t.name === "Compositor" && t.proc === rmain?.proc && t.k.split(":")[0] === rmain?.k.split(":")[0]);
  const sumNames = (evs, re) => evs.filter((e) => re.test(e.name)).reduce((a, e) => a + (e.dur ?? 0), 0) / 1000;
  const f = Math.max(1, frames);
  const per = (ms) => +(ms / f).toFixed(3);
  const r = rmain?.evs ?? [];
  const names = new Map();
  for (const e of r) names.set(e.name, (names.get(e.name) ?? 0) + (e.dur ?? 0) / 1000);
  return {
    frames,
    fps: +(frames / secs).toFixed(1),
    gpuMainMs: per(gpuMain.reduce((a, t) => a + busy(t.evs), 0)),
    vizMs: per(viz.reduce((a, t) => a + busy(t.evs), 0)),
    rendererMainMs: per(busy(r)),
    compositorMs: per(comp.reduce((a, t) => a + busy(t.evs), 0)),
    layerize: per(sumNames(r, /^Layerize$/)),
    updateLayers: per(sumNames(r, /^(UpdateLayer|UpdateLayers|UpdateLayerTree)$/)),
    paint: per(sumNames(r, /^Paint$/)),
    prePaint: per(sumNames(r, /^PrePaint$/)),
    commit: per(sumNames([...r, ...comp.flatMap((t) => t.evs)], /^(Commit|ProxyMain::BeginMainFrame::commit|LayerTreeHost::DoUpdateLayers)$/)),
    gc: per(sumNames(r, /^(MinorGC|MajorGC|V8\.GC_SCAVENGER|V8\.GCScavenger|V8\.GCFinalizeMC|V8\.GC_MARK_COMPACTOR|BlinkGC\.AtomicPhase)$/)),
    gcEvents: r.filter((e) => /^(MinorGC|MajorGC)$/.test(e.name)).length,
    rendererTop: [...names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, ms]) => `${n} ${per(ms)}`),
  };
}

const browser = await chromium.launch({ args: ["--enable-gpu-benchmarking"] });
const rows = [];
let trace = null;
try {
  for (let i = 0; i < RUNS; i++) {
    const r = await run(browser);
    rows.push(r);
    console.error(`${DEV} ${SKY} run ${i + 1}: p50 ${r.p50.toFixed(1)} fps, p5 ${r.p5.toFixed(1)}, ours ${r.ours.toFixed(2)} ms, stall ${r.parts.stall}, mean ${r.mean.toFixed(1)}, over20 ${(r.over20 * 100).toFixed(1)}%, draws ${r.drawCalls}, triangles ${r.triangles}, the load's longest tasks under the card ${r.loadLong.join(", ")} ms (the app's start ${r.bootLong.join(", ")})${LOAD ? "" : " (not slowed)"}`);
  }
  if (TRACE) trace = await traced(browser);
} finally {
  await browser.close();
}
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const m = (k) => +med(rows.map((r) => r[k])).toFixed(3);
const summary = {
  device: DEV,
  sky: SKY,
  rate: RATE,
  dpr: DPR || (PHONE ? 3 : 1),
  extra: EXTRA,
  runs: RUNS,
  p50: m("p50"),
  p5: m("p5"),
  p1: m("p1"),
  over20: m("over20"),
  mean: m("mean"),
  ours: m("ours"),
  frames: rows.map((r) => r.frames),
  // (Dec 8: the last frame's draw calls and triangles, each run's.)
  draws: rows.map((r) => r.drawCalls),
  triangles: rows.map((r) => r.triangles),
  loadLong: rows.map((r) => r.loadLong),
  bootLong: rows.map((r) => r.bootLong),
  // (Dec 6, the GPU meter: each run's frames checked, the share still busy at the next frame, GPU ms where the timer is offered.)
  gpu: rows.map((r) => r.gpu),
  parts: Object.fromEntries(NAMES.map((n) => [n, +med(rows.map((r) => r.parts[n])).toFixed(3)])),
  trace,
};
console.log(JSON.stringify(summary));
if (OUT) writeFileSync(OUT, JSON.stringify({ summary, rows }, null, 1));
