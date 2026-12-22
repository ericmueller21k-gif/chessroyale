// The picture a pasted link shows (packages/app/public/share.jpg, named in packages/app/index.html): the logo and one line beside a boss
// battle, cut from the landing page's own still. Run it again when either changes:  node scripts/share-picture.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const app = fileURLToPath(new URL("../packages/app/public/", import.meta.url));
const data = (file, type) => `data:${type};base64,${readFileSync(app + file).toString("base64")}`;
const still = data("media/landing/boss-dark-wide.jpg", "image/jpeg");
// (A piece of the still at its own size: [left, top, width, height].)
const cut = ([x, y, w, h], at) => `<i style="${at};width:${w}px;height:${h}px;background:url(${still}) -${x}px -${y}px"></i>`;

const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
  @font-face { font-family: AB; src: url(${data("fonts/archivo-black.woff2", "font/woff2")}) }
  @font-face { font-family: A; src: url(${data("fonts/archivo.woff2", "font/woff2")}) }
  body { margin: 0; background: #17181e; position: relative; width: 1200px; height: 630px; overflow: hidden; color: #f4f2ee }
  i { position: absolute; display: block }
  h1 { position: absolute; left: 40px; top: 70px; margin: 0; font: 88px/1.1 AB; letter-spacing: -0.02em; white-space: nowrap } h1 b { font-weight: inherit; color: #f2c14e }
  h1 sup { font: 700 0.36em A; vertical-align: 1.15em; line-height: 0; margin-left: 0.08em; color: #b9bec9 }
  p { position: absolute; left: 44px; top: 190px; width: 480px; margin: 0; font: 600 34px/1.3 A }
</style><h1>Hun<b>Chess</b><sup>™</sup></h1><p>A hundred players,<br>one move at a time.</p>
${cut([285, 63, 592, 592], "right:19px;top:19px")}${cut([900, 474, 345, 200], "left:96px;top:380px")}`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${app}share.jpg`, type: "jpeg", quality: 88 });
await browser.close();
