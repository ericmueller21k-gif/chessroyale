// The Battle Tower with a party of four (you and three bots), by the clerk, from a signed-in account's page. Copied into scripts/screen-stills/ by setup.sh.
import { expect, type Page } from "@playwright/test";
import { localSql, tapInTown } from "../../e2e/helpers.ts";
export const party = async (page: Page) => {
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string)), email = "ops-admin-tower-party-desktop@e2e.test";
  await localSql(page, "UPDATE users SET email = NULL WHERE email = ?", email); await localSql(page, "UPDATE users SET email = ? WHERE id = ?", email, id); await page.request.get("/api/me"); await page.request.post("/api/locker/welcome/seen", { data: {} });
  await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas"), clerk = page.getByRole("dialog", { name: "Clerk", exact: true }); await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 }); await page.waitForTimeout(1500);
  await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), cv = await room.boundingBox(); expect(xy && cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 8000 }); }).toPass({ timeout: 40_000 });
  for (const n of [2, 3, 4]) { await clerk.getByRole("button", { name: "Add a bot" }).click(); await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 }); }
  const start = clerk.locator(".town-btn.primary:not(.tw-solo-go)").first(); await expect(start).toBeEnabled({ timeout: 20_000 }); await start.click();
};
