import { expect, type Locator, type Page } from "@playwright/test";
import { PAYMENTS, CLAUS_CRATE, CRATES, CRATE_BONUS, CRATE_OPEN, MYTHIC_CRATE, PURITY_BANDS, SHOP, bossCrateOf, crateDef, discountLabel, itemDef, keyPrice, crateAndKey, offerLine, offerOdds, offerPrice, presentItems, shopBossCrates } from "@chessroyale/core";
import { asAdmin, asServerAdmin, asSignedIn, backdateSoloBattle, bossAloneFromHome, expectOpeningStart, giveCrates, giveItems, localSql, setCoins, tapInTown, test, townTapPoint, watchOpening, wearItem, townReady, expectSameBoxes, readsProfile } from "./helpers.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

/**
 * Inside a shop (Nov 2, round 1; docs/areas/town-square.md, "Inside a shop"), on a phone and a computer: walk up to Babur's
 * Circus, its card's "Go in" (you walk to the door, the town zooms in on it and fades), you start inside zoomed out (the town's
 * zoomed-in camera, Eric, Nov 3; + and − switch to Close, the third-person camera, and back), a tap on the Shopkeeper walks you up to the counter and its card
 * says "Shopkeeper" with Talk, Talk opens "Babur's Boss Crate" (the price line, Balloon Pup among the prizes, what you have, and both
 * buys greyed with nothing to pay), then the door's "Go out" brings you back outside at the tent's door. Inside, the header says the
 * shop's name. And Puddles' greenhouse: Drizzle's crate, his ride, and the back button takes you out.
 * And on a ride (Nov 2): it comes in with you, and you come out still on it.
 * Round 2 (boss tokens, Nov 2): an admin gives himself Babur tokens and a crate key in the Crates tab and buys Babur's crate both
 * ways, the counts following (since Eric's Nov 2 fixes the crates go into the inventory, and he opens both there with the usual
 * strip); a drag inside follows the finger as the town's does; the chat's words take each room's tone; and a counted solo boss battle (its start pushed back in the local database: the server times it) drops
 * a token, its box on the result screen. SHOP_SHOTS=<dir>: the stills for the PR (docs/shop-r2/).
 * Test hooks: the room's canvas (`canvas.town-shop-canvas`) carries `data-room`, `data-you="c,r"` and `data-ready="1"`;
 * `window.__shopAt("keeper" | "door" | "square", [c, r]?)` says where to tap; `__shopCam()` the room's camera; `__shopRide()` your
 * ride inside (its id, the animation and frame drawn last, its side and view, the step's time).
 */
test.use({ actionTimeout: 15_000 });
const SHOTS = process.env.SHOP_SHOTS;

// The chat log's box lies over a corner of the map and takes taps there (as in e2e/town.spec.ts): these tests aim at the map.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

const town = (p: Page) => p.locator("canvas.town-canvas");
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
type Hooks = {
  __townAt?: (k: string, id: string | readonly [number, number]) => { x: number; y: number } | null;
  __shopAt?: (k: string, sq?: readonly [number, number]) => { x: number; y: number } | null;
  __shopCam?: () => { zoom: number; zoomTarget: number; room: string; focus: [number, number] } | null;
  __shopRide?: () => { ride: string | null; anim: "" | "idle" | "move"; frame: number; facing: number; view: number; stepMs: number; foot: [number, number] | null } | null;
  __townRide?: () => { you: { ride: string | null; ready: boolean; anim: string; stepMs: number } };
};

/** Where to tap a home now (in the page); null while it isn't drawn. */
async function homeAt(p: Page, id: string) {
  const xy = await p.evaluate((h) => (window as unknown as Hooks).__townAt?.("home", h) ?? null, id);
  if (!xy) return null;
  const cv = (await town(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
/** Where to tap something in the room now (in the page); null while it isn't on screen. */
async function shopAt(p: Page, kind: "keeper" | "door" | "square", sq?: readonly [number, number]) {
  const xy = await p.evaluate(([k, s]) => (window as unknown as Hooks).__shopAt?.(k as string, s as [number, number] | undefined) ?? null, [kind, sq] as const);
  if (!xy) return null;
  const cv = (await room(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
/** Records, every frame a room is drawn, whether its door is see-through over you (`__shopStill().ghosts`); `doorSeen`: each change of it. */
const recordDoor = (p: Page) =>
  p.addInitScript(() => {
    const w = window as unknown as { __doorSeen: boolean[]; __shopStill?: () => { ups: number; ghosts: string[] } | null };
    w.__doorSeen = [];
    const look = () => {
      const s = w.__shopStill?.();
      if (s && s.ups > 0) {
        const on = s.ghosts.includes("entrance");
        if (w.__doorSeen.at(-1) !== on) w.__doorSeen.push(on);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const doorSeen = (p: Page) => p.evaluate(() => (window as unknown as { __doorSeen: boolean[] }).__doorSeen);
const shopCam = (p: Page) => p.evaluate(() => (window as unknown as Hooks).__shopCam?.() ?? null);
/**
 * Waits until you've stopped and the room's camera rests on your square. The camera trails your walk by about a square and a half
 * and glides on after you stop: a square's point read while it glides has moved by the time the click lands, at a walk's pace by
 * more than half a square (main's e2e, Nov 5: a tap read for (5, 7) in Ginger's igloo landed on the wall square west of it, and the
 * room walked you to the free square nearest that, (5, 6), one short). So a tap is aimed once the view rests on you:
 * docs/decisions/2026-11-05-ginger-steps.md.
 */
const viewOnYou = (p: Page) =>
  expect
    .poll(
      () =>
        p.evaluate(() => {
          const cam = (window as unknown as Hooks).__shopCam?.();
          const you = document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")?.dataset.you;
          if (!cam || !you) return false;
          const [c, r] = you.split(",").map(Number);
          return Math.hypot(cam.focus[0] - c!, cam.focus[1] - r!) < 0.01;
        }),
      { message: "you've stopped and the view rests on you", timeout: 10_000, intervals: [50] },
    )
    .toBe(true);

/**
 * Walks up to a home (its chip glides the camera there if it's off screen) and opens its card: its "Go in". (An admin's town is the
 * street town since Nov 5, where a home far off may have no chip, only the nearest few do: then the camera glides there, as a chip's
 * tap would.)
 */
async function goIn(p: Page, id: string, name: string) {
  // (Its card by a real tap once the view holds still, the camera glided there if it's off the screen, as its chip would: helpers.ts
  // tapInTown. A boss strolling in front of its home may take the tap: its card is closed and the home tapped again.)
  const card = await tapInTown(p, "home", id, p.getByRole("dialog", { name, exact: true }));
  // A home you can go into: its name and "Go in", nothing else (Eric, Nov 2: "chop the Shop and Coming soon"; the other homes keep
  // them: e2e/town.spec.ts).
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await expect(card.getByText("Coming soon", { exact: true })).toHaveCount(0);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(p)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
}

/**
 * Out of the room to the town square. A phone: its bar's back button. A computer has no bar since Nov 7 (the town's tools are in the
 * right column's slot), so out by the door: the view brought to it if it's off screen, a tap on it (you walk there), its card's "Go out".
 */
async function leaveRoom(p: Page) {
  if (test.info().project.name === "phone") return p.getByRole("button", { name: "Back", exact: true }).click();
  const card = p.getByRole("dialog", { name: "Door", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    // (Another card open, the crate's or the Shopkeeper's: closed first, as Escape does.)
    if (await p.locator(".town-card").filter({ visible: true }).count()) {
      await p.keyboard.press("Escape");
      await expect(p.locator(".town-card").filter({ visible: true })).toHaveCount(0, { timeout: 2000 });
    }
    // (The door is usually behind you: the view brought to it, as a drag there would, __shopLook.)
    if (!(await shopAt(p, "door"))) {
      await p.evaluate(() => (window as unknown as { __shopLook?: (k: "door") => boolean }).__shopLook?.("door"));
      await p.waitForTimeout(300);
    }
    const at = await shopAt(p, "door");
    expect(at, "the door on screen").not.toBeNull();
    await p.mouse.click(at!.x, at!.y);
    await expect(card).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 90_000 });
  await card.getByRole("button", { name: "Go out" }).click();
}

/** Taps the Shopkeeper (it's in view from the door) and waits for its card, once you've walked up to the counter. */
async function talk(p: Page) {
  await expect.poll(() => shopAt(p, "keeper"), { message: "the Shopkeeper is drawn" }).not.toBeNull();
  const at = (await shopAt(p, "keeper"))!;
  await p.mouse.click(at.x, at.y);
  const card = p.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.getByRole("button", { name: "Talk" }).click();
}

test("Babur's tent: Go in, start zoomed out, talk to the Shopkeeper, the crate's price and Balloon Pup, then Go out at the tent's door", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await recordDoor(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "tiger", "Babur's Circus");
  // Outside, you stood at the tent's door (the square in front of it) as you went in.
  const door = await town(page).getAttribute("data-you");
  const [dc, dr] = door!.split(",").map(Number) as [number, number];
  // (The street town's door square, everyone's town since Nov 13; the old town's was (28, 2).)
  expect(Math.abs(dc - 9) + Math.abs(dr - 39), `at the door (9, 39): ${door}`).toBeLessThanOrEqual(2);
  // Inside: a step in from the door, zoomed out (the − is the pressed one: Eric, Nov 3), the town's chips put away; the header says the shop's name.
  await expect(room(page)).toHaveAttribute("data-room", "tiger");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Babur's Circus");
  // The chat log over the dark tent: white words (Eric, Nov 2), by day outside too (?sky=day).
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  await expect(room(page)).toHaveAttribute("data-you", "10,17");
  // (You stand just inside the door, nearer the camera than you: see-through over you from the room's first frame, Dec 23.)
  expect(await doorSeen(page), "the door over you as you come in").toEqual([true]);
  expect((await shopCam(page))!.zoom).toBe(1);
  // (Dec 4: a room has two steps, so one of the pair is always greyed: − at the further one, + at Close.)
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeEnabled();
  // (The town's edge chips put away: drawn on their canvas since Dec 6, round 3.)
  await expect(page.locator(".town-chips")).toBeHidden();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/first-view-${test.info().project.name}.png` });
  // + zooms into Close, − back out to the town's zoomed-in camera.
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(async () => (await shopCam(page))!.zoom).toBe(0);
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeEnabled();
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(async () => (await shopCam(page))!.zoom).toBe(1);

  // The Shopkeeper (Stripes, beside the counter): a tap walks you right in front of him (12, 3); its card; Talk opens the crate's.
  await page.evaluate(() => ((window as unknown as { __doorSeen: boolean[] }).__doorSeen = []));
  await talk(page);
  await expect(room(page)).toHaveAttribute("data-you", "12,3");
  // (Solid again once you're clear of it, the once: no flicker.)
  expect(await doorSeen(page), "the door as you walk away").toEqual([true, false]);
  const crate = page.getByRole("dialog", { name: "Babur's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate.getByRole("heading", { name: "Babur's Boss Crate" })).toBeVisible();
  await expect(crate).toContainText("3 Babur tokens, or 1 Babur token + 1 crate key");
  await expect(crate).toContainText("Balloon Pup");
  await expect(crate).toContainText("You have 0 Babur tokens and 0 crate keys.");
  // Nothing to pay with: both ways shown, greyed (round 2; round 1's buys answered "Coming soon").
  await expect(crate.getByRole("button", { name: "Buy with 3 Babur tokens" })).toBeDisabled();
  await expect(crate.getByRole("button", { name: "Buy with 1 Babur token + 1 crate key" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();

  // Back to the door: it's behind you (the camera looks north), so drag the view back toward it (a drag looks around) until it's
  // on screen, then tap it: you walk there and its card says "Go out".
  const box = (await room(page).boundingBox())!;
  await expect(async () => {
    if (await shopAt(page, "door")) return;
    // Back first (the floor pulled up the screen, as in the town), then sideways toward the door's columns (a drag to the right
    // moves the view left).
    const [cx, cy] = (await shopCam(page))!.focus;
    const side = cy < 18 ? 0 : Math.sign(cx - 9.5) * 0.15;
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.7);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * (0.5 + side), box.y + box.height * (cy < 18 ? 0.3 : 0.7), { steps: 8 });
    await page.mouse.up();
    expect(await shopAt(page, "door")).not.toBeNull();
  }).toPass({ timeout: 30_000 });
  const at = (await shopAt(page, "door"))!;
  await page.mouse.click(at.x, at.y);
  const out = page.getByRole("dialog", { name: "Door", exact: true });
  await expect(out).toBeVisible({ timeout: 15_000 });
  await expect(room(page)).toHaveAttribute("data-you", /^(9|10),18$/);
  await out.getByRole("button", { name: "Go out" }).click();
  // Outside again, at the tent's door, the town going on.
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Town square");
  await expect(town(page)).toHaveAttribute("data-you", door!);
  await expect(page.locator(".town-fade")).toHaveCSS("opacity", "0", { timeout: 5000 });
  expect(errors).toEqual([]);
});

test("Puddles' greenhouse: Go in, Drizzle's crate with Puddles' Mower; the back button takes you out", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (By night outside: the chat's words are white in the town, dark in the greenhouse.)
  await page.goto("/town?sky=night");
  await townReady(page);
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  await goIn(page, "gardener", "Puddles' Botanical Garden");
  await expect(room(page)).toHaveAttribute("data-room", "gardener");
  // The chat log over the light greenhouse: dark words (Eric, Nov 2), by night outside.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  // (For the review: his HunChess buckets, Nov 4, from the door: the stack by the potting bench, one by the fountain.)
  if (SHOTS && process.env.PUDDLES_BUCKETS) {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/puddles-buckets-${test.info().project.name}.png` });
  }
  await talk(page);
  const crate = page.getByRole("dialog", { name: "Puddles' Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Puddles tokens, or 1 Puddles token + 1 crate key");
  await expect(crate).toContainText("Puddles' Mower");
  // Inside, back is "out to the town square", not home (a computer: its door, no bar since Nov 7; you can get out).
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  await townReady(page);
  expect(errors).toEqual([]);
});

test("?fps in a room (Nov 11, Eric's iPhone: frozen at 42-44 inside, 2-4 going out): the pill reads the room's frames, never spans the visit going out; the room is drawn by the engine's GPU layer, never on a 2D canvas (Eric, Dec 9)", { tag: "@phone-only" }, async ({ page }) => {
  // (Every drawing context a canvas of the page gives, by its kind and the canvas's class: the room draws on the engine's one.)
  await page.addInitScript(() => {
    const w = window as unknown as { __contexts: string[] };
    w.__contexts = [];
    const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) => unknown;
    const seen = new WeakSet<HTMLCanvasElement>();
    (HTMLCanvasElement.prototype as unknown as { getContext: typeof get }).getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest);
      if (c && !seen.has(this)) (seen.add(this), w.__contexts.push(`${kind}:${this.className}`));
      return c;
    };
  });
  await page.goto("/town?sky=day&fps");
  await townReady(page);
  await goIn(page, "gardener", "Puddles' Botanical Garden");
  type Pen = { quads: number; tris: number; calls: number; missed: string[]; lost: boolean };
  type Seen = { __pill: string[]; __pillAt: number[]; __pillSince: number; __shopPen?: () => Pen | null };
  // Every reading the pill is given from here (before: none inside a room, its town reading stood still), and when it came.
  await page.evaluate(() => {
    const el = document.querySelector(".town-fps")!;
    const w = window as unknown as Seen;
    w.__pill = [];
    w.__pillAt = [];
    w.__pillSince = performance.now();
    new MutationObserver(() => {
      w.__pill.push(el.textContent ?? "");
      w.__pillAt.push(performance.now());
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await page.waitForTimeout(2500);
  const inside = await page.evaluate(() => [...(window as unknown as Seen).__pill]);
  expect(inside.length, `the pill reads the room twice a second: ${inside.join(" | ")}`).toBeGreaterThanOrEqual(3);
  // (Dec 9, Eric: "Every single thing should be built on the new engine in the entire open world ... Why would we run them both in tandem
  // ever?" Until then: the room's own 2D canvas, its back kept as a copy while you stood.) The room is drawn by the engine's own renderer:
  // the page has one WebGL context, the town's canvas's, and the room's own canvas has none of any kind; its frame is some hundreds of
  // pictures in a handful of draw calls, and nothing it was asked to draw was left out.
  const drawn = await page.evaluate(() => {
    const cv = document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")!;
    const w = window as unknown as Seen & { __contexts: string[] };
    return { backend: cv.dataset.backend, engine: cv.dataset.engine, contexts: w.__contexts.filter((c) => /webgl|town-shop-canvas/.test(c)), pen: w.__shopPen?.() ?? null };
  });
  expect(drawn.backend, "the room's frame").toBe("webgl");
  expect(drawn.engine).toBe("3d");
  expect(drawn.contexts, "one WebGL context, the engine's on the town's canvas; none on the room's own canvas").toEqual(["webgl2:town-canvas"]);
  expect(drawn.pen!.lost).toBe(false);
  expect(drawn.pen!.quads, "the room's pictures, drawn by the GPU").toBeGreaterThan(20);
  expect(drawn.pen!.calls, "a frame's draw calls").toBeLessThanOrEqual(40);
  expect(drawn.pen!.missed, "everything the room draws is drawn").toEqual([]);
  // Out: every reading is the frames of its last second (before: the frames before you went in over the whole visit, "1 fps").
  const room = Number.parseInt(inside[inside.length - 1]!);
  // (How long the readings have been watched inside when Back is tapped: the visit a wrong reading out would span, at the least.)
  const { inMs, from } = await page.evaluate(() => {
    const w = window as unknown as Seen;
    return { inMs: performance.now() - w.__pillSince, from: w.__pill.length };
  });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator("canvas.town-shop-canvas")).toHaveCount(0);
  await page.waitForTimeout(1500);
  const { all, at } = await page.evaluate(() => {
    const w = window as unknown as Seen;
    return { all: [...w.__pill], at: [...w.__pillAt] };
  });
  const out = all.slice(from);
  expect(out.length).toBeGreaterThanOrEqual(2);
  // A reading is the frames since the reading before the last one (FpsCount: about a second, its two halves), so its window is the time
  // back to the update two before it. Spanning the visit, it would reach back past all the readings inside.
  // (Until Nov 16 a floor of 5 fps going out: a reading spanning the visit read 1 to 4 on the tests' software WebGL, but CI's street town
  // sometimes draws 4 frames a second itself, "4 fps · 223.3 ms" on main's run 43743117092, and the floor failed a right reading.)
  const spans = out.map((_, i) => Math.round(at[from + i]! - at[from + i - 2]!));
  for (const ms of spans) expect(ms, `going out, against ${room} fps inside: ${out.join(" | ")}; each reading's window (ms): ${spans.join(", ")}; inside ${Math.round(inMs)} ms`).toBeLessThan(inMs);
  for (const x of out) expect(Number.parseInt(x), `going out: ${out.join(" | ")}`).toBeGreaterThan(0);
});

test("a room's report records while walking, and walking lays no floor triangles on a 2D canvas (Nov 11, Eric: inside it's \"just like capped\"; ?report \"is pausing when I run into the building\"): the pill counts on inside; the GPU draws the back", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/town?sky=day&report");
  await townReady(page);
  await goIn(page, "gardener", "Puddles' Botanical Garden");
  type Back = { drawn: number; made: number; gl: boolean; backTris: number; glTris: number };
  type Seen = { __pill: string[]; __backs: Back[]; __stop: boolean; __shopStill?: () => Back | null; __shopCam?: () => { focus: [number, number] } | null };
  // Every text the pill shows from here, and the back's numbers each frame the view moved.
  await page.evaluate(() => {
    const w = window as unknown as Seen;
    const el = document.querySelector(".tfr-pill span")!;
    w.__pill = [];
    new MutationObserver(() => w.__pill.push(el.textContent ?? "")).observe(el, { childList: true, characterData: true, subtree: true });
    w.__backs = [];
    w.__stop = false;
    let last = "";
    const tick = () => {
      const at = String(w.__shopCam?.()?.focus);
      const b = w.__shopStill?.();
      if (b && at !== last && last) w.__backs.push(b);
      last = at;
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // Walk until the recorder has more than 30 walking frames in the room (3 strolls is about 3 s; CI's software WebGL draws
  // 8 to 9 frames a second there, so it may take a few more: PR #661's run, 26 and 28 after 3), at most 8 strolls.
  const walkFrames = () =>
    page.evaluate(() => ((window as unknown as { __townReport?: (raw: boolean) => { raw: { flags: number[] } } | null }).__townReport?.(true)?.raw.flags ?? []).filter((f) => f & 256 && f & 1 && !(f & 1536)).length);
  for (let i = 0; i < 8 && (i < 3 || (await walkFrames()) <= 30); i++) {
    const k = i % 2 ? "ArrowRight" : "ArrowLeft";
    await page.keyboard.down(k);
    await page.waitForTimeout(1100);
    await page.keyboard.up(k);
  }
  const seen = await page.evaluate(() => {
    const w = window as unknown as Seen;
    w.__stop = true;
    return { pill: [...w.__pill], backs: [...w.__backs] };
  });
  // The pill counts the seconds inside (before: it stood still on "walk or turn to start" or the town's last second). (Nov 13: the street
  // town, everyone's, starts recording as you walk there, so the count goes on from the town's: at least two counts inside, rising.)
  await expect(page.locator(".tfr-pill")).toBeVisible();
  const counts = seen.pill.map((x) => /Recording (\d+) s/.exec(x)?.[1]).filter((x) => x !== undefined).map(Number);
  expect(new Set(counts).size, `the pill inside: ${seen.pill.join(" | ")}`).toBeGreaterThanOrEqual(2);
  expect(counts.every((n, i) => i === 0 || n >= counts[i - 1]!), `the pill inside counts up: ${seen.pill.join(" | ")}`).toBe(true);
  const rep = await page.evaluate(() => (window as unknown as { __townReport?: (raw: boolean) => { raw: { flags: number[] } } | null }).__townReport?.(true) ?? null);
  // (Frames in a room (256) while walking (1), not going in or out.)
  expect(rep!.raw.flags.filter((f) => f & 256 && f & 1 && !(f & 1536)).length, "the room's walking frames recorded").toBeGreaterThan(30);
  // Walking: the back is WebGL's, no floor triangle laid on the 2D canvas in any frame the view moved (before: some hundreds a frame).
  expect(seen.backs.length, "frames the view moved").toBeGreaterThan(20);
  expect(seen.backs.every((b) => b.gl && b.backTris === 0 && b.glTris > 0), JSON.stringify(seen.backs.slice(0, 3))).toBe(true);
  // (Until Dec 9 the back was drawn both ways here, WebGL's against the 2D canvas's, and compared: the room has no 2D canvas now. What
  // it's asked to draw, the engine's layer draws: nothing left out.)
  const pen = await page.evaluate(() => (window as unknown as { __shopPen?: () => { missed: string[] } | null }).__shopPen?.() ?? null);
  expect(pen!.missed).toEqual([]);
});

test("Alfil's Pyramid (Nov 2): Go in, Woolly's crate with Alfil's Howdah; the chat's words dark over the sandstone", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/town?sky=night");
  await townReady(page);
  await goIn(page, "alfil", "Alfil's Pyramid");
  await expect(room(page)).toHaveAttribute("data-room", "alfil");
  await expect(page.getByRole("heading", { name: "Alfil's Pyramid" })).toBeVisible();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  await talk(page);
  const crate = page.getByRole("dialog", { name: "Alfil's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Alfil tokens, or 1 Alfil token + 1 crate key");
  await expect(crate).toContainText("Alfil's Howdah");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/alfil-crate-${test.info().project.name}.png` });
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Timber's Lumber Lodge (Nov 3): in an admin's town only; its card is its name and Go in; Rivet keeps the shop, Timber's Boss Crate with The Log Roller", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  type Hook = { __townBots?: () => { name: string }[] | null; __townGlide?: (to: string | readonly [number, number]) => void };
  const bots = async () => (await page.evaluate(() => (window as unknown as Hook).__townBots?.() ?? []))!.map((b) => b.name);
  // A player's town: no lodge on its lot on Fountain Street (the row's look-alike fronts there since Nov 13), no Rivet (Timber is in the game
  // for admins first).
  await page.goto("/town?sky=day");
  await townReady(page);
  await page.evaluate(() => (window as unknown as Hook).__townGlide?.([5, 31]));
  await page.waitForTimeout(1500);
  expect(await homeAt(page, "timber")).toBeNull();
  expect(await bots()).toContain("Glim (bot)");
  expect(await bots()).not.toContain("Rivet (bot)");
  // An admin's: the lodge there, Rivet among the bots.
  await asAdmin(page);
  await page.reload();
  await townReady(page);
  expect(await bots()).toContain("Rivet (bot)");
  await page.evaluate(() => (window as unknown as Hook).__townGlide?.("timber"));
  expect(await townTapPoint(page, "home", "timber", 20_000), "the lodge in view (the glide landed)").not.toBeNull();
  if (SHOTS) {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/town-lodge-${test.info().project.name}.png` });
  }
  await goIn(page, "timber", "Timber's Lumber Lodge");
  await expect(room(page)).toHaveAttribute("data-room", "timber");
  await expect(page.getByRole("heading", { name: "Timber's Lumber Lodge" })).toBeVisible();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  await expect.poll(() => shopAt(page, "keeper"), { message: "Rivet is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 15_000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/counter-${test.info().project.name}.png` });
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Timber's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Timber tokens, or 1 Timber token + 1 crate key");
  await expect(crate).toContainText("The Log Roller");
  if (SHOTS) {
    // The showpiece: from in front of its dais (columns 15-18, rows 3-4), the carved king standing up whole.
    await page.keyboard.press("Escape");
    await expect(crate).toBeHidden();
    // (A step at a time toward it, each square tapped once it's on screen.)
    for (const step of [[12, 6], [14, 6], [16, 6]] as const) {
      await expect(async () => {
        const sq = await shopAt(page, "square", step);
        expect(sq, `${step} on screen`).not.toBeNull();
        await page.mouse.click(sq!.x, sq!.y);
        await expect(room(page)).toHaveAttribute("data-you", step.join(","), { timeout: 4000 });
      }).toPass({ timeout: 20_000 });
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/showpiece-${test.info().project.name}.png` });
  }
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Dash's Kicks (Nov 3): in an admin's town only; its card is its name and Go in; Tick keeps the shop, Dash's Boss Crate with Cheetah Shoes; the halfpipe", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  type Hook = { __townBots?: () => { name: string }[] | null; __townGlide?: (to: string | readonly [number, number]) => void; __townBossBack?: (id: string) => void };
  const bots = async () => (await page.evaluate(() => (window as unknown as Hook).__townBots?.() ?? []))!.map((b) => b.name);
  // A player's town: no store on its lot (the row's look-alike fronts there since Nov 13), no Tick (Dash is in the game for admins first).
  await page.goto("/town?sky=day");
  await townReady(page);
  await page.evaluate(() => (window as unknown as Hook).__townGlide?.([41, 39]));
  await page.waitForTimeout(1500);
  expect(await homeAt(page, "dash")).toBeNull();
  expect(await bots()).toContain("Glim (bot)");
  expect(await bots()).not.toContain("Tick (bot)");
  // An admin's: the store there, Tick among the bots.
  await asAdmin(page);
  for (const sky of SHOTS ? ["night", "day"] : ["day"]) {
    await page.goto(`/town?sky=${sky}`);
    await townReady(page);
    expect(await bots()).toContain("Tick (bot)");
    await page.evaluate(() => (window as unknown as Hook).__townGlide?.("dash"));
    expect(await townTapPoint(page, "home", "dash", 20_000), "the store in view (the glide landed)").not.toBeNull();
    if (SHOTS) {
      // (Day, and night so the neon shows; Dash sent round behind his store, so its front shows whole.)
      await page.evaluate(() => (window as unknown as Hook).__townBossBack?.("dash"));
      await page.waitForTimeout(4000);
      await page.screenshot({ path: `${SHOTS}/town-kicks-${sky}-${test.info().project.name}.png` });
    }
  }
  await goIn(page, "dash", "Dash's Kicks");
  await expect(room(page)).toHaveAttribute("data-room", "dash");
  await expect(page.getByRole("heading", { name: "Dash's Kicks" })).toBeVisible();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  // You start inside zoomed out (the further-out camera), as in every home.
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  await expect.poll(() => shopAt(page, "keeper"), { message: "Tick is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 15_000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/counter-${test.info().project.name}.png` });
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Dash's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Dash tokens, or 1 Dash token + 1 crate key");
  await expect(crate).toContainText("Cheetah Shoes");
  if (SHOTS) {
    // The showpiece: from in front of the halfpipe (columns 15-18, rows 3-4), its skateboard rolling by itself.
    await page.keyboard.press("Escape");
    await expect(crate).toBeHidden();
    // (A step at a time toward it, each square tapped once it's on screen.)
    for (const step of [[12, 6], [14, 6], [16, 6]] as const) {
      await expect(async () => {
        const sq = await shopAt(page, "square", step);
        expect(sq, `${step} on screen`).not.toBeNull();
        await page.mouse.click(sq!.x, sq!.y);
        await expect(room(page)).toHaveAttribute("data-you", step.join(","), { timeout: 4000 });
      }).toPass({ timeout: 20_000 });
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/halfpipe-${test.info().project.name}.png` });
  }
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Hollow Peak (Nov 3): Go in (his line on the card), the cave: in at the mouth, up the passage past the pond, round the bend to the counter; his dog keeps the shop, Hollow's Boss Crate with Hollow's Smog", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/town?sky=night");
  await townReady(page);
  // (Hollow live for everyone, so his cave is too: a player's town. His card keeps his line over "Go in": the next each time.)
  await goIn(page, "hollow", "Hollow Peak");
  await expect(room(page)).toHaveAttribute("data-room", "hollow");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hollow Peak");
  // A dark cave: the chat's words white.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  // In at the mouth, a step in from the way out, zoomed out (the further-out camera, as every home).
  await expect(room(page)).toHaveAttribute("data-you", "14,17");
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  const name = test.info().project.name;
  const still = async (what: string) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  // (The counter is round the bend, out of sight: his tag goes behind the rock with him.)
  await still("mouth");
  /**
   * Walks to `sq`, tapping it once it's on screen; the room's floor only (the rock beside it is never walked on). Aimed once the view
   * rests on you, and done once you've stopped there (viewOnYou): a tap read while the camera glided landed on the dog's picture, the
   * walk to his counter went through (7, 6) (data-you showed it mid-step) and stopped at his card (main, Nov 26).
   */
  const walkTo = async (sq: readonly [number, number]) => {
    await expect(async () => {
      await viewOnYou(page);
      const at = await shopAt(page, "square", sq);
      expect(at, `${sq} on screen`).not.toBeNull();
      await page.mouse.click(at!.x, at!.y);
      await expect(room(page)).toHaveAttribute("data-you", sq.join(","), { timeout: 6000 });
      await viewOnYou(page);
      await expect(room(page)).toHaveAttribute("data-you", sq.join(","));
    }).toPass({ timeout: 30_000 });
  };
  // Up the passage to the pond (the battle spot), then before the tree.
  await walkTo([13, 14]);
  await still("pond");
  await walkTo([15, 10]);
  await still("tree");
  // A tap on the rock walks you beside it, never into it: the passage's west wall.
  const rock = await shopAt(page, "square", [8, 11]);
  if (rock) {
    await page.mouse.click(rock.x, rock.y);
    await expect.poll(async () => (await room(page).getAttribute("data-you"))!, { message: "beside the rock", timeout: 10_000 }).toMatch(/^9,(10|11|12)$/);
  }
  // Round the bend at the back, the hollow opening to the west.
  await walkTo([11, 9]);
  await walkTo([10, 8]);
  await still("bend");
  await walkTo([7, 6]);
  // The dog behind the counter: a tap on him walks you in front of it, the counter between you; his card says "Shopkeeper".
  // (Aimed once you've stopped on (7, 6) and the view rests on you. Two squares from him his card stays shut: you talk from the
  // counter's front only, Nov 21: docs/decisions/2026-11-21-shopkeepers-talk-in-front.md.)
  await viewOnYou(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(() => shopAt(page, "keeper"), { message: "the dog is drawn round the bend" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card.getByRole("heading", { name: "Shopkeeper", exact: true })).toBeVisible();
  await expect(room(page)).toHaveAttribute("data-you", /^[56],5$/);
  await still("counter");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Hollow's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Hollow tokens, or 1 Hollow token + 1 crate key");
  await expect(crate).toContainText("Hollow's Smog");
  await expect(crate).toContainText("You have 0 Hollow tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Hollow tokens" })).toBeDisabled();
  await still("crate");
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  if (SHOTS && process.env.CAVE_VIEWS) {
    // (For the review: in again, the close camera all along the way from the mouth, up the passage, round the bend, to the hollow's back.)
    await goIn(page, "hollow", "Hollow Peak");
    await expect(room(page)).toHaveAttribute("data-you", "14,17");
    await page.getByRole("button", { name: "Zoom in" }).click();
    await still("close-14-17");
    for (const sq of [[13, 15], [12, 13], [12, 11], [11, 9], [10, 8], [9, 8], [8, 7], [7, 7], [6, 6], [5, 6], [4, 5], [3, 4]] as const) {
      await walkTo(sq);
      await still(`close-${sq.join("-")}`);
    }
    await leaveRoom(page);
    await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  }
  expect(errors).toEqual([]);
});

test("Wrangler's Stall (Nov 4): Go in (its card its name and Go in), his barn: the pens, the board on its hay bale, the lanterns; his rooster keeps the shop on the counter, Wrangler's Boss Crate with Pen Pony", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (Wrangler is live for everyone, so his barn is too: a player's town.)
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "pig", "Wrangler's Stall");
  await expect(room(page)).toHaveAttribute("data-room", "pig");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wrangler's Stall");
  // A plank barn in the evening light: the chat's words dark.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  const name = test.info().project.name;
  const still = async (what: string) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  // (Just in the doorway: the barn, the battle spot, the pens' knights hopping, the counter and the rooster on it.)
  await still("room");
  // The rooster on the counter: a tap on him walks you in front of it; his card says "Shopkeeper".
  await expect.poll(() => shopAt(page, "keeper"), { message: "the rooster is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card.getByRole("heading", { name: "Shopkeeper", exact: true })).toBeVisible();
  await expect(room(page)).toHaveAttribute("data-you", /^(9|10),4$/);
  await still("counter");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Wrangler's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Wrangler tokens, or 1 Wrangler token + 1 crate key");
  await expect(crate).toContainText("Pen Pony");
  await expect(crate).toContainText("You have 0 Wrangler tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Wrangler tokens" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Folio's Folded House (Nov 5): Go in (its card its name and Go in), its sanctuary: the clean page, the fountain, the windows' pools drifting, the \"being written\" edge; its paper turtle keeps the shop behind the low counter, Folio's Boss Crate with the Paper Crane", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (Folio is live for everyone, so its sanctuary is too: a player's town.)
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "folio", "Folio's Folded House");
  await expect(room(page)).toHaveAttribute("data-room", "folio");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Folio's Folded House");
  // A room of pale paper: the chat's words dark. It starts at the further-out camera, as every home.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  const name = test.info().project.name;
  const still = async (what: string) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  /** Taps a square and waits until you stand on it. */
  const walkTo = async (sq: readonly [number, number]) => {
    // (Aim once the view rests on you: a square read while the camera glides moves before the tap lands. viewOnYou, above.)
    await viewOnYou(page);
    await expect.poll(() => shopAt(page, "square", sq), { message: `square ${sq} drawn` }).not.toBeNull();
    const at = (await shopAt(page, "square", sq))!;
    await page.mouse.click(at.x, at.y);
    await expect(room(page)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 20_000 });
  };
  // (Just inside the door: the clean page and its marks ahead, the shop at the back.)
  await still("door");
  await walkTo([10, 12]);
  await still("page");
  await walkTo([7, 9]);
  await still("fountain");
  // The turtle behind the counter: a tap on it walks you up to the counter; its card says "Shopkeeper", no name.
  await expect.poll(() => shopAt(page, "keeper"), { message: "the turtle is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.getByRole("heading")).toHaveText(["Shopkeeper"]);
  await expect(room(page)).toHaveAttribute("data-you", /^(9|10),4$/);
  await still("counter");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Folio's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Folio tokens, or 1 Folio token + 1 crate key");
  // (Its ride first among the prizes.)
  await expect(crate.locator(".shop-prize-name").first()).toHaveText("Paper Crane");
  await expect(crate).toContainText("You have 0 Folio tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Folio tokens" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();
  // The "being written" edge: the west-back corner, the margin line, the sketched lantern and lattice. (Three hops: from the counter the
  // corner is off a phone's screen, and from its front, a row nearer since Nov 21, so is (6, 8).)
  await walkTo([8, 6]);
  await walkTo([6, 8]);
  await walkTo([3, 6]);
  await still("edge");
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Smudgy's Art Gallery (Nov 6): Go in, his paint studio: the life class (the knight turning, eight painters at their easels), the cloth-covered table on the drop cloth, the sculptures; the gallery owner keeps the shop behind the counter, Smudgy's Boss Crate with the Brush Ride", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (Smudgy is live for everyone, so his studio is too: a player's town.)
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "smudgy", "Smudgy's Art Gallery");
  await expect(room(page)).toHaveAttribute("data-room", "smudgy");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Smudgy's Art Gallery");
  // A dark room of deep paint: the chat's words light.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  const name = test.info().project.name;
  const still = async (what: string) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  const walkTo = async (sq: readonly [number, number]) => {
    // (Aim once the view rests on you: a square read while the camera glides moves before the tap lands. viewOnYou, above.)
    await viewOnYou(page);
    await expect.poll(() => shopAt(page, "square", sq), { message: `square ${sq} drawn` }).not.toBeNull();
    const at = (await shopAt(page, "square", sq))!;
    await page.mouse.click(at.x, at.y);
    await expect(room(page)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 20_000 });
  };
  // (Just inside the door: the drop cloth and its covered table ahead, the life class behind it, the shop at the back.)
  await still("door");
  await walkTo([11, 16]);
  await still("table");
  await walkTo([9, 11]);
  await still("life-class");
  // The gallery owner behind the counter: a tap on it walks you up to the counter; its card says "Shopkeeper", no name.
  await expect.poll(() => shopAt(page, "keeper"), { message: "the gallery owner is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.getByRole("heading")).toHaveText(["Shopkeeper"]);
  await still("counter");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Smudgy's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Smudgy tokens, or 1 Smudgy token + 1 crate key");
  await expect(crate.locator(".shop-prize-name").first()).toHaveText("Brush Ride");
  await expect(crate).toContainText("You have 0 Smudgy tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Smudgy tokens" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();
  // The sculptures: the rook on its plinth in the west-back corner, a canvas stack and the easel by it.
  await walkTo([6, 6]);
  await walkTo([3, 5]);
  await still("sculptures");
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

type CrewHook = {
  __shopCrew?: () => {
    lift: { at: [number, number]; anim: string; waiting: boolean; leg: number };
    forklift: { at: [number, number]; anim: string; waiting: boolean; leg: number };
    pallet: string;
    figs: { name: string; anim: string; at: [number, number]; flip: boolean; up: number }[];
    you: [number, number];
  } | null;
};
const crew = (p: Page) => p.evaluate(() => (window as unknown as CrewHook).__shopCrew?.() ?? null);

test("Grex's Fireworks (Nov 4): Go in (its card its name and Go in), his warehouse: the racking, the board on its crates, the crew at work; the dealer keeps the shop in his corner, Grex's Boss Crate with Giraffe Gallop; the scissor lift waits while you stand in its way and goes on once you step aside", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (Grex is live for everyone, so his warehouse is too: a player's town.)
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "grex", "Grex's Fireworks");
  await expect(room(page)).toHaveAttribute("data-room", "grex");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grex's Fireworks");
  // Bright concrete under the lamps: the chat's words dark.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  const name = test.info().project.name;
  const still = async (what: string) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  // The crew: the two leaners, the clipboard guy and the dozer at their places, the lift and the forklift on their loops, the pallet.
  const c0 = (await crew(page))!;
  expect(c0.figs.map((f) => f.name).sort()).toEqual(["crew-c", "crew-d", "forklift", "leaner-a", "leaner-b", "lift", "pallet"]);
  expect(c0.lift.at[1]).toBe(5);
  await still("room");
  // The dealer in his corner: a tap on him walks you in front of him; his card says "Shopkeeper".
  await expect.poll(() => shopAt(page, "keeper"), { message: "the dealer is drawn" }).not.toBeNull();
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  const from = await room(page).getAttribute("data-you");
  const tapDealer = async () => {
    const at = (await shopAt(page, "keeper"))!;
    await page.mouse.click(at.x, at.y);
  };
  await tapDealer();
  // (The forklift can roll into your way: you stop where you are, and a second tap goes round it (grex-crew-scene.ts, `beforeYou`; one tap in
  // forty, Dec 23). A tap that doesn't set you off at all still fails.)
  const came = await card.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  if (!came) {
    await expect(room(page), "the tap set you off").not.toHaveAttribute("data-you", from!);
    await viewOnYou(page);
    await tapDealer();
  }
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.getByRole("heading", { name: "Shopkeeper", exact: true })).toBeVisible();
  await expect(room(page)).toHaveAttribute("data-you", /^(16|17),4$/);
  await still("dealer");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Grex's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Grex tokens, or 1 Grex token + 1 crate key");
  await expect(crate).toContainText("Giraffe Gallop");
  await expect(crate).toContainText("You have 0 Grex tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Grex tokens" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();
  // In the lift's way: stand on its row, a square past its next stop, and it waits for you (Eric, Nov 4: "If you block it, it stops");
  // step aside and it goes on ("If you move out of the way, it starts moving again").
  const walkTo = async (sq: readonly [number, number]) => {
    await viewOnYou(page);
    await expect.poll(() => shopAt(page, "square", sq), { message: `(${sq}) is on screen` }).not.toBeNull();
    const xy = (await shopAt(page, "square", sq))!;
    await page.mouse.click(xy.x, xy.y);
    await expect(room(page)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 30_000 });
  };
  // (From his front, on row 4 since Nov 21, a step back to row 6 first: (12, 6) is off a phone's screen from there.)
  for (const sq of [[15, 6], [12, 6], [9, 6], [7, 6]] as const) await walkTo(sq);
  // (Once it's back at the west end of its row: from there its next stop is (6, 5), and you'll stand on the square after it.)
  await expect.poll(async () => (await crew(page))!.lift.at[0], { message: "the lift at its row's west end", timeout: 40_000 }).toBeLessThanOrEqual(5.5);
  await walkTo([7, 5]);
  await expect.poll(async () => (await crew(page))!.lift.waiting, { message: "the lift waits for you", timeout: 40_000 }).toBe(true);
  const held = (await crew(page))!.lift;
  expect([5, 6]).toContain(held.at[0]);
  await page.waitForTimeout(1500);
  expect((await crew(page))!.lift, "still waiting, where it was").toMatchObject({ waiting: true, at: held.at });
  await still("blocked");
  await walkTo([7, 7]);
  await expect.poll(async () => (await crew(page))!.lift.waiting, { message: "it goes on", timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await crew(page))!.lift.at[0], { message: "it moves", timeout: 10_000 }).not.toBe(held.at[0]);
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

type ElvesHook = {
  elves: { name: string; at: [number, number]; up: number; anim: string; waiting: boolean }[];
  taken: [number, number][];
  you: [number, number];
  waiting: [number, number] | null;
  pairT: number;
  trail: { x: number; y: number; up: number; sy: number; z: number; t: number }[];
};
/** Ginger's igloo's elves and your figure as drawn frame by frame (`clear`: start the trail afresh). */
const elvesOf = (p: Page, clear = false) => p.evaluate((c) => (window as unknown as { __shopElves?: (c: boolean) => ElvesHook | null }).__shopElves?.(c) ?? null, clear);

test("Ginger Igloo (Nov 5): Go in (its card its name and Go in), the round igloo: the candy wall, the catwalk and its two staircases, the elves at work; the shopkeeper elf keeps the shop, Ginger's Boss Crate with the Candy Cane Sled; you run up one staircase, along the catwalk and down the other, by taps and by the arrow keys, your feet on the steps all the way; an elf waits while you stand in its way and goes on once you step aside", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(360_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (Ginger is live for everyone, so his igloo is too: a player's town.)
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "gingerbread", "Ginger Igloo");
  await expect(room(page)).toHaveAttribute("data-room", "gingerbread");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ginger Igloo");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  const name = test.info().project.name;
  const still = async (what: string, wait = 600) => {
    if (!SHOTS) return;
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  // The elves: the three walkers and the dispensing pair, all on the floor or the levels' curve.
  const e0 = (await elvesOf(page))!;
  expect(e0.elves.map((e) => e.name)).toEqual(["red", "green", "blue", "box", "pad"]);
  await still("room", 1200);
  // The shopkeeper elf behind his stand: a tap on him walks you in front of it; his card says "Shopkeeper".
  await expect.poll(() => shopAt(page, "keeper"), { message: "the shopkeeper is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.getByRole("heading", { name: "Shopkeeper", exact: true })).toBeVisible();
  await still("shopkeeper");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Ginger's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Ginger tokens, or 1 Ginger token + 1 crate key");
  await expect(crate).toContainText("Candy Cane Sled");
  await expect(crate).toContainText("You have 0 Ginger tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Ginger tokens" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();

  const tapTo = async (sq: readonly [number, number]) => {
    await viewOnYou(page);
    // (On the shopkeeper's talk square his card is open: closed first, or the tap would close it.)
    if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
    await expect.poll(() => shopAt(page, "square", sq), { message: `(${sq}) is on screen` }).not.toBeNull();
    const xy = (await shopAt(page, "square", sq))!;
    await page.mouse.click(xy.x, xy.y);
    await expect(room(page)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 30_000 });
  };
  // (The pair work the lower row's middle and east bins from about 8 to 22 s into their loop, clear of the west stairs, the catwalk
  // and, until 22 s, the east stairs: you go up and over then.)
  const clear = async () => expect.poll(async () => (await elvesOf(page))!.pairT, { message: "the pair at the lower row's east bins", timeout: 60_000, intervals: [200] }).toBeGreaterThan(7500);
  await tapTo([7, 9]);
  // (Their loop is 48 s of the room's own clock, which counts at most 0.1 s a frame: on a loaded runner 58 s moved it 37 (Dec 22), so
  // the wait has room for a third of real speed.)
  await expect.poll(async () => (await elvesOf(page))!.pairT, { message: "the pair's loop back at its start", timeout: 150_000, intervals: [200] }).toBeLessThan(3000);
  await clear();
  // (`data-you` names your square as soon as you're on it, before your figure has finished its step there: a lift is read from the
  // last frame drawn once your feet are on the square's middle.)
  const settled = async (sq: readonly [number, number]) => {
    const at = async () => (await elvesOf(page))!.trail.at(-1)!;
    await expect.poll(async () => { const f = await at(); return Math.hypot(f.x - sq[0], f.y - sq[1]) < 0.01; }, { message: `your feet on (${sq})`, timeout: 10_000, intervals: [100] }).toBe(true);
    return at();
  };
  // Up the west stairs by taps: onto the low step from its foot, then the high step. Your feet on the step's height (the curve's).
  await elvesOf(page, true);
  await tapTo([5, 6]);
  await tapTo([6, 5]);
  await still("on-stair", 300);
  const onStair = await settled([6, 5]);
  expect(onStair.up, "on the high step: its middle between the steps 30 and 35 px up").toBeGreaterThan(30);
  expect(onStair.up).toBeLessThan(35);
  // A tap on a deck square as it's drawn (up on the catwalk) walks you along it.
  await tapTo([9, 4]);
  await still("on-catwalk", 300);
  expect((await settled([9, 4])).up, "on the deck").toBe(40);
  // Down the east stairs to their foot: along the catwalk round its curve onto the high step, then a tap on the floor at the foot
  // walks you down (never off the deck's front). (The camera follows you: each square tapped once it's on screen.)
  await tapTo([11, 4]);
  await tapTo([13, 5]);
  await tapTo([14, 6]);
  await still("stair-foot", 300);
  expect((await settled([14, 6])).up, "back on the floor").toBe(0);
  const t1 = (await elvesOf(page))!.trail;
  // Every frame of the way: never off the chain (no square in front of the deck), and the lift never jumps for how far you went.
  /** The floor square a point is well inside (not on its edge, where the catwalk's diagonal steps cross a corner), or "". */
  const sqOf = (x: number, y: number) => (Math.abs(x - Math.round(x)) < 0.45 && Math.abs(y - Math.round(y)) < 0.45 ? `${Math.round(x)},${Math.round(y)}` : "");
  let most = 0;
  for (let i = 1; i < t1.length; i++) {
    const a = t1[i - 1]!;
    const b = t1[i]!;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    most = Math.max(most, Math.abs(b.up - a.up) - 40 * d);
    expect(["8,5", "9,5", "10,5", "11,5", "6,6", "13,6"], `frame ${i}: never in front of the deck or under the high steps`).not.toContain(b.up > 0 ? sqOf(b.x, b.y) : "");
  }
  expect(most, "no pops: the lift changes no faster than the steps rise").toBeLessThanOrEqual(0.05);
  expect(Math.max(...t1.map((p) => p.up)), "up on the deck on the way").toBe(40);

  // By the arrow keys: up from the east foot climbs on, left runs along the flight and the catwalk; up does nothing on the deck.
  await clear();
  await elvesOf(page, true);
  await page.keyboard.down("ArrowUp");
  await expect(room(page)).toHaveAttribute("data-you", "14,5", { timeout: 10_000 });
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowLeft");
  // (A step is 90 ms: watched every frame in the page, and let go there in that frame. A key let go from here lands late on a loaded runner,
  // and you're down the west stairs by then, Dec 22.)
  // (10,4 or any catwalk square west of it: on a loaded machine a frame can carry two steps, so 10,4 itself may never be seen.)
  await page.waitForFunction(() => {
    if (!["10,4", "9,4", "8,4", "7,5"].includes(document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")?.dataset.you ?? "")) return false;
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowLeft", code: "ArrowLeft" }));
    return true;
  }, null, { timeout: 10_000 });
  await page.keyboard.up("ArrowLeft");
  await page.waitForTimeout(400);
  const keyed = (await room(page).getAttribute("data-you"))!;
  expect(["10,4", "9,4", "8,4", "7,5"], "it stops on the catwalk once the key's let go (any of its squares west of where it was let go: a loaded machine may take a step or two more)").toContain(keyed);
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(500);
  await page.keyboard.up("ArrowUp");
  await expect(room(page)).toHaveAttribute("data-you", keyed);
  await page.keyboard.down("ArrowDown");
  await page.waitForTimeout(500);
  await page.keyboard.up("ArrowDown");
  await expect(room(page), "down on the deck: not off its front edge").toHaveAttribute("data-you", keyed);
  const t2 = (await elvesOf(page))!.trail;
  for (let i = 1; i < t2.length; i++) expect(Math.abs(t2[i]!.up - t2[i - 1]!.up) - 40 * Math.hypot(t2[i]!.x - t2[i - 1]!.x, t2[i]!.y - t2[i - 1]!.y), `frame ${i}`).toBeLessThanOrEqual(0.05);
  // Back down the west stairs by taps.
  await tapTo([7, 5]);
  await tapTo([5, 7]);

  // In an elf's way: the red walker goes up and down column 6 by the sack, between (6, 11.3) and (6, 8.6). Stand on (6, 9) and he
  // waits for you (Eric, Nov 4, of Grex's crew: "If you block it, it stops"); step aside and he goes on.
  // (Dec 4: by (6, 7), so (6, 9) is straight down the screen from you: one column over it's under a phone's 44 px arrow keys.)
  await tapTo([6, 7]);
  await tapTo([6, 9]);
  const red = async () => (await elvesOf(page))!.elves.find((e) => e.name === "red")!;
  await expect.poll(async () => (await red()).waiting, { message: "the red walker waits for you", timeout: 30_000 }).toBe(true);
  const held = await red();
  await page.waitForTimeout(1200);
  expect(await red(), "still waiting, where he was").toMatchObject({ waiting: true, at: held.at });
  await still("elf-blocked", 0);
  await tapTo([5, 8]);
  await expect.poll(async () => (await red()).waiting, { message: "he goes on", timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await red()).at, { message: "he moves", timeout: 10_000 }).not.toEqual(held.at);
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  expect(errors).toEqual([]);
});

test("Big Boy's Crib (Nov 2): Go in, Blocky's crate with Big Boy's Buggy; the chat's words dark over the nursery", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/town?sky=night");
  await townReady(page);
  await goIn(page, "bigboy", "Big Boy's Crib");
  await expect(room(page)).toHaveAttribute("data-room", "bigboy");
  await expect(page.getByRole("heading", { name: "Big Boy's Crib" })).toBeVisible();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");
  // Up the walkway to the counter (the ball pit round it is solid): the Shopkeeper's card.
  await expect.poll(() => shopAt(page, "keeper"), { message: "the Shopkeeper is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 15_000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/bigboy-counter-${test.info().project.name}.png` });
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Big Boy's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Big Boy tokens, or 1 Big Boy token + 1 crate key");
  await expect(crate).toContainText("Big Boy's Buggy");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/bigboy-crate-${test.info().project.name}.png` });
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

/** A drag from `from` to `to`: a finger (real touch events) on the phone, the mouse on the computer. */
async function dragBy(p: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  if (test.info().project.name === "phone") {
    const cdp = await p.context().newCDPSession(p);
    const point = (x: number, y: number) => [{ x, y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(from.x, from.y) });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    return;
  }
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  await p.mouse.move(to.x, to.y, { steps: 8 });
  await p.mouse.up();
}

/**
 * How far what's drawn at `at()` moves for a drag that starts on it and goes `dx`, `dy` pixels: down, back up, then right. What's
 * under the finger follows it (the same sign, about as far), as the town's map does.
 */
async function followsFinger(p: Page, at: () => Promise<{ x: number; y: number } | null>, d: number) {
  const moved: { dx: number; dy: number; x: number; y: number }[] = [];
  for (const [dx, dy] of [
    [0, d],
    [0, -d],
    [d, 0],
  ] as const) {
    const a = (await at())!;
    await dragBy(p, a, { x: a.x + dx, y: a.y + dy });
    const b = (await at())!;
    moved.push({ dx, dy, x: b.x - a.x, y: b.y - a.y });
  }
  for (const m of moved) {
    const finger = m.dx || m.dy;
    const got = m.dx ? m.x : m.y;
    // (Perspective stretches it a little, so not exactly the finger's: the same way, and about as far.)
    expect(got / finger, `the drawn point follows the finger (${JSON.stringify(moved)})`).toBeGreaterThan(0.4);
    expect(got / finger).toBeLessThan(2.5);
  }
  return moved;
}

test("inside, a drag looks around (Eric, Nov 2: \"when I drag from down to up, it should be the same as the town movement\"): what's under the finger follows it, both ways", async ({ page }) => {
  // (The old town's half went with it, Nov 13: there a drag moved the map under the finger; the street town's drag turns the camera round
  // you (e2e/town-fixed.spec.ts, the look round).)
  await page.goto("/town?sky=day");
  await townReady(page);
  const d = Math.round(((await town(page).boundingBox())!.height * 0.1) / 2) * 2;
  // Inside Babur's tent: a square in front of you, dragged down, up and sideways, follows the finger.
  await goIn(page, "tiger", "Babur's Circus");
  await expect.poll(async () => (await shopCam(page))?.zoom).toBe(1);
  await page.waitForTimeout(800); // (the camera's spring settles on you)
  const square = async () => (await shopAt(page, "square", [10, 15])) ?? (await shopAt(page, "square", [10, 13]));
  await followsFinger(page, square, d);
});

/**
 * Eric's rule (Nov 5: "if you hold up in one of the rooms, it actually gave you the kind of sensation you're running down. So it's
 * flipped"): in every room, Up (the key, W, or the on-screen arrow) moves you up the screen and looks it; Down the reverse; Left and
 * Right go left and right on screen. The rooms: Babur's Circus (an ordinary shop), Alfil's Pyramid (its marks laid out across) and
 * Hollow Peak (the cave), on foot and on a ride; by the keyboard and by the on-screen arrows. For each: the square you end on is drawn
 * up / down / left / right of where you were (both read in the same frame), your figure's feet move that way on screen as you go, and
 * on a ride the view drawn while moving is its back going up, its front going down, its side (facing that way) across.
 */
const KEY_ROOMS = [
  ["tiger", "Babur's Circus"],
  ["alfil", "Alfil's Pyramid"],
  ["hollow", "Hollow Peak"],
] as const;
type Way = "up" | "down" | "left" | "right";
const KEY_OF: Record<Way, string> = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };

/** Holds `way` (a key, or the on-screen arrow) until you're a square on, then lets go; checks you went that way on the screen. */
async function screenWay(p: Page, way: Way, by: "key" | "pad", ride: boolean) {
  const label = `${way} by ${by === "key" ? "the key" : "the on-screen arrow"}${ride ? " on a ride" : ""}`;
  const from = (await room(p).getAttribute("data-you"))!;
  // (Every frame from the press: your feet on screen, and on a ride the view drawn while moving and which way its side faces.)
  await p.evaluate(() => {
    const w = window as unknown as { __shopRide?: () => { anim: string; view: number; facing: number; foot: [number, number] | null } | null; __way: { foot: number[][]; moves: string[]; on: boolean } };
    w.__way = { foot: [], moves: [], on: true };
    const tick = () => {
      if (!w.__way.on || !w.__shopRide) return;
      const r = w.__shopRide();
      if (r?.foot) w.__way.foot.push(r.foot);
      if (r?.anim === "move") w.__way.moves.push(`${r.view}:${r.facing}`);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const pad = by === "pad" ? (await p.locator(`.town-key-${way}`).boundingBox())! : null;
  // (A step is about 90 ms: let go in the page, the frame you're a square on, so you stop a square or two on with both in view.)
  await p.evaluate(([f, code, way]) => {
    const w = window as unknown as { __wayOff: boolean };
    w.__wayOff = false;
    const tick = () => {
      if (document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")?.dataset.you === f) return void requestAnimationFrame(tick);
      if (code) window.dispatchEvent(new KeyboardEvent("keyup", { code }));
      else document.querySelector(`.town-key-${way}`)!.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      w.__wayOff = true;
    };
    requestAnimationFrame(tick);
  }, [from, pad ? "" : KEY_OF[way], way] as const);
  if (pad) {
    await p.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2);
    await p.mouse.down();
  } else await p.keyboard.down(KEY_OF[way]);
  await p.waitForFunction(() => (window as unknown as { __wayOff: boolean }).__wayOff, null, { timeout: 10_000 });
  if (pad) await p.mouse.up();
  else await p.keyboard.up(KEY_OF[way]);
  // (Stopped: the step in progress ends, then the camera's spring settles on you.)
  await expect.poll(async () => (await p.evaluate(() => (window as unknown as Hooks).__shopRide?.()?.anim)) !== "move" || !ride, { timeout: 10_000 }).toBe(true);
  await p.waitForTimeout(250);
  const to = (await room(p).getAttribute("data-you"))!;
  const [a, b] = [from, to].map((s) => s.split(",").map(Number) as [number, number]);
  // The square you end on, drawn where the screen puts it: that way of where you were, both read in the same frame.
  const xy = await p.evaluate(([a, b]) => { const h = (window as unknown as Hooks).__shopAt!; return [h("square", a), h("square", b)]; }, [a, b] as const);
  expect(xy[0], `${label}: where you were (${from}) still on screen`).not.toBeNull();
  expect(xy[1], `${label}: where you are (${to}) on screen`).not.toBeNull();
  const dx = xy[1]!.x - xy[0]!.x;
  const dy = xy[1]!.y - xy[0]!.y;
  const msg = `${label}: ${from} -> ${to}, on screen dx ${dx.toFixed(1)} dy ${dy.toFixed(1)}`;
  if (way === "up") expect(dy, msg).toBeLessThan(-5);
  if (way === "down") expect(dy, msg).toBeGreaterThan(5);
  if (way === "left") expect(dx, msg).toBeLessThan(-5);
  if (way === "right") expect(dx, msg).toBeGreaterThan(5);
  // (Straight that way: the other axis barely moves; the ground's curve drops a far square a little: camera.ts `proj`.)
  if (way === "up" || way === "down") expect(Math.abs(dx), msg).toBeLessThan(2 + 0.1 * Math.abs(dy));
  else expect(Math.abs(dy), msg).toBeLessThan(2 + 0.1 * Math.abs(dx));
  const seen = await p.evaluate(() => { const w = (window as unknown as { __way: { foot: number[][]; moves: string[]; on: boolean } }).__way; w.on = false; return w; });
  // Your figure's feet on screen as you went: up the screen for up (the camera follows, so they lead it a little, then it catches up).
  const ys = seen.foot.map((f) => f[1]!);
  const xs = seen.foot.map((f) => f[0]!);
  if (way === "up") expect(Math.min(...ys) - ys[0]!, `${label}: your feet go up the screen`).toBeLessThan(-2);
  if (way === "down") expect(Math.max(...ys) - ys[0]!, `${label}: your feet go down the screen`).toBeGreaterThan(2);
  if (way === "up") expect(Math.max(...ys) - ys[0]!, `${label}: never down the screen`).toBeLessThan(1);
  if (way === "down") expect(Math.min(...ys) - ys[0]!, `${label}: never up the screen`).toBeGreaterThan(-1);
  if (way === "left") expect(Math.max(...xs) - xs[0]!, `${label}: never right`).toBeLessThan(1);
  if (way === "right") expect(Math.min(...xs) - xs[0]!, `${label}: never left`).toBeGreaterThan(-1);
  // On a ride, the view drawn while moving: its back going up, its front going down, its side across (facing that way).
  if (ride) {
    const want = way === "up" ? ["1:1", "1:-1"] : way === "down" ? ["2:1", "2:-1"] : way === "left" ? ["0:-1"] : ["0:1"];
    expect(seen.moves.length, `${label}: its move drawn`).toBeGreaterThan(0);
    for (const m of new Set(seen.moves)) expect(want, `${label}: the view drawn while moving (view:facing) ${[...new Set(seen.moves)].join(" ")}`).toContain(m);
  }
}

for (const ride of [false, true])
  test(`Eric's rule (Nov 5): up is up the screen in every room: Up, Down, Left and Right go that way on screen, by the keys and the on-screen arrows, in Babur's Circus, Alfil's Pyramid and Hollow Peak, ${ride ? "on a ride (its back going up, its front going down)" : "on foot"}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (ride) {
      await page.goto("/");
      // (Your profile: "View profile" on your card on a phone, the side menu's Profile on a computer.)
      await expect(page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first()).toBeVisible();
      // (No crate holds a ride yet: given straight, as only admins have them.)
      const [chirp] = await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 0 }]);
      await wearItem(page, "ride", chirp!);
    }
    await page.goto("/town?sky=day");
    await townReady(page);
    if (ride) await expect.poll(async () => (await page.evaluate(() => (window as unknown as Hooks).__townRide!().you)).ready, { message: "your ride's frames are ready", timeout: 30_000 }).toBe(true);
    for (const [id, name] of KEY_ROOMS) {
      await goIn(page, id, name);
      if (ride) await expect.poll(async () => (await page.evaluate(() => (window as unknown as Hooks).__shopRide?.()?.ride ?? null))).toBe("riding-chirp");
      await page.waitForTimeout(800); // (the camera's spring settles on you)
      // (Up first: you start a step in from the door. Then back down, and across both ways.)
      for (const by of ["key", "pad"] as const) for (const way of ["up", "down", "left", "right"] as const) await screenWay(page, way, by, ride);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/room-keys-${id}-${ride ? "ride" : "foot"}-${test.info().project.name}.png` });
      await leaveRoom(page);
      await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
      await townReady(page);
    }
    expect(errors).toEqual([]);
  });

test("on a ride (Eric, Nov 2: \"your rider goes in with you\"): inside you're on it, its idle standing and its move walking, its back going up to the counter; you come out still on it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first()).toBeVisible();
  // (No crate holds a ride yet: given straight, as only admins have them.)
  const [chirp] = await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 0 }]);
  await wearItem(page, "ride", chirp!);
  await page.goto("/town?sky=day");
  await townReady(page);
  const townRide = () => page.evaluate(() => (window as unknown as Hooks).__townRide!().you);
  await expect.poll(async () => (await townRide()).ready, { message: "your ride's frames are ready", timeout: 30_000 }).toBe(true);
  const outside = await townRide();
  await goIn(page, "tiger", "Babur's Circus");
  const ride = () => page.evaluate(() => (window as unknown as Hooks).__shopRide?.() ?? null);
  // Inside, standing a step in from the door: on it, its idle, facing the counter (its back), at its own pace as outside.
  await expect.poll(async () => (await ride())?.anim).toBe("idle");
  expect(await ride()).toMatchObject({ ride: "riding-chirp", view: 1, stepMs: outside.stepMs });
  // Walking up to the Shopkeeper: its move, frame after frame; standing there, its idle again.
  await page.evaluate(() => {
    const w = window as unknown as { __shopRide?: () => { anim: string; frame: number; view: number } | null; __seen: Set<string> };
    w.__seen = new Set();
    const tick = () => {
      // (Until you go out: the hook goes with the room.)
      if (!w.__shopRide) return;
      const r = w.__shopRide();
      if (r?.anim) w.__seen.add(`${r.anim}:${r.frame}:${r.view}`);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await talk(page);
  await expect(room(page)).toHaveAttribute("data-you", "12,3");
  await expect.poll(async () => (await ride())?.anim).toBe("idle");
  const seen = await page.evaluate(() => [...(window as unknown as { __seen: Set<string> }).__seen]);
  const moves = seen.filter((k) => k.startsWith("move:"));
  expect(new Set(moves.map((k) => k.split(":")[1])).size, `its move's frames: ${seen.join(" ")}`).toBeGreaterThan(1);
  // (Up the room toward the counter: its back, as walking up the screen in the town.)
  expect(moves.some((k) => k.endsWith(":1")), `its back going up: ${seen.join(" ")}`).toBe(true);
  // Out by the back button (a computer: the door, no bar since Nov 7): in the town again, still on it.
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await townReady(page);
  expect(await townRide()).toMatchObject({ ride: "riding-chirp", ready: true });
  expect(errors).toEqual([]);
});

test("boss tokens: an admin gives himself Babur tokens and a crate key in the Crates tab, buys Babur's crate both ways (into the inventory, Nov 2), then opens both there with the usual strip; the counts follow", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await asServerAdmin(page);
  // The Crates tab: your keys (counted now), your crates, and every boss's token with how many you have (none: greyed).
  await page.goto("/shop?crates");
  const crates = page.locator(".crates");
  await expect(crates.getByTestId("keys-stat").locator("b")).toHaveText("0");
  const babur = crates.locator('.token-cell[data-boss="tiger"]');
  await expect(babur.locator(".token-count")).toHaveText("0");
  await expect(babur).toHaveClass(/none/);
  // The admin's test grants: a key, then Babur's tokens.
  const grants = page.getByRole("region", { name: "Admin test grants" });
  // (The page in its order, Nov 25: keys and crates, Ready to open, Boss tokens, More crates, and the admin's grants last of all, so the
  // page above them is what every player sees.)
  expect(await crates.evaluate((el) => [...el.children].filter((c) => c.matches("section")).map((c) => c.getAttribute("aria-label")))).toEqual(["Ready to open", "Boss tokens", "More crates", "Admin test grants"]);
  expect(await grants.evaluate((el) => el === el.parentElement!.lastElementChild)).toBe(true);
  await grants.getByRole("button", { name: "+1 crate key" }).click();
  await expect(crates.getByTestId("keys-stat").locator("b")).toHaveText("1");
  // (Coins, Dec 22: the count at the top follows at once.)
  const coins = async () => Number((await page.locator(".shop-coins-buy").textContent())!.replace(/\D/g, ""));
  const had = await coins();
  await grants.getByRole("button", { name: "+100,000 coins" }).click();
  await expect.poll(coins).toBe(had + 100_000);
  await grants.getByRole("combobox", { name: "Boss" }).selectOption("tiger");
  await grants.getByRole("button", { name: "+3 tokens" }).click();
  await expect(babur.locator(".token-count")).toHaveText("3");
  await grants.getByRole("button", { name: "+1 token" }).click();
  await expect(babur.locator(".token-count")).toHaveText("4");
  await expect(babur).not.toHaveClass(/none/);
  await expect(babur.locator(".token-art")).toHaveAttribute("data-drawn", "1");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/inventory-tokens-${test.info().project.name}.png` });

  // Babur's tent: the card has the real counts, both ways open.
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "tiger", "Babur's Circus");
  await talk(page);
  const crate = page.getByRole("dialog", { name: "Babur's Boss Crate", exact: true });
  await expect(crate).toContainText("You have 4 Babur tokens and 1 crate key.");
  await expect(crate).toContainText("+ 24 Beta Crate items, Common to Epic");
  const byTokens = crate.getByRole("button", { name: "Buy with 3 Babur tokens" });
  const byKey = crate.getByRole("button", { name: "Buy with 1 Babur token + 1 crate key" });
  await expect(byTokens).toBeEnabled();
  await expect(byKey).toBeEnabled();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/shop-card-counts-${test.info().project.name}.png` });
  const before = (await crate.boundingBox())!;
  const answer = crate.locator(".shop-msg");
  // With 3 tokens: the crate goes into your inventory, unopened (Eric, Nov 2: "it says when you buy it it's in your inventory"); 1
  // token and the key left, so only the key's way stays open.
  await byTokens.click();
  await expect(answer).toHaveText("Babur's Boss Crate is in your inventory.");
  // (Its pop-up, Nov 12: Later keeps it in the inventory; Boingo's test below checks the pop-up itself.)
  const got = page.getByRole("dialog", { name: "You got Babur's Boss Crate!", exact: true });
  await got.getByRole("button", { name: "Later" }).click();
  await expect(got).toBeHidden();
  await expect(crate).toContainText("You have 1 Babur token and 1 crate key.");
  await expect(byTokens).toBeDisabled();
  await expect(byKey).toBeEnabled();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/shop-card-after-buy-${test.info().project.name}.png` });
  // With the token and the key: nothing left, both ways greyed.
  await byKey.click();
  await expect(crate).toContainText("You have 0 Babur tokens and 0 crate keys.");
  await expect(answer).toHaveText("Babur's Boss Crate is in your inventory.");
  await got.getByRole("button", { name: "Later" }).click();
  await expect(got).toBeHidden();
  await expect(byKey).toBeDisabled();
  await expect(byTokens).toBeDisabled();
  // (The answer's row was there all along: the card didn't grow.)
  expect((await crate.boundingBox())!.height).toBeCloseTo(before.height, 0);
  // Two of Babur's crates held, unopened: no item from them yet; nothing left to spend.
  type LockerNow = { items: { id: string; def: string }[]; tokens: Record<string, number>; keys: number; bossCrates: Record<string, number> };
  const lockerNow = async () => (await (await page.request.get("/api/locker")).json()) as LockerNow;
  const mine = (l: LockerNow) => l.items.filter((i) => !i.id.startsWith("admin:"));
  let locker = await lockerNow();
  expect(mine(locker)).toHaveLength(0);
  expect([locker.tokens, locker.keys, locker.bossCrates]).toEqual([{}, 0, { "boss-tiger": 2 }]);

  // The inventory (the Crates tab): Babur's crate with the other crates, "You have 2". "Show unowned" unchecked (Eric, Nov 24): only the
  // boss crates you hold; checked, every one (Puddles' greyed, "You have none"), and remembered on this device.
  await page.goto("/shop?crates");
  const row = page.locator('.boss-crate-row[data-crate="boss-tiger"]');
  await expect(row).toContainText("Babur's Boss Crate");
  await expect(row).toContainText("You have 2");
  await expect(row).not.toHaveClass(/none/);
  const unowned = page.getByRole("checkbox", { name: "Show unowned" });
  await expect(unowned).not.toBeChecked();
  await expect(page.locator(".boss-crate-row")).toHaveCount(1);
  if (SHOTS) {
    await unowned.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/inventory-boss-crates-${test.info().project.name}.png` });
  }
  await unowned.check();
  await expect(page.locator('.boss-crate-row[data-crate="boss-gardener"]')).toContainText("You have none");
  await expect(page.locator('.boss-crate-row[data-crate="boss-gardener"]')).toHaveClass(/none/);
  expect(await page.locator(".boss-crate-row").count()).toBeGreaterThan(1);
  if (SHOTS) {
    await row.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/inventory-boss-crates-unowned-${test.info().project.name}.png` });
  }
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Show unowned" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Show unowned" }).uncheck();
  await expect(page.locator(".boss-crate-row")).toHaveCount(1);
  // Open it as any crate opens: the strip spins, then the reveal (an item from Babur's crate).
  await row.click();
  // (Its rider tile, Dec 5: Rider 2%, the five crate riders at 0.40% each, and the boss's ride's colors.)
  const riderRow = page.locator('.tier-row[data-tier="rider"]');
  await expect(riderRow.locator(".tier-pct")).toHaveText("2.0%");
  await expect(riderRow).toContainText("5 items · 0.40% each");
  await expect(page.locator('.tier-row[data-tier="common"] .tier-pct')).toHaveText("38%");
  await expect(page.locator(".odds-exclusive")).toHaveText("Balloon Pup from this crate always comes in Pearl, Rainbow, Gold Leaf, Aurora or Galaxy, each color equally likely. Rainbow, Gold Leaf, Aurora and Galaxy come from nowhere else.");
  // (The shockwave, Dec 6: the first opening shown as landing on a crate rider, the second on a Common box, by rewriting the server's
  // answer in the page (the stored rolls are the server's own); a rider's landing hits with it, a Common's doesn't. Transcendent's:
  // crate-banner.spec, "the Transcendent banner fits its words".)
  const shownAs = ["shopping-cart", bossCrateOf("tiger")!.items.find((d) => itemDef(d)!.tier === "common")!];
  await page.route("**/api/locker/open", async (route) => {
    const r = await route.fetch();
    const body = await r.json();
    const def = shownAs.shift()!;
    await route.fulfill({ response: r, json: { ...body, roll: { ...body.roll, def, fischer: false }, item: { ...body.item, def } } });
  });
  const shock = page.locator(".crate-opening .cox-shock");
  const shockAnims = () => page.evaluate(() => document.querySelector(".crate-opening .cs-flash")?.getAnimations().length ?? 0);
  const open = page.getByRole("button", { name: /^▶ Open$/ });
  await expect(open).toBeEnabled();
  await open.click();
  await expect(page.locator(".crate-opening .cox-reel")).toBeVisible({ timeout: 15_000 });
  const reveal = page.locator(".reveal-card");
  await expect(reveal).toBeVisible({ timeout: 30_000 });
  await expect(shock).toHaveCount(1);
  await expect(shock).not.toHaveClass(/trans/);
  expect(await shockAnims()).toBeGreaterThan(0);
  const again = reveal.getByRole("button", { name: "▶ Open another" });
  await expect(again).toBeEnabled();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/boss-crate-reveal-${test.info().project.name}.png` });
  // The second, the last: then "Open another" is greyed (none left), and the page says so, its Open greyed.
  await again.click();
  await expect(page.locator(".crate-opening .cox-reel")).toBeVisible({ timeout: 15_000 });
  await expect(reveal).toBeVisible({ timeout: 30_000 });
  await expect(shock).toHaveCount(0);
  await page.unroute("**/api/locker/open");
  await expect(reveal.getByRole("button", { name: "▶ Open another" })).toBeDisabled();
  await reveal.getByRole("button", { name: "▶ Done" }).click();
  await expect(page.locator(".crate-open-why")).toHaveText("You have none. Babur's shop in the town sells it.");
  await expect(open).toBeDisabled();
  // Two items from Babur's crate in the locker now, the crates gone.
  locker = await lockerNow();
  expect(mine(locker)).toHaveLength(2);
  // (Or one of its riders, from the rider tile: Dec 5.)
  for (const it of mine(locker)) expect([...bossCrateOf("tiger")!.items, ...bossCrateOf("tiger")!.riders!]).toContain(it.def);
  expect(locker.bossCrates).toEqual({});
  expect(errors).toEqual([]);
});

test("the coin boost in the Crates tab (Nov 26): the boost lines always there, greyed while off; a Crate Bonus says its level-ups left; a Coin Boost Crate under Ready to open, opened free from its dialog, its minutes on the line, which keeps its box", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1")); // (Its row with none held under More crates, Dec 2.)
  await asServerAdmin(page);
  await page.goto("/shop?crates");
  const crates = page.locator(".crates");
  const boost = crates.getByTestId("boost-line");
  const bonus = crates.getByTestId("crate-bonus-line");
  // (The scoreboard's cells since Dec 6: "Off" and "0" on the card, the long lines their titles.)
  await expect(boost).toHaveAttribute("title", "Coin boost: off");
  await expect(boost.locator("b")).toHaveText("Off");
  await expect(boost).toHaveClass(/off/);
  await expect(bonus).toHaveAttribute("title", "Crate bonus: none");
  const row = crates.locator('.boost-crate-row[data-crate="coin-boost"]');
  await expect(crates.getByRole("region", { name: "More crates" }).locator(".boost-crate-row")).toHaveClass(/none/);
  const grants = page.getByRole("region", { name: "Admin test grants" });
  await grants.getByRole("button", { name: "+1 Crate Bonus" }).click();
  await expect(bonus).toHaveAttribute("title", "Crate bonus: 5 level-ups left");
  await expect(bonus.locator("b")).toHaveText("5");
  await expect(bonus).not.toHaveClass(/off/);
  await grants.getByRole("button", { name: "+1 Coin Boost Crate" }).click();
  await expect(crates.getByRole("region", { name: "Ready to open" }).locator(".boost-crate-row")).toContainText("You have 1 · No key needed");
  // (In the page's own coordinates: the taps below scroll it.)
  const box = () => boost.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width };
  });
  const before = await box();
  await row.click();
  const dialog = page.getByTestId("boost-dialog");
  await expect(dialog).toContainText("2.5x coins for your next 120 minutes of play.");
  await dialog.getByRole("button", { name: "▶ Open" }).click();
  await expect(dialog).toContainText("Coin boost on!");
  await dialog.getByRole("button", { name: "▶ OK" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(boost).toHaveAttribute("title", "Coin boost: x2.5 coins · 120 min of play left");
  await expect(boost.locator("b")).toHaveText("120 min");
  await expect(boost).not.toHaveClass(/off/);
  // (Nothing shifts, Eric's rule: the line's box where it was.)
  const after = await box();
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
  // (Opened: none held, its row greyed under More crates again, its dialog's Open greyed.)
  await expect(crates.getByRole("region", { name: "More crates" }).locator(".boost-crate-row")).toHaveClass(/none/);
  await row.click();
  await expect(dialog.getByRole("button", { name: "▶ Open" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the Mythic Crate (Nov 27): listed while unowned with Show unowned ticked (greyed), its page shows its odds, the Banana Suit 2%; an admin grants one, it opens with a key, every opening a Transcendent spin, to one of its items", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await asServerAdmin(page);
  await page.goto("/shop?crates");
  const row = page.locator('.series-crate-row[data-crate="mythic"]');
  // None held: listed with "Show unowned" ticked (Eric, Dec 2: unticked hides it, as every crate you don't hold), greyed with a padlock
  // as the series crates; its page says the Shop's bundle can give one (Dec 13: the bundle sells for coins).
  await expect(page.locator(".crates")).toContainText("Ready to open");
  await expect(row).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Show unowned" }).check();
  await expect(row).toContainText("You have none");
  await expect(row).toHaveClass(/none/);
  await expect(row.locator(".crate-lock")).toBeVisible();
  await row.click();
  await expect(page.locator(".crate-open-why")).toContainText("You have none. The Shop's Crate + Key Bundle can give you one.");
  await page.goto("/shop?crates");
  // An admin's test grants: Mythic Crates and a key; its row under Ready to open.
  const grants = page.getByRole("region", { name: "Admin test grants" });
  await grants.getByRole("combobox", { name: "Crate" }).selectOption("mythic");
  await grants.getByRole("button", { name: "+5 crates" }).click();
  await grants.getByRole("button", { name: "+1 crate key" }).click();
  await expect(page.getByRole("region", { name: "Ready to open" }).locator('.series-crate-row[data-crate="mythic"]')).toContainText("You have 5");
  // Its page: one Transcendent spin, 100%; the Banana Suit among its items at 2.0% (MYTHIC_CRATE_ODDS.bananaSuit).
  await row.click();
  const spin = page.locator(".tier-row");
  await expect(spin).toHaveCount(1);
  await expect(spin).toContainText("Transcendent spin");
  await expect(spin.locator(".tier-pct")).toHaveText("100%");
  await spin.click();
  await expect(page.locator(".crate-tile").filter({ hasText: "Banana Suit" }).locator(".crate-tile-pct")).toHaveText("2.0%");
  // Open it: the strip spins, then the reveal; the item is one of the Mythic Crate's.
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mythic-crate-page-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "▶ Open · 1 key" }).click();
  await expect(page.locator(".crate-opening .cox-reel")).toBeVisible({ timeout: 15_000 });
  const reveal = page.locator(".reveal-card");
  await expect(reveal).toBeVisible({ timeout: 30_000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mythic-crate-reveal-${test.info().project.name}.png` });
  const locker = (await (await page.request.get("/api/locker")).json()) as { items: { id: string; def: string }[]; seriesCrates: Record<string, number>; keys: number };
  const mine = locker.items.filter((i) => !i.id.startsWith("admin:"));
  expect(mine).toHaveLength(1);
  expect(MYTHIC_CRATE.items).toContain(mine[0]!.def);
  expect([locker.seriesCrates.mythic, locker.keys]).toEqual([4, 0]);
  expect(errors).toEqual([]);
});

/**
 * The Claus Crate (Dec 17; Eric: "it won't show up in like your unowned crates. It just shows up if you beat him, and then it'll show in your
 * inventory"; docs/decisions/2026-12-17-claus-crate.md): listed nowhere while you don't hold it, "Show unowned" ticked or not, and on no Shop
 * card; held (given straight in the local database here, as beating Santa will give it), it's under Ready to open with no padlock though you
 * have no key, its page shows its odds (one Transcendent spin, Santa's Sleigh 10%) and it opens with no key to one of its items. Its row says
 * "No key needed", and its row and page say "Only Santa's Board can be traded" (Dec 19, the Christmas Board's line until Eric named it Santa's Board; "Not tradeable" before, Dec 18, #1500's review S1 and N2), its reveal "Not tradeable" for any other item. Opened, it's listed nowhere again.
 * SHOP_SHOTS: its row, its page and its reveal.
 */
test("the Claus Crate (Dec 17): nowhere while unowned, Show unowned or not; held, under Ready to open with no key; its odds, the sleigh 10%; it opens with no key, a Transcendent spin", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await asSignedIn(page, "claus"); // (A fresh account: no keys, no crates.)
  await page.goto("/shop");
  await expect(page.locator(".shop-card").first()).toBeVisible();
  await expect(page.locator("main, body").first()).not.toContainText("Claus");
  await page.goto("/shop?crates");
  const claus = page.locator('[data-crate="claus-1"]');
  const unowned = page.getByRole("checkbox", { name: "Show unowned" });
  await expect(page.locator(".crates")).toContainText("Ready to open");
  await expect(claus).toHaveCount(0);
  await unowned.check();
  await expect(page.getByRole("region", { name: "More crates" }).locator('.series-crate-row[data-crate="mythic"]')).toHaveCount(1);
  await expect(claus).toHaveCount(0);
  await unowned.uncheck();
  // Held, with no key: under Ready to open, no padlock, and the tab doesn't say there's nothing to open.
  await giveCrates(page, CLAUS_CRATE.id, 1, 0);
  await page.reload();
  const ready = page.getByRole("region", { name: "Ready to open" });
  const row = ready.locator('.series-crate-row[data-crate="claus-1"]');
  await expect(row).toContainText("Claus Crate");
  await expect(row).toContainText("You have 1 · No key needed");
  // (Its line says which of its items trade all the same: Santa's Board, Dec 19.)
  await expect(row.locator(".not-tradeable")).toHaveText("Only Santa's Board can be traded");
  await expect(row.locator(".crate-lock")).toHaveCount(0);
  await expect(page.getByTestId("keys-stat")).toContainText("0");
  await expect(page.locator(".crates-none")).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/claus-crate-row-${test.info().project.name}.png`, fullPage: true });
  // Its page: one Transcendent spin, 100%; Santa's Sleigh among its items at 10% (CLAUS_CRATE_ODDS.sleigh); its Open needs no key.
  await row.click();
  await expect(page.locator(".crate-page > .not-tradeable")).toHaveText("Only Santa's Board can be traded");
  const spin = page.locator(".tier-row");
  await expect(spin).toHaveCount(1);
  await expect(spin).toContainText("Transcendent spin");
  await expect(spin.locator(".tier-pct")).toHaveText("100%");
  await spin.click();
  await expect(page.locator(".crate-tile")).toHaveCount(CLAUS_CRATE.items.length);
  await expect(page.locator(".crate-tile").filter({ hasText: "Santa's Sleigh" }).locator(".crate-tile-pct")).toHaveText("10%");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/claus-crate-page-${test.info().project.name}.png`, fullPage: true });
  const open = page.getByRole("button", { name: "▶ Open", exact: true });
  await expect(open).toBeEnabled();
  await open.click();
  await expect(page.locator(".crate-opening .cox-reel")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".reveal-card")).toBeVisible({ timeout: 30_000 });
  // ("Not tradeable" on every item's reveal but Santa's Board's, which trades: Dec 19, 5% of openings.)
  await expect(page.locator(".reveal-card .reveal-name")).not.toBeEmpty();
  if ((await page.locator(".reveal-card .reveal-name").textContent()) === "Santa's Board") await expect(page.locator(".reveal-card .not-tradeable")).toHaveCount(0);
  else await expect(page.locator(".reveal-card .not-tradeable")).toHaveText("Not tradeable");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/claus-crate-reveal-${test.info().project.name}.png` });
  const locker = (await (await page.request.get("/api/locker")).json()) as { items: { id: string; def: string }[]; seriesCrates: Record<string, number>; keys: number };
  expect(locker.items.map((i) => i.def).filter((d) => CLAUS_CRATE.items.includes(d))).toHaveLength(1);
  expect([locker.seriesCrates[CLAUS_CRATE.id] ?? 0, locker.keys]).toEqual([0, 0]);
  // (Done, as a player would: a reveal left while its card still forms resumes over the list on the next visit, and how long it forms
  // depends on the item drawn.)
  await page.locator(".reveal-card").getByRole("button", { name: "▶ Done" }).click();
  // Opened: listed nowhere again, "Show unowned" ticked or not.
  await page.goto("/shop?crates");
  await expect(page.locator(".crates")).toContainText("Ready to open");
  await unowned.check();
  await expect(claus).toHaveCount(0);
  await unowned.uncheck();
  expect(errors).toEqual([]);
});

/**
 * "Show unowned" covers every crate you don't hold (Eric, Dec 2: "it shouldn't be showing all these grayed out crates, right?"). Unticked,
 * More crates lists no series crate, Mythic Crate, Coin Boost Crate, boss crate choice or boss crate you don't hold; ticked, every one of
 * them. (Its line pointing to the box went with the tab's redesign, Dec 6: Eric's pick of the mockup that drops it.) SHOP_SHOTS: the
 * unticked still, phone and computer.
 */
test("Show unowned (Dec 2): unticked, More crates lists no crate you don't hold; ticked, every one", async ({ page }) => {
  await asSignedIn(page, "unowned"); // (A fresh account: it holds none of them.)
  await page.goto("/shop?crates");
  const more = page.getByRole("region", { name: "More crates" });
  const unowned = page.getByRole("checkbox", { name: "Show unowned" });
  const rows = { series: more.locator(".series-crate-row"), boost: more.locator(".boost-crate-row"), pick: more.locator(".boss-pick-row"), boss: more.locator(".boss-crate-row") };
  await expect(unowned).not.toBeChecked();
  for (const r of Object.values(rows)) await expect(r).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/crates-show-unowned-${test.info().project.name}.png`, fullPage: true });
  await unowned.check();
  await expect(rows.series).toHaveCount(CRATES.length + 1); // (every series crate, and the Mythic Crate)
  await expect(rows.series.and(page.locator('[data-crate="mythic"]'))).toHaveCount(1);
  await expect(rows.boost).toHaveCount(1);
  await expect(rows.pick).toHaveCount(1);
  expect(await rows.boss.count()).toBeGreaterThan(0);
  // (Eric's Dec 6 follow-up: the box sits in Ready to open's row, its right edge on the crate rows' right edge, with no More crates
  // heading; the tokens stand on no plank.)
  const head = page.getByRole("region", { name: "Ready to open" }).locator(".crates-ready-head");
  await expect(head.getByRole("checkbox", { name: "Show unowned" })).toBeVisible();
  const [box, row] = await Promise.all([head.locator(".show-unowned").boundingBox(), rows.series.first().boundingBox()]);
  expect(Math.abs(box!.x + box!.width - (row!.x + row!.width))).toBeLessThanOrEqual(1);
  expect(box!.height).toBeGreaterThanOrEqual(40);
  await expect(more.locator(".ff-title")).toHaveCount(0);
  expect(await page.locator(".crates-tab .token-grid").evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("0px");
});

/** The boss crate choice opens at its top on the smallest phone, from a list scrolled down to its row (Dec 24: it opened 106 px down). */
test("the boss crate choice opens at its top from a scrolled list", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await asSignedIn(page, "picktop");
  await page.goto("/shop?crates");
  await page.getByRole("checkbox", { name: "Show unowned" }).check();
  const pick = page.locator(".boss-pick-row");
  await pick.evaluate((el) => el.scrollIntoView({ block: "center" }));
  expect(await page.evaluate(() => window.scrollY), "the list is scrolled down").toBeGreaterThan(100);
  await pick.click();
  await expect(page.locator(".boss-pick-page")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY), "the choice opens at its top").toBe(0);
  await expect(page.getByRole("button", { name: "‹ Crates" })).toBeInViewport();
});

/**
 * The Crates tab's two backgrounds (Eric, Dec 6: "maybe even you could just build both"): `?cratesbg=blue` and `?cratesbg=purple` change
 * the page's background and nothing else (every box in the same place), and the gambling ring sits inside the coins pill at its right
 * end, past the "+", in room the pill keeps on every tab (the Shop tab's pill, with no ring, is the same box).
 */
test("the Crates tab's backgrounds (Dec 6): the address switch changes only the background; the gambling ring sits inside the coins pill at its right end", async ({ page }) => {
  await asSignedIn(page, "cratesbg");
  const crates = page.locator(".crates");
  const ring = page.locator(".shop-head > .gamble-ring");
  const look = async (bg: string) => {
    await page.goto(`/shop?crates&cratesbg=${bg}`);
    await expect(crates.getByTestId("keys-stat")).toBeVisible();
    await expect(ring).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const boxes = await page.locator(".shop-head, .shop-coins-buy, .area-tabs, .crates > *, .shop-head > .gamble-ring").evaluateAll((els) => els.map((e) => [...Object.values(e.getBoundingClientRect().toJSON() as Record<string, number>)].map((v) => Math.round(v)).join(",")));
    return { boxes, bg: await crates.getAttribute("data-bg"), paint: await crates.evaluate((el) => getComputedStyle(el, "::before").backgroundImage) };
  };
  const purple = await look("purple");
  const blue = await look("blue");
  expect([purple.bg, blue.bg]).toEqual(["purple", "blue"]);
  expect(blue.paint).not.toBe(purple.paint);
  expect(blue.boxes).toEqual(purple.boxes);
  // The ring inside the pill, at its right end and past its "+".
  const r = (await ring.boundingBox())!;
  const pill = (await page.locator(".shop-coins-buy").boundingBox())!;
  const plus = (await page.locator(".shop-coins-plus").boundingBox())!;
  expect(r.y >= pill.y - 1 && r.y + r.height <= pill.y + pill.height + 1, `the ring (${JSON.stringify(r)}) inside the pill (${JSON.stringify(pill)})`).toBe(true);
  expect(r.x).toBeGreaterThan(plus.x + plus.width);
  expect(r.x + r.width).toBeLessThanOrEqual(pill.x + pill.width);
  expect(pill.x + pill.width - (r.x + r.width)).toBeLessThan(10);
  // (Nothing moves for it: on the Shop tab, no ring and the same pill.)
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await expect(ring).toHaveCount(0);
  expect(await page.locator(".shop-coins-buy").boundingBox()).toEqual(pill);
  // (Dec 6: the same background shows behind a crate's own page: the crate room keeps its tint on top of it.)
  await page.goto("/shop?crates&cratesbg=blue");
  await page.locator(".crate-row").first().click();
  const cratePage = page.locator(".crate-page.crates-backdrop.crates-bg-blue");
  await expect(cratePage).toBeVisible();
  expect(await cratePage.evaluate((el) => getComputedStyle(el, "::before").backgroundImage)).toBe(blue.paint);
});

test("boss tokens: a counted Boss alone battle (5 minutes by the server's clock) drops none since Dec 3 (SOLO_PAY), and none is in the inventory; the result screen's square box shows a token an answer gives, OK closes it", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // Hollow mates you at once (?mate=1). The server times a solo battle itself: its finish waits while the battle's start is pushed
  // back 6 minutes in the local database, so it counts. Its real answer has no token (a game on your device: Eric's option 2); a token
  // is put in it for the box's own checks (an online battle's box is the same).
  await page.goto("/?debug&clock=60&boss=hollow&mate=1");
  const answers: unknown[] = [];
  await page.route("**/api/boss/solo/finish", async (route) => {
    await backdateSoloBattle(page, 6 * 60_000);
    const res = await route.fetch();
    const real = (await res.json()) as { counted: boolean; token: string | null };
    answers.push(real);
    await route.fulfill({ response: res, json: { ...real, token: "tiger" } });
  });
  await bossAloneFromHome(page);
  const box = page.getByRole("dialog", { name: /^You got an? .+ token!$/ });
  await expect(box).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText(/Hollow wins/)).toBeVisible();
  expect(answers).toEqual([{ counted: true, token: null }]);
  await expect(box.locator(".token-art")).toHaveAttribute("data-drawn", "1");
  await expect(box.locator(".token-art")).toHaveAttribute("data-token", "tiger");
  const b = (await box.boundingBox())!;
  expect(Math.abs(b.width - b.height), "a square box").toBeLessThan(2);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/result-token-box-${test.info().project.name}.png` });
  await box.getByRole("button", { name: "OK" }).click();
  await expect(box).toBeHidden();
  // The server dropped none: the inventory holds no token.
  const locker = (await (await page.request.get("/api/locker")).json()) as { tokens: Record<string, number> };
  expect(locker.tokens).toEqual({});
  expect(errors).toEqual([]);
});

test("Boingo's Funhouse (Nov 6): Go in, the arcade (the play structure and slide, the squirt race, the spinning light game, the roll-ball lanes); the clown attendant keeps the prize counter, Boingo's Boss Crate with Boingo's Pogo", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (Boingo is live for everyone, so his Funhouse is too: a player's town.)
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "clown", "Boingo's Funhouse");
  await expect(room(page)).toHaveAttribute("data-room", "clown");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Boingo's Funhouse");
  // A dark arcade full of lights: the chat's words light. It starts at the further-out camera, as every home.
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  await expect.poll(async () => (await shopCam(page))?.zoom, { message: "zoomed out" }).toBe(1);
  const name = test.info().project.name;
  const still = async (what: string) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` });
  };
  const walkTo = async (sq: readonly [number, number]) => {
    await viewOnYou(page);
    await expect.poll(() => shopAt(page, "square", sq), { message: `square ${sq} drawn` }).not.toBeNull();
    const at = (await shopAt(page, "square", sq))!;
    await page.mouse.click(at.x, at.y);
    await expect(room(page)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 20_000 });
  };
  await still("door");
  // (Short hops, mostly north, away from the camera: a square more than about four away, or behind you, can be off a phone's screen.
  // Clear of the Shopkeeper's talking range, whose card would take the next tap.)
  await walkTo([9, 19]);
  await walkTo([6, 18]);
  await walkTo([4, 17]);
  await still("roll-ball");
  await walkTo([7, 15]);
  await walkTo([10, 14]);
  await walkTo([14, 14]);
  await walkTo([17, 13]);
  await still("spin-game");
  await walkTo([13, 10]);
  await walkTo([9, 10]);
  await walkTo([6, 10]);
  await still("play-structure");
  await walkTo([9, 8]);
  await walkTo([12, 7]);
  await walkTo([15, 6]);
  await walkTo([16, 4]);
  await still("squirt-race");
  await walkTo([13, 6]);
  // The clown attendant behind the counter: a tap on him walks you up to the counter; his card says "Shopkeeper", no name.
  await viewOnYou(page);
  await expect.poll(() => shopAt(page, "keeper"), { message: "the Shopkeeper is drawn" }).not.toBeNull();
  const at = (await shopAt(page, "keeper"))!;
  await page.mouse.click(at.x, at.y);
  const card = page.getByRole("dialog", { name: "Shopkeeper", exact: true });
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.getByRole("heading")).toHaveText(["Shopkeeper"]);
  await still("counter");
  await card.getByRole("button", { name: "Talk" }).click();
  const crate = page.getByRole("dialog", { name: "Boingo's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("3 Boingo tokens, or 1 Boingo token + 1 crate key");
  // (His ride first among the prizes.)
  await expect(crate.locator(".shop-prize-name").first()).toHaveText("Boingo's Pogo");
  await expect(crate).toContainText("You have 0 Boingo tokens and 0 crate keys.");
  await expect(crate.getByRole("button", { name: "Buy with 3 Boingo tokens" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(crate).toBeHidden();
  await leaveRoom(page);
  await expect(room(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(errors).toEqual([]);
});

/**
 * Boingo's Boss Crate bought in his Funhouse (Eric, Nov 12: "I just bought his box, and it just deducted my tokens ... but nothing
 * popped up"): the price line is plain words in the card's own color (not the Shop screen's cream button); a buy says so in the card's
 * row and pops up "You got Boingo's Boss Crate!" with its picture, Open now and Later. Later closes it (the crate is in your inventory);
 * a second buy's Open now opens it with the Crates tab's own opening (the strip, then the reveal), and the crate's count goes down.
 * docs/decisions/2026-11-12-boss-crate-bought.md.
 */
test("Boingo's Boss Crate bought in his Funhouse: the price line is plain words, a buy pops up \"You got Boingo's Boss Crate!\" with Open now and Later; Later keeps it, Open now opens it with the usual strip and reveal (Eric, Nov 12)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (The stills at Eric's phone size, 428 x 746.)
  if (SHOTS && test.info().project.name === "phone") await page.setViewportSize({ width: 428, height: 746 });
  await asServerAdmin(page);
  // (`tease=shoot`, Dec 6: its opening teases, so the frame check below meets a tease on every roll that can tease. A shoot rocks back on
  // the rider's edge and then goes on past it, which the old "one way to the furthest point" check took for the strip jumping back: the
  // flake. Fischer Random never teases: the check goes by the server's roll, Dec 8.)
  await page.goto("/town?sky=day&tease=shoot");
  await townReady(page);
  // Nine of Boingo's tokens and a key: three buys, the second with the key.
  for (const body of [{ boss: "clown", tokens: 3 }, { boss: "clown", tokens: 3 }, { boss: "clown", tokens: 3 }, { keys: 1 }]) {
    const r = await page.request.post("/api/locker/grant", { data: { ...body, request: `grant-${Math.random()}` } });
    expect(r.ok()).toBe(true);
  }
  type LockerNow = { tokens: Record<string, number>; keys: number; bossCrates: Record<string, number> };
  const held = async () => ((await (await page.request.get("/api/locker")).json()) as LockerNow).bossCrates["boss-clown"] ?? 0;
  await page.reload();
  await townReady(page);
  await page.evaluate(() => (window as unknown as { __townGlide?: (id: string) => void }).__townGlide?.("clown"));
  await goIn(page, "clown", "Boingo's Funhouse");
  const walkTo = async (sq: readonly [number, number]) => {
    await viewOnYou(page);
    await expect.poll(() => shopAt(page, "square", sq), { message: `square ${sq} drawn` }).not.toBeNull();
    const at = (await shopAt(page, "square", sq))!;
    await page.mouse.click(at.x, at.y);
    await expect(room(page)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 20_000 });
  };
  await walkTo([14, 16]);
  await walkTo([15, 10]);
  await walkTo([13, 6]);
  await viewOnYou(page);
  await talk(page);
  const crate = page.getByRole("dialog", { name: "Boingo's Boss Crate", exact: true });
  await expect(crate).toContainText("You have 9 Boingo tokens and 1 crate key.");
  // The price line: plain words in the card's own color, not the Shop screen's cream price button.
  const price = crate.locator(".shop-room-price");
  await expect(price).toHaveText("3 Boingo tokens, or 1 Boingo token + 1 crate key");
  await expect(crate.locator(".shop-price")).toHaveCount(0);
  const look = await price.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, card: getComputedStyle(el.closest(".town-card")!).color, bg: s.backgroundColor, image: s.backgroundImage, radius: s.borderRadius, cursor: s.cursor };
  });
  expect(look).toEqual({ color: look.card, card: "rgb(255, 255, 255)", bg: "rgba(0, 0, 0, 0)", image: "none", radius: "0px", cursor: "default" });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/boingo-card-${test.info().project.name}.png` });
  const before = (await crate.boundingBox())!;
  const answer = crate.locator(".shop-msg");
  const got = page.getByRole("dialog", { name: "You got Boingo's Boss Crate!", exact: true });
  const byTokens = crate.getByRole("button", { name: "Buy with 3 Boingo tokens" });
  const byKey = crate.getByRole("button", { name: "Buy with 1 Boingo token + 1 crate key" });

  // 1. With tokens: the card's row says so, in the card's white, and the pop-up: the heading, the crate's picture, Open now and Later.
  await byTokens.click();
  await expect(answer).toHaveText("Boingo's Boss Crate is in your inventory.");
  expect(await answer.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).fontSize])).toEqual(["rgb(255, 255, 255)", "13px"]);
  await expect(got).toBeVisible();
  await expect(got.getByRole("heading")).toHaveText("You got Boingo's Boss Crate!");
  await expect(got.locator("canvas.shop-crate-pic")).toBeVisible();
  await expect(got.getByRole("button")).toHaveText(["Open now", "Later"]);
  for (const b of await got.getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // (Over the card, which keeps its size and place under it.)
  expectSameBoxes((await crate.boundingBox())!, before);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/boingo-got-${test.info().project.name}.png` });
  // Later: the pop-up closes, the card stays open; the crate is in the inventory, unopened.
  await got.getByRole("button", { name: "Later" }).click();
  await expect(got).toBeHidden();
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("You have 6 Boingo tokens and 1 crate key.");
  expect(await held()).toBe(1);

  // 2. With the key: the pop-up again; Open now opens it with the Crates tab's own opening (the strip, then the reveal), one crate fewer.
  await byKey.click();
  await expect(got).toBeVisible();
  expect(await held()).toBe(2);
  // (Frame by frame from its layer's first frame, Dec 2, Eric: "it should function the same" as the winter and beta crates': the same
  // start as theirs (crate-banner.spec's first test), and the room under it draws no frames meanwhile.)
  const watched = await watchOpening(page);
  // (The server's roll, for the tease check below.)
  const opened = page.waitForResponse((r) => r.url().endsWith("/api/locker/open") && r.request().method() === "POST" && r.ok());
  await got.getByRole("button", { name: "Open now" }).click();
  await expect(got).toBeHidden();
  const opening = page.getByTestId("crate-opening");
  await expect(opening).toBeVisible();
  await expect(opening.getByRole("heading", { level: 2 })).toHaveText("Boingo's Boss Crate");
  await expect.poll(held, { message: "opened: one fewer held" }).toBe(1);
  const reveal = opening.locator(".reveal-card");
  await expect(reveal).toBeVisible({ timeout: 30_000 });
  const frames = await watched();
  expectOpeningStart(frames, CRATE_OPEN);
  // (`?tease=shoot` teases every opening whose strip lands where a tease can play: a box, or the rider tile. Fischer Random, 2% of a boss
  // crate's opens, lands on Transcendent, which never teases (tease.ts `rollTease`), and the server takes no test switch on a boss crate's
  // roll. Main's run on Dec 8 met it: docs/decisions/2026-12-08-boingo-tease-flake.md. So the check goes by the server's roll.)
  const { roll } = (await (await opened).json()) as { roll: { fischer: boolean } };
  if (roll.fischer) expect(frames.some((f) => f.banner), "Fischer Random: Transcendent's banner").toBe(true);
  expect(frames.some((f) => f.tease), roll.fischer ? "Fischer Random: Transcendent never teases" : "it teased (?tease=shoot)").toBe(!roll.fischer);
  expect(frames[0]!.room, "the room's frames counted").not.toBeNull();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/boingo-reveal-${test.info().project.name}.png` });
  // Done: back in the room, the card as it was, and the room drawing again.
  await reveal.getByRole("button", { name: "▶ Done" }).click();
  await expect(opening).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shopCam?: () => { frames: number } | null }).__shopCam?.()?.frames ?? 0)).toBeGreaterThan(frames.at(-1)!.room!);
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("You have 5 Boingo tokens and 0 crate keys.");
  expectSameBoxes((await crate.boundingBox())!, before);

  // 3. Buying again still works after Open now; Escape is Later (the card stays).
  await byTokens.click();
  await expect(got).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(got).toBeHidden();
  await expect(crate).toBeVisible();
  await expect(crate).toContainText("You have 2 Boingo tokens and 0 crate keys.");
  expect(await held()).toBe(2);
  expect(errors).toEqual([]);
});

/**
 * Birdie's Boss Crate (Nov 23; docs/decisions/2026-11-23-birdie-ride-crate.md), on a phone and a computer (its layout): his bartender sells
 * it as every Shopkeeper does (Talk opens it): his Train first among its prizes, the boss crates' price, what you have. Its picture on
 * the card and its pop-up is the crate on his bar (docs/decisions/2026-11-23-birdie-crate-bar.md), as every shop's, in the card's crate box.
 * Bought for real through the server, with an admin's granted tokens (he's in the game for admins first). With SHOP_SHOTS, the stills:
 * the card, and his Train under your pawn in the town.
 */
test("Birdie's Station (Nov 23): his bartender sells Birdie's Boss Crate, his Train first; its picture the crate on his bar, in the crate box on the card and its bought pop-up; bought for real", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (SHOTS && test.info().project.name === "phone") await page.setViewportSize({ width: 428, height: 746 });
  await asServerAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  const r = await page.request.post("/api/locker/grant", { data: { boss: "birdie", tokens: 3, request: `grant-${Math.random()}` } });
  expect(r.ok()).toBe(true);
  type LockerNow = { tokens: Record<string, number>; bossCrates: Record<string, number> };
  const lockerNow = async () => (await (await page.request.get("/api/locker")).json()) as LockerNow;
  await page.reload();
  await townReady(page);
  await goIn(page, "birdie", "Birdie's Station");
  await talk(page);
  const crate = page.getByRole("dialog", { name: "Birdie's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  await expect(crate.locator(".shop-prize-name").first()).toHaveText("Birdie's Train");
  await expect(crate.locator(".shop-prize-kind").first()).toHaveText("Mythic ride");
  await expect(crate.locator(".shop-room-price")).toHaveText("3 Birdie tokens, or 1 Birdie token + 1 crate key");
  await expect(crate).toContainText("You have 3 Birdie tokens and 0 crate keys.");
  // The crate's picture: the crate on his bar (the room's drawing, its first frame three times its size), as every shop's, in the box
  // every shop's crate picture has (90 x 81); the bought pop-up's too.
  const wholeInBox = async (pic: Locator, where: string) => {
    await expect(pic).toHaveJSProperty("tagName", "CANVAS");
    await expect(pic).not.toHaveClass(/shop-crate-drawn/);
    expect(await pic.evaluate((c: HTMLCanvasElement) => [c.width, c.height]), `${where}: the bar's crate, 3x`).toEqual([90, 81]);
    const box = (await pic.boundingBox())!;
    expect([Math.round(box.width), Math.round(box.height)], `${where}: its box`).toEqual([90, 81]);
  };
  await wholeInBox(crate.locator(".shop-crate-pic"), "the card");
  const byTokens = crate.getByRole("button", { name: "Buy with 3 Birdie tokens" });
  const byKey = crate.getByRole("button", { name: "Buy with 1 Birdie token + 1 crate key" });
  await expect(byTokens).toBeEnabled();
  await expect(byKey).toBeDisabled();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/birdie-crate-card-${test.info().project.name}.png` });
  const before = (await crate.boundingBox())!;
  await byTokens.click();
  await expect(crate.locator(".shop-msg")).toHaveText("Birdie's Boss Crate is in your inventory.");
  const got = page.getByRole("dialog", { name: "You got Birdie's Boss Crate!", exact: true });
  await expect(got).toBeVisible();
  await wholeInBox(got.locator(".shop-crate-pic"), "the pop-up");
  await got.getByRole("button", { name: "Later" }).click();
  await expect(got).toBeHidden();
  await expect(crate).toContainText("You have 0 Birdie tokens and 0 crate keys.");
  await expect(byTokens).toBeDisabled();
  expect((await crate.boundingBox())!.height).toBeCloseTo(before.height, 0);
  const l = await lockerNow();
  expect([l.bossCrates["boss-birdie"], l.tokens["birdie"] ?? 0]).toEqual([1, 0]);
  if (SHOTS) {
    // (His Train, Yellow as his train is, under your pawn in the town.)
    const [train] = await giveItems(page, [{ def: "birdie-train", color: "yellow", blemish: 0 }]);
    await wearItem(page, "ride", train!);
    // (Out on the street, not back in his room: the last town spot let go, town/spot.ts.)
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brc.town.spot")).forEach((k) => localStorage.removeItem(k)));
    await page.goto("/town?sky=day");
    await townReady(page);
    await expect.poll(async () => (await page.evaluate(() => (window as unknown as Hooks).__townRide?.().you)) ?? null, { timeout: 30_000 }).toMatchObject({ ride: "birdie-train", ready: true });
    // (A step to the right: standing, its side's idle, the long side of his train.)
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/birdie-train-town-${test.info().project.name}.png` });
  }
  expect(errors).toEqual([]);
});

/**
 * Bramble's Honey Tree (Dec 28), on a phone and a computer: in an admin's town, in at its round door, the bee sells Bramble's Boss Crate,
 * the Honey Wand first and the Circus Unicycle second, at every boss crate's price; its picture is the crate on his counter.
 */
test("Bramble's Honey Tree (Dec 28): in at its door, his bee sells Bramble's Boss Crate, the Honey Wand first and the Circus Unicycle second, the counter's crate its picture", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await townReady(page);
  await goIn(page, "bramble", "Bramble's Honey Tree");
  await expect(room(page)).toHaveAttribute("data-room", "bramble");
  await talk(page);
  const crate = page.getByRole("dialog", { name: "Bramble's Boss Crate", exact: true });
  await expect(crate).toBeVisible();
  // (Dec 30: and his second ride, the Circus Unicycle.)
  await expect(crate.locator(".shop-prize-name")).toHaveText(["Honey Wand", "Circus Unicycle"]);
  await expect(crate.locator(".shop-prize-kind")).toHaveText(["Mythic ride", "Mythic ride"]);
  await expect(crate.locator(".shop-room-price")).toHaveText("3 Bramble tokens, or 1 Bramble token + 1 crate key");
  expect(await crate.locator(".shop-crate-pic").evaluate((c: HTMLCanvasElement) => [c.width, c.height]), "his counter's crate, 3x").toEqual([96, 90]);
  expect(errors).toEqual([]);
});

/**
 * The shop's screens (Eric, Nov 7), on a phone and a computer: no "Shop" title on any tab (the tab row says where you are); the
 * locker's tabs are All, Head, Face, Skin, Weapon and Ride (the God King tab is gone; its effects stay under All); the preview is
 * one pawn in a box twice its old height (126 px with its frame before, 252 now), with W and B bottom right. B makes the pawn black
 * and saves it on the account (signed in: it survives a reload; the town shows it, town-afk.spec.ts); W switches back. Number
 * checks: the box's height, the pawn's piece class (white or black), aria-pressed, the picker inside the box.
 */
test("the shop has no \"Shop\" title on any tab; the locker has one pawn in a box twice its old height, a W and B picker bottom right: B is black and saved (it survives a reload), W is white again (Eric, Nov 7)", async ({ page }) => {
  await asSignedIn(page, "pawn");
  await page.goto("/shop");
  for (const tab of ["Shop", "Crates", "Inventory"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(page.locator(".shop-head h1")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Shop", exact: true })).toHaveCount(0);
  }
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  await expect(page.locator(".locker-tabs [role=tab]")).toHaveText(["All", "Head", "Face", "Skin", "Weapon", "Ride", "Boards", "Champions"]);
  await expect(page.getByRole("tab", { name: "God King", exact: true })).toHaveCount(0);
  // Eight tabs since Champions (Dec 21), in even rows that never leave one stretched alone (the layout sweep, Dec 2: at 360 px "Ride" wrapped
  // to a row of its own): one row on a computer; three rows of three places on a phone, the small one too, the ninth kept for Outfit.
  const size = page.viewportSize()!;
  if (size.width < 900) await page.setViewportSize({ width: 360, height: 740 });
  const rows = () =>
    page.locator(".locker-tabs [role=tab]").evaluateAll((tabs) => {
      const by = new Map<number, number[]>();
      for (const t of tabs) {
        const r = t.getBoundingClientRect();
        by.set(Math.round(r.top), [...(by.get(Math.round(r.top)) ?? []), Math.round(r.width)]);
      }
      return [...by.values()].map((w) => ({ n: w.length, even: Math.max(...w) - Math.min(...w) <= 1 }));
    });
  if (size.width < 900) await expect.poll(rows).toEqual([{ n: 3, even: true }, { n: 3, even: true }, { n: 2, even: true }]);
  else await expect.poll(async () => (await rows()).map((r) => r.n)).toEqual([8]);
  await page.setViewportSize(size);
  // One pawn, white by default, in a box 252 px tall.
  await expect(page.locator(".locker-preview .avatar")).toHaveCount(1);
  await expect(page.locator(".locker-preview piece.pawn.white")).toHaveCount(1);
  expect(Math.round((await page.locator(".locker-preview").boundingBox())!.height)).toBe(252);
  const W = page.getByRole("button", { name: "White", exact: true });
  const B = page.getByRole("button", { name: "Black", exact: true });
  await expect(W).toHaveAttribute("aria-pressed", "true");
  await expect(B).toHaveAttribute("aria-pressed", "false");
  // The picker sits inside the box's bottom-right corner.
  const box = (await page.locator(".locker-preview").boundingBox())!;
  const pick = (await page.locator(".locker-pawn-pick").boundingBox())!;
  expect(pick.x + pick.width).toBeLessThanOrEqual(box.x + box.width);
  expect(pick.y + pick.height).toBeLessThanOrEqual(box.y + box.height);
  // Two small squares, one button each (30 px; a hit area of 40 px at most): each inside the box, not overlapping, its right and
  // bottom insets 12 px at most; no "default" word in the box; no God King button or tab.
  const btns = page.locator(".locker-pawn-letter");
  await expect(btns).toHaveCount(2);
  const sq = [(await btns.nth(0).boundingBox())!, (await btns.nth(1).boundingBox())!];
  for (const q of sq) {
    expect(q.width).toBeLessThanOrEqual(28);
    expect(q.height).toBeLessThanOrEqual(28);
    expect(q.x).toBeGreaterThanOrEqual(box.x);
    expect(q.y).toBeGreaterThanOrEqual(box.y);
    expect(q.x + q.width).toBeLessThanOrEqual(box.x + box.width);
    expect(q.y + q.height).toBeLessThanOrEqual(box.y + box.height);
  }
  expect(sq[0]!.x + sq[0]!.width, "W and B don't overlap").toBeLessThanOrEqual(sq[1]!.x);
  // The selected one is about 15% bigger than the other: W now (white selected), B after its tap below.
  expect(sq[0]!.width, "W selected: bigger than B").toBeGreaterThanOrEqual(sq[1]!.width * 1.1);
  // Each one's tap area is 32 px at least (an invisible ::before around the square).
  for (const i of [0, 1]) expect(parseFloat(await btns.nth(i).evaluate((el) => getComputedStyle(el, "::before").width))).toBeGreaterThanOrEqual(32);
  expect(box.x + box.width - (sq[1]!.x + sq[1]!.width), "right inset").toBeLessThanOrEqual(12);
  expect(box.y + box.height - Math.max(sq[0]!.y + sq[0]!.height, sq[1]!.y + sq[1]!.height), "bottom inset").toBeLessThanOrEqual(12);
  await expect(page.locator(".locker-preview")).not.toContainText(/default/i);
  await expect(page.getByRole("tab", { name: "God King", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "God King", exact: true })).toHaveCount(0);
  // The God King's effects are hidden from the locker and the shop (GOD_KING_SHOP, Nov 8): no "From the shop", no effects tab.
  await expect(page.getByText("From the shop")).toHaveCount(0);
  await expect(page.getByText("More God King effects")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/Holy Light|God King effect|From the shop/);
  // B: black, saved on the account (the server says so), and it's still black after a reload.
  await B.click();
  await expect(B).toHaveAttribute("aria-pressed", "true");
  const [bw, ww] = [(await B.boundingBox())!.width, (await W.boundingBox())!.width];
  expect(bw, "B selected: bigger than W").toBeGreaterThanOrEqual(ww * 1.1);
  await expect(page.locator(".locker-preview svg.default-black")).toHaveCount(1);
  // Its outline reads on the box: the light stroke against the window's blue (styles.css, .ff-window: #2a3cbd, #13207a, #0a1150),
  // at least 3:1 against each (WCAG contrast ratio).
  const stroke = await page.locator(".locker-preview svg.default-black path").getAttribute("stroke");
  expect(stroke).toBe("#f5efe0");
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const blue of ["#2a3cbd", "#13207a", "#0a1150"]) expect(ratio(stroke!, blue), `outline on ${blue}`).toBeGreaterThanOrEqual(3);
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { user: { pawn: string } }).user.pawn).toBe("black");
  await page.reload();
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  await expect(page.locator(".locker-preview svg.default-black")).toHaveCount(1);
  await expect(B).toHaveAttribute("aria-pressed", "true");
  // W: white again, saved.
  await W.click();
  await expect(W).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".locker-preview piece.pawn.white")).toHaveCount(1);
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { user: { pawn: string } }).user.pawn).toBe("white");
  // The Shop tab: no God King effects tab, and no "Coming later: King kill moves" line.
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await expect(page.getByRole("tab", { name: "God King effects", exact: true })).toHaveCount(0);
  await expect(page.getByText("Coming later: King kill moves")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/Holy Light|God King effect|From the shop/);
  // The Chat packs tab is off (CHAT_PACKS_SHOP, Nov 8): no tab and no pack for sale (the Winter pack too). Before: the tab
  // showed the Winter pack and no God King pack.
  await expect(page.getByRole("tab", { name: "Chat packs", exact: true })).toHaveCount(0);
  await expect(page.locator(".shop-item", { hasText: "Winter pack" })).toHaveCount(0);
  await expect(page.locator(".shop-offer")).toBeVisible();
});

/**
 * Crates and the bundle for coins (Dec 13; docs/decisions/2026-12-13-crates-for-coins.md): the Winter Crate's price asks "Buy a Winter
 * Crate for 75 coins?" with its line under it; bought, the coins drop and it waits unopened in Crates (Go to Crates shows its row); the
 * bundle gives 3 keys and 3 crates; the Boss Crate a random released boss's crate. The pop-up keeps its size from asking to bought.
 */
test("crates and the bundle for coins (Dec 13): a Winter Crate bought waits unopened in Crates; the bundle's 3 keys and 3 crates; the Boss Crate's boss crate", async ({ page }) => {
  await asSignedIn(page, "crates");
  await page.goto("/shop");
  const pop = page.getByRole("dialog");
  const coins = page.locator(".shop-coins-buy");
  const locker = async () => (await (await page.request.get("/api/locker")).json()) as { items: unknown[]; seriesCrates: Record<string, number>; bossCrates: Record<string, number>; keys: number };
  const total = offerPrice("gift") + offerPrice("bundle") + offerPrice("boss");
  // (Buy, and the server's answer to it, before the pop-up's words are read in the usual 5 s: on CI the answer once took longer than that
  // (PR #1471, Dec 17: both buttons grayed, the buy out, where it answers in about 40 ms locally), and the words' wait counted the server's
  // time as the pop-up's. The answer it acts on (not a 5xx, which it asks again) is waited for as long as the test may run.)
  const buy = async () => {
    const answered = page.waitForResponse((r) => r.url().endsWith("/api/shop/crate") && r.request().method() === "POST" && r.status() < 500);
    await pop.getByRole("button", { name: "Buy" }).click();
    await answered;
  };
  await setCoins(page, total);
  await page.reload();
  await expect(coins).toHaveAttribute("aria-label", `${total.toLocaleString("en-US")} coins. Get coins`);
  // The Winter Crate: asked, bought, the coins down by its price; its row in Crates says you have one, and nothing was opened.
  await page.locator('.shop-card[data-offer="gift"] .shop-price').click();
  await expect(pop).toContainText(`Buy a Winter Crate for ${offerPrice("gift")} coins?`);
  // (Its odds and full cost, Dec 23: a gem for each tier, and the crate with its key; in dollars too once coins are sold.)
  await expect(pop.locator(".bo-gems li")).toHaveCount(offerOdds("gift").tiers.length);
  await expect(pop.locator(".bo-rows")).toContainText(`Crate and its key ${crateAndKey("gift").low}`);
  if (PAYMENTS.live) await expect(pop.locator(".bo-rows")).toContainText("To buy these coins $");
  else await expect(pop.locator(".bo-rows")).not.toContainText("$");
  // (The rows, Dec 13: your coins, the price and your coins after.)
  const rows = [total, offerPrice("gift"), total - offerPrice("gift")].map((n) => n.toLocaleString("en-US"));
  await expect(pop.locator(".shop-pop-rows dd")).toHaveText(rows);
  const asked = await pop.boundingBox();
  await buy();
  await expect(pop.locator(".shop-pop-say")).toHaveText("Added to your crates.");
  await expect(pop.locator(".shop-pop-rows dd")).toHaveText(rows);
  expectSameBoxes(await pop.boundingBox(), asked, "the pop-up keeps its size");
  await expect(coins).toHaveAttribute("aria-label", `${(total - offerPrice("gift")).toLocaleString("en-US")} coins. Get coins`);
  await pop.getByRole("button", { name: "Go to Crates" }).click();
  await expect(pop).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Ready to open" }).locator('.series-crate-row[data-crate="winter-1"]')).toContainText("You have 1");
  expect(await locker()).toMatchObject({ items: [], seriesCrates: { "winter-1": 1 }, keys: 0 });
  // Every buy window whole on the smallest phone, the dollars shown (`?coinsales`), so nothing in it is under a scroll (Dec 23).
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/shop?coinsales");
  for (const id of ["gift", "boss", "bundle", "key"]) {
    await page.locator(`[data-offer="${id}"] .shop-price`).click();
    await expect(pop.locator(".bo-rows")).toContainText("$");
    const box = (await pop.boundingBox())!;
    expect(box.y, `${id}'s top`).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, `${id}'s bottom`).toBeLessThanOrEqual(640);
    await page.keyboard.press("Escape");
    await expect(pop).toHaveCount(0);
  }
  await page.setViewportSize(size);
  await page.goto("/shop");
  // The bundle: 3 keys and 3 crates, each a Winter, Beta, Spring (Dec 17) or Mythic Crate, said in its bought line.
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await page.locator(".shop-offer .shop-price").click();
  // (Its drop, Dec 21: the words, the coin rows and the buttons keep their places from asking, through the drop, to its end.)
  const still = () => Promise.all([".shop-pop-say", ".shop-pop-rows", ".locker-dialog-actions", ".shop-pop-art"].map((s) => pop.locator(s).boundingBox()));
  const placed = await still();
  await buy();
  const drop = pop.locator(".bundle-drop");
  await expect(drop).toHaveAttribute("data-bd", "run");
  expectSameBoxes(await still(), placed, "the words, rows and buttons as the drop plays");
  // (Its words follow the roll: "3 crate keys, a Mythic Crate and 2 Winter Crates" or "3 crate keys and 3 Beta Crates".)
  await expect(pop).toContainText(/Added to your crates and keys\.You got 3 crate keys(, | and )[^.]*Crates?\./);
  const after = await locker();
  expect(after.keys).toBe(SHOP.bundle.keys);
  const held = ["winter-1", "beta-001", "spring-1", "mythic"].reduce((n, id) => n + (after.seriesCrates[id] ?? 0), 0);
  expect(held).toBe(1 + SHOP.bundle.crates);
  // The stack is the three crates the server gave (the Winter Crate bought first aside), and three keys fan in beside it.
  const granted = Object.entries(after.seriesCrates).flatMap(([id, n]) => Array<string>(n - (id === "winter-1" ? 1 : 0)).fill(id));
  expect((await drop.locator(".bd-crate").evaluateAll((els) => els.map((e) => e.getAttribute("data-crate")))).sort()).toEqual(granted.sort());
  await expect(drop.locator(".bd-key")).toHaveCount(SHOP.bundle.keys);
  await expect(drop).toHaveAttribute("data-bd", "rest");
  expectSameBoxes(await still(), placed, "the words, rows and buttons once it's at rest");
  await pop.getByRole("button", { name: "Done" }).click();
  // The Boss Crate: a released boss's crate, into the inventory unopened; the coins are all spent.
  await page.locator('.shop-card[data-offer="boss"] .shop-price').click();
  await expect(pop.locator(".shop-pop-note")).toHaveText(offerLine("boss"));
  await buy();
  await expect(pop).toContainText(/Added to your crates\.You bought .+'s? Boss Crate\./);
  await expect(coins).toHaveAttribute("aria-label", "0 coins. Get coins");
  const boss = Object.entries((await locker()).bossCrates).filter(([, n]) => n > 0);
  expect(boss).toHaveLength(1);
  expect(shopBossCrates().map((c) => c.id)).toContain(boss[0]![0]);
  expect((await locker()).items).toEqual([]);
});

/**
 * The Shop tab's page (Eric's mockup, Nov 9; docs/decisions/2026-11-09-shop-page.md): the line under the tabs, the special offer (its tab,
 * the bundle's words, the Mythic Crate's icon), the six cards in order (the Spring Crate's since Dec 17), each (and the bundle) at its full price from SHOP with no ribbon,
 * struck price or clock (Dec 3: SHOP.discount 0, SHOP.limited none), the HunChess Crate's tap "This crate isn't out yet." (nothing moves; the
 * other crates and the bundle sell since Dec 13: "crates and the bundle for coins" below), the bundle's buy pop-up, and the Crate Key
 * bought for coins (Dec 3, docs/decisions/2026-12-03-keys-for-coins.md): the server refusing a buy short of coins (Buy grayed, the coin
 * count read again, nothing moves), short before the tap (Buy grayed), then a key bought (the coin count drops by the price, the key in
 * the Crates tab). Phone: 2 cards a row; computer: 4, or 6 where the cards' room allows (5 from Dec 2 until the Spring Crate's card).
 * SHOP_PAGE_SHOTS=<dir>: the PR's stills (Eric's phone, 428; phone 390 light and dark, top and scrolled; 320; the computer; each with the
 * key's pop-up too).
 */
test("the Shop tab's page (Eric's mockup, Nov 9): the special offer, six cards at their full prices with no ribbon or clock, \"This crate isn't out yet.\" on the HunChess Crate, the Crate Key bought for coins (short refused, then coins drop and keys rise; a lost answer's retry is the same buy); 2 a row on a phone, 4 or 6 on a computer", async ({ page, browser }, testInfo) => {
  const computer = testInfo.project.name === "desktop";
  await asSignedIn(page, "shopper");
  await page.goto("/shop");
  // The coin (Eric, Nov 17: a king's head on a boss-style coin, no emoji): the top bar's is the drawn one (40 x 40), loaded.
  const coin = page.locator(".shop-coins img.coin-icon");
  await expect(coin).toBeVisible();
  await expect.poll(() => coin.evaluate((i: HTMLImageElement) => (i.complete ? i.naturalWidth : 0))).toBe(40);
  await expect(page.locator(".shop-coins")).not.toContainText("🪙");
  await expect(page.locator(".shop-offer")).toBeVisible();
  const offer = page.locator(".shop-offer");
  for (const words of ["SPECIAL OFFER", "Crate + Key Bundle", "3 Keys + 3 Random Crates", "Includes a chance at a", "Mythic Crate."]) await expect(offer).toContainText(words);
  await expect(offer.locator(".bundle-art svg")).toHaveCount(1);
  await expect(offer.locator(".shop-mythic-icon .mythic-crate-art")).toHaveCount(1);
  const cards = page.locator(".shop-card");
  await expect(cards.locator("strong")).toHaveText(["Boss Crate", "HunChess Crate", "Winter Crate", "Beta Crate", "Spring Crate", "Crate Key"]);
  await expect(page.locator('.shop-card[data-offer="spring"] .shop-card-art svg')).toHaveCount(1);
  await expect(page.locator('.shop-card[data-offer="boss"] .boss-crate-art')).toHaveCount(1);
  // (Its BOSS plate's letters are 8 px or more as drawn: Dec 30.)
  expect(await page.locator('.shop-card[data-offer="boss"] .boss-crate-plate text').evaluate((e: SVGTextElement) => parseFloat(getComputedStyle(e).fontSize) * e.getScreenCTM()!.d)).toBeGreaterThanOrEqual(8);
  // No ribbon, no struck price (SHOP.discount 0 since Dec 3): every card and the bundle at its full price, from the setting.
  expect(discountLabel()).toBeNull();
  for (const id of ["bundle", "boss", "hunchess", "gift", "beta", "spring", "key"] as const) {
    const box = page.locator(`[data-offer="${id}"]`);
    await expect(box.locator(".shop-ribbon")).toHaveCount(0);
    await expect(box.locator(".shop-price s")).toHaveCount(0);
    await expect(box.locator(".shop-price b")).toHaveText(String(SHOP.prices[id]));
    await expect(box.locator(".shop-price img.coin-icon")).toHaveCount(1);
  }
  // No clock (SHOP.limited, none since Dec 3: nothing in the shop rotates yet), and no card says "limited-time".
  expect(SHOP.limited).toEqual([]);
  await expect(page.locator(".shop-clock")).toHaveCount(0);
  expect((await cards.allTextContents()).join(" ")).not.toContain("limited-time");
  // 2 a row on a phone; on a computer 6 where the cards' room is 540 px or more (the 1366 × 768 laptop; 5 until the Spring Crate's card,
  // Dec 17), else 4 (this project's 1280 × 800). Dec 2, the layout audit's item 12: on 4 the key stood alone on a second row, half below the laptop's fold. At the laptop every
  // card's pill inside it, and the whole row in the window.
  const perRow = () => cards.evaluateAll((els) => els.filter((e) => Math.round(e.getBoundingClientRect().top) === Math.round(els[0]!.getBoundingClientRect().top)).length);
  expect(await perRow(), "cards a row").toBe(computer ? 4 : 2);
  if (computer) {
    const vp = page.viewportSize()!;
    await page.setViewportSize({ width: 1366, height: 768 });
    expect(await perRow(), "cards a row at 1366 × 768").toBe(6);
    const fit = await cards.evaluateAll((els) =>
      els.flatMap((c) => {
        const b = c.getBoundingClientRect();
        const bad: string[] = [];
        for (const sel of [".shop-price", ".shop-card-art", "strong"]) {
          const r = c.querySelector(sel)!.getBoundingClientRect();
          if (r.left < b.left || r.right > b.right) bad.push(`${c.getAttribute("data-offer")} ${sel} past its card`);
          // (A box can sit inside its card while its longest word pokes out of it: the words themselves, each line's box. Dec 17.)
          const words = document.createRange();
          words.selectNodeContents(c.querySelector(sel)!);
          for (const w of words.getClientRects()) if (w.left < b.left || w.right > b.right) bad.push(`${c.getAttribute("data-offer")} ${sel}'s words past its card`);
        }
        if (b.bottom > innerHeight + 0.5) bad.push(`${c.getAttribute("data-offer")} below the window (${Math.round(b.bottom)})`);
        return bad;
      }),
    );
    expect(fit, "the six cards fit at 1366 × 768").toEqual([]);
    await page.setViewportSize(vp);
  }
  // The pop-ups: the HunChess Crate's "This crate isn't out yet." (no HunChess crate exists yet: SHOP.cardCrates); nothing moves while it shows.
  const boxes = () => page.locator(".shop-offer, .shop-card, .area-tabs, .shop-line").evaluateAll((els) =>
      els.map((e) => {
        // (In the page, not the window: a tap may scroll its button into view.)
        const b = e.getBoundingClientRect();
        return [b.left + scrollX, b.top + scrollY, b.width, b.height].map(Math.round).join(",");
      }),
    );
  const before = await boxes();
  const pop = page.getByRole("dialog");
  await page.locator('.shop-card[data-offer="hunchess"] .shop-price').click();
  await expect(pop).toHaveText(/This crate isn't out yet\./);
  expect(await boxes()).toEqual(before);
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);
  // Escape the moment the pop-up is in the page (before it's painted): it closes too. (Its listener waited for a paint, so an Escape
  // pressed as it opened was lost: this test on CI, Nov 11. docs/decisions/2026-11-11-flaky-batch.md)
  await page.evaluate(() => {
    const w = window as unknown as { __popEsc?: boolean };
    w.__popEsc = false;
    const obs = new MutationObserver(() => {
      if (!document.querySelector(".shop-pop")) return;
      obs.disconnect();
      w.__popEsc = true;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
  await page.locator('.shop-card[data-offer="hunchess"] .shop-price').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __popEsc?: boolean }).__popEsc)).toBe(true);
  await expect(pop).toHaveCount(0);
  // The bundle's price: its buy pop-up, with what it gives and its odds (Dec 13); a tap outside closes it.
  await page.locator('.shop-offer .shop-price').click();
  await expect(pop).toContainText(/Buy the Crate \+ Key Bundle for 400 coins\?|You need [\d,]+ more coins\./);
  await expect(pop.locator(".shop-pop-note")).toHaveText(offerLine("bundle"));
  expect(await boxes()).toEqual(before);
  await page.mouse.click(5, 5);
  await expect(pop).toHaveCount(0);
  // The Crate Key sells for coins (Dec 3). The server refuses a buy short of coins (they went elsewhere after the pop-up opened): its
  // line, Buy grayed, the coin count read again, no key, and nothing moves.
  const price = keyPrice();
  const coins = page.locator(".shop-coins-buy");
  const keyPill = page.locator('.shop-card[data-offer="key"] .shop-price');
  const keysHeld = async () => ((await (await page.request.get("/api/locker")).json()) as { keys: number }).keys;
  await setCoins(page, price + 40);
  await page.reload();
  await expect(coins).toHaveAttribute("aria-label", `${price + 40} coins. Get coins`);
  await keyPill.click();
  await expect(pop).toContainText(`Buy a Crate Key for ${price} coins?`);
  await expect(pop.getByRole("button", { name: "Buy" })).toBeEnabled();
  expect(await boxes()).toEqual(before);
  // (The blue window, Dec 13, one size through every step: asked, short and bought below.)
  await expect(pop).toHaveClass(/\bff-window\b/);
  const keyAsked = await pop.boundingBox();
  await setCoins(page, 40);
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect(pop).toContainText(`You need ${price - 40} more coins.`);
  await expect(pop.getByRole("button", { name: "Buy" })).toBeDisabled();
  await expect(pop.locator(".shop-pop-rows dd")).toHaveText(["40", `${price}`, "–"]);
  expectSameBoxes(await pop.boundingBox(), keyAsked, "the key's pop-up keeps its size when short");
  await expect(coins).toHaveAttribute("aria-label", "40 coins. Get coins");
  expect(await keysHeld()).toBe(0);
  expect(await boxes()).toEqual(before);
  await pop.getByRole("button", { name: "Cancel" }).click();
  await expect(pop).toHaveCount(0);
  // Short before the tap: the pop-up says so and Buy is grayed.
  await keyPill.click();
  await expect(pop).toContainText(`You need ${price - 40} more coins.`);
  await expect(pop.getByRole("button", { name: "Buy" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);
  // Enough: Buy, and the coin count drops by the price; the pop-up says how many keys you have, and Go to Crates shows the key there.
  await setCoins(page, price + 50);
  await page.reload();
  await expect(coins).toHaveAttribute("aria-label", `${price + 50} coins. Get coins`);
  await keyPill.click();
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect(pop).toContainText("Added to your keys.You have 1 crate key now.");
  expectSameBoxes(await pop.boundingBox(), keyAsked, "the key's pop-up keeps its size when bought");
  await expect(coins).toHaveAttribute("aria-label", "50 coins. Get coins");
  expect(await keysHeld()).toBe(1);
  expect(await boxes()).toEqual(before);
  await pop.getByRole("button", { name: "Go to Crates" }).click();
  await expect(pop).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Crates", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".crates").getByTestId("keys-stat").locator("b")).toHaveText("1");
  // Both tries' answers lost on the way (the buy went through; the phone never heard: PR #1218's review, M1): a plain line, the coins
  // read again, and Buy asks about the same buy (the same request id), which the server answers without a second key or charge.
  await setCoins(page, price + 50);
  await page.reload();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await expect(coins).toHaveAttribute("aria-label", `${price + 50} coins. Get coins`);
  const sent: string[] = [];
  let lose = 2;
  await page.route("**/api/shop/key", async (route) => {
    sent.push((route.request().postDataJSON() as { request: string }).request);
    const answer = await route.fetch();
    await (lose-- > 0 ? route.abort("failed") : route.fulfill({ response: answer }));
  });
  await keyPill.click();
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect(pop).toContainText("We couldn't reach the server. Tap Buy to try again.");
  await expect(coins).toHaveAttribute("aria-label", "50 coins. Get coins");
  await expect(pop.getByRole("button", { name: "Buy" })).toBeEnabled();
  expect(await keysHeld()).toBe(2);
  expect(await boxes()).toEqual(before);
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect(pop).toContainText("Added to your keys.You have 2 crate keys now.");
  await expect(coins).toHaveAttribute("aria-label", "50 coins. Get coins");
  expect(await keysHeld()).toBe(2);
  expect(sent).toHaveLength(3);
  expect(new Set(sent).size).toBe(1);
  await page.unroute("**/api/shop/key");
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(pop).toHaveCount(0);
  // Closed while the buy is out (Escape), both answers lost and the coins' re-read lost too (the delta review of #1218, D1): the pop-up
  // closes as the answer fails; reopened, its Buy asks about the same buy (buyCrateKey keeps the id, not the pop-up), so the server
  // answers it without a second key or charge. (Coins for two keys, so the reopened pop-up asks whichever count it shows.)
  await setCoins(page, price * 3);
  await page.reload();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await expect(coins).toHaveAttribute("aria-label", `${price * 3} coins. Get coins`);
  sent.length = 0;
  lose = 2;
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/shop/key", async (route) => {
    sent.push((route.request().postDataJSON() as { request: string }).request);
    const answer = await route.fetch();
    if (lose === 2) await held;
    await (lose-- > 0 ? route.abort("failed") : route.fulfill({ response: answer }));
  });
  await page.route("**/api/me**", (route) => route.abort("failed"));
  await keyPill.click();
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect.poll(() => sent.length).toBe(1);
  await page.keyboard.press("Escape");
  release();
  await expect(pop).toHaveCount(0);
  expect(sent).toHaveLength(2);
  expect(await keysHeld()).toBe(3);
  await keyPill.click();
  await expect(pop).toContainText(`Buy a Crate Key for ${price} coins?`);
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect(pop).toContainText("Added to your keys.You have 3 crate keys now.");
  await expect(coins).toHaveAttribute("aria-label", `${price * 2} coins. Get coins`);
  expect(await keysHeld()).toBe(3);
  expect(sent).toHaveLength(3);
  expect(new Set(sent).size).toBe(1);
  await page.unroute("**/api/me**");
  await page.unroute("**/api/shop/key");
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(pop).toHaveCount(0);
  // The stills, at deviceScaleFactor 2, in a context of their own (the same account), from the computer's run.
  const shots = process.env.SHOP_PAGE_SHOTS;
  if (shots && computer) {
    // (Coins for the key's pop-up to ask, Dec 3: its still "-key".)
    await setCoins(page, 250);
    const state = await page.context().storageState();
    const sizes = [
      // (Eric's phone first: 428 × 746, his iPhone in Safari with its bars.)
      ["phone-428", 428, 746, ["light"]],
      ["phone-390", 390, 844, ["light", "dark"]],
      ["phone-320", 320, 640, ["light"]],
      ["computer-1440", 1440, 900, ["light", "dark"]],
    ] as const;
    for (const [name, width, height, schemes] of sizes) {
      for (const colorScheme of schemes) {
        const ctx = await browser.newContext({ storageState: state, deviceScaleFactor: 2, viewport: { width, height }, colorScheme, baseURL: testInfo.project.use.baseURL });
        const p = await ctx.newPage();
        await p.goto("/shop");
        await expect(p.locator(".shop-card")).toHaveCount(6);
        await p.waitForTimeout(400);
        await p.screenshot({ path: `${shots}/${name}-${colorScheme}-top.png` });
        if (!name.startsWith("computer")) {
          await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
          await p.waitForTimeout(300);
          await p.screenshot({ path: `${shots}/${name}-${colorScheme}-scrolled.png` });
        }
        await p.locator('.shop-card[data-offer="key"] .shop-price').click();
        await expect(p.getByRole("dialog")).toContainText("Buy a Crate Key for");
        await p.waitForTimeout(300);
        await p.screenshot({ path: `${shots}/${name}-${colorScheme}-key.png` });
        await ctx.close();
      }
    }
  }
});

/**
 * The shop page's width (Eric, Nov 8): on a computer (the desktop project, 1440 by 900) all three tabs sit 120 to 160 px in from the
 * main column on each side (about one filter chip, 140 px), and the tabs row, the blue box, the chips row and the first item card
 * share its left and right edges within 2 px (the card's right edge is its grid's). On a phone the old 14 px gutter is unchanged.
 * PADDED_SHOTS=<dir>: the three tabs' stills at 1440 by 900.
 */
test("the shop page's width (Eric, Nov 8): on a computer all three tabs sit 120 to 160 px in from the main column, edges aligned; on a phone the 14 px gutter stays; in a small window (900 × 700, Dec 6) nothing runs past its right edge", async ({ page }, testInfo) => {
  const computer = testInfo.project.name === "desktop";
  if (computer) await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1")); // (The Crates tab's rows listed, Dec 2.)
  await asSignedIn(page, "pawn");
  await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 40 }]);
  await page.goto("/shop");
  const cases = [
    // The Shop tab's page (Nov 9): the special offer's banner and its cards (paused Nov 8 while nothing was for sale).
    { tab: "Shop", shot: "shop", chips: null, box: ".shop-offer", card: ".shop-card", grid: ".shop-cards" },
    { tab: "Crates", shot: "crates", chips: null, box: null, card: ".crates .crate-row", grid: ".crates" },
    { tab: "Inventory", shot: "locker-W", chips: ".locker-tabs", box: ".locker-preview", card: ".locker-item", grid: ".locker-grid" },
  ] as const;
  const rect = (sel: string) =>
    page.locator(sel).first().evaluate((el) => {
      const b = el.getBoundingClientRect();
      return { l: b.left, r: b.right };
    });
  for (const c of cases) {
    await page.getByRole("tab", { name: c.tab, exact: true }).click();
    await expect(page.locator(c.card).first()).toBeVisible();
    const col = await rect(".screen.shop");
    // The tabs row, the blue box, the chips row, and the first card (its left edge, and its grid's right edge).
    const els: [string, { l: number; r: number }][] = [["tabs", await rect(".area-tabs")]];
    if (c.box) els.push(["blue box", await rect(c.box)]);
    if (c.chips) els.push(["chips", await rect(c.chips)]);
    els.push(["first card", { l: (await rect(c.card)).l, r: (await rect(c.grid)).r }]);
    const tabs = els[0]![1];
    for (const [name, e] of els) {
      const inL = e.l - col.l;
      const inR = col.r - e.r;
      if (computer) {
        expect(inL, `${c.tab}: ${name} left inset`).toBeGreaterThanOrEqual(120);
        expect(inL, `${c.tab}: ${name} left inset`).toBeLessThanOrEqual(160);
        expect(inR, `${c.tab}: ${name} right inset`).toBeGreaterThanOrEqual(120);
        expect(inR, `${c.tab}: ${name} right inset`).toBeLessThanOrEqual(160);
      } else {
        // The old gutter: 14 px each side.
        expect(Math.abs(inL - 14), `${c.tab}: ${name} left inset`).toBeLessThanOrEqual(1);
        expect(Math.abs(inR - 14), `${c.tab}: ${name} right inset`).toBeLessThanOrEqual(1);
      }
      expect(Math.abs(e.l - tabs.l), `${c.tab}: ${name} left edge`).toBeLessThanOrEqual(2);
      expect(Math.abs(e.r - tabs.r), `${c.tab}: ${name} right edge`).toBeLessThanOrEqual(2);
    }
    const shots = process.env.PADDED_SHOTS;
    if (computer && shots) await page.screenshot({ path: `${shots}/${c.shot}-computer-padded.png` });
  }
  // The small window (KEY_SIZES, 900 × 700; Dec 6): the front door's column is the phone's there, and the shop ran 340 px past it on
  // every tab (the computer layout's --col, the window's width, reached it). The page, the coins pill and the tabs stay inside the window.
  if (!computer) return;
  await page.setViewportSize({ width: 900, height: 700 });
  for (const c of cases) {
    await page.getByRole("tab", { name: c.tab, exact: true }).click();
    await expect(page.locator(c.card).first()).toBeVisible();
    const fit = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      win: innerWidth,
      pill: document.querySelector(".shop-coins-buy")!.getBoundingClientRect().right,
      tabs: document.querySelector(".area-tabs")!.getBoundingClientRect().right,
    }));
    expect(fit.page, `${c.tab}: the page's width at 900`).toBeLessThanOrEqual(fit.win);
    expect(fit.pill, `${c.tab}: the coins pill's right edge at 900`).toBeLessThanOrEqual(fit.win);
    expect(fit.tabs, `${c.tab}: the tabs' right edge at 900`).toBeLessThanOrEqual(fit.win);
  }
});

/**
 * Rare frames and the item preview (Eric, Nov 12; docs/decisions/2026-11-27-rare-frames-preview.md). In the locker a Common tile
 * has no frame, a Legendary one gold and a Mythic one diamond, each tile the same size. A tile's own tap still wears it; its small
 * magnifier opens the preview instead: the pawn riding the ride (or wearing the hat) in a framed box, the item's name and
 * "Mythic · Ride", Close (Escape too); nothing worn by it. A crate's item tile (under its tier's row) opens the same preview with a tap.
 */
test("rare frames: gold Legendary, diamond Mythic, commons plain; the magnifier previews a pawn riding a ride or wearing a hat, the tile's tap still wears it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1")); // (The Winter Crate's row listed though none is held, Dec 2.)
  await asSignedIn(page, "frames");
  await page.goto("/shop");
  await giveItems(page, [
    { def: "beanie", color: "red" },
    { def: "candy-cane", color: "red" },
    { def: "riding-chirp", color: "red" },
  ]);
  await page.reload();
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  const tile = (name: string) => page.locator(".locker-cell").filter({ has: page.getByRole("button", { name: new RegExp(`^${name}, `) }) });
  await expect(tile("Beanie").locator(".locker-item")).not.toHaveClass(/frame-/);
  await expect(tile("Candy Cane").locator(".locker-item")).toHaveClass(/frame-gold/);
  await expect(tile("Riding Chirp").locator(".locker-item")).toHaveClass(/frame-diamond/);
  const sizes = await page.locator(".locker-item").evaluateAll((els) => els.map((e) => `${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect(new Set(sizes).size, `every tile the same size: ${sizes.join(" ")}`).toBe(1);
  // The magnifier: the preview, nothing worn.
  await page.getByRole("button", { name: "Preview Riding Chirp" }).click();
  const box = page.getByRole("dialog");
  await expect(box.locator(".item-preview-stage.frame-diamond .avatar.riding[data-ride=riding-chirp]")).toHaveAttribute("data-drawn", "1");
  await expect(box.locator("#item-preview-title")).toHaveText("Riding Chirp");
  await expect(box.locator(".item-preview-tier")).toHaveText("Mythic · Ride");
  await expect(page.locator(".locker-worn")).toHaveCount(0);
  const stage = (await box.locator(".item-preview-stage").boundingBox())!;
  const vp = page.viewportSize()!;
  expect(stage.x).toBeGreaterThanOrEqual(0);
  expect(stage.x + stage.width).toBeLessThanOrEqual(vp.width);
  await box.getByRole("button", { name: /Close/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The tile's own tap still wears it.
  await page.getByRole("button", { name: /^Riding Chirp, / }).click();
  await expect(tile("Riding Chirp").locator(".locker-worn")).toHaveText("Worn");
  // A hat's preview: the pawn wearing it; Escape closes it.
  await page.getByRole("button", { name: "Preview Beanie" }).click();
  await expect(page.getByRole("dialog").locator(".item-preview-stage:not([class*=frame-]) .avatar")).toHaveCount(1);
  await expect(page.getByRole("dialog").locator(".item-preview-tier")).toHaveText("Common · Head");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // A crate's items (Dec 2: under its Transcendent spin's row): a tile's tap previews it (the Fire & Ice Crown, Mythic: diamond).
  await page.getByRole("tab", { name: "Crates", exact: true }).click();
  await page.locator('.crate-row[data-crate="winter-1"]').click();
  await page.locator('.tier-row[data-tier="fischer"]').click();
  await expect(page.locator(".crate-tile.frame-gold")).toHaveCount(2);
  await expect(page.locator(".crate-tile.frame-diamond")).toHaveCount(1);
  await page.getByRole("button", { name: "Preview Fire & Ice Crown" }).click();
  await expect(page.getByRole("dialog").locator(".item-preview-stage.frame-diamond .avatar")).toHaveCount(1);
  await expect(page.getByRole("dialog").locator(".item-preview-tier")).toHaveText("Mythic · Head");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

/**
 * "Not tradeable" in the locker (Dec 18): a copy that never trades (here a Claus Crate's) says so in a ribbon on its bottom edge, keeps
 * its color and purity, stacks only with copies like it, and its tile is the size of every other tile. On an etched copy that never
 * trades, the etching mark sits clear of the ribbon (the review of the locker's ribbon, S1). (Scoresheets are open only to
 * admins until launch, so the locker's answer gets the etching here: this is the tile's layout, not the forge.)
 */
test("locker: a copy that never trades says Not tradeable, stacks apart, and its tile keeps the same size", async ({ page }) => {
  await asSignedIn(page, "never-trades");
  await page.goto("/shop");
  const [, , claus, etchedClaus] = await giveItems(page, [
    { def: "beanie", color: "red" },
    { def: "beanie", color: "red" },
    { def: "beanie", color: "red" },
    { def: "candy-cane", color: "red" },
  ]);
  await localSql(page, "UPDATE items SET crate = ? WHERE id IN (?, ?)", CLAUS_CRATE.id, claus!, etchedClaus!);
  const etching = { id: "e2e-never-etch", etching: "pieces", tier: "gold", slot: 0, count: 41, moves: 0, checks: 0, madeAt: Date.now() };
  const withEtching = (l: { scoresheets?: unknown } | undefined) => l && { ...l, scoresheets: { forges: [], blocks: {}, etchings: { [etchedClaus!]: [etching] } } };
  await page.route(/\/api\/(me|locker)(\?|$)/, async (route) => {
    if (!readsProfile(route.request())) return route.continue();
    const res = await route.fetch();
    const body = await res.json().catch(() => null);
    if (!body) return route.fulfill({ response: res });
    await route.fulfill({ response: res, json: "items" in body ? withEtching(body) : { ...body, locker: withEtching(body.locker) } });
  });
  // Wearing it answers with the whole locker too: the same etching goes in, or the tile loses it as soon as the answer comes.
  await page.route("**/api/locker/equip", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: withEtching(await res.json()) });
  });
  await page.reload();
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  const tiles = page.locator(".locker-item");
  await expect(tiles).toHaveCount(3);
  const never = page.getByRole("button", { name: /^Beanie, Red, purity [\d.]+%, not tradeable\./ });
  await expect(never.locator(".not-tradeable")).toHaveText("Not tradeable");
  await expect(never.locator(".locker-count")).toHaveCount(0);
  const other = page.getByRole("button", { name: /^Beanie, Red, purity [\d.]+%, 2 of them\./ });
  await expect(other.locator(".not-tradeable")).toHaveCount(0);
  const sizes = await tiles.evaluateAll((els) => els.map((e) => `${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect(new Set(sizes).size, `every tile the same size: ${sizes.join(" ")}`).toBe(1);
  // The etched one: its corner mark clear of its ribbon.
  const cell = page.locator(".locker-cell").filter({ has: page.getByRole("button", { name: /^Candy Cane, Red, purity [\d.]+%, not tradeable, with an etching\./ }) });
  const ribbon = await cell.locator(".locker-never .not-tradeable").boundingBox();
  const mark = await cell.getByTestId("etch-mark").boundingBox();
  expect(ribbon && mark, "the ribbon and the mark both show").toBeTruthy();
  const meet = mark!.y + mark!.height + 1.5 > ribbon!.y && mark!.x - 1.5 < ribbon!.x + ribbon!.width && mark!.x + mark!.width + 1.5 > ribbon!.x;
  expect(meet, `the corner mark (and its 1.5 px ring) clear of the ribbon: mark ${JSON.stringify(mark)}, ribbon ${JSON.stringify(ribbon)}`).toBe(false);
  // Etched (Dec 30): the row's fourth button shows only that one, and says so where a tab's items have none; the row never moves.
  const row = page.getByTestId("locker-trade");
  const places = () => row.getByRole("button").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(","); }));
  const before = await places();
  expect(before).toHaveLength(4);
  await row.getByRole("button", { name: "Etched", exact: true }).click();
  await expect(tiles).toHaveText([/Candy Cane/]);
  expect(await places()).toEqual(before);
  await page.getByRole("tab", { name: "Head", exact: true }).click();
  await expect(page.getByText("Nothing here has an etching.")).toBeVisible();
  expect(await places()).toEqual(before);
  await page.getByRole("tab", { name: "All", exact: true }).click();
  // The paper opens the magnifier's own pop-up, its etchings on it, and wears nothing.
  await page.getByRole("button", { name: "Etchings on Candy Cane" }).click();
  await expect(page.getByRole("dialog").locator("#item-preview-title")).toHaveText("Candy Cane");
  await expect(page.getByRole("dialog").getByTestId("etch-row")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".locker-worn")).toHaveCount(0);
  // Its tap area is around the mark, clear of the magnifier's; the picture's middle and the name still wear the item.
  const area = (await cell.locator(".locker-paper").boundingBox())!;
  expect(area.x <= mark!.x && area.y <= mark!.y && area.x + area.width >= mark!.x + mark!.width && area.y + area.height >= mark!.y + mark!.height, "the tap area is over the whole mark").toBe(true);
  const peek = (await cell.locator(".locker-peek").boundingBox())!;
  expect(peek.x - 5 - (area.x + area.width), "px between the paper's tap area and the magnifier's").toBeGreaterThan(8);
  const art = (await cell.locator(".locker-art").boundingBox())!;
  expect(area.x + area.width).toBeLessThan(art.x + art.width / 2);
  const wore = page.waitForResponse((r) => r.url().endsWith("/api/locker/equip"));
  await cell.locator(".locker-item").click();
  expect((await wore).status()).toBe(200);
  await expect(cell.locator(".locker-worn")).toHaveText("Worn");
});

/**
 * Deleting is off (Eric, Dec 30: "That's way too easy … let's just disable it for now"; INVENTORY.deleting): a right-click, a hold or a
 * key on an item of yours opens nothing, asks the server nothing and never wears it, and its label offers no delete. A tap still wears it.
 */
test("an item in the inventory can't be deleted by a right-click, a hold or a key, and none of them wears it", { tag: "@phone-only" }, async ({ page }) => {
  await asSignedIn(page, "no-delete");
  await page.goto("/shop");
  await giveItems(page, [{ def: "beanie", color: "red" }]);
  await page.reload();
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  const asked: string[] = [];
  page.on("request", (r) => r.method() === "POST" && /\/api\/locker\/(delete|equip)/.test(r.url()) && asked.push(r.url()));
  const beanie = page.locator(".locker-item");
  await expect(beanie).toHaveAttribute("aria-label", /^Beanie, Red, purity [\d.]+%\.$/);
  const nothing = async (what: string) => {
    await page.waitForTimeout(300);
    await expect(page.getByRole("dialog"), what).toHaveCount(0);
    await expect(page.locator(".locker-worn"), what).toHaveCount(0);
    expect(asked, what).toEqual([]);
  };
  await beanie.click({ button: "right" });
  await nothing("a right-click");
  await beanie.click({ delay: 800 });
  await nothing("a hold");
  for (const key of ["Delete", "Backspace", "ContextMenu", "Shift+F10"]) await beanie.press(key);
  await nothing("a key");
  // (Enter right after a right-click is a tap of its own.)
  await beanie.click({ button: "right" });
  await beanie.press("Enter");
  await expect(page.locator(".locker-worn")).toHaveText("Worn");
});

/**
 * The inventory's second row (Dec 30): small buttons from the left, as the tabs over them, on one row at every key size in every language, each with
 * 40 px or more for a finger, clear of the tabs over it and the items under it, and room for another button on the smallest phone.
 */
test("the inventory's small filter row: one row, 40 px a tap and room for one more, at every key size in every language (Dec 30) @phone-only", async ({ page, browser }) => {
  test.setTimeout(4 * 60_000);
  await asSignedIn(page, "filters");
  await page.goto("/shop");
  await giveItems(page, [{ def: "beanie", color: "red" }]);
  const state = await page.context().storageState();
  const open = (l: { scoresheets?: unknown } | undefined) => l && { ...l, scoresheets: { forges: [], blocks: {}, etchings: {} } };
  const at = async (size: (typeof KEY_SIZES)[number]) => {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, storageState: state, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.route(/\/api\/(me|locker)(\?|$)/, async (route) => {
      if (!readsProfile(route.request())) return route.continue();
      const res = await route.fetch();
      const body = await res.json().catch(() => null);
      if (!body) return route.fulfill({ response: res });
      await route.fulfill({ response: res, json: "items" in body ? open(body) : { ...body, locker: open(body.locker) } });
    });
    for (const lang of ["en", "de", "es", "fr", "pt-BR", "ru"]) {
      await p.goto(`/shop?lang=${lang}`);
      await p.locator(".area-tabs button").nth(3).click();
      await expect(p.locator(".locker-trade button")).toHaveCount(4);
      await p.evaluate(() => document.fonts.ready);
      const bad = await p.evaluate(() => {
        const out: string[] = [];
        const row = document.querySelector(".locker-trade")!;
        const buttons = [...row.querySelectorAll("button")];
        const boxes = buttons.map((b) => b.getBoundingClientRect());
        const last = boxes.at(-1)!;
        if (new Set(boxes.map((b) => Math.round(b.top))).size > 1) out.push("more than one row");
        const start = document.querySelector(".locker-tabs button")!.getBoundingClientRect().left;
        if (Math.abs(boxes[0]!.left - start) > 0.5) out.push(`it starts at ${boxes[0]!.left}, the tabs at ${start}`);
        const free = row.getBoundingClientRect().right - last.right;
        if (free < 46) out.push(`${Math.round(free)} px left for one more`);
        buttons.forEach((b, i) => {
          const words = b.querySelector(".fit")!;
          if (words.getBoundingClientRect().width > boxes[i]!.width) out.push(`"${b.textContent}" runs out of its button`);
          if (parseFloat(getComputedStyle(words).fontSize) < (b.dataset.filter === "etched" ? 11 : 10)) out.push(`"${b.textContent}" is ${getComputedStyle(words).fontSize}`);
          // (Where a finger lands: from the button's middle out, how far its own tap area goes.)
          const [x, y] = [boxes[i]!.x + boxes[i]!.width / 2, boxes[i]!.y + boxes[i]!.height / 2];
          const reach = (dx: number, dy: number) => { let n = 0; while (n < 100 && document.elementFromPoint(x + dx * n, y + dy * n)?.closest("button") === b) n += 0.5; return n; };
          const [w, h] = [reach(1, 0) + reach(-1, 0), reach(0, 1) + reach(0, -1)];
          if (w < 40 || h < 40) out.push(`"${b.textContent}": a tap area of ${w} x ${h}`);
        });
        const items = document.querySelector(".locker-item")!.getBoundingClientRect().top;
        const tabs = Math.max(...[...document.querySelectorAll(".locker-tabs button")].map((e) => e.getBoundingClientRect().bottom));
        if (boxes[0]!.top - 7 < tabs || boxes[0]!.bottom + 7 > items) out.push(`the tap areas meet the tabs or the items: ${[tabs, boxes[0]!.top, boxes[0]!.bottom, items].map(Math.round)}`);
        return out;
      });
      expect.soft(bad, `${size.name}, ${lang}`).toEqual([]);
    }
    await ctx.close();
  };
  for (let i = 0; i < KEY_SIZES.length; i += 2) await Promise.all(KEY_SIZES.slice(i, i + 2).map(at));
});

/**
 * An etched copy's mark covers no word or number of its tile (Dec 30: "90.6%" read "0.6%" on the Tommy Gun at 1920 wide), at every key
 * size, in English and in the language with the longest words here; nor the magnifier, Worn, "Hidden by your outfit" or the ribbon.
 */
test("the inventory's etching mark is clear of every word and number on its tile, at every key size (Dec 30) @phone-only", async ({ page, browser }) => {
  test.setTimeout(4 * 60_000);
  await asSignedIn(page, "mark-clear");
  await page.goto("/shop");
  const given = [
    { def: "tommy-gun", color: "red", blemish: 9.4 },
    { def: "beanie", color: "midnight", blemish: 0.12 },
    { def: "candy-cane", color: "red", blemish: 15 },
    { def: "ski-goggles", color: "emerald", blemish: 88.88 },
    { def: "fire-ice-crown", color: "pearl", blemish: 9.41 },
  ].filter((i) => itemDef(i.def));
  const ids = await giveItems(page, given);
  await localSql(page, "UPDATE items SET crate = ? WHERE id = ?", CLAUS_CRATE.id, ids[2]!);
  const state = await page.context().storageState();
  const etchings = Object.fromEntries(ids.map((id, i) => [id, [{ id: `e2e-mark-${i}`, etching: "pieces", tier: "gold", slot: 0, count: 41, moves: 0, checks: 0, madeAt: Date.now() }]]));
  const etched = (l: { scoresheets?: unknown } | undefined) => l && { ...l, scoresheets: { forges: [], blocks: {}, etchings } };
  const at = async (size: (typeof KEY_SIZES)[number]) => {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, storageState: state, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.route(/\/api\/(me|locker)(\?|$)/, async (route) => {
      if (!readsProfile(route.request())) return route.continue();
      const res = await route.fetch();
      const body = await res.json().catch(() => null);
      if (!body) return route.fulfill({ response: res });
      await route.fulfill({ response: res, json: "items" in body ? etched(body) : { ...body, locker: etched(body.locker) } });
    });
    for (const lang of ["en", "de"]) {
      await p.goto(`/shop?lang=${lang}`);
      await p.locator(".area-tabs button").nth(3).click();
      await expect(p.getByTestId("etch-mark")).toHaveCount(given.length);
      await p.evaluate(() => document.fonts.ready);
      const bad = await p.evaluate(() => {
        const out: string[] = [];
        for (const mark of document.querySelectorAll('[data-testid="etch-mark"]')) {
          const m = mark.getBoundingClientRect();
          const tile = mark.closest(".locker-item")!;
          // (As it is, worn, and worn or not under an outfit: the tile's own classes and labels.)
          const label = (cls: string, text: string) => Object.assign(document.createElement("span"), { className: cls, textContent: text });
          for (const kind of ["plain", "worn", "covered"]) {
            const added = kind === "plain" ? [] : [label("locker-worn", "Getragen"), ...(kind === "covered" ? [label("locker-covered", "Vom Outfit verdeckt")] : [])];
            tile.append(...added);
            tile.classList.toggle("covered", kind === "covered");
            const r = mark.getBoundingClientRect();
            const words = [...tile.querySelectorAll("strong, .small, .not-tradeable, .locker-worn, .locker-covered")].flatMap((e) => {
              const range = document.createRange();
              range.selectNodeContents(e);
              return [...range.getClientRects()].map((q) => ({ q, text: e.textContent ?? "" }));
            });
            words.push({ q: tile.parentElement!.querySelector(".locker-peek")!.getBoundingClientRect(), text: "the magnifier" });
            for (const { q, text } of words) if (q.right > r.left - 1.5 && q.left < r.right + 1.5 && q.bottom > r.top - 1.5 && q.top < r.bottom + 1.5) out.push(`${tile.querySelector("strong")!.textContent}, ${kind}: the mark covers "${text}"`);
            added.forEach((e) => e.remove());
            tile.classList.remove("covered");
          }
          if (m.width < 15) out.push("the mark isn't drawn");
        }
        return out;
      });
      expect(bad, `${size.name}, ${lang}`).toEqual([]);
    }
    await ctx.close();
  };
  for (let i = 0; i < KEY_SIZES.length; i += 2) await Promise.all(KEY_SIZES.slice(i, i + 2).map(at));
  // A trade's smaller cards, the mark put on every one of the trade scene's (its made-up trade has no etchings).
  for (const size of KEY_SIZES) {
    const p = await browser.newPage({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile });
    await p.goto("/?scene=trade");
    await expect(p.locator(".trade-cell .item-art svg").first()).toBeVisible();
    await p.evaluate(() => document.fonts.ready);
    const bad = await p.evaluate(() =>
      [...document.querySelectorAll(".trade-cell .locker-item")].flatMap((tile) => {
        const mark = Object.assign(document.createElement("span"), { className: "ss-corner" });
        tile.append(mark);
        const r = mark.getBoundingClientRect();
        return [...tile.querySelectorAll("strong, [data-rows] > .small, .trade-held-line")].flatMap((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return [...range.getClientRects()].some((q) => q.right > r.left && q.left < r.right && q.bottom > r.top + 1 && q.top < r.bottom - 1) ? [`${tile.getAttribute("aria-label")}: the mark covers "${e.textContent}"`] : [];
        });
      }),
    );
    expect(bad, `a trade, ${size.name}`).toEqual([]);
    await p.close();
  }
});

// (No service worker: page.route sees every save. The saves go with `keepalive`, and in a page the worker has taken, Chromium shows a
// keepalive request to page.route only if routing was on before the worker took the page. This test turns its routes off and on
// around a reload: on CI (#1357's run) the worker took the reloaded page first, and the failed save went to the server unrouted.
// docs/decisions/2026-12-11-shop-keepalive-route.md.)
test.describe(() => {
  test.use({ serviceWorkers: "block" });
  /**
   * A locker tap answers at once (Nov 30, Eric: "when you tap an item in inventory it lags because it's loading, I'd rather the tap is
   * immediate"): with the save held, the tile says Worn, the preview wears it and "Updating your look…" shows in its fixed place (there
   * all along, empty when idle: nothing shifts); let go, the line clears. A second tap while one is saving wins (stored too: after a
   * reload). A failed save puts the old look back and says so. docs/decisions/2026-11-30-inventory-tap-instant.md.
   */
  test("a locker tap shows its pick before the save answers, with \"Updating your look…\"; the last tap wins; a failed save puts the old look back", { tag: "@phone-only" }, async ({ page }) => {
    await asSignedIn(page, "tapnow");
    await page.goto("/shop");
    await giveItems(page, [
      { def: "beanie", color: "red" },
      { def: "candy-cane", color: "red" },
    ]);
    await page.reload();
    await page.getByRole("tab", { name: "Inventory", exact: true }).click();
    const tile = (name: string) => page.locator(".locker-cell").filter({ has: page.getByRole("button", { name: new RegExp(`^${name}, `) }) });
    const worn = page.locator(".locker-avatar svg.avatar-items > g > g");
    const line = page.locator(".locker-saving");
    await expect(line).toHaveText("");
    const place = await line.boundingBox();
    expect(place, "the line's place is there while idle").not.toBeNull();
    // Held: the pick shows before the save answers.
    let release = () => {};
    const held = new Promise<void>((go) => (release = go));
    await page.route("**/api/locker/equip", async (route) => {
      await held;
      await route.continue();
    });
    await tile("Beanie").locator(".locker-item").click();
    await expect(tile("Beanie").locator(".locker-worn")).toHaveText("Worn");
    await expect(worn).toHaveCount(1);
    await expect(line).toHaveText("Updating your look…");
    expectSameBoxes(await line.boundingBox(), place);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/locker-updating-${test.info().project.name}.png` });
    release();
    await expect(line).toHaveText("");
    await expect(tile("Beanie").locator(".locker-worn")).toHaveText("Worn");
    // The last tap wins: on, then off again while the first is saving; both saves go, the second last.
    let release2 = () => {};
    const held2 = new Promise<void>((go) => (release2 = go));
    await page.unroute("**/api/locker/equip");
    await page.route("**/api/locker/equip", async (route) => {
      await held2;
      await route.continue();
    });
    await tile("Candy Cane").locator(".locker-item").click();
    await expect(tile("Candy Cane").locator(".locker-worn")).toHaveText("Worn");
    await tile("Candy Cane").locator(".locker-item").click();
    await expect(tile("Candy Cane").locator(".locker-worn")).toHaveCount(0);
    await expect(line).toHaveText("Updating your look…");
    release2();
    await expect(line).toHaveText("");
    await expect(tile("Candy Cane").locator(".locker-worn")).toHaveCount(0);
    await expect(worn).toHaveCount(1);
    await page.unroute("**/api/locker/equip");
    await page.reload();
    await page.getByRole("tab", { name: "Inventory", exact: true }).click();
    await expect(tile("Beanie").locator(".locker-worn")).toHaveText("Worn");
    await expect(tile("Candy Cane").locator(".locker-worn")).toHaveCount(0);
    // A failed save: the old look back, and the line says so.
    await page.route("**/api/locker/equip", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "Something went wrong." }) }));
    await tile("Beanie").locator(".locker-item").click();
    await expect(line).toHaveText("Not saved: your last look is back.");
    await expect(tile("Beanie").locator(".locker-worn")).toHaveText("Worn");
    await expect(worn).toHaveCount(1);
    expectSameBoxes(await line.boundingBox(), place);
  });
});

/**
 * A crate's page, the crate room (Eric, Dec 2; docs/decisions/2026-12-02-crate-page-v2.md): it arrives with every section closed (each
 * tier's row and Colors and purity), with no "You have N", and with everything closed a 390 × 844 phone shows it all without scrolling. A
 * tier's row opens its items beneath as tiles (by tier, then name), a tile opens the item's preview, and the row's second tap closes it.
 * Leaving the page and coming back closes everything again ("always reset when you get out of the page"). A tap on the crate asks first
 * ("Open this crate?": Cancel or Escape closes it, nothing opens; Open starts the opening as the button does). Last in the file: its
 * crates and item stay off the other tests' counts. SHOP_SHOTS: the stills for the PR (closed, and a tier open), phone and computer.
 */
test("a crate page (Dec 2): closed on arrival and fits a 390 × 844 phone; a tier opens to its tiles and a tile previews; all closed again after leaving; a tap on the crate asks first", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const phone = test.info().project.name === "phone";
  if (phone) await page.setViewportSize({ width: 390, height: 844 });
  await asServerAdmin(page);
  await page.goto("/shop?crates");
  const grants = page.getByRole("region", { name: "Admin test grants" });
  await grants.getByRole("combobox", { name: "Crate" }).selectOption("beta-001");
  await grants.getByRole("button", { name: "+5 crates" }).click();
  await grants.getByRole("button", { name: "+1 crate key" }).click();
  const row = page.locator('.crate-row[data-crate="beta-001"]');
  await expect(row).toContainText("You have 5");
  const tiers = page.locator(".tier-row");
  const colors = page.locator(".odds-colors");
  const bonus = page.locator(".odds-bonus");
  const allClosed = async (when: string) => {
    await expect(tiers, when).toHaveCount(5);
    expect(await tiers.evaluateAll((els) => els.map((e) => e.getAttribute("aria-expanded"))), `${when}: every tier closed`).toEqual(Array(5).fill("false"));
    await expect(page.locator(".tier-items"), `${when}: no tiles`).toHaveCount(0);
    await expect(colors, `${when}: Colors and purity closed`).toHaveJSProperty("open", false);
    await expect(bonus, `${when}: Bonus crates closed`).toHaveJSProperty("open", false);
  };
  await row.click();
  await allClosed("on arrival");
  await expect(page.locator(".crate-room")).not.toContainText("You have");
  await expect(page.locator(".crate-room")).not.toContainText(crateDef("beta-001")!.blurb);
  await expect(page.getByRole("button", { name: "▶ Open · 1 key" })).toBeEnabled();
  // Closed, it all fits (the test switches under it are e2e's own, never a player's): nothing below the screen, nothing sideways.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const fit = await page.evaluate(() => ({
    bottom: document.querySelector(".odds-colors")!.getBoundingClientRect().bottom + window.scrollY,
    h: window.innerHeight,
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  if (phone) expect(fit.bottom, "everything closed fits a 390 × 844 phone").toBeLessThanOrEqual(fit.h);
  expect(fit.sideways).toBe(0);
  // On a computer its background runs from the side menu to the right column and covers neither (Dec 22: it was painted over both).
  if (!phone) {
    const [edges, sides] = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector(".crate-page")!, "::before");
      const w = (sel: string) => `${document.querySelector(sel)!.getBoundingClientRect().width}px`;
      return [[s.left, s.right], [w("nav[aria-label='Menu']"), w(".fd-right")]];
    });
    expect(edges, "the crate page's background, from the side menu to the right column").toEqual(sides);
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/crate-page-closed-${test.info().project.name}.png` });
  // A tier opens to its items' tiles, by name; a tile previews its item; a second tap closes the tier.
  const common = page.locator('.tier-row[data-tier="common"]');
  await common.click();
  await expect(common).toHaveAttribute("aria-expanded", "true");
  const names = presentItems(crateDef("beta-001")!, "common")
    .map((d) => itemDef(d)!.name)
    .sort((a, b) => a.localeCompare(b));
  const tiles = page.locator('.tier-items[data-tier="common"] .crate-tile');
  await expect(tiles).toHaveCount(names.length);
  expect(await tiles.locator(".crate-tile-name").allTextContents()).toEqual(names);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/crate-page-common-${test.info().project.name}.png` });
  await tiles.first().click();
  const preview = page.getByRole("dialog");
  await expect(preview.locator("#item-preview-title")).toHaveText(names[0]!);
  await expect(preview.locator(".item-preview-tier")).toContainText("Common");
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await common.click();
  await expect(common).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".tier-items")).toHaveCount(0);
  // Everything open, then leave the page (its back button, and another tab) and come back: all closed again.
  for (const leave of ["back", "tab"] as const) {
    await common.click();
    await page.locator('.tier-row[data-tier="fischer"]').click();
    await colors.locator("summary").click();
    await expect(colors).toHaveJSProperty("open", true);
    // (The bonus crate's odds in their own row, Dec 2: "Bonus item · 25%", opening to the same words as the Handbook's.)
    await expect(bonus.locator("summary")).toHaveText(`Bonus item · ${Math.round(CRATE_BONUS.chance * 100)}%›`);
    await bonus.locator("summary").click();
    await expect(bonus.locator(".crate-bonus-odds")).toBeVisible();
    await expect(bonus.locator(".crate-bonus-odds")).toContainText("also gives a bonus item");
    // (Each purity chip's chance exact and short: "1 in N" or a percent to 3 decimals, never a long float; the review of #1007.)
    const chips = await colors.locator(".color-chip").filter({ hasText: "Purity" }).allTextContents();
    expect(chips).toHaveLength(PURITY_BANDS.length);
    for (const chip of chips) expect(chip).toMatch(/: 1 in [\d,]+$|: \d+(\.\d{1,3})?%$/);
    await expect(page.locator(".tier-items")).toHaveCount(2);
    if (leave === "back") await page.getByRole("button", { name: "‹ Crates" }).click();
    else {
      await page.getByRole("tab", { name: "Inventory", exact: true }).click();
      await page.getByRole("tab", { name: "Crates", exact: true }).click();
    }
    await row.click();
    await allClosed(`after leaving by ${leave}`);
  }
  await page.reload();
  await row.click();
  await allClosed("after a reload");
  // A tap on the crate asks first: Cancel closes it and nothing opens; Escape closes it too.
  const art = page.locator(".crate-art-btn");
  await art.click();
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("Open this crate?");
  await expect(ask).toContainText("It uses 1 crate key.");
  // (Over the right column too, as the shop's other windows are: friends and chat dimmed, not clickable. Dec 22.)
  if (!phone)
    expect(await page.locator(".fd-right").evaluate((e) => {
      const b = e.getBoundingClientRect();
      return !!document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest(".crate-confirm-overlay");
    }), "the question covers the right column").toBe(true);
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  await expect(page.locator(".cox-reel")).toHaveCount(0);
  await art.click();
  await expect(ask).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ask).toHaveCount(0);
  // Open from the pop-up starts the opening, as the button does.
  // (Its start, Nov 27, Eric: "like a rubber band style where the slot of items looks like it's pulled back slightly before going full
  // speed": every frame from the tap, the sharp strip's place and the blurred copy's opacity. Still and sharp first, while the answer
  // comes; then pulled back, up to CRATE_OPEN.pullPx the other way, never blurred; then the spin, blurred, at full speed.)
  await page.evaluate(() => {
    const out: [number, number][] = [];
    (window as unknown as { __strip: typeof out }).__strip = out;
    const tick = () => {
      const sharp = document.querySelector(".cox-track.sharp");
      const blur = document.querySelector(".cox-track.blur");
      if (sharp && blur) out.push([new DOMMatrix(getComputedStyle(sharp).transform).m41, Number(getComputedStyle(blur).opacity)]);
      if (out.length < 600) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await art.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.locator(".cox-reel")).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __strip: [number, number][] }).__strip.some(([x]) => x < -200)), { timeout: 15_000 }).toBe(true);
  const strip = await page.evaluate(() => (window as unknown as { __strip: [number, number][] }).__strip);
  const moved = strip.findIndex(([x]) => x !== 0);
  const spin = strip.findIndex(([, blur]) => blur > 0);
  expect(moved, "frames of the still strip first").toBeGreaterThan(0);
  expect(strip.slice(0, moved).every(([, blur]) => blur === 0), "the still strip is sharp").toBe(true);
  const pulled = strip.slice(moved, spin);
  expect(pulled.length, "frames of the pull-back").toBeGreaterThan(3);
  expect(pulled.every(([x]) => x > 0 && x <= CRATE_OPEN.pullPx + 0.01), `pulled back: ${pulled.map(([x]) => x.toFixed(1))}`).toBe(true);
  expect(Math.max(...pulled.map(([x]) => x))).toBeGreaterThan(CRATE_OPEN.pullPx * 0.8);
  // (Then the spin, blurred: forward at full speed, well past where it started within a few frames.)
  expect(strip.slice(spin, spin + 6).some(([x]) => x < -40), "the spin at full speed").toBe(true);
  expect(errors).toEqual([]);
});

test("a Welcome Crate's page in light (Dec 22): \"Possible rides\" is pale on the crate's dark card", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("brc.theme", "light"));
  await page.goto("/shop?crates&nolanding");
  await page.getByText(/Welcome Crate 1/).first().click();
  const color = await page.getByRole("heading", { name: "Possible rides" }).evaluate((el) => getComputedStyle(el).color.match(/\d+/g)!.slice(0, 3).map(Number));
  expect(Math.min(...color)).toBeGreaterThan(180);
});

test("an item newer than the open page (an update while it's open): the crate says to reload, and its reveal waits for that", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?nolanding");
  await asSignedIn(page, "opener");
  await giveCrates(page, "winter-1", 2, 2);
  // (The server's answer and its locker name an item this page doesn't have, as an older page sees one the update added.)
  let real = "";
  await page.route("**/api/locker/open", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const id = body.item.id as string;
    real = body.item.def;
    const newer = <T extends { id: string; def: string }>(i: T) => (i.id === id ? { ...i, def: "newer-than-this-page" } : i);
    await route.fulfill({ response, json: { ...body, opened: undefined, item: newer(body.item), locker: { ...body.locker, items: body.locker.items.map(newer) } } });
  });
  await page.goto("/shop?crates");
  await page.getByRole("button", { name: /Winter Crate/ }).first().click();
  await page.getByRole("button", { name: /^▶ Open · 1 key/ }).click();
  const said = page.locator(".cox-status.error");
  await expect(said).toHaveText("Reload to see your new item.", { timeout: 15_000 });
  // (The crate's name has room above it on a phone: Dec 30.)
  expect((await page.locator(".cox-head .ff-title").boundingBox())!.y).toBeGreaterThanOrEqual(20);
  // Back, to another tab and to the crates again, in the same page: they show, as they did.
  await page.goBack();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await page.getByRole("tab", { name: "Crates", exact: true }).click();
  await expect(page.getByRole("region", { name: "More crates" })).toBeVisible();
  await expect(page.locator(".crate-opening")).toHaveCount(0);
  // The next one is the same, and Reload, where Done was, loads the page again: a page that knows the item shows its reveal.
  await page.getByRole("button", { name: /Winter Crate/ }).first().click();
  await page.getByRole("button", { name: /^▶ Open · 1 key/ }).click();
  await expect(said).toBeVisible({ timeout: 15_000 });
  await page.evaluate((def) => {
    const kept = JSON.parse(localStorage.getItem("hunchess-crate-unseen")!);
    localStorage.setItem("hunchess-crate-unseen", JSON.stringify({ ...kept, item: { ...kept.item, def } }));
  }, real);
  await page.getByRole("button", { name: "▶ Reload", exact: true }).click();
  await expect(page.locator(".reveal-card .reveal-name")).toContainText(itemDef(real)!.name, { timeout: 15_000 });
  expect(errors).toEqual([]);
});
