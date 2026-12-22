import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { enterTown, named, tapInTown } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Your own pawn in Chess Town, a building and the Holiday Dungeon's maze, at each window: standing at every zoom beside another player in the
 * same outfit, running, after the window is resized (a tablet turned), and in and out of the Battle Tower. A picture of each, and in pawn--<size>--<look>--<part>.json
 * where he's drawn (`pic`: his picture's own drawn part, in CSS px), the other player, the name tags and the canvas against its box. Run it on main
 * and on a branch, then compare: pawn-report.py. PAWN_LOOKS=foot,tall,cart,bird (left out: all four); PAWN_PARTS=street,run,resize,tower,maze.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const it = (def: string, color: string, color2?: string) => ({ def, color, ...(color2 ? { color2 } : {}), blemish: 0, seed: 1 });
const OUTFIT = { head: it("easter-bunny-hood", "red"), face: it("dark-shades", "midnight"), weapon: it("parrot", "sage", "yellow"), skin: it("ninja-gi", "sage") };
const LOOKS: Record<string, object> = {
  foot: OUTFIT,
  tall: { head: it("rabbit-top-hat", "midnight"), skin: it("magician-cape", "midnight", "red"), weapon: it("magician-staff", "gold", "red") },
  cart: { ...OUTFIT, ride: it("shopping-cart", "red") },
  bird: { head: it("bunny-ears", "red"), ride: it("riding-chirp", "yellow") },
};
const PARTS = (process.env.PAWN_PARTS ?? "street,run,resize,tower,maze").split(",");
const W = (page: Page, name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any)[n as string]?.(...(a as unknown[])), [name, args] as const);

const zoomTo = async (page: Page, room: boolean, to: number) => {
  const cam = () => page.evaluate((r) => { const c = (window as any)[r ? "__shopCam" : "__townCam"](); return [c.zoom, c.zoomTarget] as [number, number]; }, room);
  for (let i = 0; i < 8 && (await cam())[1] !== to; i++) await page.getByRole("button", { name: (await cam())[1] > to ? "Zoom in" : "Zoom out" }).click();
  await expect.poll(async () => (await cam())[0], { timeout: 10_000 }).toBe(to);
};
/** The town held on a frame: where everything is, and its picture. */
async function shot(page: Page, room: boolean, file: string) {
  await W(page, "__townHold", true);
  const at = await page.evaluate((room) => {
    const g = window as any;
    const cv = document.querySelector<HTMLCanvasElement>(room ? "canvas.town-shop-canvas" : "canvas.town-canvas")!;
    const b = cv.getBoundingClientRect(), p = cv.parentElement!.getBoundingClientRect();
    /** The part of a picture that's drawn, as shares of its sides. */
    const part = (img: HTMLCanvasElement | null) => {
      if (!img) return null;
      const c = document.createElement("canvas");
      c.width = img.width, c.height = img.height;
      const x = c.getContext("2d")!;
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let l = c.width, t = c.height, r = 0, o = 0;
      for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3]! > 40) l = Math.min(l, i), r = Math.max(r, i + 1), t = Math.min(t, j), o = Math.max(o, j + 1);
      return { size: [c.width, c.height], drawn: [l, t, r, o] };
    };
    const pic = room ? { img: g.__shopYouPic(), px: 0 } : g.__townYouPic();
    const ride = room ? g.__shopRide() : g.__townRide();
    return {
      canvas: [cv.width, cv.height, b.left, b.top, b.width, b.height], box: [p.left, p.top, p.width, p.height], dpr: devicePixelRatio, inner: [innerWidth, innerHeight],
      spill: [cv.parentElement!.scrollWidth - cv.parentElement!.clientWidth, cv.parentElement!.scrollHeight - cv.parentElement!.clientHeight, document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
      px: pic?.px ?? null, pic: part(pic?.img ?? null), size: g.__townYouSize?.() ?? null,
      ride, you: room ? null : g.__townYou(), tags: room ? null : g.__townTags().filter((t: any) => t.kind === "you" || t.kind === "player"), cam: g[room ? "__shopCam" : "__townCam"](),
    };
  }, room);
  await page.screenshot({ path: file });
  await W(page, "__townHold", false);
  return at;
}

test.describe.configure({ mode: "parallel" });
for (const v of SIX)
  for (const name of (process.env.PAWN_LOOKS ?? "foot,tall,cart,bird").split(","))
   for (const only of PARTS)
    test(`your pawn ${name} on ${v.label}, ${only} (${THEME})`, async ({ browser }) => {
      test.setTimeout(900_000);
      const look = LOOKS[name]!;
      const ctx = await viewportContext(browser, v);
      const page = await ctx.newPage();
      page.setDefaultTimeout(15_000);
      const out: Record<string, unknown> = {}, errors: string[] = [];
      const save = () => writeFileSync(`${OUT}/pawn--${v.id}--${name}--${only}.json`, JSON.stringify({ errors, ...out }));
      const file = (s: string) => `${OUT}/${name}-${s}--${v.id}.png`;
      const part = async (id: string, run: () => Promise<void>) => { if (only === id) await run().catch(async (e) => (errors.push(`${id}: ${String(e).slice(0, 300)}`), await page.screenshot({ path: file(`${id}-failed`) }))), save(); };
      page.on("pageerror", (e) => errors.push(e.message));
      await named(page, "Playthrough");
      await page.route(/\/api\/me(\?.*)?$/, async (route) => {
        const res = await route.fetch();
        const body = await res.json();
        await route.fulfill({ response: res, json: { ...body, locker: { ...(body.locker ?? {}), look } } });
      });
      const into = async () => {
        await enterTown(page, `/town?debug${only === "peak" ? "" : "&pace=quick"}&sky=day&snow=0&theme=${THEME}`);
        await W(page, "__townStill");
        await W(page, "__townPlayer", "watch-1", "Sample", undefined, 1200, look);
        await page.waitForTimeout(2500);
      };
      if (only !== "maze") await into();
      await part("street", async () => {
        for (const z of [0, 1, 2, 3, 4]) await zoomTo(page, false, z), await page.waitForTimeout(300), (out[`z${z}`] = await shot(page, false, file(`z${z}`)));
      });
      await part("run", async () => {
        const home = ((await W(page, "__townRide")) as any).you.at as [number, number];
        for (const [z, way] of [[0, -1], [2, 1], [4, -1]] as const) {
          await zoomTo(page, false, z);
          await W(page, "__townWalk", [home[0], home[1] + 9 * way]);
          await page.waitForTimeout(700);
          out[`run${z}`] = await shot(page, false, file(`run${z}`));
          await expect.poll(async () => ((await W(page, "__townYou")) as any).moving, { timeout: 20_000 }).toBe(false);
          await W(page, "__townWalk", home);
          await page.waitForTimeout(300);
          await expect.poll(async () => ((await W(page, "__townYou")) as any).moving, { timeout: 20_000 }).toBe(false);
        }
      });
      // The biggest he gets in one run toward you at the closest zoom, read every frame at the town's own pace (with nothing else running).
      await part("peak", async () => {
        await zoomTo(page, false, 0);
        const home = ((await W(page, "__townRide")) as any).you.at as [number, number];
        const runs: unknown[] = [];
        for (const way of [-1, 1, 1, -1]) {
          const from = ((await W(page, "__townRide")) as any).you.at as [number, number];
          runs.push(await page.evaluate(async ([c, r]) => {
            const g = window as any, all: number[][] = [];
            g.__townWalk([c, r]);
            const t0 = performance.now();
            for (;;) {
              await new Promise(requestAnimationFrame);
              const b = g.__townRide().you.box, t = performance.now() - t0;
              all.push([Math.round(t), b ? Math.round(b.fy - b.hy) : -1, b ? Math.round(b.hy) : -1]);
              if ((t > 600 && !g.__townYou().moving) || t > 9000) break;
            }
            return { frames: all.length, ms: all.at(-1)![0], biggest: Math.max(...all.map((x) => x[1]!)), start: all[0]![1], lost: all.filter((x) => x[1] === -1).length };
          }, [from[0], from[1] + 7 * way] as const));
          await page.waitForTimeout(1200);
        }
        out.peak = { home, runs };
      });
      await part("tower", async () => {
        await zoomTo(page, false, 1);
        out.before = await shot(page, false, file("before"));
        const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
        await card.getByRole("button", { name: "Go in" }).click();
        const cv = page.locator("canvas.town-shop-canvas");
        await expect(cv).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
        await expect(async () => {
          const xy = (await W(page, "__shopAt", "square", [5, 4])) as { x: number; y: number };
          const b = (await cv.boundingBox())!;
          await page.mouse.click(b.x + xy.x, b.y + xy.y);
          await expect(cv).toHaveAttribute("data-you", "5,4", { timeout: 8000 });
        }).toPass({ timeout: 40_000 });
        for (const z of [1, 0]) await zoomTo(page, true, z), await page.waitForTimeout(400), (out[`room${z}`] = await shot(page, true, file(`room${z}`)));
        // (Out as e2e/shop.spec.ts `leaveRoom`: Back on a phone; on a computer the door, brought into view, and its card.)
        await expect(async () => {
          const back = page.getByRole("button", { name: "Back", exact: true });
          const door = page.getByRole("dialog", { name: "Door", exact: true });
          if (await back.isVisible()) await back.click();
          else {
            if (!(await door.isVisible())) {
              if (!(await W(page, "__shopAt", "door"))) await W(page, "__shopLook", "door"), await page.waitForTimeout(400);
              const xy = (await W(page, "__shopAt", "door")) as { x: number; y: number };
              const b = (await cv.boundingBox())!;
              await page.mouse.click(b.x + xy.x, b.y + xy.y);
              await expect(door).toBeVisible({ timeout: 6000 });
            }
            await door.getByRole("button").last().click();
          }
          await expect(cv).toHaveCount(0, { timeout: 7000 });
        }).toPass({ timeout: 30_000 });
        await page.waitForTimeout(2500);
        await zoomTo(page, false, 1);
        out.after = await shot(page, false, file("after"));
      });
      await part("resize", async () => {
        const to = v.width === 768 ? [[1024, 768], [768, 1024]] : v.width === 1024 ? [[768, 1024], [1024, 768]] : v.phone ? [[v.height, v.width], [v.width, v.height]] : [[900, 700], [1920, 1080], [v.width, v.height]];
        await zoomTo(page, false, 1);
        for (const [i, [width, height]] of to.entries()) {
          await page.setViewportSize({ width: width!, height: height! });
          await page.waitForTimeout(2500);
          await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
          await zoomTo(page, false, 1);
          out[`size${i}-${width}x${height}`] = await shot(page, false, file(`size${i}-${width}x${height}`));
        }
      });
      await part("maze", async () => {
        await page.goto(`/dungeon-tokens?allpieces&seed=6&theme=${THEME}`);
        await page.waitForTimeout(9000);
        await page.screenshot({ path: file("maze") });
      });
      save();
      await ctx.close();
      expect(errors).toEqual([]);
    });
