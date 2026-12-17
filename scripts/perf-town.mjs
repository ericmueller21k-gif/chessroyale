// The street town's cost on a phone's budget (Dec 3, the performance hunt: notes/briefs/perf-hunt.md on claude/director-notes).
// Headless Chromium, an iPhone 13 (390 x 844), the CPU slowed 4x once the town has drawn (it loads at full speed). Home at rest first,
// then two windows in the town, then out by Back and Leave and home at rest again (`doors=0`: the town's two only), `secs` each:
//   rest: you standing at your start square (the bots and bosses about as they are);
//   walk: you walking a fixed route (`__townWalk`), the camera following.
// Each window reads CDP's Performance.getMetrics before and after (layouts, style recalcs, script / task ms), every frame's time
// (rAF), the long tasks (> 50 ms), the JS heap and the live workers. `runs` rounds, the windows taken in turn; the medians printed.
// `trace=1`: one more round under a Chrome trace (devtools.timeline), summarized: the main thread's time by event, and what forced layout.
//
//   npm run build && npx wrangler dev --port 8790 --var TEST_SWITCHES:1 --var ENGINE_OFF:1 --enable-containers=false
//   node scripts/perf-town.mjs [base=http://localhost:8790] [runs=4] [secs=10] [rate=4] [device=phone|computer] [doors=0] [out=report.json]
//     [trace=1] [profile=1]
// Headless WebGL is software (SwiftShader, outside the slowed CPU): it sets the frame rate here, so compare our JS a frame
// (`scriptMsPerFrame`) and the draw alone (`benchMs`, `__townBench`) before and after. eric.md's frame-rate guard: rate=1 secs=5,
// phone and computer, against main in turn.
import { chromium, devices } from "playwright";
import { writeFileSync } from "node:fs";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const RUNS = Number(arg("runs", "4"));
const SECS = Number(arg("secs", "10"));
const RATE = Number(arg("rate", "4"));
const OUT = arg("out", "");
const TRACE = arg("trace", "") === "1";
const SKY = arg("sky", "day");
// `device=computer`: a computer's window (1440 x 900, a mouse), as eric.md's frame-rate guard measures besides the phone.
const DEVICE = arg("device", "phone") === "computer" ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } : devices["iPhone 13"];
// `profile=1`: one more round under V8's sampling profiler, the self time by function (best on an unminified build: vite build --minify false).
const PROFILE = arg("profile", "") === "1";
// `doors=0`: the town's two windows only, not home before it and after leaving.
const DOORS = arg("doors", "1") === "1";
const ROUTE = [[22, 14], [50, 14], [53, 14], [53, 29], [34, 29], [25, 27], [22, 17]];

const med = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};
const pct = (a, q) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN;
};

async function open(browser) {
  const ctx = await browser.newContext({ ...DEVICE });
  // (The walkthrough, the quests and the Cup's pop-up kept off, as e2e/helpers.ts does.)
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
      localStorage.setItem("hunchess.quests.noPop", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?sky=${SKY}`);
  const town = page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).first();
  await town.waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  return { ctx, page, cdp, town };
}

/** Into the town (the CPU at full speed while it loads), then slowed. */
async function enter(page, cdp, town) {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await town.click();
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 120_000 });
  await page.waitForTimeout(3000);
  if (RATE > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  await page.waitForTimeout(2000);
}

/** Out of the town by its back button and "Leave", home showing; then a few seconds for what the town left to settle. */
async function leave(page) {
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await page.getByRole("alertdialog", { name: "Leave Chess Town?" }).getByRole("button", { name: "Leave", exact: true }).click();
  await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(4000);
}

async function metrics(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

/** One window: frames, long tasks and the metrics' deltas over `secs`, while `act` runs. */
async function window_(page, cdp, act) {
  await page.evaluate(() => {
    const w = window;
    w.__pf = { frames: [], long: [], stop: false };
    let last = 0;
    const tick = (t) => {
      if (last) w.__pf.frames.push(t - last);
      last = t;
      if (!w.__pf.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    w.__pfObs = new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__pf.long.push(e.duration);
    });
    w.__pfObs.observe({ type: "longtask" });
  });
  const a = await metrics(cdp);
  const t0 = Date.now();
  await act();
  const left = SECS * 1000 - (Date.now() - t0);
  if (left > 0) await page.waitForTimeout(left);
  const b = await metrics(cdp);
  const wall = (Date.now() - t0) / 1000;
  const pf = await page.evaluate(() => {
    window.__pf.stop = true;
    window.__pfObs.disconnect();
    return window.__pf;
  });
  const d = (k) => (b[k] ?? 0) - (a[k] ?? 0);
  return {
    secs: wall,
    fps: pf.frames.length / wall,
    p50: pct(pf.frames, 0.5),
    p95: pct(pf.frames, 0.95),
    longTasks: pf.long.length,
    longMs: pf.long.reduce((x, y) => x + y, 0),
    layoutsPerSec: d("LayoutCount") / wall,
    recalcsPerSec: d("RecalcStyleCount") / wall,
    layoutMsPerSec: (d("LayoutDuration") * 1000) / wall,
    recalcMsPerSec: (d("RecalcStyleDuration") * 1000) / wall,
    scriptMsPerSec: (d("ScriptDuration") * 1000) / wall,
    // (Our JS a frame: what the town's code costs, apart from software WebGL's wait, which sets the headless frame rate.)
    scriptMsPerFrame: (d("ScriptDuration") * 1000) / Math.max(1, pf.frames.length),
    taskMsPerSec: (d("TaskDuration") * 1000) / wall,
    heapMB: b.JSHeapUsedSize / 1048576,
    heapGrowMB: d("JSHeapUsedSize") / 1048576,
    nodes: b.Nodes,
  };
}

async function walk(page) {
  // Walk the route square by square, as the next leg once the last ends: enough for any window.
  await page.evaluate((route) => {
    const w = window;
    let i = 0;
    w.__pfWalk = setInterval(() => {
      if (w.__townYou?.()?.moving) return;
      w.__townWalk?.(route[i++ % route.length]);
    }, 100);
  }, ROUTE);
}

async function round(browser, traceTo, profileTo) {
  const { ctx, page, cdp, town } = await open(browser);
  try {
    // Home first, slowed as the town will be (what the town's door then adds or leaves behind).
    let homeBefore = null;
    if (!traceTo && !profileTo && DOORS) {
      if (RATE > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
      await page.waitForTimeout(2000);
      homeBefore = await window_(page, cdp, async () => {});
    }
    await enter(page, cdp, town);
    const workers = page.workers().length;
    let rest, walking, trace;
    if (profileTo) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
      const prof = {};
      for (const [w, act] of [["rest", async () => {}], ["walk", () => walk(page)]]) {
        await cdp.send("Profiler.start");
        const m = await window_(page, cdp, act);
        const { profile } = await cdp.send("Profiler.stop");
        prof[w] = { ...selfTimes(profile), frames: Math.round(m.fps * m.secs) };
        writeFileSync(profileTo.replace(/\.json$/, `-${w}.cpuprofile`), JSON.stringify(profile));
        if (w === "rest") rest = m;
        else walking = m;
      }
      writeFileSync(profileTo, JSON.stringify(prof, null, 1));
    } else if (traceTo) {
      const chunks = [];
      cdp.on("Tracing.dataCollected", (e) => chunks.push(...e.value));
      const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
      await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.stack,v8.execute,blink.user_timing", transferMode: "ReportEvents" });
      rest = await window_(page, cdp, async () => {});
      await cdp.send("Tracing.end");
      await done;
      trace = { rest: summarize(chunks.splice(0)) };
      const done2 = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
      await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.stack,v8.execute,blink.user_timing", transferMode: "ReportEvents" });
      walking = await window_(page, cdp, () => walk(page));
      await cdp.send("Tracing.end");
      await done2;
      trace.walk = summarize(chunks);
      writeFileSync(traceTo, JSON.stringify(trace, null, 1));
    } else {
      rest = await window_(page, cdp, async () => {});
      // (`__townBench`: the town's draw alone, 30 times over at the still camera: ms a draw.)
      rest.benchMs = await page.evaluate(() => window.__townBench?.(30) ?? NaN);
      walking = await window_(page, cdp, () => walk(page));
    }
    await page.evaluate(() => clearInterval(window.__pfWalk));
    const inTown = Math.max(workers, page.workers().length);
    let homeAfter = null;
    if (homeBefore) {
      await leave(page);
      homeAfter = await window_(page, cdp, async () => {});
      homeAfter.workers = page.workers().length;
      homeBefore.workers = workers;
    }
    return { homeBefore, rest, walk: walking, homeAfter, workers: inTown };
  } finally {
    await ctx.close();
  }
}

/** A CPU profile's self time by function (name, file and line), the top 40, in ms. */
function selfTimes(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dts = profile.timeDeltas;
  for (let i = 0; i < profile.samples.length; i++) {
    const n = byId.get(profile.samples[i]);
    const f = n.callFrame;
    const k = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}`;
    self.set(k, (self.get(k) ?? 0) + (dts[i] ?? 0) / 1000);
  }
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  return { totalMs: Math.round(total), top: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, ms]) => `${ms.toFixed(0).padStart(6)} ms  ${k}`) };
}

/** The main thread's time by event name (self time, roughly: complete events' durations less their children's), and the stacks that forced layout. */
function summarize(events) {
  const main = events.filter((e) => e.ph === "X" || e.ph === "B" || e.ph === "E" || e.ph === "I");
  // The renderer's main thread: the thread with the most "RunTask"s named CrRendererMain.
  const names = new Map();
  for (const e of events) if (e.ph === "M" && e.name === "thread_name") names.set(`${e.pid}:${e.tid}`, e.args.name);
  const byThread = new Map();
  for (const e of main) {
    const k = `${e.pid}:${e.tid}`;
    if (names.get(k) !== "CrRendererMain") continue;
    (byThread.get(k) ?? byThread.set(k, []).get(k)).push(e);
  }
  let best = [];
  for (const v of byThread.values()) if (v.length > best.length) best = v;
  const total = new Map();
  const count = new Map();
  const initiators = new Map();
  for (const e of best) {
    if (e.ph !== "X") continue;
    total.set(e.name, (total.get(e.name) ?? 0) + (e.dur ?? 0) / 1000);
    count.set(e.name, (count.get(e.name) ?? 0) + 1);
    if (e.name === "Layout" || e.name === "UpdateLayoutTree") {
      const st = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace;
      const key = `${e.name}: ${st ? st.slice(0, 3).map((f) => `${f.functionName || "?"}@${(f.url || "").split("/").pop()}:${f.lineNumber}`).join(" < ") : "(no JS stack: the frame's own)"}`;
      initiators.set(key, (initiators.get(key) ?? 0) + 1);
    }
  }
  const top = [...total.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([n, ms]) => ({ name: n, ms: Math.round(ms), count: count.get(n) }));
  const forced = [...initiators.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => ({ k, n }));
  return { top, forced };
}

// (`PW_CHROMIUM`: a Chromium of its own, where the project's Playwright has no browser installed.)
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const rounds = [];
try {
  for (let i = 0; i < RUNS; i++) {
    rounds.push(await round(browser));
    console.error(`round ${i + 1}: rest ${rounds[i].rest.fps.toFixed(1)} fps, walk ${rounds[i].walk.fps.toFixed(1)} fps`);
  }
  if (TRACE) await round(browser, OUT ? OUT.replace(/\.json$/, "") + "-trace.json" : "perf-town-trace.json");
  if (PROFILE) await round(browser, null, OUT ? OUT.replace(/\.json$/, "") + "-profile.json" : "perf-town-profile.json");
} finally {
  await browser.close();
}
const keys = [...new Set([...Object.keys(rounds[0].rest), ...Object.keys(rounds[0].homeAfter ?? {})])];
const table = {};
for (const w of ["homeBefore", "rest", "walk", "homeAfter"]) if (rounds[0][w]) table[w] = Object.fromEntries(keys.filter((k) => k in rounds[0][w]).map((k) => [k, +med(rounds.map((r) => r[w][k])).toFixed(2)]));
table.workers = med(rounds.map((r) => r.workers));
console.log(JSON.stringify(table, null, 1));
if (OUT) writeFileSync(OUT, JSON.stringify({ table, rounds }, null, 1));
