// The Dice Block mockup's pictures (throwaway): the real app's Boss alone battle with the overlay (dice.js) on top.
//   node mockups/dice-block/shoot.mjs <outdir> [menu] [gifs] [sheet] [perf]
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, readdirSync, renameSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { createServer } from "vite";
import { sizesSheet } from "../../scripts/key-sizes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const [outArg = "mockups/dice-block/out", ...what] = process.argv.slice(2);
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const want = (k) => !what.length || what.includes(k);

const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5198 }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0];
const MOD = `/@fs${resolve(here, "dice.js")}`;

// The pool and tiers (docs/ideas/dice-block.md), with the portrait each card shows.
const POOL = JSON.parse(readFileSync(resolve(here, "pool.json"), "utf8"));

const PHONE = { width: 390, height: 844, mobile: true };
const LAPTOP = { width: 1366, height: 768, mobile: false };

async function ctxFor(browser, s, video) {
  return browser.newContext({
    viewport: { width: s.width, height: s.height },
    isMobile: s.mobile,
    hasTouch: s.mobile,
    deviceScaleFactor: 1,
    ...(video ? { recordVideo: { dir: video, size: { width: s.width, height: s.height } } } : {}),
  });
}

/** A Boss alone battle against `boss`, at your first move, with the overlay loaded. */
async function openBattle(page, boss) {
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  await page.goto(url + "bosses?debug&clock=600&nolanding");
  await page.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: new RegExp(boss) }).first().click();
  for (let i = 0; i < 240; i++) {
    if (await page.evaluate(() => window.match?.phase.kind === "play")) break;
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(2500);
  const fen = await page.evaluate(() => window.match.phase.board.fen);
  const crowd = fen.split(" ")[1];
  const place = fen.split(" ")[0];
  const pawns = [...place].filter((c) => c === (crowd === "w" ? "P" : "p")).length;
  // Faces that can't land now (call 4): with all 8 pawns no promotion could have made an extra piece, and no ninth pawn.
  const off = pawns >= 8 ? ["pawn", "knight", "bishop", "rook", "queen"] : [];
  await page.evaluate(async ([mod, crowd, off, pool]) => {
    window.__dbm = await import(mod);
    await window.__dbm.setup({ crowd, bossOnFace: "Alfil", off, pool });
  }, [MOD, crowd, off, POOL]);
  return { fen, crowd, off };
}

/** The squares the mockup lands on (the build's engine picks; these follow the items' own rules). */
function squares(fen, crowd) {
  const rows = fen.split(" ")[0].split("/");
  const at = (sq) => {
    const r = 8 - Number(sq[1]);
    let f = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        for (let k = 0; k < Number(ch); k++) if (f++ === sq.charCodeAt(0) - 97) return null;
      } else if (f++ === sq.charCodeAt(0) - 97) return ch;
    }
    return null;
  };
  const r2 = crowd === "w" ? 2 : 7, r3 = crowd === "w" ? 3 : 6;
  const P = crowd === "w" ? "P" : "p";
  // The Extra Pawn's rule: your third rank in front of a pawn of yours on your second.
  const pawn = ["c", "f", "b", "g", "a", "h", "d", "e"].map((f) => `${f}${r3}`).find((s) => !at(s) && at(`${s[0]}${r2}`) === P);
  // The rook: an empty square on your first two ranks (the engine takes the one worth least; the mockup the gap Big Boy left).
  const rook = ["d", "e", "c", "f"].map((f) => `${f}${r2}`).find((s) => !at(s)) ?? ["a", "h"].map((f) => `${f}${r3}`)[0];
  // His knight for the Freeze.
  const N = crowd === "w" ? "n" : "N";
  const knight = ["b", "g", "c", "f", "d", "e", "a", "h"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`)).find((s) => at(s) === N);
  return { pawn, rook, knight };
}

/** The whole moment from the menu's Roll tap: `face`, then its result. Returns when it's over. */
async function play(page, face, info) {
  const sq = squares(info.fen, info.crowd);
  await page.getByRole("button", { name: /God King/ }).first().click();
  await page.waitForSelector(".gk-command");
  await page.evaluate(() => window.__dbm.menuItems());
  await page.waitForTimeout(1100);
  await page.evaluate(() => window.__dbm.pressRoll());
  await page.waitForTimeout(450);
  await page.evaluate(() => window.__dbm.closeMenu());
  await page.evaluate((face) => (window.__dbParts = window.__dbm.roll(face)), face);
  await page.waitForTimeout(350 + 2500 + 900);
  if (face === "boss") {
    await page.evaluate((k) => {
      const m = window.__dbm;
      m.reel(window.__dbParts, "freeze", { words: "His knight is frozen for his next two moves.", show: () => k && m.ice(k), line: "Ice? You think that's going to help you?" });
    }, sq.knight);
    await page.waitForTimeout(7000);
  } else {
    const kind = face === "pawn" ? "p" : "r";
    const line = face === "pawn" ? "A measly pawn's not going to save you." : "Another rook? Where did that come from?";
    await page.evaluate(([kind, s, line]) => window.__dbm.drop(window.__dbParts, kind, s, line), [kind, face === "pawn" ? sq.pawn : sq.rook, line]);
    await page.waitForTimeout(3300);
  }
}

const browser = await chromium.launch();
const results = {};

if (want("menu")) {
  for (const [name, s] of [["menu-phone", PHONE], ["menu-computer", LAPTOP]]) {
    const ctx = await ctxFor(browser, s);
    const page = await ctx.newPage();
    await openBattle(page, "Big Boy");
    await page.getByRole("button", { name: /God King/ }).first().click();
    await page.waitForSelector(".gk-command");
    await page.evaluate(() => window.__dbm.menuItems());
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${name}.png` });
    await ctx.close();
    console.log(name);
  }
}

if (want("gifs")) {
  const runs = [
    ["pawn", "Big Boy"],
    ["rook", "Big Boy"],
    ["boss", "Ginger"],
  ];
  for (const [label, s, scale] of [["phone", PHONE, 1], ["laptop", LAPTOP, 0.6]]) {
    for (const [face, boss] of runs) {
      const vdir = `${out}/v-${label}-${face}`;
      rmSync(vdir, { recursive: true, force: true });
      const ctx = await ctxFor(browser, s, vdir);
      const page = await ctx.newPage();
      const t0 = Date.now();
      const info = await openBattle(page, boss);
      const start = (Date.now() - t0) / 1000;
      await play(page, face, info);
      const len = (Date.now() - t0) / 1000 - start;
      await ctx.close();
      const webm = readdirSync(vdir).find((f) => f.endsWith(".webm"));
      const w = Math.round((s.width * scale) / 2) * 2;
      const gif = `${out}/dice-${face}-${label}.gif`;
      // (The video ends as the context closes, so the moment is its last `len` seconds; its start lags the page's clock.)
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-sseof", `-${(len + 0.2).toFixed(2)}`, "-i", `${vdir}/${webm}`, "-vf", `fps=15,scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, gif]);
      rmSync(vdir, { recursive: true, force: true });
      console.log(gif, info.off.join(","));
    }
  }
}

if (want("sheet")) {
  // The key sizes, at the moment the face lands (the pawn on Big Boy's floor; Eric's rule, Dec 4).
  await sizesSheet(`${out}/key-sizes-landed.png`, async (page) => {
    await openBattle(page, "Big Boy");
    await page.evaluate(() => (window.__dbParts = window.__dbm.roll("pawn", { land: true })));
    await page.waitForTimeout(260);
  });
  console.log("sheet");
}

if (want("perf")) {
  // Frame times through the roll (appear, tumble, land, the drop): a phone with its CPU slowed 4x and at full speed, and a laptop.
  for (const [label, s, rate] of [["phone, CPU 4x slower", PHONE, 4], ["phone", PHONE, 1], ["laptop", LAPTOP, 1]]) {
    const ctx = await ctxFor(browser, s);
    const page = await ctx.newPage();
    const info = await openBattle(page, "Big Boy");
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    const sq = squares(info.fen, info.crowd);
    const r = await page.evaluate(async (pawn) => {
      const m = window.__dbm;
      const p = m.frames(4600);
      const parts = m.roll("pawn");
      setTimeout(() => m.drop(parts, "p", pawn, ""), 350 + 2500 + 700);
      return p;
    }, sq.pawn);
    const g = r.gaps.slice(1).sort((a, b) => a - b);
    const pct = (q) => Math.round(g[Math.min(g.length - 1, Math.floor(q * g.length))] * 10) / 10;
    results[label] = { frames: g.length, median: pct(0.5), p95: pct(0.95), max: Math.round(g[g.length - 1] * 10) / 10, over25ms: g.filter((x) => x > 25).length, longTasks: r.longs };
    await ctx.close();
    console.log(label, JSON.stringify(results[label]));
  }
  // The boss move: the roll, then the reel's shuffle of the whole pool (66 cards in its strip), the phone's CPU 4x slower.
  {
    const label = "phone, CPU 4x slower, boss move and reel";
    const ctx = await ctxFor(browser, PHONE);
    const page = await ctx.newPage();
    await openBattle(page, "Ginger");
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const r = await page.evaluate(async () => {
      const m = window.__dbm;
      const p = m.frames(8500);
      const parts = m.roll("boss");
      setTimeout(() => m.reel(parts, "freeze", { words: "His knight is frozen for his next two moves." }), 350 + 2500 + 700);
      return p;
    });
    const g = r.gaps.slice(1).sort((a, b) => a - b);
    const pct = (q) => Math.round(g[Math.min(g.length - 1, Math.floor(q * g.length))] * 10) / 10;
    results[label] = { frames: g.length, median: pct(0.5), p95: pct(0.95), max: Math.round(g[g.length - 1] * 10) / 10, over25ms: g.filter((x) => x > 25).length, longTasks: r.longs };
    await ctx.close();
    console.log(label, JSON.stringify(results[label]));
  }
  writeFileSync(`${out}/perf.json`, JSON.stringify(results, null, 1));
}

await browser.close();
await server.close();
process.exit(0);
