// The pieces' sheet for review: node scripts/pieces/sheet.mjs <out.png> [<old pieces dir>]
// Every piece, both colors, at three sizes (the old set beside ours when its folder is given: Chess_<k><l|d>t45.svg), the
// gold pieces and Alfil's elephants, and a start-position board at a phone's width in light and dark mode.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const { chromium } = createRequire(join(ROOT, "package.json"))("playwright");
const P = join(ROOT, "packages/app/src/board/pieces");
const [out, oldDir] = process.argv.slice(2);
const uri = (f) => "data:image/svg+xml;base64," + readFileSync(f).toString("base64");
const KINDS = ["p", "n", "b", "r", "q", "k"];
const ours = (c, k) => uri(join(P, "hunchess", `${c}${k}.svg`));
const old = (c, k) => uri(join(oldDir, `Chess_${k}${c === "w" ? "l" : "d"}t45.svg`));
const LIGHT = "#f0d9b5";
const DARK = "#c0ad90";
const sq = (bg, src, s) => `<div style="background:${bg};width:${s}px;height:${s}px"><img src="${src}" width=${s} height=${s} style="display:block"></div>`;

let h = `<body style="margin:0;padding:16px;background:#f3f1ec;font:600 15px system-ui,sans-serif;color:#222">`;
h += `<div style="font-size:22px;margin-bottom:8px">HunChess pieces${oldDir ? ": today (left of each pair) and ours (right)" : ""}</div>`;
for (const s of [28, 56, 112]) {
  h += `<div style="margin:10px 0 4px">${s} px</div>`;
  for (const c of ["w", "b"]) {
    h += `<div style="display:flex;gap:${s / 4}px;margin-bottom:4px">`;
    for (const [i, k] of KINDS.entries()) {
      const bg = i % 2 ? DARK : LIGHT;
      h += `<div style="display:flex">${oldDir ? sq(bg, old(c, k), s) : ""}${sq(bg, ours(c, k), s)}</div>`;
    }
    h += `</div>`;
  }
}
h += `<div style="margin:10px 0 4px">Gold (Don Dough) and Alfil's elephants, 72 px</div><div style="display:flex">`;
for (const f of ["zebra/gold-ql", "zebra/gold-qd", "zebra/gold-rl", "zebra/gold-rd", "zebra/gold-bl", "zebra/gold-bd", "zebra/gold-nl", "zebra/gold-nd", "alfil/elephant-white", "alfil/elephant-black"])
  h += sq(h.length % 2 ? LIGHT : DARK, uri(join(P, `${f}.svg`)), 72);
h += `</div><div style="display:flex;gap:16px;margin-top:14px">`;
const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
for (const [mode, bg, fg] of [
  ["Light mode", "#f3f1ec", "#222"],
  ["Dark mode", "#16181d", "#eee"],
]) {
  h += `<div style="background:${bg};color:${fg};padding:12px;width:390px;box-sizing:border-box"><div style="margin-bottom:8px">${mode}, phone width</div><div style="display:grid;grid-template-columns:repeat(8,1fr);width:366px">`;
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const k = r === 0 || r === 7 ? back[f] : r === 1 || r === 6 ? "p" : null;
      const c = r < 2 ? "b" : "w";
      const s = 366 / 8;
      h += `<div style="background:${(r + f) % 2 ? DARK : LIGHT};height:${s}px">${k ? `<img src="${ours(c, k)}" style="width:100%;height:100%;display:block">` : ""}</div>`;
    }
  h += `</div></div>`;
}
h += `</div></body>`;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const pg = await b.newPage({ viewport: { width: 1560, height: 800 }, deviceScaleFactor: 2 });
await pg.setContent(h);
await pg.screenshot({ path: out, fullPage: true });
await b.close();
