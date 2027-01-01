import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";
import { WALK_TEST_MS, walkTutorial } from "./tutorial-walk.ts";

/** The 50 v 50's tutorial (docs/areas/crowd.md): its whole script on the real screens, tapping only what glows. The admins' switch is on for the local server. */
const words = (page: Page) => page.locator(".tut-words").textContent();

/** What each box said, by step, until the end card. */
async function playThrough(page: Page): Promise<Map<string, string[]>> {
  const said = new Map<string, string[]>();
  await walkTutorial(page, ({ step, state, words: text }) => {
    if (state !== "line") return;
    const had = said.get(step) ?? [];
    if (!had.includes(text)) said.set(step, [...had, text]);
  });
  return said;
}

test("the 50 v 50 tutorial plays from the beam to its end by tapping only what glows, and saves nothing", async ({ page }, info) => {
  test.setTimeout(WALK_TEST_MS);
  // (The helpers start every test as coached already: this one starts as a new player's device, so a count would show.)
  const kept = ["hunchess.crowdCoached", "brc.voteHintSeen"];
  await page.addInitScript((keys) => keys.forEach((k) => localStorage.removeItem(k)), kept);
  const sent: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/?nolanding&tutorial=crowd");
  await expect(page.locator(".tut-opening.beam .tut-you")).toBeVisible({ timeout: 30_000 });
  page.on("request", (r) => r.method() !== "GET" && /\/api\/(lobby|match|solo|xp|coins|quests)/.test(r.url()) && sent.push(r.url()));
  const said = await playThrough(page);
  // (The match is the same in every browser as in the unit test: 16 out on each side, and you're through.)
  expect(said.get("cut")?.[0]).toBe("32 players are out, and you're still in.");
  expect([...said.keys()]).toEqual(expect.arrayContaining(["shrink", "vote-pick", "pick", "power", "moved", "streak", "cut", "mate", "podium", "rank", "rank-lost", "rank-won", "rank-practice"]));
  // (A phone's list opens at a tap; a computer has it all beside the board.)
  expect(said.has("list-tap")).toBe(info.project.name === "phone");
  expect([...said.values()].flat().filter((t) => /[{}]|tutorial\.|undefined|NaN/.test(t))).toEqual([]);
  expect(errors).toEqual([]);
  expect(sent).toEqual([]);
  expect(await page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), kept)).toEqual([null, null]);
  await page.getByRole("button", { name: "Finish later" }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
});

test("the rank's example: three of the losing team who gained, one of the winning team who lost, whole on the screen, then gone", async ({ page }) => {
  await page.goto("/?nolanding&quick&tutorial=crowd&at=rank-lost");
  const at = (step: string) => page.locator(`.tut-root[data-step="${step}"][data-state="line"]`);
  await expect(at("rank-lost")).toBeVisible({ timeout: 60_000 });
  const card = page.locator('[data-tut="rank-ex"]');
  await expect(card.locator('[data-tut="rank-ex-b"] .crowd-ex-row > strong')).toHaveText([/^\+\d+ RP$/, /^\+\d+ RP$/, /^\+\d+ RP$/]);
  await expect(card.locator('[data-tut="rank-ex-w"] .crowd-ex-row > strong')).toHaveText([/^−\d+ RP$/]);
  await expect(card).toBeInViewport({ ratio: 1 });
  // (Every name whole, and no words under 11 px.)
  expect(await card.locator("*").evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" || (e.textContent && parseFloat(getComputedStyle(e).fontSize) < 11)).map((e) => e.outerHTML.slice(0, 120)))).toEqual([]);
  await expect(async () => {
    if (!(await at("rank-practice").count())) await page.mouse.click(12, 300);
    await expect(at("rank-practice")).toBeVisible({ timeout: 400 });
  }).toPass({ intervals: [50], timeout: 15_000 });
  await expect(card).toHaveCount(0);
});

test("the end screen's XP stands still behind the podium, and fills at the step about it", async ({ page }) => {
  // (The page notes when the step's line came up, and when its bar first moved.)
  await page.addInitScript(() => {
    const seen = ((window as unknown as { tutXp: { lit?: number; moved?: number } }).tutXp = {} as { lit?: number; moved?: number });
    new MutationObserver(() => {
      if (!document.querySelector('.tut-root[data-step="xp"][data-state="line"]')) return;
      seen.lit ??= performance.now();
      if (!document.querySelector('[data-testid="es-now-xp"]')?.textContent?.startsWith("0 ")) seen.moved ??= performance.now();
    }).observe(document, { subtree: true, childList: true, characterData: true, attributeFilter: ["data-step", "data-state"] });
  });
  await page.goto("/?nolanding&tutorial=crowd&at=podium");
  const at = (step: string) => page.locator(`.tut-root[data-step="${step}"][data-state="line"]`);
  await expect(at("podium")).toBeVisible({ timeout: 60_000 });
  // (Longer than the whole count takes to reach the bar.)
  await page.waitForTimeout(3_500);
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "wait");
  await expect(page.getByTestId("es-now-xp")).toHaveText(/^0 /);
  await expect(async () => {
    if (!(await at("xp").count())) await page.mouse.click(12, 300);
    await expect(at("xp")).toBeVisible({ timeout: 400 });
  }).toPass({ intervals: [50], timeout: 15_000 });
  await expect(page.getByTestId("es-now-xp")).toHaveText(/^50 /, { timeout: 15_000 });
  await expect(page.getByTestId("es-track-xp")).toContainText("+50 XP");
  // (It moves as the light arrives: about half a second, with room for a slow machine; a count first took 3.)
  const ms = await page.evaluate(() => (({ lit, moved }) => moved! - lit!)((window as unknown as { tutXp: { lit?: number; moved?: number } }).tutXp));
  expect(ms).toBeLessThan(1_500);
});

test("skipping the 50 v 50 tutorial goes to its end card", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=crowd&at=clock");
  await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
  expect(await words(page)).toContain("This is your clock.");
  await page.getByTestId("tut-skip").click();
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByTestId("tut-end")).toBeVisible();
});

test("at each vote his box stands by the glow, off every choice", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "a computer's box");
  // (The window Eric played it in, Dec 23, and the smallest one.)
  for (const size of [{ width: 1886, height: 959 }, { width: 900, height: 700 }]) {
    await page.setViewportSize(size);
    for (const at of ["vote-pick", "vote-start", "vote-speed"]) {
      await page.goto(`/?nolanding&quick&tutorial=crowd&at=${at}`);
      await expect(page.locator(`.tut-root[data-step="${at}"][data-state="line"]`)).toBeVisible({ timeout: 60_000 });
      const box = page.locator(".tut-box.on");
      await expect(box).toBeVisible();
      await page.waitForTimeout(400);
      const [b, glow] = [(await box.boundingBox())!, (await page.getByTestId("tut-glow").boundingBox())!];
      const apart = Math.hypot(Math.max(0, b.x - glow.x - glow.width, glow.x - b.x - b.width), Math.max(0, b.y - glow.y - glow.height, glow.y - b.y - b.height));
      expect(apart, `${at} at ${size.width}`).toBeLessThan(b.width);
      for (const zone of await page.locator('.tut-stage [data-tut^="vote-zone-"]').all()) {
        const z = (await zone.boundingBox())!;
        expect(z.x + z.width <= b.x || b.x + b.width <= z.x || z.y + z.height <= b.y || b.y + b.height <= z.y, `${at} at ${size.width}: ${await zone.getAttribute("data-tut")}`).toBe(true);
        // (He says an option's name there: the names, a square high over the zones, are in view.)
        if (at === "vote-start") expect(z.x + z.width <= b.x || b.x + b.width <= z.x || z.y <= b.y || b.y + b.height <= z.y - z.height / 2, `${at} at ${size.width}: the names`).toBe(true);
      }
    }
  }
});

test("the window resized at the podium and tapped on at once: the XP step's row is lit, on the screen", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "a computer's window");
  test.setTimeout(120_000);
  for (const [width, height] of [[1366, 768], [1920, 1080]] as const) {
    await page.setViewportSize({ width: 900, height: 700 });
    await page.goto("/?nolanding&quick&tutorial=crowd&at=podium");
    const at = (step: string) => page.locator(`.tut-root[data-step="${step}"][data-state="line"]`);
    await expect(at("podium")).toBeVisible({ timeout: 60_000 });
    // (Long enough for the light to have found the podium whole on the screen.)
    await page.waitForTimeout(600);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await expect(async () => {
      if (!(await at("xp").count())) await page.mouse.click(12, 300);
      await expect(at("xp")).toBeVisible({ timeout: 400 });
    }).toPass({ intervals: [50], timeout: 2500 });
    await page.waitForTimeout(500);
    const row = (await page.locator('.tut-stage [data-tut~="xp"]').boundingBox())!;
    expect(row.y, `${width} x ${height}`).toBeGreaterThan(0);
    expect(row.y + row.height, `${width} x ${height}`).toBeLessThan(height);
  }
});
