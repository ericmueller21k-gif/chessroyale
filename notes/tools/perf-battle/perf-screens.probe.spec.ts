// perf-battle's measuring probe (not a test; run by hand, never in CI): each match screen, home and the queue on a phone
// (390 x 844, CPU slowed 4x), 10 s at rest and 10 s in play, from a Chrome trace. Writes one JSON line per window to
// $PERF_OUT (default perf-screens.jsonl) and prints a table.
//   E2E_REUSE=1 E2E_PORT=8791 npx playwright test e2e/zz-perf-screens.probe.spec.ts --project phone
// PERF_ONLY=boss,home (screens to run), PERF_MS=10000, PERF_WHY=1 (the top invalidation reasons per window).
import { appendFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { bossAloneFromHome, named, pickMove, soloFromHome, submitMove, tapInTown, test } from "./helpers.ts";

const OUT = process.env.PERF_OUT ?? "perf-screens.jsonl";
const MS = Number(process.env.PERF_MS ?? 10_000);
const ONLY = (process.env.PERF_ONLY ?? "").split(",").filter(Boolean);
const WHY = !!process.env.PERF_WHY;
const want = (s: string) => !ONLY.length || ONLY.includes(s);

const quiet = () => {
  try {
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
    localStorage.setItem("hunchess.quests.noPop", "1");
    localStorage.setItem("hunchess.events.quiet", "1");
  } catch {}
};

const pct = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]! : 0);

async function measure(browser: Browser, page: Page, screen: string, state: string, act?: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Performance.enable");
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as Record<string, number>;
  await page.evaluate(() => {
    const w = window as any;
    w.__fr = [];
    w.__frOn = true;
    let last = 0;
    const loop = (t: number) => {
      if (!w.__frOn) return;
      if (last && !document.hidden) w.__fr.push(t - last);
      last = t;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const cats = ["devtools.timeline", ...(WHY ? ["disabled-by-default-devtools.timeline.invalidationTracking"] : [])];
  await browser.startTracing(page, { categories: cats });
  if (process.env.PERF_PROFILE) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
    await cdp.send("Profiler.start");
  }
  const a = await metrics();
  const t0 = Date.now();
  if (act) await act();
  const rest = MS - (Date.now() - t0);
  if (rest > 0) await page.waitForTimeout(rest);
  const b = await metrics();
  if (process.env.PERF_PROFILE) {
    const { profile } = await cdp.send("Profiler.stop");
    const self = new Map<string, number>();
    const byId = new Map(profile.nodes.map((x: any) => [x.id, x]));
    profile.samples!.forEach((id: number, i: number) => {
      const x: any = byId.get(id);
      const k = `${x.callFrame.functionName || "(anon)"} ${x.callFrame.url.split("/").pop()}:${x.callFrame.lineNumber + 1}`;
      self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas![i] ?? 0) / 1000);
    });
    console.log(`PROFILE ${screen} ${state} (self ms over the window):`);
    for (const [k, v] of [...self].filter(([k]) => !/^\((idle|program)\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 25)) console.log(`  ${v.toFixed(0).padStart(6)}  ${k}`);
  }
  const secs = (Date.now() - t0) / 1000;
  const trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents as any[];
  const frames: number[] = await page.evaluate(() => ((window as any).__frOn = false, (window as any).__fr));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  // The renderer's main thread.
  const main = trace.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain" && trace.some((x) => x.tid === e.tid && x.name === "Layout"))?.tid ?? trace.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain")?.tid;
  const on = (e: any) => e.tid === main && e.ph === "X";
  const n = (name: string) => trace.filter((e) => on(e) && e.name === name).length;
  const longs = trace.filter((e) => on(e) && e.name === "RunTask" && e.dur > 50_000).map((e) => Math.round(e.dur / 1000));
  const why = new Map<string, number>();
  if (WHY)
    for (const e of trace) {
      if (!e.name.endsWith("InvalidationTracking")) continue;
      const d = e.args?.data ?? {};
      if (!/^(Layout|StyleRecalc)/.test(e.name)) continue;
      const k = `${e.name.replace("InvalidationTracking", "")}: ${d.reason ?? ""} on ${d.nodeName ?? ""}`;
      why.set(k, (why.get(k) ?? 0) + 1);
    }
  const workers = page.workers().map((w) => w.url().split("/").pop()!.split(/[#?]/)[0]!.replace(/-[A-Za-z0-9_-]{8}\.js$/, ".js"));
  const row = {
    screen,
    state,
    secs: +secs.toFixed(1),
    layoutsPerS: +((b.LayoutCount - a.LayoutCount) / secs).toFixed(1),
    stylesPerS: +((b.RecalcStyleCount - a.RecalcStyleCount) / secs).toFixed(1),
    paintsPerS: +(n("Paint") / secs).toFixed(1),
    commitsPerS: +(n("Commit") / secs).toFixed(1),
    longTasks: longs.length,
    longestMs: longs.length ? Math.max(...longs) : 0,
    scriptMsPerS: Math.round(((b.ScriptDuration - a.ScriptDuration) * 1000) / secs),
    layoutMsPerS: Math.round(((b.LayoutDuration - a.LayoutDuration) * 1000) / secs),
    styleMsPerS: Math.round(((b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000) / secs),
    mainBusyPct: Math.round(((b.TaskDuration - a.TaskDuration) / secs) * 100),
    frameP50: +pct(frames, 0.5).toFixed(1),
    frameP95: +pct(frames, 0.95).toFixed(1),
    over33: frames.filter((f) => f > 33.4).length,
    frames: frames.length,
    heapMB: +(b.JSHeapUsedSize / 1048576).toFixed(1),
    nodes: b.Nodes,
    workers: Object.entries(workers.reduce((t: Record<string, number>, w) => ((t[w] = (t[w] ?? 0) + 1), t), {})).map(([w, c]) => `${c}x ${w}`).join(", "),
    why: [...why].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, c]) => `${c} ${k}`),
  };
  appendFileSync(OUT, JSON.stringify(row) + "\n");
  console.log(JSON.stringify(row));
  return row;
}

async function phone(browser: Browser, name = "Probe") {
  const ctx = await browser.newContext({ ...test.info().project.use });
  const page = await ctx.newPage();
  await page.addInitScript(quiet);
  await named(page, name);
  return page;
}

/** One of your moves in a solo match (`window.match`), the first quiet one the runner allows. */
async function aMove(page: Page) {
  const s = await page.evaluate(() => {
    const m = (window as any).match;
    if (m?.phase?.kind !== "play") return null;
    return { fen: m.phase.board.fen as string, allowed: (m.runner?.crowdAllowed?.() ?? null) as string[] | null };
  });
  if (s) await submitMove(page, pickMove(s.fen, { allowed: s.allowed }), s.fen);
}
const phase = (page: Page) => page.evaluate(() => (window as any).match?.phase?.kind ?? null);

test.describe.configure({ mode: "serial" });
test.setTimeout(15 * 60_000);

test("home and the queue", async ({ browser }) => {
  test.skip(!want("home"));
  const page = await phone(browser);
  await page.goto("/?nolanding&debug");
  await page.locator(".fd-home").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(4000);
  await measure(browser, page, "home", "rest");
  // The 50 v 50 queue with bots (the local server fills it in MATCH_FILL_SECONDS).
  await soloFromHome(page);
  await page.waitForTimeout(500);
  await measure(browser, page, "queue (50 v 50, bots)", "rest");
});

test("boss alone", async ({ browser }) => {
  test.skip(!want("boss"));
  const page = await phone(browser);
  await page.goto(`/?nolanding&debug${process.env.PERF_BOSS ? `&boss=${process.env.PERF_BOSS}` : ""}`);
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  await page.waitForTimeout(6000);
  await measure(browser, page, "boss alone", "rest");
  await measure(browser, page, "boss alone", "play", () => aMove(page));
});

test("50 v 50 with bots", async ({ browser }) => {
  test.skip(!want("crowd"));
  const page = await phone(browser);
  await page.goto("/?nolanding&debug");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 180_000 }).toBe("play");
  await page.waitForTimeout(3000);
  await measure(browser, page, "50 v 50", "rest");
  await expect.poll(() => phase(page), { timeout: 180_000 }).toBe("play");
  await measure(browser, page, "50 v 50", "play", () => aMove(page));
});

test("tower floor", async ({ browser }) => {
  test.skip(!want("tower"));
  const page = await phone(browser);
  // (battle-tower.spec's way in: the town's tower, its clerk's Start, the elevator, floor 1's match.)
  await page.goto(`/town?debug&pace=quick&sky=day`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 90_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await clerk.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(clerk).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  await expect(clerk.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 20_000 });
  await clerk.getByRole("button", { name: "Start", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind === "play" && !!document.querySelector(".tw-strip")), { timeout: 120_000 }).toBe(true);
  await page.waitForTimeout(6000);
  await measure(browser, page, "tower floor 1", "rest");
  await measure(browser, page, "tower floor 1", "play", () => aMove(page));
});

test("1 v 1", async ({ browser }) => {
  test.skip(!want("duel"));
  const a = await phone(browser, "Ann Probe");
  const b = await phone(browser, "Bo Probe");
  const pool = `pp${Math.random().toString(36).slice(2, 8)}`;
  for (const p of [a, b]) {
    await p.goto("/?nolanding");
    await p.getByRole("button", { name: "PLAY", exact: true }).waitFor();
  }
  await a.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await a.locator(".dv-search").waitFor();
  await b.goto(`/1v1?nolanding&debug&pool=${pool}`);
  const snap = (p: Page) => p.evaluate(() => (window as any).duel?.snapshot?.() ?? null).catch(() => null);
  await expect.poll(async () => (await snap(a))?.phase, { timeout: 60_000 }).toMatch(/vote|overlay|play/);
  await measure(browser, a, "1 v 1", "vote");
  await expect.poll(async () => (await snap(a))?.phase, { timeout: 60_000 }).toBe("play");
  await a.waitForTimeout(3000);
  await measure(browser, a, "1 v 1", "rest");
});

test("squads", async ({ browser }) => {
  test.skip(!want("squads"));
  const page = await phone(browser, "Tess");
  await page.goto(`/squads/test/relay?nolanding&debug&clock=90,0,3,0`);
  await page.getByRole("button", { name: "Skip votes" }).waitFor({ timeout: 60_000 });
  await measure(browser, page, "squads", "vote");
  await page.getByRole("button", { name: "Skip votes" }).click();
  await page.waitForTimeout(8000);
  await measure(browser, page, "squads", "rest");
});
