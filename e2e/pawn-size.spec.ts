/**
 * Your pawn is drawn from its shapes at the size it shows (Eric, Dec 22; docs/rules/eric.md, town/sharp-you.ts). The pawn on the screen is
 * compared, pixel by pixel along its outlines, with the same frame drawn here straight from its shapes at that size. A picture made at any
 * other size and stretched, nearest or filtered, misses a quarter of those pixels or more, and each size's check shows it does.
 */
import { expect, type Browser, type Page } from "@playwright/test";
import { enterTown, settled, tapInTown, test, townHeld } from "./helpers.ts";
import sizes from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

const it = (def: string, color: string, color2?: string) => ({ def, color, ...(color2 ? { color2 } : {}), blemish: 0, seed: 1 });
/** Eric's outfit, Dec 22. */
const OUTFIT = { head: it("easter-bunny-hood", "red"), face: it("dark-shades", "midnight"), weapon: it("parrot", "sage", "yellow"), skin: it("ninja-gi", "sage") };
const CART = { ...OUTFIT, ride: it("shopping-cart", "red") };
const CHIRP = { ride: it("riding-chirp", "yellow") };

/** The most of the outline's pixels that may be off (a color channel by more than 16 of 255). */
const OFF = 0.03;

interface Read {
  w: number;
  h: number;
  /** The share of the outline's pixels off on the screen, and with the figure's old picture (160 px a pawn) stretched to this size: nearest, filtered. */
  off: number;
  nearest: number;
  filtered: number;
  /** The canvas's own pixels against the screen's (1: one for one). */
  canvas: number;
  ratio: number;
  /** The old picture's size against this one's. */
  old: number;
}

/** Your pawn as drawn now, on the street or in a room, against its shapes. */
const read = (page: Page, room: boolean) =>
  page.evaluate(async (room) => {
    const W = window as any;
    const cv = document.querySelector(room ? "canvas.town-shop-canvas" : "canvas.town-canvas") as HTMLCanvasElement;
    const k = cv.width / cv.getBoundingClientRect().width;
    let img: HTMLCanvasElement;
    let at: { x: number; y: number; w: number; h: number };
    let got: (x: number, y: number, w: number, h: number) => Uint8ClampedArray;
    if (room) {
      got = (x, y, w, h) => W.__shopPixels(x, y, w, h);
      // (A frame drawn first, so the picture read is the one in the pixels: `__shopPixels` draws the same moment again.)
      got(0, 0, 1, 1);
      img = W.__shopYouPic();
      const [x, y, w, h] = W.__shopRide().box as number[];
      at = { x: x! * k, y: y! * k, w: w! * k, h: h! * k };
    } else {
      const y = W.__townYouPic();
      if (!y) throw new Error("your pawn isn't on the screen");
      img = y.img;
      at = { x: y.x, y: y.y, w: img.width * y.px, h: img.height * y.px };
      got = (x, yy, w, h) => (cv.getContext("2d") as CanvasRenderingContext2D).getImageData(x, yy, w, h).data;
    }
    // (Device pixels a pawn's box: town/feel.ts `youSquares`.)
    const px = W.__townYouSize().asked as number;
    const w = Math.round(at.w);
    const h = Math.round(at.h);
    const layers = W.__townYouShapes(img, w) as string[] | null;
    if (!layers) throw new Error("no shapes for this picture");
    const imgs = await Promise.all(
      layers.map(async (t) => {
        const i = new Image();
        i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}`;
        await i.decode();
        return i;
      }),
    );
    const canvas = (cw: number, ch: number, draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      draw(g);
      return { c, d: g.getImageData(0, 0, cw, ch).data };
    };
    const M = 2;
    const X = Math.round(at.x) - M;
    const Y = Math.round(at.y) - M;
    const sw = w + 2 * M;
    const screen = got(X, Y, sw, h + 2 * M);
    // (The outlines: pixels of solid color beside one that's another, mirrored as you face left.)
    const compare = (ref: Uint8ClampedArray, other: Uint8ClampedArray, ow: number, margin: number) => {
      const edges: number[] = [];
      const far = (a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, j: number) => Math.max(Math.abs(a[i]! - b[j]!), Math.abs(a[i + 1]! - b[j + 1]!), Math.abs(a[i + 2]! - b[j + 2]!)) > 16;
      for (let y = 0; y < h - 1; y++)
        for (let x = 0; x < w - 1; x++) {
          const o = (y * w + x) * 4;
          if (ref[o + 3]! === 255 && ref[o + 7]! === 255 && ref[o + 4 * w + 3]! === 255 && (far(ref, o, ref, o + 4) || far(ref, o, ref, o + 4 * w))) edges.push(x, y);
        }
      let best = 1;
      for (const flip of [false, true])
        for (let dy = -margin; dy <= margin; dy++)
          for (let dx = -margin; dx <= margin; dx++) {
            let off = 0;
            let n = 0;
            for (let e = 0; e < edges.length; e += 2) {
              const x = margin + dx + (flip ? w - 1 - edges[e]! : edges[e]!);
              const y = margin + dy + edges[e + 1]!;
              // (Off the screen, at a Close view's edge.)
              if (screenOut(x, y, margin)) continue;
              n++;
              if (far(ref, (edges[e + 1]! * w + edges[e]!) * 4, other, (y * ow + x) * 4)) off++;
            }
            if (n > 200) best = Math.min(best, off / n);
          }
      return best;
    };
    const screenOut = (x: number, y: number, margin: number) => margin > 0 && (X + x < 0 || Y + y < 0 || X + x >= cv.width || Y + y >= cv.height);
    const ref = canvas(w, h, (g) => imgs.forEach((i) => g.drawImage(i, 0, 0, w, h)));
    // (As the town drew you until Dec 22: a picture made once at 1.6 pixels a unit, stretched.)
    const RW = Math.round((w * 160) / px);
    const old = canvas(RW, Math.round((h * RW) / w), (g) => imgs.forEach((i) => g.drawImage(i, 0, 0, g.canvas.width, g.canvas.height)));
    const stretched = (smooth: boolean) =>
      compare(
        ref.d,
        canvas(w, h, (g) => {
          g.imageSmoothingEnabled = smooth;
          g.imageSmoothingQuality = "high";
          g.drawImage(old.c, 0, 0, w, h);
        }).d,
        w,
        0,
      );
    return { w, h, off: compare(ref.d, screen, sw, M), nearest: stretched(false), filtered: stretched(true), canvas: k / devicePixelRatio, ratio: devicePixelRatio, old: RW / w };
  }, room) as Promise<Read>;

/** A page of the town with you wearing `look`, in a window whose size and pixel ratio `resize` changes. */
async function dressedTown(browser: Browser, look: object) {
  const ctx = await browser.newContext({ viewport: { width: 2000, height: 1000 } });
  const page = await ctx.newPage();
  await page.route(/\/api\/me(\?.*)?$/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, locker: { ...(body.locker ?? {}), look } } });
  });
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, resize: (w: number, h: number, ratio: number) => cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: ratio, mobile: false }) };
}

/** The pawn is its shapes' at this size, `where`; and the check tells: a picture stretched to it isn't. */
async function expectDrawn(page: Page, room: boolean, where: string, log: string[]) {
  let r!: Read;
  // (The new size's pictures are made a frame at a time, what's on the screen first: slow without a GPU, as here.)
  await expect(async () => {
    r = room ? await read(page, true) : await townHeld(page, () => read(page, false));
    expect(r.off, `${where}: the share of your pawn's outline (${r.w} x ${r.h}) that isn't as drawn from its shapes`).toBeLessThanOrEqual(OFF);
  }).toPass({ timeout: 30_000 });
  log.push(`${where}, ${r.w} x ${r.h}: ${r.off.toFixed(3)} off; stretched ${r.nearest.toFixed(3)} nearest, ${r.filtered.toFixed(3)} filtered`);
  // (At the old picture's own size there's nothing to stretch.)
  if (Math.abs(r.old - 1) > 0.005) {
    expect(r.nearest, `${where}: a stretched picture copied nearest is caught`).toBeGreaterThan(OFF * 3);
    expect(r.filtered, `${where}: a stretched picture filtered is caught`).toBeGreaterThan(OFF * 3);
  }
  // (Above 2 the town draws at 2 and the browser enlarges all of it: Town.tsx `ratio`.)
  if (r.ratio <= 2) expect(r.canvas, `${where}: the canvas's pixels are the screen's`).toBeCloseTo(1, 4);
}
const zoomTo = async (page: Page, room: boolean, to: number) => {
  const cam = () => page.evaluate((room) => { const c = (window as any)[room ? "__shopCam" : "__townCam"](); return [c.zoom, c.zoomTarget] as [number, number]; }, room);
  for (let i = 0; i < 4 && (await cam())[1] !== to; i++) await page.getByRole("button", { name: (await cam())[1] > to ? "Zoom in" : "Zoom out" }).click();
  await expect.poll(async () => (await cam())[0], { timeout: 10_000 }).toBe(to);
};
const STREET = [0, 1, 2];
const windows = [
  ...[1, 1.25, 1.5, 2, 3].map((r) => ({ name: "Eric's window", width: 2000, height: 1000, r })),
  { name: "his window at 1.25", width: 1536, height: 730, r: 1.25 },
  ...sizes.map((s) => ({ name: s.name, width: s.width, height: s.height, r: s.mobile ? 3 : 1 })),
];

test("your pawn on the street is drawn from its shapes at the size it shows (Eric, Dec 22): on the cart in his outfit, every window, pixel ratio and zoom", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "one page goes through every size");
  test.setTimeout(6 * 60_000);
  const { ctx, page, resize } = await dressedTown(browser, CART);
  const log: string[] = [];
  await enterTown(page, "/town?sky=day&snow=0");
  for (const w of windows) {
    await resize(w.width, w.height, w.r);
    for (const z of STREET) {
      await zoomTo(page, false, z);
      await expectDrawn(page, false, `${w.name} at ${w.r}, zoom ${z}`, log);
    }
  }
  console.log(log.join("\n"));
  await ctx.close();
});

for (const [name, look] of [["on foot", OUTFIT], ["on a bird", CHIRP]] as const)
  test(`your pawn ${name} is drawn from its shapes at the size it shows (Eric, Dec 22)`, async ({ browser }, info) => {
    test.skip(info.project.name !== "desktop", "one page goes through every size");
    test.setTimeout(3 * 60_000);
    const { ctx, page } = await dressedTown(browser, look);
    const log: string[] = [];
    await enterTown(page, "/town?sky=day&snow=0");
    for (const z of STREET) {
      await zoomTo(page, false, z);
      await expectDrawn(page, false, `${name}, zoom ${z}`, log);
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
      await resize(w.width, w.height, w.r);
      for (const z of [1, 0]) {
        await zoomTo(page, true, z);
        await expectDrawn(page, true, `the lobby ${name}, ${w.name} at ${w.r}, zoom ${z}`, log);
      }
    }
    console.log(log.join("\n"));
    await ctx.close();
  });
