// The layout stills' sheets (Dec 2; scripts/screen-stills/layout.spec.ts): one labeled sheet per screen, every size side by side, each
// still drawn at the same scale (so a wide desktop shows as big as it is against a phone), into <out>/sheets/<screen>.png; and
// <out>/summary.json, every still's measurements in one file. `node scripts/screen-stills/layout-sheet.mjs [out]`.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const OUT = resolve(process.argv[2] || process.env.STILLS_OUT || "stills-out/layout");
const SIZES = ["small-phone-360x640","phone-390x844","big-phone-430x932","tablet-768x1024","tablet-across-1024x768","small-window-900x700","laptop-1366x768","eric-laptop-1536x730","desktop-1920x1080"];
const SCALE = 0.42;
const files = readdirSync(OUT).filter((f) => f.endsWith(".png") && f.includes("--"));
const screens = [...new Set(files.map((f) => f.split("--")[0]))].sort();
mkdirSync(`${OUT}/sheets`, { recursive: true });
const summary = {};
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
for (const screen of screens) {
  const cells = [];
  for (const id of SIZES) {
    const f = `${screen}--${id}`;
    if (!files.includes(`${f}.png`)) continue;
    let m = {};
    try {
      m = JSON.parse(readFileSync(`${OUT}/${f}.json`, "utf8"));
    } catch {}
    summary[f] = m;
    const [w, h] = id.split("-").pop().split("x").map(Number);
    const notes = [
      m.page?.scrollY > 0 ? `page scrolls ${m.page.scrollY}px` : "",
      m.page?.scrollX > 0 ? `sideways ${m.page.scrollX}px` : "",
      m.cut?.length ? `${m.cut.length} cut off` : "",
      m.board ? `board ${m.board.w}px (${Math.round(m.board.ofShortSide * 100)}% of short side)` : "",
      m.moved && Object.keys(m.moved).length ? `moved: ${Object.keys(m.moved).join(", ")}` : "",
    ].filter(Boolean);
    cells.push(
      `<figure><figcaption>${id}<br><small>${notes.join(" · ") || "&nbsp;"}</small></figcaption><img style="width:${Math.round(w * SCALE)}px;height:${Math.round(h * SCALE)}px" src="data:image/png;base64,${readFileSync(`${OUT}/${f}.png`).toString("base64")}"></figure>`,
    );
  }
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#fff;font:13px system-ui,sans-serif;width:max-content}
h1{margin:0 0 8px;font-size:18px}.row{display:flex;gap:12px;align-items:flex-start}figure{margin:0}figcaption{font-weight:700;margin-bottom:4px;max-width:420px}
small{font-weight:400;color:#a00}img{display:block;border:1px solid #888}</style><h1>${screen}</h1><div class="row">${cells.join("")}</div>`;
  await page.setContent(html);
  await page.screenshot({ path: `${OUT}/sheets/${screen}.png`, fullPage: true });
}
await browser.close();
writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 1));
console.log(`${OUT}/sheets: ${screens.length} sheets`);
