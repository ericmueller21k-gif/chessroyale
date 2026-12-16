import { expect, type Browser, type Page } from "@playwright/test";
import { TRADE_LINES } from "@chessroyale/core";
import { asServerAdmin, asSignedIn, giveItems, localSql, named, test } from "./helpers.ts";

/**
 * Friend trades (Dec 16; docs/decisions/2026-12-16-friend-trades.md) through the real server, before their screens (Eric picks them
 * next): two signed-in friends, admins both (TRADES.enabled is off until launch: only admins trade), trade through the API as the
 * window will. Ann offers her hat for Bo's cane, both press Ready, both confirm the final list, and each copy is in the other's locker.
 * A friend who isn't an admin is refused while the switch is off.
 */

async function player(browser: Browser, name: string): Promise<{ page: Page; id: string }> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.goto("/?nolanding");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
  return { page, id };
}

/** A device signed in long enough to trade (TRADES.sessionHours): its sessions made a week before. */
const settled = (page: Page, id: string) => localSql(page, `UPDATE sessions SET created_at = created_at - ${7 * 86_400_000} WHERE user_id = '${id}'`);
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

test("two signed-in friends trade: an offer, both Ready, both confirm, each copy in the other's locker; a non-admin refused while it's off", { tag: "@phone-only" }, async ({ browser }) => {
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

  // Cy, signed in but not an admin, can't trade while the switch is off.
  const cy = await player(browser, "Cy Trade");
  await asSignedIn(cy.page, "cy-trade");
  await localSql(cy.page, `INSERT INTO friends (user_id, friend_id, since) VALUES ('${cy.id}', '${bo.id}', 1), ('${bo.id}', '${cy.id}', 1)`);
  await settled(cy.page, cy.id);
  expect(await api(cy.page, "POST", "/api/trades", { with: bo.id })).toEqual({ status: 403, body: { message: TRADE_LINES.off } });
});
