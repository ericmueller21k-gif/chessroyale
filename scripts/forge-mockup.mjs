// MOCKUP ONLY (branch claude/forge-mockup): the Forge mockups' stills and videos.
// - Each scene (packages/app/src/scenes.ts, `forge-*`) at a phone (390 × 844) and a computer (1366 × 768), light and dark, alone and as
//   one sheet per scene.
// - The town shop's room: the walrus at his forge, and his card open (a tap on him), the same four ways.
// - Key-size sheets: the walrus's card in the room, and the forge's item pick, at every KEY_SIZES size.
// - Videos (phone, real speed): the walrus's idle in the room; the forge moment (his card, Forge, an item, the overwrite, the forge, the reveal).
// The server must be up with the test switches on: `npx wrangler dev --enable-containers=false --var TEST_SWITCHES:1` (after `npm run build`).
//   node scripts/forge-mockup.mjs <out dir> [--base http://localhost:8787] [--only scenes,room,sizes,video]
// (PW_CHROMIUM=<path>: a Chromium of its own, when Playwright's own isn't installed.)
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { chromium } from "playwright";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

const args = process.argv.slice(2);
const out = args[0] ?? "forge-stills";
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const base = opt("--base", "http://localhost:8787");
const only = opt("--only", "scenes,room,sizes,video").split(",");
const SCENES = ["forge-sword", "forge-swords-rook", "forge-swords-knight", "forge-swords-queen", "forge-swords-gold", "forge-sword-gold", "forge-sword-transcendent", "forge-pick", "forge-replace", "forge-forging", "forge-reveal", "forge-reveal-gold", "forge-reveal-grand", "forge-card", "forge-card-four", "forge-end", "forge-end-open", "forge-duel-pop", "forge-duel-tap", "forge-first-quest", "forge-first-done", "forge-starter-crate"];
// (`--scenes a,b`: only these.)
const PICKED = opt("--scenes", "");
if (PICKED) SCENES.splice(0, SCENES.length, ...PICKED.split(","));
const SIZES = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "computer", width: 1366, height: 768, mobile: false },
];
const THEMES = ["light", "dark"];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM, args: ["--no-sandbox"] } : {});

const context = (s, theme, more = {}) =>
  browser
    .newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, colorScheme: theme, deviceScaleFactor: more.dpr ?? 2, ...(more.video ? { recordVideo: { dir: more.video, size: { width: s.width, height: s.height } } } : {}) })
    .then(async (ctx) => {
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem("hunchess.tutorial.dismissed", "1");
        } catch {
          /* no storage */
        }
      });
      return ctx;
    });

/** Into the town shop's room (the town by day, a glide to the shop's door, Go in). */
async function intoRoom(page, roll = "gold") {
  await page.goto(`${base}/town?sky=day&forgeroll=${roll}&sword=${opt("--sword", "queen")}`);
  const town = page.locator("canvas.town-canvas");
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 });
  await page.evaluate(() => window.__townGlide?.([0, 39]));
  await page.waitForTimeout(1500);
  for (let i = 0; i < 25 && !(await page.getByRole("button", { name: "Go in" }).isVisible()); i++) {
    const xy = await page.evaluate(() => window.__townAt?.("shop", "shop") ?? null);
    const bb = await town.boundingBox();
    if (xy && bb) await page.mouse.click(bb.x + xy.x, bb.y + xy.y);
    await page.waitForTimeout(700);
  }
  await page.getByRole("button", { name: "Go in" }).click();
  await page.waitForFunction(() => document.querySelector("canvas.town-shop-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 60_000 });
  // (The room's name banner over its first seconds: past it.)
  await page.waitForTimeout(6000);
}
/** A tap on the walrus (the room's second keeper): it walks you to him and opens his card. */
async function tapWalrus(page) {
  const card = page.getByRole("dialog", { name: "Forge", exact: true });
  for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
    const xy = await page.evaluate(() => window.__shopAt?.("aside") ?? null);
    const bb = await page.locator("canvas.town-shop-canvas").boundingBox();
    if (xy && bb) await page.mouse.click(bb.x + xy.x, bb.y + xy.y);
    await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(1200);
}
/** A recording cut to start `fromS` in (the walk through the town left out), as an mp4 where ffmpeg is installed; else as recorded. */
function cut(raw, name, fromS) {
  const mp4 = join(out, `${name}.mp4`);
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", String(Math.max(0, fromS)), "-i", raw, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  if (r.status === 0) rmSync(raw);
  else renameSync(raw, join(out, `${name}.webm`));
}
async function sheet(name, title, shots, scale) {
  const page = await browser.newPage({ viewport: { width: 2400, height: 800 } });
  const cells = shots.map(({ label, png, w }) => `<figure style="margin:0"><figcaption>${label}</figcaption><img src="data:image/png;base64,${png}" style="width:${w * scale(w)}px"></figure>`).join("");
  await page.setContent(`<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;width:max-content;max-width:2350px"><h2 style="width:100%;margin:0">${title}</h2>${cells}</body>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, name), fullPage: true });
  await page.close();
}

try {
  if (only.includes("scenes"))
    for (const scene of SCENES) {
      const shots = [];
      for (const s of SIZES)
        for (const theme of THEMES) {
          const ctx = await context(s, theme);
          const page = await ctx.newPage();
          await page.goto(`${base}/?scene=${scene}&theme=${theme}`);
          // (The end page runs its XP and coin sequence first.)
          await page.waitForTimeout(scene.startsWith("forge-end") ? 14_000 : 4000);
          const png = await page.screenshot();
          writeFileSync(join(out, `${scene}-${s.name}-${theme}.png`), png);
          shots.push({ label: `${s.name} · ${s.width} × ${s.height} · ${theme}`, png: png.toString("base64"), w: s.width });
          await ctx.close();
        }
      await sheet(`sheet-${scene}.png`, scene, shots, (w) => (w > 800 ? 0.5 : 1));
      console.log("done", scene);
    }
  if (only.includes("room")) {
    const shots = [];
    for (const s of SIZES)
      for (const theme of THEMES) {
        const ctx = await context(s, theme);
        const page = await ctx.newPage();
        await intoRoom(page);
        const room = await page.screenshot();
        writeFileSync(join(out, `forge-room-${s.name}-${theme}.png`), room);
        await tapWalrus(page);
        const card = await page.screenshot();
        writeFileSync(join(out, `forge-buy-${s.name}-${theme}.png`), card);
        shots.push({ label: `the room · ${s.name} · ${theme}`, png: room.toString("base64"), w: s.width }, { label: `his card · ${s.name} · ${theme}`, png: card.toString("base64"), w: s.width });
        await ctx.close();
      }
    await sheet("sheet-forge-room-and-buy.png", "The walrus at his forge, and his card (the buy window)", shots, (w) => (w > 800 ? 0.5 : 1));
    console.log("done room");
  }
  if (only.includes("sizes")) {
    for (const [what, open] of [
      ["buy", async (page) => (await intoRoom(page), await tapWalrus(page))],
      ["pick", async (page) => (await page.goto(`${base}/?scene=forge-pick&theme=light`), await page.waitForTimeout(3000))],
    ]) {
      const shots = [];
      for (const s of KEY_SIZES) {
        const ctx = await context(s, "light", { dpr: 1 });
        const page = await ctx.newPage();
        await open(page);
        shots.push({ label: `${s.name} · ${s.width} × ${s.height}`, png: (await page.screenshot()).toString("base64"), w: s.width });
        await ctx.close();
      }
      await sheet(`key-sizes-forge-${what}.png`, what === "buy" ? "The walrus's card (the buy window), every key size" : "The forge's item pick, every key size", shots, () => 0.5);
      console.log("done key sizes", what);
    }
  }
  if (only.includes("video")) {
    const phone = SIZES[0];
    // The walrus's idle: the room, still, about 8 s.
    if (!opt("--flows", "")) {
      const dir = join(out, "v-idle");
      const ctx = await context(phone, "light", { dpr: 1, video: dir });
      const page = await ctx.newPage();
      const t0 = Date.now();
      await intoRoom(page);
      const from = (Date.now() - t0) / 1000;
      await page.waitForTimeout(8000);
      const v = page.video();
      await ctx.close();
      cut(await v.path(), "forge-walrus-idle", from);
    }
    // The whole flow (Eric's order), twice: a Transcendent sword onto the Pirate Hat (empty); a Gold one onto the full Fire & Ice Crown
    // (the overwrite). Each: his card, Forge, the light building on the sword and its reveal, the item, the sword down on it, the etching
    // named. (`--flows transcendent`: only those; `--sword rook`: that design, the Checkered Blade otherwise.)
    const flows = opt("--flows", "transcendent,gold").split(",");
    for (const [roll, item, replace] of [
      ["transcendent", "Pirate Hat", false],
      ["gold", "Fire & Ice Crown", true],
    ].filter(([roll]) => flows.includes(roll))) {
      const dir = join(out, `v-${roll}`);
      const ctx = await context(phone, "light", { dpr: 1, video: dir });
      const page = await ctx.newPage();
      const t0 = Date.now();
      await intoRoom(page, roll);
      const from = (Date.now() - t0) / 1000 - 1;
      await tapWalrus(page);
      await page.locator(".fg-buy").click();
      await page.waitForTimeout(5200);
      await page.getByRole("button", { name: "▶ Pick an item" }).click();
      await page.waitForTimeout(1500);
      await page.locator(".fg-copy", { hasText: item }).click();
      await page.waitForTimeout(800);
      await page.getByRole("button", { name: "▶ Forge", exact: true }).click();
      if (replace) {
        await page.waitForTimeout(1600);
        await page.locator(".fg-replace-row").nth(1).click();
        await page.waitForTimeout(900);
        await page.getByRole("button", { name: "▶ Replace and forge" }).click();
      }
      await page.waitForTimeout(5500);
      const v = page.video();
      await ctx.close();
      cut(await v.path(), `forge-flow-${roll}`, from);
    }
    console.log("done videos");
  }
} finally {
  await browser.close();
}
