# Hunt: the board (finder 2, `board`), Dec 22

Main at `996c5fd5`. No game code was changed. Everything below ran on a local server with the production build.

**In short:** the board itself is in good shape. In a boss battle, though, a tap takes two to three times as long to show as it does on two boards, and one loop in the boss's
drawing causes it. That is finding 1, and it is worth far more than the rest. There are three findings with a tested fix, a small fourth with none, and two measured problems whose cause is still open.

## Read this before using the numbers

- **The machine has no graphics chip.** The browser draws in software, so the milliseconds are higher than on a real phone or laptop. The comparisons are what count: each fix was tried
  in a copy of main, built the same way and measured beside main.
- **Tap to picture** is the browser's own Event Timing (`pointerdown` to the next painted frame, rounded to 8 ms), the median of 30 taps in a fresh battle. The delay is steady within a
  battle and changes from battle to battle in steps of a frame or two, so every battle is listed, and one battle alone proves little.
- "Busy" is the main thread's share of the time. Phone is 390 × 844 at 3x, laptop is 1366 × 768, both at normal speed. I did not use the 4x slowdown for any number here.
- The trial patches (at the end) show that a fix works. They have **not** been through the unit tests, the e2e specs or `npm run frames:boss`.

## The known items from perf-battle.md (Dec 3)

| Its cause | Now |
| --- | --- |
| 1. The clock's bar laid out every frame | **Fixed.** 1 layout a second at rest in a boss battle |
| 2. The boss's sprite loop runs every frame | **Still there**, and it costs more than busy time: finding 1 |
| 3. The vote screen renders every frame | Fixed in the code (`useNowAt`). Not measured again |
| 4. `LiveGhosts` renders every frame (`Crowd.tsx:57`) | Still there, but small: 50 v 50 from your pick through the reveal uses 9 ms of script a second in all, with no frame over 20 ms |
| 5. A speech bubble's placement every frame | Better: the placement runs 10 times a second (`speech.tsx:467`). The line itself still renders every frame while it shows (`speech.tsx:261`). Finding 4 |
| 6 and 7. Home's shine, the engines after a battle | Not checked |

perf-town.md and the world-engine reports are finder 1's area, so I did not check them.

## Findings, best first

### 1. The boss's sprite loop makes every tap in a boss battle slow to show

- **Where:** `packages/app/src/components/BossCharacter.tsx:504`. `draw` asks for another frame every time, 60 times a second, for a picture that changes 7.8 times a second.
  While something always asks for the next frame, the browser runs a frame or more behind, and a tap waits behind it.
- **Now and after** (gingerbread; each number is one battle's median):

| | Main | Trial (the loop sleeps) | Two boards, for comparison |
| --- | --- | --- | --- |
| Phone, tap to picture | 96, 96, 64, 64, 64, 96, 64 ms | 32, 32, 32, 32 ms | 32 to 40 ms |
| Laptop, tap to picture | 48, 48, 48, 48 ms (40 to 48 in earlier runs) | 16 or less, 32, 24, 32 ms | 24 to 32 ms |
| Phone, how far a dragged piece trails the finger | 50, 50 ms | 33, 33 ms | 18 ms |
| Phone, busy at rest | 6.4%, 7.4% | 4.2%, 5.5% | 2.3% |
| Phone, style passes a second at rest | 60, 61 | 26.5, 34.8 | 16 |
| Laptop, busy at rest | 7.5% | 6.6% | not run |

  Dragging with a mouse showed no difference (2 ms and 1 to 2 ms).
- **What proves the cause:** holding only this loop back to 10 a second in main's own build gave 48, 32, 32 and 32 ms on a phone. The trial has two parts (this and finding 3). With only
  finding 3's part built, taps stayed slow: 64 and 96 ms on a phone, 48 and 64 ms on a laptop. The engines are not the cause: the delay held at 64 ms for 51 s while the page's whole process, engines included, used 11 to 17% of a core.
- **Smallest fix:** sleep until the picture next changes, as the God King's sprite already does (`GodKing.tsx:83` to 115). About 15 lines there and 4 in `boss-figure.ts`.
- **Risk: medium.** A power that takes over the figure (`playInPlace`, `stopInPlace`, `setFigureRun`, `setSuitAt`) has to wake the loop, or its first picture comes late. While a run moves him,
  it must draw every frame. At rest the trial drew the same as main over 12 s: 93 draws and 93 for gingerbread, 96 and 96 for hopper, with the same number of different pictures. I did
  **not** watch the powers frame by frame with the trial in, so the fix needs `npm run frames:boss` and the boss smoke specs.
- **What a player notices:** pieces respond sooner when touched, on every boss but the Hidden Boss's phase 2 (see A below).

### 2. The Hidden Boss's phase 2: your draining heart is laid out 60 times a second

- **Where:** `packages/app/src/components/RecluseHearts.tsx:102`, drawn by `HeartArt`'s inner `<svg y height viewBox>`. Each frame writes a new `y`, and the browser lays out and paints the heart
  again. It lasts about 6.5 s of each of your moves. The heart's red is 70 screen pixels tall on the phone and 40 on the laptop, so the picture can only change about 11 or 6 times a second.
- **Now and after** (first 4.5 s of your turn, only this change in the trial; each pair ran one after the other):

| | Main | Trial |
| --- | --- | --- |
| Phone, busy | 32.0%, 44.3% | 24.4%, 32.6% |
| Laptop, busy | 44.1%, 41.9% | 31.9%, 27.3% |
| Layouts a second | 61 to 62 | 20 to 23 |
| Paints a second | 139 to 141 | 55 to 63 |
| Sorting layers (Layerize), ms a second | 99 to 121 | 32 to 44 |

  Busy differs between pairs because a ten-minute run shared the machine during the later three. The counts don't depend on that. I left out one more laptop pair (busy 31.8% on main, 33.9% on
  the trial): other probes started during its trial run. Its counts matched the table.
- **Smallest fix:** round the drain to steps of one screen pixel or less, one line. The trial uses 96 steps. Matching the heart's real pixels would save more.
- **Risk: low.** The heart must still be empty at the moment the rules cut it: rounding down shows it at most 1/96 of 6.5 s (0.07 s) behind. Compare the edge of the red by eye.
- **What a player notices:** nothing on screen, and less heat and battery use. It did **not** make taps faster.

### 3. A second boss figure animates where nobody can see it

- **Where:** `BossSide` (`BossCharacter.tsx:746`) and `BossBar` (`packages/app/src/screens/Boss.tsx`, its `<BossCharacter place="bar">`). Both are always mounted, and CSS hides one: the side
  figure on a phone, the bar figure on a computer.
- **Now:** the hidden one draws 7.8 pictures a second and runs its own 60-a-second loop, on every boss and both screen sizes. **After:** none.
- **What it saves:** I did not measure this part's busy time alone, and it does not speed up taps (finding 1). It is worth doing in the same PR as finding 1, not by itself.
- **Smallest fix:** mount only the one that shows, by the `SIDES` media query already in the file. Three lines.
- **Risk: low to medium.** The two share the "already played" record for sounds, so check that every sound still plays once, and that turning a tablet mid-battle brings the other figure in.
- **What a player notices:** nothing.

### 4. A speech bubble looks for its place again 10 times a second (small; a tip from the Storm Wizard's helper)

- **Where:** `packages/app/src/speech.tsx:467`, the 100 ms check, and `speech-place.ts` behind it. It runs for the boss's lines on a computer and the God King's on both. The phone's boss bar bubble has no
  `speaker`, so it never runs there. Each check reads the figure's pixels back (`drawnHead`) and measures everything the bubble must not cover.
- **Now, at normal speed** (24 s of real turns with a line always up, more talk than a real battle has; the first search for each line included):

| | Time | Longest single run | Checks that changed the bubble |
| --- | --- | --- | --- |
| Laptop, boss, gingerbread (two runs) | 13 ms a second | 10.6, 11.6 ms | 5 of 274 |
| Laptop, boss, the Storm Wizard (two runs) | 13, 15 ms a second | 8.0, 10.9 ms | 40 of 296 |
| Phone, the God King | 5.5, 6.5 ms a second | 3.2, 4.5 ms | 8 of 306 |

  At rest a check takes 0.4 ms. The longest runs still fit in one 16.7 ms frame. The laptop runs went two at a time, so alone they would be a little shorter.
- **After:** at most about 1% of the main thread back on a laptop while a line is up. This is an estimate, since I built no trial.
- **Working it out once per line is not safe.** The figure moves while he talks: 40 of the Storm Wizard's checks moved the bubble. A safer fix keeps the 10 checks a second and makes each cheaper, by
  remembering the head's place for each picture instead of reading the pixels again.
- **Slowed 4x** it took 27 ms a second on the phone and 33 on the laptop, with a longest run of 31 ms. I did not reproduce the tip's 73 to 138 ms in one 450 ms move.
- **Risk: medium for the gain.** The bubble must never cover the board or his head. **What a player notices:** nothing.

## Measured, cause still open

**A. Taps in the Hidden Boss's phase 2 take 64 ms, and none of the trials helps.** Main gave 64 ms, findings 1 and 3 together gave 64 ms, and those plus finding 2 plus drawing `SimulScreen` 10 times a
second gave 64 ms (phone, one battle each). With all of them in, three loops still ran about 70 times a second: his changing face's two (`BossCharacter.tsx`, `useLiveFace` and
`BossFace`) and one `useFrameNow` I did not trace. They are the first place to look. I have not shown that they are the cause.

**B. The switch into "your move" drops a frame or two in most boss battles.** Over 33 boss and power pairs, the worst single tasks were 61 ms (smudgy), 58 ms (clown) and 54 ms (hollow, folio,
dash), and the longest gap between frames was 67 ms (pig, alfil). Two battles ran at once, so alone they would be shorter. The board is mounted anew at each phase, which is a likely reason, but I
did not profile it.

## Looked at and fine (please don't spend time here)

- **The powers:** 33 boss and power pairs on a phone, two battles at once. No window had more than 3 frames over 34 ms.
- **The board's own drawing:** a move on two boards redraws only the board it is on, 6 times, and the other 0. A drag of 5 s redraws it 3 times. A slide runs its 220 ms without a jump, and the board keeps
  its place and size through every phase. A dropped piece lands within a frame.
- **1 v 1:** 3.8% busy at rest, no style passes. A premove redraws the board 2 times when you pick the piece up, 2 when it is set and 3 when it is taken off. Taps show in 16 ms.
- **50 v 50 at rest:** 7.9% busy. **Squads' relay with its small boards:** 6% busy.
- **The hidden evaluation bar** still asks for a search of every position (`EvalBar.tsx`), which looked like waste. Against bots in 50 v 50 it adds nothing I could measure: workers used 8.8 and 13.4 CPU
  seconds in 40 s with it, and 8.7, 13.7 and 10.5 without, because the judge searches the same positions. I did not measure it online.
- **Layers on the small boards of phase 2** (`will-change` on each piece): taking it away changed nothing consistent.
- **Memory and messages over ten minutes** (boss battles one after another with "Play again", the same page, 6 battles, 115 moves): the heap went from 20.2 MB at minute 1 to 22.5 MB at minute 9,
  and the page's elements and listeners came back to where they were. 152 requests in all, about 17 a minute.

## Not measured

Arrows, the replay of a finished game, the Classic boards' strip, a real phone, and online battles against other people (every battle here ran solo, so socket messages were 0).

## Could be cleaner, no number

- `BossCharacter.tsx`'s `draw` writes four data attributes at each picture, on the hidden figure too.
- `SimulScreen` (`Recluse2.tsx:383`) renders all four boards every frame of phase 2. Its share of the script time was too small to separate.
- `TinyBoard` builds its 64 squares again at every render of its parent.

## Repeat it

1. In a checkout of main: `npm install && npm run build`. For a trial, make a second worktree, `git apply` its patch below and build that too.
2. Serve each on its own port and state folder: `npx wrangler dev --port 8841 --inspector-port 9441 --persist-to <folder> --enable-containers=false --var MATCH_FILL_SECONDS:8 --var ENGINE_OFF:1 --var SQUADS_TEST:1 --var MAIA_TEST:1 --var TEST_SWITCHES:1`
3. Put the scripts below in one folder and run them there. `VIEW=phone|laptop`, `URL0=http://localhost:<port>`, `ROOT=<the checkout>`. Run the tap ones alone on the machine, main and trial in turn.

| Number | Command |
| --- | --- |
| Tap to picture in a boss battle | `node latpre.cjs none` (`loop` holds the sprite's loop back) |
| A drag's distance behind the finger | `node draglat.cjs boss`, `node draglat.cjs two` |
| At rest | `PURE=1 node boss.cjs gingerbread rest` |
| The figure's pace | `node pace.cjs gingerbread`, `node pace.cjs hopper` |
| The hidden figure | `node hidden.cjs gingerbread` |
| The heart | `node heart.cjs` |
| Taps in phase 2 | `node latsim.cjs` |
| Ten minutes | `node ten2.cjs 10` |
| The bubble at rest | `node bubble.cjs boss` |
| The bubble through real turns | `node bubble2.cjs boss gingerbread`, `node bubble2.cjs boss stranger` (laptop), `node bubble2.cjs king gingerbread` (phone); `RATE=4` slows it |

`PURE=1` matters at rest: the probe's own frame counter otherwise adds about 60 style passes a second.

## The scripts

<details><summary>lib.cjs</summary>

```js
// The board hunt's probe library. Needs the repo's node_modules (ROOT) and the local server (URL).
const ROOT = process.env.ROOT || "/home/user/chessroyale";
const { chromium, devices } = require(ROOT + "/node_modules/playwright");
const { Chess } = require(ROOT + "/node_modules/chess.js");
const URL0 = process.env.URL0 || "http://localhost:8841";
const VIEW = process.env.VIEW || "phone"; // phone | laptop
const RATE = Number(process.env.RATE || 1);
const MS = Number(process.env.MS || 6000);
const quiet = () => {
  try {
    if (!localStorage.getItem("brc.name")) localStorage.setItem("brc.name", "Probe");
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
    localStorage.setItem("hunchess.quests.noPop", "1");
    localStorage.setItem("hunchess.events.quiet", "1");
  } catch {}
  // Each element's own mutations (childList/attributes) and who asks for frames, counted only while __on.
  const w = window;
  w.__on = false; w.__raf = new Map(); w.__iv = new Map();
  const raf = w.requestAnimationFrame.bind(w);
  const who = () => new Error().stack.split("\n").slice(3, 5).map((l) => l.trim().replace(/^at /, "").replace(/https?:\/\/[^/]+\/assets\//, "").replace(/\)$/, "")).join(" < ");
  w.requestAnimationFrame = (cb) => { if (w.__on && !cb.__mine) { const k = who(); w.__raf.set(k, (w.__raf.get(k) ?? 0) + 1); } return raf(cb); };
};
async function open(name) {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const ctx = await b.newContext(VIEW === "phone" ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices["iPhone 13"].userAgent, serviceWorkers: "block" } : { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  await ctx.addInitScript(quiet);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
  return { b, ctx, page };
}
const CATS = ["devtools.timeline", "disabled-by-default-devtools.timeline.invalidationTracking", "disabled-by-default-devtools.timeline"];
/** One window: `act` runs in it (else nothing's touched). Prints a JSON row. */
async function measure(b, page, screen, state, { act, ms = MS, why = !!process.env.WHY, prof = !!process.env.PROF } = {}) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  await cdp.send("Performance.enable");
  const met = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  await page.evaluate((pure) => { window.__pure = pure; }, !!process.env.PURE);
  await page.evaluate(() => {
    const w = window; w.__raf.clear(); w.__on = !w.__pure; w.__fr = []; w.__mut = new Map(); w.__draws0 = [...document.querySelectorAll('.hb-board')].map((e) => [e, e.hbDraws ?? 0]);
    if (w.__pure) return;
    let last = 0; const loop = (t) => { if (!w.__on) return; if (last) w.__fr.push(t - last); last = t; requestAnimationFrame(loop); }; loop.__mine = true; requestAnimationFrame(loop);
    w.__mut = new Map(); w.__mo = new MutationObserver((l) => { for (const m of l) { const e = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!e) continue; const c = typeof e.className === "string" ? e.className : (e.getAttribute("class") ?? ""); const k = `${m.type === "attributes" ? "@" + m.attributeName : m.type} ${e.tagName.toLowerCase()}.${c.split(" ").slice(0, 2).join(".")}`; w.__mut.set(k, (w.__mut.get(k) ?? 0) + 1); } });
    w.__mo.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    const el = document.querySelector(".hb-board"); w.__draws0 = [...document.querySelectorAll(".hb-board")].map((e) => [e, e.hbDraws ?? 0]);
  });
  await b.startTracing(page, { categories: why ? CATS : ["devtools.timeline", "disabled-by-default-devtools.timeline"] });
  if (prof) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
  const a = await met(); const t0 = Date.now();
  const got = act ? await act() : null;
  const left = ms - (Date.now() - t0); if (left > 0 && !(act && act.exact)) await page.waitForTimeout(left);
  const z = await met(); const secs = (Date.now() - t0) / 1000;
  let profTop = null;
  if (prof) {
    const { profile } = await cdp.send("Profiler.stop"); const byId = new Map(profile.nodes.map((x) => [x.id, x])); const self = new Map();
    profile.samples.forEach((id, i) => { const x = byId.get(id); const k = `${x.callFrame.functionName || "(anon)"} ${x.callFrame.url.split("/").pop()}:${x.callFrame.lineNumber + 1}:${x.callFrame.columnNumber}`; self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000); });
    profTop = [...self].filter(([k]) => !/^\((idle|program)\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 25).map(([k, v]) => `${(v / secs).toFixed(1)}ms/s ${k}`);
  }
  const trace = JSON.parse((await b.stopTracing()).toString()).traceEvents;
  const page_ = await page.evaluate(() => { const w = window; w.__on = false; w.__mo?.disconnect(); return { fr: w.__fr, raf: [...w.__raf].sort((a, b) => b[1] - a[1]).slice(0, 8), mut: [...w.__mut].sort((a, b) => b[1] - a[1]).slice(0, 14), draws: w.__draws0.map(([e, n]) => (e.isConnected ? (e.hbDraws ?? 0) - n : "gone")), nodes: document.querySelectorAll("*").length }; });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const layoutTids = new Map(); for (const e of trace) if (e.name === "UpdateLayoutTree" || e.name === "Layout") layoutTids.set(`${e.pid}:${e.tid}`, (layoutTids.get(`${e.pid}:${e.tid}`) ?? 0) + 1);
  const main = [...layoutTids].sort((a, b) => b[1] - a[1])[0]?.[0] ?? trace.filter((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain").map((e) => `${e.pid}:${e.tid}`)[0];
  const on = (e) => `${e.pid}:${e.tid}` === main; const n = (nm) => trace.filter((e) => on(e) && e.name === nm && e.ph !== "E").length;
  const dur = (nm) => trace.filter((e) => on(e) && e.name === nm && e.ph === "X").reduce((s, e) => s + e.dur, 0) / 1000;
  const paintArea = trace.filter((e) => on(e) && e.name === "Paint" && e.args?.data?.clip).reduce((s, e) => { const c = e.args.data.clip; const xs = [c[0], c[2], c[4], c[6]], ys = [c[1], c[3], c[5], c[7]]; return s + (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); }, 0);
  const whyM = new Map();
  if (why) for (const e of trace) { if (!e.name.endsWith("InvalidationTracking")) continue; const d = e.args?.data ?? {}; const k = `${e.name.replace("InvalidationTracking", "")}: ${d.reason ?? ""}${d.extraData ? " " + d.extraData : ""} on ${d.nodeName ?? ""}`.slice(0, 170); whyM.set(k, (whyM.get(k) ?? 0) + 1); }
  const fr = [...page_.fr].sort((x, y) => x - y); const p = (q) => +(fr[Math.min(fr.length - 1, Math.floor(fr.length * q))] ?? 0).toFixed(1);
  const long = trace.filter((e) => on(e) && /RunTask$/.test(e.name) && e.dur > 50000).map((e) => Math.round(e.dur / 1000));
  const per = (x) => +(x / secs).toFixed(1); const d = (k) => +(((z[k] - a[k]) * 1000) / secs).toFixed(1);
  const row = { screen, state, view: VIEW, rate: RATE, secs: +secs.toFixed(1), busyPct: +(((z.TaskDuration - a.TaskDuration) / secs) * 100).toFixed(1), scriptMs: d("ScriptDuration"), styles: per(z.RecalcStyleCount - a.RecalcStyleCount), styleMs: d("RecalcStyleDuration"), layouts: per(z.LayoutCount - a.LayoutCount), layoutMs: d("LayoutDuration"), paints: per(n("Paint")), paintMs: +(dur("Paint") / secs).toFixed(1), commits: per(n("Commit")), layerize: +(dur("Layerize") / secs).toFixed(1), prePaintMs: +(dur("PrePaint") / secs).toFixed(1), p50: p(0.5), p95: p(0.95), max: p(1), over20: fr.filter((x) => x > 20).length, frames: fr.length, long, heapMB: +(z.JSHeapUsedSize / 1048576).toFixed(1), boardDraws: page_.draws, nodes: page_.nodes, got };
  console.log(JSON.stringify(row)); console.log("  raf/s", page_.raf.map(([k, v]) => `${per(v)} ${k}`).join("\n        ")); console.log("  mut/s", page_.mut.map(([k, v]) => `${per(v)} ${k}`).join(" | "));
  if (why) for (const [k, v] of [...whyM].sort((x, y) => y[1] - x[1]).slice(0, 14)) console.log("  why", per(v) + "/s", k);
  if (profTop) console.log("  prof\n    " + profTop.join("\n    "));
  await cdp.detach(); return { row, trace, main };
}
const phase = (page) => page.evaluate(() => window.match?.phase?.kind ?? null).catch(() => null);
const until = async (f, ms = 60000, every = 100) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, every)); } throw new Error("timeout " + f); };
async function boss(page, { id = "gingerbread", q = "" } = {}) {
  await page.goto(`${URL0}/?nolanding&debug&boss=${id}${q}`);
  await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60000 });
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await until(async () => (await phase(page)) === "play", 90000);
}
/** A quiet move the game takes. */
const move = async (page) => page.evaluate(() => { const m = window.match; return { fen: m.phase.board.fen, allowed: m.runner?.crowdAllowed?.() ?? null }; }).then(({ fen, allowed }) => { const c = new Chess(fen); const l = c.moves({ verbose: true }).filter((m) => (!allowed || allowed.includes(m.lan)) && !m.promotion); return (l.find((m) => !m.captured && m.piece === "n") ?? l.find((m) => !m.captured) ?? l[0]); });
/** A square's middle on the first big board. */
const at = (page, sq, i = 0) => page.evaluate(([sq, i]) => { const e = document.querySelectorAll(".hb-board")[i]; const r = e.getBoundingClientRect(); const w = e.closest(".hb").classList.contains("orientation-white"); const f = sq.charCodeAt(0) - 97, k = +sq[1] - 1; return { x: r.left + ((w ? f : 7 - f) + 0.5) * r.width / 8, y: r.top + ((w ? 7 - k : k) + 0.5) * r.height / 8 }; }, [sq, i]);
async function tap(page, p) { if (VIEW === "phone") await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); }
module.exports = { open, measure, phase, until, boss, move, at, tap, VIEW, URL0, RATE, MS, Chess };
```

</details>

<details><summary>boss.cjs</summary>

```js
// node boss.cjs [boss id]: rest, a drag held and moved, a move by taps and the boss's turn.
const { open, measure, phase, until, boss, move, at, tap, VIEW } = require("./lib.cjs");
(async () => {
  const id = process.argv[2] || "gingerbread"; const only = (process.argv[3] || "rest,drag,play").split(",");
  const { b, page } = await open(); await boss(page, { id });
  await page.waitForTimeout(7000);
  if (only.includes("rest")) await measure(b, page, "boss " + id, "rest");
  if (only.includes("drag")) {
    const m = await move(page); const p = await at(page, m.from);
    const act = async () => { const c = await page.context().newCDPSession(page); const send = (t, x, y) => VIEW === "phone" ? c.send("Input.dispatchTouchEvent", { type: t === "down" ? "touchStart" : t === "up" ? "touchEnd" : "touchMove", touchPoints: t === "up" ? [] : [{ x, y }] }) : c.send("Input.dispatchMouseEvent", { type: t === "down" ? "mousePressed" : t === "up" ? "mouseReleased" : "mouseMoved", x, y, button: "left", buttons: t === "up" ? 0 : 1, clickCount: 1 });
      await send("down", p.x, p.y); const t0 = Date.now(); let i = 0; while (Date.now() - t0 < 5000) { i++; await send("move", p.x + 60 * Math.sin(i / 10), p.y - 80 + 60 * Math.cos(i / 10)); await new Promise((r) => setTimeout(r, 8)); }
      await send("move", p.x, p.y); await send("up", p.x, p.y); return { moves: i }; };
    act.exact = true; await measure(b, page, "boss " + id, "dragging", { act });
  }
  if (only.includes("play")) {
    const act = async () => { const m = await move(page); await tap(page, await at(page, m.from)); await page.waitForTimeout(150); await tap(page, await at(page, m.to)); const kinds = []; const t0 = Date.now(); while (Date.now() - t0 < 6000) { const k = await page.evaluate(() => { const p = window.match?.phase; return p ? p.kind + (p.thinking ? ":thinking" : "") : "none"; }); if (kinds.at(-1)?.k !== k) kinds.push({ k, t: Date.now() - t0 }); if (k === "play" && kinds.length > 2) break; await page.waitForTimeout(50); } return { m: m.lan, kinds }; };
    act.exact = true; await measure(b, page, "boss " + id, "play", { act });
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
```

</details>

<details><summary>latpre.cjs</summary>

```js
// Tap-to-picture in a fresh battle with one thing off from the start (the delay sticks once it's there, so each needs its own battle).
// node latpre.cjs <none|bob|clock|loop|bob+clock|...> [boss id]
const { open, boss, at, tap, VIEW, RATE } = require("./lib.cjs");
const CSS = { bob: ".you-pawn-bob{animation:none!important}", clock: ".timer-bar{display:none!important}", king: ".god-king{display:none!important}", figure: ".boss-char{display:none!important}", filters: "*{filter:none!important;backdrop-filter:none!important}" };
(async () => { const off = (process.argv[2] || "none").split("+"); const { b, page } = await open();
  await page.addInitScript(([css, loop]) => { const add = () => { const s = document.createElement("style"); s.textContent = css; document.documentElement.append(s); }; if (document.documentElement) add(); else addEventListener("DOMContentLoaded", add);
    // (The boss's sprite loop held to 10 a second: its callback is the one that reads "data-anim" and drawnAt; told apart by its source.)
    if (loop) { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => (/data-frame|runSeen|toggleAttribute|putImageData/.test(String(cb)) || cb.__slow ? setTimeout(() => raf(cb), 84) : raf(cb)); } }, [off.map((o) => CSS[o] ?? "").join(""), off.includes("loop")]);
  await boss(page, { id: process.argv[3] || "gingerbread", q: "&clock=600" }); await page.waitForTimeout(6000);
  if (RATE > 1) { const c = await page.context().newCDPSession(page); await c.send("Emulation.setCPUThrottlingRate", { rate: RATE }); }
  await page.evaluate(() => { window.__ev = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "pointerdown") window.__ev.push(e.duration); }).observe({ type: "event", durationThreshold: 16 }); });
  const p = await at(page, "b1"); for (let i = 0; i < 30; i++) { await tap(page, p); await page.waitForTimeout(150 + 7 * i); } await page.waitForTimeout(200);
  const e = (await page.evaluate(() => window.__ev.slice())).sort((a, b) => a - b); console.log(`boss ${VIEW} x${RATE} off: ${off.join("+").padEnd(18)} tap to picture median ${e[e.length >> 1]} ms, min ${e[0]}, max ${e.at(-1)} (${e.length} of 30)`); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
```

</details>

<details><summary>draglat.cjs</summary>

```js
// How far a dragged piece trails the finger: each touch (or mouse) move's time to the screen, from the browser's own EventLatency trace events.
// node draglat.cjs boss|two [boss id]
const { open, boss, at, until, VIEW, URL0, RATE } = require("./lib.cjs");
(async () => { const where = process.argv[2] || "boss"; const { b, page } = await open();
  if (where === "boss") { await boss(page, { id: process.argv[3] || "gingerbread", q: "&clock=600" }); await page.waitForTimeout(6000); } else { await page.goto(`${URL0}/?nolanding&debug&twoboards=1&brain=stockfish`); await until(() => page.evaluate(() => !!window.twoBoards?.waiting(0) && !!window.twoBoards?.waiting(1)).catch(() => false), 90000); await page.waitForTimeout(2500); }
  const c = await page.context().newCDPSession(page); if (RATE > 1) await c.send("Emulation.setCPUThrottlingRate", { rate: RATE }); const p = await at(page, "b1");
  const send = (t, x, y) => VIEW === "phone" ? c.send("Input.dispatchTouchEvent", { type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[t], touchPoints: t === "up" ? [] : [{ x, y }] }) : c.send("Input.dispatchMouseEvent", { type: { down: "mousePressed", move: "mouseMoved", up: "mouseReleased" }[t], x, y, button: "left", buttons: t === "up" ? 0 : 1, clickCount: 1 });
  await b.startTracing(page, { categories: ["cc", "benchmark", "input", "latencyInfo"] }); await send("down", p.x, p.y); const t0 = Date.now(); let i = 0; while (Date.now() - t0 < 5000) { i++; await send("move", p.x + 60 * Math.sin(i / 8), p.y - 90 + 60 * Math.cos(i / 8)); await page.waitForTimeout(14); } await send("move", p.x, p.y); await send("up", p.x, p.y);
  const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents; const open_ = new Map(), out = new Map();
  for (const e of tr.filter((e) => e.name === "EventLatency").sort((a, b) => a.ts - b.ts)) { const id = `${e.pid}:${e.id2?.local ?? e.id}`; if (e.ph === "b") open_.set(id, e); else if (e.ph === "e" && open_.has(id)) { const s = open_.get(id); open_.delete(id); const k = s.args?.event_latency?.event_type ?? "?"; (out.get(k) ?? out.set(k, []).get(k)).push((e.ts - s.ts) / 1000); } }
  for (const [k, v] of out) if (/MOVE|DRAG|PRESS/.test(k)) { v.sort((a, b) => a - b); console.log(`${where} ${VIEW} x${RATE} ${URL0.slice(-4)} ${k}: ${v.length} events, to the screen median ${v[v.length >> 1].toFixed(0)} ms, p95 ${v[Math.floor(v.length * 0.95)].toFixed(0)} ms (${i} moves sent)`); } await b.close(); })().catch((e) => { console.error(e); process.exit(1); });
```

</details>

<details><summary>pace.cjs</summary>

```js
// The boss's shown figure over 12 s at rest: how many different pictures it showed, in what order, and the gaps between changes. node pace.cjs [boss id]
const { open, boss, URL0, VIEW } = require("./lib.cjs");
(async () => { const { b, page } = await open(); await page.addInitScript(() => { const P = CanvasRenderingContext2D.prototype, o = P.putImageData; window.__d = []; P.putImageData = function (im, ...a) { if (window.__rec && this.canvas.offsetParent !== null && this.canvas.closest(".boss-char")) { let h = 0; const d = im.data; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; window.__d.push([performance.now(), h]); } return o.call(this, im, ...a); }; });
  await boss(page, { id: process.argv[2] || "gingerbread", q: "&clock=600" }); await page.waitForTimeout(6000); await page.evaluate(() => { window.__rec = true; }); await page.waitForTimeout(12000); const d = await page.evaluate(() => window.__d);
  const g = d.slice(1).map((x, i) => x[0] - d[i][0]).sort((a, c) => a - c); console.log(`${URL0.slice(-4)} ${VIEW} ${process.argv[2] || "gingerbread"}: ${d.length} draws (${(d.length / 12).toFixed(1)}/s), ${new Set(d.map((x) => x[1])).size} different pictures, gap median ${g[g.length >> 1]?.toFixed(0)} ms, p5 ${g[Math.floor(g.length * 0.05)]?.toFixed(0)}, p95 ${g[Math.floor(g.length * 0.95)]?.toFixed(0)}, max ${g.at(-1)?.toFixed(0)}`); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
```

</details>

<details><summary>hidden.cjs</summary>

```js
// Which animated figures on a boss battle's screen are laid out, and how often each redraws while hidden.
const { open, boss, VIEW } = require("./lib.cjs");
(async () => { const { b, page } = await open(); await boss(page, { id: process.argv[2] || "gingerbread" }); await page.waitForTimeout(3000);
  const r = await page.evaluate(async () => { const orig = CanvasRenderingContext2D.prototype.putImageData; const n = new Map(); CanvasRenderingContext2D.prototype.putImageData = function (...a) { n.set(this.canvas, (n.get(this.canvas) ?? 0) + 1); return orig.apply(this, a); }; await new Promise((ok) => setTimeout(ok, 5000)); CanvasRenderingContext2D.prototype.putImageData = orig;
    return [...n].map(([c, k]) => ({ perS: k / 5, cls: c.className, parent: c.parentElement?.className, shown: c.getClientRects().length > 0, w: c.width, h: c.height, connected: c.isConnected, hiddenBy: (() => { for (let e = c; e; e = e.parentElement) if (getComputedStyle(e).display === "none") return e.className; return null; })() })); });
  const an = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => { const e = a.effect?.target; return `${a.animationName ?? a.transitionProperty ?? "waapi"} on ${e?.tagName}.${typeof e?.className === "string" ? e.className.slice(0, 40) : ""}${a.effect.pseudoElement ?? ""} shown=${!!e?.getClientRects().length}`; }));
  console.log(VIEW, JSON.stringify(r, null, 1), an); await b.close(); })().catch((e) => { console.error(e); process.exit(1); });
```

</details>

<details><summary>heart.cjs</summary>

```js
// Phase 2 of the Hidden Boss, the first 5 s of your first turn (your heart draining): rows from lib.measure plus the heart's size on screen. node heart.cjs
const { open, measure, phase, until, URL0, VIEW } = require("./lib.cjs"); process.env.PURE = "1";
(async () => { const { b, page } = await open();
  await page.route("**/api/me*", async (r) => { if (!["GET", "POST"].includes(r.request().method())) return r.continue(); try { const res = await r.fetch(); const body = await res.json().catch(() => null); await r.fulfill({ response: res, json: body ? { ...body, admin: true } : body }); } catch {} });
  const me = page.waitForResponse((r) => r.url().includes("/api/me")); await page.goto(`${URL0}/bosses?debug&nolanding&phase=2`); await me; await page.waitForTimeout(600);
  await page.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: /^Hidden Boss/ }).click(); await until(async () => (await phase(page)) === "phaseChange", 60000); await until(() => page.evaluate(() => !!window.match.simul?.playing), 90000); await page.waitForTimeout(400);
  const px = await page.evaluate(() => { const r = document.querySelector(".rc-heart.draining svg").getBoundingClientRect(); return { css: +r.height.toFixed(1), dpr: devicePixelRatio, drainPx: +(r.height * devicePixelRatio * 6 / 9).toFixed(1) }; });
  const log = console.log; console.log = () => {}; const { row: r } = await measure(b, page, "simul", "draining", { ms: 4500 }); console.log = log;
  const at = await page.evaluate(() => document.querySelector(".rc-heart.draining")?.dataset.drain ?? null);
  console.log(`${URL0.slice(-4)} ${VIEW} heart ${JSON.stringify(px)} | busy ${r.busyPct}% script ${r.scriptMs} styles ${r.styles}/s ${r.styleMs} ms layouts ${r.layouts}/s ${r.layoutMs} ms paints ${r.paints}/s ${r.paintMs} ms layerize ${r.layerize} ms/s, drain at the end ${at}`); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
```

</details>

<details><summary>latsim.cjs</summary>

```js
// Tap to picture in the Hidden Boss's phase 2, 30 taps on your own piece (picked up, put down), on your first turn. node latsim.cjs
const { open, phase, until, tap, URL0, VIEW } = require("./lib.cjs");
(async () => { const { b, page } = await open();
  await page.route("**/api/me*", async (r) => { if (!["GET", "POST"].includes(r.request().method())) return r.continue(); try { const res = await r.fetch(); const body = await res.json().catch(() => null); await r.fulfill({ response: res, json: body ? { ...body, admin: true } : body }); } catch {} });
  const me = page.waitForResponse((r) => r.url().includes("/api/me")); await page.goto(`${URL0}/bosses?debug&nolanding&phase=2`); await me; await page.waitForTimeout(600);
  await page.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: /^Hidden Boss/ }).click(); await until(async () => (await phase(page)) === "phaseChange", 60000); await until(() => page.evaluate(() => !!window.match.simul?.playing), 90000); await page.waitForTimeout(400);
  await page.evaluate(() => { window.__ev = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "pointerdown") window.__ev.push(e.duration); }).observe({ type: "event", durationThreshold: 16 }); });
  const p = await page.evaluate(() => { const e = [...document.querySelectorAll(".rc-big piece.white")].map((x) => x.getBoundingClientRect()).sort((a, b) => b.y - a.y)[0]; return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; });
  const half = []; for (let i = 0; i < 30; i++) { await tap(page, p); await page.waitForTimeout(110 + 7 * i); if (i === 17) half.push(await page.evaluate(() => window.__ev.length)); } await page.waitForTimeout(200);
  const med = (l) => { const s = [...l].sort((a, c) => a - c); return s[s.length >> 1]; }; const e = await page.evaluate(() => window.__ev); console.log(`${URL0.slice(-4)} phase 2 ${VIEW}: tap to picture median ${med(e)} ms (heart draining ${med(e.slice(0, half[0]))}, after ${med(e.slice(half[0]))}), max ${Math.max(...e)} (${e.length} of 30 took 16 ms or more)`); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
```

</details>

<details><summary>ten2.cjs</summary>

```js
// Ten minutes in a boss battle against bots' room, a move of yours each turn: heap after a forced collection, DOM nodes, listeners each minute,
// and HTTP requests and socket messages a minute. node ten.cjs [minutes] [boss id]
const { open, boss, phase, move, URL0 } = require("./lib.cjs");
(async () => { const M = Number(process.argv[2] || 10); const { b, page } = await open(); let http = 0, ws = 0; const urls = new Map(); page.on("request", (r) => { http++; const k = new URL(r.url()).pathname.replace(/[0-9a-f-]{8,}/g, "*"); urls.set(k, (urls.get(k) ?? 0) + 1); }); page.on("websocket", (s) => { s.on("framesent", () => ws++); s.on("framereceived", () => ws++); });
  await boss(page, { id: process.argv[3] || "gingerbread" }); const c = await page.context().newCDPSession(page); await c.send("Performance.enable"); await c.send("HeapProfiler.enable"); await page.evaluate(() => { window.__same = 1; }); let battles = 1, moves = 0, last = ""; const t0 = Date.now(); let next = 0; http = 0; ws = 0; urls.clear();
  while (Date.now() - t0 <= M * 60000) { if (Date.now() - t0 >= next * 60000) { await c.send("HeapProfiler.collectGarbage"); const m = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])); console.log(`min ${next}: heap ${(m.JSHeapUsedSize / 1048576).toFixed(1)} MB, nodes ${m.Nodes}, listeners ${m.JSEventListeners}, battles ${battles}, same page ${await page.evaluate(() => !!window.__same)}, moves ${moves}, http ${http}, socket ${ws}`); next++; }
    const k = await phase(page); if (k === "results") { await page.waitForTimeout(3000); await page.getByRole("button", { name: "Play again" }).click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500); const st = page.getByRole("main").getByRole("button", { name: "START" }); if (await st.isVisible().catch(() => false)) await st.click().catch(() => {}); if ((await phase(page)) !== "results") battles++; continue; } if (k === "play") { const f = await page.evaluate(() => window.match.phase.board?.fen); if (f && f !== last) { last = f; await page.waitForTimeout(300); try { const m = await move(page); await page.evaluate((x) => window.match.submit(x), m.lan); moves++; } catch {} } } await page.waitForTimeout(300); }
  console.log("requests by path:", [...urls].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${v} ${k}`).join(", ")); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
```

</details>

<details><summary>bubble.cjs</summary>

```js
// The speech bubble's search for its place (speech.tsx's 100 ms check): how often it runs while a line is up, its time, the layouts and style passes
// inside it, and whether the bubble ended up anywhere else. Then the same length of time with no line. node bubble.cjs boss|king [boss id]
const { open, boss, until, VIEW, URL0, RATE } = require("./lib.cjs");
(async () => { const who = process.argv[2] || "boss", id = process.argv[3] || "gingerbread"; const { b, page } = await open(); const sel = who === "boss" ? ".boss-side .bc-bubble" : ".gk-bubble";
  await page.addInitScript((sel) => { const si = window.setInterval.bind(window); window.__r = []; window.setInterval = (f, ms, ...a) => si(ms === 100 && /speech-wait|fit1/.test(String(f)) ? () => { const e = document.querySelector(sel); const at = () => { const q = document.querySelector(sel); if (!q) return ""; const s = q.style; return [s.left, s.top, s.width, q.className, q.dataset.tail].join(","); }; if (!window.__on2) return f(); const was = at(), n = window.__r.length; performance.mark("bub" + n); const t = performance.now(); f(); const d = performance.now() - t; performance.measure("bubble-check", "bub" + n); window.__r.push({ t, d, changed: at() !== was, place: at(), up: !!e }); } : f, ms, ...a); }, sel);
  await boss(page, { id, q: "&clock=600" }); await page.waitForTimeout(7000); const c = await page.context().newCDPSession(page); if (RATE > 1) await c.send("Emulation.setCPUThrottlingRate", { rate: RATE }); await c.send("Performance.enable");
  const met = async () => Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const win = async (label, line) => { await page.evaluate(() => { window.__r = []; }); await b.startTracing(page, { categories: ["devtools.timeline", "blink.user_timing"] }); if (line) await page.evaluate(([w, l]) => { window.__on2 = true; window[w === "boss" ? "sayBoss" : "sayKing"](l); }, [who, line]); await page.waitForTimeout(line ? 500 : 0); const a = await met(); const t0 = Date.now(); await page.waitForTimeout(2500); const z = await met(), s = (Date.now() - t0) / 1000; const up = await page.evaluate((q) => { const e = document.querySelector(q); return !!e?.getClientRects().length; }, sel); const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents; const r = await page.evaluate(() => { window.__on2 = false; return window.__r; });
    const ms = tr.filter((e) => e.name === "bubble-check"); const spans = []; const o = new Map(); for (const e of ms) { const k = e.id2?.local ?? e.id; if (e.ph === "b") o.set(k, e.ts); else if (e.ph === "e" && o.has(k)) spans.push([o.get(k), e.ts]); } const within = (n) => tr.filter((e) => e.name === n && spans.some(([x, y]) => e.ts >= x && e.ts <= y)); const L = within("Layout"), U = within("UpdateLayoutTree"); const d = r.map((x) => x.d).sort((x, y) => x - y); const q = (l, p) => l.length ? l[Math.min(l.length - 1, Math.floor(l.length * p))].toFixed(2) : "-"; const dur = (l) => l.reduce((x, e) => x + (e.dur ?? 0), 0) / 1000;
    console.log(`${label.padEnd(8)} ${who} ${VIEW} x${RATE}: bubble shown ${up}; busy ${(((z.TaskDuration - a.TaskDuration) / s) * 100).toFixed(1)}%, script ${(((z.ScriptDuration - a.ScriptDuration) * 1000) / s).toFixed(1)} ms/s, layouts ${((z.LayoutCount - a.LayoutCount) / s).toFixed(1)}/s, styles ${((z.RecalcStyleCount - a.RecalcStyleCount) / s).toFixed(1)}/s | checks ${r.length} in ${s.toFixed(1)}+0.5 s, each median ${q(d, 0.5)} ms, p95 ${q(d, 0.95)}, max ${q(d, 1)}, in all ${d.reduce((x, y) => x + y, 0).toFixed(1)} ms; inside them ${L.length} layouts (${dur(L).toFixed(1)} ms), ${U.length} style passes (${dur(U).toFixed(1)} ms) over ${spans.length} spans; runs that changed anything ${r.filter((x) => x.changed).length}; places ${new Set(r.map((x) => x.place)).size}`); };
  await win("no line", ""); await win("line", "You will never beat me, little pawn. My gumdrops are all in a row."); await page.waitForTimeout(6000); await win("line", "Is that all?"); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
```

</details>

<details><summary>bubble2.cjs</summary>

```js
// The bubble's whole placement (the first search as a line or a screen appears, and every check after it) through real turns, from the CPU profile: moves of
// yours and the boss's replies for 24 s, with a line always up (LINE=0: none said by the probe). node bubble2.cjs boss|king [boss id] [extra query]
const { open, boss, phase, move, VIEW, RATE } = require("./lib.cjs");
(async () => { const who = process.argv[2] || "boss", id = process.argv[3] || "gingerbread"; const { b, page } = await open(); const sel = who === "boss" ? ".boss-side .bc-bubble" : ".gk-bubble";
  // (Each 100 ms check: did the bubble's place, width, tail or class differ after it?)
  await page.addInitScript((sel) => { const si = window.setInterval.bind(window); window.__n = [0, 0]; window.setInterval = (f, ms, ...a) => si(ms === 100 && /speech-wait|fit1/.test(String(f)) ? () => { const at = () => { const q = document.querySelector(sel); return q ? [q.style.left, q.style.top, q.style.width, q.className, q.dataset.tail].join() : ""; }; const was = at(); f(); window.__n[0]++; if (at() !== was) window.__n[1]++; } : f, ms, ...a); }, sel);
  await boss(page, { id, q: "&clock=600" + (process.argv[4] || "") }); await page.waitForTimeout(6000);
  const c = await page.context().newCDPSession(page); if (RATE > 1) await c.send("Emulation.setCPUThrottlingRate", { rate: RATE }); await c.send("Debugger.enable"); const src = new Map(); await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 200 }); await c.send("Profiler.start");
  await page.evaluate(() => { window.__n = [0, 0]; }); const t0 = Date.now(); let last = "", moves = 0, said = 0, i = 0; while (Date.now() - t0 < 24000) { if (process.env.LINE !== "0" && Date.now() - said > 2500) { said = Date.now(); await page.evaluate(([w, l]) => window[w === "boss" ? "sayBoss" : "sayKing"]?.(l), [who, ["You will never beat me, little pawn.", "Is that all?", "My gumdrops are all in a row, and yours are not."][i++ % 3]]); }
    if (await phase(page) === "play") { const f = await page.evaluate(() => window.match.phase.board?.fen); if (f && f !== last) { last = f; await page.waitForTimeout(500); try { const m = await move(page); await page.evaluate((x) => window.match.submit(x), m.lan); moves++; } catch {} } } await page.waitForTimeout(100); }
  const { profile: p } = await c.send("Profiler.stop"); const S = (p.endTime - p.startTime) / 1e6; const by = new Map(p.nodes.map((n) => [n.id, n])); for (const n of p.nodes) for (const k of n.children ?? []) by.get(k).parent = n;
  const text = async (f) => { if (!f.url.startsWith("http")) return ""; if (!src.has(f.scriptId)) src.set(f.scriptId, (await c.send("Debugger.getScriptSource", { scriptId: f.scriptId }).catch(() => ({ scriptSource: "" }))).scriptSource.split("\n")); return (src.get(f.scriptId)[f.lineNumber] ?? "").slice(f.columnNumber, f.columnNumber + 420); };
  const kind = new Map(); for (const n of p.nodes) { const s = await text(n.callFrame); kind.set(n.id, /getClientRects\(\)\.length\)return;let|getClientRects\(\)\.length\)return;const/.test(s.slice(0, 160)) && s.includes("fit1") ? "place" : null); }
  const inside = new Map(); const isIn = (n) => { if (!n) return false; if (inside.has(n.id)) return inside.get(n.id); const r = kind.get(n.id) === "place" || isIn(n.parent); inside.set(n.id, r); return r; };
  let t = 0, tot = 0; const bursts = []; let cur = null; const self = new Map(); p.samples.forEach((s, k) => { const d = p.timeDeltas[k + 1] ?? 0; t += p.timeDeltas[k]; const n = by.get(s); if (isIn(n)) { tot += d; const nm = n.callFrame.functionName || "(anon)"; self.set(nm, (self.get(nm) ?? 0) + d); if (cur && t - cur.end < 1500) { cur.ms += d / 1000; cur.end = t + d; } else bursts.push((cur = { at: t, end: t + d, ms: d / 1000 })); } }); bursts.sort((x, y) => y.ms - x.ms);
  console.log(`${who} ${id} ${VIEW} x${RATE}: ${S.toFixed(0)} s, ${moves} moves; the placement's functions found ${[...kind.values()].filter(Boolean).length}; ${(tot / 1000).toFixed(0)} ms in all, ${(tot / 1000 / S).toFixed(1)} ms/s; ${bursts.length} runs seen, longest ${bursts.slice(0, 6).map((x) => x.ms.toFixed(1)).join(", ")} ms; runs over 8 ms ${bursts.filter((x) => x.ms > 8).length}; inside: ${[...self].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}`).join(", ")}`); const n = await page.evaluate(() => window.__n); console.log(`  checks ${n[0]}, of them ${n[1]} changed anything`); await b.close(); })().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
```

</details>

## The trial patches

<details><summary>Findings 1 and 3 together</summary>

```diff
diff --git a/packages/app/src/components/BossCharacter.tsx b/packages/app/src/components/BossCharacter.tsx
index cd917ccb..d29a1ac0 100644
--- a/packages/app/src/components/BossCharacter.tsx
+++ b/packages/app/src/components/BossCharacter.tsx
@@ -6,7 +6,8 @@ import { BOSS_KITS, artOf, bossKit, bossKitOf, liveKit, placeFacing, type BossKi
 import { growingRun } from "./RecluseChild.ts";
 // (Every boss's screen, for his prewarm and reset; and Chandy's weapon screen and the Stranger's storm sheets, with no hook yet.)
 import { ChandyLook, bossUi, everyBossUi, keepStranger, releaseStranger } from "./BossPowers.tsx";
-import { figure, onResetBeats, setFigureRun, suit } from "./boss-figure.ts";
+import { figure, figureWakes, wakeFigures, onResetBeats, setFigureRun, suit } from "./boss-figure.ts";
+import { useMedia } from "./QuickChat.tsx";
 import { stanceAt } from "../characters/stance.ts";
 import { type Anim, type Character, type Frame } from "../characters/sprite.ts";
 import type { Facing } from "../characters/sprite-kit.ts";
@@ -144,7 +145,7 @@ export function figureRestBox(cv: Element, ch: Character, mirrored: boolean): {
 
 /** `who`: the boss whose run it is (a cast's), so on a floor of several only his figure plays it (inPlaceRun); unnamed, any figure with its animations. */
 export function playInPlace(key: string, anims: readonly string[], since = Date.now(), move?: FigureMove, who?: string) {
-  if (inPlace.run?.key !== key) inPlace.run = { key, since, anims, move, ...(who ? { who } : {}) };
+  if (inPlace.run?.key !== key) { inPlace.run = { key, since, anims, move, ...(who ? { who } : {}) }; wakeFigures(); }
 }
 /**
  * The run in place a Battle Tower figure plays now (TowerBar.tsx Figure: a floor of several draws its own figures, not this file's), if it
@@ -165,7 +166,7 @@ export function inPlaceRun(ch: Character, name: string, now: number): { anim: st
 }
 /** Ends a run in place started with a key beginning `prefix`, if it's the one on (Dash's stall slam, cut short as your move goes in). */
 export function stopInPlace(prefix: string) {
-  if (inPlace.run?.key.startsWith(prefix)) inPlace.run = null;
+  if (inPlace.run?.key.startsWith(prefix)) { inPlace.run = null; wakeFigures(); }
 }
 /** What a run in place shows at `now`, or null once it's over (or before it starts). */
 function inPlaceShowing(ch: Character, now: number): { anim: string; frame: number; tag: string } | null {
@@ -501,10 +502,20 @@ function Character({ boss, stage, result, place, muteFall, yourTurn = false, chi
         box.current?.setAttribute("data-look", look);
         cue(s);
       }
-      raf = requestAnimationFrame(draw);
+      // TRIAL: asleep until the picture next changes (GodKing.tsx's own way), awake every frame only while a run moves him; a run that
+      // starts wakes him (figureWakes).
+      if (inPlace.run?.move && inPlaceShowing(kit.ch, now)) return void (raf = requestAnimationFrame(draw));
+      const idAt = (t: number) => { const q = pick(t).s; return `${q.anim}:${q.frame}:${suitOn(kit, t)}`; };
+      const is = idAt(now);
+      let wait = 16;
+      while (wait < 500 && idAt(now + wait) === is) wait += 16;
+      timer = setTimeout(() => (raf = requestAnimationFrame(draw)), Math.max(0, wait - 16));
     };
+    let timer: ReturnType<typeof setTimeout> | undefined;
+    const wake = () => { clearTimeout(timer); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
     draw();
-    return () => cancelAnimationFrame(raf);
+    figureWakes.add(wake);
+    return () => { figureWakes.delete(wake); clearTimeout(timer); cancelAnimationFrame(raf); };
   }, [kit, beat?.key, beat?.anim, beat?.loop, since]);
   // Its line for this moment goes into its voice: it waits its turn and stays up its time, whatever the screen does
   // next (the boss's turn ends, a power's moment begins). A move that brings a power's moment says nothing of its
@@ -739,10 +750,11 @@ export function BossSide({ match, children }: { match: GameView; children?: Comp
     if (!name) return;
     return watchSides(el.current, () => fitSides(el.current, name));
   }, [name]);
+  const sides = useMedia(SIDES);
   if (!hasCharacter(match)) return null;
   return (
     <div ref={el} class="boss-side">
-      <BossCharacter match={match} place="side" />
+      {sides && <BossCharacter match={match} place="side" />}
       {children}
     </div>
   );
diff --git a/packages/app/src/components/boss-figure.ts b/packages/app/src/components/boss-figure.ts
index cb700566..16729c56 100644
--- a/packages/app/src/components/boss-figure.ts
+++ b/packages/app/src/components/boss-figure.ts
@@ -12,10 +12,13 @@ import { battleStarts } from "../characters/said.ts";
  * fall lines are quiet meanwhile (his phase 2 says its own). Runs in place (playInPlace) still play over it. Cleared by a
  * new battle (resetBeats). `talks`: its beat's lines are said as usual meanwhile (the Hidden Boss's child growing up).
  */
+export const figureWakes = new Set<() => void>();
+export const wakeFigures = () => figureWakes.forEach((f) => f());
 export type FigureRun = { since: number; anims: readonly (string | { readonly anim: string; readonly ms: number })[]; loop: string; before?: string; talks?: boolean };
 export const figure: { run: FigureRun | null } = { run: null };
 export function setFigureRun(run: FigureRun | null) {
   figure.run = run;
+  wakeFigures();
 }
 
 /**
@@ -27,6 +30,7 @@ export function setFigureRun(run: FigureRun | null) {
 export const suit: { at: number | null } = { at: null };
 export function setSuitAt(at: number | null) {
   suit.at = at;
+  wakeFigures();
 }
 
 /** What else a new battle clears: registered by the modules that keep a battle's state (BossCharacter.tsx), as they load. */
diff --git a/packages/app/src/screens/Boss.tsx b/packages/app/src/screens/Boss.tsx
index 1829f4dd..d262fd6e 100644
--- a/packages/app/src/screens/Boss.tsx
+++ b/packages/app/src/screens/Boss.tsx
@@ -111,13 +111,14 @@ export function BossBar({ boss, match, move }: { boss: BossView; match?: GameVie
   // (Test link ?barslot=1: the prop's room outlined, so a screenshot shows it.)
   const slot = testParams().get("barslot") === "1";
   // (A prop drawn at his feet beside the board on a computer, BossUi.sideProp: the bar's room left empty, keeping its size.)
-  const atFeet = useMedia(SIDES) && char && !!bossUi(boss)?.sideProp;
+  const wideFig = useMedia(SIDES);
+  const atFeet = wideFig && char && !!bossUi(boss)?.sideProp;
   return (
     // (A phone's name column starts this far right of its usual place, for a figure that reaches past it: kits.ts barName.)
     // (`mc-room`: a battle with match challenges keeps their tab's room at the bar's bottom right, so his prop sits left of it.)
     // (A long name's column may be wider on a phone, where the bar has room: kits.ts barNameRoom.)
     <div class={`boss-bar${char ? " has-char" : ""}${slot ? " barslot" : ""}${match?.challenges ? " mc-room" : ""}`} style={{ "--bc-name": `${bossKit(boss.name)?.barName ?? 0}px`, ...(bossKit(boss.name)?.barNameRoom ? { "--bc-name-room": `${bossKit(boss.name)!.barNameRoom}px` } : {}) }} role="status" aria-label={`${boss.name}, threat ${boss.threat} of 5`}>
-      {char && <BossCharacter match={match!} place="bar" />}
+      {char && !wideFig && <BossCharacter match={match!} place="bar" />}
       <span class={`boss-icon${char ? " boss-icon-face" : ""}`} aria-hidden="true">
         <BossFace boss={boss} live />
       </span>
```

</details>

<details><summary>Finding 2 alone</summary>

```diff
diff --git a/packages/app/src/components/RecluseHearts.tsx b/packages/app/src/components/RecluseHearts.tsx
index 036ca237..f7891318 100644
--- a/packages/app/src/components/RecluseHearts.tsx
+++ b/packages/app/src/components/RecluseHearts.tsx
@@ -21,6 +21,8 @@ const PATHS = { o: path("O"), r: path("R"), h: path("H"), d: path("D"), fill: pa
 /** The rows the heart's red fills (its outline above and below): a drained heart's line runs down them. */
 const FILL_TOP = 1;
 const FILL_END = 7;
+/** TRIAL: the drain drawn in this many steps, one screen pixel each at most. */
+const STEPS = 96;
 
 /**
  * One heart: full, the empty slot a cut one leaves, or draining (`drain`, 0 to 1): from the top down to that share of its red's rows it
@@ -99,7 +101,7 @@ export function Hearts({ b, now, clock = now }: { b: Pick<SimulBoardView, "heart
         const draining = drain !== null && i === lost;
         return (
           <span key={i} class={`rc-heart${i >= lost ? " full" : ""}${draining ? " draining" : ""}`} data-drain={draining ? drain.toFixed(2) : undefined}>
-            <HeartArt empty={i < lost} drain={draining ? drain : 0} />
+            <HeartArt empty={i < lost} drain={draining ? Math.floor(drain * STEPS) / STEPS : 0} />
             {look && i === lost - 1 && <Cut look={look} drained={b.you} />}
           </span>
         );
```

</details>
