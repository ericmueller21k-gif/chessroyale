// The Stranger's Soul Blade frame by frame, on a phone (390 x 844 at 2x) or a computer: a solo battle with it brought early
// (?power=soulblade: warned on your 2nd turn, it comes at the start of his turn after your 2nd move), played with real taps. Records every
// frame the browser paints (Chrome's screencast) from your first move to your turn after it, saves stills at its beats (its banner, his
// hop to his own piece, the stab, the lift, the second blade, the tear, the halves going into the blades, the blaze, the leap, the combo,
// the shatter, his hop home, your turn) and a GIF of the whole thing at real speed.
//   node scripts/frames-stranger-soulblade.mjs <out-dir> [phone|desktop] [light|dark]
// The key sizes' sheet (scripts/key-sizes.mjs: every key size), one picture each at the tear and at the combo:
//   node scripts/frames-stranger-soulblade.mjs <out-dir> sheet [light|dark]
// Its frame times on a slowed phone:
//   node scripts/frames-stranger-soulblade.mjs <out-dir> perf
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { Chess } from "chess.js";
import { sizesSheet } from "./key-sizes.mjs";

const [out = "soulblade-frames", which = "phone", scheme = "light"] =
  process.argv.slice(2);
const outDir = resolve(out);
mkdirSync(outDir, { recursive: true });
const server = await createServer({
  root: "packages/app",
  configFile: "packages/app/vite.config.ts",
  server: { port: 5234, strictPort: false },
  logLevel: "error",
});
await server.listen();
const url = server.resolvedUrls.local[0];
const chrome =
  process.env.PW_CHROMIUM ??
  (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : "");
const launch = chromium.launch.bind(chromium);
if (chrome)
  chromium.launch = (o = {}) => launch({ ...o, executablePath: chrome });
// (Its banner's hold, the whole banner (BOSS_BANNER.ms), then SOUL_SCENE's beats: packages/chess/src/bosses/stranger.ts.)
const LEAD = 2250;
const SCENE = {
  landAt: 480,
  drawAt: 680,
  stabAt: 1380,
  liftAt: 1640,
  liftMs: 420,
  stab2At: 2340,
  tearAt: 2900,
  tearMs: 260,
  absorbAt: 3300,
  absorbMs: 950,
  chargeAt: 4300,
  leapAt: 5000,
  leapMs: 600,
  hits: [5850, 6110, 6370],
  heavyAt: 6800,
  sheatheAt: 7240,
  backAt: 7760,
  homeAt: 8240,
  ms: 8600,
};
const phase = (p) => p.evaluate(() => window.match?.phase.kind ?? null);

/** The battle, begun: the Boss Battle screen, then START once the engine has loaded. */
async function start(p) {
  await p.addInitScript(() =>
    localStorage.setItem("hunchess.tutorial.dismissed", "1"),
  );
  // (The raid screen's Boss alone, as e2e/stranger.spec.ts: the Boss Battle picker keeps him locked until he's beaten on floor 10.)
  await p.goto(
    `${url}?debug&clock=60&nolanding&laststand=0&brain=stockfish&boss=stranger&wip=1&power=soulblade&mode=raid`,
  );
  await p
    .getByRole("main")
    .getByRole("button", { name: /^Boss alone/ })
    .click();
}

/** One move with two taps (`touch`) or clicks: `want(legal, state)` picks it. */
async function move(p, touch, want) {
  for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++)
    await p.waitForTimeout(100);
  await p.waitForTimeout(700);
  const s = await p.evaluate(() => ({
    fen: window.match.phase.board.fen,
    allowed: window.match.boss?.powers?.allowed ?? null,
    flip: !!document
      .querySelector(".hb")
      ?.classList.contains("orientation-black"),
  }));
  const legal = new Chess(s.fen)
    .moves({ verbose: true })
    .map((m) => ({
      uci: m.from + m.to + (m.promotion ?? ""),
      from: m.from,
      to: m.to,
      captured: m.captured,
    }));
  const ok = legal.filter((m) => !s.allowed || s.allowed.includes(m.uci));
  const pick = want(ok, s) ?? ok.find((m) => !m.captured) ?? ok[0];
  const board = await p.locator(".hb-board").first().boundingBox();
  const at = (sq) => ({
    x:
      board.x +
      ((s.flip ? 7 - (sq.charCodeAt(0) - 97) : sq.charCodeAt(0) - 97) + 0.5) *
        (board.width / 8),
    y:
      board.y +
      ((s.flip ? Number(sq[1]) - 1 : 8 - Number(sq[1])) + 0.5) *
        (board.height / 8),
  });
  for (let tries = 0; tries < 8 && (await phase(p)) === "play"; tries++) {
    for (const sq of [pick.from, pick.to])
      await (touch
        ? p.touchscreen.tap(at(sq).x, at(sq).y)
        : p.mouse.click(at(sq).x, at(sq).y));
    await p.waitForTimeout(400);
  }
  return pick;
}
/** A quiet move: a pawn one square off the side first (a3, h3 or their Black twins), then any quiet one. */
const QUIET = ["a2a3", "h2h3", "a7a6", "h7h6", "b2b3", "g2g3", "b7b6", "g7g6"];
const quiet = (ok) => ok.find((m) => QUIET.includes(m.uci) && !m.captured);

/** Waits for Soul Blade's own screen; returns when it came up (its banner's first frame, within a poll). */
async function soulUp(p) {
  for (let i = 0; i < 9000 && !(await p.locator(".pm-soulblade").count()); i++)
    await p.waitForTimeout(10);
  return Date.now();
}
/** Your two moves up to it. */
async function toIt(p, touch) {
  await move(p, touch, quiet);
  await move(p, touch, quiet);
  return soulUp(p);
}

if (which === "sheet") {
  // Every key size: the piece torn in two on his blades, and his combo on your rook.
  for (const [name, ms] of [
    ["tear", LEAD + SCENE.tearAt + SCENE.tearMs + 60],
    ["combo", LEAD + SCENE.hits[1] + 40],
  ]) {
    const file = join(
      outDir,
      `soulblade-key-sizes-${name}${scheme === "dark" ? "-dark" : ""}.png`,
    );
    await sizesSheet(file, async (p, size) => {
      await p.emulateMedia({ colorScheme: scheme });
      await start(p);
      const seen = await toIt(p, size.mobile);
      await p.waitForTimeout(Math.max(0, seen + ms - Date.now()));
    });
    console.log(file);
  }
  await server.close();
  process.exit(0);
}

if (which === "perf") {
  // Frame times on a slowed phone (the CPU at a quarter of its speed) through the scene: each frame's gap from the one before.
  const browser = await chromium.launch();
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await start(p);
  await move(p, true, quiet);
  await move(p, true, quiet);
  const cdp = await p.context().newCDPSession(p);
  await soulUp(p);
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
          if (document.querySelector(".pm-soulblade") && t - from < 12000)
            requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
    { lead: LEAD },
  );
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const sorted = [...gaps].sort((a, b) => a - b);
  const at = (q) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(
      1,
    );
  console.log(
    `Soul Blade's scene at 4x slower: ${gaps.length} frames, middle ${at(0.5)} ms, 95th ${at(0.95)} ms, worst ${at(1)} ms, over 50 ms: ${gaps.filter((g) => g > 50).length}`,
  );
  await browser.close();
  await server.close();
  process.exit(0);
}

const browser = await chromium.launch();
const context =
  which === "desktop"
    ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
    : {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      };
const tag = `soulblade-${which}${scheme === "dark" ? "-dark" : ""}`;
const p = await browser.newPage({ ...context, colorScheme: scheme });
p.on("pageerror", (e) => console.log(tag, "pageerror", e.message));
const cdp = await p.context().newCDPSession(p);
const frames = [];
cdp.on("Page.screencastFrame", async (f) => {
  frames.push({ t: f.metadata.timestamp * 1000, data: f.data });
  await cdp
    .send("Page.screencastFrameAck", { sessionId: f.sessionId })
    .catch(() => undefined);
});
await start(p);
const shot = (name) =>
  process.env.NOSTILLS
    ? null
    : p.screenshot({ path: join(outDir, `${tag}-${name}.png`) });
for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++)
  await p.waitForTimeout(100);
await cdp.send("Page.startScreencast", {
  format: "jpeg",
  quality: 80,
  everyNthFrame: 1,
});
const from = Date.now();
const seen = await toIt(p, !!context.hasTouch);
const at = async (ms, name) => {
  await p.waitForTimeout(Math.max(0, seen + ms - Date.now()));
  await shot(name);
};
if (!process.env.EXTRA) {
  await at(700, "01-banner");
  await at(LEAD + SCENE.landAt - 200, "02-hop");
  await at(LEAD + SCENE.stabAt + 60, "03-stab");
  await at(LEAD + SCENE.liftAt + SCENE.liftMs + 100, "04-lift");
  await at(LEAD + SCENE.stab2At + 80, "05-second-blade");
  await at(LEAD + SCENE.tearAt + SCENE.tearMs + 60, "06-tear");
  await at(LEAD + SCENE.absorbAt + 450, "07-absorb");
  await at(LEAD + SCENE.chargeAt + 300, "08-blaze");
  await at(LEAD + SCENE.leapAt + 330, "09-leap");
  await at(LEAD + SCENE.hits[0] + 40, "10-hit1");
  await at(LEAD + SCENE.hits[2] + 40, "11-hit3");
  await at(LEAD + SCENE.heavyAt + 60, "12-heavy");
  await at(LEAD + SCENE.heavyAt + 300, "13-shatter");
  await at(LEAD + SCENE.backAt + 250, "14-back");
}
// (More stills at any ms of the scene: EXTRA=3400,3700.)
for (const ms of (process.env.EXTRA ?? "")
  .split(",")
  .filter(Boolean)
  .map(Number))
  await at(LEAD + ms, `x-${ms}`);
const b = await p.evaluate(
  () => window.match?.boss?.powers?.stranger?.blade ?? null,
);
console.log(tag, "Soul Blade:", JSON.stringify(b));
for (let i = 0; i < 900 && (await phase(p)) !== "play"; i++)
  await p.waitForTimeout(100);
await p.waitForTimeout(600);
await shot("15-your-turn");
const to = Date.now();
await cdp.send("Page.stopScreencast");
writeFileSync(join(outDir, `${tag}-blade.json`), JSON.stringify(b, null, 1));
try {
  const dir = join(outDir, `${tag}-gif`);
  mkdirSync(dir, { recursive: true });
  const fps = 20;
  let k = 0;
  for (
    let t = frames[0]?.t ?? from;
    t <= (frames.at(-1)?.t ?? to);
    t += 1000 / fps
  ) {
    const f = frames.filter((x) => x.t <= t).at(-1);
    if (f)
      writeFileSync(
        join(dir, `${String(k++).padStart(5, "0")}.jpg`),
        Buffer.from(f.data, "base64"),
      );
  }
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    String(fps),
    "-i",
    join(dir, "%05d.jpg"),
    "-vf",
    `scale=${which === "desktop" ? 720 : 390}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`,
    join(outDir, `${tag}.gif`),
  ]);
  rmSync(dir, { recursive: true, force: true });
  console.log(`${tag}.gif: ${k} frames, ${((to - from) / 1000).toFixed(1)} s`);
} catch (e) {
  console.log("gif failed", e.message);
}
await browser.close();
await server.close();
