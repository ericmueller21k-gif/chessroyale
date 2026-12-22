import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** Home and the town, left alone until ready, then the window made another size (a tablet turned): your pawn's box and whether the town's loading screen comes back, every 250 ms for 6 s. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const CASES = [["desktop-1920x1080", 1366, 768], ["desktop-1920x1080", 900, 700], ["small-window-900x700", 960, 640]] as const;
for (const [id, w, h] of CASES)
  test(`turn ${id} to ${w}x${h} (${THEME})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const page = await account(browser, SIX.find((s) => s.id === id)!);
    const start = page.viewportSize()!;
    const log: string[] = [];
    const see = async (what: string) => {
      const t0 = Date.now();
      while (Date.now() - t0 < 6000) {
        log.push(`${what} ${Date.now() - t0} ` + (await page.evaluate(() => { const p = document.querySelector(".fd-pawn-box")?.getBoundingClientRect(); const l = document.querySelector(".town-loading"); return JSON.stringify({ pawn: p && [p.width, p.height].map(Math.round), loading: l ? getComputedStyle(l).opacity : null, canvas: [...document.querySelectorAll("canvas")].slice(0, 1).map((c) => [c.width, c.height]) }); })));
        await page.waitForTimeout(250);
      }
    };
    await page.goto("/?nolanding");
    await page.waitForTimeout(3000);
    await see("home alone");
    await page.setViewportSize({ width: w, height: h });
    await see("home resized");
    await page.setViewportSize(start);
    await page.goto("/town");
    const t = Date.now();
    await page.locator(".town-loading").waitFor({ state: "attached", timeout: 15_000 }).catch(() => undefined);
    await page.locator(".town-loading").waitFor({ state: "detached", timeout: 60_000 }).catch(() => log.push("town: still loading after 60 s"));
    log.push(`town ready after ${Date.now() - t}`);
    await page.waitForTimeout(1500);
    await page.setViewportSize({ width: w, height: h });
    await see("town resized");
    await page.screenshot({ path: `${OUT}/town-${id}-to-${w}x${h}.png`, scale: "css" });
    writeFileSync(`${OUT}/turn--${id}-${w}.txt`, log.join("\n"));
  });
