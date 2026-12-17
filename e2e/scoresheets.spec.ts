import { expect, type Page } from "@playwright/test";
import { FORGE_LINES, TRACKERS, etchingDef } from "@chessroyale/core";
import { asServerAdmin, giveItems, localSql, pageAccountId, setCoins, tapInTown, test } from "./helpers.ts";

/**
 * Scoresheets' screens (Dec 17; docs/areas/scoresheets.md): the walrus's Forge in the town shop, as an admin (TRACKERS.enabled is off until
 * launch: only admins forge). With nothing that can be forged, his Forge button is greyed in place with the reason. With a Mythic item and
 * coins: Forge buys one (the coins go), the sword's moment names its tier, the picker lights the crown and greys the Santa Hat with why,
 * the anvil plays, the etching is named, and the Locker's tile carries the mark and its card the Scoresheet.
 */

const room = (page: Page) => page.locator("canvas.town-shop-canvas");

/** Into the town shop's room (the town by day, its door's Go in), and a tap on the walrus until his card opens. */
async function walrusCard(page: Page) {
  await page.goto("/town?sky=day");
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const door = await tapInTown(page, "shop", "shop", page.getByRole("dialog", { name: "Shop", exact: true }), { glide: [0, 39] });
  await door.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const card = page.getByRole("dialog", { name: "Forge", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    const xy = await page.evaluate(() => (window as unknown as { __shopAt?: (k: string) => { x: number; y: number } | null }).__shopAt?.("aside") ?? null);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv, "the walrus on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

test("the walrus's Forge (Dec 17): greyed with why when nothing can be forged; bought, its sword, the item picked (a common one greyed with why), the anvil, the etching named, and the Locker's mark and Scoresheet", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto("/?nolanding");
  const me = await pageAccountId(page);
  await asServerAdmin(page, "ops");
  await setCoins(page, 1000);

  // Nothing of yours can be forged: the button stays in place, greyed, the reason under it.
  let card = await walrusCard(page);
  await expect(card.getByText(FORGE_LINES.block.tier)).toBeVisible();
  await expect(card.locator(".fg-odds li")).toHaveCount(4);
  await expect(card.getByTestId("forge-buy")).toBeDisabled();
  await expect(card.locator("#fg-buy-why")).toHaveText(FORGE_LINES.noForgeable);

  // A Mythic crown and a common Santa Hat: Forge buys one.
  const [crown] = await giveItems(page, [
    { def: "fire-ice-crown", color: "pearl" },
    { def: "santa-hat", color: "red" },
  ]);
  card = await walrusCard(page);
  const buy = card.getByTestId("forge-buy");
  await expect(buy).toBeEnabled();
  await expect(buy).toContainText(String(TRACKERS.forgePrice));
  await expect(card.locator("#fg-buy-why")).toHaveText("Your coins: 1,000");
  await buy.click();

  // The sword's moment: a tap jumps to its end, its tier named; then Pick an item.
  const sword = page.getByTestId("forge-sword");
  await expect(sword).toBeVisible();
  await sword.click();
  await expect(sword).toHaveAttribute("data-shown", "");
  await expect(page.getByTestId("forge-sword-name")).toHaveText(/^(SILVER|GOLD|PLATINUM|TRANSCENDENT) FORGE$/);
  const [wallet] = await localSql<{ coins: number }>(page, `SELECT coins FROM wallets WHERE user_id = '${me}'`);
  expect(wallet?.coins).toBe(1000 - TRACKERS.forgePrice);
  await page.getByTestId("forge-sword-next").click();

  // The picker: the crown lit, the Santa Hat greyed in place with why (and no admin copies).
  const layer = page.getByTestId("forge-layer");
  await expect(layer).toHaveAttribute("data-step", "pick");
  await expect(layer.getByTestId("forge-copy")).toHaveCount(2);
  const hat = layer.locator('[data-testid="forge-copy"]', { hasText: "Santa Hat" });
  await expect(hat).toBeDisabled();
  await expect(hat).toContainText("Can't be forged");
  await expect(layer.getByTestId("forge-go")).toBeDisabled();
  await layer.locator(`[data-item="${crown}"]`).click();
  await layer.getByTestId("forge-go").click();

  // The anvil, then the etching named on the reveal card; stored on the crown.
  await expect(page.getByTestId("forge-anvil")).toBeVisible();
  const reveal = page.getByTestId("forge-reveal");
  await expect(reveal).toBeVisible({ timeout: 10_000 });
  const [row] = await localSql<{ etching: string; tier: string; slot: number }>(page, `SELECT etching, tier, slot FROM etchings WHERE item_id = '${crown}'`);
  expect(row?.slot).toBe(1);
  const named = etchingDef(row!.etching)!.name;
  await expect(page.getByTestId("forge-reveal-name")).toContainText(named);
  await reveal.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);

  // The Locker: the crown's own tile with the corner mark; its card's Scoresheet names the etching, 1/3.
  await page.goto("/shop?scene=locker&nolanding");
  const tile = page.locator(".locker-cell", { has: page.locator(`[aria-label^="Fire & Ice Crown, Pearl"]`) });
  await expect(tile.getByTestId("etch-mark")).toBeVisible();
  await tile.locator(".locker-peek").click();
  const plate = page.getByTestId("etch-plate");
  await expect(plate).toContainText("1/3");
  await expect(plate.getByTestId("etch-row")).toContainText(named);
});
