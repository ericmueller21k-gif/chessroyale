import { expect, type Browser, type Page } from "@playwright/test";
import { FORGE_LINES, TRACKERS, etchingDef } from "@chessroyale/core";
import { BOARD_SEL, asServerAdmin, giveItems, localSql, named, pageAccountId, setCoins, tapInTown, test, watchFor } from "./helpers.ts";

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

test("a 1 v 1 (part 3, Dec 17): a capture pops by the player's clock for both players; Focus mode hides the pops; a tap on their pawn shows the etching", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  // Ann (an admin: scoresheets are off for others until launch) wears a crown with its crate's Pieces taken, 41 so far. Bo wears none.
  const ann = await player(browser, "Ann Etch");
  const bo = await player(browser, "Bo Etch");
  await asServerAdmin(ann, "ops");
  const me = await pageAccountId(ann);
  const [crown] = await giveItems(ann, [{ def: "fire-ice-crown", color: "pearl" }]);
  await localSql(ann, `INSERT INTO equipped_items (user_id, slot, item_id) VALUES ('${me}', 'head', '${crown}')`);
  await localSql(ann, `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) VALUES ('e2e-etch-${crown}', '${crown}', 'pieces', 0, 'gold', 41, 0, 0, ${Date.now()})`);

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
  const popIn = (p: Page, whose: "ann" | "bo", total?: number) =>
    `${(p === ann) === (whose === "ann") ? ".dv-strip.dv-you" : ".dv-strip.dv-them"} [data-testid="etch-pop"]${total ? `[aria-label="PIECES TAKEN ${total}"]` : ""}`;
  const play = async (p: Page, uci: string, n: number) => {
    await tapMove(p, uci);
    for (const q of [ann, bo]) await expect.poll(() => q.evaluate(() => (window as unknown as { duel?: { snapshot(): { moves: string[] } } }).duel?.snapshot().moves.length ?? 0)).toBe(n);
  };
  await play(white, "e2e4", 1);
  await play(black, "d7d5", 2);
  // Ann's first capture: "PIECES TAKEN 42" in her strip, on both screens; nothing in Bo's.
  const first = await Promise.all([ann, bo].map((p) => watchFor(p, { hers: { selector: popIn(p, "ann", 42) }, his: { selector: popIn(p, "bo") } })));
  if (annWhite) await play(ann, "e4d5", 3);
  else {
    await play(white, "a2a3", 3);
    await play(ann, "d5e4", 4);
  }
  for (const w of first) await expect.poll(() => w.seen(), { message: "Ann's pop, in her strip only" }).toEqual({ hers: true, his: false });

  // Bo turns Focus mode on (Settings → 1 V 1; stored on his device): Ann's next capture pops on her screen only.
  await bo.evaluate(() => localStorage.setItem("brc.focusMode", "1"));
  // (The first pop gone from both screens first, then watched for again.)
  for (const p of [ann, bo]) await expect(p.getByTestId("etch-pop")).toHaveCount(0, { timeout: 10_000 });
  const [onAnn, onBo] = await Promise.all([watchFor(ann, { pop: { selector: popIn(ann, "ann", 43) } }), watchFor(bo, { pop: { selector: '[data-testid="etch-pop"]' } })]);
  if (annWhite) {
    await play(black, "d8d5", 4);
    await play(ann, "b1c3", 5);
    await play(black, "a7a6", 6);
    await play(ann, "c3d5", 7);
  } else {
    await play(white, "d2d3", 5);
    await play(ann, "e4d3", 6);
  }
  await expect.poll(() => onAnn.seen()).toEqual({ pop: true });
  // (A beat for Bo's screen to have drawn the move: no pop came.)
  await bo.waitForTimeout(500);
  expect(await onBo.seen()).toEqual({ pop: false });

  // Bo taps Ann's pawn: her crown and its etching with the count now; a tap anywhere closes it, and moves nothing.
  await annStrip(bo).getByTestId("etch-pawn").click();
  const card = bo.getByTestId("etch-tap");
  await expect(card).toContainText("Fire & Ice Crown");
  await expect(card.getByTestId("etch-row")).toContainText("Pieces taken");
  await expect(card.getByTestId("etch-row")).toContainText("43");
  const fen = await bo.evaluate(() => (window as unknown as { duel?: { snapshot(): { fen: string } } }).duel?.snapshot().fen);
  const box = (await bo.locator(`.board-area ${BOARD_SEL.squares}`).boundingBox())!;
  await bo.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(card).toHaveCount(0);
  expect(await bo.evaluate(() => (window as unknown as { duel?: { snapshot(): { fen: string } } }).duel?.snapshot().fen)).toBe(fen);
  // (Bo wears none: his pawn is a picture, as before.)
  await expect(bo.locator(".dv-strip.dv-you").getByTestId("etch-pawn")).toHaveCount(0);
});
