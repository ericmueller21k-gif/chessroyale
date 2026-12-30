import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { MYTHIC_BOARDS, boardVars } from "@chessroyale/core";
import { test } from "../../e2e/helpers.ts";

/** MOCK-UP stills of the Mythic boards (Dec 30): the scene `mythic-board` at two sizes, light and dark. */
const OUT = process.env.STILLS_OUT || "stills-out/mythic";
mkdirSync(OUT, { recursive: true });
/** The boards as the source has them now, over the built app's (so a color can be tried without a build). */
const SKINS = MYTHIC_BOARDS.map((b) => `[data-board-colors="${b.id}"][data-board-colors]{${Object.entries(boardVars(b)).map(([k, v]) => `${k}:${v}`).join(";")}}`).join("\n");
test.describe.configure({ mode: "parallel" });
const SIZES = [
  { id: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { id: "computer", viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false },
];
for (const { id, ...use } of SIZES)
  for (const theme of ["light", "dark"] as const)
    test(`boards ${id} ${theme}`, async ({ browser }) => {
      const ctx = await browser.newContext({ ...use, colorScheme: theme });
      const page = await ctx.newPage();
      for (const b of MYTHIC_BOARDS) {
        await page.goto(`/?scene=mythic-board&board=${b.id}&theme=${theme}`);
        const board = page.locator(".board-area .hb-board").first();
        await expect(board.locator("piece").first()).toBeVisible({ timeout: 30_000 });
        await expect(page.locator("html")).toHaveAttribute("data-board-colors", b.id);
        await page.addStyleTag({ content: SKINS });
        await page.waitForTimeout(700);
        // (A knight picked up, its dots shown; on the computer an arrow too.)
        const box = (await board.boundingBox())!;
        const at = (sq: string) => [box.x + ((sq.charCodeAt(0) - 96.5) * box.width) / 8, box.y + ((8.5 - Number(sq[1])) * box.height) / 8] as const;
        if (id === "computer") {
          await page.mouse.move(...at("g3"));
          await page.mouse.down({ button: "right" });
          await page.mouse.move(...at("f5"));
          await page.mouse.up({ button: "right" });
          await page.mouse.click(...at("c7"), { button: "right" });
          await page.waitForTimeout(200);
          await page.screenshot({ path: `${OUT}/${b.id}--${id}-${theme}-arrows.png`, clip: { x: box.x - 20, y: box.y - 20, width: box.width + 40, height: box.height + 40 } });
          await page.mouse.click(...at("f3"));
        } else await page.touchscreen.tap(...at("f3"));
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${OUT}/${b.id}--${id}-${theme}.png` });
      }
      await ctx.close();
    });

/** Check, on all five, and as a player with deuteranopia sees them. */
for (const [what, query, vision] of [["check", "&game=edge&ply=18", null], ["deuteranopia", "", "deuteranopia"], ["protanopia", "", "protanopia"]] as const)
  test(`boards ${what}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    if (vision) await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: vision });
    for (const b of MYTHIC_BOARDS) {
      await page.goto(`/?scene=mythic-board&board=${b.id}&theme=dark${query}`);
      const board = page.locator(".board-area .hb-board").first();
      await expect(board.locator("piece").first()).toBeVisible({ timeout: 30_000 });
      await page.addStyleTag({ content: SKINS });
      await page.waitForTimeout(600);
      const box = (await board.boundingBox())!;
      // (The game's own red check mark, off today by BOARD.checkHighlight: put on the king's square by hand.)
      if (what === "check")
        await board.evaluate((el) => {
          const sq = document.createElement("square");
          sq.className = "check";
          sq.style.transform = "translate(400%, 700%)";
          el.prepend(sq);
        });
      await page.screenshot({ path: `${OUT}/${b.id}--${what}.png`, clip: { x: 0, y: box.y - 12, width: 390, height: box.height + 24 } });
    }
    await ctx.close();
  });

/** The borders moving: 6 s of each at 10 frames a second, every animation's clock set by hand so no frame is late. */
for (const b of MYTHIC_BOARDS)
  test(`moving ${b.id}`, async ({ browser }) => {
    mkdirSync(`${OUT}/move/${b.id}`, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`/?scene=mythic-board&board=${b.id}&theme=dark`);
    const board = page.locator(".board-area .hb-board").first();
    await expect(board.locator("piece").first()).toBeVisible({ timeout: 30_000 });
    await page.addStyleTag({ content: SKINS });
    await page.waitForTimeout(600);
    const box = (await board.boundingBox())!;
    for (let f = 0; f < 60; f++) {
      await page.evaluate((ms) => {
        for (const a of document.getAnimations()) {
          const el = (a.effect as KeyframeEffect).target;
          if (!el?.closest(".hb")) continue;
          a.pause();
          a.currentTime = ms;
        }
      }, 9000 + f * 100);
      await page.screenshot({ path: `${OUT}/move/${b.id}/${String(f).padStart(3, "0")}.png`, clip: { x: 0, y: box.y - 12, width: 390, height: box.height + 24 } });
    }
    await ctx.close();
  });
