// A/B stills of the rooms (Dec 9): each room on `?engine=old` (the 2D canvas) and on the world engine's ordered layer (world/pen.ts),
// the same view at the same moment of the page's clock, on a phone (iPhone 13) and a computer window (1440 x 900, 1 device pixel a px).
//
//   node scripts/rooms-ab/capture.mjs <out dir> [--rooms tower,tiger,...] [--sizes phone,desktop] [--base http://localhost:8788]
//
// A front room is opened straight in (the last town spot, town/spot.ts), as an admin (every home in the town); the tower's floor, a back
// room, the walk-up and a boss's intro are reached by the steps a player takes.
//
// The page's clock is counted in frames here (`init`): `performance.now()` and every frame's time read one fixed number plus 1/60 s a
// frame drawn, the clock stops as a room opens, and each still is taken a set number of frames on, however long the page took to
// load or to draw. So both engines draw the same frames, with the same times between them, and whatever moves (by the clock, by the
// time since the room opened, or a step a frame) is at the same place in both. The date is one fixed moment and Math.random is
// seeded the same in both. The chat's lines are left out.
// Stills: `<room>.<size>.<view>.<old|new>.png` (the room's canvas as on screen). The local server: playwright.config.ts's command
// (wrangler dev with TEST_SWITCHES:1), on --base.
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const out = args[0];
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const BASE = opt("--base", "http://localhost:8788");
// (The pages' fixed date: this run's start, or `--date <ms>` so runs side by side share one. Never ahead of the server's clock: a
// tower floor's start is the server's time, and a page whose date is past it skips the walk-in.)
const T0 = Number(opt("--date", Date.now()));
/** A room's still is taken this many frames after it opened (10 s), its Close view this many frames after Zoom in. */
const STILL = Number(opt("--still", 600));
const ZOOM = 240;
/** The floor room's walk-in still: this many frames in (its bosses mid-walk). An intro's stills: the first, and one every so many. */
const WALK = Number(opt("--walk", 80));
const INTRO_FIRST = 120;
const INTRO_EVERY = 150;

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
  await free(page);
  for (let i = 0; i < 12 && !(await card.isVisible()); i++) {
    // (A door: the view brought to it first, as a drag there would: its point can be under the chat box.)
    if (kind === "pass") {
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
async function through(page, name, button, to, hold = false) {
  const there = (ms) => part(page, to, ms).then(() => true, () => false);
  for (let i = 0; i < 4 && !(await there(200)); i++) {
    const card = await tapRoom(page, "pass", name, to === "back" ? undefined : to);
    // (A tap while the room still fades in is dropped: tapped again; a slow page gets there in its own time.)
    // (You stand at the door, its card up: the clock held from here, so the next room and its scene start at one time.)
    // (`hold`: the clock held from the tap, for a door that needs no time to go through. Since Dec 9 the new engine zooms through a
    // door, which takes frames, so the clock runs through every door and stops as the next room opens.)
    if (hold) await page.evaluate(() => window.__frameRun(0));
    await card.getByRole("button", { name: button }).click({ timeout: 5000 }).catch(() => {});
    if (await there(25_000)) break;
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
/**
 * A boss challenged from the street (`?introPreview=1`: his intro alone, to its wipe): his card, Challenge alone, Fight. Answers
 * once his room shows and his intro has begun.
 */
const challenge = (home) => async (page) => {
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 120_000 });
  const go = page.locator(".town-card").getByRole("button", { name: "Challenge alone" });
  for (let i = 0; i < 8 && !(await go.isVisible()); i++) {
    // (He may have wandered off: brought back to his door from the second try on, as dash.spec does.)
    if (i) await page.evaluate((h) => window.__townBossBack?.(h), home);
    await page.evaluate((h) => window.__townGlide?.(h), home);
    await page.waitForTimeout(2500);
    // (The boss himself, out front: his card has Challenge alone. He walks about: his point read and tapped at once.)
    const cv = await page.locator("canvas.town-canvas").boundingBox();
    const xy = await page.evaluate((h) => window.__townAt?.("boss", h) ?? null, home);
    if (xy && cv) await page.mouse.click(cv.x + xy.x, cv.y + xy.y);
    await go.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  }
  await page.waitForFunction(() => !(window.__townYou?.()?.moving ?? false), null, { timeout: 30_000 });
  await go.click();
  await page.getByRole("button", { name: "Fight", exact: true }).click();
  await room(page).waitFor({ state: "visible", timeout: 90_000 });
  await page.waitForFunction(() => !!window.__shopIntro?.(), null, { timeout: 60_000 });
};
/** The tower's floor 1 from the lobby: the clerk's Start. Answers once the floor room shows, its bosses walking out of the elevator. */
async function floorStart(page) {
  const clerk = await tapRoom(page, "keeper", "Clerk");
  // (Start, or the same button going on with the climb the old engine's page started: the same floor, so the same bosses.)
  const start = clerk.locator(".tw-solo-go");
  await start.waitFor({ state: "visible", timeout: 20_000 });
  for (let i = 0; i < 40 && !(await start.isEnabled()); i++) await page.waitForTimeout(500);
  const rooms = await page.evaluate(() => window.__frame().rooms);
  await start.click();
  await page.waitForFunction(() => window.__towerFloor?.()?.floor === 1, null, { timeout: 60_000 });
  // (The floor room itself open, after the elevator's ride: the clock stops there.)
  await page.waitForFunction((n) => window.__frame().rooms > n && document.querySelector("canvas.town-shop-canvas")?.dataset.part === "top", rooms, { timeout: 90_000 });
}
/** Floor 1 won (`?win=1`: the spec's move), back in the floor room, the elevator open. */
async function floorWon(page) {
  await floorStart(page);
  await page.waitForFunction(() => window.match?.phase?.kind === "play", null, { timeout: 120_000 });
  await page.evaluate(() => window.match.submit("h5f7"));
  const won = page.locator('[data-tower-result="won"]');
  await won.waitFor({ state: "visible", timeout: 120_000 });
  await free(page);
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
  // (The floor room as its bosses walk out of the elevator: WALK frames in. A climb's bosses are the server's draw, so the new
  // engine's page starts climbs on fresh accounts until it meets the bosses the old engine's page met.)
  "tower-floor-walk": { spot: "tower", query: "&win=1", then: floorStart, walk: true },
  "tower-floor": { spot: "tower", query: "&win=1", then: floorWon },
  "zebra-back": { spot: "zebra", then: (page) => through(page, "Door", "Go in", "back", false) },
  recluse: { street: true, then: walkUp },
  "recluse-landing": { street: true, then: async (page) => (await walkUp(page), await through(page, "Stairs", "Go up", "landing")) },
  "recluse-top": { street: true, then: async (page) => (await walkUp(page), await through(page, "Stairs", "Go up", "landing"), await through(page, "Stairs", "Go up", "top")) },
};
// (A boss's intro in his room: a still every 2.5 s of it.)
for (const h of ["tiger", "gardener", "alfil", "bigboy", "timber", "dash", "hollow", "pig", "gingerbread", "folio", "smudgy", "clown", "grex", "chandy", "birdie"])
  ROOMS[`intro-${h}`] = { street: true, query: "&introPreview=1", then: challenge(h), intro: true };
const rooms = opt("--rooms", Object.keys(ROOMS).join(",")).split(",");
const sizes = opt("--sizes", "phone,desktop").split(",");
// (`--engines old`: one side only; `--query "&back=2d"`: more of the address, for a one-off look.)
const engines = opt("--engines", "old,new").split(",");
const QUERY = opt("--query", "");
const SIZES = {
  phone: { ...devices["iPhone 13"], defaultBrowserType: undefined },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  desktop2x: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};

if (!out) {
  console.error("node scripts/rooms-ab/capture.mjs <out dir> [--rooms a,b] [--sizes phone,desktop] [--base url]");
  process.exit(1);
}
mkdirSync(out, { recursive: true });

/** Before the app: the walkthrough and pop-ups seen (as e2e/helpers.ts does), the clock, Math.random seeded (`__reseed` starts it again). */
function init(T0) {
  try {
    for (const [k, v] of [["hunchess.tutorial.dismissed", "1"], ["hunchess.crowdCoached", "99"], ["hunchess.quests.seenDay", "9999999999999"], ["hunchess.quests.noPop", "1"], ["hunchess.gamesFinished", "99"], ["hunchess.events.quiet", "1"], ["hunchess.test.spare", "1"]])
      if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  } catch {}
  // The page's clock, in frames: `performance.now()` and each frame's time are K plus 1/60 s a frame drawn while the clock runs.
  // It runs until `target` frames, and stops as a room opens (its canvas marked with its engine), so whatever was made for the room just before
  // (its scene) and the room itself start at one time; `__frameRun(n)` runs it n frames on. The date is one fixed moment (a
  // station's board, a wall clock, the Hidden Boss's loop read the same in both).
  const K = 5_000_000;
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...a) {
      if (a.length) super(...a);
      else super(T0);
    }
    static now() {
      return T0;
    }
  };
  let count = 0;
  let target = Infinity;
  let lastTs = -1;
  const vnow = () => K + (count * 1000) / 60;
  const raf = window.requestAnimationFrame.bind(window);
  Object.defineProperty(performance, "now", { value: vnow, configurable: true, writable: true });
  window.requestAnimationFrame = (cb) =>
    raf((ts) => {
      if (ts !== lastTs) {
        lastTs = ts;
        if (count < target) count++;
      }
      cb(vnow());
    });
  // (A room's start: its canvas's `data-engine` is set, whichever engine draws it. Since Dec 9 the new engine draws the room on the
  // town's canvas, so the room's own canvas takes no context there. Read before the next frame: the clock hasn't moved.)
  new MutationObserver((list) => {
    if (!list.some((m) => m.target.classList?.contains("town-shop-canvas"))) return;
    target = count;
    window.__rooms = (window.__rooms ?? 0) + 1;
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-engine"] });
  window.__frame = () => ({ count, target, held: count >= target, rooms: window.__rooms ?? 0 });
  window.__frameRun = (n) => (target = count + n);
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

/** The page's clock run `n` frames on and held there (a key meanwhile: no drop for being away). */
async function run(page, n) {
  await page.evaluate((n) => window.__frameRun(n), n);
  for (let i = 0; i < 1600; i++) {
    if (await page.evaluate(() => window.__frame().held)) break;
    if (i % 40 === 0) await page.keyboard.press("Shift");
    await page.waitForTimeout(250);
  }
  if (!(await page.evaluate(() => window.__frame().held))) throw new Error(`${n} frames never came`);
  // (A few frames at that one time: every picture sent and drawn.)
  await page.waitForTimeout(700);
}
/** The clock running again (a walk to a door, a climb): it stops by itself as the next room opens. */
const free = (page) => page.evaluate(() => window.__frameRun(Infinity));
/** The room's canvas as it's on screen now. */
async function shot(page, name) {
  const box = await room(page).boundingBox();
  await page.screenshot({ path: join(out, name), clip: box });
}

const log = [];
/** The walk-in's bosses as the old engine's page met them, by still. */
const met = {};
const RETRY = new Error("other bosses: again on a fresh account");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const size of sizes) {
  for (const engine of engines) {
    for (const name of rooms) {
      const how = ROOMS[name];
      // (A context a room: its own account, so a climb or a spot left by one room never reaches the next.)
      for (let tries = 0; tries < 40; tries++) {
      const ctx = await browser.newContext({ ...SIZES[size], baseURL: BASE });
      await ctx.addInitScript(init, T0);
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
      const id = (await (await ctx.request.get("/api/me")).json()).user.id;
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
      const t = Date.now();
      try {
        // (The chat's lines go by the date, which the two pages don't share: left out of the stills, the room's art under them shown.)
        await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: ".town-chat { opacity: 0 !important; }" }))));
        if (how.spot) {
          await page.goto("/api/auth/config");
          await page.evaluate(([k, v]) => (localStorage.setItem(k, v), localStorage.setItem("brc.town.spot", v)), [`brc.town.spot.${id}`, JSON.stringify({ home: how.spot, at: T0 })]);
        }
        await page.goto(`/town?debug&sky=day&pace=quick${how.query ?? ""}${QUERY}${engine === "old" ? "&engine=old" : ""}`);
        if (how.spot) {
          await room(page).waitFor({ state: "visible", timeout: 60_000 });
          await ready(page);
          await lifted(page);
        }
        if (how.then) await how.then(page);
        const at = await room(page).evaluate((c) => ({ room: c.dataset.room, part: c.dataset.part ?? "front", engine: c.dataset.engine }));
        if (at.engine !== (engine === "old" ? "old" : "3d")) throw new Error(`the room's engine is ${at.engine}`);
        const pen = () =>
          page.evaluate(() => {
            const p = window.__shopPen?.();
            return p ? { ...p, px: undefined } : null;
          });
        const said = (p) => `${p?.missed?.length ? `, MISSED ${JSON.stringify(p.missed)}` : ""}${errors.length ? `, errors ${JSON.stringify(errors)}` : ""}`;
        if (how.intro) {
          // (A still every 2.5 s of the intro, from 2 s in, until it's over.)
          const frames = [];
          for (let f = INTRO_FIRST; frames.length < 12; f += INTRO_EVERY) {
            await run(page, frames.length ? INTRO_EVERY : INTRO_FIRST);
            if (!(await page.evaluate(() => window.__shopIntro?.() ?? null)) && frames.length) break;
            await shot(page, `${name}.${size}.f${String(f).padStart(4, "0")}.${engine}.png`);
            frames.push(f);
          }
          const p = await pen();
          log.push({ name, size, engine, at, ms: Date.now() - t, frames, pen: p, errors });
          console.log(`${name} ${size} ${engine}: ${Date.now() - t} ms, frames ${frames.join(" ")}${said(p)}`);
        } else if (how.walk) {
          const bosses = JSON.stringify((await page.evaluate(() => window.__towerFloor?.()?.bosses ?? null)) ?? null);
          if (engine === "old") met[`${name}.${size}`] = bosses;
          else if (met[`${name}.${size}`] && met[`${name}.${size}`] !== bosses) throw RETRY;
          // (The black over the room's start lifted first, on the held clock: the walk-in's frames are then seen in both.)
          // (The match starts about 3 s after the room shows, by a timer of its own that the frame clock doesn't hold: the still is
          // taken as soon as WALK frames have been drawn and the black has lifted.)
          await page.evaluate((n) => window.__frameRun(n), WALK);
          await page.waitForFunction(() => window.__frame().held && Number(getComputedStyle(document.querySelector(".town-fade")).opacity) < 0.02, null, { timeout: 10_000, polling: 30 });
          await page.waitForTimeout(120);
          await shot(page, `${name}.${size}.out.${engine}.png`);
          log.push({ name, size, engine, at, ms: Date.now() - t, floor: await page.evaluate(() => window.__towerFloor?.() ?? null), errors });
          console.log(`${name} ${size} ${engine}: ${Date.now() - t} ms${said(null)}`);
        } else {
          await run(page, STILL);
          await shot(page, `${name}.${size}.out.${engine}.png`);
          const zoomIn = page.getByRole("button", { name: "Zoom in" });
          let close = false;
          if (await zoomIn.isEnabled().catch(() => false)) {
            await zoomIn.click();
            await run(page, ZOOM);
            await shot(page, `${name}.${size}.close.${engine}.png`);
            close = true;
          }
          const p = await pen();
          const cam = await page.evaluate(() => window.__shopCam?.() ?? null);
          log.push({ name, size, engine, at, close, ms: Date.now() - t, pen: p, cam, floor: await page.evaluate(() => window.__towerFloor?.() ?? null), errors });
          console.log(`${name} ${size} ${engine}: ${Date.now() - t} ms${close ? ", close" : ""}${said(p)}`);
        }
      } catch (e) {
        if (e === RETRY && tries < 39) {
          await ctx.close();
          continue;
        }
        await page.screenshot({ path: join(out, `${name}.${size}.FAILED.${engine}.png`) }).catch(() => {});
        log.push({ name, size, engine, failed: String(e).slice(0, 400), errors });
        console.log(`${name} ${size} ${engine}: FAILED ${String(e).slice(0, 400)}`);
      }
      await ctx.close();
      break;
      }
    }
  }
}
await browser.close();
writeFileSync(join(out, `log-${sizes.join("+")}-${Date.now()}.json`), JSON.stringify(log, null, 1));
