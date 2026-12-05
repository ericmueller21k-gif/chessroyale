// MOCKUP (Dec 5): GIFs of the epic landings' directions (crate-open/epic.tsx) on the crate preview page, seeked frame by frame.
//   npx tsx scripts/epic-landing-mockup.ts <out dir> kind=rider|trans epic=none|a|b|c [tease=back] [w=390] [h=844] [reduced=1]
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { CRATE_OPEN } from "@chessroyale/core";
import { RIDER_FILL, timeline } from "../packages/app/src/crate-open/timeline.ts";
import { EPIC, type Epic } from "../packages/app/src/crate-open/epic.tsx";
import { TEASE } from "../packages/app/src/crate-open/tease.ts";

const [dir = "epic", ...args] = process.argv.slice(2);
const arg = (k: string) => args.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1);
const kind = arg("kind") ?? "rider";
const epic = (arg("epic") ?? "none") as Epic | "none";
const tease = arg("tease") ?? "back";
const reduced = arg("reduced") === "1";
const size = { width: Number(arg("w") ?? 390), height: Number(arg("h") ?? 844) };
const fps = Number(arg("fps") ?? 30);
mkdirSync(dir, { recursive: true });

const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5198, strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, reducedMotion: reduced ? "reduce" : "no-preference" });
const warm = await ctx.newPage();
await warm.goto(`${url}crate-open-preview.html?capture=1&delay=0`);
await warm.waitForTimeout(4000);
await warm.close();

const rider = kind === "rider";
const q = rider ? `look=boss&rider=shopping-cart&tier=mythic&fischer=0&tease=${tease}` : `look=beta&tier=legendary&fischer=1`;
const page = await ctx.newPage();
page.on("pageerror", (e) => console.error("page:", e.message));
await page.goto(`${url}crate-open-preview.html?capture=1&delay=0&hold=1${epic === "none" ? "" : `&epic=${epic}`}&${q}`);
await page.waitForFunction(() => ((globalThis as { __crateAnims?: unknown[] }).__crateAnims ?? []).length > 0);
await page.evaluate(() => document.fonts.ready);

const extra = epic === "none" ? { fill: 0, hold: 0, banner: 0 } : EPIC[epic];
const spin = CRATE_OPEN.spinMs + (rider && !reduced ? TEASE.teeterMs + TEASE.resolveMs : 0);
const T = rider ? timeline(spin, false, true, RIDER_FILL.holdMs + extra.hold) : timeline(spin);
const bannerAt = T.bannerAt + extra.banner;
// From the strip's last slow second (a rider: its teeter) to the card, or a second and a half into Transcendent's banner.
const from = rider ? T.spinAt + CRATE_OPEN.spinMs - 700 : T.stop - 1300;
const to = rider ? T.cardAt + T.cardMs + 900 : bannerAt + 2000;
const frames = join(dir, `frames-${kind}-${epic}${reduced ? "-reduced" : ""}`);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames);
let banner = false;
let bannerFirst = 0;
for (let i = 0, ms = from; ms <= to; i++, ms = from + (i * 1000) / fps) {
  if (!rider && ms >= bannerAt && !banner) {
    banner = true;
    // (The banner's own timer to the second strip would fire in real time mid-capture: dropped here, the GIF ends on the banner.)
    await page.evaluate(() => {
      const st = window.setTimeout;
      (window as { setTimeout: unknown }).setTimeout = (f: () => void, ms?: number) => (ms !== undefined && ms >= 2500 ? 0 : st(f, ms));
      (globalThis as { __crateStop?: () => void }).__crateStop?.();
    });
    await page.waitForSelector(".fight-banner");
    bannerFirst = ms;
  }
  await page.evaluate(
    ([m, b]) => {
      (window as unknown as { __seek: (ms: number) => void }).__seek(m);
      // (The banner's own CSS animations, from its first frame.)
      if (b >= 0) for (const a of document.getAnimations()) if (a instanceof CSSAnimation) (a.pause(), (a.currentTime = b));
    },
    [ms, banner ? ms - bannerFirst : -1] as const,
  );
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: join(frames, `${String(i).padStart(4, "0")}.png`) });
}
await browser.close();
await server.close();
const name = `${kind}-${epic}${reduced ? "-reduced" : ""}`;
const gif = join(dir, `${name}.gif`);
const pal = join(frames, "pal.png");
const scale = `fps=${fps},scale=${size.width}:-1:flags=lanczos`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(frames, "%04d.png"), "-vf", `${scale},palettegen=max_colors=160:stats_mode=diff`, pal]);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(frames, "%04d.png"), "-i", pal, "-lavfi", `${scale}[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle`, gif]);
if (arg("keep") !== "1") rmSync(frames, { recursive: true, force: true });
console.log(`wrote ${gif}`);
