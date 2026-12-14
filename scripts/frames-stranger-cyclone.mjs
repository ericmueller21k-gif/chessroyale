// The Stranger's Cyclone frame by frame, on a phone (390 x 844 at 2x) or a computer: a solo battle with it brought at once
// (?power=cyclone: a fixed start, the Cyclone at the start of his first turn, the real one on its own square), played with real taps.
// Records every frame the browser paints (Chrome's screencast) from your first move to the fakes vanishing, saves stills at its beats
// (its banner, his hop, his spin, the twister, the pieces flung out, landed, his hop home), then takes a fake with your knight (its poof
// and his line) and saves those too, and a GIF of the whole thing at real speed.
//   node scripts/frames-stranger-cyclone.mjs <out-dir> [phone|desktop] [light|dark]
// The key sizes' sheet (scripts/key-sizes.mjs: every key size, the twister whole with the pieces flying out of it), one picture:
//   node scripts/frames-stranger-cyclone.mjs <out-dir> sheet [light|dark]
// Its frame times on a slowed phone:
//   node scripts/frames-stranger-cyclone.mjs <out-dir> perf
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { Chess } from "chess.js";
import { sizesSheet } from "./key-sizes.mjs";

const [out = "cyclone-frames", which = "phone", scheme = "light"] = process.argv.slice(2);
const outDir = resolve(out);
mkdirSync(outDir, { recursive: true });
const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5234, strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0];
const chrome = process.env.PW_CHROMIUM ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : "");
const launch = chromium.launch.bind(chromium);
if (chrome) chromium.launch = (o = {}) => launch({ ...o, executablePath: chrome });
// (Its banner's hold, the whole banner (BOSS_BANNER.ms), then CYCLONE_SCENE's beats: packages/chess/src/bosses/stranger.ts.)
const LEAD = 2250;
const SCENE = { landAt: 480, spinAt: 700, twisterAt: 1250, splitAt: 2450, flyMs: 520, windAt: 3367, backAt: 3917, homeAt: 4397, ms: 4700 };
const phase = (p) => p.evaluate(() => window.match?.phase.kind ?? null);

/** The battle, begun: the Boss Battle screen, then START once the engine has loaded. */
async function start(p) {
  await p.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  // (The raid screen's Boss alone, as e2e/stranger.spec.ts: the Boss Battle picker keeps him locked until he's beaten on floor 10.)
  await p.goto(`${url}?debug&clock=60&nolanding&laststand=0&brain=stockfish&boss=stranger&wip=1&power=cyclone&mode=raid`);
  await p.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
}

/** One move with two taps (`touch`) or clicks: `want(legal, state)` picks it. */
async function move(p, touch, want) {
  for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++) await p.waitForTimeout(100);
  await p.waitForTimeout(700);
  const s = await p.evaluate(() => ({ fen: window.match.phase.board.fen, allowed: window.match.boss?.powers?.allowed ?? null, flip: !!document.querySelector(".hb")?.classList.contains("orientation-black"), cyclone: window.match.boss?.powers?.stranger?.cyclone ?? null }));
  const legal = new Chess(s.fen).moves({ verbose: true }).map((m) => ({ uci: m.from + m.to + (m.promotion ?? ""), from: m.from, to: m.to, captured: m.captured }));
  const ok = legal.filter((m) => !s.allowed || s.allowed.includes(m.uci));
  const pick = want(ok, s) ?? ok.find((m) => !m.captured) ?? ok[0];
  const board = await p.locator(".hb-board").first().boundingBox();
  const at = (sq) => ({ x: board.x + ((s.flip ? 7 - (sq.charCodeAt(0) - 97) : sq.charCodeAt(0) - 97) + 0.5) * (board.width / 8), y: board.y + ((s.flip ? Number(sq[1]) - 1 : 8 - Number(sq[1])) + 0.5) * (board.height / 8) });
  for (let tries = 0; tries < 8 && (await phase(p)) === "play"; tries++) {
    for (const sq of [pick.from, pick.to]) await (touch ? p.touchscreen.tap(at(sq).x, at(sq).y) : p.mouse.click(at(sq).x, at(sq).y));
    await p.waitForTimeout(400);
  }
  return pick;
}
/** The first move: a quiet one off the side (a2a3 or a7a6), the test switch's start. */
const quietFirst = (ok) => ok.find((m) => m.uci === "a2a3" || m.uci === "a7a6");
/** A fake taken: the test switch keeps the real one on its own square, so any other of the three. */
const takeFake = (ok, s) => ok.find((m) => s.cyclone && s.cyclone.squares.includes(m.to) && m.to !== s.cyclone.from);

/** Waits for the Cyclone's own screen; returns when it came up (its banner's first frame, within a poll). */
async function cycloneUp(p) {
  for (let i = 0; i < 6000 && !(await p.locator(".pm-cyclone").count()); i++) await p.waitForTimeout(10);
  return Date.now();
}

if (which === "sheet") {
  // Every key size: the twister whole, the three pieces flying out of it.
  const file = join(outDir, `cyclone-key-sizes${scheme === "dark" ? "-dark" : ""}.png`);
  await sizesSheet(file, async (p, size) => {
    await p.emulateMedia({ colorScheme: scheme });
    await start(p);
    await move(p, size.mobile, quietFirst);
    const seen = await cycloneUp(p);
    await p.waitForTimeout(Math.max(0, seen + LEAD + SCENE.splitAt + 260 - Date.now()));
  });
  console.log(file);
  await server.close();
  process.exit(0);
}

if (which === "perf") {
  // Frame times on a slowed phone (the CPU at a quarter of its speed) through the scene: each frame's gap from the one before.
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await start(p);
  await move(p, true, quietFirst);
  const cdp = await p.context().newCDPSession(p);
  await cycloneUp(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const gaps = await p.evaluate(
    ({ lead }) =>
      new Promise((done) => {
        const out = [];
        const from = performance.now();
        let last = from;
        const tick = (t) => {
          if (t - from > lead) out.push(t - last);
          last = t;
          if (document.querySelector(".pm-cyclone") && t - from < 9000) requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
    { lead: LEAD },
  );
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const sorted = [...gaps].sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(1);
  console.log(`the Cyclone's scene at 4x slower: ${gaps.length} frames, middle ${at(0.5)} ms, 95th ${at(0.95)} ms, worst ${at(1)} ms, over 50 ms: ${gaps.filter((g) => g > 50).length}`);
  await browser.close();
  await server.close();
  process.exit(0);
}

const browser = await chromium.launch();
const context = which === "desktop" ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const tag = `cyclone-${which}${scheme === "dark" ? "-dark" : ""}`;
const p = await browser.newPage({ ...context, colorScheme: scheme });
p.on("pageerror", (e) => console.log(tag, "pageerror", e.message));
const cdp = await p.context().newCDPSession(p);
const frames = [];
cdp.on("Page.screencastFrame", async (f) => {
  frames.push({ t: f.metadata.timestamp * 1000, data: f.data });
  await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => undefined);
});
await start(p);
const shot = (name) => (process.env.NOSTILLS ? null : p.screenshot({ path: join(outDir, `${tag}-${name}.png`) }));
for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++) await p.waitForTimeout(100);
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
const from = Date.now();
await move(p, !!context.hasTouch, quietFirst);
const seen = await cycloneUp(p);
const at = async (ms, name) => {
  await p.waitForTimeout(Math.max(0, seen + ms - Date.now()));
  await shot(name);
};
await at(700, "1-banner");
await at(LEAD + SCENE.landAt - 180, "2-hop");
await at(LEAD + SCENE.spinAt + 300, "3-spin");
await at(LEAD + SCENE.twisterAt + 500, "4-twister");
await at(LEAD + SCENE.splitAt + 260, "5-split");
await at(LEAD + SCENE.windAt + 200, "6-wind");
await at(LEAD + SCENE.backAt + 250, "7-back");
const c = await p.evaluate(() => window.match?.boss?.powers?.stranger?.cyclone ?? null);
console.log(tag, "the Cyclone:", JSON.stringify(c));
// Your knight takes a fake: its poof, his line.
const took = await move(p, !!context.hasTouch, takeFake);
console.log(tag, "took", took?.uci);
for (let i = 0; i < 600 && !(await p.locator(".pm-cyclone-poof").count()); i++) await p.waitForTimeout(10);
await p.waitForTimeout(120);
await shot("8-poof");
await p.waitForTimeout(700);
await shot("9-line");
for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++) await p.waitForTimeout(100);
await p.waitForTimeout(600);
await shot("10-your-turn");
const to = Date.now();
await cdp.send("Page.stopScreencast");
writeFileSync(join(outDir, `${tag}-cyclone.json`), JSON.stringify(c, null, 1));
try {
  const dir = join(outDir, `${tag}-gif`);
  mkdirSync(dir, { recursive: true });
  const fps = 20;
  let k = 0;
  for (let t = frames[0]?.t ?? from; t <= (frames.at(-1)?.t ?? to); t += 1000 / fps) {
    const f = frames.filter((x) => x.t <= t).at(-1);
    if (f) writeFileSync(join(dir, `${String(k++).padStart(5, "0")}.jpg`), Buffer.from(f.data, "base64"));
  }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "%05d.jpg"), "-vf", `scale=${which === "desktop" ? 720 : 390}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`, join(outDir, `${tag}.gif`)]);
  rmSync(dir, { recursive: true, force: true });
  console.log(`${tag}.gif: ${k} frames, ${((to - from) / 1000).toFixed(1)} s`);
} catch (e) {
  console.log("gif failed", e.message);
}
await browser.close();
await server.close();
