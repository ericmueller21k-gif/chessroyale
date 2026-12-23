import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";
import { WALK_MS, WALK_TEST_MS, noteSteps } from "./tutorial-walk.ts";

/** Part 3's way in (docs/areas/tutorial-town.md): the small empty town, from the beam of light to the black after Hollow's challenge. */
const root = (page: Page) => page.locator(".tut-root[data-step]");

test("the shadow walks you to Hollow by tapping only what glows, his challenge plays, and it ends on black; the live town's server is never asked", async ({ page }) => {
  test.setTimeout(WALK_TEST_MS);
  const asked: string[] = [];
  page.on("websocket", (w) => asked.push(w.url()));
  page.on("request", (r) => /\/api\/town/.test(r.url()) && asked.push(r.url()));
  const steps = await noteSteps(page);
  await page.goto("/?nolanding&tutorial=boss&at=town-welcome");
  const phases = new Set<string>();
  await expect(async () => {
    const at = await page.evaluate(() => {
      const r = document.querySelector<HTMLElement>(".tut-root[data-step]");
      const g = document.querySelector('[data-testid="tut-glow"]')?.getBoundingClientRect();
      return { step: r?.dataset.step ?? "", state: r?.dataset.state ?? "", phase: document.querySelector<HTMLElement>(".tut-town")?.dataset.phase ?? "", glow: g?.width ? { x: g.x + g.width / 2, y: g.y + g.height / 2 } : null };
    });
    phases.add(at.phase);
    // (Its black, or the battle that opens from it.)
    if (at.phase === "black" || at.step === "hollow") return;
    // (Where it is, like a finger: `click` first waits for frames that show it standing still, and a slow machine draws the town at 2 or 3 a second.)
    if (at.glow) await page.mouse.click(at.glow.x, at.glow.y);
    else if (at.state === "line") await page.mouse.click(12, 300);
    expect(at.phase).toBe("black");
  }).toPass({ intervals: [100], timeout: WALK_MS });
  const seen = await steps();
  for (const s of ["town-welcome", "town-shadow", "town-walk-1", "town-moo", "town-walk-2", "town-hollow", "town-talk", "town-goodbye", "town-in"]) expect(seen).toContain(s);
  expect(phases).toContain("room");
  expect(asked.filter((u) => /town/.test(u))).toEqual([]);
});

test("the box never covers Hollow or his bubble, both whole on the screen; skipped, it goes to the part's end", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=boss&at=town-talk");
  await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 60_000 });
  const size = page.viewportSize()!;
  const [box, bubble, hollow] = [(await page.getByTestId("tut-box").boundingBox())!, (await page.locator(".tut-town-bubble").boundingBox())!, (await page.locator("[data-tut=town-hollow]").boundingBox())!];
  for (const b of [bubble, hollow]) {
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(size.width);
    expect(b.x + b.width <= box.x || box.x + box.width <= b.x || b.y + b.height <= box.y || box.y + box.height <= b.y).toBe(true);
  }
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  await expect(root(page)).toHaveAttribute("data-step", "town-talk");
});

test("skipped in the middle of Hollow's challenge, the challenge stops at once and stays stopped", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=boss&at=town-goodbye");
  const room = page.locator(".tut-town .town-shop-canvas");
  await expect(async () => {
    if ((await root(page).getAttribute("data-state")) === "line") await page.mouse.click(12, 300);
    // (Any of its steps once you're at his table: a slow machine looks about once a second, and "table" alone is over in half of one.)
    await expect(room).toHaveAttribute("data-intro", /^(table|line|pause|charge|swell)$/, { timeout: 200 });
  }).toPass({ intervals: [50], timeout: 90_000 });
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
  // (His room is what plays the challenge and its sounds: gone, it can't go on, and nothing brings it back.)
  await expect(room).toHaveCount(0);
  await page.waitForTimeout(5000);
  await expect(room).toHaveCount(0);
  await expect(page.locator(".tut-town")).toHaveAttribute("data-phase", "black");
  await expect(page.getByTestId("tut-end")).toBeVisible();
});
