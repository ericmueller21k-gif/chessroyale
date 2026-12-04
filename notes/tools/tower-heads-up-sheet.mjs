// The Battle Tower's squad heads-up at all 8 key sizes (PR #1242's review fixes, Dec 4). Run from the repo, after `npm run build`, with a
// local Worker started as:
//   npx wrangler dev --port 8797 --persist-to <dir> --enable-containers=false --var ENGINE_OFF:1 --var SQUADS_TEST:1 --var TEST_SWITCHES:1 \
//     --var E2E_SQL:sheetkey0123456789sheetkey0123456789 --var ADMIN_EMAILS:sheet-admin@e2e.test
// then, under the e2e lock: node notes/tools/tower-heads-up-sheet.mjs <out.png> [base]  (SIZES="small window,laptop" for some only;
// PROBE=1 prints what's over the clerk and stops). A size where no point on the clerk is clear (the small window: the town chat over
// him) taps the floor in front of his counter instead.
import { chromium } from "/home/user/chessroyale/node_modules/playwright/index.mjs";
import { sizesSheet } from "/home/user/chessroyale/scripts/key-sizes.mjs";

// (This container's browser is a newer build than the repo's Playwright expects: launch it by its path.)
const launch = chromium.launch.bind(chromium);
chromium.launch = (o = {}) => launch({ ...o, executablePath: "/opt/pw-browsers/chromium" });

const out = process.argv[2];
const base = process.argv[3] ?? "http://localhost:8797";
const KEY = "sheetkey0123456789sheetkey0123456789";
const EMAIL = "sheet-admin@e2e.test";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function until(what, fn, ms = 40_000, every = 250) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await new Promise((r) => setTimeout(r, every));
  }
}

async function open(page, s) {
  log(s.name, "start");
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem("brc.name")) localStorage.setItem("brc.name", "Ann Climber");
    } catch {}
  });
  await page.goto(`${base}/?nolanding&debug`);
  await page.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 40_000 });
  await until("session cookie", async () => (await page.context().cookies()).length > 0);
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id));
  const sql = `UPDATE users SET email = NULL WHERE email = '${EMAIL}'; UPDATE users SET email = '${EMAIL}' WHERE id = '${id}'`;
  const r = await page.request.post(`${base}/api/e2e/sql`, { data: { sql }, headers: { "x-e2e-sql": KEY } });
  if (!r.ok()) throw new Error(`sql ${r.status()} ${await r.text()}`);
  await page.request.get(`${base}/api/me`);
  await page.request.post(`${base}/api/locker/welcome/seen`, { data: {} });
  const j = await page.request.post(`${base}/api/tower/admin/floor`, { data: { floor: 11 } });
  if (j.status() !== 200) throw new Error(`jump ${j.status()} ${await j.text()}`);
  // Into the street town, then the tower's card (its point as drawn, clear of anything over it), Go in.
  await page.goto(`${base}/town?debug&pace=quick&sky=day`);
  await until("town ready", async () => (await page.locator("canvas.town-canvas").getAttribute("data-ready")) === "1", 60_000);
  await page.evaluate(() => window.__townGlide?.("tower"));
  const towerCard = page.getByRole("dialog", { name: "Battle Tower", exact: true });
  await until(
    "the tower's card",
    async () => {
      if (await towerCard.isVisible()) return true;
      const p = await page.evaluate(() => {
        const cv = document.querySelector("canvas.town-canvas");
        const at = window.__townAt?.("home", "tower");
        if (!at || !cv) return null;
        const r = cv.getBoundingClientRect();
        if (at.x < 10 || at.y < 10 || at.x > r.width - 10 || at.y > r.height - 10) return null;
        return document.elementFromPoint(r.left + at.x, r.top + at.y) === cv ? { x: r.left + at.x, y: r.top + at.y } : null;
      });
      if (!p) return false;
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(1500);
      return towerCard.isVisible();
    },
    60_000,
    500,
  );
  await until("you stopped", () => page.evaluate(() => window.__townYou?.()?.moving === false), 30_000);
  await towerCard.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await until("the tower's lobby", async () => (await room.getAttribute("data-ready")) === "1" && (await room.getAttribute("data-room")) === "tower", 30_000);
  if (process.env.PROBE) {
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => {
      const chat = document.querySelector(".town-chat");
      const pts = [[330, 300], [340, 330], [335, 350], [300, 390], [340, 400], [500, 450]].map(([x, y]) => {
        const e = document.elementFromPoint(x, y);
        return [x, y, e ? `${e.tagName}.${e.className}` : null];
      });
      return { chat: chat?.getBoundingClientRect().toJSON(), chatPE: chat ? getComputedStyle(chat).pointerEvents : null, pts };
    });
    log(JSON.stringify(info));
    await page.mouse.click(300, 392);
    await page.waitForTimeout(2500);
    log("desk tap opens the card:", await page.getByRole("dialog", { name: "Clerk", exact: true }).isVisible());
    await page.screenshot({ path: `${out}.probe.png` });
    process.exit(0);
  }
  // The clerk: __shopAt("keeper"), a point on him a tap finds.
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  let used = null;
  await until(
    "the clerk's card",
    async () => {
      if (await clerk.isVisible()) return true;
      let xy = await page.evaluate(() => window.__shopAt?.("keeper") ?? null);
      used = xy && { keeper: xy };
      // (No point on him a tap finds (the town chat over him): the floor in front of his counter (the tower's talkAt squares), clear.)
      if (!xy)
        for (const sq of [[2, 4], [3, 4], [1, 4]]) {
          xy = await page.evaluate((sq) => {
            const p = window.__shopAt?.("square", sq) ?? null;
            const cv = document.querySelector("canvas.town-shop-canvas");
            if (!p || !cv) return null;
            const r = cv.getBoundingClientRect();
            return document.elementFromPoint(r.left + p.x, r.top + p.y) === cv ? p : null;
          }, sq);
          if (xy) {
            used = { square: sq, ...xy };
            break;
          }
        }
      const cv = xy && (await room.boundingBox());
      if (!xy || !cv) return false;
      await page.mouse.click(cv.x + xy.x, cv.y + xy.y);
      await page.waitForTimeout(2000);
      return clerk.isVisible();
    },
    40_000,
    500,
  );
  log(s.name, "clerk at", JSON.stringify(used));
  await clerk.getByRole("button", { name: "Continue: floor 11" }).waitFor({ timeout: 20_000 });
  await until("Continue enabled", () => clerk.getByRole("button", { name: "Continue: floor 11" }).isEnabled(), 20_000);
  await clerk.getByRole("group", { name: "How to climb" }).getByRole("button", { name: "Invite friends" }).click();
  const headsUp = page.getByRole("alertdialog");
  await headsUp.waitFor({ timeout: 10_000 });
  const text = await headsUp.innerText();
  if (!text.includes("Playing with others after floor 10 turns this climb into a squad climb.")) throw new Error(`heads-up text: ${text}`);
  // (Inside the window: the pop-up's box whole on screen.)
  const b = await headsUp.boundingBox();
  log(s.name, "heads-up box", JSON.stringify(b), "in view", b.x >= 0 && b.y >= 0 && b.x + b.width <= s.width && b.y + b.height <= s.height);
  await page.waitForTimeout(800);
}

import { KEY_SIZES } from "/home/user/chessroyale/scripts/key-sizes.mjs";
const only = process.env.SIZES ? KEY_SIZES.filter((k) => process.env.SIZES.split(",").includes(k.name)) : KEY_SIZES;
const guarded = async (page, s) => {
  try {
    await open(page, s);
  } catch (e) {
    const info = await page.evaluate(() => ({ at: window.__shopAt?.("keeper") ?? null, cam: window.__shopCam?.() ?? null, cv: document.querySelector("canvas.town-shop-canvas")?.getBoundingClientRect().toJSON() ?? null })).catch(() => null);
    log(s.name, "FAILED", String(e), JSON.stringify(info));
    await page.screenshot({ path: `${out}.${s.width}x${s.height}.fail.png` });
    throw e;
  }
};
await sizesSheet(out, guarded, only);
log("wrote", out);
