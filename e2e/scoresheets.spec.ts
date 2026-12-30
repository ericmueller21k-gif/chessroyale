import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { expect, type Browser, type Page } from "@playwright/test";
import { FORGE_CRATE_ID, FORGE_LINES, QUESTS, TRACKERS, TRADE_LINES, XP_NONE_LINES, etchingDef, slotsUsed, centsForCoins, priceMoved } from "@chessroyale/core";
import { BOARD_SEL, asServerAdmin, bossAloneFromHome, giveItems, historyGo, localSql, named, oneXpDay, pageAccountId, setCoins, submitMove, tapInTown, test, watchFor } from "./helpers.ts";
import { demoProfile, routeProfile } from "./public-profile-data.ts";

/**
 * Etchings' screens (Dec 17, reworked Dec 30; docs/areas/scoresheets.md): the blacksmith walrus in the town shop, as an admin
 * (TRACKERS.enabled is off until launch: only admins etch). With nothing that can be etched, his button is greyed in place with the reason.
 * With a Mythic item and coins: it buys one (the coins go), the picker lights the crown and greys the Santa Hat with why, Later leaves it in
 * his window, he hammers the crown, the tier and the etching show together, Wear it wears it, and the Locker shows the etching.
 */

const room = (page: Page) => page.locator("canvas.town-shop-canvas");

/** Into the town shop's room (the town by day, its door's Go in), and a tap on the walrus until his card opens. */
async function walrusCard(page: Page) {
  await page.goto("/town?sky=day&coinsales");
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const door = await tapInTown(page, "shop", "shop", page.getByRole("dialog", { name: "Shop", exact: true }), { glide: [0, 39] });
  await door.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const card = page.getByRole("dialog", { name: "Blacksmith", exact: true });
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

/** Forges of a tier and the shut Forge Crate put straight in the database, as the Item Forger pays them. */
async function heldForge(page: Page, me: string, tier: string, crate = false) {
  const id = `f${Math.random().toString(36).slice(2).padEnd(17, "0").slice(0, 17)}`;
  await localSql(page, `INSERT INTO forges (id, user_id, tier, source, got_at) VALUES ('${id}', '${me}', '${tier}', 'quest', ${Date.now()})`);
  if (crate) await localSql(page, `INSERT INTO forge_crates (user_id, granted_at) VALUES ('${me}', ${Date.now()})`);
}

test("the blacksmith (Dec 17, Dec 30): greyed with why when nothing can be etched; bought, kept by Later, the item picked, an answer lost on the way, the tier and the etching shown together, Wear it, a full item's replace, and the Locker's mark and etchings", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto("/?nolanding");
  const me = await pageAccountId(page);
  await asServerAdmin(page, "ops");
  await setCoins(page, 1000);

  // Nothing of yours can be etched: the button stays in place, greyed, the reason under it; the terms are said before you pay.
  // (Not open to you yet, as every player's window until TRACKERS.enabled: the kinds he etches, never a count of "0".)
  // (An admin seeing the game as a player has the same account: admin-view.ts `playerView`, admin-tools.test.ts. The town's test hooks are off
  // for them, so this drops from the page's account what that does.)
  let shut = true;
  await page.route("**/api/me*", async (route) => {
    if (!shut) return route.fallback();
    const response = await route.fetch();
    const me = await response.json();
    delete me.locker?.scoresheets;
    await route.fulfill({ response, json: me });
  });
  let card = await walrusCard(page);
  await expect(card.locator("#fg-buy-why")).toHaveText(FORGE_LINES.off);
  await expect(card).not.toContainText("can be etched");
  await expect(card.locator(".fg-card-terms")).toContainText("For Legendary and Mythic items, riders and top-spin items.");
  shut = false;
  card = await walrusCard(page);
  for (const words of ["0 of your items can be etched.", "It counts online games while you wear it.", `You can't trade the item for ${TRACKERS.forgedTradeDays} days afterward.`]) await expect(card.getByText(words)).toBeVisible();
  await expect(card.locator(".fg-odds li")).toHaveCount(4);
  await expect(card.getByTestId("forge-buy")).toBeDisabled();
  await expect(card.locator("#fg-buy-why")).toHaveText(FORGE_LINES.noForgeable);

  // A Mythic crown and a common Santa Hat: the button buys one.
  const [crown] = await giveItems(page, [
    { def: "fire-ice-crown", color: "pearl" },
    { def: "santa-hat", color: "red" },
  ]);
  card = await walrusCard(page);
  const buy = card.getByTestId("forge-buy");
  await expect(buy).toBeEnabled();
  await expect(buy).toContainText(String(TRACKERS.forgePrice));
  await expect(card.locator("#fg-buy-why")).toHaveText("Your coins: 1,000");
  // (Another price at the server, Dec 23: nothing is charged, and the button shows it. The real server's is still the first one, so it
  // refuses that too, and the button follows it.)
  // (What the coins cost in dollars follows it too: shown by `?coinsales`, as coins aren't sold yet.)
  const now = TRACKERS.forgePrice + 50;
  const usd = (coins: number) => `$${(centsForCoins(coins) / 100).toFixed(2)}`;
  expect(usd(now)).not.toBe(usd(TRACKERS.forgePrice));
  const dollars = card.locator(".bo-rows div", { hasText: "To buy these coins" }).locator("dd");
  await expect(dollars).toHaveText(usd(TRACKERS.forgePrice));
  await page.route("**/api/shop/forge", (r) => r.fulfill({ status: 409, json: { message: priceMoved(now), price: now } }), { times: 1 });
  await buy.click();
  await expect(card.locator("#fg-buy-why")).toHaveText(priceMoved(now));
  await expect(buy).toContainText(String(now));
  await expect(dollars).toHaveText(usd(now));
  await buy.click();
  await expect(card.locator("#fg-buy-why")).toHaveText(priceMoved(TRACKERS.forgePrice));
  await expect(buy).toContainText(String(TRACKERS.forgePrice));
  await expect(dollars).toHaveText(usd(TRACKERS.forgePrice));
  await buy.click();

  // The picker, its tier not said yet: the crown lit, the Santa Hat greyed in place with why (and no admin copies).
  const layer = page.getByTestId("forge-layer");
  const title = layer.locator(".fg-title");
  await expect(layer).toHaveAttribute("data-step", "pick");
  await expect(title).toHaveText("New etching");
  const [wallet] = await localSql<{ coins: number }>(page, `SELECT coins FROM wallets WHERE user_id = '${me}'`);
  expect(wallet?.coins).toBe(1000 - TRACKERS.forgePrice);
  await expect(layer.getByTestId("forge-copy")).toHaveCount(2);
  const hat = layer.locator('[data-testid="forge-copy"]', { hasText: "Santa Hat" });
  await expect(hat).toBeDisabled();
  await expect(hat).toContainText("Can't be etched");
  await expect(layer.getByTestId("forge-go")).toBeDisabled();

  // Later: his window keeps it, by its tier, and Use goes on with it.
  await layer.getByRole("button", { name: "▶ Later" }).click();
  await expect(layer).toHaveCount(0);
  await expect(card.locator(".fg-mine li")).toHaveCount(1);
  await expect(card.locator(".fg-mine-name")).toHaveText(/^(Silver|Gold|Platinum|Transcendent) etching$/);
  await card.getByTestId("forge-use").click();
  await expect(title).toHaveText(/^(Silver|Gold|Platinum|Transcendent) etching$/);

  // The answer lost on its way back, twice (the app's own second try too): it says so, and the next tap shows the one etching it made.
  await page.route("**/api/locker/forge", async (r) => (await r.fetch(), await r.abort()), { times: 2 });
  await layer.locator(`[data-item="${crown}"]`).click();
  await layer.getByTestId("forge-go").click();
  await expect(layer.locator(".fg-say > span")).not.toBeEmpty({ timeout: 15_000 });
  await layer.getByTestId("forge-go").click();

  // The walrus hammers it, then the tier and the etching at once; stored on the crown. Wear it wears it.
  await expect(page.getByTestId("forge-anvil")).toBeVisible();
  const reveal = page.getByTestId("forge-reveal");
  await expect(reveal).toBeVisible({ timeout: 10_000 });
  const rows = await localSql<{ id: string; etching: string; tier: string; slot: number }>(page, `SELECT id, etching, tier, slot FROM etchings WHERE item_id = '${crown}'`);
  expect(rows.map((x) => x.slot)).toEqual([1]);
  const row = rows[0]!;
  await expect(page.getByTestId("forge-reveal-name")).toContainText(etchingDef(row.etching)!.name);
  const wear = reveal.getByTestId("forge-wear");
  await expect(wear).toHaveText(/Wear it/);
  await wear.click();
  await expect(wear).toHaveText(/Wearing it/);
  await expect(wear).toBeDisabled();
  await expect.poll(() => localSql<{ item_id: string }>(page, `SELECT item_id FROM equipped_items WHERE user_id = '${me}' AND slot = 'head'`)).toEqual([{ item_id: crown }]);
  await reveal.getByRole("button", { name: "▶ Done" }).click();
  await expect(layer).toHaveCount(0);

  // A full item: a Gold one goes in the place of the one you pick, named first with what's lost.
  await localSql(page, `DELETE FROM etchings WHERE item_id = '${crown}'`);
  for (const [slot, id] of [[1, "pawns"], [2, "knights"]] as const) await localSql(page, `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('e2e-${slot}-${crown}', '${crown}', '${id}', ${slot}, 'silver', 7, 0, 0, ${Date.now()})`);
  await heldForge(page, me, "gold");
  card = await walrusCard(page);
  await card.getByTestId("forge-use").click();
  await layer.locator(`[data-item="${crown}"]`).click();
  await layer.getByTestId("forge-go").click();
  await expect(layer).toHaveAttribute("data-step", "replace");
  await expect(layer).toContainText("The one you replace and its count are gone for good.");
  await expect(layer.getByTestId("forge-replace-go")).toBeDisabled();
  await layer.getByTestId("forge-replace-row").filter({ hasText: "Knights taken" }).click();
  // (A slow answer: nothing changes the item, goes back or closes meanwhile, and the reveal is of the item it etched.)
  let answer = () => {};
  const held = new Promise<void>((r) => (answer = r));
  await page.route("**/api/locker/forge", async (r) => (await held, await r.continue()), { times: 1 });
  await layer.getByTestId("forge-replace-go").click();
  await expect(layer.getByRole("button", { name: "▶ Back" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await historyGo(page, -1);
  await expect(layer).toHaveAttribute("data-step", "replace");
  answer();
  await expect(reveal).toBeVisible({ timeout: 10_000 });
  await expect(reveal.locator(".fg-reveal-item")).toHaveText(/Fire & Ice Crown/);
  await expect(reveal.locator(".fg-reveal-tier")).toHaveText("GOLD ETCHING");
  const now2 = await localSql<{ etching: string; tier: string; slot: number }>(page, `SELECT etching, tier, slot FROM etchings WHERE item_id = '${crown}' ORDER BY slot`);
  expect(now2.map((x) => [x.slot, x.tier])).toEqual([[1, "silver"], [2, "gold"]]);

  // The Locker: the crown's own tile with the corner mark; its card names both etchings and the slots they fill.
  await page.goto("/shop?scene=locker&nolanding");
  const tile = page.locator(".locker-cell", { has: page.locator(`[aria-label^="Fire & Ice Crown, Pearl"]`) });
  await expect(tile.getByTestId("etch-mark")).toBeVisible();
  await tile.locator(".locker-peek").click();
  const plate = page.getByTestId("etch-plate");
  await expect(plate).toContainText(`${slotsUsed(now2)}/${TRACKERS.slots}`);
  await expect(plate.getByTestId("etch-row")).toContainText(now2.map((x) => etchingDef(x.etching)!.name));
});

test("the Item Forger (Dec 17, part 4): its 5th game pays it; home's \"Quest complete!\" says what you got; the Forge Crate opens straight to its item, which can't be traded", { tag: "@phone-only" }, async ({ browser, page }, testInfo) => {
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
  await expect(toast).toContainText(`Quest done: ${QUESTS.forger.name} · +1 Etching · +1 Forge Crate`, { timeout: 30_000 });
  await toast.getByRole("button", { name: "▶ OK" }).click();
  // Paid once, stored: the forge (from the quest, its tier stored) and the Forge Crate.
  const [forge] = await localSql<{ tier: string; source: string }>(page, `SELECT tier, source FROM forges WHERE user_id = '${me}'`);
  expect(forge?.source).toBe("quest");
  expect(["silver", "gold", "platinum", "transcendent"]).toContain(forge?.tier);

  // Home: the pop-up says what you got and what to do, the crate first. Later: it's gone for good, and the crate waits in the Shop.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  const done = page.getByTestId("forger-done");
  await expect(done).toBeVisible({ timeout: 20_000 });
  for (const words of ["Quest complete!", `+${QUESTS.forger.xp} XP`, "An etching", "A Forge Crate", "Open the crate for an item you can etch.", "Take the item to the blacksmith in the town shop."]) await expect(done).toContainText(words);
  await done.getByRole("button", { name: "▶ Later" }).click();
  await expect(done).toHaveCount(0);
  await expect.poll(async () => (await localSql<{ seen_at: number | null }>(page, `SELECT seen_at FROM forge_crates WHERE user_id = '${me}'`))[0]?.seen_at ?? null).not.toBeNull();

  // The Forge Crate under Ready to open: no spin, its one item straight on the reveal card, not tradeable.
  await page.goto("/shop?nolanding");
  await page.getByRole("tab", { name: "Crates", exact: true }).click();
  // (An item newer than the open page first, an update while it's open: it says so, and Reload brings its card back by itself.)
  await page.route("**/api/locker/open", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await page.evaluate((def) => sessionStorage.setItem("real", def), body.item.def as string);
    await route.fulfill({ response, json: { ...body, item: { ...body.item, def: "newer-than-this-page" } } });
  }, { times: 1 });
  await page.locator(`.forge-crate-row[data-crate="${FORGE_CRATE_ID}"]`).click();
  const open = page.getByTestId("forge-crate-open");
  await expect(open.locator("xpath=..").locator(".cox-status.error")).toHaveText("Reload to see your new item.", { timeout: 15_000 });
  await page.evaluate(() => localStorage.setItem("hunchess-crate-unseen", localStorage.getItem("hunchess-crate-unseen")!.replace("newer-than-this-page", sessionStorage.getItem("real")!)));
  await open.getByRole("button", { name: "▶ Reload", exact: true }).click();
  await expect(open.locator(".reveal-card")).toBeVisible({ timeout: 20_000 });
  await expect(open.locator(".not-tradeable")).toBeVisible();
  await expect(open.locator(".reveal-desc")).toHaveText("From your Forge Crate. The blacksmith in the town shop can etch it.");
  const [copy] = await localSql<{ id: string; crate: string; no_trade: number }>(page, `SELECT id, crate, no_trade FROM items WHERE user_id = '${me}' AND crate = '${FORGE_CRATE_ID}'`);
  expect(copy?.no_trade).toBe(1);
  await expect(open.getByRole("button", { name: "▶ To the blacksmith" })).toBeVisible();
  await open.getByRole("button", { name: "▶ Done" }).click();
  await expect(page.locator(`.forge-crate-row[data-crate="${FORGE_CRATE_ID}"]`)).toHaveCount(0);

  // A friend's trade refuses it.
  const ctx = await browser.newContext();
  const bo = await ctx.newPage();
  await bo.goto("/?nolanding");
  const boId = await pageAccountId(bo);
  await asServerAdmin(bo, "chat");
  await localSql(page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${me}', '${boId}', 1), ('${boId}', '${me}', 1)`);
  // (Both accounts and their devices old enough to trade, with trading open or not: trades.ts tradeHold.)
  const week = 8 * 86_400_000;
  await localSql(page, `UPDATE sessions SET created_at = created_at - ${week} WHERE user_id IN ('${me}', '${boId}'); UPDATE users SET created_at = created_at - ${week} WHERE id IN ('${me}', '${boId}')`);
  const t = (await (await page.request.post("/api/trades", { data: { with: boId } })).json()) as { trade: { id: string; version: number } };
  const offer = await page.request.put(`/api/trades/${t.trade.id}`, { data: { version: t.trade.version, give: [copy!.id], get: [] } });
  expect(offer.status()).toBeGreaterThanOrEqual(400);
  expect(((await offer.json()) as { message: string }).message).toBe(TRADE_LINES.neverLine);
  await ctx.close();
});

test("the picker (Dec 30): an etch under way keeps its item and its reveal; many items scroll by finger and wheel, and nothing under them; Back is Later, never \"Leave Chess Town?\"", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto("/?nolanding");
  const me = await pageAccountId(page);
  await asServerAdmin(page, "ops");
  await heldForge(page, me, "gold");
  await heldForge(page, me, "gold");
  const ids = await giveItems(page, [...Array.from({ length: 59 }, () => ({ def: "pirate-hat", color: "red" })), { def: "fire-ice-crown", color: "pearl" }]);
  const crown = ids.at(-1)!;
  const card = await walrusCard(page);
  await card.getByTestId("forge-use").first().click();
  const layer = page.getByTestId("forge-layer");
  await expect(layer.getByTestId("forge-copy")).toHaveCount(60);

  // The list scrolls to its last item; the page under it stays, at the list's end too.
  const body = layer.locator(".fg-body");
  const at = () => body.evaluate((el) => el.scrollTop);
  const end = () => body.evaluate((el) => el.scrollHeight - el.clientHeight);
  const box = (await body.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.75];
  if (test.info().project.use.hasTouch) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", ty?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: ty === undefined ? [] : [{ x, y: ty }] });
    await expect(async () => {
      await touch("touchStart", y);
      for (let i = 1; i <= 12; i++) await touch("touchMove", y - (i * box.height) / 24);
      await touch("touchEnd");
      expect(await at()).toBeGreaterThan(80);
    }).toPass({ timeout: 15_000 });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 300);
    await expect.poll(at).toBeGreaterThan(200);
    await page.mouse.wheel(0, 20_000);
    await expect.poll(async () => (await end()) - (await at())).toBeLessThan(2);
    await page.mouse.wheel(0, 2000);
  }
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);

  // The back gesture is Later: his window is still there under it, and nothing asks to leave the town.
  await historyGo(page, -1);
  await expect(layer).toHaveCount(0);
  await expect(card).toBeVisible();
  await expect(page.getByRole("alertdialog", { name: "Leave Chess Town?" })).toHaveCount(0);

  // A slow answer: tapping another item, Later, Escape and Back do nothing, and the reveal is the crown's, which Wear it wears.
  await card.getByTestId("forge-use").first().click();
  await layer.locator(`[data-item="${crown}"]`).click();
  let answer = () => {};
  const held = new Promise<void>((r) => (answer = r));
  await page.route("**/api/locker/forge", async (r) => (await held, await r.continue()), { times: 1 });
  await layer.getByTestId("forge-go").click();
  const other = (await layer.locator(`[data-item="${ids[0]}"]`).boundingBox())!;
  await page.mouse.click(other.x + other.width / 2, other.y + other.height / 2);
  await expect(layer.getByRole("button", { name: "▶ Later" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await historyGo(page, -1);
  await expect(layer).toHaveAttribute("data-step", "pick");
  answer();
  const reveal = page.getByTestId("forge-reveal");
  await expect(reveal).toBeVisible({ timeout: 15_000 });
  await expect(reveal.locator(".fg-reveal-item")).toHaveText(/Fire & Ice Crown/);
  await reveal.getByTestId("forge-wear").click();
  await expect.poll(() => localSql<{ item_id: string }>(page, `SELECT item_id FROM equipped_items WHERE user_id = '${me}' AND slot = 'head'`)).toEqual([{ item_id: crown }]);
  await historyGo(page, -1);
  await expect(layer).toHaveCount(0);
  await expect(page.getByRole("alertdialog", { name: "Leave Chess Town?" })).toHaveCount(0);
  // Then his window, as every window (Dec 30); with nothing open, Back asks to leave the town.
  await historyGo(page, -1);
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("alertdialog", { name: "Leave Chess Town?" })).toHaveCount(0);
  await historyGo(page, -1);
  await expect(page.getByRole("alertdialog", { name: "Leave Chess Town?" })).toBeVisible();
});

test("the first etching (Dec 30): \"Quest complete!\" opens the crate on home, its card leads on to the blacksmith with his window open; and with the crate still shut, his empty picker says why and opens it there", { tag: "@phone-only" }, async ({ browser, page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto("/?nolanding");
  await asServerAdmin(page, "ops");
  await heldForge(page, await pageAccountId(page), "gold", true);
  await page.goto("/?nolanding");
  const done = page.getByTestId("forger-done");
  await expect(done).toBeVisible({ timeout: 20_000 });
  // (The answer lost: OK brings "Quest complete!" back, and Try again shows the one item the crate gave.)
  const me = await pageAccountId(page);
  const seen = () => localSql<{ seen: number; items: number }>(page, `SELECT seen_at IS NOT NULL AS seen, (SELECT COUNT(*) FROM items WHERE user_id = '${me}') AS items FROM forge_crates WHERE user_id = '${me}'`);
  let answer = () => {};
  const held = new Promise<void>((r) => (answer = r));
  let asked = 0;
  await page.route("**/api/locker/open", async (r) => (await r.fetch(), ++asked === 2 && (await held), await r.abort()), { times: 3 });
  const open = page.getByTestId("forge-crate-open");
  await done.getByRole("button", { name: "▶ Open the crate" }).click();
  await open.getByRole("button", { name: "▶ OK" }).click({ timeout: 20_000 });
  await expect(done).toBeVisible();
  // (Back: nothing while its item is on the way, then what OK does, never the page before home.)
  await done.getByRole("button", { name: "▶ Open the crate" }).click();
  await expect.poll(() => asked).toBe(2);
  await historyGo(page, -1);
  await page.waitForTimeout(300);
  await expect(open).toBeVisible();
  answer();
  await expect(open.getByRole("button", { name: "▶ OK" })).toBeVisible({ timeout: 20_000 });
  await historyGo(page, -1);
  await expect(open).toHaveCount(0);
  await expect(done).toBeVisible();
  await done.getByRole("button", { name: "▶ Open the crate" }).click();
  const again = open.getByRole("button", { name: "▶ Try again" });
  await expect(again).toBeVisible({ timeout: 20_000 });
  expect(await seen()).toEqual([{ seen: 0, items: 1 }]);
  await again.click();
  await expect(open.locator(".reveal-card")).toBeVisible({ timeout: 20_000 });
  await expect.poll(seen).toEqual([{ seen: 1, items: 1 }]);
  await open.getByRole("button", { name: "▶ To the blacksmith" }).click();
  // (No tap in the town or the room: you walk in and up to him, and his window opens by itself.)
  await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-room", "shop", { timeout: 90_000 });
  const card = page.getByRole("dialog", { name: "Blacksmith", exact: true });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByTestId("forge-use").click();
  await expect(page.locator('[data-testid="forge-copy"]:enabled')).toHaveCount(1);

  // Another new player goes to him first, the crate still shut.
  const bo = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await bo.goto("/?nolanding");
  await asServerAdmin(bo, "chat");
  const boId = await pageAccountId(bo);
  await heldForge(bo, boId, "silver", true);
  await (await walrusCard(bo)).getByTestId("forge-use").click();
  await expect(bo.getByTestId("forge-none")).toContainText("You don't have an item to etch yet.");
  await expect(bo.getByTestId("forge-none")).toContainText("Your Forge Crate has one inside.");
  await bo.getByTestId("forge-open-crate").click();
  await bo.getByTestId("forge-crate-open").getByRole("button", { name: "▶ Done" }).click({ timeout: 20_000 });
  await expect(bo.getByTestId("forge-copy")).toHaveCount(1);
  await expect(bo.getByTestId("forge-copy")).toBeEnabled();
  // (Opened here, so home has no "Quest complete!" left to say.)
  await expect.poll(() => localSql(bo, `SELECT seen_at IS NOT NULL AS seen FROM forge_crates WHERE user_id = '${boId}'`)).toEqual([{ seen: 1 }]);
  await bo.context().close();
});

/** A player in a context of their own, on home. */
async function player(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  return page;
}

/** A move by two taps on the board, from this page's side. */
async function tapMove(page: Page, uci: string) {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  const white = (await page.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w";
  const at = (sq: string) => {
    const [f, r] = [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
    return { x: box.x + (((white ? f : 7 - f) + 0.5) * box.width) / 8, y: box.y + (((white ? 7 - r : r) + 0.5) * box.height) / 8 };
  };
  for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) await page.mouse.click(at(sq).x, at(sq).y);
}

test("an etching's name is whole (Dec 24) in the end page's window and on an item's card: never under 11 px, in at most two rows, and its row is as tall as before; every etching shows in games since Dec 30, so none is marked \"In game\"", async ({ page }) => {
  const sizes = test.info().project.name === "desktop" ? [[900, 700], [1366, 768]] : [[320, 568], [360, 640], [390, 844]];
  for (const [width, height] of sizes as [number, number][])
    for (const scene of ["scoresheet-end-open", "scoresheet-card"]) {
      const at = `${scene} at ${width} × ${height}`;
      await page.setViewportSize({ width, height });
      await page.goto(`/?scene=${scene}`);
      await expect(page.getByTestId("etch-row").first(), at).toBeVisible({ timeout: 20_000 });
      await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(r))));
      const rows = await page.locator(".ss-row:not(.ss-row-grand)").evaluateAll((all) =>
        all.map((row) => {
          const name = row.querySelector<HTMLElement>(".ss-row-name")!;
          const words = document.createRange();
          words.selectNodeContents(name);
          const [w, box] = [words.getBoundingClientRect(), name.getBoundingClientRect()];
          return { name: name.textContent, past: Math.max(w.right - box.right, w.bottom - box.bottom - 2), px: parseFloat(getComputedStyle(name).fontSize), tall: (row as HTMLElement).offsetHeight };
        }),
      );
      expect(rows.length, at).toBeGreaterThan(2);
      await expect(page.getByText("In game", { exact: true }), at).toHaveCount(0);
      for (const r of rows) {
        expect(r.past, `${at}: "${r.name}" whole`).toBeLessThanOrEqual(0.5);
        expect(r.px, `${at}: "${r.name}"`).toBeGreaterThanOrEqual(11);
        expect(r.tall, `${at}: "${r.name}"'s row`).toBeLessThanOrEqual(22);
      }
    }
});

test("a 1 v 1 (part 3, Dec 17; Dec 30): each etching, forged too, pops once by its player's clock for both players, then only as it passes a round number; a tap on their pawn shows every etching, and a tap on the board or a move closes it", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  // Ann (an admin: scoresheets are off for others until launch) wears a crown with its crate's Pieces taken, 98 so far, and a
  // forged Pawns taken, 7. Bo wears none.
  const ann = await player(browser, "Ann Etch");
  const bo = await player(browser, "Bo Etch");
  await asServerAdmin(ann, "ops");
  const me = await pageAccountId(ann);
  const [crown] = await giveItems(ann, [{ def: "fire-ice-crown", color: "pearl" }]);
  await localSql(ann, `INSERT INTO equipped_items (user_id, slot, item_id) VALUES ('${me}', 'head', '${crown}')`);
  await localSql(ann, `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('e2e-etch-${crown}', '${crown}', 'pieces', 0, 'gold', 98, 0, 0, ${Date.now()}), ('e2e-forged-${crown}', '${crown}', 'pawns', 1, 'silver', 7, 0, 0, ${Date.now()})`);

  const pool = `ss${Math.random().toString(36).slice(2, 9)}`;
  await ann.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(ann.locator(".dv-search")).toContainText("Finding opponent…");
  await bo.goto(`/1v1?nolanding&debug&pool=${pool}`);
  for (const p of [ann, bo]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 45_000 });
  const annWhite = (await ann.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w";
  const [white, black] = annWhite ? [ann, bo] : [bo, ann];
  // (Ann's strip on each screen: her own at the foot, the top one on Bo's. A pop shows for TRACKERS.popMs: watched for from before the
  // move, so a slow runner never misses one by looking a beat late.)
  const annStrip = (p: Page) => p.locator(p === ann ? ".dv-strip.dv-you" : ".dv-strip.dv-them");
  const popIn = (p: Page, whose: "ann" | "bo", label?: string) =>
    `${(p === ann) === (whose === "ann") ? ".dv-strip.dv-you" : ".dv-strip.dv-them"} [data-testid="etch-pop"]${label ? `[aria-label="${label}"]` : ""}`;
  const sounds = (p: Page) => p.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((x) => x.startsWith("etchPop:")).length);
  const play = async (p: Page, uci: string, n: number) => {
    await tapMove(p, uci);
    for (const q of [ann, bo]) await expect.poll(() => q.evaluate(() => (window as unknown as { duel?: { snapshot(): { moves: string[] } } }).duel?.snapshot().moves.length ?? 0)).toBe(n);
  };
  await play(white, "e2e4", 1);
  await play(black, "d7d5", 2);
  // Ann's first capture, a pawn: "PIECES TAKEN 99", then her forged "PAWNS TAKEN 8", in her strip, on both screens; nothing in Bo's. The soft
  // sound is on her side only.
  for (const p of [ann, bo]) await p.evaluate(() => ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  const first = await Promise.all([ann, bo].map((p) => watchFor(p, { hers: { selector: popIn(p, "ann", "PIECES TAKEN 99") }, forged: { selector: popIn(p, "ann", "PAWNS TAKEN 8") }, his: { selector: popIn(p, "bo") } })));
  if (annWhite) await play(ann, "e4d5", 3);
  else {
    await play(white, "a2a3", 3);
    await play(ann, "d5e4", 4);
  }
  for (const w of first) await expect.poll(() => w.seen(), { message: "Ann's pops, in her strip only", timeout: 10_000 }).toEqual({ hers: true, forged: true, his: false });
  expect(await Promise.all([ann, bo].map(sounds)), "the pops' sound: Ann's two, none on Bo's side").toEqual([2, 0]);

  // Ann's next capture takes her Pieces taken to 100, a round number, which pops (in gold) on both screens; her Pawns taken had its pop. Bo
  // turning Focus mode on (stored on his device) changes nothing here: it's the next game's (the test after this one).
  await bo.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  // (The first pop gone from both screens first, then watched for again.)
  for (const p of [ann, bo]) await expect(p.getByTestId("etch-pop")).toHaveCount(0, { timeout: 10_000 });
  const [onAnn, onBo] = await Promise.all([ann, bo].map((p) => watchFor(p, { pop: { selector: `${popIn(p, "ann", "PIECES TAKEN 100")}.ss-round` }, again: { selector: popIn(p, "ann", "PAWNS TAKEN 9") } })));
  if (annWhite) {
    await play(black, "d8d5", 4);
    await play(ann, "b1c3", 5);
    await play(black, "a7a6", 6);
    await play(ann, "c3d5", 7);
  } else {
    await play(white, "d2d3", 5);
    await play(ann, "e4d3", 6);
  }
  for (const w of [onAnn!, onBo!]) await expect.poll(async () => (await w.seen()).pop).toBe(true);
  // (Its whole time, so one after it would show: none.)
  for (const p of [ann, bo]) await expect(p.getByTestId("etch-pop")).toHaveCount(0, { timeout: 10_000 });
  for (const w of [onAnn!, onBo!]) expect(await w.seen()).toEqual({ pop: true, again: false });

  // Bo taps Ann's pawn: her crown and both its etchings with their counts now (as Black she took a second pawn).
  await annStrip(bo).getByTestId("etch-pawn").click();
  const card = bo.getByTestId("etch-tap");
  await expect(card).toContainText("Fire & Ice Crown");
  await expect(card.getByTestId("etch-row")).toHaveText([/Pieces taken\s*100$/, annWhite ? /Pawns taken\s*8$/ : /Pawns taken\s*9$/]);
  // Any tap closes it, and the same tap still counts (Dec 30; it did nothing else before): Bo's move by two taps with the card open is played.
  // Open again (its own pawn's tap opens and closes it), Ann's move closes it.
  await play(bo, annWhite ? "a6a5" : "h2h3", annWhite ? 8 : 7);
  await expect(card).toHaveCount(0);
  const pawn = annStrip(bo).getByTestId("etch-pawn");
  await pawn.click();
  await expect(card).toBeVisible();
  await pawn.click();
  await expect(card).toHaveCount(0);
  await pawn.click();
  await expect(card).toBeVisible();
  await play(ann, annWhite ? "h2h3" : "h7h6", annWhite ? 9 : 8);
  await expect(card).toHaveCount(0);
  // Back closes it too, and the game stays (Dec 30).
  await pawn.click();
  await expect(card).toBeVisible();
  await historyGo(bo, -1);
  await expect(card).toHaveCount(0);
  await expect(bo.locator(`.board-area ${BOARD_SEL.squares}`)).toBeVisible();
  // Her profile from her name, over the game, and her etchings on it: Back closes one at a time, and the game is there under them.
  await annStrip(bo).locator(".dv-name").click();
  const herHat = bo.locator(".pp-tile").filter({ has: bo.getByTestId("etch-mark") });
  await herHat.click({ timeout: 20_000 });
  const herEtchings = bo.getByRole("dialog", { name: "Equipped cosmetics" });
  await expect(herEtchings.getByTestId("etch-row")).toHaveCount(2);
  await historyGo(bo, -1);
  await expect(herEtchings).toHaveCount(0);
  await expect(herHat).toBeVisible();
  await historyGo(bo, -1);
  await expect(herHat).toHaveCount(0);
  await expect(bo.locator(`.board-area ${BOARD_SEL.squares}`)).toBeVisible();
  // (Bo wears none: his pawn is a picture, as before.)
  await expect(bo.locator(".dv-strip.dv-you").getByTestId("etch-pawn")).toHaveCount(0);

  // Bo resigns: Ann's win is too short for XP, and her etchings counted, so her end page still has their line.
  await bo.getByRole("button", { name: "Match options" }).click();
  await bo.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign/ }).click();
  await bo.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
  await expect(ann.getByTestId("scoresheets-line")).toHaveText(/^Pieces taken: you reached 100!/, { timeout: 30_000 });
  await expect(ann.getByText(XP_NONE_LINES.short).first()).toBeVisible();
  // Its window has each count with what the server recorded for this game; Back closes the window, and the page stays (Dec 30).
  await ann.getByTestId("scoresheets-line").click();
  await expect(ann.getByTestId("scoresheets-popup").getByTestId("etch-row")).toHaveText([/Pieces taken\s*100\s*\+2$/, annWhite ? /Pawns taken\s*8\s*\+1$/ : /Pawns taken\s*9\s*\+2$/]);
  await historyGo(ann, -1);
  await expect(ann.getByTestId("scoresheets-popup")).toHaveCount(0);
  await expect(ann.getByTestId("scoresheets-line")).toBeVisible();

  // The end page's line (Dec 23; since Dec 30 the game's best count): readable on the quest box's cream, in light and in dark (almost white on it before).
  for (const theme of ["light", "dark"]) {
    await bo.goto(`/?scene=scoresheet-end&theme=${theme}`);
    const line = bo.getByTestId("scoresheets-line");
    await expect(line).toBeVisible({ timeout: 20_000 });
    await expect(line).toHaveText("Pawns taken 2,087+3›");
    const contrast = await line.evaluate((e) => {
      const lum = (c: string) => {
        const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => (Number(v) / 255 <= 0.03928 ? Number(v) / 255 / 12.92 : ((Number(v) / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const [a, b] = [lum(getComputedStyle(e).color), lum(getComputedStyle(e.closest(".es-quests")!, "::before").backgroundColor)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(contrast, `its contrast in ${theme}`).toBeGreaterThan(4.5);
  }
});

test("a game in Focus mode (Dec 30): no pop, no sound of one and no card on its player's screen, while the other's shows them; its moves still count, and the end page says so; the card switched between two players closes with one Back", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Focus");
  const bo = await player(browser, "Bo Normal");
  for (const [p, admin, etching] of [[ann, "ops", "pieces"], [bo, "chat", "wins"]] as const) {
    await asServerAdmin(p, admin);
    const [crown] = await giveItems(p, [{ def: "fire-ice-crown", color: "pearl" }]);
    await localSql(p, `INSERT INTO equipped_items (user_id, slot, item_id) VALUES ('${await pageAccountId(p)}', 'head', '${crown}')`);
    await localSql(p, `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('e2e-focus-${crown}', '${crown}', '${etching}', 0, 'gold', 40, 0, 0, ${Date.now()})`);
  }
  await ann.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  const pool = `sf${Math.random().toString(36).slice(2, 9)}`;
  await ann.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(ann.locator(".dv-search")).toContainText("Finding opponent…");
  await bo.goto(`/1v1?nolanding&debug&pool=${pool}`);
  for (const p of [ann, bo]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 45_000 });
  await ann.evaluate(() => ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  const onAnn = await watchFor(ann, { pop: { selector: ".ss-ping" }, pawn: { selector: ".dv-strip-pawn" }, card: { selector: ".ss-tap" } });
  const onBo = await watchFor(bo, { pop: { selector: '.dv-strip.dv-them [data-testid="etch-pop"][aria-label="PIECES TAKEN 41"]' } });
  const annWhite = (await ann.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w";
  const line: [Page, string][] = annWhite ? [[ann, "e2e4"], [bo, "d7d5"], [ann, "e4d5"]] : [[bo, "e2e4"], [ann, "d7d5"], [bo, "a2a3"], [ann, "d5e4"]];
  for (const [i, [p, uci]] of line.entries()) {
    await tapMove(p, uci);
    for (const q of [ann, bo]) await expect.poll(() => q.evaluate(() => (window as unknown as { duel?: { snapshot(): { moves: string[] } } }).duel?.snapshot().moves.length ?? 0)).toBe(i + 1);
  }
  await expect.poll(async () => (await onBo.seen()).pop).toBe(true);
  // (Where her pawn would be tapped: nothing there to open. Bo's screen opens her card.)
  const strip = (await ann.locator(".dv-strip.dv-you").boundingBox())!;
  await ann.mouse.click(strip.x + 14, strip.y + strip.height / 2);
  await bo.locator(".dv-strip.dv-them").getByTestId("etch-pawn").click();
  await expect(bo.getByTestId("etch-tap")).toContainText("Pieces taken");
  // Switched to his own and back to hers, it has one back step: one Back closes it, and the game is on the step it opened from.
  await bo.locator(".dv-strip.dv-you").getByTestId("etch-pawn").click();
  await expect(bo.getByTestId("etch-tap")).toContainText("Wins");
  await bo.locator(".dv-strip.dv-them").getByTestId("etch-pawn").click();
  await expect(bo.getByTestId("etch-tap")).toContainText("Pieces taken");
  await historyGo(bo, -1);
  await expect(bo.getByTestId("etch-tap")).toHaveCount(0);
  await expect(bo.locator(".dv-strip.dv-them").getByTestId("etch-pawn")).toBeVisible();
  expect(await bo.evaluate(() => !!(history.state as { pageLayer?: boolean } | null)?.pageLayer), "a back step left behind").toBe(false);
  await expect(bo.getByTestId("etch-pop")).toHaveCount(0, { timeout: 10_000 });
  expect(await onAnn.seen()).toEqual({ pop: false, pawn: false, card: false });
  expect(await ann.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((x) => x.startsWith("etchPop")))).toEqual([]);

  await bo.getByRole("button", { name: "Match options" }).click();
  await bo.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign/ }).click();
  await bo.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
  await expect(ann.getByTestId("scoresheets-line")).toHaveText("Pieces taken 41+1›", { timeout: 30_000 });
});

/** The pieces taken have their room by the clock since Dec 30: the pop uses its empty part, and lies over pieces only with no other room. */
test("a pop never covers a name, its flag or the clock, at every key size: short names and 16 letters, one piece taken and all 15", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  await Promise.all(
    KEY_SIZES.map(async (size) => {
      const page = await (await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile })).newPage();
      for (const q of ["", "&long&flag", "&all", "&long&flag&all"]) {
        await page.goto(`/?scene=duel-etch-pop${q}`);
        await expect(page.getByTestId("etch-pop")).toHaveCount(2, { timeout: 60_000 });
        const strips = await page.evaluate(() =>
          [...document.querySelectorAll(".dv-strip")].map((s) => {
            const of = (q: string) => [...s.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
            const pop = of(".ss-ping")[0]!;
            return {
              short: !!s.querySelector(".ss-ping.short"),
              name: pop.left - Math.max(...of(".dv-name, .dv-flag").map((r) => r.right)),
              clock: of(".dv-clock")[0]!.left - pop.right,
              pieces: Math.min(...of(".cap-pc").map((r) => r.left)) - pop.right,
            };
          }),
        );
        for (const s of strips) {
          const at = `${size.name}${q}: ${JSON.stringify(s)}`;
          expect(s.name, `clear of the name, ${at}`).toBeGreaterThanOrEqual(0);
          expect(s.clock, `clear of the clock, ${at}`).toBeGreaterThanOrEqual(0);
          if (s.pieces >= 0) continue;
          expect(s.short, `over pieces only in its short form, ${at}`).toBe(true);
          expect(q, `over pieces only with all of them taken, ${at}`).toContain("&all");
        }
        // (The rank too: with no other room it fades out for the pop.)
        await expect.poll(() => wordsCovered(page), { message: `${size.name}${q}` }).toEqual([]);
      }
      await page.context().close();
    }),
  );
});

// (Dec 24: the window opened inside the quest box's own layer, so the end page's board, its gear and Download PGN drew over it.)
test("the end page's Item etchings window is over everything on the page, on a phone and an upright tablet", async ({ page }) => {
  for (const [width, height] of [[390, 844], [768, 1024]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=scoresheet-end");
    await page.getByTestId("scoresheets-line").click({ timeout: 20_000 });
    const pop = page.getByTestId("scoresheets-popup");
    await expect(pop).toBeVisible();
    // What's on top at the window's own points, and at the board's and the gear's middles: the window or its dim, never the page.
    const under = await pop.evaluate((d) => {
      const back = d.parentElement!;
      const r = d.getBoundingClientRect();
      const points = [0.1, 0.5, 0.9].flatMap((x) => [0.05, 0.5, 0.95].map((y) => [r.x + r.width * x, r.y + r.height * y] as const));
      for (const e of document.querySelectorAll(".board-area, .es-gear, .mm-btn")) {
        const b = e.getBoundingClientRect();
        if (b.width && b.y < innerHeight) points.push([b.x + b.width / 2, Math.min(b.y + b.height / 2, innerHeight - 2)]);
      }
      return points.filter(([x, y]) => !back.contains(document.elementFromPoint(x, y))).map(([x, y]) => `${Math.round(x)},${Math.round(y)}: ${document.elementFromPoint(x, y)?.className}`);
    });
    expect(under, `${width} x ${height}`).toEqual([]);
    await pop.getByRole("button", { name: "Close" }).click();
    await expect(pop).toHaveCount(0);
  }
});

test("every slot full of etchings (Dec 30): the tapped pawn's card is whole on the smallest phone, nothing in it scrolls or is cut", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/?scene=duel-etch-tap-full");
  const card = page.getByTestId("etch-tap");
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.getByTestId("etch-row")).toHaveCount(16);
  const m = await card.evaluate((c) => {
    const r = c.getBoundingClientRect();
    return { in: r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, scroll: c.scrollHeight - c.clientHeight, cut: [...c.querySelectorAll<HTMLElement>(".ss-row-name, .ss-grand-counts")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), small: [...c.querySelectorAll(".ss-grand-counts *, .ss-row-name, .ss-row-count, strong")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 11).length };
  });
  expect(m).toEqual({ in: true, scroll: 0, cut: [], small: 0 });
});

test("the tapped pawn's card (Dec 30): switched between the players it's whole both ways; a double tap on it, or a tap beside it, never moves the piece picked up before it opened, and a premove waiting stays", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const card = page.getByTestId("etch-tap");
  const pawn = (side: "you" | "them") => page.locator(`.dv-strip.dv-${side}`).getByTestId("etch-pawn");
  // (Each scene opens with their card up: closed first.)
  const scene = async (id: string) => {
    await page.goto(`/?scene=${id}`);
    await expect(card).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
  };
  const open = async (side: "you" | "them") => {
    await pawn(side).tap();
    await expect(card).toHaveAttribute("aria-label", side === "them" ? /Knightowl/ : /^(?!.*Knightowl)/);
    return card.evaluate((c) => ((r) => ({ top: r.top, whole: r.top >= 0 && r.bottom <= innerHeight }))(c.getBoundingClientRect()));
  };
  // Every slot of theirs full, your card open: theirs in its place would be cut off at the foot.
  await scene("duel-etch-tap-full");
  await open("you");
  expect((await open("them")).whole).toBe(true);
  // One item each: switched both ways, each card is by its own player's strip, where it opens by itself.
  await scene("duel-etch-tap");
  const theirs = await open("them");
  const yours = await open("you");
  expect(theirs.top).toBeLessThan(yours.top);
  expect(await open("them")).toEqual(theirs);
  expect(await open("you")).toEqual(yours);
  // (Closed by a tap on the pawn, not on itself: the board takes the taps right after, below, where the card was too.)
  // (Your own card is open: where it is over the board. It's their turn here, so a move made is a premove, and its squares show it.)
  const over = (await card.boundingBox())!;
  await pawn("you").tap();
  await expect(card).toHaveCount(0);
  const board = (await page.locator(BOARD_SEL.squares).boundingBox())!;
  const middles = (sel: string) => page.locator(`${BOARD_SEL.square}${sel}`).evaluateAll((all) => all.map((e) => ((r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }))(e.getBoundingClientRect())));
  const under = (at: { x: number; y: number }) => at.x > over.x && at.x < over.x + over.width && at.y > over.y && at.y < over.y + over.height;
  /** One of your pieces picked up, and a square it can go to that the card will cover (or won't): found by picking up each in turn. */
  const pickUp = async (covered: boolean) => {
    for (let i = 0; i < 16; i++) {
      await page.touchscreen.tap(board.x + ((i % 8) + 0.5) * (board.width / 8), board.y + (7.5 - Math.floor(i / 8)) * (board.height / 8));
      const to = (await middles(".move-dest")).find((at) => under(at) === covered);
      if (to) return to;
    }
    throw new Error("no such piece");
  };
  const picked = page.locator(`${BOARD_SEL.square}.selected`);
  const premoved = page.locator(`${BOARD_SEL.square}.premove`);
  const tap = (at: { x: number; y: number }) => page.touchscreen.tap(at.x, at.y);
  for (const covered of [true, false]) {
    const to = await pickUp(covered);
    await expect(picked).toHaveCount(1);
    await pawn("you").tap();
    await expect(card).toBeVisible();
    await expect(picked, "the piece is let go as the card opens").toHaveCount(0);
    // (Both taps sent at once: the second comes as fast as a double tap.)
    await Promise.all(covered ? [tap(to), tap(to)] : [tap(to)]);
    await expect(card).toHaveCount(0);
    await expect(premoved, covered ? "a double tap on the card" : "a tap beside it").toHaveCount(0);
    // (After a tap on the card itself, the board's rest there; after one beside it, none.)
    if (covered) await page.waitForTimeout(TRACKERS.cardRestMs + 50);
  }
  // A premove, made as ever with no card open, then a double tap on the card: it's still waiting.
  await tap(await pickUp(true));
  await expect(premoved).toHaveCount(2);
  await pawn("you").tap();
  await expect(card).toBeVisible();
  // (The clock the board's rest reads held still between the two taps, so a slow machine's are as close together as a player's.)
  await page.evaluate(() => ((at) => (performance.now = () => at))(performance.now()));
  const mid = { x: over.x + over.width / 2, y: over.y + over.height / 2 };
  await tap(mid);
  await expect(card).toHaveCount(0);
  await tap(mid);
  await expect(premoved, "the second tap of a double tap on the card").toHaveCount(2);
  await page.evaluate((ms) => ((at) => (performance.now = () => at))(performance.now() + ms), TRACKERS.cardRestMs);
  await tap(mid);
  await expect(premoved, "the rest over, a tap there cancels a phone's premove as ever").toHaveCount(0);
});

/** The words a pop is over in each strip (and the rank's emblem), by their own boxes, a faded one left out. Polled, until the fade is done. */
const wordsCovered = (page: Page) =>
  page.locator(".dv-strip").evaluateAll((strips) =>
    strips.flatMap((s) => {
      const at = s.querySelector(".ss-ping")!.getBoundingClientRect();
      return [...s.querySelectorAll<HTMLElement>(".dv-name, .dv-rank, .dv-strip-emblem, .dv-mode, .dv-clock, .dv-status")]
        .filter((e) => e.offsetWidth && getComputedStyle(e).opacity !== "0")
        .filter((e) => ((r) => r.left < at.right && r.right > at.left)(e.getBoundingClientRect()))
        .map((e) => `${e.className} ${e.textContent}`);
    }),
  );

test("a pop never covers a word (Dec 30): too long for the strip's free room, it's the mark and the count, and the rank's words make way for it", async ({ page }) => {
  for (const [width, height] of test.info().project.name === "desktop" ? [[900, 700], [1366, 768]] : [[360, 640], [390, 844]]) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.goto("/?scene=duel-etch-pop");
    await expect(page.getByTestId("etch-pop")).toHaveCount(2, { timeout: 20_000 });
    for (const pop of await page.getByTestId("etch-pop").all()) await expect(pop).toBeVisible();
    await expect.poll(() => wordsCovered(page), { message: `at ${width} × ${height}` }).toEqual([]);
  }
});

test("a pop up before its Russian letters are in (Dec 30) is measured again as they land, wider, and still covers no word", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 932 });
  await page.addInitScript(() => localStorage.setItem("brc.lang", "ru"));
  let land = () => {};
  const held = new Promise<void>((done) => (land = done));
  await page.route("**/fonts/*cyrillic.woff2", async (r) => (await held, r.continue()));
  // (The load event waits for the letters held back.)
  await page.goto("/?scene=duel-etch-pop", { waitUntil: "commit" });
  await expect(page.getByTestId("etch-pop")).toHaveCount(2, { timeout: 20_000 });
  const yours = page.locator(".dv-strip.dv-you").getByTestId("etch-pop");
  await expect(yours.locator(".ss-ping-words"), "its words fit in the device's letters").toBeVisible();
  land();
  await expect.poll(() => page.evaluate(() => document.fonts.check('8px "Press Start 2P"', "ЛАДЬИ"))).toBe(true);
  await expect.poll(() => wordsCovered(page)).toEqual([]);
});

test("the end page names a round number reached, on one line of the same height, whole on the smallest phone (Dec 30)", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const at = async (scene: string) => {
    await page.goto(`/?scene=${scene}`);
    const line = page.getByTestId("scoresheets-line");
    await expect(line).toBeVisible({ timeout: 20_000 });
    const words = line.locator(".ss-end-words");
    return { text: await words.innerText(), h: (await line.boundingBox())!.height, past: await words.evaluate((e) => Math.max(0, e.scrollWidth - e.clientWidth - 1)) };
  };
  const plain = await at("scoresheet-end");
  expect(await at("scoresheet-end-round")).toEqual({ text: "Knights taken with a knight: you reached 1,000!›", h: plain.h, past: 0 });
});

test("a profile (Dec 30): a worn item with etchings has the Inventory's mark, and a tap shows that item's etchings; the others are as before", async ({ page }) => {
  const etched = (id: string, etching: string, slot: number, count: number) => ({ id, etching, tier: "silver", slot, count, moves: 0, checks: 0, madeAt: 0 });
  const profile = demoProfile({ etchings: { head: [etched("p1", "rooks", 0, 1235), etched("p2", "pawns-by-knight", 1, 412)] } });
  await named(page, "Viewer");
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await routeProfile(page, profile);
  await page.goto(`/profile/${profile.id}?nolanding`);
  const tiles = page.locator(".pp-tile");
  await expect(tiles).toHaveCount(3);
  await expect(tiles.getByTestId("etch-mark")).toHaveCount(1);
  // (In the picture's bottom left corner, off the words under it.)
  const [mark, art] = await tiles.getByTestId("etch-mark").evaluate((m) => [m, m.closest(".pp-tile-art")!].map((e) => e.getBoundingClientRect()).map((r) => ({ left: Math.round(r.left), bottom: Math.round(r.bottom) })));
  expect(mark).toEqual(art);
  await tiles.filter({ has: page.getByTestId("etch-mark") }).click();
  const sheet = page.getByRole("dialog", { name: "Equipped cosmetics" });
  await expect(sheet.locator(".fd-item strong")).toHaveText(["Pirate Hat"]);
  await expect(sheet.getByTestId("etch-row")).toHaveText([/Rooks taken\s*1,235$/, /Pawns taken with a knight\s*412$/]);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  // Back closes it too, and the profile stays.
  await tiles.filter({ has: page.getByTestId("etch-mark") }).click();
  await expect(sheet).toBeVisible();
  await historyGo(page, -1);
  await expect(sheet).toHaveCount(0);
  await expect(tiles).toHaveCount(3);
});
