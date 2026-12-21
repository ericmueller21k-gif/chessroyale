// Whether a champion's lines fit whole: in his bubble in the dock (standing, and fallen), on the Last Stand's banner, and on the result screen's epilogue (the preview page's; no result screen shows it since Nov 9).
// From the repo's root, after npm install: node <this file> <out-dir> [champion,... (god-king)] [size name,... (all)]. Another browser: CHROMIUM=<path>. Writes <out-dir>/fit.json and stills. It measures letter boxes, a little wider than the ink: at 1 or 2 px, look at the still.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// (Playwright, Vite and chess.js are the repo's, found from the folder it's run in, as this file lives on another branch.)
const need = createRequire(resolve("package.json"));
const { chromium } = need("@playwright/test");
const { Chess } = need("chess.js");
const viteDir = resolve(need.resolve("vite/package.json"), "..");
const { createServer } = await import(pathToFileURL(resolve(viteDir, "dist/node/index.js")).href);

const [out = "line-fit", who = "god-king", only = ""] = process.argv.slice(2);
const outDir = resolve(out);
mkdirSync(outDir, { recursive: true });
const SIZES = JSON.parse(readFileSync("packages/app/src/sizes/key-sizes.json", "utf8")).filter((s) => !only || only.split(",").includes(s.name));
const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: 5198, strictPort: false, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0];
const path = process.env.CHROMIUM || (existsSync(chromium.executablePath()) ? undefined : "/opt/pw-browsers/chromium");
const browser = await chromium.launch(path ? { executablePath: path } : {});

/** In the page: each word of `el`'s text whose drawn box passes `box`'s edges (by over half a pixel), however the text is split in spans. */
function pageTools() {
  const w = window;
  // (The typing sped up: the page's clock is moved on while a line types, and put back after, so the match's clock doesn't run out.)
  const now = Date.now.bind(Date);
  w.__skip = 0;
  Date.now = () => now() + w.__skip;
  w.__frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  w.__spill = (el, box) => {
    const nodes = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let text = "";
    while (walk.nextNode()) {
      nodes.push([walk.currentNode, text.length]);
      text += walk.currentNode.data;
    }
    const at = (i, end) => {
      const [n, from] = nodes.findLast(([, f]) => (end ? f < i : f <= i));
      return [n, i - from];
    };
    const bad = [];
    for (const m of text.matchAll(/\S+/g)) {
      const r = document.createRange();
      r.setStart(...at(m.index));
      r.setEnd(...at(m.index + m[0].length, true));
      const over = Math.max(...[...r.getClientRects()].filter((c) => c.width > 0).flatMap((c) => [box.left - c.left, c.right - box.right, box.top - c.top, c.bottom - box.bottom]));
      if (over > 0.5) bad.push({ word: m[0], px: +over.toFixed(1) });
    }
    return bad;
  };
  /** A box's inside: within its borders, at the scale it's drawn. */
  w.__inside = (el) => {
    const b = el.getBoundingClientRect();
    const k = b.width / el.offsetWidth;
    return { left: b.left + el.clientLeft * k, top: b.top + el.clientTop * k, right: b.left + (el.clientLeft + el.clientWidth) * k, bottom: b.top + (el.clientTop + el.clientHeight) * k };
  };
  /** The line said in the dock's bubble, typed to its end, then measured. */
  w.__say = async (text) => {
    w.__skip = 0;
    w.sayKing(text);
    const box = () => document.querySelector(".gk-unit > .gk-bubble");
    for (let i = 0; i < 400; i++) {
      await w.__frame();
      const el = box();
      if (el?.textContent.includes(text)) {
        if (!el.querySelector(".speech-rest")?.textContent) break;
        w.__skip += 250;
      }
    }
    await w.__frame();
    const el = box();
    const typed = !!el && el.textContent.includes(text) && !el.querySelector(".speech-rest")?.textContent;
    if (!typed) return (w.__skip = 0), { bad: [{ word: "(never typed out)", px: 0 }] };
    const b = el.getBoundingClientRect();
    const bad = w.__spill(el, w.__inside(el));
    if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) bad.push({ word: "(the bubble leaves the screen)", px: 0 });
    return { bad, wide: Math.round(b.width) };
  };
}

async function open(s, champion, extra) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 2 });
  await ctx.addInitScript(pageTools);
  await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("pageerror", e.message));
  await p.goto(url + extra + (champion === "god-king" ? "" : `&champion=${champion}`), { timeout: 120_000 });
  return p;
}
async function battle(s, champion, stand) {
  const p = await open(s, champion, `boss?debug&nolanding&boss=gingerbread&clock=1500&laststand=${stand}`);
  await p.getByRole("main").getByRole("button", { name: "START" }).click({ timeout: 120_000 });
  await p.waitForFunction(() => window.match?.phase.kind === "play" && window.sayKing && document.querySelector(".gk-unit"), null, { timeout: 120_000 });
  await p.evaluate(() => document.fonts.load('9px "Press Start 2P"'));
  await p.waitForTimeout(1500);
  return p;
}
/** His lines now, by cue, from the app itself (the same module the page runs). */
const linesOf = (p) => p.evaluate(async () => (await import("/src/godKing.ts")).kingLines());

const found = [];
let count = 0;
async function check(champion, s) {
  const id = `${champion}-${s.name.replace(/ /g, "-")}`;
  const note = (place, cue, text, r) => {
    count++;
    if (r.bad.length) found.push({ champion, size: `${s.width}x${s.height}`, place, cue, text, spills: r.bad });
  };
  const say = async (p, place, cues, lines) => {
    for (const cue of cues) for (const text of lines[cue]) {
      const r = await p.evaluate((t) => window.__say(t), text);
      note(place, cue, text, r);
      if (r.bad.length) await p.screenshot({ path: `${outDir}/${id}-${place.replace(", ", "-")}-${cue}-${lines[cue].indexOf(text) + 1}.png` });
      await p.evaluate(() => void (window.__skip = 0));
    }
  };
  // 1. Standing in the dock: every line.
  let p = await battle(s, champion, 0);
  const lines = await linesOf(p);
  await say(p, "dock", Object.keys(lines), lines);
  await p.context().close();
  // 2. The Last Stand's own banner, each line put in it in turn, held mid-way; then the lines he says lying in the dock.
  p = await battle(s, champion, 1);
  const { fen, allowed } = await p.evaluate(() => ({ fen: window.match.phase.board.fen, allowed: window.match.runner.crowdAllowed?.() ?? null }));
  const moves = new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? "")).filter((m) => !allowed || allowed.includes(m));
  const banner = p.evaluate(async (texts) => {
    for (let i = 0; i < 6000 && !document.querySelector(".last-stand-cut .ls-line"); i++) await window.__frame();
    const cut = document.querySelector(".last-stand-cut");
    if (!cut) return null;
    const line = cut.querySelector(".ls-line");
    for (const a of cut.getAnimations({ subtree: true })) a.pause(), (a.currentTime = 1500);
    const board = cut.getBoundingClientRect();
    const face = cut.querySelector(".kc-portrait").getBoundingClientRect();
    const band = cut.querySelector(".fb-band");
    const words = cut.querySelector(".fb-words");
    const was = line.textContent;
    const res = texts.map((t) => {
      line.textContent = t;
      // (Clear of his portrait's right edge and inside the board; the words' block no taller than the band.)
      const bad = window.__spill(line, { left: face.right, right: board.right, top: -1e9, bottom: 1e9 });
      if (line.scrollWidth > line.clientWidth + 1) bad.push({ word: "(wider than the line's box)", px: line.scrollWidth - line.clientWidth });
      if (words.offsetHeight > band.clientHeight) bad.push({ word: "(taller than the band)", px: words.offsetHeight - band.clientHeight });
      return { bad };
    });
    line.textContent = [...texts].sort((a, b) => b.length - a.length)[0];
    await window.__frame();
    window.__held = () => ((line.textContent = was), cut.getAnimations({ subtree: true }).forEach((a) => a.play()));
    return res;
  }, lines.lastStand);
  await p.evaluate((mv) => window.match.submit(mv), moves.find((m) => m === "b1a3") ?? moves[0]);
  const res = await banner;
  if (res) {
    await p.screenshot({ path: `${outDir}/${id}-banner.png` });
    lines.lastStand.forEach((t, i) => note("banner", "lastStand", t, res[i]));
    await p.evaluate(() => window.__held());
  } else note("banner", "lastStand", "", { bad: [{ word: "(no banner came)", px: 0 }] });
  await p.locator(".gk-unit.fallen").waitFor({ timeout: 60_000 });
  await say(p, "dock, fallen", ["lastWords", "rushAsk", "rushWell"], lines);
  await p.context().close();
  // 3. The epilogue's bubble on the preview page (White's), each of its lines in turn.
  p = await open(s, champion, "god-king-preview.html?epilogue=rise");
  await p.waitForFunction(() => document.querySelector(".gk-epilogue-bubble"), null, { timeout: 60_000 });
  await p.evaluate(() => document.fonts.load('9px "Press Start 2P"'));
  const rise = await p.evaluate((texts) => {
    const real = document.querySelector(".gk-epilogue-bubble");
    // (A copy beside it, so his typing doesn't write over the line being measured.)
    const el = real.cloneNode(false);
    el.style.animation = "none";
    real.parentElement.append(el);
    return texts.map((t) => ((el.textContent = t), { bad: window.__spill(el, window.__inside(el)) }));
  }, lines.rise);
  lines.rise.forEach((t, i) => note("epilogue (preview)", "rise", t, rise[i]));
  await p.context().close();
  console.log(`${id}: done`);
}

// (Two sizes at a time, so a page still draws often enough to type.)
const jobs = who.split(",").flatMap((c) => SIZES.map((s) => [c, s]));
await Promise.all([0, 1].map(async () => {
  for (let j; (j = jobs.shift()); ) await check(...j).catch((e) => (console.log(`${j[0]} ${j[1].name}: FAILED ${e.message.split("\n")[0]}`), (process.exitCode = 1)));
}));
writeFileSync(`${outDir}/fit.json`, JSON.stringify({ count, found }, null, 1));
for (const f of found) console.log(`${f.champion} ${f.size} ${f.place} ${f.cue}: "${f.text}" -> ${f.spills.map((x) => `${x.word} (${x.px} px)`).join(", ")}`);
console.log(`${count} checks, ${found.length} that don't fit`);
await browser.close();
await server.close();
