// Two pictures per screen to look at closely: <out>/look/<screen>-a.png (phones and tablets) and -b.png (computers), near full size.
//   node scripts/screen-stills/look.mjs <out> [screen,screen]
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { chromium } from "playwright";
const OUT = process.argv[2], only = process.argv[3]?.split(",");
const A = ["small-phone-360x640", "phone-390x844", "big-phone-430x932", "tablet-768x1024", "tablet-across-1024x768"];
const B = ["small-window-900x700", "laptop-1366x768", "eric-laptop-1536x730", "desktop-1920x1080"];
mkdirSync(`${OUT}/look`, { recursive: true });
const screens = only ?? [...new Set(readdirSync(OUT).filter((f) => f.endsWith(".png") && f.includes("--") && !f.includes("--to--")).map((f) => f.split("--")[0]))];
const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const p = await b.newPage();
for (const s of screens) for (const [k, ids, z, w] of [["a", A, 0.8, 2440], ["b", B, 0.66, 2420]]) {
  const cells = ids.filter((i) => existsSync(`${OUT}/${s}--${i}.png`)).map((i) => {
    const [x, y] = i.split("-").pop().split("x").map(Number);
    return `<figure><figcaption>${s} · ${i}</figcaption><img style="width:${x * z}px;height:${y * z}px" src="data:image/png;base64,${readFileSync(`${OUT}/${s}--${i}.png`).toString("base64")}"></figure>`;
  });
  if (!cells.length) continue;
  await p.setViewportSize({ width: w, height: 600 });
  await p.setContent(`<style>body{margin:0;padding:8px;background:#444;color:#fff;font:600 13px system-ui;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}figure{margin:0}img{display:block}</style>${cells.join("")}`);
  await p.screenshot({ path: `${OUT}/look/${s}-${k}.png`, fullPage: true });
}
await b.close();
console.log(screens.length, "screens");
