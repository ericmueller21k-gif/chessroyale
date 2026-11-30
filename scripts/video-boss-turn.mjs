// A Battle Tower floor recorded on a phone (Playwright recordVideo), the same game every run: Math.random seeded, your moves picked
// from the position, the floor entered as the tower enters one (tower.ts enterTowerFloor). Logs each of his turns' timings (from your
// move landing: his thinking, each landing), so the turn with a step can be cut out of the video.
//   node scripts/video-boss-turn.mjs <out-dir> [bosses, default alfil,birdie] [query, default power=train] [turns, default 8] [port]
import { mkdirSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, devices } from "@playwright/test";
import { createServer } from "vite";
import { Chess } from "chess.js";

const [outArg = ".", bossArg = "alfil,birdie", query = "power=train", turnsArg = "8", portArg = "5198"] = process.argv.slice(2);
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const bosses = bossArg.split(",");
const server = await createServer({ root: "packages/app", configFile: "packages/app/vite.config.ts", server: { port: Number(portArg) }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0];
const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const ctx = await b.newContext({ ...devices["iPhone 13"], recordVideo: { dir: out, size: { width: 390, height: 844 } } });
const t0 = Date.now();
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.addInitScript(() => {
  localStorage.setItem("hunchess.tutorial.dismissed", "1");
  let s = 20261130;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
});
await p.goto(`${url}?debug&nolanding&clock=60&${query}`);
await p.waitForTimeout(3000);
await p.evaluate(async (ids) => {
  const t = await import("/src/tower.ts");
  const settings = { towerFloor: 3, bossId: ids[0], bossIds: ids, bossFixedElo: 1600, bossAvoid: "", lastStandFrom: 999 };
  t.enterTowerFloor({ start: { fight: "video", floor: 3, bosses: ids, settings, run: {} }, kept: { v: 1, fight: "video", floor: 3, bosses: ids, settings, beaten: [] }, game: null, best: 2 });
}, bosses);
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
let turns = 0;
let turn = null;
let was = "";
let acted = "";
while (turns < Number(turnsArg) && Date.now() - t0 < 400_000) {
  const s = await p.evaluate(() => {
    const m = window.match;
    const ph = m?.phase;
    if (!ph) return null;
    return { kind: ph.kind, thinking: !!ph.thinking, until: ph.until ?? 0, fen: ph.board?.fen ?? ph.boss?.board?.fen ?? "", key: String(ph.startsAt ?? ""), allowed: ph.kind === "play" ? (m.runner.crowdAllowed() ?? null) : null };
  });
  const now = Date.now() - t0;
  if (s?.kind === "boss") {
    if (!turn && s.thinking) turn = { at: now, since: now, lands: [] };
    else if (turn) {
      if (s.thinking && was !== "thinking") turn.since = now;
      if (!s.thinking && was === "thinking" && s.until) turn.lands.push({ think: now - turn.since, at: now - turn.at });
    }
    was = s.thinking ? "thinking" : "shown";
  } else if (s) {
    if (turn) {
      console.log(`turn ${turns} @${(turn.at / 1000).toFixed(1)}s: ${turn.lands.map((l) => `think ${(l.think / 1000).toFixed(1)} lands ${(l.at / 1000).toFixed(1)}`).join(" | ")}`);
      turns++;
      turn = null;
    }
    was = s.kind;
    if (s.kind === "play" && acted !== s.key) {
      const c = new Chess(s.fen);
      const legal = c.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
      const allowed = s.allowed ?? legal;
      // (A quiet pick from the position: no capture, so the floor goes on.)
      const quiet = allowed.filter((m) => !c.get(m.slice(2, 4)));
      const pool = quiet.length ? quiet : allowed;
      acted = s.key;
      await p.waitForTimeout(900);
      await p.evaluate((mv) => window.match.submit(mv), pool[hash(s.fen) % pool.length]);
    }
  }
  await p.waitForTimeout(50);
}
const video = await p.video().path();
await ctx.close();
await b.close();
await server.close();
renameSync(video, `${out}/floor.webm`);
console.log(`video ${out}/floor.webm (t=0 at the page's start)`);
