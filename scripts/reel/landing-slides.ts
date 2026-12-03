/**
 * The landing page's mode slides and its stills (Eric, Dec 3; screens/Landing.tsx), under the e2e's local server:
 *   squads: a Squads test lobby's Pairs, its top square on a phone (reports/landing/squads.png; scripts/encode-landing.sh makes the slide).
 *   stills: the landing on a phone (390 × 844: the top, then each section) and a computer (1440 × 900), dark and light, to reports/landing/stills/.
 *   npx playwright test -c scripts/reel/landing.config.ts [-g squads|stills]
 */
import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { named, test } from "../../e2e/helpers.ts";

const OUT = "reports/landing";
const signInOn = { accounts: true, google: true, email: true, onlineNeedsSignIn: true };

test("squads", async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light" });
  const page = await ctx.newPage();
  await named(page, "Tess");
  await page.goto("/squads/test/pairs?nolanding&debug&clock=90,0,3,0");
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Skip votes" }).click();
  // Pairs: your pick with a partner; wait for the partner's pick to show.
  await expect(page.locator(".sq-status")).toContainText(/^Pick with /, { timeout: 90_000 });
  await expect(page.locator(".sq-choice.partner strong")).not.toHaveText("thinking…", { timeout: 30_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/squads.png`, clip: { x: 0, y: 0, width: 390, height: 390 } });
  await ctx.close();
});

/** Waits until nothing on the page is still moving (two frames apart). */
const settle = (page: Page) => page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(f, 400)))));

test("stills", async ({ browser }) => {
  mkdirSync(`${OUT}/stills`, { recursive: true });
  const notes: string[] = [];
  for (const theme of ["dark", "light"] as const) {
    // A phone: the top, then each section scrolled to the top of the screen.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme, reducedMotion: "no-preference" });
      const page = await ctx.newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
      await page.goto("/");
      await expect(page.locator(".lp-carousel")).toBeVisible();
      // (Light: the 1 v 1 slide, to show its blurb; a tap on its dot.)
      if (theme === "light") await page.getByRole("tab", { name: "1 v 1" }).click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/stills/phone-${theme}-1-top.png` });
      for (const [i, sel] of [
        [2, ".landing-signin"],
        [3, ".lp-chess"],
        [4, ".lp-anticheat"],
      ] as const) {
        await page.locator(sel).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 12));
        await settle(page);
        await page.screenshot({ path: `${OUT}/stills/phone-${theme}-${i}-${sel.replace(/^\.(lp-|landing-)/, "")}.png` });
      }
      const sizes = await page.evaluate(() => {
        const h = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().height);
        return { page: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth - innerWidth, slides: h(".lp-slides"), blurbs: h(".lp-blurbs"), carouselBottom: Math.round(document.querySelector(".lp-carousel")!.getBoundingClientRect().bottom + scrollY) };
      });
      notes.push(`phone ${theme}: ${JSON.stringify(sizes)}`);
      await ctx.close();
    }
    // Computers: does it all fit? (1440 × 900 the still; 1280 × 800 and 1920 × 1080 measured.)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
      const page = await ctx.newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
      await page.goto("/");
      await expect(page.locator(".lp-carousel")).toBeVisible();
      await page.waitForTimeout(1500);
      if (w === 1440) await page.screenshot({ path: `${OUT}/stills/computer-${theme}-${w}x${h}.png` });
      if (w === 1920 && theme === "dark") await page.screenshot({ path: `${OUT}/stills/computer-${theme}-${w}x${h}.png` });
      const fit = await page.evaluate(() => {
        const over = (s: string) => {
          const e = document.querySelector<HTMLElement>(s);
          return e ? e.scrollHeight - e.clientHeight : null;
        };
        return { pageScroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight], promisesOver: over(".lp-promises"), sideOver: over(".lp-side"), slide: Math.round(document.querySelector(".lp-slides")!.getBoundingClientRect().width) };
      });
      notes.push(`computer ${w}x${h} ${theme}: ${JSON.stringify(fit)}`);
      await ctx.close();
    }
  }
  console.log(notes.join("\n"));
});
