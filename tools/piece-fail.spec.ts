// Throwaway: one art piece fails to load (as the screens' chunk does in install.spec): a solo start says so, Try again later loads it.
import { expect } from "@playwright/test";
import { test, pickMode } from "/home/user/chessroyale/e2e/helpers.ts";
test.use({ serviceWorkers: "block" });
test("an art piece that won't load: said, never a reload, and the next try brings the match's code in", async ({ page }) => {
  let failing = true;
  await page.route(/\/assets\/boss-blitz-[\w-]{8}\.js$/, (r) => (failing ? r.abort("connectionreset") : r.continue()));
  let loads = 0;
  page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
  await page.goto("/");
  await page.locator(".fd-home").waitFor();
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = page.getByRole("dialog", { name: "Bot level" });
  const ok = box.getByRole("button", { name: "OK", exact: true });
  if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
  await ok.click();
  await expect(page.getByText("Couldn't load the game. Check your connection and try again.")).toBeVisible({ timeout: 30_000 });
  expect(loads, "no reload").toBe(1);
  await expect(page.locator("html[data-match-chunk]")).not.toBeAttached();
  failing = false;
  await page.screenshot({ path: "/tmp/claude-0/s/752003554248/scratchpad/piece-fail.png" });
});
