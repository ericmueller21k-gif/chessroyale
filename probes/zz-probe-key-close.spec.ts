import { expect } from "@playwright/test";
import { keyPrice } from "@chessroyale/core";
import { asSignedIn, setCoins, test } from "./helpers.ts";

// Delta probe (#1218 at 1dedf211): a close asked for while the buy is out (Escape), both answers lost, the coins' re-read lost too.
// The pop-up closes on the lost answer without its line; reopened, it has a new request id, so Buy is a second buy.
test("probe: close while the key buy is out, answers lost, reopen, Buy", async ({ page }) => {
  await asSignedIn(page, "closer");
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  const price = keyPrice();
  await setCoins(page, price * 3);
  await page.reload();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  const coins = page.locator(".shop-coins-buy");
  const pop = page.getByRole("dialog");
  const keyPill = page.locator('.shop-card[data-offer="key"] .shop-price');
  const keysHeld = async () => ((await (await page.request.get("/api/locker")).json()) as { keys: number }).keys;
  await expect(coins).toHaveAttribute("aria-label", `${price * 3} coins. Get coins`);
  const sent: string[] = [];
  let lose = 2;
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route("**/api/shop/key", async (route) => {
    sent.push((route.request().postDataJSON() as { request: string }).request);
    const answer = await route.fetch();
    if (lose === 2) await gate; // hold the first answer so Escape lands while the buy is out
    await (lose-- > 0 ? route.abort("failed") : route.fulfill({ response: answer }));
  });
  await page.route("**/api/me**", (route) => route.abort("failed"));
  const keys0 = await keysHeld();
  await keyPill.click();
  await pop.getByRole("button", { name: "Buy" }).click();
  await page.keyboard.press("Escape");
  release();
  await expect(pop).toHaveCount(0);
  console.log("PROBE after lost+close: keys", await keysHeld(), "coins label", await coins.getAttribute("aria-label"));
  await page.unroute("**/api/me**");
  await keyPill.click();
  console.log("PROBE reopened text:", await pop.textContent());
  await pop.getByRole("button", { name: "Buy" }).click();
  await expect(pop).toContainText("You bought a Crate Key.");
  console.log("PROBE sent ids:", sent.length, "distinct", new Set(sent).size, "keys", keys0, "->", await keysHeld(), "coins", await coins.getAttribute("aria-label"));
});
