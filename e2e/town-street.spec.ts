import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, tapInTown, test, townHeld, townTap } from "./helpers.ts";

/**
 * The street town, round 2: the layout (Nov 5; docs/decisions/2026-11-05-street-town-layout.md), in an admin's town only
 * (everyone's since Nov 13; was admin-only via admin-town.ts STREET_TOWN until then). On a phone and a computer: it opens zoomed in, at the start (22, 25), the camera facing
 * north; a tap on Ginger Igloo walks you down Fountain Street to its door square and its card opens; the up arrow into Smudgy's Art
 * Gallery from its door opens his card; a park table works. Since Nov 13 it is everyone's town (players and guests): the old one is gone.
 * `STILLS=docs/street-town` also writes the stills: each street, the park and a home's card.
 * Round 3 (Nov 5): the buildings are boxes and the camera turns: the turn walked on both renderers (a tap and an arrow mid-turn and
 * after, every figure on screen at rest). Round 4 (the rows, the chase camera, the plan wrapping east-west only, its rows 6 up): the
 * squares moved with the plan; the turn is the chase camera's (behind you, the way you walk); round 2's and 3's stills tests went with
 * their plans (round 4's are in e2e/town-rows.spec.ts). Round 5 (one fixed view): the chase camera's turn test went with it
 * (e2e/town-fixed.spec.ts has the fixed view, the strips and the look round). Nov 6: on WebGL only. Nov 13: never the old town (a context
 * lost for good reloads the street town once, then says so).
 *
 * Split Dec 2 (the file took 8.6 to 9.9 minutes on a phone in CI): this file walks the streets and the places (homes, the park,
 * Alfil's Pyramid, the Hidden Boss, the Battle Tower); the drawing is e2e/town-street-render.spec.ts, the loading e2e/town-street-load.spec.ts.
 */
test.use({ actionTimeout: 15_000 });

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

const STILLS = process.env.STILLS;

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (A failed load names its address: Nov 13's "status of 500" on Meadow Street said nothing of which.)
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().startsWith("Failed to load resource") ? `${m.text()} (${m.location().url})` : m.text()));
  return errors;
}
const canvas = (p: Page) => p.locator("canvas.town-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];
type Hooks = {
  __townAt?: (k: string, id?: unknown) => { x: number; y: number } | null;
  __townGlide?: (to: string | readonly [number, number]) => void;
  __townCam?: () => { zoom: number; zoomTarget: number; focus: number[] };
  __townBossBack?: (id: string) => boolean;
};

/** The street town, an admin's, open by day (drawn with WebGL: its only drawing, Nov 6). */
async function openStreet(page: Page, query = "") {
  await asAdmin(page);
  await page.goto(`/town?sky=day${query}`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
}

/** Waits until the camera's focus holds still for half a second. */
async function settled(page: Page) {
  const focus = () => page.evaluate(() => (window as unknown as Hooks).__townCam?.().focus.map((x) => x.toFixed(3)).join(","));
  let last = await focus();
  await expect(async () => {
    await page.waitForTimeout(500);
    const now = await focus();
    const same = now === last;
    last = now;
    expect(same, "the camera at rest").toBe(true);
  }).toPass({ timeout: 20_000 });
}

/** Taps a home (the camera glides to it first) until its card opens. */
async function tapHome(page: Page, id: string, name: string) {
  const card = page.getByRole("dialog", { name, exact: true });
  // (Its boss to its rest square first, so a tap on the home can't land on the boss passing in front of it: its card is the boss's.)
  await expect.poll(() => page.evaluate((h) => (window as unknown as Hooks).__townBossBack?.(h) ?? false, id), { timeout: 30_000 }).toBe(true);
  // (Then the shared tap: the glide, the view held still, and the tap on the frame its point was read from, `tapInTown`.)
  return tapInTown(page, "home", id, card, { timeout: 30_000 });
}

test("the street town opens at its default zoom step, at the start (22, 25; the north edge round: 8 rows on), the camera facing north; a player's town (a guest's) is the street town too, on WebGL, from the same start (Nov 13: the old town is gone)", async ({ page }) => {
  const errors = watchErrors(page);
  // A player's town (a guest here): the street town, as an admin's (Nov 13; before, the old Canvas 2D town at (22, 17), zoomed out).
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
  expect(await you(page)).toEqual([22, 25]);
  // (Dec 4: at the opening step − and + are both live; each greys only at its end.)
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeEnabled();
  // An admin's: the same.
  await openStreet(page);
  expect(await you(page)).toEqual([22, 25]);
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeEnabled();
  const cam = (await page.evaluate(() => (window as unknown as Hooks).__townCam?.()))!;
  // (Round 4: the zoom is a step, 0 in .. 3 the overview; the default from the first frame, 2 since Nov 5 (Eric: "we're going with number
  // three for the default"). You open in the park: no step out.)
  expect(cam.zoom, "the default step from the first frame").toBe(2);
  expect(cam.zoomTarget).toBe(2);
  // Facing north: the camera looks up the board from behind you, its focus on your column, ahead of you (rows rising).
  expect(Math.abs(cam.focus[0]! - 22)).toBeLessThan(0.01);
  expect(cam.focus[1]!).toBeGreaterThanOrEqual(25);
  // The sky over the rooftops: the top of the world's box is sky (its blue), not a building. (Its middle half, Dec 7: with the world
  // engine the rows run to the screen's edge, Eric: "it should just be going up all the way ... really close to the edge", so a near
  // row's roof may reach the top corners of a wide box; until then the whole width.)
  const top = await canvas(page).evaluate((cv: HTMLCanvasElement) => {
    const d = cv.getContext("2d")!.getImageData(Math.round(cv.width / 4), 0, Math.round(cv.width / 2), 4).data;
    let blue = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2]! > d[i]! + 20 && d[i + 2]! > 150) blue++;
    return blue / (d.length / 4);
  });
  expect(top, "sky along the top").toBeGreaterThan(0.95);
  if (STILLS) {
    mkdirSync(STILLS, { recursive: true });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${STILLS}/1-park-${test.info().project.name}.png` });
  }
  expect(errors, "no page or console errors").toEqual([]);
});

test("walking down Fountain Street to Ginger Igloo's door: a tap on it walks you there, along the street, to its door square (34, 31), and its card opens", async ({ page }) => {
  const errors = watchErrors(page);
  await openStreet(page);
  await page.waitForTimeout(600);
  // Where you walk: every square the canvas says you're on, noted in the page as it changes. (data-you is written as a frame is drawn: at
  // the walk's 90 ms a step, a runner drawing a frame every 300 ms can step over the street's few squares between two frames, so the walk
  // goes at 450 ms a step, `__townPace`, Dec 19.)
  await page.evaluate(() => (window as unknown as { __townPace: (ms: number | null) => void }).__townPace(450));
  await canvas(page).evaluate((cv) => {
    const w = window as unknown as { __seen: string[] };
    w.__seen = [cv.dataset.you!];
    new MutationObserver(() => w.__seen.push(cv.dataset.you!)).observe(cv, { attributes: true, attributeFilter: ["data-you"] });
  });
  const card = await tapHome(page, "gingerbread", "Ginger Igloo");
  await expect.poll(async () => (await you(page)).join(","), { message: "at its door square", timeout: 20_000 }).toBe("34,31");
  const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
  // (Out of the park east, along Fountain Street: columns 33 to 36, rows 27 to 30.)
  expect(seen.some((s) => /^3[3-6],(2[7-9]|30)$/.test(s)), `along Fountain Street: ${[...new Set(seen)].join(" ")}`).toBe(true);
  await expect(card).toBeVisible();
  if (STILLS) {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${STILLS}/2-fountain-street-ginger-card-${test.info().project.name}.png` });
  }
  expect(errors, "no page or console errors").toEqual([]);
});

test("Meadow Street (the north edge round: Upper Street's homes moved south): each moved home's card opens on a tap", async ({ page }) => {
  test.setTimeout(200_000);
  const errors = watchErrors(page);
  await openStreet(page);
  await page.waitForTimeout(600);
  for (const [id, name] of [["hopper", "Chub & Chirp's Grassland"], ["pig", "Wrangler's Stall"], ["moo", "Moo & Moon Meadow"], ["hollow", "Hollow Peak"]] as const) {
    const card = await tapHome(page, id, name);
    await expect(card, name).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
  }
  expect(errors, "no page or console errors").toEqual([]);
});

test("Smudgy's Art Gallery: a tap walks you to its door square (19, 16); from there the arrow toward it opens its card and you stay put", async ({ page }) => {
  const errors = watchErrors(page);
  await openStreet(page);
  await page.waitForTimeout(600);
  const card = await tapHome(page, "smudgy", "Smudgy's Art Gallery");
  await expect.poll(async () => (await you(page)).join(","), { message: "at its door square", timeout: 20_000 }).toBe("19,16");
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  const at = await you(page);
  // (Round 4's chase camera: the key toward the gallery, north of you, is whichever the way you face makes it: up ahead, left and right
  // a quarter round.)
  const key = await towardKey(page, "N");
  await page.keyboard.down(key);
  await expect(card, `the arrow (${key}) against the gallery opens its card`).toBeVisible({ timeout: 5000 });
  await page.keyboard.up(key);
  expect(await you(page), "you didn't walk into it").toEqual(at);
  expect(errors, "no page or console errors").toEqual([]);
});

test("a park table: a tap on the one ahead on your left walks you to a free stool and you sit; its card shows 'Ranked' (Nov 27: live) and 'Casual' greyed; a tap elsewhere closes it and you stand", async ({ page }) => {
  const errors = watchErrors(page);
  await openStreet(page);
  await expect(canvas(page)).toHaveAttribute("data-sit", "0");
  // The park's fourth table, (19, 31), ahead on your left past the fountain: its stools (18, 31) and (20, 31). (The one on your row,
  // (19, 26), has a home's edge chip over it on a phone.)
  // (The tap on the frame its point came from: `townTap`, Nov 14.)
  expect(await townTap(page, "table", 3), "the table is drawn at the start").toBe(true);
  const cv = (await canvas(page).boundingBox())!;
  const card = page.getByRole("dialog", { name: "Chess table", exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Ranked", exact: true })).toBeEnabled();
  await expect(card.getByRole("button", { name: "Casual", exact: true })).toBeDisabled();
  await expect.poll(async () => (await you(page)).join(","), { message: "you walk to a stool", timeout: 5000 }).toMatch(/^(18|20),31$/);
  await expect(canvas(page)).toHaveAttribute("data-sit", "1");
  const stool = (await you(page)).join(",");
  await page.mouse.click(cv.x + cv.width * 0.3, cv.y + cv.height * 0.85);
  await expect(card).toBeHidden();
  await expect(canvas(page)).toHaveAttribute("data-sit", "0");
  expect((await you(page)).join(","), "you stand on the stool's square").toBe(stool);
  expect(errors, "no page or console errors").toEqual([]);
});

// ---- Round 3 (Nov 5): the buildings as boxes and the turning camera (docs/decisions/2026-11-05-street-town-boxes.md).

type Cam = { heading: number; headingTo: number };
const cam = async (page: Page) => (await page.evaluate(() => (window as unknown as { __townCam: () => Cam }).__townCam()))!;
/** The arrow key that walks you toward `dir` (N, E, S or W) as the camera faces now (round 5: north but on a home's strip). */
async function towardKey(page: Page, dir: "N" | "E" | "S" | "W") {
  const h = (await cam(page)).headingTo;
  const q = ((Math.round(h / 90) % 4) + 4) % 4;
  const d = { N: 0, E: 1, S: 2, W: 3 }[dir];
  return ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"][(d - q + 4) % 4]!;
}

// (Round 5: "the boxes and the chase camera's turn" went with the chase camera: e2e/town-fixed.spec.ts walks the one fixed view, a
// home's strip and the look round, on both renderers.)

test("Alfil's Pyramid (Eric, Nov 12: \"more grace\"): a tap on the half-hidden tile in front of his door, the sidewalk before it, the building's bottom edge or your own pawn at his door walks you to his door and the Go in card shows", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openStreet(page);
  // (His boss to his rest square at the far end of his box, so the taps land on the building, not on him.)
  await expect.poll(() => page.evaluate(() => (window as unknown as Hooks).__townBossBack?.("alfil") ?? false), { timeout: 30_000 }).toBe(true);
  const card = page.getByRole("dialog", { name: "Alfil's Pyramid", exact: true });
  /** Two rows out in South Street, before his door (open ground: a tap there is a square), the camera at rest. */
  const stepBack = async () => {
    await page.evaluate(() => (window as unknown as { __townWalk?: (sq: readonly [number, number]) => boolean }).__townWalk?.([37, 14]));
    await expect.poll(async () => (await you(page)).join(","), { timeout: 30_000 }).toBe("37,14");
    await settled(page);
  };
  const pickAt = (x: number, y: number) => page.evaluate(([x, y]) => (window as unknown as { __townPick?: (x: number, y: number) => { key: string } | null }).__townPick?.(x, y)?.key ?? null, [x, y] as const);
  const tapAt = async (x: number, y: number) => {
    const cv = (await canvas(page).boundingBox())!;
    if (isMobile) await page.touchscreen.tap(cv.x + x, cv.y + y);
    else await page.mouse.click(cv.x + x, cv.y + y);
  };
  const arrives = async (what: string) => {
    await expect(card, `${what}: the card`).toBeVisible({ timeout: 5000 });
    await expect(card.getByRole("button", { name: "Go in" })).toBeVisible();
    // (His door square (37, 16), or the one beside it if someone stands there.)
    await expect.poll(async () => { const [c, r] = await you(page); return r === 16 && Math.abs(c - 37) <= 1; }, { message: `${what}: at his door`, timeout: 20_000 }).toBe(true);
    await expect(card, `${what}: the card stays`).toBeVisible();
  };
  await stepBack();
  // Before: a square two rows out is only a square.
  const open = (await page.evaluate(() => (window as unknown as Hooks).__townAt?.("tap-square", [37, 14]) ?? null))!;
  expect(await pickAt(open.x, open.y), "two rows out: a square").toBe("sq:37,14");
  // 1. The tile in front of his door his picture half hides (the front of his lot's first row, 37, 17).
  // (Each point read and tapped with the town's frames held, `townHeld`: the frame on screen when the tap comes is the one the point was
  // read from, so nobody walks onto it in between. Nov 14, round 5: the tap's mechanics only.)
  await townHeld(page, async () => {
    const tile = (await page.evaluate(() => (window as unknown as Hooks).__townAt?.("tap-square", [37, 17]) ?? null))!;
    expect(tile, "the half-hidden tile drawn").not.toBeNull();
    expect(await pickAt(tile.x, tile.y), "the half-hidden tile").toBe("home:alfil");
    await tapAt(tile.x, tile.y);
  });
  await arrives("the half-hidden tile");
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // 2. The ground right in front of it: the sidewalk square beside his door square (a plain square until Nov 12).
  await stepBack();
  await townHeld(page, async () => {
    const foot = (await page.evaluate(() => (window as unknown as Hooks).__townAt?.("tap-square", [38, 16]) ?? null))!;
    expect(foot, "the sidewalk before his door drawn").not.toBeNull();
    expect(await pickAt(foot.x, foot.y), "the sidewalk before his door").toBe("home:alfil");
    await tapAt(foot.x, foot.y);
  });
  await arrives("the sidewalk before his door");
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // 3. The building's bottom edge: 3 px above its front's foot, at his door (the steps' foot).
  await stepBack();
  await townHeld(page, async () => {
    // (His box: the home whose front's foot spans his door's column.)
    const box = (await page.evaluate(() =>
      (window as unknown as { __townCam?: () => { boxes: { kind: string; foot: number[] | null }[] } }).__townCam?.().boxes.find((b) => b.kind === "home" && !!b.foot && Math.min(b.foot[6]!, b.foot[8]!) < 37.5 && Math.max(b.foot[6]!, b.foot[8]!) > 37.5) ?? null,
    ))!;
    expect(box?.foot, "his front drawn").toBeTruthy();
    const [x0, y0, x1, y1, , , wx0, , wx1] = box.foot!;
    const s = (37.5 - wx0!) / (wx1! - wx0!);
    const edge = { x: x0! + s * (x1! - x0!), y: y0! + s * (y1! - y0!) - 3 };
    expect(await pickAt(edge.x, edge.y), "the bottom edge").toBe("home:alfil");
    await tapAt(edge.x, edge.y);
  });
  await arrives("the bottom edge");
  // 4. Standing at his door, your own pawn over the tile in front of it: a tap there is still his (Eric's screenshot).
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await townHeld(page, async () => {
    const under = (await page.evaluate(() => (window as unknown as { __townCam?: () => { you: { x0: number; y0: number; x1: number; y1: number } | null } }).__townCam?.().you ?? null))!;
    expect(under, "your pawn drawn").not.toBeNull();
    const mid = { x: (under.x0 + under.x1) / 2, y: under.y0 + 0.4 * (under.y1 - under.y0) };
    expect(await pickAt(mid.x, mid.y), "a tap on you at his door").toBe("home:alfil");
    await tapAt(mid.x, mid.y);
  });
  await expect(card, "a tap on you at his door: the card").toBeVisible({ timeout: 5000 });
  if (STILLS) await page.screenshot({ path: `${STILLS}/alfil-door-tap-${test.info().project.name}.png` });
  expect(errors, "no page or console errors").toEqual([]);
});

/**
 * The Hidden Boss's building (Nov 13; docs/areas/town-square.md, "The Walk-up"), in everyone's town since Nov 13: its door, the hall (a
 * flat's door's line), up the stairs to the landing, up again to his room (the child at his game; his card's Challenge, greyed for a
 * guest: "Sign in to challenge him."; the challenge itself: hidden-boss-room.spec.ts), and back down both flights. `STILLS=<dir>` writes
 * the stills for the PR.
 */
test("the Hidden Boss's walk-up: its door, the hall, up two flights to his room, his Challenge (greyed for a guest), and back down", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  type Hooks = { __townAt?: (k: string, id: string) => { x: number; y: number } | null; __townGlide?: (to: string) => void; __shopAt?: (k: string, s?: unknown) => { x: number; y: number } | null; __shopLook?: (k: string, to?: string) => boolean };
  const room = page.locator("canvas.town-shop-canvas");
  const still = async (name: string, settle = 0) => {
    if (!STILLS) return;
    mkdirSync(STILLS, { recursive: true });
    // (Inside: after the room's name banner has gone.)
    await page.waitForTimeout(settle);
    await page.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });
  };
  /** Where the room's hook says to tap (`kind`, its square or the room a door leads to), on the page; null: not on screen. */
  const shopAt = async (kind: string, s?: unknown) => {
    const xy = await page.evaluate(([k, q]) => (window as unknown as Hooks).__shopAt?.(k as string, q) ?? null, [kind, s] as const);
    const cv = xy && (await room.boundingBox());
    return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null;
  };
  /** Up or down the stairs to `to`: a tap on them walks you there, their card's button takes you through. */
  const climb = async (to: "landing" | "top" | "front", button: "Go up" | "Go down") => {
    const card = page.getByRole("dialog", { name: "Stairs", exact: true });
    await expect(async () => {
      if (await card.isVisible()) return;
      if (!(await shopAt("pass", to))) await page.evaluate((t) => (window as unknown as Hooks).__shopLook?.("pass", t), to);
      const at = await shopAt("pass", to);
      expect(at, `the stairs to ${to} on screen`).not.toBeNull();
      await page.mouse.click(at!.x, at!.y);
      await expect(card).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 40_000 });
    await expect(card.getByRole("button")).toHaveText([button]);
    await card.getByRole("button", { name: button }).click();
    if (to === "front") await expect(room).not.toHaveAttribute("data-part", /./, { timeout: 20_000 });
    else await expect(room).toHaveAttribute("data-part", to, { timeout: 20_000 });
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  };
  await asAdmin(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // The building, on its corner of Fountain Street and Seam Avenue: its card, its name and Go in.
  await page.evaluate(() => (window as unknown as Hooks).__townGlide?.("recluse"));
  const homeAt = async () => {
    const xy = await page.evaluate(() => (window as unknown as Hooks).__townAt?.("home", "recluse") ?? null);
    const cv = xy && (await canvas(page).boundingBox());
    return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null;
  };
  await expect.poll(homeAt, { message: "the walk-up comes into view", timeout: 20_000 }).not.toBeNull();
  await page.waitForTimeout(1500);
  await still("outside");
  if (STILLS) {
    const map = page.getByRole("button", { name: "Open the map" });
    if (await map.count()) {
      await map.click();
      await page.waitForTimeout(700);
      await still("map");
      await page.keyboard.press("Escape");
    }
  }
  // (The shared tap, `tapInTown`: a tap that missed (someone walking past) walked you off and the camera followed, so every later look
  // here found the walk-up off screen; it glides back.)
  const card = await tapInTown(page, "home", "recluse", page.getByRole("dialog", { name: "The Walk-up", exact: true }));
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room).toHaveAttribute("data-room", "recluse");
  await expect(room).not.toHaveAttribute("data-part", /./);
  await expect(page.getByRole("heading", { name: "The Walk-up" })).toBeVisible();
  await still("hall", 3500);
  // A flat's door you can't open: a tap walks you to it, its card says a line, OK closes it.
  const flat = page.getByRole("dialog", { name: "Apartment door", exact: true });
  await expect(async () => {
    if (await flat.isVisible()) return;
    const at = await shopAt("square", [1, 0]);
    expect(at, "flat 1A's door on screen").not.toBeNull();
    await page.mouse.click(at!.x, at!.y);
    await expect(flat).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 30_000 });
  await expect(flat.locator(".town-card-text")).toHaveText(/\S/);
  await flat.getByRole("button", { name: "OK" }).click();
  await expect(flat).toBeHidden();
  // Up to the landing, and up again to his room.
  await climb("landing", "Go up");
  await page.waitForTimeout(800);
  await still("landing", 3500);
  await climb("top", "Go up");
  await still("room-arrive", 3500);
  // His room: a tap on his board walks you round to its front, and his card: Challenge and Cancel, greyed for a guest, who's told why.
  const his = page.getByRole("dialog", { name: "Hidden Boss", exact: true });
  await expect(async () => {
    if (await his.isVisible()) return;
    const at = await shopAt("square", [4, 4]);
    expect(at, "his board on screen").not.toBeNull();
    await page.mouse.click(at!.x, at!.y);
    await expect(his).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 30_000 });
  await expect(his.getByRole("button", { name: "Challenge" })).toBeDisabled();
  await expect(his.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await expect(his.locator(".hb-card-line")).toHaveText("Sign in to challenge him.");
  await page.waitForTimeout(800);
  await still("room", 3500);
  await page.keyboard.press("Escape");
  await expect(his).toBeHidden();
  // Back down both flights to the hall.
  await climb("landing", "Go down");
  await climb("front", "Go down");
  await expect(room).toHaveAttribute("data-room", "recluse");
  expect(errors).toEqual([]);
});

/**
 * The Battle Tower (Nov 19; docs/areas/town-square.md, "The Battle Tower"), in everyone's town: its door on Colosseum Row opens the lobby,
 * the clerk's card ("Clerk") starts your climb (Start, "End run" greyed with no run: PR 11b, the tower's flow is battle-tower.spec.ts),
 * and Go out at the glass doors brings you back to the street. `STILLS=<dir>` writes the stills for the PR.
 */
test("the shop on Colosseum Row (Dec 2): the large map marks it and its sign pawn paces out front (Dec 17); a tap on its front walks you to its door square (0, 39) and its card says \"Shop\" with Go in; Go in takes you into its room, the board keeper's (Dec 12)", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // (Dec 17) Out front: the minimap's large map marks the shop (its bag), and the sign pawn is drawn pacing the shop's width.
  await page.locator(".tm-small").click();
  await expect(page.locator(".tm-big [data-icon=shop]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.evaluate(() => (window as unknown as { __townGlide?: (to: readonly [number, number]) => void }).__townGlide?.([0, 39]));
  type Pg = { x: number; y: number } | null;
  const penguin = () => page.evaluate(() => ((window as unknown as { __town3d?: () => { penguin: Pg } | null }).__town3d?.()?.penguin ?? null) as Pg);
  await expect.poll(penguin, { message: "the sign pawn is drawn out front", timeout: 20_000 }).not.toBeNull();
  const off = (x: number) => ((((x - 54) % 54) + 81) % 54) - 27;
  const xs = new Set<number>();
  await expect
    .poll(async () => {
      const p = (await penguin())!;
      expect(Math.abs(off(p.x)), "within the shop's width, about its door").toBeLessThan(2.4);
      expect(Math.abs(p.y - 39), "on its sidewalk").toBeLessThan(0.5);
      xs.add(Math.round(p.x * 20));
      return xs.size;
    }, { message: "he paces", timeout: 15_000, intervals: [250] })
    .toBeGreaterThan(3);
  const card = await tapInTown(page, "shop", "shop", page.getByRole("dialog", { name: "Shop", exact: true }), { glide: [0, 39] });
  expect(await you(page)).toEqual([0, 39]);
  await expect(card.getByRole("heading")).toHaveText("Shop");
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await card.getByRole("button", { name: "Go in" }).click();
  // (Its room, Dec 12: the board keeper's, its header "Shop". Shop & crates stays the bar's button.)
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room).toHaveAttribute("data-room", "shop");
  await expect(card).toBeHidden();
  expect(errors, "no page or console errors").toEqual([]);
});

test("the Battle Tower: its door opens the lobby, the clerk's card offers Start, and back out", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  type Hooks = { __townGlide?: (to: string) => void; __townAt?: (k: string, id: string) => { x: number; y: number } | null; __shopAt?: (k: string, s?: unknown) => { x: number; y: number } | null; __shopLook?: (k: string) => boolean };
  const room = page.locator("canvas.town-shop-canvas");
  const still = async (name: string, settle = 0) => {
    if (!STILLS) return;
    mkdirSync(STILLS, { recursive: true });
    await page.waitForTimeout(settle);
    await page.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });
  };
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.evaluate(() => (window as unknown as Hooks).__townGlide?.("tower"));
  const homeAt = () => page.evaluate(() => (window as unknown as Hooks).__townAt?.("home", "tower") ?? null);
  await expect.poll(homeAt, { message: "the tower comes into view", timeout: 20_000 }).not.toBeNull();
  await page.waitForTimeout(1500);
  await still("tower-street");
  // Its card: its name and Go in, nothing else.
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await expect(card.getByRole("heading")).toHaveText("Battle Tower");
  await expect(card.getByRole("button")).toHaveText(["Go in"]);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room).toHaveAttribute("data-room", "tower");
  await expect(page.getByRole("heading", { name: "Battle Tower" })).toBeVisible();
  await still("tower-lobby", 3500);
  // The clerk: a tap walks you up to the counter, and his card says "Clerk" with Start (no run yet) and "End run" greyed.
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await clerk.isVisible()) return;
    const xy = await page.evaluate(() => (window as unknown as Hooks).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv, "the clerk on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(clerk).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 40_000 });
  await expect(clerk.getByRole("heading")).toHaveText("Clerk");
  await expect(clerk.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(clerk.getByRole("button", { name: "End run" })).toBeDisabled();
  await page.waitForTimeout(800);
  await still("tower-clerk");
  await page.keyboard.press("Escape");
  await expect(clerk).toBeHidden();
  // Out through the glass doors (a tap walks you there; its card's Go out): the street again.
  const door = page.getByRole("dialog", { name: "Door", exact: true });
  await expect(async () => {
    if (await door.isVisible()) return;
    // (On a computer the doors are below the room's fixed view: the view brought to them, as a drag there would.)
    if (!(await page.evaluate(() => (window as unknown as Hooks).__shopAt?.("door") ?? null))) {
      await page.evaluate(() => (window as unknown as Hooks).__shopLook?.("door"));
      await page.waitForTimeout(300);
    }
    const xy = await page.evaluate(() => (window as unknown as Hooks).__shopAt?.("door") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv, "the glass doors on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(door).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 40_000 });
  // (Dec 24: at the doors you were drawn under a computer's screen, by the lobby's fixed view.)
  const under = () => page.evaluate(() => (window as unknown as { __shopRide: () => { foot: [number, number] } }).__shopRide().foot[1] - document.querySelector("canvas.town-shop-canvas")!.clientHeight);
  await expect.poll(under, { message: "your foot on screen at the doors", timeout: 5000 }).toBeLessThan(0);
  await door.getByRole("button", { name: "Go out" }).click();
  await expect(room).toHaveCount(0, { timeout: 20_000 });
  expect(errors).toEqual([]);
});
