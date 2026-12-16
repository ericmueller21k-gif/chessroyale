// MOCKUP ONLY (branch claude/scoresheet-mockup): the Scoresheet mockups' stills. Each scene (packages/app/src/scenes.ts, `scoresheet-*`)
// at a phone (390 × 844) and a computer (1366 × 768), light and dark, saved alone and as one sheet per scene.
// The server must be up with the test switches on: `npx wrangler dev --var TEST_SWITCHES:1` (after `npm run build`).
//   node scripts/scoresheet-mockup.mjs <out dir> [--base http://localhost:8787] [--only scoresheet-card,…]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

const args = process.argv.slice(2);
const out = args[0] ?? "scoresheet-stills";
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const base = opt("--base", "http://localhost:8787");
const SCENES = (opt("--only", "") || "scoresheet-card,scoresheet-card-ride,scoresheet-locker,scoresheet-end,scoresheet-shop,scoresheet-buy-stat,scoresheet-buy-copy,scoresheet-buy-confirm,scoresheet-buy-done").split(",");
const SIZES = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "computer", width: 1366, height: 768, mobile: false },
];
const THEMES = ["light", "dark"];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM, args: ["--no-sandbox"] } : {});
try {
  for (const scene of SCENES) {
    const shots = [];
    for (const s of SIZES)
      for (const theme of THEMES) {
        const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, colorScheme: theme, deviceScaleFactor: 2 });
        await ctx.addInitScript(() => {
          try {
            localStorage.setItem("hunchess.tutorial.dismissed", "1");
          } catch {
            /* no storage */
          }
        });
        const page = await ctx.newPage();
        await page.goto(`${base}/?scene=${scene}&theme=${theme}`);
        // (The end page runs its XP and coin sequence: wait for its end.)
        await page.waitForTimeout(scene === "scoresheet-end" ? 14000 : 4000);
        // (The shop's card comes after the Crate Key: below the fold on a phone.)
        if (scene === "scoresheet-shop") await page.locator(".ss-shop-card").scrollIntoViewIfNeeded();
        const png = await page.screenshot();
        writeFileSync(join(out, `${scene}-${s.name}-${theme}.png`), png);
        shots.push({ s, theme, png: png.toString("base64") });
        await ctx.close();
      }
    const page = await browser.newPage({ viewport: { width: 2000, height: 800 } });
    const cells = shots
      .map(({ s, theme, png }) => `<figure style="margin:0"><figcaption>${s.name} · ${s.width} × ${s.height} · ${theme}</figcaption><img src="data:image/png;base64,${png}" style="width:${s.mobile ? s.width : s.width / 2}px"></figure>`)
      .join("");
    await page.setContent(`<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;width:max-content;max-width:1950px"><h2 style="width:100%;margin:0">${scene}</h2>${cells}</body>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `sheet-${scene}.png`), fullPage: true });
    await page.close();
    console.log("done", scene);
  }
  // The item card in every key size (Eric's rule, Dec 4: the KEY_SIZES list scripts/key-sizes.mjs uses), light and dark: one sheet each.
  for (const theme of THEMES) {
    const shots = [];
    for (const s of KEY_SIZES) {
      const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, colorScheme: theme, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.goto(`${base}/?scene=scoresheet-card&theme=${theme}`);
      await page.waitForTimeout(3000);
      shots.push({ s, png: (await page.screenshot()).toString("base64") });
      await ctx.close();
    }
    const page = await browser.newPage({ viewport: { width: 2400, height: 800 } });
    const cells = shots.map(({ s, png }) => `<figure style="margin:0"><figcaption>${s.name} · ${s.width} × ${s.height}</figcaption><img src="data:image/png;base64,${png}" style="width:${s.width / 2}px"></figure>`).join("");
    await page.setContent(`<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start"><h2 style="width:100%;margin:0">The item card, every key size, ${theme}</h2>${cells}</body>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `key-sizes-card-${theme}.png`), fullPage: true });
    await page.close();
    console.log("done key sizes", theme);
  }
} finally {
  await browser.close();
}
