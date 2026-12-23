import { mkdirSync, openSync, writeFileSync, writeSync } from "node:fs";
import type { CDPSession } from "@playwright/test";
import { test } from "./helpers.ts";
import { boxRule } from "./tutorial-box.ts";

/** A throwaway probe (never merged): what holds the page for 2 s about 62 s after it loads, in CI's own Chromium. */
const OUT = "probe-out";
const PLAIN = [0, 3];
const walk = (path: string[]) => Number(/walk (\d+)/.exec(path.join(" "))![1]);
const FROM = 50_000, TO = 75_000;
const CATS = ["toplevel", "sequence_manager", "ipc", "mojom", "blink", "cc", "viz", "gpu", "base", "v8", "devtools.timeline", "blink.user_timing", "loading", "latencyInfo", "disabled-by-default-devtools.timeline", "disabled-by-default-v8.gc", "disabled-by-default-gpu.service", "disabled-by-default-gpu.dawn"];
let page_: CDPSession, browser_: CDPSession | null, started: Promise<void> | null, stopped = false;
mkdirSync(OUT, { recursive: true });

test.beforeEach(async ({ page, browser }, info) => {
  stopped = false; started = null; browser_ = null;
  await page.addInitScript(() => {
    const w = window as any; w.__gaps = []; w.__frames = []; w.__loaf = []; w.__steps = [];
    let last = performance.now(), lf = last, was = "";
    const step = () => document.querySelector<HTMLElement>(".tut-root")?.dataset.step ?? "";
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      const n = performance.now(), at = step();
      if (at !== was) w.__steps.push([(was = at), Math.round(n)]);
      if (n - last > 350) { w.__gaps.push([Math.round(last), Math.round(n - last), at, innerWidth]); performance.mark(`probe-gap:${Math.round(n - last)}`); }
      last = n; setTimeout(() => ch.port2.postMessage(0), 8);
    };
    ch.port2.postMessage(0);
    const f = () => { const n = performance.now(); if (n - lf > 350) w.__frames.push([Math.round(lf), Math.round(n - lf)]); lf = n; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    try {
      new PerformanceObserver((l) => { for (const e of l.getEntries() as any[]) if (e.duration > 350) w.__loaf.push([Math.round(e.startTime), Math.round(e.duration), Math.round(e.renderStart), Math.round(e.styleAndLayoutStart), Math.round(e.blockingDuration), (e.scripts ?? []).map((s: any) => [s.invoker, s.sourceFunctionName, s.sourceURL?.split("/").pop(), s.sourceCharPosition, Math.round(s.duration), Math.round(s.forcedStyleAndLayoutDuration)])]); }).observe({ type: "long-animation-frame", buffered: true });
    } catch { /* not in this Chromium */ }
    const gc = HTMLCanvasElement.prototype.getContext as any;
    w.__gl = []; HTMLCanvasElement.prototype.getContext = function (this: any, k: any, o: any) { const t = performance.now(), had = this.__p; this.__p = 1; const r = gc.call(this, k, o); if (/webgl/.test(k) && !had) { w.__gl.push([Math.round(t), k, this.width, this.height]); this.addEventListener("webglcontextlost", () => w.__gl.push([Math.round(performance.now()), "lost"])); } return r; } as any;
  });
  if (PLAIN.includes(walk(info.titlePath))) return;
  page_ = await page.context().newCDPSession(page);
  browser_ = await browser.newBrowserCDPSession();
  setTimeout(() => {
    if (stopped) return;
    started = (async () => {
      await browser_!.send("Tracing.start", { transferMode: "ReturnAsStream", traceConfig: { recordMode: "recordAsMuchAsPossible", includedCategories: CATS } as any });
      await page_.send("Profiler.enable"); await page_.send("Profiler.setSamplingInterval", { interval: 1000 }); await page_.send("Profiler.start");
    })();
    started.catch((e) => console.log("PROBE start failed", String(e).slice(0, 200)));
  }, FROM);
});

test.afterEach(async ({ page, browser }, info) => {
  const name = `${process.env.PROBE_NAME ?? "local"}-${walk(info.titlePath)}`;
  const now = await page.evaluate(() => performance.now());
  if (now < TO) await page.waitForTimeout(TO - now);
  stopped = true;
  const r: any = await page.evaluate(() => { const w = window as any; return { gaps: w.__gaps, frames: w.__frames, loaf: w.__loaf, gl: w.__gl, steps: w.__steps }; });
  const meta = { name, resize: process.env.PROBE_RESIZE !== "0", profiled: !!browser_, chromium: browser.version(), status: info.status, error: info.error?.message?.replace(/\x1b\[[0-9;]*m/g, "").slice(0, 600), ...r };
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(meta));
  if (!browser_ || !started) return;
  await started;
  const { profile } = await page_.send("Profiler.stop");
  writeFileSync(`${OUT}/${name}.cpuprofile`, JSON.stringify(profile));
  const done = new Promise<any>((ok) => browser_!.once("Tracing.tracingComplete", ok));
  await browser_.send("Tracing.end");
  const { stream, dataLossOccurred } = await done;
  if (dataLossOccurred) console.log("PROBE trace lost data");
  const fd = openSync(`${OUT}/${name}.trace.json`, "w");
  for (;;) { const c = await browser_.send("IO.read", { handle: stream, size: 4_000_000 }); writeSync(fd, c.base64Encoded ? Buffer.from(c.data, "base64") : c.data); if (c.eof) break; }
});

for (let i = 0; i < 5; i++) test.describe(`walk ${i}`, () => boxRule("tower"));
