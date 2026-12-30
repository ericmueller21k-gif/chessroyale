import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";

/**
 * MOCK-UP clips of the Mythic boards (Dec 30): a real game going on, a move every 2.2 s, each frame's time set by hand (the page's clock and
 * every animation's), so the clip plays at exactly real speed however long a frame takes to draw. FPS, SECS, BOARDS, VIEWS: what to take.
 */
const OUT = process.env.STILLS_OUT || "stills-out/mythic-clips";
const FPS = Number(process.env.FPS || 30);
const SECS = Number(process.env.SECS || 18);
/** Only these seconds of it (a quick look), or all of it. */
const ONLY = process.env.ONLY?.split(",").map(Number);
/** Where each border's own clock starts, so its moment falls a few seconds into the clip. */
const FROM: Record<string, number> = { "fire-and-ice": 41, "fire-in-ice": 33, starlight: 77, "firefly-garden": 72.5, colosseum: 45.5, "crown-jewels": 37 };
const VIEWS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  computer: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
  close: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 4, isMobile: true, hasTouch: true },
} as const;
test.describe.configure({ mode: "parallel" });
for (const id of (process.env.BOARDS || Object.keys(FROM).join()).split(","))
  for (const view of (process.env.VIEWS || "phone,computer,close").split(",") as (keyof typeof VIEWS)[])
    test(`clip ${id} ${view}`, async ({ browser }) => {
      const dir = `${OUT}/${id}--${view}`;
      mkdirSync(dir, { recursive: true });
      const ctx = await browser.newContext(VIEWS[view]);
      const page = await ctx.newPage();
      await page.clock.install();
      await page.goto(`/?scene=mythic-board&board=${id}&theme=dark&play&pace=2200&ply=20`);
      const board = page.locator(".board-area .hb-board").first();
      await expect(board.locator("piece").first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(500);
      await page.clock.pauseAt(new Date(Date.now() + 5_000));
      const box = (await board.boundingBox())!;
      const cdp = await ctx.newCDPSession(page);
      const size = VIEWS[view].viewport;
      // (The close-up: the board's top right corner; the garden's reaches down to its flower.)
      const clip = view === "close" ? { x: box.x + box.width - 134, y: box.y - 14, width: 148, height: id === "firefly-garden" ? 160 : 112, scale: 4 } : { x: 0, y: 0, ...size, scale: VIEWS[view].deviceScaleFactor };
      for (let f = 0; f < FPS * SECS; f++) {
        if (ONLY && !ONLY.includes(f / FPS)) {
          if (f) await page.clock.runFor(1000 / FPS);
          continue;
        }
        if (f) await page.clock.runFor(1000 / FPS);
        await page.evaluate(
          ([ms, t]) => {
            const w = window as unknown as { __born?: Map<Animation, number> };
            const born = (w.__born ??= new Map());
            for (const a of document.getAnimations()) {
              const el = (a.effect as KeyframeEffect).target as Element | null;
              if (!el?.closest(".hb")) continue;
              if (a.playState !== "paused") a.pause();
              // (A border's part keeps the border's clock; a piece's slide runs from the frame it began in.)
              if (!el.closest("piece")) a.currentTime = ms!;
              else {
                if (!born.has(a)) born.set(a, t!);
                const at = t! - born.get(a)!;
                if (at >= Number(a.effect!.getComputedTiming().endTime)) a.finish();
                else a.currentTime = at;
              }
            }
          },
          [FROM[id]! * 1000 + (f * 1000) / FPS, (f * 1000) / FPS],
        );
        const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 93, clip, optimizeForSpeed: true });
        writeFileSync(`${dir}/${String(f).padStart(4, "0")}.jpg`, Buffer.from(data, "base64"));
      }
      await ctx.close();
    });
