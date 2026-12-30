import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { asSignedIn, setCoins, tapInTown, test } from "../../e2e/helpers.ts";

/** MOCK-UP stills of the board keeper's page with the Mythic boards (Dec 30). */
const OUT = process.env.STILLS_OUT || "stills-out/mythic";
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const [id, use] of [
  ["phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ["computer", { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }],
] as const)
  test.describe(id, () => {
    test.use(use);
    test(`shop ${id}`, async ({ page }) => {
      await asSignedIn(page, `mythic-${id}`);
      await page.goto("/town?sky=day");
      const town = page.locator("canvas.town-canvas");
      await expect(town).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      await setCoins(page, 950);
      await page.reload();
      await expect(town).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const door = await tapInTown(page, "shop", "shop", page.getByRole("dialog", { name: "Shop", exact: true }), { glide: [0, 39] });
      await door.getByRole("button", { name: "Go in" }).click();
      const room = page.locator("canvas.town-shop-canvas");
      await expect(room).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const keeper = page.getByRole("dialog", { name: "Boards", exact: true });
      await expect(async () => {
        if (await keeper.isVisible()) return;
        const xy = await page.evaluate(() => (window as unknown as { __shopAt?: (k: string) => { x: number; y: number } | null }).__shopAt?.("keeper") ?? null);
        const cv = xy && (await room.boundingBox());
        expect(xy && cv).toBeTruthy();
        await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
        await expect(keeper).toBeVisible({ timeout: 10_000 });
      }).toPass({ timeout: 60_000 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/shop--${id}-list.png` });
      for (const b of ["fire-and-ice", "crown-jewels"]) {
        await keeper.locator(`.bk-row[data-board="${b}"] .bk-look`).click();
        await expect(keeper.locator(".bk-preview piece").first()).toBeVisible({ timeout: 20_000 });
        await page.waitForTimeout(4200);
        await page.screenshot({ path: `${OUT}/shop--${id}-preview-${b}.png` });
        if (id === "phone") await keeper.getByRole("button", { name: "Back" }).click();
      }
    });
  });
