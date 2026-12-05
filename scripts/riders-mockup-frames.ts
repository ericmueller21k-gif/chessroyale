// The boss crates' random riders mockup (Dec 5; packages/app/riders-mockup.html), as stills and GIFs:
//   npx tsx scripts/riders-mockup-frames.ts <out dir> [only=tiles,colors,strip,desk,shoot,back,miss,land]
// Stills at 2x (phone 390x844; the computer's at 1440x900, 1x); GIFs at phone size, 25 frames a second, the clock stopped at each frame.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";
import { createServer } from "vite";
import { CRATE_OPEN } from "../packages/core/src/settings.ts";
import { RIDER_FILL, timeline } from "../packages/app/src/crate-open/timeline.ts";
import { TEASE } from "../packages/app/src/crate-open/tease.ts";

const [dir = "riders-mockup", ...args] = process.argv.slice(2);
const only = args.find((a) => a.startsWith("only="))?.slice(5).split(",");
const want = (k: string) => !only || only.includes(k);
mkdirSync(dir, { recursive: true });

const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5198, strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const PHONE = { width: 390, height: 844 };

async function open(query: string, size = PHONE, scale = 2): Promise<Page> {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale });
  page.on("pageerror", (e) => console.error("page:", e.message));
  await page.goto(`${url}riders-mockup.html?${query}`);
  await page.evaluate(() => document.fonts.ready);
  // (Every ride's drawing loaded: its own chunk.)
  await page.waitForFunction(() => document.querySelectorAll('[data-drawn="0"]').length === 0, null, { timeout: 20000 });
  return page;
}
const frame = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
async function seekable(page: Page) {
  await page.waitForFunction(() => ((globalThis as { __crateAnims?: unknown[] }).__crateAnims ?? []).length > 0);
  await page.waitForFunction(() => document.querySelectorAll('[data-drawn="0"]').length === 0, null, { timeout: 20000 });
  return async (ms: number, file: string) => {
    await page.evaluate((m) => (window as unknown as { __seek: (ms: number) => void }).__seek(m), ms);
    await frame(page);
    await page.screenshot({ path: join(dir, file) });
  };
}
async function gif(query: string, name: string, from: number, to: number) {
  const page = await open(query, PHONE, 1);
  const at = await seekable(page);
  const tmp = join(dir, `.frames-${name}`);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp);
  let i = 0;
  for (let ms = from; ms <= to; ms += 40) await at(ms, join(`.frames-${name}`, `f${String(i++).padStart(4, "0")}.png`));
  // (Hold the last frame a beat.)
  for (let k = 0; k < 12; k++) await at(to, join(`.frames-${name}`, `f${String(i++).padStart(4, "0")}.png`));
  await page.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "25", "-i", join(tmp, "f%04d.png"), "-vf", "split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", join(dir, `${name}.gif`)]);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`${name}.gif: ${i} frames`);
}

const Tt = timeline(CRATE_OPEN.spinMs + TEASE.teeterMs + TEASE.resolveMs, true, true);
const Tl = timeline(CRATE_OPEN.spinMs, false, true, RIDER_FILL.holdMs);

if (want("tiles")) {
  const page = await open("view=tiles", { width: 540, height: 720 });
  await frame(page);
  await page.screenshot({ path: join(dir, "01-rider-tiles.png") });
  await page.close();
}
if (want("colors")) {
  const page = await open("view=colors");
  await frame(page);
  await page.screenshot({ path: join(dir, "08-colors-locker.png"), fullPage: true });
  await page.close();
}
if (want("colors")) {
  const page = await open("view=colors-big");
  await frame(page);
  await page.screenshot({ path: join(dir, "09-colors-big.png"), fullPage: true });
  await page.close();
}
if (want("strip")) {
  const at = await seekable(await open("view=strip&capture=1&tease=back"));
  await at(Tt.spinAt + CRATE_OPEN.spinMs + TEASE.teeterMs * 0.25, "02-strip-phone.png");
}
if (want("desk")) {
  const at = await seekable(await open("view=strip&capture=1&tease=back", { width: 1440, height: 900 }, 1));
  await at(Tt.spinAt + CRATE_OPEN.spinMs + TEASE.teeterMs * 0.25, "03-strip-computer.png");
}
const teaseFrom = Tt.spinAt + CRATE_OPEN.spinMs - 1700;
for (const t of ["shoot", "back", "miss"]) if (want(t)) await gif(`view=strip&capture=1&tease=${t}`, `tease-${t}`, teaseFrom, Tt.landAt + 200);
if (want("land")) {
  const at = await seekable(await open("view=strip&capture=1&tease=land"));
  await at(Tl.stop, "05-land-stop.png");
  await at(Tl.stop + 80 + RIDER_FILL.fillMs * 0.5, "06-land-fill.png");
  await at(Tl.cardAt + Tl.cardMs + 500, "07-land-card.png");
  await gif("view=strip&capture=1&tease=land", "land", Tl.spinAt + Tl.spinMs - 1700, Tl.cardAt + Tl.cardMs + 500);
}
await browser.close();
await server.close();
