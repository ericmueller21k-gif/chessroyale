// A boss challenged from the town (Dec 9, docs/decisions/2026-12-09-challenge-loading.md; Eric: "the moment you hit challenge, it can
// probably just start loading it in the background"): from the Fight tap to the battle, what each stretch takes and its frames. Per run:
// the stretches' lengths (the walk to the door and its zoom, the black, the room and the intro, the transition coming in, held covered,
// going off), the longest frame and the frames over 50 ms in each, the long tasks in each, and the two numbers that matter: the intro's
// end (the transition starts) to the battle showing (it starts to go off), and how long it held covered. A phone 390x664 (drawn 3),
// the CPU at 1x and slowed 4x, a first visit each time (a new browser profile: nothing kept, the town opened straight at /town).
//
//   npx wrangler dev --port 8790 --var TEST_SWITCHES:1 --var MAIA_TEST:1 --var ENGINE_OFF:1 --enable-containers=false   (after npm run build)
//   node scripts/challenge-load.mjs [bosses=alfil,tiger] [runs=3] [slow=1,4] [base=http://localhost:8790] [json=out.json] [net=4g]
// net=4g: a first visit on a phone's connection (no service worker; from the Fight tap 150 ms each way and 4 Mbit/s down), where the
// battle's code comes over the network: where the wait for it lands.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const BOSSES = arg("bosses", "alfil,tiger").split(",");
const RUNS = Number(arg("runs", "3"));
const SLOW = arg("slow", "1,4").split(",").map(Number);
const JSON_OUT = arg("json", "");
const NET = arg("net", "");
const NAMES = { alfil: "Alfil", tiger: "Babur", bigboy: "Big Boy", hollow: "Hollow", gardener: "Puddles", wrangler: "Wrangler", grex: "Grex", gingerbread: "Ginger", folio: "Folio" };
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const COVER = "canvas.boss-storm,canvas.boss-wipe,canvas.boss-dark,canvas.boss-crumple,canvas.boss-splatter";

/** In the page: every frame's time and where the challenge is (read from what's on screen), and every long task. */
function record(cover) {
  const w = window;
  w.__ch = { frames: [], long: [], tap: performance.now() };
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__ch.long.push([e.startTime, e.duration]))).observe({ entryTypes: ["longtask"] });
  } catch {
    // (No long tasks here: the frames tell it.)
  }
  const fade = document.querySelector(".town-fade");
  const tick = (t) => {
    const c = document.querySelector(cover);
    const room = document.querySelector("canvas.town-shop-canvas");
    const at = c
      ? c.dataset.phase === "out"
        ? "off"
        : c.dataset.covered === "1"
          ? "covered"
          : "in"
      : document.querySelector(".hb")
        ? "battle"
        : room?.dataset.ready === "1" && Number(getComputedStyle(fade).opacity) < 1
          ? "room"
          : fade && Number(getComputedStyle(fade).opacity) >= 1
            ? "black"
            : "door";
    w.__ch.frames.push([t, at]);
    if (at !== "battle" || !w.__ch.end || t < w.__ch.end) requestAnimationFrame(tick);
    if (at === "battle" && !w.__ch.end) w.__ch.end = t + 1500;
  };
  requestAnimationFrame(tick);
}

/** A run's stretches from its frames: each one's length, longest frame, frames over 50 ms and long tasks. */
function stretches(ch) {
  const out = {};
  const order = ["door", "black", "room", "in", "covered", "off", "battle"];
  for (const k of order) out[k] = { ms: 0, worst: 0, over50: 0, long: 0, longMs: 0, from: null, to: null };
  for (let i = 1; i < ch.frames.length; i++) {
    const [t, at] = ch.frames[i];
    const dt = t - ch.frames[i - 1][0];
    // (A frame's time belongs to the stretch it ended in: what held it up ran before it showed.)
    const s = out[at];
    s.ms += dt;
    s.worst = Math.max(s.worst, dt);
    if (dt > 50) s.over50++;
    s.from ??= ch.frames[i - 1][0];
    s.to = t;
  }
  for (const [start, dur] of ch.long) {
    const mid = start + dur / 2;
    const k = order.find((o) => out[o].from !== null && mid >= out[o].from && mid <= out[o].to);
    if (k) (out[k].long++, (out[k].longMs += dur));
  }
  return out;
}

/**
 * The boss's card by a real tap (as e2e/helpers.ts tapInTown): the camera glides to him, and once his point holds still the town's
 * frames are held for the tap, so it lands on the frame it was read from.
 */
async function openCard(page, id, card) {
  for (let i = 0; i < 20 && !(await card.isVisible()); i++) {
    if (await page.locator(".town-card").filter({ visible: true }).count()) await page.keyboard.press("Escape");
    if (i % 4 === 0) await page.evaluate((h) => window.__townGlide?.(h), id);
    const at = await page.evaluate(
      (h) =>
        new Promise((done) => {
          const cv = document.querySelector("canvas.town-canvas");
          const point = () => {
            const p = window.__townAt?.("boss", h) ?? null;
            const r = cv.getBoundingClientRect();
            if (!p || p.x < 10 || p.y < 10 || p.x > r.width - 10 || p.y > r.height - 10) return null;
            return document.elementFromPoint(r.left + p.x, r.top + p.y) === cv ? { x: r.left + p.x, y: r.top + p.y } : null;
          };
          const until = performance.now() + 6000;
          let last = point();
          let same = 0;
          const look = () => {
            const now = point();
            same = now && last && Math.hypot(now.x - last.x, now.y - last.y) < 0.5 ? same + 1 : 0;
            last = now;
            if (now && same >= 3) (window.__townHold?.(true), done(now));
            else if (performance.now() > until) done(null);
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        }),
      id,
    );
    if (at) await page.mouse.click(at.x, at.y);
    await page.evaluate(() => window.__townHold?.(false));
    await card.waitFor({ timeout: 2500 }).catch(() => {});
  }
  // (Open once you stand by him: the tap walks you there.)
  await page.waitForFunction(() => window.__townYou?.()?.moving === false, null, { timeout: 30_000 });
  await card.waitFor({ timeout: 5000 });
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const all = [];
for (const id of BOSSES)
  for (const slow of SLOW) {
    const runs = [];
    for (let run = 0, tries = 0; run < RUNS; run++) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...(NET ? { serviceWorkers: "block" } : {}) });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
          document.head.append(s);
        });
      });
      try {
        await page.goto(`${BASE}/town?sky=day`);
        await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 90_000 });
        const name = NAMES[id] ?? id;
        const card = page.getByRole("dialog", { name, exact: true });
        await openCard(page, id, card);
        await card.getByRole("button", { name: "Challenge alone" }).click();
        const confirm = page.getByRole("dialog", { name: `Challenge ${name}?` });
        await confirm.getByRole("button", { name: "Fight" }).waitFor();
        // (Once you've walked up to him and the town's own loading has gone quiet.)
        await page.waitForFunction(() => window.__townYou?.()?.moving === false, null, { timeout: 30_000 });
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1500);
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
        if (NET === "4g") await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 500_000, uploadThroughput: 250_000 });
        await page.evaluate(record, COVER);
        await confirm.getByRole("button", { name: "Fight" }).click();
        await page.waitForFunction(() => window.__ch.end && performance.now() > window.__ch.end + 100, null, { timeout: 180_000 });
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
        const ch = await page.evaluate(() => ({ ...window.__ch, figure: performance.getEntriesByName("boss-ahead")[0]?.duration ?? null }));
        const s = stretches(ch);
        // The intro's end (the transition starts) to the battle showing (it starts to go off); the wait covered.
        const r = { id, slow, run, s, toBattle: s.in.ms + s.covered.ms, held: s.covered.ms, intro: { worst: Math.max(s.door.worst, s.room.worst), over50: s.door.over50 + s.room.over50, long: s.door.long + s.room.long }, errors };
        runs.push(r);
        all.push(r);
        const f = (k) => `${k} ${Math.round(s[k].ms)} ms (worst ${Math.round(s[k].worst)}, >50: ${s[k].over50}, long ${s[k].long}/${Math.round(s[k].longMs)})`;
        console.log(
          `${id} x${slow} run ${run}: ${["door", "black", "room", "in", "covered", "off", "battle"].map(f).join("; ")}${ch.figure === null ? "" : `; his figure made ahead in ${Math.round(ch.figure)} ms`}${errors.length ? `; ERRORS ${errors.join(" | ")}` : ""}`,
        );
      } catch (e) {
        // (A tap that never opened his card, a town that didn't load: the run again, three times at the most.)
        if (++tries > 3) throw e;
        console.log(`${id} x${slow} run ${run}: again (${String(e).split("\n")[0]})`);
        run--;
      }
      await ctx.close();
    }
    console.log(
      `== ${id} x${slow} (median of ${RUNS}): the intro's end to the battle showing ${Math.round(med(runs.map((r) => r.toBattle)))} ms; held covered ${Math.round(med(runs.map((r) => r.held)))} ms (worst frame ${Math.round(med(runs.map((r) => r.s.covered.worst)))}); the black ${Math.round(med(runs.map((r) => r.s.black.ms)))} ms; the walk and the intro: worst frame ${Math.round(med(runs.map((r) => r.intro.worst)))} ms, frames over 50 ms ${med(runs.map((r) => r.intro.over50))}, long tasks ${med(runs.map((r) => r.intro.long))}; coming in: worst frame ${Math.round(med(runs.map((r) => r.s.in.worst)))} ms`,
    );
  }
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(all));
await browser.close();
