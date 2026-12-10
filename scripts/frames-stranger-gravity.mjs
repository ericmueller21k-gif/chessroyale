// The Stranger's Gravity Well frame by frame, on a phone (390 x 844 at 2x) or a computer: a solo battle with it brought early
// (?power=gravity: the warning as turn 2 begins, the well at the start of his turn after your 2nd move), played with real taps. Records
// every frame the browser paints (Chrome's screencast) from the warning to your turn after the well, saves stills at its beats (the
// warning, its banner, the board before the pull, the pieces sliding, landed) and a GIF of the whole thing at real speed, and prints
// the pieces it pulled.
//   node scripts/frames-stranger-gravity.mjs <out-dir> [phone|desktop] [light|dark]
// The key sizes' sheet (scripts/key-sizes.mjs: every key size, the pieces mid-pull), one picture:
//   node scripts/frames-stranger-gravity.mjs <out-dir> sheet [light|dark]
// Its frame times on a slowed phone, beside his storm's scene measured the same way:
//   node scripts/frames-stranger-gravity.mjs <out-dir> perf
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { Chess } from "chess.js";
import { sizesSheet } from "./key-sizes.mjs";

const [out = "gravity-frames", which = "phone", scheme = "light"] = process.argv.slice(2);
const outDir = resolve(out);
mkdirSync(outDir, { recursive: true });
const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5233, strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0];
// (PW_CHROMIUM: another Chromium; a helper's box keeps one at /opt/pw-browsers/chromium. The sheet's own launch gets it too.)
const chrome = process.env.PW_CHROMIUM ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : "");
const launch = chromium.launch.bind(chromium);
if (chrome) chromium.launch = (o = {}) => launch({ ...o, executablePath: chrome });
// (Its banner's hold, the whole banner (BOSS_BANNER.ms), then WELL_SCENE's beats: packages/chess/src/bosses/stranger.ts.)
const LEAD = 2250;
const SCENE = { tossAt: 450, sinkAt: 1050, beamsAt: 3000, domeAt: 4167, pulses: [4900, 5650, 6400], squeezeAt: 7150, landMs: 400, fadeAt: 8167, ms: 9300 };
const MIDDLE = ["e2e4", "d2d4", "g1f3", "b1c3", "c1f4", "f1d3", "c1e3", "f1c4", "e7e5", "d7d5", "g8f6", "b8c6", "c8f5", "f8d6"];
const phase = (p) => p.evaluate(() => window.match?.phase.kind ?? null);

/** The battle, begun: the Boss Battle screen, then START once the engine has loaded. */
async function start(p) {
  await p.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  await p.goto(`${url}?debug&clock=60&nolanding&laststand=0&brain=stockfish&boss=stranger&wip=1&power=gravity`);
  await p.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
  for (let i = 0; i < 600 && (await p.getByText("Loading the engine").count()); i++) await p.waitForTimeout(200);
  await p.getByRole("main").getByRole("button", { name: "START" }).click();
}

/** One move with two taps (`touch`) or clicks: a quiet one toward the middle. */
async function move(p, touch) {
  for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++) await p.waitForTimeout(100);
  await p.waitForTimeout(700);
  const s = await p.evaluate(() => ({ fen: window.match.phase.board.fen, allowed: window.match.boss?.powers?.allowed ?? null, flip: !!document.querySelector(".hb")?.classList.contains("orientation-black") }));
  const legal = new Chess(s.fen).moves({ verbose: true }).map((m) => ({ uci: m.from + m.to + (m.promotion ?? ""), from: m.from, to: m.to, captured: m.captured }));
  const ok = legal.filter((m) => !s.allowed || s.allowed.includes(m.uci));
  const pick = MIDDLE.map((u) => ok.find((m) => m.uci === u)).find(Boolean) ?? ok.find((m) => !m.captured) ?? ok[0];
  const board = await p.locator(".hb-board").first().boundingBox();
  const at = (sq) => ({ x: board.x + ((s.flip ? 7 - (sq.charCodeAt(0) - 97) : sq.charCodeAt(0) - 97) + 0.5) * (board.width / 8), y: board.y + ((s.flip ? Number(sq[1]) - 1 : 8 - Number(sq[1])) + 0.5) * (board.height / 8) });
  for (let tries = 0; tries < 8 && (await phase(p)) === "play"; tries++) {
    for (const sq of [pick.from, pick.to]) await (touch ? p.touchscreen.tap(at(sq).x, at(sq).y) : p.mouse.click(at(sq).x, at(sq).y));
    await p.waitForTimeout(400);
  }
}

/** Waits for the well's own screen; returns when it came up (its banner's first frame, within a poll). */
async function wellUp(p) {
  for (let i = 0; i < 6000 && !(await p.locator(".pm-gravity").count()); i++) await p.waitForTimeout(10);
  return Date.now();
}

if (which === "sheet") {
  // Every key size: the dome whole over the board, the pieces mid-pull (after his second push).
  const file = join(outDir, `gravity-key-sizes${scheme === "dark" ? "-dark" : ""}.png`);
  await sizesSheet(file, async (p, size) => {
    await p.emulateMedia({ colorScheme: scheme });
    await start(p);
    await move(p, size.mobile);
    await move(p, size.mobile);
    const seen = await wellUp(p);
    await p.waitForTimeout(Math.max(0, seen + LEAD + SCENE.pulses[1] + 300 - Date.now()));
  });
  console.log(file);
  await server.close();
  process.exit(0);
}

if (which === "perf") {
  // Frame times on a slowed phone (the CPU at a quarter of its speed), through the well's scene and, the same way, his storm's:
  // each frame's gap from the one before, its middle, its 95th in a hundred and its worst.
  const browser = await chromium.launch();
  for (const power of ["gravity", "storm"]) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await p.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    await p.goto(`${url}?debug&clock=60&nolanding&laststand=0&brain=stockfish&boss=stranger&wip=1&power=${power}`);
    await p.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    for (let i = 0; i < 600 && (await p.getByText("Loading the engine").count()); i++) await p.waitForTimeout(200);
    await p.getByRole("main").getByRole("button", { name: "START" }).click();
    await move(p, true);
    await move(p, true);
    const cdp = await p.context().newCDPSession(p);
    const sel = power === "gravity" ? ".pm-gravity" : ".pm-storm";
    for (let i = 0; i < 6000 && !(await p.locator(sel).count()); i++) await p.waitForTimeout(10);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const gaps = await p.evaluate(
      ({ sel, lead }) =>
        new Promise((done) => {
          const out = [];
          const from = performance.now();
          let last = from;
          const tick = (t) => {
            if (t - from > lead) out.push(t - last);
            last = t;
            if (document.querySelector(sel) && t - from < 14000) requestAnimationFrame(tick);
            else done(out);
          };
          requestAnimationFrame(tick);
        }),
      { sel, lead: LEAD },
    );
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const sorted = [...gaps].sort((a, b) => a - b);
    const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(1);
    console.log(`${power}'s scene at 4x slower: ${gaps.length} frames, middle ${at(0.5)} ms, 95th ${at(0.95)} ms, worst ${at(1)} ms, over 50 ms: ${gaps.filter((g) => g > 50).length}`);
    await p.close();
  }
  await browser.close();
  await server.close();
  process.exit(0);
}

const browser = await chromium.launch();
const context = which === "desktop" ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const tag = `gravity-${which}${scheme === "dark" ? "-dark" : ""}`;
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
await move(p, !!context.hasTouch);
// (The warning, as your next turn begins.)
for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++) await p.waitForTimeout(100);
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
const from = Date.now();
await p.waitForTimeout(900);
await shot("1-warning");
await move(p, !!context.hasTouch);
const seen = await wellUp(p);
const at = async (ms, name) => {
  await p.waitForTimeout(Math.max(0, seen + ms - Date.now()));
  await shot(name);
};
await at(700, "2-banner");
await at(LEAD + SCENE.tossAt + 350, "3-lob");
await at(LEAD + SCENE.sinkAt + 250, "4-sink");
await at(LEAD + SCENE.beamsAt - 350, "5-ripples");
await at(LEAD + SCENE.beamsAt + 600, "6-beams");
await at(LEAD + SCENE.domeAt + 300, "7-dome");
await at(LEAD + SCENE.pulses[1] + 120, "8-pull");
await at(LEAD + SCENE.squeezeAt + 200, "9-squeeze");
await at(LEAD + SCENE.fadeAt + 380, "10-fade");
await at(LEAD + SCENE.ms - 150, "11-landed");
const w = await p.evaluate(() => window.match?.boss?.powers?.stranger?.well ?? null);
console.log(tag, "the well:", JSON.stringify(w));
for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++) await p.waitForTimeout(100);
await p.waitForTimeout(600);
await shot("12-your-turn");
const to = Date.now();
await cdp.send("Page.stopScreencast");
writeFileSync(join(outDir, `${tag}-well.json`), JSON.stringify(w, null, 1));
// The GIF at real speed: the frames laid on a 20 a second grid (each slot the latest frame painted by then).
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
