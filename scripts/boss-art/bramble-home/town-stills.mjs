// Stills of a look in the town (its throwaway copy's dev server: wire-for-stills.mjs): your pawn on the street before it, day and night.
//   node scripts/boss-art/bramble-home/town-stills.mjs base=http://localhost:5201 out=<dir> name=a [at=46,5] [skies=day,night] [w=390 h=700]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const out = arg("out", "stills");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
await Promise.all(arg("skies", "day,night").split(",").map(async (sky) => {
  const phone = arg("w", "") === "";
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: Number(arg("w")), height: Number(arg("h", "700")) }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("ERR", sky, e.message.slice(0, 300)));
  await page.goto(`${arg("base")}/town?sky=${sky}&snow=0&crowd=0&townat=${arg("at", "46,5")}`);
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.dataset.ready === "1", null, { timeout: 40_000 }).catch(() => console.log("not ready", sky));
  // (Only the town: the header, the buttons, the chips and the words over it left out of the picture. ui=1 keeps them.)
  if (arg("ui", "") !== "1") await page.evaluate(() => {
    const c = document.querySelector("canvas.town-canvas");
    for (const e of document.body.querySelectorAll("*")) if (e !== c && !e.contains(c) && !c.contains(e)) e.style.setProperty("visibility", "hidden", "important");
  });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${arg("name")}-${sky}.png` });
}));
await browser.close();
