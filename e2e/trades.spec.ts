import { expect, type Browser, type Page } from "@playwright/test";
import { ITEM_DEFS, TRADES, TRADE_LINES, itemName, pausedLine, tradeable } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asServerAdmin, asSignedIn, expectSameBoxes, giveItems, localSql, named, test } from "./helpers.ts";

/**
 * Friend trades (Dec 16; docs/decisions/2026-12-16-friend-trades.md) through the real server, before their screens (Eric picks them
 * next): two signed-in friends, admins both (they trade with TRADES.enabled off or on), trade through the API as the
 * window will. Ann offers her hat for Bo's cane, both press Ready, both confirm the final list, and each copy is in the other's locker.
 * A friend who isn't an admin is refused: trading isn't open while the switch is off, and admins trade only with admins once it's on.
 */

async function player(browser: Browser, name: string): Promise<{ page: Page; id: string }> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
  return { page, id };
}

/** An account and a device old enough to trade (TRADES.newAccountDays, sessionHours): made and signed in more than a week before. */
const settled = (page: Page, id: string) => {
  const ago = (TRADES.newAccountDays + 1) * 86_400_000;
  return localSql(page, `UPDATE sessions SET created_at = created_at - ${ago} WHERE user_id = '${id}'; UPDATE users SET created_at = created_at - ${ago} WHERE id = '${id}'`);
};
const api = async (page: Page, method: string, path: string, body?: unknown) => {
  const res = await page.request.fetch(path, { method, ...(body === undefined ? {} : { data: body }) });
  return { status: res.status(), body: (await res.json()) as { message?: string; done?: boolean; trade?: { id: string; version: number; final: boolean; status: string } } };
};
/** The locker's copies by their names ("Santa Hat, Sage"). An admin's locker also shows a red copy of every item (admin copies): these are other colors. */
async function lockerNames(page: Page): Promise<string[]> {
  await page.goto("/shop?scene=locker&nolanding");
  await expect(page.locator(".locker-cell").first()).toBeVisible();
  return page.locator(".locker-item").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").split(",").slice(0, 2).join(",")));
}

test("two signed-in friends trade: an offer, both Ready, both confirm, each copy in the other's locker; a non-admin refused", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Trade");
  const bo = await player(browser, "Bo Trade");
  await asServerAdmin(ann.page, "ops");
  await asServerAdmin(bo.page, "chat");
  await localSql(ann.page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${ann.id}', '${bo.id}', 1), ('${bo.id}', '${ann.id}', 1)`);
  await settled(ann.page, ann.id);
  await settled(bo.page, bo.id);
  const [hat] = await giveItems(ann.page, [{ def: "santa-hat", color: "sage" }]);
  const [cane] = await giveItems(bo.page, [{ def: "candy-cane", color: "cobalt" }]);

  // Ann opens a trade with Bo and puts her hat in for his cane.
  const open = await api(ann.page, "POST", "/api/trades", { with: bo.id });
  expect(open.status).toBe(200);
  const id = open.body.trade!.id;
  const offer = await api(ann.page, "PUT", `/api/trades/${id}`, { version: open.body.trade!.version, give: [hat], get: [cane] });
  expect(offer.status).toBe(200);
  const v = offer.body.trade!.version;
  // Bo sees it in his trades; both press Ready, and the final list shows to both.
  const mine = (await (await bo.page.request.get("/api/trades")).json()) as { trades: { id: string }[] };
  expect(mine.trades.map((t) => t.id)).toEqual([id]);
  expect((await api(ann.page, "POST", `/api/trades/${id}/ready`, { version: v, ready: true })).status).toBe(200);
  expect((await api(bo.page, "POST", `/api/trades/${id}/ready`, { version: v, ready: true })).body.trade!.final).toBe(true);
  // Ann confirms: nothing moves yet. Bo confirms: both copies move.
  expect((await api(ann.page, "POST", `/api/trades/${id}/confirm`, { version: v })).body).toMatchObject({ trade: { status: "open" } });
  expect((await api(bo.page, "POST", `/api/trades/${id}/confirm`, { version: v })).body).toMatchObject({ done: true, trade: { status: "done" } });
  // A retry of the same confirmation: the same answer, nothing more.
  expect((await api(bo.page, "POST", `/api/trades/${id}/confirm`, { version: v })).body).toMatchObject({ done: true });
  expect(await lockerNames(bo.page)).toContain("Santa Hat, Sage");
  expect(await lockerNames(bo.page)).not.toContain("Candy Cane, Cobalt");
  expect(await lockerNames(ann.page)).toContain("Candy Cane, Cobalt");
  expect(await lockerNames(ann.page)).not.toContain("Santa Hat, Sage");

  // An admin reverses it (Dec 17; the Payments tab's trade page, from Bo's account page): each copy back to its giver, asked first and
  // with why, once. (The admin pages want a sign-in from the last ADMIN.sessionHours: Ann's session is put back to now.)
  await localSql(ann.page, `UPDATE sessions SET created_at = ${Date.now()} WHERE user_id = '${ann.id}'`);
  await ann.page.goto(`/admin/payments/account/${bo.id}`);
  await ann.page.locator(`#trades + .card a[href="/admin/payments/trade/${id}"]`).click();
  await expect(ann.page.getByText("Goes back to Ann Trade")).toBeVisible();
  await expect(ann.page.getByText("Goes back to Bo Trade")).toBeVisible();
  await ann.page.getByLabel("Why you're reversing it").fill("A test of the reversal");
  ann.page.once("dialog", (d) => void d.accept());
  await ann.page.getByRole("button", { name: "Reverse trade" }).click();
  await expect(ann.page.getByText("Reversed the trade: 2 copies went back to their givers.")).toBeVisible();
  await expect(ann.page.getByRole("button", { name: "Reverse trade" })).toBeDisabled();
  expect(await lockerNames(ann.page)).toContain("Santa Hat, Sage");
  expect(await lockerNames(bo.page)).toContain("Candy Cane, Cobalt");
  expect(await lockerNames(bo.page)).not.toContain("Santa Hat, Sage");

  // Cy, signed in but not an admin, can't trade with Bo, an admin.
  const cy = await player(browser, "Cy Trade");
  await asSignedIn(cy.page, "cy-trade");
  await localSql(cy.page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${cy.id}', '${bo.id}', 1), ('${bo.id}', '${cy.id}', 1)`);
  await settled(cy.page, cy.id);
  expect(await api(cy.page, "POST", "/api/trades", { with: bo.id })).toEqual({ status: 403, body: { message: TRADES.enabled ? TRADE_LINES.adminsOnly : TRADE_LINES.off } });
});

test("a greyed item's reason and a friend's missing email show in the trade page's own places, nothing else moving, at every key size @phone-only", async ({ browser }) => {
  for (const size of KEY_SIZES) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile });
    const places = async (scene: string) => {
      await page.goto(`/?scene=${scene}`);
      await expect(page.locator(".trade-held .item-art svg")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      return page.evaluate(() => [".trade-sides", ".trade-line", ".trade-locker", ".trade-bar"].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
    };
    const plain = await places("trade");
    expect(await places("trade-why"), size.name).toEqual(plain);
    await expect(page.locator(".trade-line")).toHaveText("Maya needs to confirm an email in Settings before trading.");
    const note = page.locator(".trade-note");
    await expect(note).toHaveText("You got this after buying coins, so you can trade it from Dec 30.");
    const box = (await note.boundingBox())!;
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height, `${size.name}: the reason is whole on screen`).toBe(true);
    await page.close();
  }
});

test("the emailed check lies over the trade's line, whole above the bar from the start and nothing moving: the gold button, the greyed locker and the gap under it, at every key size @phone-only", async ({ browser }) => {
  for (const size of KEY_SIZES) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile });
    // (With no `scroll-margin` to help: one kept the card over the bar in a newer Chrome, never in CI's Chrome 141.)
    await page.addInitScript(() => {
      const none = new CSSStyleSheet();
      none.replaceSync("* { scroll-margin: 0 !important }");
      document.adoptedStyleSheets = [none];
    });
    const card = page.locator(".trade-check");
    const send = card.locator(".trade-check-send");
    const confirm = card.locator("button[type=submit]");
    /** The card is whole on screen, above the bar at the foot. */
    const clear = async (when: string) => {
      const [box, bar] = [(await card.boundingBox())!, (await page.locator(".trade-bar").boundingBox())!];
      expect(box.y >= 0 && box.y + box.height <= bar.y + 1, `${size.name}, ${when}: ${box.y} to ${box.y + box.height}, the bar at ${bar.y}`).toBe(true);
      return [box.width, box.height];
    };
    const open = async (scene: string) => {
      await page.goto(`/?scene=${scene}`);
      await expect(page.locator(".trade-bar")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
    };
    /** The page's parts, scrolled to its top (the card's coming scrolls a short phone's page). */
    const places = () =>
      page.evaluate(() => {
        for (let el = document.querySelector(".trade-page"); el; el = el.parentElement) el.scrollTop = 0;
        return [".trade-sides", ".trade-line", ".trade-locker", ".trade-bar"].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
      });
    await open("trade-check-done");
    await expect(card).toHaveCount(0);
    const plain = await places();
    await open("trade-check-wrong");
    await clear("a wrong code");
    expectSameBoxes(await places(), plain, `${size.name}, a wrong code`);
    // Typed again, the refusal goes, as on the sign-in forms.
    await expect(card.locator(".trade-check-line")).toHaveClass(/bad/);
    await card.locator("input").fill("402818");
    await expect(card.locator(".trade-check-line")).not.toHaveClass(/bad/);
    await expect(card.locator(".trade-check-line")).toContainText("We sent a code to your email.");
    await open("trade-check");
    const asked = await clear("as it comes");
    await expect(card.locator(".trade-check-line")).toHaveText(`You've received ${TRADES.checkEvery} items this week. We'll email you a code to keep trading.`);
    await expect(page.locator(".trade-bar .primary")).toBeDisabled();
    // Every copy in the locker waits, greyed as a held one is.
    expect(await page.locator(".trade-locker .locker-item").evaluateAll((els) => els.every((el) => (el as HTMLButtonElement).disabled && getComputedStyle(el.querySelector(".locker-art")!).opacity === "0.38"))).toBe(true);
    // As far from the next row, its gold line counted, as one row is from another.
    const gaps = await page.evaluate(() => {
      const tops = [...new Set([...document.querySelectorAll(".trade-locker .trade-cell")].map((c) => c.getBoundingClientRect().top))].sort((a, b) => a - b);
      const check = document.querySelector(".trade-check")!.getBoundingClientRect();
      const row = document.querySelector(".trade-locker .trade-cell")!.getBoundingClientRect().height;
      return { under: tops.find((t) => t > check.top + check.height / 2 + 1)! - (check.bottom + 2), rows: tops[1]! - tops[0]! - row };
    });
    expect(gaps.under, `${size.name}: the gap under the card`).toBeCloseTo(gaps.rows, 0);
    // The gold button is the one to press: the send, then Confirm.
    await expect(send).toHaveClass(/primary/);
    await expect(confirm).not.toHaveClass(/primary/);
    await send.click();
    await expect(card.locator(".trade-check-line")).toContainText("We sent a code to your email.");
    await expect(send).toBeDisabled();
    await expect(send).not.toHaveClass(/primary/);
    await expect(confirm).toHaveClass(/primary/);
    expectSameBoxes(await clear("sent"), asked, size.name);
    expectSameBoxes(await places(), plain, `${size.name}, sent`);
    await page.close();
  }
});

test("nothing shows through the row of Cancel and Ready, or beside and under it, and the locker's last row scrolls clear of it: with the emailed check and without, light and dark @phone-only", async ({ browser }) => {
  for (const [width, height, phone] of [[360, 640, true], [390, 844, true], [440, 786, true], [1366, 768, false]] as const) {
    for (const theme of ["light", "dark"] as const) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone, colorScheme: theme });
      for (const scene of ["trade", "trade-check"]) {
        const at = `${width}x${height}, ${theme}, ${scene}`;
        await page.goto(`/?scene=${scene}&theme=${theme}`);
        const bar = page.locator(".trade-bar");
        await expect(page.locator(".trade-locker .item-art svg").last()).toBeAttached();
        await page.evaluate(() => document.fonts.ready);
        const [box, column] = [(await bar.boundingBox())!, (await page.locator(".trade-page").boundingBox())!];
        // The row, to the screen's foot: the same picture with the locker drawn and without it.
        const row = () => page.screenshot({ clip: { x: column.x, y: box.y, width: column.width, height: height - box.y }, animations: "disabled" });
        const drawn = await row();
        await page.addStyleTag({ content: ".trade-locker, .trade-locker * { visibility: hidden !important; }" });
        expect(drawn.equals(await row()), `${at}: the locker shows through`).toBe(true);
        await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        const last = (await page.locator(".trade-locker .trade-cell").last().boundingBox())!;
        expect(last.y + last.height, `${at}: the last row`).toBeLessThanOrEqual((await bar.boundingBox())!.y);
      }
      await page.close();
    }
  }
});

/** `from` gives `items` to `to` through the API, as the window does: open, the offer, both Ready, both confirm. */
async function gift(from: { page: Page }, to: { page: Page; id: string }, items: string[]) {
  const open = await api(from.page, "POST", "/api/trades", { with: to.id });
  const id = open.body.trade!.id;
  const v = (await api(from.page, "PUT", `/api/trades/${id}`, { version: open.body.trade!.version, give: items, get: [] })).body.trade!.version;
  for (const p of [from.page, to.page]) expect((await api(p, "POST", `/api/trades/${id}/ready`, { version: v, ready: true })).status).toBe(200);
  expect((await api(from.page, "POST", `/api/trades/${id}/confirm`, { version: v })).status).toBe(200);
  expect((await api(to.page, "POST", `/api/trades/${id}/confirm`, { version: v })).body).toMatchObject({ done: true });
}
/** The board on the account's boards, as the server keeps it (null: the device's free colors). */
const shopBoard = (page: Page) => page.evaluate(() => fetch("/api/shop").then((r) => r.json()).then((s: { board: string | null }) => s.board));

test("a crate board on your boards traded away and back (Dec 21): off its giver's boards from the trade on, and back in the locker it stays off, never shown in its colors", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const ann = await player(browser, "Ann Board");
  const bo = await player(browser, "Bo Board");
  await asServerAdmin(ann.page, "ops");
  await asServerAdmin(bo.page, "chat");
  await localSql(ann.page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${ann.id}', '${bo.id}', 1), ('${bo.id}', '${ann.id}', 1)`);
  await settled(ann.page, ann.id);
  await settled(bo.page, bo.id);
  const [board] = await giveItems(ann.page, [{ def: "christmas-board", color: "holly" }]);
  const wear = (page: Page) => page.evaluate((item) => fetch("/api/shop/equip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ item }) }).then((r) => r.status), board!);
  // Ann wears Santa's Board and gives it to Bo: off her boards at once. Bo wears it and gives it back (once a received copy may trade).
  expect(await wear(ann.page)).toBe(200);
  expect(await shopBoard(ann.page)).toBe(board);
  await gift(ann, bo, [board!]);
  expect(await shopBoard(ann.page)).toBeNull();
  expect(await wear(bo.page)).toBe(200);
  await localSql(bo.page, `UPDATE items SET got_at = got_at - ${(TRADES.receivedDays + 1) * 86_400_000} WHERE id = ?`, board!);
  await gift(bo, ann, [board!]);
  expect([await shopBoard(bo.page), await shopBoard(ann.page)]).toEqual([null, null]);
  // Ann's locker: Santa's Board is hers again, off, a free board on; and her boards never took its colors while the page loaded.
  await ann.page.addInitScript(() => {
    const seen: (string | null)[] = [];
    (window as unknown as { __boardSeen: (string | null)[] }).__boardSeen = seen;
    new MutationObserver(() => seen.push(document.documentElement.getAttribute("data-board-colors"))).observe(document.documentElement, { attributeFilter: ["data-board-colors"] });
  });
  await ann.page.goto("/shop?nolanding");
  await ann.page.getByRole("tab", { name: "Inventory" }).click();
  await ann.page.getByRole("tab", { name: "Boards", exact: true }).click();
  const boards = ann.page.getByRole("radiogroup", { name: "Boards" });
  await expect(boards.getByRole("radio", { name: "Santa's Board" })).toHaveAttribute("aria-checked", "false");
  await expect(boards.getByRole("radio", { checked: true })).toHaveAccessibleName(/^(Classic|Green|Classic Gold)/);
  const seen = await ann.page.evaluate(() => [...(window as unknown as { __boardSeen: (string | null)[] }).__boardSeen, document.documentElement.getAttribute("data-board-colors")]);
  expect(seen).not.toContain("christmas");
});

/** A copy in the trade page's locker by its name and color ("Santa Hat, Sage"): its button. */
const lockerCell = (page: Page, nameColor: string) => page.locator(`.trade-locker .locker-item[aria-label^="${nameColor}"]`);

test("two admin friends trade through the screens: Trade on the profile (its badge), each puts in their own item, both Ready, Check your trade, both confirm", async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const ann = await player(browser, "Ann Screens");
  const bo = await player(browser, "Bo Screens");
  await asServerAdmin(ann.page, "ops");
  await asServerAdmin(bo.page, "chat");
  await localSql(ann.page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${ann.id}', '${bo.id}', 1), ('${bo.id}', '${ann.id}', 1)`);
  await settled(ann.page, ann.id);
  await settled(bo.page, bo.id);
  await giveItems(ann.page, [{ def: "santa-hat", color: "sage" }]);
  await giveItems(bo.page, [{ def: "candy-cane", color: "cobalt" }]);

  // Ann opens Bo's profile: Trade, under Challenge and the friend button. Its page opens over the profile.
  await ann.page.goto(`/profile/${bo.id}?nolanding`);
  const annButton = ann.page.getByRole("button", { name: /^Trade/ });
  // (As wide as its row before the trade page has loaded, which once brought the button's own styles with it: Dec 24.)
  await expect(annButton).toBeEnabled();
  const early = await annButton.evaluate((b) => ({ loaded: [...document.styleSheets].some((s) => /\/Trade-/.test(s.href ?? "")), short: b.parentElement!.clientWidth - b.getBoundingClientRect().width }));
  expect(early.loaded, "the trade page's styles are in already").toBe(false);
  expect(Math.abs(early.short), "the Trade button is narrower than its row").toBeLessThan(1);
  await annButton.click();
  const annTrade = ann.page.getByTestId("trade-layer");
  await expect(annTrade.getByRole("heading", { name: "Trade with Bo Screens" })).toBeVisible();
  // She puts her hat in (from her locker, under the sides) and presses Ready.
  await lockerCell(ann.page, "Santa Hat, Sage").click();
  await expect(annTrade.locator(".trade-side").first().locator(".locker-item")).toHaveCount(1);
  // (Its name whole, the tail of a y too, never squeezed by a full card: Dec 22.)
  expect(await annTrade.locator(".trade-side .locker-item strong").first().evaluate((e) => e.clientHeight / parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(1.1);
  // (Only her side has something: a gift so far, its own title and button.)
  await expect(annTrade.getByRole("heading", { name: "Gift to Bo Screens" })).toBeVisible();
  await expect(annTrade.getByText("Bo Screens gets your items as a gift.")).toBeVisible();
  await annTrade.getByRole("button", { name: "Ready to send", exact: true }).click();
  await expect(annTrade.locator(".trade-side").first().locator(".trade-ready.on")).toBeVisible();

  // Bo: Ann's Trade button carries the count of trades waiting for him.
  await bo.page.goto(`/profile/${ann.id}?nolanding`);
  const boButton = bo.page.getByRole("button", { name: /^Trade/ });
  await expect(boButton.locator(".fr-badge")).toHaveText("1 new", { timeout: 15_000 });
  await boButton.click();
  const boTrade = bo.page.getByTestId("trade-layer");
  await expect(boTrade.getByRole("heading", { name: "A gift from Ann Screens" })).toBeVisible();
  // He puts his cane in: the trade changes, so Ann's Ready clears; he presses Ready.
  await lockerCell(bo.page, "Candy Cane, Cobalt").click();
  await expect(boTrade.getByRole("heading", { name: "Trade with Ann Screens" })).toBeVisible();
  await boTrade.getByRole("button", { name: "Ready", exact: true }).click();
  // Ann's page sees it within a pulse: her Ready is off, his cane is on his side. She presses Ready again.
  await expect(annTrade.locator(".trade-side").nth(1).locator(".locker-item")).toHaveCount(1, { timeout: 15_000 });
  await expect(annTrade.locator(".trade-side").first().locator(".trade-ready.on")).toHaveCount(0);
  await annTrade.getByRole("button", { name: "Ready", exact: true }).click();

  // Both Ready: "Check your trade" on both, listing exactly what each gets.
  const annFinal = annTrade.getByRole("dialog", { name: "Check your trade" });
  await expect(annFinal).toBeVisible();
  await expect(annFinal).toContainText("YOU GET");
  await expect(annFinal).toContainText("Candy Cane");
  await expect(annFinal).toContainText("BO SCREENS GETS");
  await expect(annFinal).toContainText("Santa Hat");
  await expect(annFinal).toContainText("Trades are final.");
  const boFinal = boTrade.getByRole("dialog", { name: "Check your trade" });
  await expect(boFinal).toBeVisible({ timeout: 15_000 });
  // Back always closes the sheet on her device, even when the un-Ready is refused (here a pause): its scrim never traps her. Once the
  // refusal's gone, she presses Not ready and Ready again on the page, and the sheet opens again (the review of #1439, M2).
  await ann.page.route("**/api/trades/*/ready", (r) => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: pausedLine("trades") }) }));
  await annFinal.getByRole("button", { name: "Back" }).click();
  await expect(annFinal).toHaveCount(0);
  await expect(annTrade.getByRole("status")).toHaveText(pausedLine("trades"));
  await ann.page.unroute("**/api/trades/*/ready");
  await annTrade.getByRole("button", { name: "Not ready", exact: true }).click();
  await annTrade.getByRole("button", { name: "Ready", exact: true }).click();
  await expect(annFinal).toBeVisible();
  await annFinal.getByRole("button", { name: "Confirm trade" }).click();
  await expect(annFinal).toContainText("Waiting for Bo Screens to confirm.");
  await expect(boFinal).toContainText("Ann Screens has confirmed.", { timeout: 15_000 });
  await boFinal.getByRole("button", { name: "Confirm trade" }).click();
  await expect(boTrade.getByRole("dialog", { name: "Trade complete." })).toBeVisible();
  await expect(annTrade.getByRole("dialog", { name: "Trade complete." })).toBeVisible({ timeout: 15_000 });
  await boTrade.getByRole("button", { name: "Done" }).click();
  await expect(boTrade).toHaveCount(0);

  // Each item is in the other's locker.
  expect(await lockerNames(bo.page)).toContain("Santa Hat, Sage");
  expect(await lockerNames(ann.page)).toContain("Candy Cane, Cobalt");
  expect(await lockerNames(ann.page)).not.toContain("Santa Hat, Sage");
});

test("a trade's cards show every item's name and color whole, at every key size (finding 67, Dec 22) @phone-only", async ({ page }) => {
  // (Every name a tradeable copy can have, a two-color one with the longest pair of colors, put in the cards as the page draws them.)
  const cards = ITEM_DEFS.filter((d) => tradeable(d.id)).flatMap((d) => {
    const names = new Set(Array.from({ length: 40 }, (_, seed) => itemName({ def: d.id, seed })));
    return [...names].map((name) => ({ name, color: d.colors === 2 || d.id === "gift-tube" ? "Midnight & Emerald" : "Midnight" }));
  });
  for (const size of KEY_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/?scene=trade");
    await expect(page.locator(".trade-side .locker-item .item-art svg").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const cut = await page.evaluate((cards) => {
      const bad: string[] = [];
      for (const cell of [document.querySelector(".trade-side .locker-item")!, document.querySelector(".trade-locker .locker-item")!]) {
        const [name, color] = [cell.querySelector("strong")!, cell.querySelector(".small")!];
        const height = cell.getBoundingClientRect().height;
        for (const c of cards) {
          name.textContent = c.name;
          color.textContent = c.color;
          const box = cell.getBoundingClientRect();
          const inner = { left: box.left + 2, right: box.right - 2, top: box.top + 2, bottom: box.bottom - 5 };
          const lines = [...cell.querySelectorAll("strong, .small")].flatMap((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            const own = e.scrollWidth > e.clientWidth ? [`${c.name}: "${e.textContent}" cut`] : [];
            return [...own, ...[...r.getClientRects()].filter((q) => q.left < inner.left - 0.5 || q.right > inner.right + 0.5 || q.top < inner.top - 0.5 || q.bottom > inner.bottom + 0.5).map(() => `${c.name}: "${e.textContent}" outside the card`)];
          });
          const art = cell.querySelector(".item-art")!.getBoundingClientRect();
          if (lines.length) bad.push(lines[0]!);
          if (art.height < 14) bad.push(`${c.name}: its picture ${art.height.toFixed(1)} px`);
          if (Math.abs(box.height - height) > 0.5) bad.push(`${c.name}: the card grew`);
          if (parseFloat(getComputedStyle(name).fontSize) < 11 || parseFloat(getComputedStyle(color).fontSize) < 11) bad.push("under 11 px");
        }
      }
      return bad;
    }, cards);
    expect(cut, size.name).toEqual([]);
  }
});

test("a held item in a trade's locker: why it's held and its name are both read, the card keeping its size, at every key size (finding 69, Dec 22) @phone-only", async ({ browser }) => {
  // (Every name a tradeable copy can have, a two-color one with the longest pair of colors, as finding 67's check.)
  const cards = ITEM_DEFS.filter((d) => tradeable(d.id)).flatMap((d) => [...new Set(Array.from({ length: 40 }, (_, seed) => itemName({ def: d.id, seed })))].map((n) => ({ n, c: d.colors === 2 || d.id === "gift-tube" ? "Midnight & Emerald" : "Midnight" })));
  for (const size of KEY_SIZES) {
    // (Each size as the device it stands for: a computer's window with a mouse has its own layout.)
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile });
    await page.goto("/?scene=trade");
    await expect(page.locator(".trade-held .item-art svg")).toBeVisible();
    // (It can be tapped for its reason, which a screen reader hears too.)
    await expect(page.locator(".trade-held")).toHaveAccessibleName(/Tradeable Dec 30\. You got this after buying coins, so you can trade it from Dec 30\.$/);
    await expect(page.locator(".trade-held")).toHaveAttribute("aria-disabled", "true");
    await page.evaluate(() => document.fonts.ready);
    const bad = await page.evaluate(({ cards, days }) => {
      const cell = document.querySelector(".trade-held")!;
      const [name, color, why] = [cell.querySelector("strong")!, cell.querySelector(".small")!, cell.querySelector(".trade-held-line")!];
      const rects = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; };
      const height = [...document.querySelectorAll(".trade-locker .locker-item")].find((e) => e !== cell)!.getBoundingClientRect().height;
      const out: string[] = [];
      // (Within 1 px: a row's rectangle is a pixel taller than its line.)
      for (const day of days) for (const { n, c } of cards) {
        why.textContent = day;
        name.textContent = n;
        color.textContent = c;
        const box = cell.getBoundingClientRect();
        const w = why.getBoundingClientRect();
        if (Math.abs(box.height - height) > 0.5) out.push(`${n}: the card is ${box.height} px`);
        if (rects(why).some((q) => q.left < box.left + 2 || q.right > box.right - 2 || q.top < Math.max(box.top + 2, w.top) - 1 || q.bottom > w.bottom + 1)) out.push(`${n}: "${day}" isn't whole`);
        for (const e of cell.querySelectorAll("strong, .small")) if (rects(e).some((q) => q.top < w.bottom - 1 || q.bottom > box.bottom - 2)) out.push(`${n}: "${e.textContent}" covered or cut`);
        if (parseFloat(getComputedStyle(name).opacity) < 0.7) out.push("the name is too pale");
        if (parseFloat(getComputedStyle(why).fontSize) < 11) out.push("under 11 px");
      }
      return out;
    }, { cards, days: [TRADE_LINES.held("Dec 30"), "Can't be traded"] });
    expect(bad, size.name).toEqual([]);
    await page.close();
  }
});
