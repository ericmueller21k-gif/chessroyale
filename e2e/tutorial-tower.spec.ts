import { expect, type Page } from "@playwright/test";
import { steps } from "../packages/app/src/tutorial/tower/steps.ts";
import { test } from "./helpers.ts";

/** The Battle Tower's tutorial (docs/areas/tutorial.md): played by tapping only what glows, skipped, and its start at the tower's door. */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step");
const end = (page: Page) => page.getByTestId("tut-end");

test("the tower's tutorial plays from the beam to its end by tapping only what glows, and asks the server for no climb, floor or shop", async ({ page }) => {
  // (About 40 s, and 3 minutes on a machine that draws 3 frames a second.)
  test.setTimeout(300_000);
  const asked: string[] = [];
  page.on("request", (r) => /\/api\/(tower\/|engine|xp|games)/.test(r.url()) && asked.push(`${r.method()} ${new URL(r.url()).pathname}`));
  // (Each step noted by the page as it comes: the opening's last has nothing to tap, and is over before a slow machine is asked again.)
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { tutSteps: string[] }).tutSteps = []);
    new MutationObserver(() => {
      const at = document.querySelector<HTMLElement>(".tut-root[data-step]")?.dataset.step;
      if (at && at !== seen.at(-1)) seen.push(at);
    }).observe(document, { subtree: true, childList: true, attributeFilter: ["data-step"] });
  });
  await page.goto("/?nolanding&tutorial=tower");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 40_000 });
  await expect(async () => {
    const at = await page.evaluate(() => {
      const box = document.querySelector('[data-testid="tut-box"]');
      const [g, b] = [document.querySelector('[data-testid="tut-glow"]')?.getBoundingClientRect(), box?.getBoundingClientRect()];
      const on = !!box?.classList.contains("on");
      return {
        step: document.querySelector<HTMLElement>(".tut-root[data-step]")?.dataset.step ?? "",
        on,
        glow: g?.width && g.height ? { x: g.x + g.width / 2, y: g.y + g.height / 2 } : null,
        clear: !g || !b || !on || g.right <= b.left || b.right <= g.left || g.bottom <= b.top || b.bottom <= g.top,
      };
    });
    if (await end(page).isVisible()) return;
    if (at.glow) {
      expect.soft(at.clear, `his box is off the glow: ${at.step}`).toBe(true);
      // (Where it is, like a finger: `click` first waits for frames that show it standing still, and a slow machine draws 2 or 3 a second.)
      await page.mouse.click(at.glow.x, at.glow.y);
    } else if (at.on) await page.mouse.click(12, 300);
    expect(await end(page).isVisible()).toBe(true);
  }).toPass({ intervals: [80], timeout: 270_000 });
  expect(await page.evaluate(() => (window as unknown as { tutSteps: string[] }).tutSteps)).toEqual(["opening", "lights", ...steps.map((s) => s.id)]);
  expect(asked).toEqual([]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("skipped in the middle of the floor, it goes to its end and closes", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=tower&at=meter");
  await expect.poll(() => step(page), { timeout: 40_000 }).toBe("meter");
  await expect(page.locator('.tut-stage [data-tut="floor-boss-moo"]')).toBeVisible();
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(end(page)).toBeVisible();
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("the first walk into the tower starts it once; an account that has climbed walks in as ever @phone-only", async ({ page }) => {
  const climbed = { on: false };
  await page.route("**/api/tower", async (route) => {
    const r = await route.fetch();
    const body = await r.json();
    await route.fulfill({ response: r, json: { ...body, runs: { solo: null, party: null }, best: { solo: climbed.on ? 3 : 0, party: 0 } } });
  });
  const enter = async () => {
    await page.goto("/town?clerkend=3&towerdoor");
    // (The town's lobby; the tutorial, once open, has one of its own over it.)
    await expect(page.locator(".town-shop-canvas").first()).toBeAttached({ timeout: 40_000 });
  };
  await enter();
  await expect(page.locator('.tut-root[data-tutorial="tower"]')).toBeVisible({ timeout: 20_000 });
  // (Again: not a second time.)
  await enter();
  await page.waitForTimeout(3000);
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brc.tutorial.tower.")).forEach((k) => localStorage.removeItem(k)));
  climbed.on = true;
  await enter();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("brc.tutorial.tower.")))).toBe(true);
  await expect(page.locator(".tut-root")).toHaveCount(0);
});
