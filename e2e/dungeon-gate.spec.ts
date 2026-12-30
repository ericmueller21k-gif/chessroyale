import { expect, type Page } from "@playwright/test";
import { TRAIL_LINES } from "../packages/app/src/town/candy-trail.ts";
import { DUNGEON_PLACE, onDungeonGate } from "../packages/app/src/town/world.ts";
import { backStays, keepMazeRun, tapInTown, test, tokenWalk, townLetGo, townTapPoint, type TownThing } from "./helpers.ts";

test.beforeEach(({ context }) => tokenWalk(context));

/**
 * The Holiday Dungeon's way in from Chess Town (Dec 18; docs/areas/dungeon-gate.md): the west gate, on a phone and a computer. Open
 * (wherever the dungeon's page is allowed, as it is under the test switches here, with no `?dungeon=1` since Dec 19; for players,
 * settings.ts `HOLIDAY_DUNGEON`'s dates): a tap on the gate walks you to the square in front of its arch and
 * opens its card (the name and Enter), and the large map marks it with a wreath, a tap on which walks you there. Enter takes you into the
 * dungeon's maze (docs/areas/dungeon-tokens.md; where its page is allowed, as it is under the test switches here), and the maze's Back
 * puts you back in the town in front of the gate. Shut (`?dungeon=0`, and any day outside the dates): the gate is a wall as before, no card
 * and no mark.
 *
 * Dec 18, after this spec's first run in a PR: shut, the gate has no tap point of its own (`__townAt("dungeon")` answers only while it's
 * dressed: engine3d.ts `pick`), so the shut test taps a square of the wall's own row, whose middle is drawn on the wall from the plaza
 * (`wallPoint`); the open test checks those same points are the gate's. And you walk off by `__townWalk`, not a tap on a square behind
 * you: that tap found no point to land on, on a phone and a computer (read from the log, not seen: most likely the square, four rows
 * back from a camera that stands behind your pawn, is off the screen).
 */
test.use({ actionTimeout: 15_000 });

// (As town.spec.ts: the chat log's box lies over a corner of the map and takes taps there; these tests aim at the map.)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

const canvas = (p: Page) => p.locator("canvas.town-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];
const moving = (p: Page) => p.evaluate(() => (window as unknown as { __townYou?: () => { moving: boolean } | null }).__townYou?.()?.moving ?? false);
const glide = (p: Page, to: readonly [number, number]) => p.evaluate((sq) => (window as unknown as { __townGlide?: (to: readonly [number, number]) => void }).__townGlide?.(sq), to);
const walk = (p: Page, to: readonly [number, number]) => p.evaluate((sq) => (window as unknown as { __townWalk?: (to: readonly [number, number]) => boolean }).__townWalk?.(sq) ?? false, to);

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

/** The candy trail to the gate (candy-trail.ts) as the world engine was given it: its poles' places and its strings; null: no engine. */
const trail = (p: Page) => p.evaluate(() => (window as unknown as { __town3d?: () => { trail: { poles: [number, number][]; strings: number }; gaps: { pictures: string[] } } | null }).__town3d?.() ?? null).then((s) => (s ? { ...s.trail, gaps: s.gaps.pictures.filter((n) => n.startsWith("candy-trail")) } : null));

const door = DUNGEON_PLACE!.door;
// (`__townAt("dungeon")`: the west gate's tap point. Named here, not in helpers.ts's `TownThing`: a change to that file runs every spec.)
const GATE = "dungeon" as TownThing;
// The wall's own squares (its lot's row, which nobody walks), the door's column first. Looked at from the plaza, a square's middle there
// lies behind the wall's front, so the point it's drawn at is on the wall.
const WALL = [0, -1, 1, -2].map((d) => [door.c + d, door.r + 1] as const).filter(([c, r]) => onDungeonGate(c, r));

/**
 * A point on the gate's wall where a tap would open `card` now ("dungeon": the gate's card; null: none), on the page, with the town's
 * frames held on the frame it was read from (`townTapPoint` with `hold`; the caller lets go: `townLetGo`). Null: no square of the wall
 * drawn, clear and still within `waitMs` whose tap would do that. (A square with a pawn standing in front of it answers its card: the
 * next square of the wall is tried.)
 */
async function wallPoint(page: Page, card: "dungeon" | null, waitMs: number): Promise<{ x: number; y: number } | null> {
  for (const sq of WALL) {
    const at = await townTapPoint(page, "square", sq, waitMs, true);
    if (at) {
      const would = await page.evaluate(([x, y]) => {
        const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!.getBoundingClientRect();
        return (window as unknown as { __townPick?: (x: number, y: number) => { card: string | null } | null }).__townPick?.(x - cv.left, y - cv.top)?.card ?? null;
      }, [at.x, at.y] as const);
      if (would === card) return at;
    }
    await townLetGo(page);
    // (The view is still by now: the other squares are there or they aren't.)
    waitMs = 3000;
  }
  return null;
}

/**
 * The "!" over the gate (engine3d.ts `gateBang`) as the last frame drew it, on the page (its foot's middle, CSS px), its height and
 * how strongly it showed; null: not drawn.
 */
const gateBang = (p: Page) =>
  p.evaluate(() => {
    type L = { kind: string; x: number; y: number; h: number; alpha: number };
    const l = (window as unknown as { __town3d?: () => { labels: L[] } | null }).__town3d?.()?.labels.find((o) => o.kind === "gate-bang");
    const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!.getBoundingClientRect();
    return l ? { x: cv.left + l.x, y: cv.top + l.y, h: l.h, alpha: l.alpha } : null;
  });

test("the dungeon open: the candy trail's poles and strings stand in the world; a \"!\" floats over the west gate; a tap on the gate walks you to the square in front of its arch and opens its card (\"Holiday Dungeon\" and Enter); the large map marks the gate with a wreath and a tap on it walks you there", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });

  // The candy trail to the gate (Eric, Dec 20): every pole of both its lines in the world, a string between each two, every picture found.
  expect(await trail(page), "the candy trail's poles and strings").toEqual({ poles: TRAIL_LINES.flat(), strings: TRAIL_LINES.flat().length - TRAIL_LINES.length, gaps: [] });

  // The wall's squares, looked at from the plaza, are the gate's: a tap on one would open its card (the points the shut test taps).
  await glide(page, [door.c, door.r]);
  const wp = await wallPoint(page, "dungeon", 20_000);
  expect(wp, "a square of the wall's row is drawn on the gate: a tap there would open its card").not.toBeNull();
  // The "!" over the gate (Eric, Dec 19), in the frame the wall's point was read from: whole, over the gate and above the wall.
  const bang = await gateBang(page);
  await townLetGo(page);
  expect(bang, "the \"!\" over the gate").not.toBeNull();
  expect(bang!.alpha, "the \"!\" whole").toBe(1);
  expect(Math.abs(bang!.x - wp!.x), "the \"!\" over the gate, near its arch's middle").toBeLessThan(150);
  expect(bang!.y, "the \"!\"'s foot above the wall's row").toBeLessThan(wp!.y);
  expect(bang!.h, "the \"!\" big enough to see at a glance").toBeGreaterThanOrEqual(30);

  const card = page.getByRole("dialog", { name: "Holiday Dungeon", exact: true });
  await tapInTown(page, GATE, 0, card, { glide: [door.c, door.r] });
  await expect(card.getByRole("heading", { name: "Holiday Dungeon" })).toBeVisible();
  const enter = card.getByRole("button", { name: "Enter", exact: true });
  await expect(enter).toBeVisible();
  // (The dungeon's page is allowed here, so the app gave the gate its way in: Enter is live and nothing says "Coming soon".)
  await expect(enter).toBeEnabled();
  await expect(card.getByText("Coming soon", { exact: true })).toHaveCount(0);
  // You stand in front of the arch, outside the wall: the gate's own squares (its row) are never walked.
  expect(await you(page), "at the gate's door square").toEqual([door.c, door.r]);

  // The card closes, and you walk off (the map's tap has somewhere to bring you back from).
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  expect(await walk(page, [door.c, door.r - 4]), "a way to a square down the plaza").toBe(true);
  await expect.poll(async () => (await you(page))[1], { message: "you walk off down the plaza", timeout: 15_000 }).toBeLessThan(door.r - 1);
  await expect.poll(() => moving(page), { timeout: 15_000 }).toBe(false);

  // The large map: one wreath where the gate is; a tap on it closes the map and walks you to the gate.
  await page.locator(".tm-small").click();
  const big = page.getByRole("dialog", { name: "Map of the town" });
  await expect(big).toBeVisible();
  const wreath = page.locator(".tm-big [data-icon=dungeon]");
  await expect(wreath).toHaveCount(1);
  const wb = (await wreath.boundingBox())!;
  await page.mouse.click(wb.x + wb.width / 2, wb.y + wb.height / 2);
  await expect(big, "the map closes").toHaveCount(0);
  await expect.poll(async () => (await you(page)).join(","), { message: "you walk to the gate", timeout: 30_000 }).toBe(`${door.c},${door.r}`);
  expect(errors).toEqual([]);
});

/** "Leave the dungeon?", saying where Leave goes. */
const leaveDungeon = (p: Page, dest: string) => p.getByRole("alertdialog", { name: "Leave the dungeon?" }).filter({ hasText: `Your run is saved. You'll head back to ${dest}.` });

test("the gate's Enter takes you into the dungeon's maze; a minion's fight there returns you to the maze, and its Back puts you back in Chess Town in front of the gate", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watchErrors(page);
  // (A run kept on the device, standing where the queen's move north walks into Jingle's line, as dungeon-tokens.spec.ts plays it: he
  // looks south from (17, 12), so the queen sent to (17, 10) stops at (17, 9) and he walks up. The run itself is that spec's business.)
  // (Kept once the town is up and its account known, before the maze opens: a run is its account's, docs/areas/dungeon-tokens.md.)
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await keepMazeRun(page, { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, roll: "queen", seed: 6 });

  const card = page.getByRole("dialog", { name: "Holiday Dungeon", exact: true });
  await tapInTown(page, GATE, 0, card, { glide: [door.c, door.r] });
  expect(await you(page), "at the gate's door square").toEqual([door.c, door.r]);
  // (The side menu and the right column on a computer, Dec 22: at the same places in the town, the maze, the maze after a fight and the
  // town again. A phone has neither. The fight has the match's own frame.)
  const columns = () => page.evaluate(() => [".fd-side", ".fd-right"].map((q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b ? [b.x, b.y, b.width, b.height] : null; }));
  const inTown = await columns();
  if (test.info().project.name === "desktop") expect(inTown.every(Boolean), JSON.stringify(inTown)).toBe(true);
  // (Going in, every frame: the very same two columns, never moved nor drawn again.)
  await page.evaluate(() => {
    const w = window as any;
    const first = [".fd-side", ".fd-right"].map((q) => document.querySelector(q));
    const at = () => [".fd-side", ".fd-right"].map((q, i) => { const e = document.querySelector(q); const b = e?.getBoundingClientRect(); return e !== first[i] ? "another" : b ? `${b.x},${b.y},${b.width},${b.height}` : "none"; }).join(" ");
    const start = at();
    w.__moved = [];
    w.__watching = true;
    const look = () => { if (!w.__watching) return; const now = at(); if (now !== start) w.__moved.push(now); requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
  await card.getByRole("button", { name: "Enter", exact: true }).click();

  // The maze, on its own page; the town is gone meanwhile.
  const maze = page.getByTestId("dungeon-tokens");
  await expect(maze).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  await expect(canvas(page)).toHaveCount(0);
  expect(await columns(), "the columns, into the maze").toEqual(inTown);
  expect(await page.evaluate(() => { (window as any).__watching = false; return (window as any).__moved; }), "the columns moved or were drawn again, going in").toEqual([]);

  // A minion's fight: Jingle sees the queen and walks up; the match loads, is resigned, and "Back to the dungeon" (or the maze at once)
  // puts you back in the maze, its address the maze's.
  const tile = await page.evaluate(() => (window as any).__dungeonTile(17, 10));
  await page.locator('[data-piece="queen"]').click();
  await expect(maze).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  await page.mouse.click(tile.x, tile.y);
  await expect(maze).toHaveAttribute("data-stage", "fight", { timeout: 15_000 });
  await expect(page.getByRole("status", { name: /Gingerbread Man, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 10_000 });
  await backStays(page);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  const backIn = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(backIn.or(maze)).toBeVisible({ timeout: 30_000 });
  if (await backIn.isVisible()) {
    // (A dungeon fight's one way out, Eric, Dec 19: no Play again.)
    await expect(page.getByRole("button", { name: "Play again" })).toHaveCount(0);
    await backIn.click();
  }
  await expect(maze).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  expect(await columns(), "the columns, back from a fight").toEqual(inTown);
  // The back gesture after a fight still has the maze's own step to take: it asks, and Stay keeps you in.
  await page.goBack();
  await leaveDungeon(page, "Chess Town").getByRole("button", { name: "Stay" }).click();
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  expect(await page.evaluate(() => (window as any).__dungeonTokens().lives), "the lost fight spent the extra life").toBe(0);

  // Its Back: the town again, you in front of the gate where you stood, no card up.
  // (It asks, as the town's own back button does: Stay keeps you in.)
  for (const answer of ["Stay", "Leave"] as const) {
    await maze.getByRole("button", { name: "Back", exact: true }).click();
    await leaveDungeon(page, "Chess Town").getByRole("button", { name: answer, exact: true }).click();
    if (answer === "Stay") await expect(page).toHaveURL(/\/dungeon-tokens$/);
  }
  await expect(maze).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page).toHaveURL(/\/town$/);
  expect(await you(page), "back at the gate's door square").toEqual([door.c, door.r]);
  expect(await columns(), "the columns, back in the town").toEqual(inTown);
  await expect(page.locator(".town-card").filter({ visible: true })).toHaveCount(0);
  // (As colosseum.spec.ts: a canvas torn down and another started can log the browser's own WebGL notes.)
  expect(errors.filter((e) => !/WebGL|GPU stall|willReadFrequently/i.test(e))).toEqual([]);
});

test("the back gesture in the maze asks \"Leave the dungeon?\": Stay keeps you in, Leave goes where Back goes (the town at the gate, or home by its address)", async ({ page }) => {
  // (Eric's rule: leaving asks, never surprises. As the town's own back gesture, e2e/town-leave.spec.ts. Before Dec 22 the gesture left the
  // maze on screen under the town's address, and a second one left the site.)
  test.setTimeout(120_000);
  const maze = page.getByTestId("dungeon-tokens");
  // By its address, nothing of the app's before it: Leave is home.
  await page.goto("/dungeon-tokens");
  await expect(maze).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  for (const answer of ["Stay", "Leave"] as const) {
    await page.goBack();
    await expect(maze).toBeVisible();
    await leaveDungeon(page, "the main menu").getByRole("button", { name: answer, exact: true }).click();
    if (answer === "Stay") await expect(page).toHaveURL(/\/dungeon-tokens$/);
  }
  await expect(maze).toHaveCount(0);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");

  // From the gate: Leave is the town where you stood, whose own gesture asks its own question.
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = page.getByRole("dialog", { name: "Holiday Dungeon", exact: true });
  await tapInTown(page, GATE, 0, card, { glide: [door.c, door.r] });
  await card.getByRole("button", { name: "Enter", exact: true }).click();
  await expect(maze).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.goBack();
  await leaveDungeon(page, "Chess Town").getByRole("button", { name: "Leave", exact: true }).click();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page).toHaveURL(/\/town$/);
  expect(await you(page), "back at the gate's door square").toEqual([door.c, door.r]);
  await page.goBack();
  await expect(page.getByRole("alertdialog", { name: "Leave Chess Town?" })).toBeVisible();
});

test("the dungeon shut: no candy trail; the west gate is a wall as before (no \"!\" over it, a tap on it opens no card) and the large map has no wreath", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day&dungeon=0");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  expect(await trail(page), "no candy trail").toEqual({ poles: [], strings: 0, gaps: [] });

  await page.locator(".tm-small").click();
  await expect(page.getByRole("dialog", { name: "Map of the town" })).toBeVisible();
  await expect(page.locator(".tm-big [data-icon=colosseum]")).toHaveCount(1);
  await expect(page.locator(".tm-big [data-icon=dungeon]")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // The gate brought into view and its wall tapped (a quick tap on the frame its point was read from, as helpers.ts `townTap`): you may
  // walk toward it, and no card opens.
  await glide(page, [door.c, door.r]);
  const cdp = await page.context().newCDPSession(page);
  try {
    const at = await wallPoint(page, null, 20_000);
    expect(at, "a square of the wall's row drawn, clear and still, a tap on which opens no card").not.toBeNull();
    expect(await gateBang(page), "no \"!\" over the shut gate").toBeNull();
    const ev = (type: "mousePressed" | "mouseReleased", buttons: number) =>
      cdp.send("Input.dispatchMouseEvent", { type, x: Math.round(at!.x), y: Math.round(at!.y), button: "left", buttons, clickCount: 1, pointerType: "mouse" });
    await Promise.all([ev("mousePressed", 1), ev("mouseReleased", 0)]);
  } finally {
    await townLetGo(page);
    await cdp.detach().catch(() => undefined);
  }
  // (A walk the tap starts, if any, has begun and ended; a card would be up from the tap on.)
  await page.waitForTimeout(500);
  await expect.poll(() => moving(page), { timeout: 30_000 }).toBe(false);
  await expect(page.locator(".town-card").filter({ visible: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});
