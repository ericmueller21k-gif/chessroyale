import { expect, type Page } from "@playwright/test";
import { asAdmin, test } from "./helpers.ts";

/** Rush's battle under real hands (docs/areas/rush.md): what a tap, a mouse, a resize and a hidden page do. */

const open = async (page: Page) => {
  await asAdmin(page);
  await page.goto("/rush");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
};
const isOn = (page: Page) => expect(page.locator('.rb[data-phase="on"]')).toBeVisible({ timeout: 60_000 });
const aim = (page: Page) => page.evaluate(() => (window as any).__rush.run.battle.sides[0].aim as number);
const hide = (page: Page, on: boolean) =>
  page.evaluate((on) => {
    Object.defineProperty(document, "hidden", { value: on, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, on);

test("a page hidden during 3, 2, 1 comes back to a pause", async ({ page }) => {
  await open(page);
  await expect(page.locator('.rb[data-phase="count"]')).toBeVisible({ timeout: 60_000 });
  await hide(page, true);
  await expect(page.locator('.rb[data-phase="paused"]')).toBeVisible();
  await hide(page, false);
  await page.getByRole("button", { name: "Resume" }).click();
  await isOn(page);
});

test("a finger on Resume leaves your arrow where it was", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a finger's: with a mouse your arrow follows it");
  await open(page);
  await isOn(page);
  const board = (await page.locator(".rb-board").boundingBox())!;
  await page.touchscreen.tap(board.x + board.width / 16, board.y + board.height / 2);
  await expect.poll(() => aim(page)).toBe(0);
  await hide(page, true);
  await expect(page.locator('.rb[data-phase="paused"]')).toBeVisible();
  await hide(page, false);
  await page.getByRole("button", { name: "Resume" }).tap();
  await isOn(page);
  // (Two steps on: anything the tap said has been heard.)
  const tick = () => page.evaluate(() => (window as any).__rush.run.battle.tick as number);
  const from = await tick();
  await expect.poll(tick).toBeGreaterThan(from + 2);
  expect(await aim(page)).toBe(0);
});

test("the board is never blank as its box changes size", async ({ page }) => {
  await open(page);
  await isOn(page);
  const blank = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>(".rb-canvas")!;
    const field = document.querySelector<HTMLElement>(".rb-field")!;
    const small = document.createElement("canvas");
    small.width = small.height = 60;
    const g = small.getContext("2d", { willReadFrequently: true })!;
    let blank = 0;
    for (let i = 0; i < 12; i++) {
      field.style.width = `${300 - i * 4}px`;
      // (A frame, then a message: what that frame showed.)
      await new Promise<void>((ok) => requestAnimationFrame(() => {
        const after = new MessageChannel();
        after.port1.onmessage = () => ok();
        after.port2.postMessage(0);
      }));
      g.clearRect(0, 0, 60, 60);
      g.drawImage(canvas, 0, 0, 60, 60);
      if (!g.getImageData(0, 0, 60, 60).data.some((v) => v > 0)) blank++;
    }
    return blank;
  });
  expect(blank).toBe(0);
});

test("a card under the mouse is read whole beside the board, and goes once it's played", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a mouse's");
  // (A key size: this project's own window has the upright layout, where a card is read over the board.)
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await isOn(page);
  await page.evaluate(() => ((window as any).__rush.run.battle.sides[0].bar = 10_000));
  await page.locator(".rb-slot.full").first().hover();
  const card = page.locator(".rb-about .rc");
  await expect(card).toBeVisible();
  const [box, face] = [(await page.locator(".rb-about").boundingBox())!, (await card.boundingBox())!];
  expect(face.height).toBeGreaterThan(box.height - 4);
  const read = await card.getAttribute("data-card");
  await page.keyboard.press("1");
  await expect(page.locator(`.rb-about .rc[data-card="${read}"]`)).toHaveCount(0);
});

test("time up: a tie says what decides it on one line, clear of their arrow; a decided battle doesn't", async ({ page }, info) => {
  await open(page);
  await isOn(page);
  const text = page.locator(".rb-clock span");
  const end = (points: [number, number]) =>
    page.evaluate((points) => {
      const b = (window as any).__rush.run.battle;
      b.tick = 5_999;
      b.units = [];
      b.sides.forEach((s: { points: number }, i: number) => (s.points = points[i]!));
    }, points);
  await end([4, 4]);
  await expect(text).toHaveText("Next to cross wins");
  for (const width of info.project.name === "phone" ? [360, 390, 768] : [1366]) {
    await page.setViewportSize({ width, height: width === 360 ? 640 : 768 });
    const line = await text.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const { height, top, bottom } = r.getBoundingClientRect();
      const bars = Math.max(...[...document.querySelectorAll(".rb-score i")].map((i) => i.getBoundingClientRect().bottom));
      return { height, top, bottom, bars, field: document.querySelector(".rb-field")!.getBoundingClientRect().top };
    });
    expect(line.height, `${width}: two lines`).toBeLessThan(20);
    // (Its letters start 2 px or more below its box's top.)
    expect(line.top + 2, `${width}: on the scores' bars`).toBeGreaterThanOrEqual(line.bars);
    expect(line.bottom, `${width}: over the board's strip`).toBeLessThanOrEqual(line.field + 1);
  }
  await end([4, 9]);
  await expect(page.locator('.rb[data-phase="end"]')).toBeVisible();
  await expect(text).toHaveText(/^Level \d$/);
});
