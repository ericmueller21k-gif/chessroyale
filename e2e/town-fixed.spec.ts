import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, test, lookDrag, townTap } from "./helpers.ts";
import { figureArt } from "../packages/app/src/town/pictures.ts";
import { rampOf } from "../packages/app/src/town/kit/bake.ts";

/**
 * The street town, round 5 (Nov 5; brief-town-fixed-cam.md): one fixed view. The camera faces north whatever you press (Eric: "There
 * should be one view point no matter what, always"), but on a boss home's front strip, where it faces the home's front; a drag looks round
 * about your pawn, and your first step eases it back; the Colosseum against the back wall, gates and a grove beside it that you can't
 * walk into. Phone and computer, on WebGL (the street town's only drawing, Nov 6). `STILLS=docs/street-town-fixed` writes the stills.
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
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];
type Fig = { name: string; x0: number; y0: number; x1: number; y1: number; fy: number; alpha: number; see: number; fx: number; flip: boolean };
type Box = { id: string; kind: string; facing: string; front: boolean; facesYou: boolean; x: number; y: number; foot: number[] | null };
type Cam = { heading: number; headingTo: number; headingBase: number; look: number; snapped: number | null; strip: string | null; figures: Fig[]; boxes: Box[] };
type Me = { c: number; r: number; facing: number; view: number; moving: boolean; way: [number, number] };
type W = {
  __townWalk: (s: readonly [number, number]) => boolean;
  __townCam: () => Cam;
  __townYou: () => Me;
  __townAt: (k: string, id?: unknown) => { x: number; y: number } | null;
  __townHeading: (h: number | null) => void;
  __townBossBack: (id: string) => boolean;
  __townGlide: (to: string | readonly [number, number]) => void;
};
const cam = (page: Page) => page.evaluate(() => (window as unknown as W).__townCam());
const me = (page: Page) => page.evaluate(() => (window as unknown as W).__townYou());
const walkTo = async (page: Page, sq: readonly [number, number]) => {
  await page.evaluate((s) => (window as unknown as W).__townWalk(s), sq);
  await expect.poll(async () => (await you(page)).join(","), { message: `walked to ${sq}`, timeout: 60_000 }).toBe(sq.join(","));
  await expect.poll(async () => (await me(page)).moving, { timeout: 5000 }).toBe(false);
};
/** The street town, an admin's, open (drawn with WebGL: its only drawing). */
async function open(page: Page, sky = "day") {
  await asAdmin(page);
  await page.goto(`/town?sky=${sky}`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
}
/**
 * Every figure drawn whole inside the world's box (Eric, Nov 4), its foot on screen; a faded one may be off. (A bot walking past the
 * box's edge fades as it goes: whole on screen once it has, within a moment. Main run 43284874552: Pin Pete mid-fade, 2.6 px past.)
 */
async function figuresOnScreen(page: Page, what: string) {
  const cv = (await canvas(page).boundingBox())!;
  await expect(async () => {
    const c = await cam(page);
    expect(c.figures.length, `${what}: figures drawn`).toBeGreaterThan(0);
    for (const f of c.figures) {
      if (f.alpha < 0.5) continue;
      expect(f.x0, `${what}: ${f.name} not cut off on the left`).toBeGreaterThanOrEqual(-1);
      expect(f.x1, `${what}: ${f.name} not cut off on the right`).toBeLessThanOrEqual(cv.width + 1);
      expect(f.y0, `${what}: ${f.name} not cut off at the top`).toBeGreaterThanOrEqual(-1);
      expect(f.fy, `${what}: ${f.name}'s foot on screen`).toBeLessThanOrEqual(cv.height + 1);
    }
  }).toPass({ timeout: 3000 });
}
/** The boxes drawn past the back line (y 43.5): none but the Colosseum's ring and the back wall standing on it (the north edge round). */
const beyond = (boxes: Box[]) => boxes.filter((b) => b.y > 43.5 + 1e-6 && b.kind !== "ring").map((b) => `${b.kind} ${b.id} ${b.x.toFixed(1)},${b.y.toFixed(1)}`);
/** Records the camera's heading every frame from now, and your square that frame (read with `headings`). */
const watchHeadings = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __headings: [number, string][]; __townCam: () => Cam; __stop?: boolean };
    const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
    w.__headings = [];
    w.__stop = false;
    const look = () => {
      w.__headings.push([w.__townCam().heading, cv.dataset.you!]);
      if (!w.__stop) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const headings = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __headings: [number, string][]; __stop?: boolean };
    w.__stop = true;
    return w.__headings;
  });
/**
 * Presses an arrow key and lets go on the frame your first step begins (in the page, so a busy machine's latency adds no steps; a
 * step or two); answers where you ended up.
 */
async function arrowStep(page: Page, key: string) {
  const moved = await page.evaluate(
    (code) =>
      new Promise<boolean>((done) => {
        const w = window as unknown as W;
        const at = (y: Me) => `${y.c},${y.r}`;
        const from = at(w.__townYou());
        const t0 = performance.now();
        window.dispatchEvent(new KeyboardEvent("keydown", { key: code, code, bubbles: true }));
        const f = () => {
          const left = at(w.__townYou()) !== from;
          if (left || performance.now() - t0 > 5000) {
            window.dispatchEvent(new KeyboardEvent("keyup", { key: code, code, bubbles: true }));
            done(left);
          } else requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      }),
    key,
  );
  expect(moved, `${key} walks you`).toBe(true);
  await expect.poll(async () => (await me(page)).moving, { timeout: 5000 }).toBe(false);
  return you(page);
}
/** The way from a to b on the world's squares (east, north), the short way round east-west. */
const way = (a: readonly number[], b: readonly number[]) => [Math.sign(((b[0]! - a[0]! + 81) % 54) - 27), Math.sign(b[1]! - a[1]!)];
/** A drag across the box from its middle, `share` of its width (negative: leftward), by the mouse, in steps. */
async function drag(page: Page, share: number) {
  // (The press and its first move together, so a slow frame can't make it a hold to run: helpers.ts lookDrag.)
  await lookDrag(page, (await canvas(page).boundingBox())!, share);
}

test(`one fixed view: the arrows walk all four ways and the camera never turns; a home's strip; step off`, async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  // On Fountain Street, clear of the homes' strips.
  await walkTo(page, [8, 28]);
  expect((await cam(page)).heading).toBe(0);
  await watchHeadings(page);
  const start = await you(page);
  let end = start;
  // Right, up, left, down: each its screen direction (east, north, west, south). (A held key may take a second step before it's let
  // go: in this order you stay on the street's board, rows 27 to 30, clear of the sidewalks' lamps.)
  for (const [key, w] of [["ArrowRight", [1, 0]], ["ArrowUp", [0, 1]], ["ArrowLeft", [-1, 0]], ["ArrowDown", [0, -1]]] as const) {
    const from = await you(page);
    const to = (end = await arrowStep(page, key));
    expect(way(from, to), key).toEqual(w);
  }
  const seen = await headings(page);
  // (The frames span the four steps: from the square they began on to the one they ended on. How many a runner draws isn't counted, Dec 19.)
  expect([seen[0]?.[1], seen.at(-1)?.[1]], "the frames span the steps").toEqual([start.join(","), end.join(",")]);
  expect([...new Set(seen.map(([h]) => h))], "the camera never turned").toEqual([0]);
  await figuresOnScreen(page, "after the arrows");
  // A tap on Timber's Lumber Lodge's front strip (a square of it beside its door): you walk there and the camera faces the home's
  // front (it faces south: north, head on); the arrow toward it (up) opens its card; down steps you off the strip.
  // (Its door square, (5, 31): Timber wanders his strip, so he's held at his rest square first, clear of it.)
  await expect.poll(() => page.evaluate(() => (window as unknown as { __townBossBack: (id: string) => boolean }).__townBossBack("timber")), { timeout: 30_000 }).toBe(true);
  await walkTo(page, [5, 29]);
  // (A tap on its door square, or the next of its squares drawn clear; up to three tries, as someone passing can take the tap.)
  for (let tries = 0; tries < 3 && (await cam(page)).strip !== "timber"; tries++) {
    if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
    // (The tap on the frame its point came from: `townTap`, Nov 14.)
    let tapped = false;
    for (const sq of [[5, 31], [6, 31], [4, 31]] as const) if ((tapped = await townTap(page, "tap-square", sq))) break;
    expect(tapped, "a square of the strip drawn").toBe(true);
    await page.waitForTimeout(300);
    await expect.poll(async () => (await me(page)).moving, { timeout: 15_000 }).toBe(false);
  }
  expect((await you(page))[1], "on the strip's row").toBe(31);
  await expect.poll(async () => (await me(page)).moving, { timeout: 15_000 }).toBe(false);
  await expect.poll(async () => (await cam(page)).strip, { timeout: 5000 }).toBe("timber");
  expect((await cam(page)).headingBase).toBe(0);
  expect((await cam(page)).heading).toBe(0);
  const card = page.getByRole("dialog", { name: "Timber's Lumber Lodge", exact: true });
  await page.keyboard.down("ArrowUp");
  await expect(card, "the arrow toward the home opens its card").toBeVisible({ timeout: 5000 });
  await page.keyboard.up("ArrowUp");
  const target = await you(page);
  expect(target[1], "you didn't walk into it").toBe(31);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await arrowStep(page, "ArrowDown");
  await expect.poll(async () => (await cam(page)).strip, { timeout: 5000 }).toBeNull();
  expect((await cam(page)).heading).toBe(0);
  await figuresOnScreen(page, "off the strip");
});

test(`the Colosseum against the back wall: ahead up the promenade, the plaza's walls before it, nothing past the back line; you can't go north past it`, async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  // From the park, up the promenade: the Colosseum ahead in the middle of the view, the plaza's three front walls before it.
  await walkTo(page, [22, 32]);
  const cv = (await canvas(page).boundingBox())!;
  const col = await page.evaluate(() => (window as unknown as W).__townAt("coliseum"));
  expect(col, "the Colosseum drawn").not.toBeNull();
  expect(Math.abs(col!.x - cv.width / 2), "ahead, in the middle").toBeLessThan(cv.width * 0.15);
  const boxes = (await cam(page)).boxes;
  // (Eric, Nov 6: nothing between you and it; the back wall either side of it, a gate in each side.)
  expect(boxes.filter((b) => b.kind === "wall" && b.y < 43), "no wall before it").toEqual([]);
  expect(boxes.filter((b) => b.kind === "wall" && b.front && b.id.includes("crest")).length, "its two gates").toBe(2);
  // Nothing drawn past the back line but its ring (and the back wall on it): no house, no tower.
  expect(beyond(boxes), "nothing past the line").toEqual([]);
  expect(boxes.filter((b) => b.front && b.kind === "ring").length, "its ring drawn").toBeGreaterThanOrEqual(3);
  expect(boxes.filter((b) => b.front && b.kind === "tall"), "no skyline tower in view").toEqual([]);
  await figuresOnScreen(page, "from the park");
  // Up to it: at the gate's square, the up arrow opens its card; you stay put.
  await walkTo(page, [22, 41]);
  expect((await cam(page)).heading).toBe(0);
  const card = page.getByRole("dialog", { name: "The Colosseum", exact: true });
  await page.keyboard.down("ArrowUp");
  await expect(card).toBeVisible({ timeout: 5000 });
  await page.keyboard.up("ArrowUp");
  expect(await you(page)).toEqual([22, 41]);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // North past the back line: at the plaza's corners up goes nowhere, and a walk asked for past the line ends before it.
  for (const c of [14, 31]) {
    await walkTo(page, [c, 43]);
    await page.keyboard.down("ArrowUp");
    await page.waitForTimeout(1200);
    await page.keyboard.up("ArrowUp");
    expect(await you(page), `up at column ${c}, before its gate: stopped by the back line`).toEqual([c, 43]);
    for (const sq of [[c, 45], [c, 52]] as const) {
      await page.evaluate((s) => (window as unknown as W).__townWalk(s), sq);
      await page.waitForTimeout(300);
      await expect.poll(async () => (await me(page)).moving, { timeout: 30_000 }).toBe(false);
      const [, y] = await you(page);
      expect(y, `asked for ${sq}: stopped before the line`).toBeLessThanOrEqual(43);
    }
  }
  await figuresOnScreen(page, "at the wall");
});

test(`the plaza: a drag all the way round shows nothing past the back line, the Colosseum as faces; out onto Colosseum Row`, async ({ page }) => {
  test.setTimeout(150_000);
  // (The bots held from the town's first moment (LESSONS: hold the town's bots): a bot that wandered onto the gateway's square stopped
  // your walk a square short, and the steps down went down the wrong column. Main run on cf68798f, Nov 30: walked to 16,41, not 15,40.)
  await page.addInitScript(() => {
    const w = window as unknown as { __townStill?: () => void };
    const t = setInterval(() => w.__townStill?.(), 20);
    setTimeout(() => clearInterval(t), 120_000);
  });
  await open(page);
  await expect.poll(() => page.evaluate(() => ((window as unknown as { __townBots: () => { moving: boolean }[] | null }).__townBots() ?? []).some((b) => b.moving)), { timeout: 20_000, message: "no bot walking" }).toBe(false);
  await walkTo(page, [20, 41]);
  // Eight eighths of a turn, a drag each: at every one, nothing past the line drawn; facing it, its ring's faces.
  let ringSeen = 0;
  for (let k = 1; k <= 8; k++) {
    await drag(page, 0.25);
    await page.waitForTimeout(500);
    const c = await cam(page);
    expect(beyond(c.boxes), `nothing past the line at ${Math.round(c.heading)} degrees`).toEqual([]);
    const ring = c.boxes.filter((b) => b.kind === "ring" && b.front).length;
    if (ring >= 2) ringSeen++;
    await figuresOnScreen(page, `looking round, ${Math.round(c.heading)} degrees`);
  }
  expect(ringSeen, "its ring's faces drawn as you look round").toBeGreaterThanOrEqual(2);
  // Out: the plaza is open to Colosseum Row (Eric, Nov 6), straight down from it onto the street.
  await walkTo(page, [15, 40]);
  await expect.poll(async () => (await cam(page)).heading, { timeout: 3000 }).toBe(0);
  // (A held key may take a second step before it's let go: down until you're on Colosseum Row, every step in the gateway's column.)
  for (let k = 0; k < 3 && (await you(page))[1] > 38; k++) expect((await arrowStep(page, "ArrowDown"))[0], "straight down").toBe(15);
  expect((await you(page))[1], "onto Colosseum Row").toBeLessThanOrEqual(38);
  await figuresOnScreen(page, "onto Colosseum Row");
});

test(`looking round: a drag turns the camera about your pawn, which doesn't move or turn; it lets go to the nearest quarter, and the up arrow locks it in and walks you that way`, async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await walkTo(page, [8, 28]);
  const before = await me(page);
  // Half a turn: dragging left across the box's width.
  await drag(page, -1);
  await page.waitForTimeout(400);
  let c = await cam(page);
  expect(c.look, "about half a turn, to the left").toBeLessThan(-150);
  expect(c.headingBase).toBe(0);
  const after = await me(page);
  expect([after.c, after.r, after.facing, after.view], "your pawn neither moved nor turned").toEqual([before.c, before.r, before.facing, before.view]);
  // Fountain Street's south row (its fronts face north, away from the normal view) shows.
  expect(c.boxes.filter((b) => b.facing === "N" && b.front).length, "the street's south side in view").toBeGreaterThanOrEqual(2);
  await figuresOnScreen(page, "looking round");
  // It stays turned until you move.
  await page.waitForTimeout(1000);
  expect((await cam(page)).look).toBeLessThan(-150);
  // Let go half a turn: the drag snaps to the nearest quarter, south (the view stays there, exactly: the look round is -180 degrees).
  // Up: the arrow locks south in as the base (Nov 6: any way of setting off does), so up walks you south, and the view stays south.
  const mod = (h: number) => ((h % 360) + 360) % 360;
  expect(c.snapped, "snapped to south").toBe(180);
  const from = await you(page);
  const to = await arrowStep(page, "ArrowUp");
  expect(way(from, to), "up walks you the snapped way, south").toEqual([0, -1]);
  await expect.poll(async () => mod((await cam(page)).headingBase), { timeout: 3000 }).toBe(180);
  c = await cam(page);
  expect([c.look, c.snapped], "locked in: nothing snapped, no look round").toEqual([0, null]);
  expect(mod(c.heading), "still facing south").toBe(180);
  // A tap while turned walks to the square under the finger, from the turned view. (Nov 6: a drag let go snaps to the nearest quarter, so
  // this drag, about 72 degrees, snaps to west; the tap then locks it in, e2e/town-controls.spec.ts.)
  await drag(page, 0.4);
  await expect.poll(async () => (await cam(page)).snapped, { timeout: 3000 }).toBe(270);
  // (`snapped` is set the moment the drag lets go; the view then eases there over streetSnapMs, turn.ts `release`: wait for the ease to
  // end, or a busy runner reads it mid-way, 89.2 degrees on Nov 6.)
  await expect.poll(async () => (await cam(page)).look, { message: "eased to a quarter turn to the right of south (west)", timeout: 3000 }).toBeCloseTo(90, 0);
  c = await cam(page);
  const here = await you(page);
  // (The square back the way you came: walked through a moment ago, so it's street, not a lamp or a home's front.)
  const sq = [here[0], here[1] + 1] as const;
  // (The tap on the frame its point came from: `townTap`, Nov 14.)
  expect(await townTap(page, "tap-square", sq), `${sq} drawn in the turned view`).toBe(true);
  await expect.poll(async () => (await you(page)).join(","), { timeout: 15_000 }).toBe(sq.join(","));
  // (The tap locked west in: the base heading, the camera where it was.)
  await expect.poll(async () => mod((await cam(page)).headingBase), { timeout: 3000 }).toBe(270);
  await figuresOnScreen(page, "after the tap");
});

test("a card out of view takes no tap: the right arrow held against the Colosseum's side opens its card above the screen's edge, unseen; one tap on the street then walks you there", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await walkTo(page, [16, 43]);
  const card = page.locator('.town-card[aria-label="The Colosseum"]');
  await page.keyboard.down("ArrowRight");
  await expect(card, "asked, as the arrows do").toBeAttached();
  await page.keyboard.up("ArrowRight");
  await expect(card, "its gate is out of view: no card to see").toBeHidden();
  expect((await you(page)).join(","), "you stay put").toBe("16,43");
  expect(await townTap(page, "tap-square", [15, 42]), "the street drawn").toBe(true);
  await expect.poll(async () => (await you(page)).join(","), { message: "the first tap walks you", timeout: 8000 }).toBe("15,42");
});

test("looking back from the Colosseum's plaza: a drag half round never puts the Colosseum between the camera and your pawn", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await walkTo(page, [22, 38]);
  const now = () => page.evaluate(() => { const w = window as any; const k = w.__townCam(); const b = k.you; return { round: Math.abs(k.heading) % 360, over: w.__townPick((b.x0 + b.x1) / 2, (b.y0 + b.fy) / 2)?.key ?? null }; });
  const box = (await page.locator("canvas.town-canvas").boundingBox())!;
  await lookDrag(page, box, -1);
  await expect.poll(async () => Math.round((await now()).round), { message: "the camera looks back down the plaza", timeout: 8000 }).toBe(180);
  expect((await now()).over, "what a tap on your pawn finds").not.toBe("coliseum");
});

test("a boss between the camera and you is drawn see-through, and whole again once you're clear of him; what else shows of him stays", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__townBossBack("grex")), { timeout: 30_000 }).toBe(true);
  // (Right in front of him, seen from behind him: the way the camera turns by itself against the row behind you.)
  await walkTo(page, [38, 30]);
  const grex = async () => (await cam(page)).figures.find((f) => f.name.startsWith("Grex"));
  expect((await grex())?.see, "from the front, whole").toBe(1);
  await page.evaluate(() => (window as unknown as W).__townHeading(180));
  await expect.poll(async () => (await grex())?.see, { message: "over you: see-through", timeout: 8000 }).toBeCloseTo(0.35, 5);
  // (On a computer he's near the screen's foot there and fades for that too, to 0.45: the see-through isn't in it.)
  expect((await grex())?.alpha, "his card and his words don't read the see-through").toBeGreaterThan(0.4);
  await page.evaluate(() => (window as unknown as W).__townHeading(0));
  await expect.poll(async () => (await grex())?.see, { message: "clear of him: whole", timeout: 8000 }).toBe(1);
});

test("a boss stands on his own shadow whichever way he faces: mirrored about his feet, not about his picture's middle (Wrangler's feet are well left of it)", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__townBossBack("pig")), { timeout: 30_000 }).toBe(true);
  await walkTo(page, [10, 6]);
  const art = figureArt("pig");
  const ways = new Set<boolean>();
  // (From each side in turn: whichever way he last walked, he shows mirrored from one of them and as drawn from its opposite.)
  for (const heading of [0, 90, 180, 270]) {
    await page.evaluate((h) => (window as unknown as W).__townHeading(h), heading);
    await expect.poll(async () => (((await cam(page)).heading % 360) + 360) % 360, { timeout: 8000 }).toBeCloseTo(heading, 0);
    const f = (await cam(page)).figures.find((x) => x.name === "Wrangler");
    if (!f) continue;
    ways.add(f.flip);
    const foot = art.foot[0] / art.w;
    expect((f.fx - f.x0) / (f.x1 - f.x0), `his feet in his picture, ${f.flip ? "mirrored" : "as drawn"}`).toBeCloseTo(f.flip ? 1 - foot : foot, 3);
  }
  expect(ways.size, "seen both ways round").toBe(2);
});

/** The stills (brief: a street looking north, a home's strip, the plaza up close and from the park, the statues, the wall's corner; a look round). */
test("stills: the fixed view (round 5)", async ({ page }) => {
  test.skip(!STILLS, "stills only (STILLS=docs/street-town-fixed)");
  test.setTimeout(600_000);
  mkdirSync(STILLS!, { recursive: true });
  const project = test.info().project.name;
  const shot = async (name: string) => {
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${STILLS}/${name}-${project}.png` });
  };
  await open(page);
  await walkTo(page, [7, 29]);
  await shot("1-street-looking-north");
  await expect.poll(() => page.evaluate(() => (window as unknown as { __townBossBack: (id: string) => boolean }).__townBossBack("timber")), { timeout: 30_000 }).toBe(true);
  await walkTo(page, [5, 31]);
  await shot("2-home-strip-timber");
  await walkTo(page, [22, 33]);
  await shot("3-colosseum-from-the-park");
  await walkTo(page, [22, 40]);
  await shot("4-colosseum-plaza-close");
  await walkTo(page, [18, 41]);
  await shot("5-statues");
  await walkTo(page, [14, 41]);
  await shot("6-wall-corner-west");
  await walkTo(page, [31, 41]);
  await shot("6-wall-corner-east");
  await walkTo(page, [8, 28]);
  await drag(page, -0.9);
  await shot("7-looking-round");
});

test(`the Colosseum stays put as the view turns: its portal and ring drawn where they stand at every heading, as the ground is`, async ({ page }) => {
  // (Eric, Nov 6, on round 5's flat Colosseum: it would "glitch and follow the camera around". The solid's portal and each stretch of its
  // ring are drawn on their own feet in the world: as the view turns, each moves across the box exactly as the ground under it does.)
  test.setTimeout(120_000);
  await open(page);
  // A few squares before the portal, on Colosseum Row's edge of the plaza.
  await walkTo(page, [22, 38]);
  const project = test.info().project.name;
  const groundAt = (x: number, y: number) => page.evaluate((s) => (window as unknown as W).__townAt("square", s), [x, y] as const);
  let prev: { portal: number; ground: number } | null = null;
  const steps = [0, 15, 30, 45, 0, -15, -30, -45];
  for (const [k, deg] of steps.entries()) {
    await page.evaluate((d) => (window as unknown as W).__townHeading(d), deg);
    await expect.poll(async () => Math.round((await cam(page)).heading), { timeout: 3000 }).toBe(deg);
    await page.waitForTimeout(300);
    const c = await cam(page);
    const portal = c.boxes.find((b) => b.kind === "portal" && b.foot);
    expect(portal, `the portal drawn at ${deg}`).toBeDefined();
    // Each end of its front's foot, as drawn, is the ground's own point there, to a pixel or two; so is each drawn stretch of its ring's.
    const onGround = async (b: Box, what: string) => {
      const f = b.foot!;
      for (const e of [0, 1]) {
        const g = await groundAt(f[6 + 2 * e]!, f[7 + 2 * e]!);
        if (!g) continue;
        expect(Math.abs(f[2 * e]! - g.x), `${what}'s foot (x) on its ground at ${deg}`).toBeLessThan(2);
        expect(Math.abs(f[1 + 2 * e]! - g.y), `${what}'s foot (y) on its ground at ${deg}`).toBeLessThan(2);
      }
    };
    await onGround(portal!, "the portal");
    const ring = c.boxes.filter((b) => b.kind === "ring" && b.foot);
    expect(ring.length, `its ring drawn at ${deg}`).toBeGreaterThanOrEqual(2);
    for (const b of ring) await onGround(b, b.id);
    // From step to step, the portal's foot moves across the box exactly as the ground under it does (it never stays centered or slides
    // with the view): its left end against that world point's own projection, before and after.
    const f = portal!.foot!;
    const ground = (await groundAt(f[6]!, f[7]!))?.x ?? null;
    if (prev && ground !== null && Math.abs(deg - steps[k - 1]!) === 15) {
      const gWas = prev.ground;
      expect(Math.abs(f[0]! - prev.portal - (ground - gWas)), `moved with the ground, ${steps[k - 1]} to ${deg}`).toBeLessThan(3);
      expect(Math.abs(f[0]! - prev.portal), `it moved, ${steps[k - 1]} to ${deg}`).toBeGreaterThan(20);
    }
    prev = ground === null ? null : { portal: f[0]!, ground };
    if (STILLS) {
      mkdirSync(STILLS, { recursive: true });
      await page.screenshot({ path: `${STILLS}/rot-${project}-${k === 4 ? "0b" : `${deg > 0 ? "+" : ""}${deg}`}.png` });
    }
  }
  // (Stills: a slow turn from -45 to +45 degrees, every 3, for the GIF.)
  if (STILLS && process.env.ROT_FRAMES) {
    mkdirSync(process.env.ROT_FRAMES, { recursive: true });
    for (let deg = -45, n = 0; deg <= 45; deg += 3, n++) {
      await page.evaluate((d) => (window as unknown as W).__townHeading(d), deg);
      await page.waitForTimeout(120);
      await page.screenshot({ path: `${process.env.ROT_FRAMES}/${project}-${String(n).padStart(3, "0")}.png` });
    }
  }
  await page.evaluate(() => (window as unknown as W).__townHeading(null));
});

// (Dec 7, ?engine=old, our own switch for now: the ramp step is worked out in the old renderer's shader; the engine shades a wall by its light (`sunSide`). This test goes with its code.)
test("a front seen at a slant is drawn one ramp step darker, worked out in the shader (Nov 28, phase 3): its colors on screen are its own colors' dark steps, to the level", async ({ page }) => {
  // (Until phase 3 the build painted every wall a second time with its palette a step darker; now the shader takes the step as the wall
  // is drawn, and must land on the same colors: packages/app/test/town-kit.test.ts checks the arithmetic, this the pixels the GPU makes.)
  test.setTimeout(120_000);
  // (Nothing walks in front of the walls measured: the bots held from the town's first moment (LESSONS: hold the town's bots), and the
  // slanted wall read again until no boss wandering by stands before it. A walker took up to 63% of its pixels: main run 46201284565.)
  await page.addInitScript(() => {
    const w = window as unknown as { __townStill?: () => void };
    const t = setInterval(() => w.__townStill?.(), 20);
    setTimeout(() => clearInterval(t), 60_000);
  });
  await open(page, "day&engine=old");
  await expect.poll(() => page.evaluate(() => ((window as unknown as { __townBots: () => { moving: boolean }[] | null }).__townBots() ?? []).some((b) => b.moving)), { timeout: 20_000, message: "no bot walking" }).toBe(false);
  // Up close (a wall's texels drawn whole, nearest), looking north at Fountain Street's fronts by Sawyer's Woodshed.
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Zoom in" }).click();
  await page.evaluate(() => (window as unknown as W).__townGlide("sawyer"));
  const rest = async () => {
    const at = () =>
      page.evaluate(() => {
        const c = (window as unknown as { __townCam: () => { focus: number[]; zoom: number } }).__townCam();
        return [...c.focus, c.zoom].map((x) => x.toFixed(4)).join();
      });
    let last = await at();
    await expect(async () => {
      await page.waitForTimeout(400);
      const now = await at();
      const same = now === last;
      last = now;
      expect(same, "the camera at rest").toBe(true);
    }).toPass({ timeout: 20_000 });
  };
  await rest();
  /**
   * The colors of a front's wall from `lo` to `hi` px over its foot's line (its upper floors: over the heads of whoever stands before
   * it), the middle three fifths between its foot's ends as drawn: how many pixels of each (0xrrggbb).
   */
  const colors = (foot: number[], lo: number, hi: number) =>
    canvas(page).evaluate((cv: HTMLCanvasElement, [f, lo, hi]: [number[], number, number]) => {
      const k = cv.width / cv.clientWidth;
      const x0 = Math.floor(Math.min(f[0]!, f[2]!) * k);
      const x1 = Math.ceil(Math.max(f[0]!, f[2]!) * k);
      const top = Math.max(0, Math.floor((Math.min(f[1]!, f[3]!) - hi) * k) - 1);
      const d = cv.getContext("2d")!.getImageData(x0, top, x1 - x0, Math.ceil((Math.max(f[1]!, f[3]!) - lo) * k) + 1 - top);
      const out: Record<number, number> = {};
      for (let i = 0; i <= 60; i++) {
        const s = 0.2 + (0.6 * i) / 60;
        const fx = (f[0]! + (f[2]! - f[0]!) * s) * k;
        const fy = (f[1]! + (f[3]! - f[1]!) * s) * k;
        for (let h = lo; h <= hi; h += 2) {
          const y = Math.round(fy - h * k) - top;
          const x = Math.round(fx) - x0;
          if (y < 0 || y >= d.height || x < 0 || x >= d.width) continue;
          const o = (y * d.width + x) * 4;
          const c = (d.data[o]! << 16) | (d.data[o + 1]! << 8) | d.data[o + 2]!;
          out[c] = (out[c] ?? 0) + 1;
        }
      }
      return out;
    }, [foot, lo, hi] as [number[], number, number]);
  const wide = (b: Box) => !!b.foot && Math.abs(b.foot[2]! - b.foot[0]!) > 100;
  // An everyday front facing you, the widest on screen (no boss, no sign: its wall and windows).
  const box0 = (await cam(page)).boxes.filter((b) => b.front && b.facesYou && b.kind === "house" && wide(b)).sort((a, b) => Math.abs(b.foot![2]! - b.foot![0]!) - Math.abs(a.foot![2]! - a.foot![0]!))[0];
  expect(box0, "an everyday front facing you").toBeDefined();
  // (Its second and third floors: a house front is about twice as tall as wide.)
  const width = Math.abs(box0!.foot![2]! - box0!.foot![0]!);
  const lit = await colors(box0!.foot!, 0.55 * width, 1.1 * width);
  // The view turned 45 degrees east: the same front at a slant, a step darker.
  await page.evaluate(() => (window as unknown as W).__townHeading(45));
  await expect.poll(async () => Math.round((await cam(page)).heading), { timeout: 5000 }).toBe(45);
  await page.waitForTimeout(300);
  const box1 = (await cam(page)).boxes.find((b) => b.id === box0!.id && b.x === box0!.x && b.y === box0!.y);
  expect(box1 && { front: box1.front, facesYou: box1.facesYou }, `${box0!.id} at a slant`).toEqual({ front: true, facesYou: false });
  let shaded = await colors(box1!.foot!, 0.55 * width, 1.1 * width);
  const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
  const darkOf = (c: number) => parseInt(rampOf(hex(c))[0].slice(1), 16);
  const total = (m: Record<number, number>) => Object.values(m).reduce((a, b) => a + b, 0);
  const dark = new Set(Object.keys(lit).map((c) => darkOf(Number(c))));
  const rampShare = (m: Record<number, number>) => Object.entries(m).reduce((n, [c, k]) => n + (dark.has(Number(c)) ? k : 0), 0) / total(m);
  // (Read until clear of anyone walking by: the wall itself is still, so its share holds once nothing stands before it.)
  await expect
    .poll(async () => rampShare((shaded = await colors(box1!.foot!, 0.55 * width, 1.1 * width))), { timeout: 10_000, message: "the share of its slanted wall's pixels that are a dark step of a color it showed facing you" })
    .toBeGreaterThan(0.5);
  const onRamp = rampShare(shaded);
  const main = Number(Object.entries(lit).sort((a, b) => b[1] - a[1])[0]![0]);
  // Its commonest color facing you (the wall's own) is gone, and its dark step stands in its place, to the level: a shader a level
  // off would show none of it. (Something before the wall, drawn as it is, takes some of the rest: a lamp, a neighbor's eave.)
  expect((shaded[main] ?? 0) / total(shaded), `${box0!.id}: its commonest color ${hex(main)}, still there at a slant`).toBeLessThan(0.02);
  // (A quarter of its share facing you, not a half: at a slant the sampled band holds another mix of wall and windows, 0.10 to 0.15
  // of the 0.28 facing you; main run 46214324223 read 0.108 against 0.142. A shader a level off shows none of it, so any share is the
  // proof; the floor only keeps out a stray pixel.)
  expect((shaded[darkOf(main)] ?? 0) / total(shaded), `its dark step ${hex(darkOf(main))} in its place`).toBeGreaterThan(0.25 * (lit[main]! / total(lit)));
  expect(onRamp, "the share of its slanted wall's pixels that are a dark step of a color it showed facing you").toBeGreaterThan(0.5);
  await page.evaluate(() => (window as unknown as W).__townHeading(null));
});

/** The north edge's stills (Eric's second look: from the park; from Colosseum Row looking north; the plaza close; beside it looking west and
 * east; a gate; Meadow Street; the overview). */
test("stills: the north edge", async ({ page }) => {
  test.skip(!STILLS || !STILLS.includes("north-edge"), "stills only (STILLS=docs/street-north-edge)");
  test.setTimeout(600_000);
  mkdirSync(STILLS!, { recursive: true });
  const project = test.info().project.name;
  const shot = async (name: string) => {
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${STILLS}/${name}-${project}.png` });
  };
  const turn = async (deg: number | null) => page.evaluate((d) => (window as unknown as W).__townHeading(d), deg);
  await open(page);
  await walkTo(page, [22, 32]);
  await shot("1-from-the-park");
  await walkTo(page, [22, 37]);
  await shot("2-from-colosseum-row");
  await walkTo(page, [22, 40]);
  await shot("3-plaza-close");
  // Beside it, either side of the plaza: looking along its face to the ring's curve, and away along the back wall.
  await walkTo(page, [15, 42]);
  await turn(90);
  await shot("4-beside-west-looking-east");
  await turn(-90);
  await shot("4-beside-west-looking-west");
  await turn(null);
  await walkTo(page, [30, 42]);
  await turn(-90);
  await shot("5-beside-east-looking-west");
  await turn(90);
  await shot("5-beside-east-looking-east");
  await turn(null);
  await walkTo(page, [14, 42]);
  await shot("6-west-gate");
  await walkTo(page, [36, 6]);
  await shot("7-meadow-street");
  await walkTo(page, [22, 41]);
  // (Dec 4: − greys at the farthest step, so it's pressed until it does.)
  const zoomOut = page.getByRole("button", { name: "Zoom out" });
  for (let k = 0; k < 3 && (await zoomOut.isEnabled()); k++) await zoomOut.click();
  await shot("8-overview");
});
