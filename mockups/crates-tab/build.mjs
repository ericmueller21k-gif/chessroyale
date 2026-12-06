// The Crates tab redesign mockups (Eric, Dec 6): serves mock.tsx (the app's own components and stylesheet) with Vite and shoots each
// option, with crates to open and with none, on a phone (390 x 844) and a computer (1366 x 768), light mode, plus the pick in dark mode.
// Run from the repo root: node mockups/crates-tab/build.mjs   (stills: mockups/crates-tab/out/)
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
mkdirSync(OUT, { recursive: true });
const server = await createServer({ configFile: fileURLToPath(new URL("./vite.config.mjs", import.meta.url)) });
await server.listen();
const BASE = "http://localhost:5199/";

const SIZES = { phone: [390, 844], computer: [1366, 768] };
const shots = [];
for (const v of ["A", "B", "C"]) for (const s of ["full", "empty"]) for (const size of ["phone", "computer"]) shots.push({ v, s, size, theme: "light" });
const PICK = process.env.PICK ?? "A";
shots.push({ v: PICK, s: "full", size: "phone", theme: "dark" });

const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" }));
for (const { v, s, size, theme } of shots) {
  const [w, h] = SIZES[size];
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  pg.on("pageerror", (e) => console.error(v, s, size, e.message));
  await pg.goto(`${BASE}?v=${v}&s=${s}&theme=${theme}`);
  await pg.waitForSelector("body[data-ready='1']", { timeout: 60000 });
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(300);
  const name = `${v}-${s}-${size}${theme === "dark" ? "-dark" : ""}.png`;
  await pg.screenshot({ path: OUT + name, fullPage: true });
  await pg.close();
  console.log(name);
}
await browser.close();
await server.close();
