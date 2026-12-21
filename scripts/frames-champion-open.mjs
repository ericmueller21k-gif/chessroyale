// Opening a champion (packages/app/src/champion-open/), from its scene on the app's dev server:
//   node scripts/frames-champion-open.mjs <out dir> <champion>:<color>... [--video] [--strip] [--frames] [--size 390x844]
// --strip: its key moments side by side. --video: every 1/30 s drawn with its clock stopped there (so no frame is dropped by the
// recording), with the sound the page really played, recorded in a second page at full speed. --frames: those stills kept.
import { chromium } from "playwright";
import { createServer } from "vite";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const has = (k) => args.includes(k);
const size = has("--size") ? args[args.indexOf("--size") + 1] : "390x844";
const [width, height] = size.split("x").map(Number);
const [out, ...picks] = args.filter((a) => !a.startsWith("--") && a !== size);
const LENGTH = 6.2;
const MOMENTS = [600, 1450, 1700, 2110, 2290, 2500, 2700, 3000, 3460, 4300];
mkdirSync(out, { recursive: true });
const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5231, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--autoplay-policy=no-user-gesture-required"] });
const at = (id, pick) => `${base}?scene=${id}&champion-open=${pick}`;

/** One page held at its first frame, and a function that takes its still `ms` in. */
async function held(pick, scale) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  page.on("pageerror", (e) => console.error("page:", e.message));
  await page.goto(at("champion-open-pawn", pick));
  await page.waitForFunction(() => globalThis.__championSeek);
  return { page, still: async (ms, path) => (await page.evaluate((t) => globalThis.__championSeek(t), ms), page.screenshot({ path, ...(path?.endsWith(".jpg") ? { quality: 92, type: "jpeg" } : {}) })) };
}

/** The sound the page plays, at full speed: what reaches the speakers, recorded; from its clock's start. */
async function sound(pick, file) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => {
    const join = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const c = this.context;
        if (!c.__tap) {
          c.__tap = c.createMediaStreamDestination();
          const rec = new MediaRecorder(c.__tap.stream, { audioBitsPerSecond: 256000 });
          const parts = [];
          rec.ondataavailable = (e) => parts.push(e.data);
          rec.onstart = () => (globalThis.__recAt = performance.now());
          globalThis.__recStop = () =>
            new Promise((ok) => {
              rec.onstop = async () => ok(Array.from(new Uint8Array(await new Blob(parts).arrayBuffer())));
              rec.stop();
            });
          rec.start();
        }
        join.call(this, c.__tap);
      }
      return join.call(this, to, ...rest);
    };
    globalThis.__crateCues = [];
  });
  await page.goto(at("champion-open-end", pick));
  // (Its Done, then Play again: the tap that turns the sound on, as in the game.)
  await page.getByTestId("champion-open-done").click();
  await page.goto(at("champion-open", pick));
  await page.locator('[data-ended=""]').waitFor({ timeout: 20000 });
  await page.getByTestId("champion-open-done").click();
  await page.getByTestId("champion-open-again").click();
  await page.waitForTimeout(900);
  await page.getByTestId("champion-open-figure").waitFor({ timeout: 20000 });
  await page.waitForTimeout(LENGTH * 1000 + 800);
  const { bytes, from } = await page.evaluate(async () => {
    const start = globalThis.__crateCues.at(-1).at;
    return { bytes: await globalThis.__recStop(), from: (start - globalThis.__recAt) / 1000 };
  });
  writeFileSync(file, Buffer.from(bytes));
  await page.close();
  return from;
}

await (await browser.newPage()).goto(at("champion-open-pawn", picks[0])).catch(() => undefined);
await Promise.all(
  picks.map(async (pick) => {
    const name = pick.replace(":", "-");
    if (has("--strip")) {
      const { page, still } = await held(pick, 1);
      const shots = [];
      for (const ms of MOMENTS) shots.push({ ms, png: (await still(ms)).toString("base64") });
      await page.close();
      const sheet = await browser.newPage({ viewport: { width: MOMENTS.length * (width / 2 + 8) + 8, height: 100 } });
      await sheet.setContent(`<body style="margin:0;padding:8px;background:#222;font:600 13px system-ui;color:#eee;display:flex;gap:8px">${shots.map((s) => `<div>${(s.ms / 1000).toFixed(2)} s<img src="data:image/png;base64,${s.png}" style="display:block;width:${width / 2}px"></div>`).join("")}</body>`);
      await sheet.screenshot({ path: join(out, `${name}-strip.png`), fullPage: true });
      await sheet.close();
    }
    if (has("--video")) {
      const dir = join(out, `${name}-frames`);
      mkdirSync(dir, { recursive: true });
      const n = Math.round(LENGTH * 30);
      const third = async (k) => {
        const { page, still } = await held(pick, 2);
        for (let i = k; i < n; i += 3) await still((i * 1000) / 30, join(dir, `${String(i).padStart(4, "0")}.jpg`));
        await page.close();
      };
      const wav = join(out, `${name}.webm`);
      // (The recorder runs a little behind the clock: the first knock, 650 ms in (timeline.ts stir1At), sets the sound exactly.)
      const about = await sound(pick, wav);
      const pcm = new Float32Array(new Uint8Array(execFileSync("ffmpeg", ["-loglevel", "error", "-ss", String(about + 0.3), "-i", wav, "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], { maxBuffer: 1 << 28 })).buffer);
      const from = about + 0.3 + pcm.findIndex((v) => Math.abs(v) > 0.02) / 8000 - 0.65;
      await Promise.all([0, 1, 2].map(third));
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", join(dir, "%04d.jpg"), "-ss", String(Math.max(0, from)), "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", String(LENGTH), "-movflags", "+faststart", join(out, `${name}.mp4`)]);
      rmSync(wav);
      if (!has("--frames")) rmSync(dir, { recursive: true });
      console.log(`${name}.mp4, sound from ${from.toFixed(3)} s`);
    }
  }),
);
await browser.close();
await server.close();
