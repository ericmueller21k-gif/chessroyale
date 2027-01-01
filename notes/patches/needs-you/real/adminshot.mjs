import { createRequire } from "node:module"; import { readFileSync } from "node:fs";
const { chromium } = createRequire("/home/user/chessroyale/package.json")("playwright"); const S = process.argv[2];
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
for (const [n, w, h, m] of [["phone", 390, 844, true], ["computer", 1366, 768, false]]) for (const t of ["light", "dark"]) { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: m, deviceScaleFactor: 2, colorScheme: t }); const p = await c.newPage();
  for (const f of ["list", "fair", "family"]) { await p.setContent(readFileSync(`${S}/${f}.html`, "utf8")); console.log(f, n, t, "over", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.screenshot({ path: `${S}/a-${f}-${n}-${t}.png` }); } await c.close(); }
await b.close();
