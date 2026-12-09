// A/B stills of the rooms (Dec 9): each room on `?engine=old` (the 2D canvas) and on the world engine's ordered layer (world/pen.ts),
// the same view at the same moment of the page's clock, on a phone (iPhone 13) and a computer window (1440 x 900, 2 device pixels a px).
//
//   node scripts/rooms-ab/capture.mjs <out dir> [--rooms tower,tiger,...] [--sizes phone,desktop] [--base http://localhost:8788]
//
// A front room is opened straight in (the last town spot, town/spot.ts), as an admin (every home in the town); the tower's floor, a back
// room and the walk-up are reached from there by the steps a player takes. The page's clock is Playwright's: it runs as usual while the
// room loads, then jumps to one fixed moment and steps a fixed time on, so both engines draw the same frame of every loop that goes by
// the clock. Math.random is seeded the same in both. Stills: `<room>.<size>.<view>.<old|new>.png` (the room's canvas as on screen).
// The local server: playwright.config.ts's command (wrangler dev with TEST_SWITCHES:1), on --base.
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const out = args[0];
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const BASE = opt("--base", "http://localhost:8788");
const T0 = new Date("2026-12-09T18:00:00Z").getTime();

const room = (page) => page.locator("canvas.town-shop-canvas");
const ready = (page, timeout = 60_000) => page.waitForFunction(() => document.querySelector("canvas.town-shop-canvas")?.getAttribute("data-ready") === "1", null, { timeout });
const part = (page, p, timeout = 30_000) => page.waitForFunction((p) => (document.querySelector("canvas.town-shop-canvas")?.getAttribute("data-part") ?? "front") === p, p, { timeout });
const lifted = (page, timeout = 60_000) => page.waitForFunction(() => !document.querySelector(".town-loading") && Number(getComputedStyle(document.querySelector(".town-fade")).opacity) < 0.01, null, { timeout });
const shopAt = async (page, kind, s) => {
  const xy = await page.evaluate(([k, q]) => window.__shopAt?.(k, q) ?? null, [kind, s]);
  const cv = xy && (await room(page).boundingBox());
  return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null;
};
/** A thing in the room tapped (its point as drawn) until the card named `name` shows: the card. */
async function tapRoom(page, kind, name, s) {
  const card = page.getByRole("dialog", { name, exact: true });
  for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
    if (kind === "pass" && !(await shopAt(page, kind, s))) {
      await page.evaluate((t) => window.__shopLook?.("pass", t), s);
      await page.waitForTimeout(300);
    }
    const at = await shopAt(page, kind, s);
    if (at) await page.mouse.click(at.x, at.y);
    await card.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
  }
  if (!(await card.isVisible())) throw new Error(`the ${name} card never showed`);
  return card;
}
/** Through a door of the room (its card `name`, its button `button`) into the home's `to` room. */
async function through(page, name, button, to) {
  for (let i = 0; i < 4; i++) {
    const card = await tapRoom(page, "pass", name, to === "back" ? undefined : to);
    await card.getByRole("button", { name: button }).click();
    if (await part(page, to, 8000).then(() => true, () => false)) break;
  }
  await part(page, to, 1000);
  await ready(page);
  await lifted(page);
}
/** The walk-up's hall from the street (it can't be opened straight in). */
async function walkUp(page) {
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 120_000 });
  const card = page.getByRole("dialog", { name: "The Walk-up", exact: true });
  for (let i = 0; i < 8 && !(await card.isVisible()); i++) {
    await page.evaluate(() => window.__townGlide?.("recluse"));
    await page.waitForTimeout(2500);
    const xy = await page.evaluate(() => window.__townAt?.("home", "recluse") ?? null);
    const cv = xy && (await page.locator("canvas.town-canvas").boundingBox());
    if (xy && cv) await page.mouse.click(cv.x + xy.x, cv.y + xy.y);
    await card.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  }
  await page.waitForFunction(() => !(window.__townYou?.()?.moving ?? false), null, { timeout: 30_000 });
  await card.getByRole("button", { name: "Go in" }).click();
  await room(page).waitFor({ state: "visible", timeout: 60_000 });
  await ready(page);
  await lifted(page);
}
/** The tower's floor 1 from the lobby: the clerk's Start. Answers once the floor room shows, its bosses walking out of the elevator. */
async function floorStart(page) {
  const clerk = await tapRoom(page, "keeper", "Clerk");
  // (Start, or the same button going on with the climb the old engine's page started: the same floor, so the same bosses.)
  const start = clerk.locator(".tw-solo-go");
  await start.waitFor({ state: "visible", timeout: 20_000 });
  for (let i = 0; i < 40 && !(await start.isEnabled()); i++) await page.waitForTimeout(500);
  await start.click();
  await page.waitForFunction(() => window.__towerFloor?.()?.floor === 1, null, { timeout: 60_000 });
}
/** Floor 1 won (`?win=1`: the spec's move), back in the floor room, the elevator open. */
async function floorWon(page) {
  await floorStart(page);
  await page.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120_000 });
  await page.evaluate(() => window.match.submit("h5f7"));
  const won = page.locator('[data-tower-result="won"]');
  await won.waitFor({ state: "visible", timeout: 120_000 });
  await page.getByTestId("es-title").click().catch(() => {});
  const back = won.getByRole("button", { name: "Back to the Battle Tower" });
  for (let i = 0; i < 80 && !(await back.isEnabled().catch(() => false)); i++) await page.waitForTimeout(500);
  await back.click();
  await room(page).waitFor({ state: "visible", timeout: 60_000 });
  await ready(page);
  await lifted(page);
  await page.waitForFunction(() => window.__towerFloor?.()?.mode === "won", null, { timeout: 60_000 });
}

/** Every room a player can enter: how it's reached (`spot`: opened straight in; `street`: walked into) and the steps from there. */
const fronts = Object.fromEntries(["tower", "tiger", "gardener", "alfil", "bigboy", "timber", "dash", "hollow", "pig", "gingerbread", "folio", "smudgy", "clown", "grex", "chandy", "birdie", "zebra"].map((h) => [h, { spot: h }]));
const ROOMS = {
  ...fronts,
  // (The floor room as its bosses walk out of the elevator: the clock held from the room's first frame, stepped to 1.3 s in.)
  "tower-floor-walk": { spot: "tower", query: "&win=1", then: floorStart, walk: true, share: true },
  // (Its arrow blinks by the room's own time: each still is taken at the blink's brightest.)
  "tower-floor": { spot: "tower", query: "&win=1", then: floorWon, freeze: T0 + 900_000, arrow: true },
  "zebra-back": { spot: "zebra", then: (page) => through(page, "Door", "Go in", "back") },
  recluse: { street: true, then: walkUp, freeze: T0 + 600_000 },
  "recluse-landing": { street: true, then: async (page) => (await walkUp(page), await through(page, "Stairs", "Go up", "landing")), freeze: T0 + 600_000 },
  "recluse-top": { street: true, then: async (page) => (await walkUp(page), await through(page, "Stairs", "Go up", "landing"), await through(page, "Stairs", "Go up", "top")), freeze: T0 + 600_000 },
};
const rooms = opt("--rooms", Object.keys(ROOMS).join(",")).split(",");
const sizes = opt("--sizes", "phone,desktop").split(",");
const SIZES = {
  phone: { ...devices["iPhone 13"], defaultBrowserType: undefined },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  desktop1x: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

if (!out) {
  console.error("node scripts/rooms-ab/capture.mjs <out dir> [--rooms a,b] [--sizes phone,desktop] [--base url]");
  process.exit(1);
}
mkdirSync(out, { recursive: true });

/** Before the app: the walkthrough and pop-ups seen (as e2e/helpers.ts does), Math.random seeded (`__reseed` starts it again). */
function init() {
  try {
    for (const [k, v] of [["hunchess.tutorial.dismissed", "1"], ["hunchess.crowdCoached", "99"], ["hunchess.quests.seenDay", "9999999999999"], ["hunchess.quests.noPop", "1"], ["hunchess.gamesFinished", "99"], ["hunchess.events.quiet", "1"], ["hunchess.test.spare", "1"]])
      if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  } catch {}
  let s = 0x2f6e2b1;
  window.__reseed = () => (s = 0x2f6e2b1);
  Math.random = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The page's clock stepped on `ms`, in slices with a real pause between (pictures decoding, promises landing). */
async function step(page, ms) {
  for (let t = 0; t < ms; t += 250) {
    await page.clock.runFor(Math.min(250, ms - t));
    await page.waitForTimeout(40);
  }
}
/** The page's clock held at `at`: jumped there 40 s at a time, a key each time (no "zzz" over your pawn, no drop for being away). */
async function jumpTo(page, at) {
  for (;;) {
    const now = await page.evaluate(() => Date.now());
    if (at < now) throw new Error(`the clock is already past the still's moment by ${now - at} ms`);
    await page.clock.pauseAt(Math.min(at, now + 40_000));
    await page.keyboard.press("Shift");
    if (at <= now + 40_000) return;
  }
}
/** The floor room's arrow at its brightest (it blinks by the room's own time, which the two engines' pages don't share). */
async function arrowPeak(page) {
  for (let i = 0; i < 130 && ((await page.evaluate(() => window.__towerFloor?.()?.arrow?.a ?? 1)) < 0.995); i++) await page.clock.runFor(8);
  await page.waitForTimeout(200);
}
/** The room's canvas as it's on screen now. */
async function shot(page, name) {
  const box = await room(page).boundingBox();
  await page.screenshot({ path: join(out, name), clip: box });
}

const log = [];
/** A room both engines open on one account (`share`): the old engine's page's cookies and storage, and its account's id. */
const shared = {};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const size of sizes) {
  for (const engine of ["old", "new"]) {
    for (const name of rooms) {
      const how = ROOMS[name];
      // (A context a room: its own account, so a climb or a spot left by one room never reaches the next.)
      const mine = how.share && engine === "new" ? shared[`${name}.${size}`] : null;
      const ctx = await browser.newContext({ ...SIZES[size], baseURL: BASE, ...(mine ? { storageState: mine.state } : {}) });
      await ctx.addInitScript(init);
      // (An admin's town: every home in it, e2e/helpers.ts asAdmin.)
      await ctx.route("**/api/me*", async (route) => {
        const r = route.request();
        if (!(r.method() === "GET" || (r.method() === "POST" && new URL(r.url()).pathname === "/api/me"))) return route.continue();
        try {
          const res = await route.fetch();
          const body = await res.json().catch(() => null);
          await route.fulfill({ response: res, json: body ? { ...body, admin: true } : body });
        } catch {}
      });
      const id = mine?.id ?? (await (await ctx.request.get("/api/me")).json()).user.id;
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
      const t = Date.now();
      try {
        await page.clock.install({ time: T0 });
        if (how.spot) {
          await page.goto("/api/auth/config");
          await page.evaluate(([k, v]) => (localStorage.setItem(k, v), localStorage.setItem("brc.town.spot", v)), [`brc.town.spot.${id}`, JSON.stringify({ home: how.spot, at: T0 })]);
        }
        await page.goto(`/town?debug&sky=day&pace=quick${how.query ?? ""}${engine === "old" ? "&engine=old" : ""}`);
        if (how.spot) {
          await room(page).waitFor({ state: "visible", timeout: 60_000 });
          await ready(page);
          await lifted(page);
        }
        if (how.then) await how.then(page);
        const at = await room(page).evaluate((c) => ({ room: c.dataset.room, part: c.dataset.part ?? "front", engine: c.dataset.engine }));
        if (at.engine !== (engine === "old" ? "old" : "3d")) throw new Error(`the room's engine is ${at.engine}`);
        if (how.walk) {
          // (Held from here: both engines step the same frames from about the room's start.)
          await ready(page);
          await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 20);
          for (let i = 0; i < 400 && (await page.evaluate(() => window.__towerFloor?.()?.t ?? 0)) < 1300; i++) await page.clock.runFor(16);
          await page.waitForTimeout(300);
          await shot(page, `${name}.${size}.out.${engine}.png`);
          if (how.share && engine === "old") shared[`${name}.${size}`] = { id, state: await ctx.storageState() };
          log.push({ name, size, engine, at, ms: Date.now() - t, floor: await page.evaluate(() => window.__towerFloor?.() ?? null), errors });
          console.log(`${name} ${size} ${engine}: ${Date.now() - t} ms`);
        } else {
          await page.waitForTimeout(1500);
          // The same moment in both engines; a key first, so you're not away (the "zzz" over your pawn).
          await page.evaluate(() => window.__reseed());
          await jumpTo(page, how.freeze ?? T0 + 180_000);
          await step(page, 3000);
          if (how.arrow) await arrowPeak(page);
          await shot(page, `${name}.${size}.out.${engine}.png`);
          const zoomIn = page.getByRole("button", { name: "Zoom in" });
          let close = false;
          if (await zoomIn.isEnabled().catch(() => false)) {
            await zoomIn.click();
            await step(page, 4000);
            if (how.arrow) await arrowPeak(page);
            await shot(page, `${name}.${size}.close.${engine}.png`);
            close = true;
          }
          const pen = await page.evaluate(() => {
            const p = window.__shopPen?.();
            return p ? { ...p, px: undefined } : null;
          });
          const cam = await page.evaluate(() => window.__shopCam?.() ?? null);
          log.push({ name, size, engine, at, close, ms: Date.now() - t, pen, cam, floor: await page.evaluate(() => window.__towerFloor?.() ?? null), errors });
          console.log(`${name} ${size} ${engine}: ${Date.now() - t} ms${close ? ", close" : ""}${pen?.missed?.length ? `, MISSED ${JSON.stringify(pen.missed)}` : ""}${errors.length ? `, errors ${JSON.stringify(errors)}` : ""}`);
        }
      } catch (e) {
        await page.screenshot({ path: join(out, `${name}.${size}.FAILED.${engine}.png`) }).catch(() => {});
        log.push({ name, size, engine, failed: String(e).slice(0, 400), errors });
        console.log(`${name} ${size} ${engine}: FAILED ${String(e).slice(0, 400)}`);
      }
      await ctx.close();
    }
  }
}
await browser.close();
writeFileSync(join(out, `log-${sizes.join("+")}-${Date.now()}.json`), JSON.stringify(log, null, 1));
