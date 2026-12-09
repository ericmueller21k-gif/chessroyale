// TEMP probe (not committed): the tower lobby's per-frame canvas work vs the street.
import { expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { test, tapInTown } from "./helpers.ts";

test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
const OUT = process.env.PROBE_OUT ?? "/tmp/claude-0/s/279773512485/scratchpad/rf";
function countCalls() {
  const w = window as any;
  const P = CanvasRenderingContext2D.prototype as any;
  w.__cc = { on: false, calls: {} as Record<string, number>, area: 0, xformArea: 0 };
  for (const k of ["drawImage", "save", "restore", "transform", "setTransform", "fillRect", "fill", "stroke", "clearRect", "putImageData", "getImageData", "fillText", "clip"]) {
    const f = P[k];
    P[k] = function (this: CanvasRenderingContext2D, ...a: any[]) {
      if (w.__cc.on && (this.canvas as HTMLCanvasElement).classList?.contains("town-shop-canvas")) {
        w.__cc.calls[k] = (w.__cc.calls[k] ?? 0) + 1;
        if (k === "drawImage") {
          const m = this.getTransform();
          const dw = a.length >= 9 ? a[7] : a.length >= 5 ? a[3] : a[0].width;
          const dh = a.length >= 9 ? a[8] : a.length >= 5 ? a[4] : a[0].height;
          const ar = Math.abs(dw * dh * (m.a * m.d - m.b * m.c));
          w.__cc.area += ar;
          if (m.b !== 0 || m.c !== 0) w.__cc.xformArea += ar;
          if (w.__cc.log) w.__cc.log.push([Math.round(ar), a[0].width + 'x' + a[0].height, a[0].tagName ?? a[0].constructor?.name, this.globalCompositeOperation, +this.globalAlpha.toFixed(2), m.b !== 0 || m.c !== 0 ? 'skew' : '', this.imageSmoothingEnabled ? 'smooth' : 'px']);
        }
      }
      return f.apply(this, a);
    };
  }
  const gco = Object.getOwnPropertyDescriptor(P, "globalCompositeOperation")!;
  Object.defineProperty(P, "globalCompositeOperation", { get: gco.get, set(v) { if (w.__cc.on && this.canvas.classList?.contains("town-shop-canvas") && v !== "source-over") w.__cc.calls["gco:" + v] = (w.__cc.calls["gco:" + v] ?? 0) + 1; gco.set!.call(this, v); } });
}

async function frames(page: any, ms: number) {
  return page.evaluate((ms: number) => new Promise((done) => {
    const w = window as any;
    w.__cc.calls = {}; w.__cc.area = 0; w.__cc.xformArea = 0; w.__cc.on = true;
    const t: number[] = [];
    const t0 = performance.now();
    const step = (now: number) => { t.push(now); if (now - t0 < ms) requestAnimationFrame(step); else { w.__cc.on = false; done({ n: t.length, gaps: t.slice(1).map((x, i) => x - t[i]!), calls: w.__cc.calls, area: w.__cc.area, xformArea: w.__cc.xformArea }); } };
    requestAnimationFrame(step);
  }), ms);
}

test("probe", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await page.addInitScript(countCalls);
  const q = process.env.PROBE_Q ?? "";
  await page.goto(`/town?debug&pace=quick&sky=day${q}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await page.waitForTimeout(3000);
  const cdp = await page.context().newCDPSession(page);
  const trace = async (name: string) => {
    const chunks: any[] = [];
    cdp.on("Tracing.dataCollected", (e: any) => chunks.push(...e.value));
    await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,gpu,cc,viz,blink,toplevel,benchmark", transferMode: "ReportEvents" });
    const f = await frames(page, 4000);
    const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
    await cdp.send("Tracing.end");
    await done;
    cdp.removeAllListeners("Tracing.dataCollected");
    writeFileSync(`${OUT}/trace-${name}.json`, JSON.stringify({ traceEvents: chunks }));
    writeFileSync(`${OUT}/frames-${name}.json`, JSON.stringify(f));
    const fr = f as any;
    const g = fr.gaps.slice().sort((a: number, b: number) => a - b);
    console.log(name, "frames", fr.n, "median gap", g[g.length >> 1]?.toFixed(1), "p95", g[Math.floor(g.length * 0.95)]?.toFixed(1), "calls/frame", JSON.stringify(Object.fromEntries(Object.entries(fr.calls).map(([k, v]: any) => [k, +(v / fr.n).toFixed(1)]))), "drawImage area/frame (screens)", (fr.area / fr.n / (page.viewportSize()!.width * page.viewportSize()!.height)).toFixed(2), "skewed", (fr.xformArea / fr.n / (page.viewportSize()!.width * page.viewportSize()!.height)).toFixed(2));
  };
  await trace("street");
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await page.waitForTimeout(3000);
  const bench = await page.evaluate(() => ({ still: (window as any).__shopBench(60), move: (window as any).__shopBench(60, true) }));
  console.log("bench ms a draw", JSON.stringify(bench));
  await trace("room");
  const log = await page.evaluate(() => new Promise((done) => { const w = window as any; requestAnimationFrame(() => { w.__cc.log = []; w.__cc.on = true; requestAnimationFrame(() => { w.__cc.on = false; done(w.__cc.log); }); }); }));
  writeFileSync(`${OUT}/draws.json`, JSON.stringify(log));
  await page.screenshot({ path: `${OUT}/room.png` });
});
