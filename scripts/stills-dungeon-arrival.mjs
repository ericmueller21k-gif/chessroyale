// Stills of the token maze's last stretch, its blizzard and Santa's arrival, as a player sees them (the director, Dec 19: Eric's stills
// are "a real screen from the game on a phone", never an asset or a map). Each is the whole screen:
//   stretch-1-start, stretch-2-half, stretch-3-end   the path past Holly: light snow, thick snow, the whiteout a tile short of Santa
//   arrival-1-bang, arrival-2-snow                    the "!" in the whiteout; his arms out, the snow winding into his hands
//   arrival-3-line1, arrival-4-line2, arrival-5-line3 he speaks: his three lines
// It needs a browser, so it can't run where the dungeon was built; run it against a local build (npm run dev, or the e2e's server).
//
//   node scripts/stills-dungeon-arrival.mjs [base=http://localhost:8790] [out=stills] [sizes=phone,computer]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const BASE = arg("base", "http://localhost:8790");
const OUT = arg("out", "stills");
const ONLY = arg("sizes", "phone").split(",");
const SIZES = {
  phone: { viewport: { width: 428, height: 746 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  computer: { viewport: { width: 1536, height: 864 }, deviceScaleFactor: 2 },
};
mkdirSync(OUT, { recursive: true });

const state = (page) => page.evaluate(() => window.__dungeonTokens());
/** The maze opened on a run with Holly beaten, standing on the stretch at row `r` (as the device keeps a run), drawn and settled. */
async function standing(page, r) {
  await page.goto(`${BASE}/dungeon-tokens?allpieces`);
  // (Kept as the account's own run: its record beside it, naming the server's copy as the one it grew from (e2e/helpers.ts keepMazeRun).
  // The maze opens once the account is known.)
  await page.waitForSelector(".dt-root", { timeout: 60_000 });
  await page.evaluate(async (r) => {
    const run = { at: { c: 17, r }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false };
    const user = (await (await fetch("/api/me")).json()).user.id;
    const t = (await (await fetch("/api/dungeon/run?dungeon=holiday")).json()).savedAt ?? 1;
    localStorage.setItem("hunchess.tokenMaze.holiday.v1", JSON.stringify(run));
    localStorage.setItem("hunchess.tokenMaze.holiday.save.v1", JSON.stringify({ user, t, base: t, sent: [] }));
  }, r);
  await page.reload();
  await page.waitForSelector('.dt-root[data-drawn="1"]', { timeout: 60_000 });
  await page.waitForTimeout(1500);
}
/** Waits until `test(state)` holds (looked at every 30 ms), or throws after `ms`. */
async function until(page, what, test, ms = 15_000) {
  const t0 = Date.now();
  for (;;) {
    const s = await state(page);
    if (test(s)) return s;
    if (Date.now() - t0 > ms) throw new Error(`never saw: ${what} (${JSON.stringify({ stage: s.stage, bang: s.bang, act: s.act, swirl: s.swirl, said: s.said })})`);
    await page.waitForTimeout(30);
  }
}

// (The repo pins its own Playwright: a pre-installed Chromium is taken from PW_CHROMIUM when it is set.)
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const [size, opts] of Object.entries(SIZES).filter(([k]) => ONLY.includes(k))) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const shot = async (name) => {
    await page.screenshot({ path: `${OUT}/${size}-${name}.png` });
    console.log(`${OUT}/${size}-${name}.png`);
  };
  // The stretch: two rows past Holly, halfway, and the last tile Santa can't see.
  for (const [name, r] of [["stretch-1-start", 27], ["stretch-2-half", 34], ["stretch-3-end", 41]]) {
    await standing(page, r);
    await shot(name);
  }
  // His arrival: the rook toward him from four tiles off. The walk stops where he sees you.
  await standing(page, 40);
  await page.locator('[data-piece="rook"]').click();
  await page.waitForTimeout(400);
  const at = await page.evaluate(() => window.__dungeonTile(17, 43));
  await page.mouse.click(at.x, at.y);
  await until(page, 'the "!"', (s) => s.bang && s.you.r === 42);
  await page.waitForTimeout(250);
  await shot("arrival-1-bang");
  await until(page, "the snow at its fullest", (s) => s.act === "draw" && s.swirl > 0.95);
  await page.waitForTimeout(350);
  await shot("arrival-2-snow");
  await until(page, "his first line", (s) => s.stage === "intro" && s.said === 1);
  const say = page.locator('[data-testid="dt-say"]');
  for (const [i, name] of ["arrival-3-line1", "arrival-4-line2", "arrival-5-line3"].entries()) {
    await until(page, `line ${i + 1}`, (s) => s.said === i + 1);
    await page.waitForTimeout(350);
    await shot(name);
    if (i < 2) await say.click();
  }
  await ctx.close();
}
await browser.close();
