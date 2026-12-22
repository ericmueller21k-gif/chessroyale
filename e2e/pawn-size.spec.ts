/** Your pawn, drawn from its shapes at every size it shows (Eric, Dec 22): how it's measured is pawn-drawn.ts. */
import { expect, type Browser, type Page } from "@playwright/test";
import { enterTown, tapInTown, test } from "./helpers.ts";
import { expectDrawn, expectDrawnRunning } from "./pawn-drawn.ts";
import sizes from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

const it = (def: string, color: string, color2?: string) => ({ def, color, ...(color2 ? { color2 } : {}), blemish: 0, seed: 1 });
/** Eric's outfit, Dec 22. */
const OUTFIT = { head: it("easter-bunny-hood", "red"), face: it("dark-shades", "midnight"), weapon: it("parrot", "sage", "yellow"), skin: it("ninja-gi", "sage") };
const CART = { ...OUTFIT, ride: it("shopping-cart", "red") };
const CHIRP = { ride: it("riding-chirp", "yellow") };

/** A page of the town with you wearing `look`, in a window whose size and pixel ratio `resize` changes. */
async function dressedTown(browser: Browser, look: object, ratio = 1, viewport = { width: 2000, height: 1000 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: ratio });
  const page = await ctx.newPage();
  await page.route(/\/api\/me(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, locker: { ...(body.locker ?? {}), look } } });
  });
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, resize: (w: number, h: number, ratio: number) => cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: ratio, mobile: false }) };
}

// (Pressed without Playwright's own waits, several frames a press: town-controls.spec.ts taps these buttons for real.)
const zoomTo = async (page: Page, room: boolean, to: number) => {
  const cam = () => page.evaluate((room) => { const c = (window as any)[room ? "__shopCam" : "__townCam"](); return [c.zoom, c.zoomTarget] as [number, number]; }, room);
  for (let i = 0; i < 6 && (await cam())[1] !== to; i++) await page.getByRole("button", { name: (await cam())[1] > to ? "Zoom in" : "Zoom out" }).dispatchEvent("click");
  await expect.poll(async () => (await cam())[0], { timeout: 10_000 }).toBe(to);
};
const STREET = [0, 1, 2, 3, 4];
const windows = [
  ...[1, 1.25, 1.5, 2, 3].map((r) => ({ name: "Eric's window", width: 2000, height: 1000, r })),
  { name: "his window at 1.25", width: 1536, height: 730, r: 1.25 },
  ...sizes.map((s) => ({ name: s.name, width: s.width, height: s.height, r: s.mobile ? 3 : 1 })),
];

// (Each pixel ratio of Eric's window has its own page and time: without a GPU, a frame at 2 is a third of a second or more. #1655's first run.)
for (const [which, some] of [
  ...windows.filter((w) => w.name === "Eric's window").map((w) => [`Eric's window at a pixel ratio of ${w.r}`, [w]] as const),
  ["the other computer windows", windows.filter((w) => w.name !== "Eric's window" && w.r < 3)],
  // (The tablet across is wide enough for the computer's columns: turned, and turned back.)
  ["phones and tablets", [...windows.filter((w) => w.name !== "Eric's window" && w.r === 3), { ...windows.find((w) => w.name === "tablet")!, name: "the tablet turned back" }]],
] as const)
  test(`your pawn on the street is drawn from its shapes at the size it shows (Eric, Dec 22): on the cart in his outfit, every zoom, ${which}`, async ({ browser }, info) => {
    test.skip(info.project.name !== "desktop", "one page goes through every size");
    test.setTimeout(5 * 60_000);
    const { ctx, page, resize } = await dressedTown(browser, CART, some[0]!.r);
    const log: string[] = [];
    await enterTown(page, "/town?sky=day&snow=0");
    // (No bot setting off, to walk in front of you.)
    await page.evaluate(() => (window as any).__townStill());
    // (One town all the way, past 1024 px too, where the computer's columns come and go: TownPage.tsx `WorldFrame`.)
    const canvas = await page.locator("canvas.town-canvas").elementHandle();
    for (const w of some) {
      await resize(w.width, w.height, w.r);
      await expect(page.locator(".town-screen.in-frame"), `${w.name}: the computer's columns`).toHaveCount(w.width >= 1024 ? 1 : 0);
      expect(await canvas!.evaluate((c) => c.isConnected), `${w.name}: the town lives on`).toBe(true);
      for (const z of STREET) {
        await zoomTo(page, false, z);
        await expectDrawn(page, false, `${w.name} at ${w.r}, zoom ${z}`, log);
      }
    }
    console.log(log.join("\n"));
    await ctx.close();
  });

test("on a phone, your pictures on the cart in his outfit stay within their memory (Dec 22; the game reloaded itself for memory on Nov 27)", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "it opens a phone's size itself");
  const { ctx, page } = await dressedTown(browser, CART, 3, { width: 390, height: 844 });
  await enterTown(page, "/town?sky=day&snow=0");
  const mb = async () => { const y = await page.evaluate(() => (window as any).__townYouSize()); return y.shown === y.px && y.pictures > 40 ? y.bytes / 1e6 : 0; };
  await expect.poll(mb, { message: "his pictures all made", timeout: 30_000 }).toBeGreaterThan(5);
  // (22.6 MB on Dec 22. The GPU holds a second copy of each: 61 MB more in all than the old small pictures, docs/decisions/2026-12-22-pawn-at-its-own-size.md.)
  expect(await mb(), "MB of pictures").toBeLessThan(25);
  await ctx.close();
});

for (const [name, look] of [["on foot", OUTFIT], ["on a bird", CHIRP]] as const)
  test(`your pawn ${name} is drawn from its shapes at the size it shows (Eric, Dec 22)`, async ({ browser }, info) => {
    test.skip(info.project.name !== "desktop", "one page goes through every size");
    test.setTimeout(3 * 60_000);
    const { ctx, page } = await dressedTown(browser, look);
    const log: string[] = [];
    await enterTown(page, "/town?debug&sky=day&snow=0");
    // (To the wide street in the east, nothing standing in it and no bot setting off: by the park, the fountain came in front of you.)
    await page.evaluate(() => ((window as any).__townStill(), (window as any).__townWalk([53, 25])));
    await expect.poll(() => page.evaluate(() => { const y = (window as any).__townYou(); return !y.moving && [y.c, y.r].join(); }), { message: "in the street", timeout: 60_000 }).toBe("53,25");
    for (const z of STREET) {
      await zoomTo(page, false, z);
      await expectDrawn(page, false, `${name}, zoom ${z}`, log);
      // (Running up and down the street, the camera trails you: 0.7 to 1.2 times your size standing.)
      await expectDrawnRunning(page, z % 2 ? [[53, 25], [53, 11]] : [[53, 11], [53, 25]], `${name}, running, zoom ${z}`, log);
      await expect.poll(() => page.evaluate(() => (window as any).__townYou().moving), { timeout: 15_000 }).toBe(false);
    }
    console.log(log.join("\n"));
    await ctx.close();
  });

for (const [name, look] of [["on the cart", CART], ["on foot", OUTFIT]] as const)
  test(`your pawn ${name} in the tower's lobby is drawn from its shapes at the size it shows (Eric, Dec 22)`, async ({ browser }, info) => {
    test.skip(info.project.name !== "desktop", "one page goes through every size");
    test.setTimeout(4 * 60_000);
    const { ctx, page, resize } = await dressedTown(browser, look);
    const log: string[] = [];
    await enterTown(page, "/town?debug&pace=quick&sky=day");
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    // (Out on the open floor: by the way out its door is drawn over you, see-through.)
    const at = page.locator("canvas.town-shop-canvas");
    await expect(async () => {
      const xy = await page.evaluate(() => (window as any).__shopAt?.("square", [5, 4]) ?? null);
      const box = (await at.boundingBox())!;
      await page.mouse.click(box.x + xy.x, box.y + xy.y);
      await expect(at).toHaveAttribute("data-you", "5,4", { timeout: 8000 });
    }).toPass({ timeout: 30_000 });
    for (const w of windows.filter((w) => w.r <= 2 && w.width > 1000)) {
      // (Another height each time: indoors, your pictures are made again as the window's size changes, not its pixel ratio alone.)
      await resize(w.width, w.height + 4 * w.r, w.r);
      for (const z of [1, 0]) {
        await zoomTo(page, true, z);
        await expectDrawn(page, true, `the lobby ${name}, ${w.name} at ${w.r}, zoom ${z}`, log);
      }
    }
    console.log(log.join("\n"));
    await ctx.close();
  });
