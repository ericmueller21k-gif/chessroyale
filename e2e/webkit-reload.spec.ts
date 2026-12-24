import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { enterTown } from "./helpers.ts";
const OUT = process.env.SHOTS || "webkit-shots";
mkdirSync(OUT, { recursive: true });
test.use({ serviceWorkers: "block" });
const watch = (page: Page) => {
  const log: string[] = []; const t0 = Date.now(); const at = () => `${Date.now() - t0}`;
  page.on("request", (r) => r.isNavigationRequest() && log.push(`${at()} nav ${r.url()}`));
  page.on("requestfinished", (r) => r.isNavigationRequest() && log.push(`${at()} nav finished`));
  page.on("requestfailed", (r) => log.push(`${at()} failed ${r.url().slice(-50)} ${r.failure()?.errorText}`));
  page.on("domcontentloaded", () => log.push(`${at()} dcl`)); page.on("load", () => log.push(`${at()} load`));
  page.on("crash", () => log.push(`${at()} CRASH`));
  return log;
};
// What makes a reload hang: a route at all, one that failed a module, one taken away, or none of it.
for (const how of ["no route", "a route that never matches", "a module failed by a route", "a module failed, the route gone before the reload", "a module failed by its server, no route"] as const)
  for (const via of ["the page's own location.reload", "Playwright's reload", "location.assign"] as const)
    test(`reload: ${how}; ${via}`, async ({ page }) => {
      test.setTimeout(45_000);
      const log = watch(page);
      let failing = true;
      if (how === "a route that never matches") await page.route(/never-asked/, (r) => r.continue());
      if (how.startsWith("a module failed by a route") || how.includes("gone")) await page.route(/\/assets\/Colosseum-[^/]*\.js$/, (r) => (failing ? r.abort("connectionreset") : r.continue()));
      if (how.includes("its server")) await page.addInitScript(() => { if (!sessionStorage.getItem("seen")) { sessionStorage.setItem("seen", "1"); } });
      await page.goto("/colosseum");
      await page.waitForTimeout(4000);
      failing = false;
      if (how.includes("gone")) await page.unrouteAll({ behavior: "wait" });
      log.push("-- reload");
      if (via === "Playwright's reload") await page.reload({ timeout: 15_000 }).catch((e) => log.push(String(e).slice(0, 120)));
      else await page.evaluate((assign) => void setTimeout(() => (assign ? location.assign(location.href) : location.reload()), 50), via === "location.assign").catch(() => undefined);
      const ok = await page.locator(".col-screen .col-bar").waitFor({ timeout: 15_000 }).then(() => true, () => false);
      console.log(`${ok ? "OK  " : "HUNG"} ${how} | ${via}\n   ${log.join("\n   ")}`);
      expect(ok).toBe(true);
    });

test("the town and the dungeon, drawn", async ({ page }) => {
  await enterTown(page, "/town?sky=day");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/town-day.png` });
  await enterTown(page, "/town?sky=night");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/town-night.png` });
});
test("the dungeon, drawn", async ({ page }) => {
  await page.goto("/dungeon-tokens?allpieces");
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${OUT}/dungeon.png` });
});
