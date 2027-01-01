import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, enterTown, settled, tapInTown, test, townHeld, townTap } from "./helpers.ts";
import { TOWN_FEEL } from "../packages/app/src/town/feel.ts";
import { snowOn } from "../packages/app/src/town/snow.ts";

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
 * Split from e2e/town-street.spec.ts (Dec 2, for CI's shards): the drawing. Snow, the pixels,
 * the WebGL context lost, ?report. The streets and places stay in e2e/town-street.spec.ts; the loading is e2e/town-street-load.spec.ts.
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

/** The street town, an admin's, open by day (drawn with WebGL: its only drawing, Nov 6). */
async function openStreet(page: Page, query = "") {
  await asAdmin(page);
  await page.goto(`/town?sky=day${query}`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
}

test("snow (Nov 30, Eric: \"a snow version… toggleable\"): off unless SNOW's window holds today, \"?snow=0\" off; \"?snow=1\" puts it on: the shader's snow color set and the flakes falling, at night too; with reduced motion the cover without the snowfall", async ({ page }) => {
  const errors = watchErrors(page);
  type Snow = { on: boolean; color: number[] | null; flakes: number };
  const snow = () => page.evaluate(() => (window as unknown as { __townPaint: () => { snow: Snow } }).__townPaint().snow);
  const open = async (q: string) => {
    await page.goto(`/town?${q}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  };
  // (Off by default: shipped with SNOW's window empty; whatever the window says today, as snow.ts reads it.)
  await open("sky=day");
  const byDate = snowOn(null, new Date());
  expect((await snow()).on, "the window decides without ?snow").toBe(byDate);
  await open("sky=day&snow=0");
  expect(await snow()).toEqual({ on: false, color: null, flakes: 0 });
  await open("sky=night&snow=1");
  expect((await snow()).color).toEqual([...TOWN_FEEL.snow.color]);
  await expect.poll(async () => (await snow()).flakes, { message: "the flakes drawn" }).toBeGreaterThan(20);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open("sky=day&snow=1");
  await page.waitForTimeout(500);
  expect(await snow()).toEqual({ on: true, color: [...TOWN_FEEL.snow.color], flakes: 0 });
  expect(errors, "no page or console errors").toEqual([]);
});

test("the street town's WebGL context lost: nothing drawn until it's back, then it draws again, twice in a minute too; not back, the street town reloads once (never today's town); not back again, \"The town didn't load. Please retry.\" with Retry (Nov 13, Eric's rule)", async ({ page }) => {
  test.setTimeout(200_000);
  await openStreet(page);
  const lose = (restore: boolean) =>
    page.evaluate(async (restore) => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
      const ext = (cv.getContext("webgl2") as WebGL2RenderingContext).getExtension("WEBGL_lose_context")!;
      const lost = new Promise((ok) => cv.addEventListener("webglcontextlost", ok, { once: true }));
      ext.loseContext();
      await lost;
      if (restore) {
        // (Restoring is allowed once the lost event's dispatch is over.)
        await new Promise((ok) => setTimeout(ok, 50));
        const back = new Promise((ok) => cv.addEventListener("webglcontextrestored", ok, { once: true }));
        ext.restoreContext();
        await back;
        // (The card is up from the moment the context is back, and the town not drawn: town-street-load.spec.ts's lossCheck reads the same.)
        await new Promise((ok) => requestAnimationFrame(ok));
        return { card: !!document.querySelector(".town-loading [role=progressbar]"), lost: (window as unknown as P).__townPaint().lost };
      }
      return null;
    }, restore);
  type P = { __townPaint: () => { backend: string; lost: boolean } };
  const paint = () => page.evaluate(() => (window as unknown as P).__townPaint());
  const colors = () =>
    canvas(page).evaluate((cv: HTMLCanvasElement) => {
      const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
      const seen = new Set<number>();
      for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
      return seen.size;
    });
  // (A mark on this page: gone once the page has loaded again.)
  const mark = () => page.evaluate(() => void ((window as unknown as { __mark?: number }).__mark = 1));
  // (Read while the page may be loading again: a read the reload cuts off is the old page gone, so its mark too. Main's run, Nov 15:
  // the poll's read landed mid-reload, threw "Execution context was destroyed", and expect.poll doesn't retry a throw.)
  const marked = () =>
    page.evaluate(() => (window as unknown as { __mark?: number }).__mark === 1).catch((e: Error) => {
      if (/Execution context was destroyed|navigation/.test(e.message)) return false;
      throw e;
    });
  await mark();
  for (let i = 0; i < 2; i++) {
    expect(await lose(true), "the context back: the loading card up again and nothing drawn yet").toEqual({ card: true, lost: true });
    // Back: drawing again with WebGL, the world not blank, still the street town, the same page. Since Nov 28 (phase 1c) "back" is a load:
    // the town's files fetched again and everything uploaded and warmed under the loading card, with no time cap (Eric's "load first, then
    // show"). So this waits for that card to lift, with the first load's budget (`openStreet`), and then the town draws at once. (Until Dec 5
    // it polled `lost` for 5 s, written when back was a few textures made again: on a busy runner the load outlasted it, main's run, Dec 5.)
    await expect(page.locator(".town-loading"), "the town's pictures on the GPU again: the loading card lifts").toHaveCount(0, { timeout: 40_000 });
    expect((await paint())!.lost, "back").toBe(false);
    expect((await paint())!.backend).toBe("webgl");
    expect(await colors(), "the world drawn again with WebGL").toBeGreaterThan(40);
    expect(await you(page)).toEqual([22, 25]);
  }
  expect(await marked(), "lost twice within a minute and back each time: no reload").toBe(true);
  // Lost and not back within 5 s: the street town loads again (the same address, never `?street=off`), drawn with WebGL.
  await lose(false);
  await expect.poll(marked, { timeout: 30_000, message: "reloaded" }).toBe(false);
  expect(page.url()).not.toMatch(/street=off/);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
  expect(await you(page), "the street town").toEqual([22, 25]);
  await expect(page.locator(".town-broken")).toHaveCount(0);
  // Not back again soon after: no second reload; the town's box says so, with a Retry button, and nothing else.
  await mark();
  await lose(false);
  const box = page.locator(".town-broken");
  await expect(box).toBeVisible({ timeout: 15_000 });
  await expect(box).toHaveText(/^The town didn't load\. Please retry\.\s*Retry$/);
  expect(await marked(), "no second reload").toBe(true);
  if (STILLS) await page.screenshot({ path: `${STILLS}/town-didnt-load-${test.info().project.name}.png` });
  // Retry loads the street town again.
  await box.getByRole("button", { name: "Retry" }).click();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
  await expect(box).toHaveCount(0);
  // (Dec 9) Lost while you stand in a room: the room is drawn by the same engine on the same context. Back, the room draws again, its
  // pictures sent to the GPU again, with no reload and nothing left undrawn; out of the door, the street draws with its own pictures.
  type R = { __shopPen?: () => { quads: number; lost: boolean; missed: string[] } | null; __shopPixels?: (x: number, y: number, w: number, h: number) => Uint8ClampedArray | null; __town3d: () => { triangles: number } | null };
  const room = page.locator("canvas.town-shop-canvas");
  const tower = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await tower.getByRole("button", { name: "Go in" }).click();
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // (How many colors the room's frame has, drawn now and read from the engine's canvas: a blank frame has one.)
  const roomColors = () =>
    page.evaluate(() => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")!;
      const d = (window as unknown as R).__shopPixels?.(0, 0, cv.width, cv.height);
      const seen = new Set<number>();
      if (d) for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
      return seen.size;
    });
  expect(await roomColors(), "the room, drawn").toBeGreaterThan(40);
  await mark();
  await lose(true);
  await expect.poll(roomColors, { message: "the context back: the room is drawn again", timeout: 20_000 }).toBeGreaterThan(40);
  const pen = await page.evaluate(() => (window as unknown as R).__shopPen?.() ?? null);
  expect(pen!.lost).toBe(false);
  expect(pen!.quads).toBeGreaterThan(20);
  expect(pen!.missed).toEqual([]);
  expect(await marked(), "lost in a room and back: no reload").toBe(true);
  await expect(page.locator(".town-broken")).toHaveCount(0);
  // (Out: a phone's back button; a computer has none since Nov 7, so by the door: the view brought to it, a tap on it, its card's Go out.)
  if (test.info().project.name === "phone") await page.getByRole("button", { name: "Back", exact: true }).click();
  else {
    type D = { __shopLook?: (k: "door") => boolean; __shopAt?: (k: string) => { x: number; y: number } | null };
    const door = page.getByRole("dialog", { name: "Door", exact: true });
    await expect(async () => {
      if (await door.isVisible()) return;
      await page.evaluate(() => (window as unknown as D).__shopLook?.("door"));
      await page.waitForTimeout(300);
      const at = await page.evaluate(() => (window as unknown as D).__shopAt?.("door") ?? null);
      expect(at, "the door on screen").not.toBeNull();
      const box = (await room.boundingBox())!;
      await page.mouse.click(box.x + at!.x, box.y + at!.y);
      await expect(door).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
    await door.getByRole("button", { name: "Go out" }).click();
  }
  await expect(room).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator(".town-loading"), "out on the street: its pictures on the GPU again").toHaveCount(0, { timeout: 40_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as R).__town3d()?.triangles ?? 0), { message: "the street is drawn by the same engine", timeout: 30_000 }).toBeGreaterThan(1000);
  expect((await paint())!.lost).toBe(false);
  expect(await marked(), "still the same page").toBe(true);
});

test("a boss's line on the street has its bubble whole: from the line's first frame, its picture made ahead, every frame to its last draws it with that line's words and its tail, and none is left once the line is over", async ({ page }) => {
  type Frame = { line: string; bubble: string | null; tail: boolean };
  const errors = watchErrors(page);
  await enterTown(page, "/town?sky=day&snow=0");
  // To Smudgy's front: he stands there, in plain view, near enough to talk. (A boss behind a building has no bubble.)
  await page.evaluate(() => (window as any).__townWalk([19, 15]));
  await page.waitForTimeout(300);
  await page.waitForFunction(() => !(window as any).__townYou()?.moving, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const w = window as any;
    const said: Frame[] = (w.__said = []);
    const f = () => {
      const labels = w.__town3d().labels as { kind: string; text: string }[];
      said.push({ line: w.__townCam().speechLine, bubble: labels.find((l) => l.kind === "bubble")?.text ?? null, tail: labels.some((l) => l.kind === "tail") });
      // (The next line right away: the bosses' turn to talk brought forward.)
      if (!said.at(-1)!.line) w.__townHush(false);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  const read = () => page.evaluate(() => (window as any).__said as Frame[]);
  // (A line that showed a bubble, over by now.)
  const over = (all: Frame[]) => { const last = all.findLastIndex((f) => f.bubble !== null); return last >= 0 && all.slice(last).some((f) => f.line !== all[last]!.line); };
  await expect.poll(async () => over(await read()), { message: "a line said in a bubble, start to end", timeout: 60_000 }).toBe(true);
  const all = await read();
  const line = all.find((f) => f.bubble !== null)!.line;
  const first = all.findIndex((f) => f.line === line);
  const frames = all.slice(first, all.findIndex((f, i) => i > first && f.line !== line));
  expect(frames.length).toBeGreaterThan(5);
  expect(frames.filter((f) => f.bubble !== line || !f.tail), `frames of "${line}" without its whole bubble (of ${frames.length})`).toEqual([]);
  expect(all.filter((f) => (f.bubble !== null) !== f.tail || (f.bubble !== null && f.bubble !== f.line)), "a bubble without its tail, or not its line's").toEqual([]);
  expect(errors).toEqual([]);
});

test("a line said in a room has its bubble whole from its first frame: the box and its words come together", async ({ page }) => {
  const errors = watchErrors(page);
  await asAdmin(page);
  await enterTown(page, "/town?sky=day&snow=0");
  const home = page.getByRole("dialog", { name: "Moo & Moon Meadow", exact: true });
  await tapInTown(page, "home", "moo", home);
  await home.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const at = (...a: unknown[]) => page.evaluate((a) => (window as any).__shopAt(...a) as { x: number; y: number }, a);
  const tap = async (p: { x: number; y: number }) => { const cv = (await room.boundingBox())!; await page.mouse.click(cv.x + p.x, cv.y + p.y); };
  await tap(await at("square", [7, 7]));
  await expect(room).toHaveAttribute("data-you", "7,7", { timeout: 20_000 });
  await settled(page, () => at("keeper"));
  // Each frame: the keeper's line, and the bubble's white and the ink of its words as the canvas has them.
  await page.evaluate(() => {
    const w = window as any;
    w.__said = [];
    const src = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
    const c = document.createElement("canvas");
    [c.width, c.height] = [src.width, src.height];
    const g = c.getContext("2d", { willReadFrequently: true })!;
    const f = () => {
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let [white, ink] = [0, 0];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++;
        else if (d[i] === 0x1d && d[i + 1] === 0x1b && d[i + 2] === 0x19) ink++;
      }
      w.__said.push([w.__shopKeeperSay(), white, ink]);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await tap(await at("keeper"));
  await page.getByRole("dialog", { name: "Shopkeeper", exact: true }).getByRole("button", { name: "Talk" }).click();
  const read = () => page.evaluate(() => (window as any).__said as [string | null, number, number][]);
  await expect.poll(async () => (await read()).filter((f) => f[0]).length, { message: "frames of his line", timeout: 20_000 }).toBeGreaterThan(5);
  const all = await read();
  const i = all.findIndex((f) => f[0]);
  const [before, first, later] = [all[i - 1]!, all[i]!, all[i + 5]!];
  expect(later[1] - before[1], "the bubble's white").toBeGreaterThan(1000);
  expect(later[2] - before[2], "its words' ink").toBeGreaterThan(15);
  expect((first[1] - before[1]) / (later[1] - before[1]), "the white there in the line's first frame").toBeGreaterThan(0.9);
  expect((first[2] - before[2]) / (later[2] - before[2]), "the words there in it too").toBeGreaterThan(0.9);
  expect(errors).toEqual([]);
});

/** The town's WebGL context lost as its loading card says `line`; back `back` ms later (null: never). Once a page. */
const loseAsItLoads = (p: Page, line: string, back: number | null) =>
  p.addInitScript(([line, back]) => {
    const w = window as unknown as { __lostAt?: string };
    new MutationObserver(() => {
      if (w.__lostAt || document.querySelector(".town-loading .boss-loading-note")?.textContent !== line) return;
      const gl = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!.getContext("webgl2") as WebGL2RenderingContext;
      const ext = gl.getExtension("WEBGL_lose_context")!;
      w.__lostAt = line;
      ext.loseContext();
      if (back !== null) setTimeout(() => ext.restoreContext(), back);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, [line, back] as const);
const LOADING_3D = ["Sending the pictures to the graphics card…", "Building the houses…", "Compiling the shaders…"];
test("the WebGL context lost while the town loads and back: the loading card stays up until the whole town is there, its houses and pictures all of it, as in a town that never lost it; no reload", async ({ page, context }) => {
  test.setTimeout(4 * 60_000);
  type T = { __town3d: () => { meshes: number; drawn: Record<string, number>; atlasLayers: number }; __townPictureSum: () => unknown; __townLoads: number; __lostAt?: string };
  const open = async (p: Page) => {
    await asAdmin(p);
    await p.goto("/town?sky=day&snow=0");
    await expect(canvas(p)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    await expect(p.locator(".town-loading")).toHaveCount(0, { timeout: 60_000 });
    return p.evaluate(() => {
      const w = window as unknown as T;
      const { meshes, drawn, atlasLayers } = w.__town3d();
      return { lostAt: w.__lostAt, loads: w.__townLoads, town: { meshes, drawn, atlasLayers, pictures: w.__townPictureSum() } };
    });
  };
  const whole = await open(page);
  expect(whole.town.meshes).toBeGreaterThan(20);
  await page.close();
  for (const line of LOADING_3D) {
    const p = await context.newPage();
    const errors = watchErrors(p);
    let loads = 0;
    p.on("load", () => void loads++);
    await loseAsItLoads(p, line, 1500);
    expect(await open(p), `lost at "${line}"`).toEqual({ lostAt: line, loads: 1, town: whole.town });
    expect(loads, "the same page").toBe(1);
    expect(errors).toEqual([]);
    await p.close();
  }
});

test("the WebGL context lost while the town loads and not back: one reload, then \"The town didn't load. Please retry.\" with Retry", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await asAdmin(page);
  await loseAsItLoads(page, LOADING_3D[0]!, null);
  let loads = 0;
  page.on("load", () => void loads++);
  await page.goto("/town?sky=day&snow=0");
  await expect(page.locator(".town-broken")).toBeVisible({ timeout: 90_000 });
  await expect(page.locator(".town-broken")).toHaveText(/^The town didn't load\. Please retry\.\s*Retry$/);
  expect(loads, "one reload, then the message").toBe(2);
});

/** Your name tag's pixels on the town's canvas, in a frame held still, and the canvas's pixels a CSS pixel. */
const yourTag = (p: Page) =>
  townHeld(p, () =>
    p.evaluate(() => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
      const k = cv.width / cv.clientWidth;
      const t = (window as unknown as { __townTags: () => { kind: string; x: number; y: number; w: number; h: number }[] }).__townTags().find((x) => x.kind === "you")!;
      const [x, y, w, h] = [t.x, t.y, t.w, t.h].map((v) => Math.round(v * k)) as [number, number, number, number];
      return { ratio: Math.round(k * 100) / 100, size: [w, h], px: [...cv.getContext("2d")!.getImageData(x, y, w, h).data] };
    }),
  );
test("the screen's pixel ratio changes and comes back (a window moved to another screen, the browser's zoom): the town and your tag are drawn at the new screen's own pixels, as in a town opened there, then as before", async ({ page, context }) => {
  test.setTimeout(3 * 60_000);
  const errors = watchErrors(page);
  const vp = page.viewportSize()!;
  const mobile = test.info().project.name === "phone";
  const screen = async (p: Page, zoom: number, deviceScaleFactor: number) =>
    (await context.newCDPSession(p)).send("Emulation.setDeviceMetricsOverride", { width: Math.round(vp.width / zoom), height: Math.round(vp.height / zoom), deviceScaleFactor, mobile });
  const open = async (p: Page) => {
    await enterTown(p, "/town?sky=day&snow=0");
    // (Nobody talking or setting off, so the same things stand behind your tag.)
    await p.evaluate(() => ((window as any).__townHush(true), (window as any).__townStill()));
    await expect.poll(() => p.evaluate(() => (window as any).__townBots().some((b: { moving: boolean }) => b.moving)), { timeout: 30_000 }).toBe(false);
  };
  /** The share of your tag's pixels that differ; 1: another size. */
  const off = (a: Awaited<ReturnType<typeof yourTag>>, b: typeof a) =>
    a.px.length !== b.px.length ? 1 : a.px.filter((v, i) => Math.abs(v - b.px[i]!) > 12).length / a.px.length;
  await screen(page, 1, 2);
  await open(page);
  const before = await yourTag(page);
  expect(before.ratio).toBe(2);
  for (const [zoom, ratio] of [[1, 1], [1.25, 1.5]] as const) {
    const there = await context.newPage();
    await screen(there, zoom, ratio);
    await open(there);
    const fresh = await yourTag(there);
    await there.close();
    await screen(page, zoom, ratio);
    await expect.poll(async () => off(await yourTag(page), fresh), { message: `at ${ratio}, your tag against a town's opened there`, timeout: 20_000 }).toBeLessThan(0.01);
    expect((await yourTag(page)).ratio, "the canvas at the screen's own pixels").toBeCloseTo(ratio, 1);
  }
  await screen(page, 1, 2);
  await expect.poll(async () => off(await yourTag(page), before), { message: "back at 2, as before", timeout: 20_000 }).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});

test("/town?report (Eric, Nov 11): it waits for your first move, records 3 s of walking and turning, and Done shows one panel with the numbers, inside the box; without ?report there's no pill and no panel", { tag: "@phone-only" }, async ({ page }) => {
  type R = { __townReport: () => { state: string; frames: number; summary: { frames: number; p50: number; segs: { name: string; frames: number }[]; worst: unknown[] } | null } | null; __townHeading: (d: number | null) => void; __townWalk: (s: readonly [number, number]) => boolean };
  const errors = watchErrors(page);
  const pill = page.locator(".tfr-pill");
  const panel = page.getByRole("dialog", { name: "Town frame report" });
  await openStreet(page);
  await page.waitForTimeout(1000);
  await expect(pill).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as R).__townReport())).toBeNull();
  await openStreet(page, "&report");
  await expect(pill).toContainText("Report: walk or turn to start");
  await expect(pill.getByRole("button", { name: "Done" })).toBeDisabled();
  await page.waitForTimeout(500);
  expect((await page.evaluate(() => (window as unknown as R).__townReport()))!.state).toBe("wait");
  // Walking (1.5 s), then turning on the spot (1.5 s, 120° a second).
  await page.evaluate(() => (window as unknown as R).__townWalk([4, 25]));
  await expect(pill).toContainText(/● Recording \d+ s/);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const w = window as unknown as R & { __spin?: boolean };
    let h = 0;
    let last = performance.now();
    w.__spin = true;
    const f = (now: number) => {
      if (!w.__spin) return;
      h += (120 * (now - last)) / 1000;
      last = now;
      w.__townHeading(h);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await page.waitForTimeout(1500);
  await pill.getByRole("button", { name: "Done" }).click();
  await page.evaluate(() => ((window as unknown as { __spin: boolean }).__spin = false));
  await expect(panel).toBeVisible();
  const rep = (await page.evaluate(() => (window as unknown as R).__townReport()))!;
  expect(rep.state).toBe("done");
  const s = rep.summary!;
  expect(s.frames, "frames recorded").toBeGreaterThan(10);
  expect(s.p50).toBeGreaterThan(0);
  const seg = (n: string) => s.segs.find((g) => g.name === n)!.frames;
  expect(seg("Walk"), "walking frames").toBeGreaterThan(0);
  expect(seg("Turn"), "turning frames").toBeGreaterThan(0);
  expect(s.worst.length).toBe(Math.min(10, s.frames));
  // The panel: the device line, the frame rates, a row a part with numbers, the worst frames; all inside the world's box, nothing cut.
  await expect(panel.locator(".tfr-dev")).toContainText(/ratio \d(\.\d+)? \(drawn \d(\.\d+)?\) · \d+×\d+ px · WebGL · /);
  await expect(panel.locator(".tfr-fps b").first()).toHaveText(/^\d+$/);
  // (21 since Nov 27: "Outside our code" split into "Waiting for the screen" and "Stalls outside our code", town-hitches-2.)
  await expect(panel.locator(".tfr-parts tbody tr")).toHaveCount(21);
  await expect(panel.locator(".tfr-parts tbody tr").filter({ hasText: "New pictures" }).locator("td").nth(1)).toHaveText(/^\d+(\.\d)?$/);
  await expect(panel.locator(".tfr-worst li")).toHaveCount(s.worst.length);
  // (Dec 6) The GPU meter's line: GPU ms where the browser offers its timer (headless SwiftShader may not), the busy share always.
  await expect(panel.locator(".tfr-gpu")).toHaveText(/^GPU( [\d.]+ ms a frame| time not offered) · busy at the next frame \d+%$/);
  if (STILLS) {
    mkdirSync(STILLS, { recursive: true });
    await page.screenshot({ path: `${STILLS}/report-${test.info().project.name}.png` });
  }
  const fit = await panel.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, r: el.getBoundingClientRect(), box: el.parentElement!.getBoundingClientRect() }));
  expect(fit.sh, "the panel's content fits it").toBeLessThanOrEqual(fit.ch + 1);
  expect(fit.r.bottom).toBeLessThanOrEqual(fit.box.bottom + 0.5);
  expect(fit.r.right).toBeLessThanOrEqual(fit.box.right + 0.5);
  // Close: the panel goes; the town goes on.
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("/town (Dec 7: the world engine, everyone's): the engine draws on the town's own canvas with nothing missing from the bake, your name tag is over your pawn, you walk by a tap and by a key, the zoom steps, and nothing errors; `?engine=old` draws the old town, with no engine", async ({ page }) => {
  type E = { __town3d: () => { calls: number; triangles: number; meshes: number; gaps: { pictures: string[]; roofs: string[] }; labels: { text: string; kind: string; x: number; y: number; alpha: number }[]; tableWrites: number } | null; __townSeat: (i: number, n: 1 | 2) => void; __townTables: () => string[]; __townAt: (k: string, id?: unknown) => { x: number; y: number } | null };
  const errors = watchErrors(page);
  const stats = () => page.evaluate(() => (window as unknown as E).__town3d());
  // (The loading card's bar as it shows, every frame: Dec 8, below.)
  await page.addInitScript(() => {
    const seen: number[] = ((window as unknown as { __bar: number[] }).__bar = []);
    const f = () => {
      const v = document.querySelector(".town-loading [role=progressbar]")?.getAttribute("aria-valuenow");
      if (v != null) seen.push(Number(v));
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  // (The engine draws on the town's own canvas, which shows and takes the taps.)
  await page.goto("/town?sky=day&snow=0");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(canvas(page)).toHaveAttribute("data-engine", "3d");
  await expect(canvas(page)).toHaveAttribute("data-backend", "webgl");
  // (Dec 8, Eric: "the bar loading should move from 0-100 … and keep moving as it loads … add more lines of what's actually being
  // loaded … like even 20 lines") The card said each piece of the 3D town's load in order, its line once, from the pictures to the first
  // view, about 20 lines and more; and its bar only went up.
  const load = await page.evaluate(() => ({ bar: (window as unknown as { __bar: number[] }).__bar, steps: (window as unknown as { __townPaint: () => { loadSteps: { piece: string; line: string }[] } }).__townPaint().loadSteps }));
  const order = ["files", "fonts", "make", "items", "rides", "engine", "world", "start", "upload", "soft", "meshes", "pools", "scene", "signs", "tables", "shaders", "frame"];
  const idx = load.steps.map((s) => order.indexOf(s.piece));
  expect(idx.every((k, i) => k >= 0 && (i === 0 || k >= idx[i - 1]!)), `its pieces in order: ${load.steps.map((s) => s.piece).join(",")}`).toBe(true);
  expect(load.steps.length, load.steps.map((s) => s.line).join(" / ")).toBeGreaterThanOrEqual(20);
  expect(new Set(load.steps.map((s) => s.line)).size, "each line once").toBe(load.steps.length);
  expect([load.steps[0]!.line, load.steps.at(-1)!.line]).toEqual(["Loading the town's pictures…", "Drawing the first view…"]);
  expect(load.steps.map((s) => s.line)).toContain("Compiling the walls and roofs…");
  expect(load.bar.length, "the bar showed").toBeGreaterThan(0);
  expect(load.bar.every((v, i) => i === 0 || v >= load.bar[i - 1]!), `the bar only goes up: ${load.bar.join(",")}`).toBe(true);
  expect(await canvas(page).evaluate((el) => [getComputedStyle(el).opacity, !!(el as HTMLCanvasElement).getContext("webgl2")])).toEqual(["1", true]);
  const a = (await canvas(page).boundingBox())!;
  // It draws: geometry on the GPU, every picture found, and a frame with the ground's, the sky's and the buildings' colors in it.
  await expect.poll(async () => (await stats())!.calls).toBeGreaterThan(5);
  const st = (await stats())!;
  expect(st.triangles).toBeGreaterThan(200);
  expect(st.gaps).toEqual({ pictures: [], roofs: [] });
  const colors = await canvas(page).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const w = c.width;
    const h = c.height;
    const d = (c.getContext("2d") as CanvasRenderingContext2D).getImageData(0, 0, w, h).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    return seen.size;
  });
  expect(colors).toBeGreaterThan(40);
  // Your name tag is over your pawn, inside the box.
  const tag = st.labels.find((l) => l.kind === "you")!;
  expect(tag).toBeTruthy();
  expect(tag.alpha).toBeGreaterThan(0.9);
  expect(tag.x).toBeGreaterThan(a.width * 0.3);
  expect(tag.x).toBeLessThan(a.width * 0.7);
  expect(tag.y).toBeGreaterThan(0);
  expect(tag.y).toBeLessThan(a.height);

  // Its WebGL context lost and back: the atlas's pages are put on the GPU again, and the buildings are back in the frame.
  const count = () =>
    canvas(page).evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const d = (c.getContext("2d") as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
      const seen = new Set<number>();
      for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
      return seen.size;
    });
  await canvas(page).evaluate(async (el) => {
    const cv = el as HTMLCanvasElement;
    const ext = cv.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    const lost = new Promise((ok) => cv.addEventListener("webglcontextlost", ok, { once: true }));
    ext.loseContext();
    await lost;
    await new Promise((ok) => setTimeout(ok, 300));
    const back = new Promise((ok) => cv.addEventListener("webglcontextrestored", ok, { once: true }));
    ext.restoreContext();
    await back;
    await new Promise((ok) => requestAnimationFrame(ok));
  });
  // (Back is a load (Nov 28): everything uploaded again under the loading card, with no time cap, so it's waited for with the first load's
  // budget, as the context-lost test above does. Dec 15: a 15 s poll from the restore ran out while a starved page's upload drew nothing
  // for 11.8 s.) Then as many colors as before it was lost, or nearly: without its buildings a frame has far fewer.
  await expect(page.locator(".town-loading"), "the town's pictures on the GPU again: the loading card lifts").toHaveCount(0, { timeout: 40_000 });
  await expect.poll(count, { timeout: 15_000 }).toBeGreaterThan(colors * 0.8);

  // A tap on a square walks you there; an arrow key walks you on.
  const [c0, r0] = await you(page);
  // (The first of three squares that's clear: one of the town's bots walks over a square, or stops on it for half a minute, Dec 24.)
  let to: readonly [number, number] | undefined;
  for (const sq of [[c0, r0 + 2], [c0 + 2, r0 + 2], [c0 - 2, r0 + 2]] as const) if (!to && (await townTap(page, "tap-square", sq))) to = sq;
  expect(to, "a square drawn and clear").toBeDefined();
  await expect.poll(() => you(page)).toEqual(to);
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await you(page))[0]).toBeGreaterThan(to![0]);
  await page.keyboard.up("ArrowRight");
  // The zoom steps in and out, and the frames keep coming.
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForTimeout(700);
  expect((await stats())!.calls).toBeGreaterThan(5);
  // The park's tables (Dec 7): a board is written only when its game moves. With no game on, frame after frame writes nothing; two
  // bots sat down at a table, its game plays and its board is written.
  const writes = async () => (await stats())!.tableWrites;
  const tables = () => page.evaluate(() => (window as unknown as E).__townTables());
  // (Two bots just up from a table: its clock is cleared once, up to a frame and SEATS_MS later: 5 writes, Dec 31. So a quiet stretch is
  // waited for; a board written frame after frame never has one.)
  await expect(async () => {
    if ((await tables()).includes("playing")) return;
    const w0 = await writes();
    await page.waitForTimeout(600);
    if (!(await tables()).includes("playing")) expect(await writes()).toBe(w0);
  }).toPass({ timeout: 10_000 });
  const before = await writes();
  await page.evaluate(() => (window as unknown as E).__townSeat(0, 2));
  await expect.poll(async () => (await tables())[0], { timeout: 40_000 }).toBe("playing");
  await expect.poll(writes, { timeout: 15_000 }).toBeGreaterThan(before);

  // Stopped right against a row that's behind the camera, the camera turns to face the row (Eric, Dec 7), and keeps that heading as
  // you step away ("once the camera does its 180 spin, we want to just keep that"): only a row behind it on the other side turns it
  // again. On Fountain Street, a square off the south row: one step down the screen puts you against it.
  await page.goto("/town?sky=day&snow=0&townat=47,27");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // (Its heading on the world, 0 to 359: a turn may come round to 360.)
  const headingTo = () => page.evaluate(() => (((window as unknown as { __townCam: () => { headingTo: number } }).__townCam().headingTo % 360) + 360) % 360);
  expect(await headingTo()).toBe(0);
  // (A tap of the key walks one square, even pressed and let go between two frames (arrows.ts `fresh`, Dec 14). Held until a poll saw
  // the step, a slow runner's poll came back after the pawn had run on to (47,31), and the camera had turned back.)
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => you(page)).toEqual([47, 26]);
  await expect.poll(headingTo).toBe(180);
  // (The keys go by the screen: down the screen is now away from the row.) Back on the street, the camera stays as it turned.
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => you(page)).toEqual([47, 27]);
  await page.waitForTimeout(1200);
  expect(await you(page), "one square for one tap").toEqual([47, 27]);
  expect(await headingTo()).toBe(180);

  // The look pass (Dec 7; feel.ts `look3d`): at night the lights' pools are baked and their soft glows drawn; by day (above) none is
  // drawn; with `?look=none` the engine is as it was before them. Dec 8 (Eric: "a couple windows in a couple of the buildings lit is
  // plenty"): the lamps, lanterns and flames, and a handful of windows (feel.ts `litWindows`), never every window (about 2,500).
  type L = { __town3d: () => { drawn: Record<string, number>; lamps: number } };
  const look = () => page.evaluate(() => { const s = (window as unknown as L).__town3d(); return { lamps: s.lamps, halo: s.drawn.halo ?? 0, glow: s.drawn.glow ?? 0 }; });
  expect((await look()).halo, "soft glows drawn by day").toBe(0);
  await page.goto("/town?sky=night&snow=0&townat=12,17");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await look()).halo).toBeGreaterThan(0);
  expect((await look()).lamps, "lights with a pool on the ground: the town's 47 lamps, its lanterns and a handful of windows").toBeGreaterThan(90);
  expect((await look()).lamps, "never every window").toBeLessThan(600);
  await page.goto("/town?sky=night&snow=0&townat=12,17&look=none");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await look()).glow).toBeGreaterThan(0);
  expect(await look()).toMatchObject({ lamps: 0, halo: 0 });
  expect(errors).toEqual([]);
});

/**
 * The engine can't start (Eric, Dec 8: "We're not going to support these random ass old phones anyway."): never the old town. The page
 * loads the 3D town again once, then says "The town didn't load. Please retry." with Retry, as a context lost and not back (gl-fail.ts).
 * Here the browser has WebGL 2 but gives no context of it (the town's only one is the engine's: the old renderer's leftovers are on
 * Canvas 2D).
 */
test("the world engine can't start: the 3D town loads again once (never the old town), then \"The town didn't load. Please retry.\" with Retry; reported", async ({ page }) => {
  await asAdmin(page);
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, o?: unknown) {
      if (type === "webgl2") return null;
      return (own as (t: string, o?: unknown) => RenderingContext | null).call(this, type, o);
    } as typeof own;
  });
  // (Each report goes as its page unloads or is hidden, so a body can't always be read here: each one read must be one of these.)
  const sent: (string | null)[] = [];
  page.on("request", (r) => void (r.url().endsWith("/api/problems") && r.method() === "POST" && sent.push(r.postData())));
  let loads = 0;
  page.on("load", () => void loads++);
  await page.goto("/town?sky=day");
  const box = page.locator(".town-broken");
  await expect(box).toBeVisible({ timeout: 60_000 });
  await expect(box).toHaveText(/^The town didn't load\. Please retry\.\s*Retry$/);
  expect(loads, "one reload, then the message").toBe(2);
  expect(page.url(), "never the old town").not.toMatch(/engine=old/);
  await expect(canvas(page)).not.toHaveAttribute("data-ready", "1");
  expect(await page.evaluate(() => (window as unknown as { __town3d: () => unknown }).__town3d())).toBeNull();
  for (const b of sent.filter((x): x is string => !!x)) {
    const body = JSON.parse(b) as { errors: { kind: string; message: string }[] };
    for (const e of body.errors) expect([e.kind, e.message], "reported as the town's WebGL failing as it starts, then as given up").toEqual(["town-gl-fallback", expect.stringMatching(/^(no-context|retry)$/)]);
  }
});

test("the world engine's taps (Dec 7, the audit): a roof drawn up in the sky opens its building; a tap on a building with someone standing behind it lands on the building, never on them", async ({ page }) => {
  type S = { skyline: number; roofs: ({ x: number; y: number } | null)[]; people: ({ x0: number; y0: number; x1: number; y1: number } | null)[] };
  type E = { __town3d: () => S | null; __townPick: (x: number, y: number) => { key: string; card: string | null } | null; __townPlayer: (uid: string, name: string) => number; __townWalk: (sq: readonly [number, number]) => boolean; __townStill: () => void; __townHush: (on: boolean) => void; __townYou: () => { moving: boolean } | null };
  const errors = watchErrors(page);
  // (On Fountain Street, someone beside you; you walk off south-east, so Recluse's building stands between the camera and them.)
  await openStreet(page, "&snow=0&townat=47,29");
  await page.evaluate(() => ((window as unknown as E).__townStill(), (window as unknown as E).__townHush(true)));
  const them = await page.evaluate(() => (window as unknown as E).__townPlayer("t-behind", "Tess"));
  expect(await page.evaluate(() => (window as unknown as E).__townWalk([51, 24]))).toBe(true);
  await expect.poll(() => you(page), { timeout: 30_000 }).toEqual([51, 24]);
  await expect.poll(() => page.evaluate(() => (window as unknown as E).__townYou()?.moving ?? true)).toBe(false);
  const a = (await canvas(page).boundingBox())!;
  const pick = (x: number, y: number) => page.evaluate(([x, y]) => (window as unknown as E).__townPick(x, y), [x, y] as const);
  await settled(page, () => page.evaluate(() => (window as unknown as E).__town3d()!.people.map((d) => d && [Math.round(d.x0), Math.round(d.y0)])));

  // A home's roof drawn above the horizon's line, where no ground is under the tap: it's the home's (until Dec 7 a tap up there found
  // nothing), and the tap opens its card.
  const roof = await townHeld(page, async () => {
    const st = (await page.evaluate(() => (window as unknown as E).__town3d()))!;
    const up = st.roofs.flatMap((r) => (r && r.y < st.skyline - 4 && r.y > 4 && r.x > 4 && r.x < a.width - 4 ? [r] : []));
    expect(up.length, "a roof drawn above the horizon").toBeGreaterThan(0);
    for (const r of up) {
      const p = await pick(r.x, r.y);
      if (p?.card === "home" || p?.card === "coliseum") {
        await page.mouse.click(a.x + r.x, a.y + r.y);
        return p.key;
      }
    }
    return null;
  });
  expect(roof, "a roof above the horizon picks its home").not.toBeNull();
  await expect(page.locator(".town-card").filter({ visible: true })).toHaveCount(1, { timeout: 10_000 });
  await page.keyboard.press("Escape");
  await expect(page.locator(".town-card").filter({ visible: true })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as E).__townYou()?.moving ?? true), { timeout: 30_000 }).toBe(false);
  if (JSON.stringify(await you(page)) !== "[51,24]") {
    await page.evaluate(() => (window as unknown as E).__townWalk([51, 24]));
    await expect.poll(() => you(page), { timeout: 30_000 }).toEqual([51, 24]);
  }

  // Someone behind a building: inside their drawn box, where the building is in front of them, a tap is the building's (until Dec 7
  // it took them, unseen behind it), and it opens the building's card, never theirs.
  const hit = await townHeld(page, async () => {
    const d = (await page.evaluate(() => (window as unknown as E).__town3d()))!.people[them];
    expect(d, "they're drawn (behind the building)").toBeTruthy();
    for (let u = 0.1; u < 1; u += 0.2)
      for (let v = 0.1; v < 1; v += 0.2) {
        const x = d!.x0 + u * (d!.x1 - d!.x0);
        const y = d!.y0 + v * (d!.y1 - d!.y0);
        const p = await pick(x, y);
        if (p?.card === "home") {
          await page.mouse.click(a.x + x, a.y + y);
          return p.key;
        }
      }
    return null;
  });
  expect(hit, "a point of their box where the building is in front of them picks the building").not.toBeNull();
  await expect(page.locator(".town-card").filter({ visible: true })).toHaveCount(1, { timeout: 10_000 });
  await expect(page.getByRole("dialog", { name: "Tess" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the world engine lets go of what it made (Dec 7, the audit): in and out of a shop ten times, its geometries, textures and shader programs come back to the same counts", { tag: "@phone-only" }, async ({ page }) => {
  type H = { geometries: number; textures: number; programs: number; kept: number };
  type E = { __town3d: () => { held: H } | null; __townStill: () => void; __townHush: (on: boolean) => void; __townYou: () => { moving: boolean } | null };
  test.setTimeout(5 * 60_000);
  const errors = watchErrors(page);
  await openStreet(page, "&snow=0&townat=9,39");
  // (Nothing comes or goes meanwhile: no bot sets off, no boss speaks; what's drawn on coming out is the same each time.)
  await page.evaluate(() => ((window as unknown as E).__townStill(), (window as unknown as E).__townHush(true)));
  const held = () => page.evaluate(() => (window as unknown as E).__town3d()!.held);
  const room = page.locator("canvas.town-shop-canvas");
  const counts: H[] = [];
  for (let n = 0; n < 10; n++) {
    const card = await tapInTown(page, "home", "tiger", page.getByRole("dialog", { name: "Babur's Circus", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(room).toHaveCount(0, { timeout: 20_000 });
    await expect.poll(() => page.evaluate(() => (window as unknown as E).__townYou()?.moving ?? true), { timeout: 30_000 }).toBe(false);
    counts.push(await settled(page, held, 600));
  }
  // (The first visit may make what a later one reuses: from the second on, nothing grows.)
  for (const c of counts.slice(2)) expect(c, JSON.stringify(counts)).toEqual(counts[1]);
  expect(errors).toEqual([]);
});

test("a room is drawn by the engine's own renderer on every way in (Dec 9, Eric: \"it's the same engine ... Why would we run them both in tandem ever?\"): in by the door, out to the street, back in, the town opened straight into the building, out as the street loads into the same engine, in again; the page's one WebGL context is the town canvas's throughout", { tag: "@phone-only" }, async ({ page }) => {
  type Pen = { quads: number; calls: number; missed: string[]; lost: boolean };
  type E = { __contexts: string[]; __shopPen?: () => Pen | null; __town3d: () => { calls: number; triangles: number } | null };
  test.setTimeout(5 * 60_000);
  const errors = watchErrors(page);
  // (Every drawing context a canvas of the page gives, by its kind and the canvas's class; set again on each load.)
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
  const room = page.locator("canvas.town-shop-canvas");
  // (The WebGL contexts made on the page, and any context at all on the room's own canvas.)
  const contexts = () => page.evaluate(() => (window as unknown as E).__contexts.filter((c) => /webgl|town-shop-canvas/.test(c)));
  const inRoom = async (how: string) => {
    await expect(room, how).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    await expect(room, how).toHaveAttribute("data-backend", "webgl");
    // (A few frames drawn.)
    await page.waitForTimeout(600);
    const pen = await page.evaluate(() => (window as unknown as E).__shopPen?.() ?? null);
    expect(pen, `${how}: the room is drawn by the engine's layer`).not.toBeNull();
    expect(pen!.lost, how).toBe(false);
    expect(pen!.quads, `${how}: the room's pictures, drawn by the GPU`).toBeGreaterThan(20);
    expect(pen!.missed, `${how}: everything the room draws is drawn`).toEqual([]);
    expect(await contexts(), `${how}: one WebGL context, the engine's on the town's canvas; none on the room's own canvas`).toEqual(["webgl2:town-canvas"]);
  };
  const onStreet = async (how: string) => {
    await expect(room, how).toHaveCount(0, { timeout: 20_000 });
    await expect(canvas(page), how).toHaveAttribute("data-ready", "1", { timeout: 90_000 });
    await expect(page.locator(".town-loading"), how).toHaveCount(0, { timeout: 90_000 });
    // (The street drawn by the same engine after the room: its static world's triangles in a frame.)
    await expect.poll(() => page.evaluate(() => (window as unknown as E).__town3d()?.triangles ?? 0), { message: `${how}: the street is drawn`, timeout: 30_000 }).toBeGreaterThan(1000);
    expect(await contexts(), `${how}: still the one context`).toEqual(["webgl2:town-canvas"]);
  };
  const goIn = async () => {
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
  };
  const goOut = () => page.getByRole("button", { name: "Back", exact: true }).click();
  await openStreet(page, "&snow=0");
  await goIn();
  await inRoom("in by the door");
  await goOut();
  await onStreet("out to the street");
  await goIn();
  await inRoom("back in");
  // (The last spot kept, town/spot.ts: the town opens straight into the tower, the street not loaded; the engine starts with no world.)
  // (Eric, Dec 9: inside a room nothing from outside it loads or runs. Every one of the street's baked pictures asked for from here on.)
  const streetFiles: string[] = [];
  const asked = (r: { url(): string }) => void (/\/town-pictures\//.test(new URL(r.url()).pathname) && streetFiles.push(new URL(r.url()).pathname));
  page.on("request", asked);
  await page.reload();
  await inRoom("opened straight in");
  expect(await page.evaluate(() => (window as unknown as E).__town3d()), "the street isn't loaded yet").toBeNull();
  // (A while in the room, a few steps walked: still nothing of the street's.)
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(1200);
  await page.keyboard.up("ArrowUp");
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as E).__town3d()), "in the room a while: the street still isn't loaded").toBeNull();
  expect(streetFiles, "none of the street's pictures is fetched while you're in the room").toEqual([]);
  await goOut();
  await onStreet("out, the street loading into the room's engine");
  // (They're fetched now, as you walk out: the count above could have seen them.)
  expect(streetFiles.length, "out: the street's pictures are fetched").toBeGreaterThan(0);
  page.off("request", asked);
  await goIn();
  await inRoom("in again");
  expect(errors).toEqual([]);
});

test("the world engine piles up nothing off the screen (Dec 8, neon's second audit, #1): a game at the park's table and the fountain going on while you're far away, then back, the parts waiting to go to the GPU stay a handful", { tag: "@phone-only" }, async ({ page }) => {
  type E = { __town3d: () => { waiting: { parts: number; most: number }; tableWrites: number } | null; __townSeat: (i: number, n: number) => void; __townTables: () => string[]; __townHush: (on: boolean) => void; __townWalk: (s: readonly [number, number]) => boolean; __townYou: () => { moving: boolean } | null };
  test.setTimeout(4 * 60_000);
  const errors = watchErrors(page);
  await openStreet(page, "&snow=0");
  await page.evaluate(() => (window as unknown as E).__townHush(true));
  const stats = () => page.evaluate(() => (window as unknown as E).__town3d()!);
  const walk = async (sq: readonly [number, number]) => {
    expect(await page.evaluate((s) => (window as unknown as E).__townWalk(s), sq), `a way to (${sq})`).toBe(true);
    await page.waitForTimeout(300);
    await expect.poll(() => page.evaluate(() => (window as unknown as E).__townYou()?.moving ?? true), { timeout: 120_000 }).toBe(false);
  };
  // (A game at the park's first table: its clock is written once a second, its pieces as they move; the fountain's water turns.)
  await page.evaluate(() => (window as unknown as E).__townSeat(0, 2));
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as E).__townTables()))[0], { timeout: 40_000 }).toBe("playing");
  // Far from the park, past the fog's end, for 20 s: until Dec 8 every write there was a part waiting, hundreds by now.
  await walk([53, 14]);
  await walk([53, 29]);
  const away: { parts: number; most: number }[] = [];
  for (let k = 0; k < 4; k++) {
    await page.waitForTimeout(5000);
    away.push((await stats()).waiting);
  }
  // Back at the park: what changed meanwhile went up as one part, and nothing waits.
  await walk([34, 29]);
  await walk([25, 27]);
  await page.waitForTimeout(1000);
  const back = (await stats()).waiting;
  expect(Math.max(...away.map((w) => w.parts)), `the parts waiting while away (${JSON.stringify(away)})`).toBeLessThanOrEqual(16);
  expect(back.parts, `the parts waiting back at the park (${JSON.stringify(back)})`).toBeLessThanOrEqual(16);
  expect(errors).toEqual([]);
});
