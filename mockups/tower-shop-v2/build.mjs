// Tower shop v2 mockups: writes each screen as HTML at true size (stills/html/) and shoots it with Playwright (stills/*.png).
// Run: node mockups/tower-shop-v2/build.mjs
// The shop page is the app's own markup and tower.css, with v2's parts added (mock.css). The floor and the result screen are drawn here
// with the app's piece set, the God King's menu style and the sprites from the game's own code (dump-sprites.ts).
import { mkdirSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { chromium } from "playwright";

const DIR = new URL("./stills/", import.meta.url);
const HTML = new URL("./stills/html/", import.meta.url);
mkdirSync(HTML, { recursive: true });
const P = "../../../../packages/app/src/board/pieces/hunchess/"; // from stills/html/
const ART = "../../art/";

const ticket = (w) =>
  `<svg class="tk-icon" width="${w}" height="${(w * 5) / 8}" viewBox="0 0 32 20"><path class="tk-body" d="M3 1h26a2 2 0 0 1 2 2v4a3 3 0 0 0 0 6v4a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-4a3 3 0 0 0 0-6V3a2 2 0 0 1 2-2z"/><path class="tk-perf" d="M9 3.5v13"/><path class="tk-star" d="M20 5.2l1.35 2.9 3.15.35-2.35 2.15.65 3.1L20 12.1l-2.8 1.6.65-3.1-2.35-2.15 3.15-.35z"/></svg>`;
const purse = `<svg class="tws-bag" viewBox="0 0 32 32"><path d="M11 6h10l-2 5h-6z" fill="#a8742e" stroke="#4a3218" stroke-width="1.4"/><path d="M13 11h6c5 3 8 8 8 12 0 4-3 6-11 6S5 27 5 23c0-4 3-9 8-12z" fill="#c48a3e" stroke="#4a3218" stroke-width="1.4"/><path d="M12 11h8" stroke="#f2c14e" stroke-width="2.4" stroke-linecap="round"/></svg>`;

// Item icons: the app's placeholder icons where they exist (TowerShop.tsx ICONS), the piece set for pieces, a few simple new ones.
const ICON = {
  cleanse: { tint: "#2a7a8a", svg: `<path d="M16 3l2.6 8.4L27 14l-8.4 2.6L16 25l-2.6-8.4L5 14l8.4-2.6zM25 21l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#e8fbff" stroke="#1a1c24" stroke-width="1.4" stroke-linejoin="round"/>` },
  "extra-time": { tint: "#3a5a9a", svg: `<circle cx="16" cy="17" r="11" fill="#f4efe2" stroke="#1a1c24" stroke-width="1.6"/><path d="M16 10v7l5 3" fill="none" stroke="#1a1c24" stroke-width="2" stroke-linecap="round"/><rect x="13" y="2.5" width="6" height="3.5" rx="1" fill="#f2c14e" stroke="#1a1c24" stroke-width="1.2"/><circle cx="25.5" cy="7" r="4.6" fill="#3fbf6a" stroke="#1a1c24" stroke-width="1.3"/><path d="M25.5 4.4v5.2M22.9 7h5.2" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>` },
  "crystal-ball": { tint: "#5a3a9a", svg: `<circle cx="16" cy="13" r="9.5" fill="#cbb8ff" stroke="#1a1c24" stroke-width="1.6"/><path d="M11 9.5a6 6 0 0 1 5-3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M8 28l2.5-5.5h11L24 28z" fill="#c8860d" stroke="#1a1c24" stroke-width="1.6" stroke-linejoin="round"/>` },
  freeze: { tint: "#2a6a9a", svg: `<g stroke="#e8fbff" stroke-width="2.4" stroke-linecap="round"><path d="M16 4v24M5.6 10l20.8 12M5.6 22l20.8-12"/><path d="M13 6.5l3 2.5 3-2.5M13 25.5l3-2.5 3 2.5"/></g><circle cx="16" cy="16" r="2.6" fill="#e8fbff"/>` },
};
const pieceIcon = (p, tint) => `<svg class="tws-icon piece" viewBox="0 0 32 32" style="--tint:${tint}"><foreignObject x="0" y="0" width="32" height="32"><img xmlns="http://www.w3.org/1999/xhtml" src="${P}${p}.svg" style="width:32px;height:32px"/></foreignObject></svg>`;
function itemIcon(id) {
  if (id === "queens-return") return `<span class="tws-icon piece" style="--tint:#6a2a9a;display:block"><img src="${P}wq.svg"></span>`;
  if (id === "reinforcement-bishop") return `<span class="tws-icon piece" style="--tint:#8a6a2a;display:block"><img src="${P}wb.svg"></span>`;
  if (id === "pawn-pair") return `<span class="tws-icon pair" style="--tint:#2f7d4f"><img src="${P}wp.svg"><img src="${P}wp.svg"></span>`;
  const i = ICON[id];
  return `<svg class="tws-icon" viewBox="0 0 32 32" style="--tint:${i.tint}">${i.svg}</svg>`;
}

const ITEMS = {
  cleanse: { name: "Cleanse", line: "Clears the board of the bosses' effects.", price: 6, tier: "common" },
  "queens-return": { name: "Queen's Return", line: "A queen joins your back rank when you're 6 pawns down after move 12.", price: 60, tier: "very-rare" },
  "extra-time": { name: "Extra Time", line: "You get 30 more seconds on one move.", price: 4, tier: "common" },
  "crystal-ball": { name: "Crystal Ball", line: "Shows the 3 best moves right now.", price: 30, tier: "rare" },
  "pawn-pair": { name: "Pawn Pair", line: "A pawn joins your third rank each time you lose one, twice.", price: 14, tier: "uncommon" },
  freeze: { name: "Freeze", line: "The piece the bosses most want to move is frozen for 2 of their turns.", price: 10, tier: "uncommon" },
};
const TIER = { common: "Common", uncommon: "Uncommon", rare: "Rare", "very-rare": "Very rare" };

function page(title, body, extra = "") {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="../../../../packages/app/src/tower.css"><link rel="stylesheet" href="../../mock.css">${extra}</head><body>${body}</body></html>`;
}

// ---------------- 1. The seal's counter ----------------
function shop({ ids, pick, tickets, refreshed, says }) {
  const slots = ids
    .map((id, k) => {
      const it = ITEMS[id];
      const short = it.price > tickets;
      const note = short ? `<span class="tws-note">Not enough tickets</span>` : `<span class="tws-note tier tier-${it.tier}">${TIER[it.tier]}</span>`;
      const spark = it.tier === "very-rare" ? `<i class="spark" style="left:calc(50% + 26px);top:-4px"></i><i class="spark" style="left:calc(50% - 38px);top:20px;width:7px;height:7px"></i>` : "";
      return `<li><button type="button" class="tws-slot" data-tier="${it.tier}" data-state="${short ? "short" : "buy"}" aria-pressed="${k === pick}">${spark}<span class="tws-art">${itemIcon(id)}</span><span class="tws-tag">${ticket(16)}${it.price}</span><span class="tws-name">${it.name}</span>${note}</button></li>`;
    })
    .join("");
  const it = ITEMS[ids[pick]];
  const refresh = refreshed
    ? `<button type="button" class="tws-refresh" disabled><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>Refreshed</button>`
    : `<button type="button" class="tws-refresh"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>New items <span class="free">FREE</span></button>`;
  return `<div class="room"><div class="tws">
  <div class="tws-top"><button type="button" class="tws-back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>Shop</h2><p class="tws-purse">${purse}${ticket(24)}<span>${tickets}</span></p></div>
  <div class="tws-keeper"><button type="button" class="tws-seal"><img src="${ART}seal.png" alt=""></button><p class="tws-say">${says}</p><div class="tws-counter"></div></div>
  <ul class="tws-shelf">${slots}</ul>
  <div class="tws-pick"><span class="tws-pick-art">${itemIcon(ids[pick])}</span><h3>${it.name}</h3><p class="tws-line">${it.line}</p><p class="tws-why tier-${it.tier}">${TIER[it.tier]}${ids[pick] === "queens-return" ? " · One a climb" : ""}</p>
  <button type="button" class="tws-buy"${it.price > tickets ? " disabled" : ""}>Buy for ${ticket(22)} ${it.price}</button>${refresh}</div>
</div></div>`;
}

// ---------------- 2. A tower floor: the board, the God King's menu, the Crystal Ball ----------------
const START = ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5"];
const LINES = [
  ["Nxf7", "Kxf7", "Qf3+"],
  ["d4", "exd4", "O-O"],
  ["Bxd5", "Qxd5", "Nc3"],
];
const game = new Chess();
for (const m of START) game.move(m);
const FEN = game.fen();
const arrows = LINES.map((l) => {
  const c = new Chess(FEN);
  const first = c.move(l[0]);
  for (const m of l.slice(1)) c.move(m); // throws if a line isn't legal
  return { from: first.from, to: first.to, line: l };
});
const COLORS = ["#f2c14e", "#d7dbe6", "#d08a4a"];

function board(x, y, size, { ball = false, ice = null } = {}) {
  const b = new Chess(FEN).board();
  let sq = "";
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const p = b[r][f];
      const name = "abcdefgh"[f] + (8 - r);
      sq += `<div class="sq ${(r + f) % 2 ? "d" : "l"}${name === ice ? " ice" : ""}">${f === 0 ? `<span class="coord">${8 - r}</span>` : ""}${p ? `<img src="${P}${p.color}${p.type}.svg">` : ""}</div>`;
    }
  let svg = "";
  if (ball) {
    const s = size / 8;
    const c = (n) => [("abcdefgh".indexOf(n[0]) + 0.5) * s, (8 - Number(n[1]) + 0.5) * s];
    svg = `<svg class="arrows" style="left:${x}px;top:${y}px" width="${size}" height="${size}"><defs>${COLORS.map((col, i) => `<marker id="h${i}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker>`).join("")}</defs>`;
    arrows
      .slice()
      .reverse()
      .forEach((a, j) => {
        const i = arrows.length - 1 - j;
        const [x1, y1] = c(a.from);
        const [x2, y2] = c(a.to);
        const len = Math.hypot(x2 - x1, y2 - y1);
        const k = (len - s * 0.32) / len;
        svg += `<line x1="${x1}" y1="${y1}" x2="${x1 + (x2 - x1) * k}" y2="${y1 + (y2 - y1) * k}" stroke="${COLORS[i]}" stroke-width="${s * 0.17}" stroke-linecap="round" opacity="0.92" marker-end="url(#h${i})"/>`;
        svg += `<circle cx="${x2}" cy="${y2 - s * 0.32}" r="${s * 0.2}" fill="${COLORS[i]}" stroke="#1b1b1b" stroke-width="2"/><text x="${x2}" y="${y2 - s * 0.32 + s * 0.08}" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="${s * 0.24}" fill="#1b1b1b">${i + 1}</text>`;
      });
    svg += "</svg>";
  }
  return `<div class="board" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px">${sq}</div>${svg}`;
}

function chip(full) {
  const ic = (src, lit) => `<span class="ic${lit ? " lit" : ""}"><img src="${src}"></span>`;
  return `<span class="chip">${ic(P + "wb.svg")}${ic("../../art/icon-crystal.svg")}${ic("../../art/icon-cleanse.svg")}${full ? "Reinforcement Bishop · Wait: move 11" : "Bishop · Wait: move 11"}</span>`;
}

function menuBox(view, x, y, w) {
  if (view === "ball") {
    const rows = arrows.map((a, i) => `<div class="gk-line"><span class="n" style="background:${COLORS[i]}">${i + 1}</span><span>${a.line.join(" ")}</span></div>`).join("");
    return `<div class="gk-command" style="left:${x}px;top:${y}px;width:${w}px"><div class="gk-title">Crystal Ball</div>${rows}</div>`;
  }
  const row = (label, note, cls = "") => `<div class="gk-command-item ${cls}"><span class="gk-command-label">${label}</span><span class="gk-command-note">${note}</span></div>`;
  return `<div class="gk-command" style="left:${x}px;top:${y}px;width:${w}px">${row("Play move", "Full strength. Uses your turn.")}${row("Strike", "Weakens its next move.")}<div class="gk-sep">YOUR ITEMS</div>${row("Crystal Ball", "Shows the 3 best moves.", "at")}${row("Cleanse", "Thaws your bishop.")}${row("Bishop", "Lands by itself. Wait: move 11.", "wait")}</div>`;
}

function floorPhone(view) {
  const W = 390;
  const bTop = 178;
  const bSize = 390;
  const dockY = bTop + bSize + 8;
  const kingX = 236;
  const kingY = dockY + 70;
  const ice = view === "menu" ? "c4" : null;
  const bubble = view === "ball" ? `<div class="bubble left" style="left:100px;top:66px">The old man has new toys.</div>` : "";
  return `<div class="floor">
  <div class="strip" style="top:8px;height:40px;gap:4px"><span class="title">Battle Tower · Floor 12</span>${chip(false)}</div>
  <div class="hearts" style="right:12px;top:12px"><i class="heart"></i><i class="heart spent"></i></div>
  <img class="sprite" src="${ART}boss.png" style="left:16px;top:64px;width:84px;height:93px">
  <div class="bossbar" style="left:110px;right:12px;top:108px"><div></div><div><div class="nm">Ginger</div><div class="meter"><i></i></div></div></div>
  ${bubble}
  ${board(0, bTop, bSize, { ball: view === "ball", ice })}
  <div class="dockrow" style="left:10px;width:236px;top:${dockY}px;height:52px"><span>Your move</span><span class="clock">0:41</span></div>
  <img class="sprite" src="../../../../packages/app/src/board/pieces/hunchess/wp.svg" style="left:150px;top:${kingY + 60}px;width:70px;height:70px">
  <div class="gk-ring" style="left:${kingX}px;top:${kingY - 4}px;width:150px;height:146px"></div>
  <img class="sprite" src="${ART}god-king.png" style="left:${kingX}px;top:${kingY - 4}px;width:151px;height:146px">
  <div class="crowns" style="left:${kingX + 52}px;top:${kingY + 144}px"><i class="crown"></i><i class="crown"></i><i class="crown"></i></div>
  ${view === "ball" ? menuBox("ball", 104, kingY - 172, 252) : menuBox("menu", 150, kingY - 286, 206)}
</div>`;
}

function floorComputer(view) {
  const bSize = 640;
  const bx = 363;
  const by = 64;
  const ice = view === "menu" ? "c4" : null;
  const colX = bx + bSize + 24;
  const kingX = colX + 136;
  const kingY = by + bSize - 178;
  const bubble = view === "ball" ? `<div class="bubble" style="left:110px;top:220px">The old man has new toys.</div>` : "";
  return `<div class="floor">
  <div class="bossbar" style="left:${bx}px;width:${bSize}px;top:12px;height:44px;grid-template-columns:1fr"><div style="display:flex;align-items:center;gap:14px"><span class="nm">Ginger</span><div class="meter" style="flex:1;margin:0"><i></i></div><span class="sub" style="margin:0">Freeze in 2 turns</span></div></div>
  <img class="sprite" src="${ART}boss.png" style="left:100px;top:270px;width:168px;height:186px">
  ${bubble}
  ${board(bx, by, bSize, { ball: view === "ball", ice })}
  <div class="hearts" style="left:${bx + bSize + 6}px;top:${by + bSize - 18}px"><i class="heart"></i><i class="heart spent"></i></div>
  <div style="position:absolute;left:${colX}px;width:316px;top:12px;height:20px;text-align:center" class="strip"><span class="title">Battle Tower · Floor 12</span></div>
  <div style="position:absolute;left:${colX}px;width:316px;top:36px;height:28px;display:grid;place-items:center">${chip(true)}</div>
  <div class="moves" style="left:${colX}px;width:316px;top:${by}px;height:250px"><div><b>1.</b>e4 &nbsp; e5</div><div><b>2.</b>Nf3 &nbsp; Nc6</div><div><b>3.</b>Bc4 &nbsp; Nf6</div><div><b>4.</b>Ng5 &nbsp; d5</div><div><b>5.</b>exd5 &nbsp; Nxd5</div><div><b>6.</b>…</div></div>
  <div class="dockrow" style="left:${colX}px;width:316px;top:${by + 262}px;height:46px"><span>Your move</span><span class="clock">0:41</span></div>
  <img class="sprite" src="../../../../packages/app/src/board/pieces/hunchess/wp.svg" style="left:${colX + 30}px;top:${kingY + 70}px;width:96px;height:96px">
  <div class="gk-ring" style="left:${kingX}px;top:${kingY - 4}px;width:176px;height:172px"></div>
  <img class="sprite" src="${ART}god-king.png" style="left:${kingX + 1}px;top:${kingY}px;width:174px;height:166px">
  <div class="crowns" style="left:${kingX + 62}px;top:${kingY + 170}px"><i class="crown"></i><i class="crown"></i><i class="crown"></i></div>
  ${view === "ball" ? menuBox("ball", colX + 20, kingY - 186, 290) : menuBox("menu", colX + 96, kingY - 296, 218)}
</div>`;
}

// ---------------- 3. The result screen's tickets ----------------
function result(computer) {
  const pile = [0, 5, 10, 15, 20, 25]
    .map((dy, i) => `<span style="position:absolute;left:${i % 2 ? 2 : 0}px;bottom:${dy / 2}px;transform:rotate(${[-6, 4, -3, 5, -2, 3][i]}deg)">${ticket(32)}</span>`)
    .join("");
  const w = computer ? 560 : 390;
  const left = computer ? (1366 - 560) / 2 : 0;
  return `<div class="floor">
  <div class="result" style="left:${left}px;width:${w}px;top:${computer ? 90 : 70}px">
    <h1>You won floor 12!</h1>
    <div class="sub">Ginger is beaten.</div>
    <div style="position:relative;width:${computer ? 300 : 260}px;height:${computer ? 210 : 170}px">
      <img class="sprite" src="${ART}boss.png" style="left:12px;bottom:0;height:${computer ? 150 : 120}px;filter:grayscale(1) brightness(0.7)">
      <img class="sprite" src="../../../../packages/app/src/board/pieces/hunchess/wp.svg" style="right:${computer ? 30 : 20}px;bottom:0;height:${computer ? 110 : 90}px">
    </div>
    <div class="tk-stack"><span class="tk-pile">${pile}</span><span class="tk-words">
      <p class="tk-line"><span class="tk-count">+7</span><span class="tk-total">You have 33 tickets.</span></p>
      <p class="tk-line"><span class="tk-why">+5 for your win, +2 for 2 best moves</span></p>
      <p class="tk-line"><span class="tk-total">Next: floor 13, Grex and Folio</span></p>
    </span></div>
    <span class="btn" style="margin-top:12px">Continue</span>
    <span class="btn ghost">Back to the tower</span>
  </div>
</div>`;
}

// ---------------- Shoot ----------------
writeFileSync(new URL("../../art/icon-crystal.svg", HTML), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${ICON["crystal-ball"].svg}</svg>`);
writeFileSync(new URL("../../art/icon-cleanse.svg", HTML), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${ICON.cleanse.svg}</svg>`);
const A = { ids: ["extra-time", "cleanse", "queens-return"], pick: 2, tickets: 72, refreshed: false, says: "Something rare came in today." };
const B = { ids: ["freeze", "pawn-pair", "crystal-ball"], pick: 2, tickets: 66, refreshed: true, says: "Tap your king in a match to use it." };
const SHOTS = [
  ["1-shop-queen-phone", shop(A), 390, 844],
  ["1-shop-queen-phone-360", shop(A), 360, 640],
  ["1-shop-queen-computer", shop(A), 1366, 768],
  ["2-shop-refreshed-phone", shop(B), 390, 844],
  ["3-king-menu-phone", floorPhone("menu"), 390, 844],
  ["3-king-menu-computer", floorComputer("menu"), 1366, 768],
  ["4-crystal-ball-phone", floorPhone("ball"), 390, 844],
  ["4-crystal-ball-computer", floorComputer("ball"), 1366, 768],
  ["5-result-tickets-phone", result(false), 360, 640],
  ["5-result-tickets-computer", result(true), 1366, 768],
];
// (Playwright's own browser where it's installed; else this machine's, as scripts/crate-open-perf.mjs does.)
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" }));
for (const [name, body, w, h] of SHOTS) {
  const file = new URL(`${name}.html`, HTML);
  writeFileSync(file, page(name, body));
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await pg.goto(file.href);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: new URL(`${name}.png`, DIR).pathname });
  await pg.close();
  console.log(name, w, h);
}
await browser.close();
