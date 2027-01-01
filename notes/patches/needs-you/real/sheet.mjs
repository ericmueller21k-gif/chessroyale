import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import { spawn } from "node:child_process";
const { chromium } = createRequire("/home/user/chessroyale/package.json")("playwright"); const S = process.argv[2];
const KEY = JSON.parse(readFileSync("/home/user/chessroyale/packages/app/src/sizes/key-sizes.json", "utf8"));
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const img = (f) => `data:image/png;base64,${readFileSync(`${S}/${f}.png`).toString("base64")}`;
const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1.5 });
await p.setContent(`<body style="margin:16px;background:#ddd;font:600 15px Arial;display:flex;flex-wrap:wrap;gap:16px">${KEY.map((k) => `<div>${k.name} ${k.width}×${k.height}<br><img style="height:440px;margin-top:6px" src="${img("en-" + k.name.replace(/ /g, "-"))}"></div>`).join("")}</body>`);
await p.waitForTimeout(500); await p.screenshot({ path: `${S}/sheet.png`, fullPage: true });
const v = spawn("node", ["/home/user/chessroyale/node_modules/vite/bin/vite.js", "--port", "5393", "--strictPort"], { cwd: "/home/user/chessroyale/packages/app", stdio: "ignore" });
try { for (let i = 0; i < 60; i++) { try { if ((await fetch("http://localhost:5393")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme: "dark" }); const q = await c.newPage(); await q.goto("http://localhost:5393/contact?lang=en"); await q.locator(".contact-form").waitFor(); await q.waitForTimeout(900);
  console.log("theme", await q.evaluate(() => getComputedStyle(document.body).backgroundColor)); await q.screenshot({ path: `${S}/dark.png` }); } finally { v.kill(); await b.close(); }
