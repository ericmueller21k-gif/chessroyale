# Squads hunt (finder 4), Dec 22, 2026

Measured on `996c5fd5` (nothing in Squads' own files differs between it and `0af32cb7`, main's newest when this was written). Production build, local server only, phone 390 × 844 and
laptop 1366 × 768, normal speed throughout: I never needed the 4x slowdown. No game code was changed.

**In short:** Squads is light to draw. A round keeps the main thread 5 to 9% busy on both screens, with no long task, and memory is flat over ten minutes. What's wasted is on the wire and
in storage: **about a quarter of the messages and a third of the bytes carry clocks the app doesn't use**, and with one person in the lobby **96% of saves write the lobby again unchanged**.
None of the fixes below would be felt as smoother play. The longest waits come from the format's own timings, and those are Eric's to change (see "For Eric").

## Known items

| Known item | Now |
| --- | --- |
| perf-battle 1: the timer bar laying the page out every frame | **Fixed.** The bar is a transform animation now. Relay on your move: 3 layouts a second |
| perf-battle 3: the vote rendering the whole screen every frame | **Fixed** in the code: `packages/app/src/screens/Vote.tsx:229` now wakes only at the vote's own moments (`useNowAt`) |
| perf-battle 3, the pawns' twist (`ia-twist`, `packages/app/src/styles.css:10795`, the Gift-Wrap Tube) | **Still there** when someone in the vote wears one. Laptop: 21 layouts a second as is, 0.4 with every animation paused, main thread 47 → 30 ms a second. I paused all animations together, not the twist alone. Small at normal speed (the vote is 10% busy) |
| The whole-screen draw on every message (`App.tsx:859`, `SquadsClient.emit()`) | **Still there, and cheap**: 1.6 ms on the phone, 2.0 ms on the laptop for a draw where nothing changed |
| `notes/playtest-core-2026-12-21.md` | Left out, as asked |

## Findings, best first

### 1. The clocks are sent to everyone twice a half, and the app ignores them
- **Where:** `packages/server/src/squads-lobby.ts:1416` (a half starts) and `:1873` (a half ends), through `sendClocks` (`:1432`). The app's only use: `squadClocks`, `packages/app/src/squads-view.ts:404`.
- **What:** every half of every match sends all eight squads' clocks to everyone. For a squad in a live match the app works the clock out from that match's own bank (already in `turn` and
  `half`) and drops the sent one. For the other squads the value is the one the last `lobby` message already gave.
- **Now:** ten real minutes on a phone (Blitz): 428 of 1,905 messages (**22%**) and 303 of 978 KB (**31%**). In the model of round 1: 73 of 255 messages a minute (29%) and 51 of 144 KB a minute (35%).
- **Is any of it needed?** Over 6 whole model lobbies, 75,056 clock entries arrived: 46,824 ignored, 28,038 the same as the `lobby` message's, **194 needed, all of them in Armageddon**. (Rerun at the
  other two clocks: also 194, all Armageddon. They are the same six lobbies, so that isn't extra evidence.)
- **After (expected):** those messages gone except in Armageddon, and 43 to 73 fewer whole-screen draws a minute (1.3 ms each on the phone, 1.9 ms on the laptop).
- **Smallest fix:** in `sendClocks`, return unless a live match is in Armageddon or choosing its color. At `:1271` and `:2300` the `lobby` message sent just before carries the same clocks.
- **Risk:** low. The app needs no change, and an app already open keeps working. `e2e/squads-client.ts:167` also stores `clocks` messages, and three tests read them (`e2e/squads.spec.ts:130` to 134, `packages/server/test/squads-clocks-lobby.test.ts:40`, `packages/server/test/squads-lobby.test.ts`): they may need to read the `lobby` message's. Look at the strip
  frame by frame as a match ends and through an Armageddon: I showed this from the messages, not by running the fix.
- **A player would notice:** nothing, except about a third less data.

### 2. The lobby is stored again on every save, changed or not
- **Where:** `packages/server/src/squads-do.ts:212` (`persist`), the `lobby:` key of its `storage.put`.
- **Now (model, round 1):** one person: 145 saves a minute, the lobby (7.6 KB) unchanged in **700 of 729 (96%)**. 32 people: 158 a minute, 12.7 KB, unchanged in 197 of 792 (25%). Pairs with 8 people:
  227 of 398 (57%). The final with 4: 112 of 173 (65%).
- **After (expected):** with one person, about 139 fewer rows and 1.0 of 2.0 MB fewer written a minute.
- **Smallest fix:** keep the last stored lobby as text and leave the key out when it's the same, as `fair` already does with its count.
- **Risk:** low to medium, because it's stored data (the full lane). The copy must be set only after the put succeeds, and every other place that writes or deletes `lobby` (`writePending`, closing) must update or clear it.
- **Worth:** small. Cloudflare bills each put on this storage as a row written, at $1 a million past the included 50 million ([Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)),
  so this is well under a cent a lobby. It matters only with many lobbies at once.
- **A player would notice:** nothing.

### 3. Every message to 32 people looks through all 32 sockets for each of them
- **Where:** `packages/server/src/squads-do.ts:172` (`socketsOf`), called for each person by `send`.
- **Now:** 32 × 32 = 1,024 attachment reads a broadcast. In local workerd: **0.75 ms a broadcast**, against **0.08 ms** with one list of sockets built once (0.74 and 0.11 ms when really sending).
- **After (expected):** at the model's 277 broadcasts a minute with 32 people, about 205 → 30 ms of server time a minute.
- **Smallest fix:** build a map from person to sockets once for each `core()` and use it in `send`.
- **Risk:** low. A socket that joins or closes during the call must be in or out of the map as it is today.
- **Worth:** small: 0.3% of one lobby's time, and nothing with one person in the lobby. The 50 v 50 finder may want to check whether Crowd does the same with 100 people.
- **A player would notice:** nothing.

### 4. The last choice of a half arrives in the same instant as the half's result
- **Where:** `packages/server/src/squads-lobby.ts:1734` (`sendChoices`), then `resolve` (`:1825`).
- **Now (model, whole lobbies):** 4,670 of 14,201 `choices` messages are followed by their match's `half` at the same moment: 14% of all messages, at about 0.1 KB each.
- **After (expected):** up to 14% fewer messages, about 2 to 3% fewer bytes.
- **Smallest fix:** skip `sendChoices` when that choice completes the half.
- **Risk:** medium for the gain. The app starts things from a lock it sees (the team clocks stopping, Quick board jump when you're the last to move: `e2e/squads-watch.spec.ts:123`). I'd leave it unless someone is in this code anyway.
- **A player would notice:** nothing.

## For Eric: waits in how it plays (timings, so not fixes)

Shares of a match's time for one person, from the model (Blitz, 6 whole lobbies, 31 bots):

| | Your turn | Moved, waiting for the half | Not your half | The show | From your move to your next turn: middle, 90th percentile, longest |
| --- | --- | --- | --- | --- | --- |
| Round 1, Relay | 24% | 6% | 60% | 10% | 21.5 s, 37.3 s, 70.2 s |
| Round 2, Pairs | 24% | 8% | 39% | 28% | 15.3 s, 28.1 s, 76.5 s |
| The final | 22% | 6% | 25% | **45%** | 15.1 s, 18.1 s, 20.8 s |

The ten real minutes agree for Relay: 24 s in the middle and 58.7 s at the longest between turns, and 59% of the time wasn't my half. (My turn was only 11% there: the script moved after about 3.5 s.)

1. **The final spends more time showing moves than on your turn.** Every half ends with a 4.5 s show (`finalRevealSeconds`, `packages/core/src/settings.ts`). With no tie the move plays 1.4 s in
   (`revealTimes`, `packages/app/src/screens/SquadsMatch.tsx:120`) and the board then waits 3.1 s; with a tie, 2.2 s. The average was **2.85 s of waiting after the move**, at 59 halves in the sim report's
   average Blitz final. Ending the show 1.5 s after the move plays would take about 1.3 minutes off an 11-minute final. Against it: the clocks are stopped then, so squads can use it to think for free.
   Pairs doesn't have this problem: 0.7 s after a coin.
2. **The winners always wait at least 20 s** (`roundBreakSeconds`), even when the other match is already over. In the model the wait was 20 s in the middle and 125.6 s at the longest, from only 4 waits.

## Measured, and fine as it is

- **Memory:** 13.2 MB at the start, 14.5 MB after ten minutes (after a collection each time), never above 15.0. Page nodes went down, listeners 131 → 132.
- **Busy main thread:**

| Screen | Phone | Laptop |
| --- | --- | --- |
| Vote | not measured | 10.4% |
| Relay, your move | 7.1% | 8.3% |
| Relay, playing | 6.7% | 7.7% |
| Pairs, playing | not measured | 8.6% |
| Final, playing | 5.7% | not measured |
| Watching after a knockout | 6.0% | not measured |
| Results | 2.0% | not measured |

  These include the probe's own frame loop. The 95th percentile frame was at most 16.8 ms, no window had more than one frame over 33 ms, and there were no long tasks.
- **"60 style passes a second" isn't the game's number.** The probe's frame loop asks for a frame every time; without it, Relay on your move does about 17.
- **The clocks drawn ten times a second** (standings, clock line): 0.1 to 0.4 ms each time, about 5 ms a second in all.
- **The match view rebuilt when the big board changes in Relay:** your `turn` message draws in 5.2 ms on the phone (11.2 at the longest) and 9.6 ms on the laptop (25.5 at the longest), about 300 nodes added.
- **Your half's result:** 11.7 ms on the phone, 13.3 ms on the laptop, once a half.
- **The reveal, drawn every frame** (`SquadsMatch.tsx:135`): 48 ms of work a second while it shows, against 27 on your turn (final, phone).
- **Other matches' `choices`** look wasted and aren't: who has locked in is what stops their clocks on your strip.

## Short list
- `docs/areas/squads.md:222` gives median lobbies of 26.9, 33.5 and 35.9 minutes. `reports/squads-sim.md` now says 31.7, 39.4 and 45.7. I didn't look into which is right.

## Not covered
- The party page and the queue: the test address for a party opened the home page instead (no party had that code), so I have no number for them.
- A lobby with several real browsers. The 32-person numbers come from the real lobby code with a fake clock and made-up moves.
- Mercenary, and Armageddon on screen.

## How to measure it again

All four scripts are below. Save them where their first line says. `npm ci && npm run build` first; the browser runs use that build.

- **Browser** (never commit the spec). One scene at a time, or start them about 9 s apart: two servers starting together collide on a second port.
  `E2E_PREBUILT=1 E2E_PORT=8851 HUNT=<scene> HUNT_MS=<ms> HUNT_CLOCK=180,30,2,2,30 HUNT_OUT=/tmp/hunt.jsonl npx playwright test e2e/zz-squads-hunt.probe.spec.ts -g <scene> --project phone --trace off`
  (or `--project desktop`). Scenes: `vote`, `relay`, `pairs`, `final`, `render`, `anims`, `voteanims`, `quiet` (10000), `cost` (40000, each message's draw), `reveal` (45000), `long` (600000, always Blitz).
  Each window is one run, so expect a point or two of difference.
- **Messages and saves:** `npx tsx net.ts 1 0 5`, `net.ts 32 0 5`, `net.ts 8 1 4`, `net.ts 4 2 4` (people, starting round, minutes).
- **Whole lobbies, waits, which clocks are needed:** `npx tsx play.ts blitz 6` (also `bullet`, `rapid`), about a minute each. What it assumes: the person thinks as `squads-sim.ts`'s people do and plays the server's
  quick look's first move, in Pairs never their partner's; bots move at their planned time, from the quick look. Its games run too long (74 minutes a lobby against the sim report's 39), so use its shares and gaps, never its lengths.
- **A broadcast's cost:** `workerd serve cast.capnp`, then `node run.mjs` (9 runs of 200 broadcasts each; the middle one is quoted).

### `e2e/zz-squads-hunt.probe.spec.ts`

```ts
// The Squads hunt's probe (never in CI). HUNT=relay-rest,relay-play,pairs,final,vote,watch · HUNT_MS=20000 · HUNT_OUT=file · HUNT_CPU=1
import { appendFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { named, test } from "./helpers.ts";
const MS = Number(process.env.HUNT_MS ?? 20_000), OUT = process.env.HUNT_OUT ?? "hunt.jsonl", ONLY = (process.env.HUNT ?? "").split(",").filter(Boolean), CPU = Number(process.env.HUNT_CPU ?? 1);
const want = (s: string) => test.skip(!!ONLY.length && !ONLY.includes(s));
const legal = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
const frames = new WeakMap<Page, { t: number; k: string; b: number }[]>();
async function open(browser: Browser, info: any, path: string) {
  const { viewport, ...use } = info.project.use;
  const vp = info.project.name === "phone" ? { width: 390, height: 844 } : { width: 1366, height: 768 };
  const page = await (await browser.newContext({ ...use, viewport: vp, screen: vp, baseURL: info.project.use.baseURL })).newPage();
  const log: { t: number; k: string; b: number }[] = []; frames.set(page, log);
  page.on("websocket", (ws) => { if (ws.url().includes("/api/squads/lobby")) ws.on("framereceived", (f) => { const s = String(f.payload); log.push({ t: Date.now(), k: s.match(/"t":"(\w+)"/)?.[1] ?? "?", b: s.length }); }); });
  await page.addInitScript(() => {
    const w = window as any; w.__int = new Map(); const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
    (window as any).setInterval = (f: any, ms: number, ...a: any[]) => { const r: any = { n: 0, ms }; const id = si((...x: any[]) => { r.n++; if (!(w.__mute && ms === 100)) (w.__timeInt && w.__timed ? w.__timed(`${ms} ms clock #${r.id}`, () => f(...x)) : f(...x)); }, ms, ...a) as any; (r as any).id = id; w.__int.set(id, r); return id; };
    (window as any).clearInterval = (id: any) => { w.__int.delete(id); ci(id); };
    try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); localStorage.setItem("brc.squads.coach", "1"); } catch {}
  });
  await named(page, "Hunt"); await page.goto(path); return page;
}
const state = (page: Page) => page.evaluate(() => { const s = (window as any).squads; if (!s?.lobby) return null; const m: any = [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((d: any) => d.seats.includes(s.myId))); const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null; return { phase: s.lobby.phase, key: m?.key, st: m?.state, seq: m?.current?.seq, duty: !!d && !m.visible[s.myId], role: d?.role, fen: d ? m.boards[d.board].fen : null }; });
async function measure(browser: Browser, page: Page, info: any, name: string, act?: (until: number) => Promise<void>) {
  const cdp = await page.context().newCDPSession(page); if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU }); await cdp.send("Performance.enable");
  const met = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as Record<string, number>;
  await page.evaluate(() => { const w = window as any; w.__emits = 0; w.__un?.(); w.__un = w.squads?.subscribe(() => w.__emits++); w.__mut = 0; w.__mo?.disconnect(); w.__mo = new MutationObserver((l) => (w.__mut += l.length)); w.__mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); w.__fr = []; let last = 0; const id = (w.__frId = (w.__frId ?? 0) + 1); const loop = (t: number) => { if (w.__frId !== id) return; if (last) w.__fr.push(t - last); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  await browser.startTracing(page, { categories: ["devtools.timeline"] });
  await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start");
  const a = await met(), t0 = Date.now(); if (act) await act(t0 + MS); const rest = MS - (Date.now() - t0); if (rest > 0) await page.waitForTimeout(rest); const b = await met(), secs = (Date.now() - t0) / 1000;
  const { profile } = await cdp.send("Profiler.stop");
  const trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents as any[];
  const self = new Map<string, number>(), by = new Map(profile.nodes.map((x: any) => [x.id, x]));
  profile.samples!.forEach((id: number, i: number) => { const x: any = by.get(id); const k = `${x.callFrame.functionName || "(anon)"} ${x.callFrame.url.split("/").pop()}:${x.callFrame.lineNumber + 1}:${x.callFrame.columnNumber}`; self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas![i] ?? 0) / 1000); });
  const tid = trace.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain" && trace.some((x) => x.tid === e.tid && x.name === "Layout"))?.tid;
  const on = trace.filter((e) => e.tid === tid && e.ph === "X"); const longs = on.filter((e) => e.name === "RunTask" && e.dur > 50_000).map((e) => Math.round(e.dur / 1000));
  const page1 = await page.evaluate(() => { const w = window as any; w.__frId++; return { emits: w.__emits, mut: w.__mut, fr: w.__fr as number[], dom: document.querySelectorAll("*").length, ints: [...w.__int.values()].map((x: any) => x.ms).sort((p: number, q: number) => p - q).join() }; });
  const got = frames.get(page)!.filter((f) => f.t >= t0); const byT: Record<string, string> = {}; for (const k of new Set(got.map((g) => g.k))) byT[k] = `${got.filter((g) => g.k === k).length}/${got.filter((g) => g.k === k).reduce((s, g) => s + g.b, 0)}B`;
  const per = (x: number) => +(x / secs).toFixed(1); const srt = [...page1.fr].sort((p, q) => p - q);
  const row = { name, on: info.project.name, cpu: CPU, secs: +secs.toFixed(1), busyPct: +(((b.TaskDuration! - a.TaskDuration!) / secs) * 100).toFixed(1), scriptMs: per((b.ScriptDuration! - a.ScriptDuration!) * 1000), styleMs: per((b.RecalcStyleDuration! - a.RecalcStyleDuration!) * 1000), layoutMs: per((b.LayoutDuration! - a.LayoutDuration!) * 1000), layouts: per(b.LayoutCount! - a.LayoutCount!), styles: per(b.RecalcStyleCount! - a.RecalcStyleCount!), paints: per(on.filter((e) => e.name === "Paint").length), emits: per(page1.emits), mutations: per(page1.mut), p95: +(srt[Math.floor(srt.length * 0.95)] ?? 0).toFixed(1), over33: srt.filter((x) => x > 33.4).length, longs, dom: page1.dom, heapMB: +(b.JSHeapUsedSize! / 1048576).toFixed(1), ints: page1.ints, msgs: byT };
  appendFileSync(OUT, JSON.stringify(row) + "\n"); console.log(JSON.stringify(row));
  console.log("  " + [...self].filter(([k]) => !/^\((idle|program)\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${v.toFixed(0)}ms ${k}`).join(" | "));
  if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); await cdp.detach(); return row;
}
const play = (page: Page, think = 1500) => async (until: number) => { let did = ""; while (Date.now() < until) { const s = await state(page); const k = `${s?.key}/${s?.seq}`; if (s?.duty && s.fen && k !== did) { did = k; await page.waitForTimeout(think); const mv = legal(s.fen); await page.evaluate(([key, m]) => { const q = (window as any).squads; q.choose(key, m); if (q.matches.get(key)?.format !== "relay") q.lock(key); }, [s.key, mv[Math.floor(mv.length / 2)]!]); } await page.waitForTimeout(120); } };
const into = async (page: Page) => { await page.getByRole("button", { name: "Skip votes" }).waitFor({ timeout: 60_000 }); await page.getByRole("button", { name: "Skip votes" }).click(); };
const duty = (page: Page) => expect.poll(async () => (await state(page))?.duty ?? false, { timeout: 60_000, intervals: [100] }).toBe(true);
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
test.setTimeout(240_000);
const Q = `nolanding&debug&clock=${process.env.HUNT_CLOCK ?? "blitz"}&seat=white&mode=classic`;
test("vote", async ({ browser }, info) => { want("vote"); const p = await open(browser, info, `/squads/test/start?nolanding&debug`); await p.getByRole("button", { name: "Skip votes" }).waitFor({ timeout: 60_000 }); await p.waitForTimeout(600); await measure(browser, p, info, "vote"); });
test("relay", async ({ browser }, info) => { want("relay"); const p = await open(browser, info, `/squads/test/relay?${Q}`); await into(p); await duty(p); await p.waitForTimeout(2500);
  await measure(browser, p, info, "relay, your move, nothing touched"); await play(p)(Date.now() + 3000); await p.waitForTimeout(500);
  await p.evaluate(() => ((window as any).__mute = true)); await measure(browser, p, info, "the same, the 100 ms clocks stopped"); await p.evaluate(() => ((window as any).__mute = false));
  await measure(browser, p, info, "relay, playing", play(p)); });
test("pairs", async ({ browser }, info) => { want("pairs"); const p = await open(browser, info, `/squads/test/pairs?${Q}`); await into(p); await duty(p); await measure(browser, p, info, "pairs, playing", play(p)); });
test("final", async ({ browser }, info) => { want("final"); const p = await open(browser, info, `/squads/test/final?${Q}`); await into(p); await duty(p); await measure(browser, p, info, "final, playing", play(p)); });
test("render", async ({ browser }, info) => { want("render"); const p = await open(browser, info, `/squads/test/final?${Q}`); await into(p); await duty(p); await p.waitForTimeout(3000); await p.evaluate(() => ((window as any).__mute = true));
  await measure(browser, p, info, "final, still, no clocks"); await measure(browser, p, info, "the same, 10 whole-screen draws a second", async (until) => { await p.evaluate(async (u) => { while (Date.now() < u) { (window as any).squads.emit(); await new Promise((r) => setTimeout(r, 100)); } }, until); }); });
// What asks for a style pass every frame on your move: the running animations, then the same window with each kind paused.
test("anims", async ({ browser }, info) => { want("anims"); const p = await open(browser, info, `/squads/test/relay?${Q}`); await into(p); await duty(p); await p.waitForTimeout(1200);
  const list = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a: any) => { const t = a.effect.target as Element; return `${a.animationName ?? a.transitionProperty ?? "waapi"} on ${t.tagName}.${(t.getAttribute("class") ?? "").split(" ").join(".")}${a.effect.pseudoElement ?? ""} [${[...new Set(a.effect.getKeyframes().flatMap((k: any) => Object.keys(k)))].filter((k: any) => !["offset", "computedOffset", "easing", "composite"].includes(k)).join()}] ${a.effect.getTiming().iterations}x`; }));
  console.log("ANIMS", JSON.stringify(await list(), null, 1));
  const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable"); const rate = async () => { const g = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as any; const a = await g(); await p.waitForTimeout(2000); const b = await g(); return { styles: (b.RecalcStyleCount - a.RecalcStyleCount) / 2, styleMs: ((b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000) / 2, taskMs: ((b.TaskDuration - a.TaskDuration) * 1000) / 2 }; };
  console.log("RATE as is", JSON.stringify(await rate()));
  for (const n of await p.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a: any) => a.animationName ?? a.transitionProperty ?? "waapi"))])) { await p.evaluate((x) => document.getAnimations().forEach((a: any) => (a.animationName ?? a.transitionProperty ?? "waapi") === x && a.pause()), n); console.log(`RATE ${n} paused too`, JSON.stringify(await rate())); } });
// Ten real minutes from the first half: memory after a collection each minute, messages, and how the time splits for you (sampled every 100 ms).
test("long", async ({ browser }, info) => { want("long"); test.setTimeout(MS + 240_000); const p = await open(browser, info, `/squads/test/relay?nolanding&debug&clock=blitz&mode=classic`); await into(p); await duty(p);
  const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable"); const t0 = Date.now();
  await p.evaluate(() => { const w = window as any; w.__tl = []; let last = ""; setInterval(() => { const s = w.squads; const m: any = [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((d: any) => d.seats.includes(s.myId))); const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null; const k = !m ? `nomatch:${s.lobby?.phase}` : m.state !== "half" ? `${m.state}` : d ? (m.visible[s.myId] ? "locked" : "turn") : "other"; const now = `${m?.format ?? "-"}|${k}`; if (now !== last) { last = now; w.__tl.push([Date.now(), now]); } }, 50); });
  const sample = async () => { await cdp.send("HeapProfiler.collectGarbage"); const g = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as any; console.log("MEM", JSON.stringify({ min: +((Date.now() - t0) / 60000).toFixed(1), heapMB: +(g.JSHeapUsedSize / 1048576).toFixed(2), nodes: g.Nodes, listeners: g.JSEventListeners, dom: await p.evaluate(() => document.querySelectorAll("*").length), msgs: frames.get(p)!.filter((f) => f.t >= t0).length })); };
  while (Date.now() < t0 + MS) { await sample(); await play(p, 3500)(Math.min(t0 + MS, Date.now() + 60_000)); } await sample();
  const got = frames.get(p)!.filter((f) => f.t >= t0); const c: any = {}; for (const f of got) { (c[f.k] ??= { n: 0, b: 0 }).n++; c[f.k].b += f.b; } console.log("MSGS", JSON.stringify(c));
  appendFileSync(OUT, JSON.stringify({ name: "long", on: info.project.name, tl: await p.evaluate(() => (window as any).__tl), end: Date.now() }) + "\n"); });
test("voteanims", async ({ browser }, info) => { want("voteanims"); const p = await open(browser, info, `/squads/test/start?nolanding&debug`); await p.getByRole("button", { name: "Skip votes" }).waitFor({ timeout: 60_000 }); await p.waitForTimeout(600);
  const run = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a: any) => { const t = a.effect.target as Element; return `${a.animationName ?? a.transitionProperty ?? "waapi"} on ${t.tagName}.${t.getAttribute("class")}${a.effect.pseudoElement ?? ""} [${[...new Set(a.effect.getKeyframes().flatMap((k: any) => Object.keys(k)))].filter((k: any) => !["offset", "computedOffset", "easing", "composite"].includes(k)).join()}]`; }));
  console.log("ANIMS", JSON.stringify(await run())); const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable");
  const rate = async (n: string) => { const g = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as any; const a = await g(); await p.waitForTimeout(2500); const b = await g(); console.log(`RATE ${n}`, JSON.stringify({ styles: (b.RecalcStyleCount - a.RecalcStyleCount) / 2.5, layouts: (b.LayoutCount - a.LayoutCount) / 2.5, taskMs: ((b.TaskDuration - a.TaskDuration) * 1000) / 2.5 })); };
  await rate("as is"); await p.evaluate(() => document.getAnimations().forEach((a) => a.pause())); await rate("animations paused"); await p.evaluate(() => { const w = window as any; w.__mute = true; }); await rate("and the 100 ms clocks muted"); });
// What each message's whole-screen draw costs, and each 100 ms clock's: from the call to the end of its render (Preact's, in the next microtask), 40 s of a round being played.
test("cost", async ({ browser }, info) => { want("cost"); const p = await open(browser, info, `/squads/test/relay?${Q}`);
  await p.evaluate(() => { const w = window as any; w.__cost = {}; w.__timed = (k: string, f: () => void) => { let nodes = 0; const mo = new MutationObserver((l) => { for (const r of l) r.addedNodes.forEach((n: any) => (nodes += 1 + (n.querySelectorAll?.("*").length ?? 0))); }); mo.observe(document.body, { subtree: true, childList: true }); const t = performance.now(); f(); Promise.resolve().then(() => Promise.resolve()).then(() => { const ms = performance.now() - t; for (const r of mo.takeRecords()) r.addedNodes.forEach((n: any) => (nodes += 1 + (n.querySelectorAll?.("*").length ?? 0))); mo.disconnect(); (w.__cost[k] ??= []).push([ms, nodes]); }); }; });
  await into(p); await duty(p);
  await p.evaluate(() => { const w = window as any, c = w.squads, on = c.onMessage; if (typeof on !== "function") throw new Error("no onMessage"); c.onMessage = function (...a: any[]) { const m = typeof a[0] === "string" ? JSON.parse(a[0]) : a[0]?.data ? JSON.parse(a[0].data) : a[0]; const mine = [...c.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((d: any) => d.seats.includes(c.myId))) as any; w.__timed(`${m.t}${m.key ? (m.key === mine?.key ? " (my match)" : " (another match)") : ""}`, () => on.apply(c, a)); }; });
  await p.evaluate(() => ((window as any).__timeInt = true)); await play(p, 1500)(Date.now() + MS); await p.evaluate(() => ((window as any).__timeInt = false));
  await p.evaluate(async () => { const w = window as any; for (let i = 0; i < 60; i++) { w.__timed("an empty draw (nothing changed)", () => w.squads.emit()); await new Promise((r) => setTimeout(r, 50)); } });
  const out = await p.evaluate(() => Object.entries((window as any).__cost as Record<string, [number, number][]>).map(([k, v]) => { const s = v.map((x) => x[0]).sort((a, b) => a - b); return `${k}: ${v.length}, mean ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2)} ms, longest ${s.at(-1)!.toFixed(1)} ms, nodes added on average ${(v.reduce((a, b) => a + b[1], 0) / v.length).toFixed(0)}`; }));
  console.log(`COST ${info.project.name}\n  ${out.sort().join("\n  ")}`); });
// The reveal: main-thread cost while one shows against the same screen without one (final). And the quiet screens.
test("reveal", async ({ browser }, info) => { want("reveal"); const p = await open(browser, info, `/squads/test/${process.env.HUNT_AT ?? "final"}?${Q}`); await into(p); await duty(p);
  const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable"); const g = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])) as any;
  const sum: any = { show: [0, 0, 0, 0, 0, 0], turn: [0, 0, 0, 0, 0, 0] }; const end = Date.now() + MS; const player = play(p, 2500)(end);
  while (Date.now() < end) { const st = (await state(p))?.st; const a = await g(), t = Date.now(); await p.waitForTimeout(400); const b = await g(); const st2 = (await state(p))?.st; if (st !== st2) continue; const k = st === "show" ? "show" : st === "half" ? "turn" : null; if (!k) continue; const s = sum[k]; s[0] += (Date.now() - t) / 1000; s[1] += (b.TaskDuration - a.TaskDuration) * 1000; s[2] += (b.ScriptDuration - a.ScriptDuration) * 1000; s[3] += (b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000; s[4] += b.LayoutCount - a.LayoutCount; s[5] += b.RecalcStyleCount - a.RecalcStyleCount; } await player;
  for (const k of ["show", "turn"]) { const s = sum[k]; console.log(`REVEAL ${info.project.name} ${k}: ${s[0].toFixed(1)} s, per second: task ${(s[1] / s[0]).toFixed(0)} ms, script ${(s[2] / s[0]).toFixed(1)}, style ${(s[3] / s[0]).toFixed(1)}, layouts ${(s[4] / s[0]).toFixed(1)}, style passes ${(s[5] / s[0]).toFixed(1)}`); } });
test("quiet", async ({ browser }, info) => { want("quiet"); const p = await open(browser, info, `/squads/test/relay?${Q}`); await into(p); await duty(p);
  await measure(browser, p, info, "relay, first seconds");
  const text = () => p.evaluate(() => (document.querySelector("#app, body") as HTMLElement).innerText.replace(/\s+/g, " ").slice(0, 260));
  for (let i = 0; i < 3; i++) { await p.evaluate(() => (window as any).squads.send?.({ t: "nextRound" })); await p.waitForTimeout(2500); const s = await p.evaluate(() => { const q = (window as any).squads; return { phase: q.lobby.phase, placed: q.placed, live: [...q.matches.values()].filter((m: any) => m.state !== "over").map((m: any) => m.key + m.state) }; }); console.log("AFTER", JSON.stringify(s), await text()); await measure(browser, p, info, `after ${i + 1} next round (${s.phase}, ${s.placed ? "out" : "in"})`); if (s.phase === "results") break; }
  await p.goto("/squads/party/ABCDE?nolanding&debug"); await p.waitForTimeout(2500); console.log("PARTY", await text()); await measure(browser, p, info, "party page"); });
```

### `net.ts` (anywhere outside the repo; its imports are absolute)

```ts
// Squads' messages and stored writes, on the real lobby logic (SquadsCore) with a fake clock. Args: people, start round (0-2), lobby minutes.
import openings from "/home/user/chessroyale/packages/chess/data/openings.json";
import { SQUADS_PROTOCOL, dutyOf, playsAsBot, squadsLegalMoves } from "/home/user/chessroyale/packages/chess/src/squads/index.ts";
import { SquadsCore, newSquadsRecord } from "/home/user/chessroyale/packages/server/src/squads-lobby.ts";
const [people, start, minutes] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 5)];
let now = 1_000_000, counting = false, rnd = 12345;
const rand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const stat: Record<string, { n: number; b: number }> = {};
const add = (k: string, b: number) => { const s = (stat[k] ??= { n: 0, b: 0 }); s.n++; s.b += b; };
let otherMatch = { n: 0, b: 0 }, sameLobby = 0, lastLobby = "", sends = 0;
let watch = "";
const save = { n: 0, lobbyB: 0, matchB: 0, lobbySame: 0, matchKeys: 0 }; let prevLobby = "";
const io: any = { now: () => now, serverEngine: false, close() {}, send(id: string, m: any) {
  if (!counting) return; sends++;
  if (id !== watch) return;
  const text = JSON.stringify({ ...m, now }); add(m.t, text.length);
  const mine = core.allMatches().find((x) => x.state !== "over" && x.m.sides.some((s) => s.seats.includes(id)));
  if (m.key && mine && m.key !== mine.key) { otherMatch.n++; otherMatch.b += text.length; if (m.t === "choices") add("choices of other matches", text.length); }
} };
const rec = newSquadsRecord("SQUAD", now, 7, { auto: false, fillAt: now + 5000, test: { start: start as any, clock: undefined } as any });
const core = new SquadsCore(rec, {}, io, openings as any);
const ids: string[] = [];
const persist = () => { const s = core.save(); if (!counting) return; save.n++; const { fair: _f, ...r } = s.record as any; const t = JSON.stringify(r); save.lobbyB += t.length; if (t === prevLobby) save.lobbySame++; prevLobby = t; for (const m of Object.values(s.matches)) { save.matchKeys++; save.matchB += JSON.stringify(m).length; } };
for (let i = 0; i < people; i++) { const r: any = core.connect(undefined, { name: `P${i}`, v: SQUADS_PROTOCOL, userId: `u${i}`, look: { hat: "cowboy", weapon: "sword" } as any }); ids.push(r.playerId); persist(); }
watch = ids[0]!;
const due = new Map<string, number>();
const human = () => { let next = Infinity;
  for (const id of ids) for (const lm of core.allMatches()) { const h = lm.half; if (lm.state !== "half" || !h || h.inputs.locked[id]) continue;
    const d = dutyOf(lm.m, id); const seat = core.record.squads.flatMap((q) => q.players).find((p) => p.id === id); if (!d || !seat || playsAsBot(seat)) continue;
    const k = `${id}/${lm.key}/${h.seq}`; if (!due.has(k)) due.set(k, h.startedAt + 2000 + rand() * 4000);
    if (due.get(k)! <= now) { const taken = d.partner ? h.inputs.choices[d.partner] : undefined; const mv = squadsLegalMoves(lm.m.boards[d.duty.board]!.fen).filter((m) => m !== taken); const move = mv[Math.floor(rand() * mv.length)]; if (!move) continue;
      core.message(id, { t: "choose", key: lm.key, seq: h.seq, move }); persist(); if (d.duty.role !== "move") { core.message(id, { t: "lock", key: lm.key, seq: h.seq }); persist(); } }
    else next = Math.min(next, due.get(k)!); }
  return next; };
const step = () => { const h = human(); const a = core.nextAlarm ?? Infinity; const t = Math.min(h, a); if (t === Infinity) return false; now = Math.max(now + 1, t); if (a <= now) { core.alarm(); persist(); } return true; };
while (!core.allMatches().some((m) => m.state === "half")) if (!step()) throw new Error("stuck");
counting = true; const t0 = now, end = now + minutes * 60_000; const w0 = Date.now();
while (now < end && core.record.phase === "bracket" && step());
const min = (now - t0) / 60_000;
console.log(`people ${people}, start ${start}, ${min.toFixed(1)} lobby minutes, ran in ${Date.now() - w0} ms`);
let N = 0, B = 0; for (const [k, s] of Object.entries(stat).sort((a, b) => b[1].b - a[1].b)) { if (!k.includes(" ")) { N += s.n; B += s.b; } console.log(`  ${k.padEnd(26)} ${(s.n / min).toFixed(1).padStart(7)}/min ${(s.b / 1024 / min).toFixed(1).padStart(8)} KB/min  ${(s.b / s.n).toFixed(0).padStart(6)} B each`); }
console.log(`  one player: ${(N / min).toFixed(0)} messages/min, ${(B / 1024 / min).toFixed(0)} KB/min; about matches not theirs ${(otherMatch.n / min).toFixed(0)}/min, ${(otherMatch.b / 1024 / min).toFixed(0)} KB/min; server sends ${(sends / min).toFixed(0)}/min`);
console.log(`  stored: ${(save.n / min).toFixed(0)} saves/min, "lobby" ${(save.lobbyB / save.n / 1024).toFixed(1)} KB each, unchanged in ${save.lobbySame} of ${save.n}; match values ${(save.matchKeys / min).toFixed(0)}/min, ${(save.matchB / Math.max(1, save.matchKeys) / 1024).toFixed(1)} KB each; ${((save.lobbyB + save.matchB) / 1024 / 1024 / min).toFixed(2)} MB/min`);
```

### `play.ts` (the same)

```ts
// How a whole Squads lobby plays for one person (the other 31 bots), on the real SquadsCore with a fake clock. Args: clock id, lobbies.
// Assumed: the person thinks as squads-sim's people do (bank/40 + 0.8 x (free + increment), x 0.5 to 1.5, at least 2 s), and plays the server's quick look's first move.
import openings from "/home/user/chessroyale/packages/chess/data/openings.json";
import { SQUADS_PROTOCOL, dutyOf } from "/home/user/chessroyale/packages/chess/src/squads/index.ts";
import { SquadsCore, newSquadsRecord } from "/home/user/chessroyale/packages/server/src/squads-lobby.ts";
import { fallbackTop } from "/home/user/chessroyale/packages/server/src/squads-bots.ts";
import { SQUADS } from "/home/user/chessroyale/packages/core/src/settings.ts";
const clockId = process.argv[2] ?? "blitz", lobbies = Number(process.argv[3] ?? 10), clock = SQUADS.clocks.find((c) => c.id === clockId)!;
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))]! : NaN; };
const f = (x: number) => (x / 1000).toFixed(1);
const span: Record<string, Record<string, number>> = { "0": {}, "1": {}, "2": {} }, gaps: Record<string, number[]> = { "0": [], "1": [], "2": [] }, turns: Record<string, number[]> = { "0": [], "1": [], "2": [] }, breaks: number[] = [], wholeLen: number[] = [], games: number[] = [], after: number[] = [], places: Record<string, number> = {};
const clk = { msgs: 0, entries: 0, ignored: 0, sameAsLobby: 0, needed: 0, neededArm: 0 }, ch = { n: 0, withHalf: 0, same: 0 }; let total = 0; const shows: Record<string, { n: number; ms: number; after: number; reel: number }> = {};
for (let L = 0; L < lobbies; L++) {
  let now = 1_000_000, rnd = 99 + L * 7919; const rand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let me = "", lobbyClocks: any[] = [], pendCh: number[] = []; const lastCh = new Map<string, string>();
  const io: any = { now: () => now, serverEngine: false, close() {}, send(id: string, m: any) { if (id !== me) return; total++;
    if (m.t === "lobby" && m.lobby.clocks.length) lobbyClocks = m.lobby.clocks;
    if (m.t === "choices") { ch.n++; pendCh.push(now); const k = m.key, v = JSON.stringify([m.seq, m.visible, m.locked]); if (lastCh.get(k) === v) ch.same++; lastCh.set(k, v); (io.last ??= {})[m.key] = now; }
    if (m.t === "half") { const mine = m.match.sides.some((s: any) => s.seats.includes(me)); const ev = m.events.filter((e: any) => e.kind === "pair" || e.kind === "vote"); if (mine && ev.length && !m.match.result) { const tot = m.match.startsAt - now; const play1 = (e: any) => { const reel = e.kind === "pair" ? !e.same : e.tied.length > 1; const land = reel ? Math.min(1800, tot * 0.6) : Math.min(900, tot * 0.3); return Math.min(land + 500, tot * 0.8); }; const last = Math.max(...ev.map(play1)); const s = (shows[ev[0].kind] ??= { n: 0, ms: 0, after: 0, reel: 0 }); s.n++; s.ms += tot; s.after += tot - last; if (ev.some((e: any) => (e.kind === "pair" ? !e.same : e.tied.length > 1))) s.reel++; } }
    if (m.t === "half" && io.last?.[m.key] === now) ch.withHalf++;
    if (m.t === "clocks") { clk.msgs++; for (const c of m.clocks) { clk.entries++; const lm = core.allMatches().find((x) => x.state !== "over" && x.m.sides.some((s) => s.squadId === c.squadId)); const known = lobbyClocks.find((x) => x.squadId === c.squadId);
      if (lm && !lm.m.armageddon) clk.ignored++; else if (known && known.bankMs === c.bankMs && known.suddenDeath === c.suddenDeath) clk.sameAsLobby++; else { clk.needed++; if (lm) clk.neededArm++; } } } } };
  const rec = newSquadsRecord("SQUAD", now, 7 + L * 104729, { auto: false, fillAt: now + 1000, test: { start: 0 as any, clock } as any });
  const core: SquadsCore = new SquadsCore(rec, {}, io, openings as any);
  const r: any = core.connect(undefined, { name: "P", v: SQUADS_PROTOCOL, userId: "u", look: {} as any }); me = r.playerId; core.save();
  let due: { k: string; at: number } | null = null, lastDone = 0, t0 = 0, prev = now, prevK = "", matchEnd = 0, outAt = 0, startM = 0;
  const kind = () => { const lm = core.allMatches().find((x) => x.state !== "over" && x.m.sides.some((s) => s.seats.includes(me))); if (!lm) return { lm: null, k: "none", round: 0 };
    const h = lm.half; const d = lm.state === "half" && h ? dutyOf(lm.m, me) : null; const k = lm.state === "half" ? (d ? (h!.inputs.locked[me] ? "moved, waiting for the half" : "your turn") : "not your half") : lm.state === "break" ? "before the match" : lm.state === "show" ? "the show" : lm.state; return { lm, k, round: lm.round, d }; };
  for (let i = 0; i < 200000 && core.record.phase !== "results"; i++) {
    const s = kind(); const lm = s.lm;
    if (t0 && lm) { const id = `${s.round}|${s.k}`; if (id !== prevK) prevK = id; }
    let h = Infinity;
    if (lm && s.k === "your turn" && lm.half) { const k = `${lm.key}/${lm.half.seq}`; if (due?.k !== k) { if (!t0) t0 = now; const bank = lm.m.banks[(s as any).d.duty.side]; const free = clock.delaySeconds * 1000, inc = clock.incrementSeconds * 1000; let think = bank <= 0 ? Math.max(1000, free * (0.4 + rand() * 0.55)) : Math.max(2000, (bank / 40 + 0.8 * (free + inc)) * (0.5 + rand())); think = Math.min(think, clock.capSeconds * 950); if (lastDone) (startM === s.round ? gaps[s.round]! : []).push(now - lastDone); startM = s.round; due = { k, at: now + think }; turns[s.round]!.push(think); }
      if (due!.at <= now) { const d = (s as any).d, fen = lm.m.boards[d.duty.board]!.fen; const taken = d.partner ? lm.half.inputs.choices[d.partner] : null; const mv = fallbackTop(fen, 8, SQUADS).map((m) => m.move).find((m) => m !== taken)!; core.message(me, { t: "choose", key: lm.key, seq: lm.half.seq, move: mv } as any); if (d.duty.role !== "move") core.message(me, { t: "lock", key: lm.key, seq: lm.half!.seq } as any); core.save(); lastDone = now; due = { k, at: Infinity }; continue; }
      h = due!.at; }
    const a = core.nextAlarm ?? Infinity, t = Math.min(h, a); if (t === Infinity) break; const to = Math.max(now + 1, t);
    if (t0 && lm) { const m = span[s.round]!; m[s.k] = (m[s.k] ?? 0) + (to - now); } now = to;
    const had = lm; if (a <= now) { core.alarm(); core.save(); }
    if (had && had.state === "over") { games.push(now - (matchEnd || t0)); matchEnd = now; const placed = core.record.placed[core.record.squads.find((x) => x.players.some((p) => p.id === me))!.id]; if (placed !== undefined) { outAt = now; places[placed] = (places[placed] ?? 0) + 1; } else (io.wait = now); }
    if (io.wait && core.allMatches().some((x) => x.state === "half" && x.m.sides.some((q2) => q2.seats.includes(me)))) { breaks.push(now - io.wait); io.wait = 0; }
  }
  wholeLen.push(now - t0); if (outAt) after.push(now - outAt);
}
console.log(`${clockId}: ${lobbies} lobbies; from the first half to the final's end, minutes: median ${(q(wholeLen, 0.5) / 60000).toFixed(1)}; the person's places ${JSON.stringify(places)}`);
for (const r of [0, 1, 2]) { const m = span[r]!, all = Object.values(m).reduce((a, b) => a + b, 0); if (!all) continue; console.log(` round ${r + 1}: ${Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((v / all) * 100).toFixed(0)}%`).join(", ")}; your think s: median ${f(q(turns[r]!, 0.5))}; from your move to your next turn, s: median ${f(q(gaps[r]!, 0.5))}, 90th ${f(q(gaps[r]!, 0.9))}, longest ${f(q(gaps[r]!, 1))} (${gaps[r]!.length})`); }
console.log(` won and waiting for the next match, s: median ${f(q(breaks, 0.5))}, 90th ${f(q(breaks, 0.9))}, longest ${f(q(breaks, 1))} (${breaks.length}); knocked out to the end, min: median ${(q(after, 0.5) / 60000).toFixed(1)}`);
console.log(` clocks: ${JSON.stringify(clk)}; choices: ${JSON.stringify(ch)}; all messages ${total}`);
for (const [k, s] of Object.entries(shows)) console.log(` ${k} shows: ${s.n}, with a coin ${((s.reel / s.n) * 100).toFixed(0)}%, ${(s.ms / s.n / 1000).toFixed(1)} s each, the move has played ${(s.after / s.n / 1000).toFixed(2)} s before the show ends`);
```

### `cast/worker.js`

```js
import { DurableObject } from "cloudflare:workers";
export class L extends DurableObject {
  async fetch(req) { const u = new URL(req.url);
    if (req.headers.get("upgrade") === "websocket") { const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); p[1].serializeAttachment({ playerId: u.searchParams.get("id"), name: "Player name", userId: "u-0123456789abcdef", look: { hat: "cowboy", weapon: "sword", skin: "wood" }, guest: false, banned: false, pooled: false }); return new Response(null, { status: 101, webSocket: p[0] }); }
    const n = Number(u.searchParams.get("n")), way = u.searchParams.get("way"), body = u.searchParams.get("body") === "1"; const msg = { t: "clocks", clocks: Array.from({ length: 8 }, (_, i) => ({ squadId: i, bankMs: 123456 + i, suddenDeath: false, key: "r0m1", since: 1734567890123 })) }; let c = 0;
    const of = (id) => this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.playerId === id);
    for (let i = 0; i < n; i++) { let map; if (way === "once") { map = new Map(); for (const ws of this.ctx.getWebSockets()) { const id = ws.deserializeAttachment()?.playerId; map.set(id, [...(map.get(id) ?? []), ws]); } }
      for (let p = 0; p < 32; p++) { const text = JSON.stringify({ ...msg, now: 1 }); const to = way === "none" ? [] : map ? map.get("p" + p) ?? [] : of("p" + p); for (const ws of to) { c++; if (body) ws.send(text); } } }
    return new Response(String(c)); } }
export default { fetch: (r, e) => e.L.get(e.L.idFromName("x")).fetch(r) };
```

### `cast/cast.capnp`

```capnp
using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = ( services = [ (name = "main", worker = .w) ], sockets = [ ( name = "http", address = "127.0.0.1:8973", http = (), service = "main" ) ] );
const w :Workerd.Worker = ( modules = [ (name = "worker", esModule = embed "worker.js") ], compatibilityDate = "2026-01-01", durableObjectNamespaces = [ ( className = "L", uniqueKey = "l" ) ], durableObjectStorage = (inMemory = void), bindings = [ ( name = "L", durableObjectNamespace = "L" ) ] );
```

### `cast/run.mjs`

```js
// Start: workerd serve cast.capnp (127.0.0.1:8973), then node run.mjs. Timed from outside: a Worker's own clock stands still while it computes.
const N = 200, B = "127.0.0.1:8973", socks = [];
for (let i = 0; i < 32; i++) await new Promise((ok, no) => { const w = new WebSocket(`ws://${B}/?id=p${i}`); w.onopen = ok; w.onerror = no; socks.push(w); });
const run = async (way, body) => { const t = performance.now(); const x = await (await fetch(`http://${B}/?n=${N}&way=${way}&body=${body}`)).text(); return [performance.now() - t, x]; };
for (const way of ["each", "once", "none"]) await run(way, 0);
for (const body of [0, 1]) for (const way of ["each", "once", "none"]) { const t = []; let x; for (let i = 0; i < 9; i++) { const [ms, c] = await run(way, body); t.push(ms); x = c; await new Promise((r) => setTimeout(r, 100)); } t.sort((a, b) => a - b); console.log(body ? "sending" : "lookup ", way.padEnd(5), `median ${(t[4] / N).toFixed(3)} ms a broadcast (${(t[0] / N).toFixed(3)} to ${(t[8] / N).toFixed(3)}), sent ${x}`); }
process.exit(0);
```
