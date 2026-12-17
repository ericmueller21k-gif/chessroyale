import { expect, type Page } from "@playwright/test";
import { FORGE_CRATE_ID, FORGE_LINES, QUESTS, TRACKERS, TRADE_LINES, etchingDef } from "@chessroyale/core";
import { asServerAdmin, bossAloneFromHome, giveItems, localSql, oneXpDay, pageAccountId, setCoins, submitMove, tapInTown, test } from "./helpers.ts";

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

test("the Item Forger (Dec 17, part 4): its 5th game pays it; home's \"Quest complete!\" sends you to the town shop; the Forge Crate opens straight to its item, which can't be traded", { tag: "@phone-only" }, async ({ browser, page }, testInfo) => {
  test.setTimeout(5 * 60_000);
  await oneXpDay(6, testInfo);
  await page.goto("/?nolanding");
  const me = await pageAccountId(page);
  await asServerAdmin(page, "ops");
  // 4 of 5 (the test switch), then a won Boss alone game counted as 12 minutes finishes it.
  await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xpgame=12&quests=item-forger:4,warm-up,regular");
  const names = async () => ((await (await page.request.get("/api/quests")).json()) as { quests: { name: string; progress: number }[] }).quests.map((q) => `${q.name} ${q.progress}`);
  await expect.poll(names, { timeout: 20_000 }).toEqual([`${QUESTS.forger.name} 4`, "Warm Up 0", "Regular 0"]);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  const toast = page.getByTestId("reward-box");
  await expect(toast).toContainText(`Quest done: ${QUESTS.forger.name} · +1 Forge · +1 Forge Crate`, { timeout: 30_000 });
  await toast.getByRole("button", { name: "▶ OK" }).click();
  // Paid once, stored: the forge (from the quest, its tier stored) and the Forge Crate.
  const [forge] = await localSql<{ tier: string; source: string }>(page, `SELECT tier, source FROM forges WHERE user_id = '${me}'`);
  expect(forge?.source).toBe("quest");
  expect(["silver", "gold", "platinum", "transcendent"]).toContain(forge?.tier);

  // Home: the pop-up says what you got and sends you to the blacksmith.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  const done = page.getByTestId("forger-done");
  await expect(done).toBeVisible({ timeout: 20_000 });
  for (const words of ["Quest complete!", `+${QUESTS.forger.xp} XP`, "A Forge", "A Forge Crate", "Take your Forge to the blacksmith in the town shop."]) await expect(done).toContainText(words);
  await done.getByRole("button", { name: "▶ Go there" }).click();
  await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-room", "shop", { timeout: 90_000 });
  const [seen] = await localSql<{ seen_at: number | null }>(page, `SELECT seen_at FROM forge_crates WHERE user_id = '${me}'`);
  expect(seen?.seen_at).not.toBeNull();

  // The Forge Crate under Ready to open: no spin, its one item straight on the reveal card, not tradeable.
  await page.goto("/shop?nolanding");
  await page.getByRole("tab", { name: "Crates", exact: true }).click();
  await page.locator(`.forge-crate-row[data-crate="${FORGE_CRATE_ID}"]`).click();
  const open = page.getByTestId("forge-crate-open");
  await expect(open.locator(".reveal-card")).toBeVisible({ timeout: 20_000 });
  await expect(open.locator(".not-tradeable")).toBeVisible();
  await expect(open.locator(".reveal-desc")).toHaveText("From your Forge Crate. You can forge it at the blacksmith.");
  const [copy] = await localSql<{ id: string; crate: string; no_trade: number }>(page, `SELECT id, crate, no_trade FROM items WHERE user_id = '${me}' AND crate = '${FORGE_CRATE_ID}'`);
  expect(copy?.no_trade).toBe(1);
  await open.getByRole("button", { name: "▶ Done" }).click();
  await expect(page.locator(`.forge-crate-row[data-crate="${FORGE_CRATE_ID}"]`)).toHaveCount(0);

  // A friend's trade refuses it.
  const ctx = await browser.newContext();
  const bo = await ctx.newPage();
  await bo.goto("/?nolanding");
  const boId = await pageAccountId(bo);
  await asServerAdmin(bo, "chat");
  await localSql(page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${me}', '${boId}', 1), ('${boId}', '${me}', 1)`);
  await localSql(page, `UPDATE sessions SET created_at = created_at - ${7 * 86_400_000} WHERE user_id IN ('${me}', '${boId}')`);
  const t = (await (await page.request.post("/api/trades", { data: { with: boId } })).json()) as { trade: { id: string; version: number } };
  const offer = await page.request.put(`/api/trades/${t.trade.id}`, { data: { version: t.trade.version, give: [copy!.id], get: [] } });
  expect(offer.status()).toBeGreaterThanOrEqual(400);
  expect(((await offer.json()) as { message: string }).message).toBe(TRADE_LINES.neverLine);
  await ctx.close();
});
