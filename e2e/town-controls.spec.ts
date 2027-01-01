import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { devices, expect, type Page } from "@playwright/test";
import { BOSS_ROSTER, adminFirst } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asAdmin, test, lookDrag, townLetGo, townTap } from "./helpers.ts";

/** Every home in the street plan: an admin's town (this spec's) shows them all, so the minimap's portraits follow the plan, not a number to edit per new home. */
const PLAN_HOME_COUNT = (JSON.parse(readFileSync(new URL("../packages/app/src/town/street-plan.json", import.meta.url), "utf8")) as { lots: { kind: string }[] }).lots.filter((l) => l.kind === "home").length;

/**
 * The street town's controls and minimap (Nov 5; brief-street-controls-map.md, docs/decisions/2026-11-05-street-controls-map.md):
 * - hold to run: a press held still runs you the way your finger is from your pawn (up, down, left or right of the view), at once;
 *   moving the finger changes the way and never turns the camera; letting go stops you; a run into a home's door opens its card;
 * - locking a new view: a look round let go snaps to the nearest quarter (split at 45°, Nov 6: "about like 45 degrees"); a tap, a run or
 *   an arrow next makes it the base heading, which the arrows follow; a building's in and out resets it to north;
 * - the minimap: on by default, top right, your dot moving with you; its button hides it (remembered); a tap opens it large with the
 *   boss portraits, the Colosseum and the park; a tap closes it, and on a portrait walks you to that home (Nov 11), on the park's chessboard to the park (Nov 27); it never covers
 *   the arrows, the zoom pair or the chat.
 * Phone (touch, through the browser's touch events) and computer (the mouse's left button), on WebGL (the street town's only drawing).
 * `STILLS=docs/street-controls-map` writes the stills and GIFs.
 */
test.use({ actionTimeout: 15_000 });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

const STILLS = process.env.STILLS;
const canvas = (p: Page) => p.locator("canvas.town-canvas");
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];
type DBox = { x0: number; y0: number; x1: number; y1: number; fx: number; fy: number };
type Cam = { zoom: number; heading: number; headingBase: number; look: number; base: number; snapped: number | null; gesture: string; run: string | null; strip: string | null; you: DBox | null };
type Me = { c: number; r: number; moving: boolean };
type W = {
  __townWalk: (s: readonly [number, number]) => boolean;
  __townCam: () => Cam;
  __townYou: () => Me;
  __townAt: (k: string, id?: unknown) => { x: number; y: number } | null;
  __townBossBack: (id: string) => boolean;
};
const cam = (page: Page) => page.evaluate(() => (window as unknown as W).__townCam());
const me = (page: Page) => page.evaluate(() => (window as unknown as W).__townYou());
const settle = (page: Page) => expect.poll(async () => (await me(page)).moving, { timeout: 15_000 }).toBe(false);
const walkTo = async (page: Page, sq: readonly [number, number]) => {
  await page.evaluate((s) => (window as unknown as W).__townWalk(s), sq);
  await expect.poll(async () => (await you(page)).join(","), { message: `walked to ${sq}`, timeout: 60_000 }).toBe(sq.join(","));
  await settle(page);
};
async function open(page: Page) {
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
}
/**
 * Waits (each frame, not expect.poll's growing gaps: a run covers a square in about a tenth of a second) until your column (`axis` 0) or
 * row (1) is at least `n` squares from `from`'s. Its `drawnMs` are the page's drawn time, not the wall's: each gap between frames counts
 * for at most a second. (Dec 18, PR #1477's run: the phone page drew no frame for about 10 s just as the run began. Your square is
 * written in a drawn frame, so none showed it moving, and the first frame after put you 30 squares on, at the run's end ("no run 1 from
 * 36,28 (at 12,28)"). The game can't show a run while the device draws nothing, as with a power's beat: 2026-12-13-scene-stalls.md.)
 * They count from the frame that has the finger's press (Dec 29: under load the page got to a press up to 2.5 s after it was sent, and
 * a wait that ran out on main's run, 1e8c8f77, fits a longer one); until then only the test's own timeout does.
 */
const ranOn = (page: Page, from: readonly number[], axis: 0 | 1, n: number, drawnMs = 10_000) =>
  page.waitForFunction(
    ([f, a, k, ms]) => {
      const w = window as unknown as { __ranOn?: { at: number; drawn: number } };
      const now = performance.now();
      const t = (w.__ranOn ??= { at: now, drawn: 0 });
      if ((window as unknown as W).__townCam().gesture !== "idle") t.drawn += Math.min(now - t.at, 1000);
      t.at = now;
      const v = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!.dataset.you!.split(",").map(Number);
      const ran = Math.abs(v[a]! - f[a]!) >= k;
      if (ran || t.drawn > ms) delete w.__ranOn;
      if (!ran && t.drawn > ms) throw new Error(`not in ${Math.round(t.drawn)} ms of frames`);
      return ran;
    },
    [from, axis, n, drawnMs] as const,
    // (No wall-clock limit of its own: the test's timeout is the cap if the page never draws again.)
    { polling: "raf", timeout: 0 },
  ).catch(async (e) => {
    throw new Error(`no run ${n} from ${from} (at ${(await you(page)).join(",")}): ${String(e).split("\n")[0]}`);
  });
/**
 * Holds the town's frames (`__townHold`) as a run puts you `n` squares from `from`, until `townLetGo`: how far it goes before the finger lifts
 * doesn't depend on the test's round trips. Asked for before the press. (Jan 1, PR #2023's run: the finger lifted seconds late, and a run down
 * Seam Avenue went on 31 squares, to the sidewalk along the south row of buildings. Stopped right against a row behind it, the camera turns to face it.)
 */
const holdAt = (page: Page, from: readonly number[], axis: 0 | 1, n: number) =>
  page.evaluate(
    ([f, a, k]) => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
      const mo = new MutationObserver(() => {
        if (Math.abs(cv.dataset.you!.split(",").map(Number)[a]! - f[a]!) < k) return;
        mo.disconnect();
        (window as unknown as { __townHold: (on: boolean) => void }).__townHold(true);
      });
      mo.observe(cv, { attributes: true, attributeFilter: ["data-you"] });
    },
    [from, axis, n] as const,
  );
/** The way from a to b on the world's squares (east, north), the short way round east-west. */
const way = (a: readonly number[], b: readonly number[]) => [Math.sign(((b[0]! - a[0]! + 81) % 54) - 27), Math.sign(b[1]! - a[1]!)];
/**
 * Counts your travel square by square (every frame, from data-you): the squares east and north you've gone, signed, the world wrapping
 * east-west (54 wide). Not the difference of two ends: a run held on for a long wall time (the test's round trips under load let a few
 * seconds pass before the release) goes past half the world, and the short way round from start to end then reads the other way.
 */
const travelStart = (page: Page) =>
  page.evaluate(() => {
    const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
    const t = { on: true, x: 0, y: 0, c: -1, r: -1 };
    (window as unknown as { __travel: typeof t }).__travel = t;
    const f = () => {
      const [c, r] = cv.dataset.you!.split(",").map(Number) as [number, number];
      if (t.c >= 0) {
        t.x += ((c - t.c + 81) % 54) - 27;
        t.y += r - t.r;
      }
      t.c = c;
      t.r = r;
      if (t.on) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
const travelEnd = (page: Page) =>
  page.evaluate(() => {
    const t = (window as unknown as { __travel: { on: boolean; x: number; y: number } }).__travel;
    t.on = false;
    return [t.x, t.y];
  });

/** A finger: the phone's a touch (the browser's own touch events, as a phone sends them), the computer's the mouse's left button. */
async function finger(page: Page) {
  if (test.info().project.name === "phone") {
    const cdp = await page.context().newCDPSession(page);
    const pt = (x: number, y: number) => [{ x: Math.round(x), y: Math.round(y), radiusX: 4, radiusY: 4, force: 1, id: 1 }];
    return {
      down: (x: number, y: number) => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(x, y) }),
      move: (x: number, y: number) => cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(x, y) }),
      up: () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
    };
  }
  return {
    down: async (x: number, y: number) => {
      await page.mouse.move(x, y);
      await page.mouse.down({ button: "left" });
    },
    move: (x: number, y: number) => page.mouse.move(x, y),
    up: () => page.mouse.up({ button: "left" }),
  };
}
/** Your pawn's middle on the page (its body's, as the last frame drew it). */
async function pawn(page: Page) {
  const cv = (await canvas(page).boundingBox())!;
  const b = (await cam(page)).you!;
  return { x: cv.x + (b.x0 + b.x1) / 2, y: cv.y + (b.y0 + b.fy) / 2 };
}
const OFF: Record<string, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/**
 * Where to hold for a run `dir`: `px` that way from your pawn's middle where it stands still (`origin`, else where it's drawn now). The
 * run is steered from there (your pawn's rest spot on screen; running, the camera's follow lets it lead by up to about a square).
 */
async function holdPoint(page: Page, dir: string, px = 110, origin?: { x: number; y: number }) {
  const c = origin ?? (await pawn(page));
  return { x: c.x + OFF[dir]![0] * px, y: c.y + OFF[dir]![1] * px };
}
/** Records the camera's heading and look every frame from now, and your square that frame (read with `headings`). */
const watchHeadings = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __hs: [number, number, string][]; __townCam: () => Cam; __stop?: boolean };
    const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
    w.__hs = [];
    w.__stop = false;
    const f = () => {
      const c = w.__townCam();
      w.__hs.push([c.heading, c.look, cv.dataset.you!]);
      if (!w.__stop) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
const headings = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __hs: [number, number, string][]; __stop?: boolean };
    w.__stop = true;
    return w.__hs;
  });
/** A drag across the box from its middle, `share` of its width (negative: leftward), by the mouse, in steps. */
async function drag(page: Page, share: number) {
  // (The press and its first move together, so a slow frame can't make it a hold to run: helpers.ts lookDrag.)
  await lookDrag(page, (await canvas(page).boundingBox())!, share);
}
/** Taps square `sq` where it's drawn (a quick tap: a walk). */
async function tapSquare(page: Page, sq: readonly [number, number]) {
  // (The tap on the frame its point came from: `townTap`, Nov 14.)
  expect(await townTap(page, "tap-square", sq), `${sq} drawn`).toBe(true);
}
/**
 * A press of an arrow key: down, and let go as the step it took begins, so it's one square (a tap of an arrow walks one: Nov 17).
 * Answers the step (east, north), the short way round east-west.
 */
async function arrowStep(page: Page, key: string) {
  const from = await you(page);
  // (Let go in the page, the moment your square changes: data-you is written by the frame that began the step, and the key's release
  // lands before the next frame, which drops the square the held key queued. A release sent from here came about a second later on CI's
  // software WebGL (main, Dec 9): the held key ran 12 to 16 squares, once onto a home's strip on Fountain Street's north sidewalk, which
  // turns the camera to face the home, and the next arrow went by that.)
  await page.evaluate(
    ([f, code]) => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
      const w = window as unknown as { __arrowLetGo?: Promise<void> };
      w.__arrowLetGo = new Promise<void>((done) => {
        const mo = new MutationObserver(() => {
          if (cv.dataset.you === f) return;
          mo.disconnect();
          dispatchEvent(new KeyboardEvent("keyup", { key: code, code }));
          done();
        });
        mo.observe(cv, { attributes: true, attributeFilter: ["data-you"] });
      });
    },
    [from.join(","), key] as const,
  );
  await page.keyboard.down(key);
  await page.evaluate(() => Promise.race([(window as unknown as { __arrowLetGo: Promise<void> }).__arrowLetGo, new Promise((_, no) => setTimeout(() => no(new Error("no step in 5 s")), 5000))]));
  await page.keyboard.up(key);
  await settle(page);
  const to = await you(page);
  return [((to[0] - from[0] + 81) % 54) - 27, to[1] - from[1]];
}
type R = { x: number; y: number; width: number; height: number };
// (Null at once for something not on the page: a computer has no town bar since Nov 7.)
const rect = async (p: Page, sel: string) => ((await p.locator(sel).count()) ? (p.locator(sel).first().boundingBox() as Promise<R | null>) : null);
const meets = (a: R, b: R) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
/** The dot's middle on the page and its arrow's heading (-180 to 180), as last drawn on the small map (or the large one, `big`). (Dec 6,
 * round 3: drawn on the map's canvas, not an element; the town's hook.) */
async function dot(page: Page, big = false) {
  type D = { __townMapDot: (big: boolean) => { x: number; y: number; deg: number } | null };
  return (await page.evaluate((big) => (window as unknown as D).__townMapDot(big), big))!;
}

test(`hold to run: a press held still runs you each way the finger is from your pawn, at once; letting go stops you; the camera never turns`, async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const f = await finger(page);
  // Each from a square with a long street that way: Fountain Street east and west of the park (row 28; the park, columns 13 to 32, would step the zoom out mid-run), and Seam Avenue
  // (column 0, rows 4 to 38) north and south.
  const runs = [["right", [1, 0], [36, 28]], ["left", [-1, 0], [10, 28]], ["up", [0, 1], [0, 12]], ["down", [0, -1], [0, 34]]] as const;
  for (const [dir, w, start] of runs) {
    await walkTo(page, start);
    await page.waitForTimeout(300);
    await watchHeadings(page);
    const from = await you(page);
    const at = await holdPoint(page, dir);
    const t0 = Date.now();
    await travelStart(page);
    await holdAt(page, from, w[0] ? 0 : 1, 2);
    await f.down(at.x, at.y);
    await expect.poll(async () => (await cam(page)).run, { message: `${dir}: a run`, timeout: 3000 }).toBe(dir);
    // Running that way (setting off no later than a step after the hold time), two squares on.
    await ranOn(page, from, w[0] ? 0 : 1, 1);
    // (Wall time through the test's round trips: software WebGL's frames are several times slower here, not the hold time.)
    expect(Date.now() - t0, `${dir}: set off at once`).toBeLessThan(8000);
    await ranOn(page, from, w[0] ? 0 : 1, 2);
    await f.up();
    const at0 = await you(page);
    await townLetGo(page);
    await settle(page);
    const end = await you(page);
    const travel = await travelEnd(page);
    expect([Math.sign(travel[0]!), Math.sign(travel[1]!)], `${dir} runs you ${w} (travel ${travel}, from ${from}, to ${end})`).toEqual(w);
    expect(Math.abs(end[0] - at0[0]) + Math.abs(end[1] - at0[1]), `${dir}: stops at the next square`).toBeLessThanOrEqual(1);
    expect((await cam(page)).run, "nothing held after").toBeNull();
    const seen = await headings(page);
    // (The frames span the run: from the square it began on to the one it stopped on. How many a runner draws isn't counted, Dec 19.)
    expect([seen[0]?.[2], seen.at(-1)?.[2]], `${dir}: the frames span the run`).toEqual([from.join(","), end.join(",")]);
    expect([...new Set(seen.map(([h, l]) => `${h}/${l}`))], `${dir}: the camera never turned`).toEqual(["0/0"]);
  }
});

test(`a run steers: sliding the finger mid-run changes the way, and the camera doesn't turn`, async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  // (Fountain Street east of the park, from where it runs on round the world's east-west wrap to the park's west side: room to run
  // right while the test reads and slides, however slow the machine.)
  await walkTo(page, [36, 28]);
  const f = await finger(page);
  await watchHeadings(page);
  const start = await you(page);
  const rest = await pawn(page);
  const at = await holdPoint(page, "right", 110, rest);
  await f.down(at.x, at.y);
  await ranOn(page, start, 0, 1);
  // The finger slides round to above your pawn, in steps (a swipe that would turn the camera, were it not a run).
  const to = await holdPoint(page, "up", 110, rest);
  for (let i = 1; i <= 4; i++) await f.move(at.x + ((to.x - at.x) * i) / 4, at.y + ((to.y - at.y) * i) / 4);
  await expect.poll(async () => (await cam(page)).run, { timeout: 3000 }).toBe("up");
  await ranOn(page, start, 1, 1);
  await f.up();
  await settle(page);
  const c = await cam(page);
  expect([c.heading, c.look, c.base], "still north, no look round").toEqual([0, 0, 0]);
  expect([...new Set((await headings(page)).map(([h, l]) => `${h}/${l}`))], "the camera never turned").toEqual(["0/0"]);
});

test(`locking a new view: a drag let go near east snaps there; a tap locks it in and the up arrow goes east; about 54° left of east snaps to north, a tap locks it in; a building's in and out resets north`, async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  // (Fountain Street east of the park: room to walk and run east, round the world's wrap, before the park.)
  await walkTo(page, [38, 28]);
  // A bit past a quarter to the right (about 95°): let go, it eases to east exactly; snapped, not yet the base.
  await drag(page, 0.53);
  await expect.poll(async () => (await cam(page)).heading, { timeout: 3000 }).toBe(90);
  let c = await cam(page);
  expect([c.snapped, c.base], "snapped to east, the base still north").toEqual([90, 0]);
  // A tap (a walk): east becomes the base heading; the camera stays there through the walk.
  await watchHeadings(page);
  const here = await you(page);
  // (Two ahead and one to the right, the street's south lane: clear of the homes north of it, whose fronts stand over the street's
  // squares on screen as you face east.)
  await tapSquare(page, [here[0] + 2, here[1] - 1]);
  await expect.poll(async () => (await cam(page)).base, { timeout: 3000 }).toBe(90);
  await settle(page);
  expect(await you(page), "walked to the square tapped").toEqual([here[0] + 2, here[1] - 1]);
  expect([...new Set((await headings(page)).map(([h]) => Math.round(h!)))], "the camera stayed east").toEqual([90]);
  c = await cam(page);
  expect([c.heading, c.headingBase, c.look, c.snapped]).toEqual([90, 90, 0, null]);
  // The arrows follow it: up is east now, left north; and they never change it.
  expect(await arrowStep(page, "ArrowUp"), "up goes east").toEqual([1, 0]);
  expect(await arrowStep(page, "ArrowLeft"), "left goes north").toEqual([0, 1]);
  expect(await arrowStep(page, "ArrowRight"), "right goes south").toEqual([0, -1]);
  expect((await cam(page)).base, "the arrows never change it").toBe(90);
  // A hold to run goes through it too: the finger above your pawn runs you east. (From the street's middle: a held arrow on a slow
  // runner can take extra steps, onto a sidewalk with a lamp ahead.)
  await walkTo(page, [40, 28]);
  const f = await finger(page);
  const from = await you(page);
  const up = await holdPoint(page, "up");
  await f.down(up.x, up.y);
  await ranOn(page, from, 0, 1);
  await f.up();
  await settle(page);
  expect(way(from, await you(page)), "a run up goes east").toEqual([1, 0]);
  // About 54° left of east: let go, it snaps to north (the nearest quarter), eased there exactly; snapped, the base still east. (From
  // (6, 28), west of the park, the zoom at rest: a run on a slow WebGL runner can carry you into the park, whose step out glides the zoom,
  // and a tap point read during a glide is a square off by the time it lands.)
  await walkTo(page, [6, 28]);
  await expect.poll(async () => (await cam(page)).zoom, { timeout: 5000 }).toBe(2);
  await drag(page, -0.3);
  await expect.poll(async () => (await cam(page)).heading, { timeout: 3000 }).toBe(0);
  c = await cam(page);
  expect([c.snapped, c.base], "snapped to north, the base still east").toEqual([0, 90]);
  // (Two squares east on Fountain Street's middle row: all street, no lamps. Aiming two east of wherever you stood once landed on the
  // south sidewalk's lamp at (4, 26), after a held arrow's extra step put you on that sidewalk; a tap on a lamp's square walks you
  // beside it, to (3, 26).)
  // A tap (a walk) locks north in: the new base heading; the camera stays north through the walk.
  const sq2 = [8, 28] as const;
  await tapSquare(page, sq2);
  await expect.poll(async () => (await cam(page)).base, { timeout: 3000 }).toBe(0);
  await settle(page);
  expect(await you(page), "walked to the square tapped").toEqual([...sq2]);
  c = await cam(page);
  expect([c.heading, c.headingBase, c.snapped], "still north, nothing snapped").toEqual([0, 0, null]);
  // Puddles' Botanical Garden: its door's square is on its strip (the camera faces its front, north; the base stays north). A run
  // toward it opens its card, as the arrows do; in and out, the view is north again.
  await walkTo(page, [9, 16]);
  await expect.poll(async () => (await cam(page)).strip, { timeout: 5000 }).toBe("gardener");
  await expect.poll(async () => (await cam(page)).heading, { timeout: 3000 }).toBe(0);
  expect((await cam(page)).base, "a strip leaves the base alone").toBe(0);
  const card = page.getByRole("dialog", { name: "Puddles' Botanical Garden", exact: true });
  const toward = await holdPoint(page, "up");
  await f.down(toward.x, toward.y);
  await expect(card, "a run into its door opens its card").toBeVisible({ timeout: 5000 });
  await f.up();
  expect(await you(page), "you didn't walk into it").toEqual([9, 16]);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // (Back once the room has finished coming in: a press during the zoom in isn't taken. A computer has no Back since Nov 7, its tools in
  // the right column: out by the room's door, its card's Go out.)
  await expect(async () => {
    if (test.info().project.name === "phone") await page.getByRole("button", { name: "Back", exact: true }).click();
    else {
      const door = await page.evaluate(() => (window as unknown as { __shopAt?: (k: string) => { x: number; y: number } | null }).__shopAt?.("door") ?? null);
      const cv = (await room(page).boundingBox())!;
      if (door) await page.mouse.click(cv.x + door.x, cv.y + door.y);
      await page.getByRole("dialog", { name: "Door" }).getByRole("button", { name: "Go out" }).click({ timeout: 3000 });
    }
    await expect(room(page)).toHaveCount(0, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect.poll(async () => (await cam(page)).base, { timeout: 5000 }).toBe(0);
  // Off the strip: north (not east).
  expect(await arrowStep(page, "ArrowDown"), "down goes south").toEqual([0, -1]);
  await expect.poll(async () => (await cam(page)).heading, { timeout: 3000 }).toBe(0);
  expect((await cam(page)).base).toBe(0);
});

test("the minimap: on by default at the top right, your dot moving with you and its arrow the camera's way; the button hides it (remembered); a tap opens it large with the boss portraits, a tap closes it", async ({ page }) => {
  test.setTimeout(270_000);
  await open(page);
  const small = page.locator(".tm-small");
  await expect(small).toBeVisible();
  const box = (await rect(page, ".town-box"))!;
  const m = (await small.boundingBox())!;
  expect(m.x + m.width, "at the right").toBeGreaterThan(box.x + box.width - 20);
  expect(m.y, "at the top").toBeLessThan(box.y + 20);
  const share = m.width / box.width;
  if (test.info().project.name === "phone") expect(Math.abs(share - 0.26), `about 26% of the width (${share.toFixed(3)})`).toBeLessThan(0.02);
  else expect(share, "smaller on a computer").toBeLessThan(0.16);
  expect(Number(await small.evaluate((el) => getComputedStyle(el).opacity)), "partly see-through").toBeCloseTo(0.7, 2);
  // The dot: where the plan's square is (54 columns across the map's width), moving as you walk.
  // (West of the park, outside the squares the town's bots stand on, world.ts freeSpot (columns 14 to 29, rows 21 to 34): a bot standing
  // on the square an arrow steps to takes it, and the step waits for as long as it stands there: main 025406c, Nov 25.)
  await walkTo(page, [2, 28]);
  await page.waitForTimeout(200);
  const s = (await small.locator("canvas").boundingBox())!.width / 54;
  const d0 = await dot(page);
  const cv0 = (await small.locator("canvas").boundingBox())!;
  expect(Math.abs(d0.x - (cv0.x + 2.5 * s)), "your column").toBeLessThan(1.5);
  expect(d0.deg, "the arrow north").toBe(0);
  await walkTo(page, [8, 28]);
  await page.waitForTimeout(200);
  const d1 = await dot(page);
  expect(Math.abs(d1.x - d0.x - 6 * s), "six squares east").toBeLessThan(1.5);
  expect(Math.abs(d1.y - d0.y), "the same row").toBeLessThan(0.6);
  // (Row 23 is walled from column 3 east: the row's west end, five squares south of row 28.)
  await walkTo(page, [1, 23]);
  await page.waitForTimeout(200);
  expect(Math.abs((await dot(page)).y - d1.y - 5 * s), "five squares south: down the map").toBeLessThan(1.5);
  // The arrow turns with the camera: a look round a quarter to the right points it east.
  await drag(page, 0.5);
  await expect.poll(async () => (await dot(page)).deg, { timeout: 3000 }).toBe(90);
  // (Snapped to east: an arrow's step locks it in, the base east, and that step goes east: up is east now.)
  expect(await arrowStep(page, "ArrowUp"), "up goes east").toEqual([1, 0]);
  await expect.poll(async () => (await dot(page)).deg, { timeout: 3000 }).toBe(90);
  expect((await cam(page)).base, "the arrow locked east in").toBe(90);

  // Town settings' switch: off hides it (and its box goes, so the chips may use the corner), remembered on this device; on brings it back.
  const turn = async (from: boolean) => {
    await page.getByRole("button", { name: "Town settings", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Town settings" });
    const map = sheet.getByRole("switch", { name: "Map" });
    await expect(map).toBeChecked({ checked: from });
    await map.click();
    await expect(map).toBeChecked({ checked: !from });
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toHaveCount(0);
  };
  await turn(true);
  await expect(small).toHaveCount(0);
  // (Nov 25, round 2: the reload is a repeat visit, its pictures from whole pages, each empty until something reads it. Since Nov 28
  // every visit's are: the build's baked files, town/baked.ts.)
  type Kept = { __townPaint: () => { pictures: { baked: boolean } } };
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  expect(await page.evaluate(() => (window as unknown as Kept).__townPaint().pictures.baked), "a repeat visit: its pictures from the baked files' pages").toBe(true);
  await expect(small, "still off after a reload").toHaveCount(0);
  // The chips' faces drawn on it: each shown chip's face has pixels (a 2D draw from a kept picture cuts it first). (Dec 6, round 3: the
  // chips are drawn on the overlay's canvas from each place's face canvas; the town's hook reads each face.)
  type Shown = { __townChips: () => { shown: { drawn: boolean }[] } };
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const shown = (window as unknown as Shown).__townChips().shown;
          return `${shown.filter((c) => c.drawn).length} of ${shown.length}`;
        }),
      { timeout: 5000, message: "every chip shown has its face drawn" },
    )
    .toMatch(/^([1-9]\d*) of \1$/);
  await turn(false);
  await expect(small).toBeVisible();

  // A tap opens it large in the middle: the whole town, every boss home with its portrait, the Colosseum and the park, each with its name.
  const at = await you(page);
  await small.click();
  const big = page.getByRole("dialog", { name: "Map of the town" });
  await expect(big).toBeVisible();
  const bb = (await page.locator(".tm-big").boundingBox())!;
  const tb = (await rect(page, ".town-box"))!;
  expect(Math.abs(bb.x + bb.width / 2 - (tb.x + tb.width / 2)), "in the middle across").toBeLessThan(2);
  expect(Math.abs(bb.y + bb.height / 2 - (tb.y + tb.height / 2)), "in the middle down").toBeLessThan(2);
  const faces = page.locator(".tm-face");
  await expect(faces).toHaveCount(PLAN_HOME_COUNT);
  const ids = await faces.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.home));
  expect(new Set(ids).size).toBe(PLAN_HOME_COUNT);
  // (Each portrait drawn: some of its pixels not blank.)
  const drawn = await faces.evaluateAll((els) =>
    els.filter((e) => {
      const c = e.querySelector("canvas")!;
      const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) return true;
      return false;
    }).length,
  );
  expect(drawn, "every portrait drawn").toBe(PLAN_HOME_COUNT);
  await expect(page.locator(".tm-big [data-icon=park]")).toHaveCount(1);
  await expect(page.locator(".tm-big [data-icon=colosseum]")).toHaveCount(1);
  await expect(page.locator(".tm-big .tm-you")).toHaveCount(1);
  for (const [id, name] of [["park", "The park"], ["colosseum", "Colosseum"], ["shop", "Shop"]]) await expect(page.locator(`.tm-name[data-name=${id}]`), "its name").toHaveText(name!);
  // A tap on it closes it, and walks you nowhere.
  await page.locator(".tm-big").click();
  await expect(big).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await you(page)).toEqual(at);
  await expect(small, "back to its small size").toBeVisible();
  // A tap outside it closes it too (over the arrows' corner as well: nothing pressed there).
  await small.click();
  await expect(big).toBeVisible();
  await page.mouse.click(tb.x + 6, tb.y + tb.height - 6);
  await expect(big).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await you(page)).toEqual(at);

  // (Eric, Nov 11.) A tap on a boss's portrait closes it and walks you to that home: you end by it, where a tap on it takes you.
  await small.click();
  await expect(big).toBeVisible();
  const sq = (await page.locator(".tm-big > canvas:not(.tm-you)").boundingBox())!.width / 54;
  const me0 = await dot(page, true);
  // (The nearest portrait at least 5 squares away, and where its home is, in squares, from your dot.)
  const pick = await faces.evaluateAll(
    (els, [x, y, s]) =>
      els
        .map((e) => {
          const r = e.getBoundingClientRect();
          return { id: (e as HTMLElement).dataset.home!, x: r.left + r.width / 2, y: r.top + r.height / 2, dc: (r.left + r.width / 2 - x!) / s!, dr: -(r.top + r.height / 2 - y!) / s! };
        })
        .filter((f) => Math.hypot(f.dc, f.dr) >= 5)
        .sort((a, b) => Math.hypot(a.dc, a.dr) - Math.hypot(b.dc, b.dr))[0]!,
    [me0.x, me0.y, sq],
  );
  const from = await you(page);
  const home = [Math.round(from[0] + pick.dc), Math.round(from[1] + pick.dr)];
  if (STILLS) await page.screenshot({ path: `${STILLS}/map-walk-1-tap-${test.info().project.name}.png` });
  await page.mouse.click(pick.x, pick.y);
  await expect(big, "the map closes").toHaveCount(0);
  await expect.poll(async () => (await me(page)).moving, { message: "you set off", timeout: 3000 }).toBe(true);
  await settle(page);
  const end = await you(page);
  const off = (a: number, b: number) => Math.abs((((a - b) % 54) + 81) % 54 - 27);
  expect(off(end[0], home[0]!), `by ${pick.id} across (${end} vs ${home})`).toBeLessThanOrEqual(3);
  expect(off(end[1], home[1]!), `by ${pick.id} along (${end} vs ${home})`).toBeLessThanOrEqual(3);
  if (STILLS) await page.screenshot({ path: `${STILLS}/map-walk-2-arrived-${test.info().project.name}.png` });

  // (Eric, Nov 27.) The park is a small chessboard, and a tap on it closes the map and walks you to the park's middle.
  await small.click();
  await expect(big).toBeVisible();
  if (STILLS) await page.screenshot({ path: `${STILLS}/map-open-${test.info().project.name}.png` });
  const meP = await dot(page, true);
  const pk = (await page.locator(".tm-big [data-icon=park]").boundingBox())!;
  const pkx = pk.x + pk.width / 2;
  const pky = pk.y + pk.height / 2;
  const fromP = await you(page);
  const parkSq = [Math.round(fromP[0] + (pkx - meP.x) / sq), Math.round(fromP[1] - (pky - meP.y) / sq)];
  await page.mouse.click(pkx, pky);
  await expect(big, "the map closes").toHaveCount(0);
  await settle(page);
  const inPark = await you(page);
  expect(off(inPark[0], parkSq[0]!), `in the park across (${inPark} vs ${parkSq})`).toBeLessThanOrEqual(3);
  expect(off(inPark[1], parkSq[1]!), `in the park along (${inPark} vs ${parkSq})`).toBeLessThanOrEqual(3);
});

/**
 * (Eric, Dec 29, his approved picture.) Every face and door on the large map has its name on a plate. An admin's town is the fullest one
 * (every home), so the plates are measured there, in each language at every key size; a player's names no boss who isn't out yet.
 */
test("the large map's names: a plate each, none over a face, another plate or the map's edge, at every key size in six languages; a player's town names no boss who isn't out @phone-only", async ({ browser }) => {
  test.setTimeout(420_000);
  type Names = { names: Record<string, string>; bad: string[] };
  const read = (page: Page) =>
    page.evaluate((): Names => {
      const rect = (e: Element) => e.getBoundingClientRect();
      const map = rect(document.querySelector(".tm-big > canvas")!);
      const plates = [...document.querySelectorAll<HTMLElement>(".tm-name")];
      const marks = [...document.querySelectorAll<HTMLElement>(".tm-face, .tm-icon")];
      const idOf = (m: HTMLElement) => m.dataset.home ?? m.dataset.icon!;
      const bad: string[] = [];
      for (const m of marks) if (!plates.some((p) => p.dataset.name === idOf(m))) bad.push(`${idOf(m)} has no name`);
      for (const [i, p] of plates.entries()) {
        const a = rect(p);
        const id = p.dataset.name!;
        if (a.left < map.left || a.right > map.right || a.top < map.top || a.bottom > map.bottom) bad.push(`${id} past the edge`);
        for (const line of p.children) if (line.scrollWidth > p.clientWidth) bad.push(`${id}'s words past its plate`);
        for (const q of plates.slice(i + 1)) {
          const b = rect(q);
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push(`${id} over ${q.dataset.name}`);
        }
        // (A mark is a circle in a 2 px ring: the picture inside the ring is what a plate keeps off.)
        for (const m of marks) {
          const c = rect(m);
          const [x, y] = [c.left + c.width / 2, c.top + c.height / 2];
          if (Math.hypot(x - Math.max(a.left, Math.min(a.right, x)), y - Math.max(a.top, Math.min(a.bottom, y))) < c.width / 2 - 2) bad.push(`${id} over ${idOf(m)}'s picture`);
        }
      }
      return { names: Object.fromEntries(plates.map((p) => [p.dataset.name!, p.innerText.replace(/\s+/g, " ").trim()])), bad };
    });
  const openMap = async (lang: string, admin: boolean) => {
    const ctx = await browser.newContext({ viewport: { width: KEY_SIZES[0]!.width, height: KEY_SIZES[0]!.height } });
    const page = await ctx.newPage();
    if (admin) await asAdmin(page);
    await page.goto(`/town?sky=day&lang=${lang}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    await page.locator(".tm-small").click();
    await expect(page.locator(".tm-big")).toBeVisible();
    return page;
  };
  for (const lang of ["en", "es", "pt-BR", "fr", "de", "ru"]) {
    const page = await openMap(lang, true);
    for (const { name, width, height } of KEY_SIZES) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const { names, bad } = await read(page);
      expect(bad, `${lang}, ${name}`).toEqual([]);
      expect(names, `${lang}, ${name}: a boss's name stays English`).toMatchObject({ hopper: "Chub & Chirp", clown: "Boingo" });
    }
    await page.context().close();
  }
  const page = await openMap("en", false);
  const { names } = await read(page);
  expect(names).toMatchObject({ recluse: "The Walk-up", tower: "Battle Tower" });
  const closed = BOSS_ROSTER.filter((b) => adminFirst(b) || b.adminOnly).map((b) => b.name);
  expect(Object.values(names).filter((n) => closed.includes(n)), "no name of a boss who isn't out").toEqual([]);
  await page.context().close();
});

/**
 * The town audit's S5 and S6 (Dec 4, docs/decisions/2026-12-04-town-controls.md): the zoom pair is − and + over five steps, each greyed
 * (disabled) at its end; a touch screen's controls are 44 px, a mouse's 27; a pinch steps the zoom through the same steps. And S7: a
 * first-time hint in a white bubble over your pawn (Eric: "the white's the way to go"), gone at your first walk and for good.
 */
test("the zoom pair greys at each end, a phone's controls are 44 px, a pinch steps the zoom, and the first-time hint goes at your first walk (Dec 4): − and + both live at the opening step; − greyed at the farthest, + at the closest; two fingers closing step out and spreading step in, and neither walks you; \"Tap where you want to go.\" over your pawn until you walk, never again on this device", async ({ page }) => {
  const phone = test.info().project.name === "phone";
  await open(page);
  await page.waitForTimeout(800); // (the first walk settles)
  const out = page.getByRole("button", { name: "Zoom out" });
  const zin = page.getByRole("button", { name: "Zoom in" });
  const step = (n: number, message: string) => expect.poll(async () => (await cam(page)).zoom, { message, timeout: 5000 }).toBe(n);
  await step(2, "opens at the third of five steps");
  // The first-time hint: one sentence over your pawn's head, centered on it, and a tap goes through it.
  const hint = page.locator(".town-hint");
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText(phone ? "Tap where you want to go." : "Click where you want to go.");
  const hb = (await rect(page, ".town-hint"))!;
  const cvb = (await rect(page, "canvas.town-canvas"))!;
  const pawn = (await cam(page)).you!;
  expect(Math.abs(hb.x + hb.width / 2 - (cvb.x + pawn.fx)), "centered over your pawn").toBeLessThanOrEqual(1.5);
  expect(hb.y + hb.height, "above your pawn").toBeLessThan(cvb.y + pawn.y0);
  expect(await hint.evaluate((el) => getComputedStyle(el).pointerEvents), "a tap goes through it").toBe("none");
  await expect(out, "− live at the opening step").toBeEnabled();
  await expect(zin, "+ live at the opening step").toBeEnabled();

  // Tap size: a finger's 44 px on a touch screen, 27 px for a mouse; the same row and corner either way (e2e/town.spec.ts).
  const least = phone ? 44 : 27;
  for (const sel of [".town-key-up", ".town-key-left", ".town-key-down", ".town-key-right", ".town-zoom button:first-child", ".town-zoom button:last-child", ".town-recenter"]) {
    const b = (await rect(page, sel))!;
    expect(Math.min(b.width, b.height), `${sel} is at least ${least} px`).toBeGreaterThanOrEqual(least - 0.5);
    expect(Math.max(b.width, b.height), `${sel} is no more than a few px over`).toBeLessThanOrEqual(least + 3);
  }

  // Out to the farthest step: − greys there and a press does nothing; + stays live.
  for (let k = 0; k < 2; k++) await out.click();
  await step(4, "the farthest step");
  await expect(out, "− greyed at the farthest step").toBeDisabled();
  await expect(zin).toBeEnabled();
  await out.click({ force: true });
  await page.waitForTimeout(500);
  expect((await cam(page)).zoom, "a press on the greyed − does nothing").toBe(4);
  // In to the closest: + greys there; − is live again.
  for (let k = 0; k < 4; k++) await zin.click();
  await step(0, "the closest step");
  await expect(zin, "+ greyed at the closest step").toBeDisabled();
  await expect(out).toBeEnabled();
  await expect(hint, "zooming is not a walk: the hint is still there").toBeVisible();
  if (phone) await pinches();
  // Your first walk takes the hint away, and it doesn't come back on this device.
  await expect(hint, "still there after the pinches").toBeVisible();
  // (A walk toward 22,27, two squares from where you start: a bot standing there or on its way sends you to the free square beside it
  // (world.ts destFor), so the walk is waited for wherever it ends. Dec 4, main 93676b24: you stopped at 22,26 and the exact square was
  // waited for.)
  const from = await you(page);
  expect(await page.evaluate((s) => (window as unknown as W).__townWalk(s), [22, 27] as const), "a walk starts").toBe(true);
  await expect.poll(async () => (await you(page)).join(","), { message: "you walked", timeout: 60_000 }).not.toBe(from.join(","));
  await settle(page);
  await expect(hint, "gone at your first walk").toBeHidden();
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".town-hint"), "never again on this device").toHaveCount(0);

  async function pinches() {

  // A pinch (real touches, two fingers down together): closing them by the ratio (1.5) is one step out; spreading them by four times is
  // three steps' worth, but only as far as the closest. Neither finger walks you or turns the view, and the page itself never zooms.
  const cv = (await rect(page, "canvas.town-canvas"))!;
  const cx = cv.x + cv.width / 2;
  const y = cv.y + cv.height * 0.45;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", d?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: d === undefined ? [] : [{ x: cx - d / 2, y, id: 1 }, { x: cx + d / 2, y, id: 2 }] });
  const pinch = async (from: number, to: number) => {
    await touch("touchStart", from);
    for (let i = 1; i <= 10; i++) {
      await touch("touchMove", from + ((to - from) * i) / 10);
      await page.waitForTimeout(16);
    }
    await touch("touchEnd");
  };
  const at = await you(page);
  await pinch(200, 120);
  await step(1, "closing the fingers steps out once");
  await expect(zin, "+ live again").toBeEnabled();
  await pinch(60, 240);
  await step(0, "spreading them steps in, no further than the closest");
  await expect(zin).toBeDisabled();
  await pinch(240, 60);
  await step(3, "a long pinch goes on stepping: three steps out");
  // A pinch on a busy page (Dec 5, a flake on CI): the page handles the first finger late (its touch stamped 400 ms before) and runs a
  // frame before it handles the second, stamped 5 ms after the first. It's still one pinch, and the first finger never runs you.
  const t = Date.now() / 1000 - 0.4;
  const a = { x: cx - 50, y, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a], timestamp: t });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a, { x: cx + 50, y, id: 2 }], timestamp: t + 0.005 });
  await touch("touchEnd");
  await page.waitForTimeout(600);
  expect(await you(page), "no finger of a pinch walks you").toEqual(at);
  const c = await cam(page);
  expect([c.look, c.gesture, c.run], "nor turns the view, nor runs").toEqual([0, "idle", null]);
  expect(await page.evaluate(() => window.visualViewport!.scale), "the page itself never zooms").toBe(1);
  }
});

test("the minimap never covers the arrows, the zoom pair, the focus button or the chat, at every phone size and on computers", async ({ browser }) => {
  test.setTimeout(400_000);
  const phone = test.info().project.name === "phone";
  const sizes: [number, number][] = phone ? [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [768, 1024], [1024, 768]] : [[1280, 800], [1440, 900], [1920, 1080], [1024, 700]];
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext(phone ? { ...devices["iPhone 13"], viewport: { width: w, height: h } } : { viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await open(page);
    await page.waitForTimeout(500);
    const m = (await rect(page, ".tm-small"))!;
    const box = (await rect(page, ".town-box"))!;
    expect(m, `${w}×${h}: shows`).not.toBeNull();
    expect(m.x >= box.x && m.y >= box.y && m.x + m.width <= box.x + box.width && m.y + m.height <= box.y + box.height, `${w}×${h}: inside the world's box`).toBe(true);
    for (const sel of [".town-keys", ".town-zoom", ".town-recenter", ".town-chat", ".town-bar"]) {
      const o = await rect(page, sel);
      if (o) expect(meets(m, o), `${w}×${h}: clear of ${sel}`).toBe(false);
    }
    await ctx.close();
  }
});

/** The stills and GIFs (brief: the minimap small and large, phone and computer; hold to run with a mid-run turn; the look round, snap and lock). */
test("stills and GIFs: the controls and the minimap", async ({ page }) => {
  test.skip(!STILLS, "stills only (STILLS=docs/street-controls-map)");
  test.setTimeout(600_000);
  mkdirSync(STILLS!, { recursive: true });
  const project = test.info().project.name;
  await open(page);
  await walkTo(page, [10, 28]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${STILLS}/1-minimap-small-${project}.png` });
  await page.locator(".tm-small").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${STILLS}/2-minimap-large-${project}.png` });
  await page.locator(".tm-big").click();
  // The park from the opening step (the third, Nov 5): its step out is the overview; you and every figure on screen.
  await walkTo(page, [16, 28]);
  await expect.poll(async () => (await cam(page)).zoom, { timeout: 5000 }).toBe(3);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${STILLS}/5-park-step-out-${project}.png` });
  if (project !== "phone") return;
  /** Frames every ~100 ms while `act` runs, made into a GIF. */
  const gif = async (name: string, act: () => Promise<void>) => {
    const dir = `${STILLS}/.frames-${name}`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let n = 0;
    let on = true;
    const grab = (async () => {
      while (on) {
        await page.screenshot({ path: `${dir}/${String(n++).padStart(4, "0")}.png`, scale: "css" });
        await page.waitForTimeout(60);
      }
    })();
    await act();
    on = false;
    await grab;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "8", "-i", `${dir}/%04d.png`, "-vf", "scale=300:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer", `${STILLS}/${name}.gif`]);
    rmSync(dir, { recursive: true, force: true });
  };
  const f = await finger(page);
  await walkTo(page, [36, 28]);
  await page.waitForTimeout(800);
  await gif("3-hold-to-run-turn-phone", async () => {
    await page.waitForTimeout(400);
    const rest = await pawn(page);
    const at = await holdPoint(page, "right", 110, rest);
    await f.down(at.x, at.y);
    await page.waitForTimeout(1600);
    const to = await holdPoint(page, "up", 110, rest);
    for (let i = 1; i <= 6; i++) await f.move(at.x + ((to.x - at.x) * i) / 6, at.y + ((to.y - at.y) * i) / 6);
    await page.waitForTimeout(900);
    await f.up();
    await page.waitForTimeout(800);
  });
  await walkTo(page, [38, 28]);
  await page.waitForTimeout(800);
  await gif("4-look-snap-lock-phone", async () => {
    await page.waitForTimeout(400);
    await lookDrag(page, (await canvas(page).boundingBox())!, 0.54, 14, 0.35, 40);
    await page.waitForTimeout(700);
    const here = await you(page);
    await tapSquare(page, [here[0] + 2, here[1]]);
    await page.waitForTimeout(1200);
    await page.keyboard.down("ArrowUp");
    await page.waitForTimeout(900);
    await page.keyboard.up("ArrowUp");
    await page.waitForTimeout(800);
  });
});
