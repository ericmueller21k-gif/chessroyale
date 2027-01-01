import { createRequire } from "node:module"; import { readFileSync, readdirSync } from "node:fs";
const { chromium } = createRequire("/home/user/chessroyale/package.json")("playwright");
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const p = await b.newPage({ viewport: { width: 360, height: 640 } });
const font = readdirSync("/home/user/chessroyale/packages/app/public/fonts").filter((f) => /archivo/i.test(f)); console.log(font.join(" "));
await p.setContent(`<p id=x style="width:324px;font:400 14px/1.45 Arial;margin:0;text-align:center"></p>`);
for (const l of ["en", "es", "pt-BR", "fr", "de", "ru"]) { const r = (a) => JSON.parse(readFileSync(`/home/user/chessroyale/packages/app/src/i18n/${a}/${l}.json`, "utf8"));
  const h = r("handbook"), s = r("server"); for (const t of [h["handbook.askSent"], h["handbook.askNotSent"], h["handbook.askOffline"], s["server.contactMany"], s["server.notEmail"]]) { const n = await p.evaluate((t) => { const x = document.getElementById("x"); x.textContent = t; return x.offsetHeight; }, t); if (n > 44) console.log(l, n, t); } }
await b.close();
