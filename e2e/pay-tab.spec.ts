import { expect, type BrowserContext, type Page } from "@playwright/test";
import { BUY_LINES } from "@chessroyale/core";
import { named, test } from "./helpers.ts";

/**
 * Paying opens Stripe's page in a new tab (Eric, Dec 30: "I don't want it to redirect"; pay-tab.ts, Coins.tsx StripeCheckout): the game
 * stays where it is, waits, and shows the coins. Nothing reaches Stripe: its page, the checkout's address and the server's word on the
 * payment are stood in, for every tab of the context.
 */
type Till = { checkouts: { request: string; after?: string }[]; paid: Set<string>; asked: string[]; hold?: Promise<void>; refuse?: string; offline?: boolean };
async function till(ctx: BrowserContext): Promise<Till> {
  const at: Till = { checkouts: [], paid: new Set(), asked: [] };
  await ctx.route("**/api/buy", async (r) => {
    const res = await r.fetch();
    const buy = (await res.json()) as { packs: object[] };
    await r.fulfill({ response: res, json: { ...buy, line: null, askBand: false, headsUp: false, checkout: "stripe", testMode: false, packs: buy.packs.map((p) => ({ ...p, line: null })) } });
  });
  await ctx.route("**/api/buy/checkout", async (r) => {
    at.checkouts.push(r.request().postDataJSON() as Till["checkouts"][number]);
    const session = `cs_test_tab${at.checkouts.length}`;
    await at.hold;
    if (at.refuse) return r.fulfill({ status: 409, json: { message: at.refuse } });
    await r.fulfill({ json: { url: `https://checkout.stripe.com/c/pay/${session}`, session } });
  });
  await ctx.route("**/api/buy/paid", async (r) => {
    const { session } = r.request().postDataJSON() as { session: string };
    at.asked.push(session);
    if (at.offline) return r.abort();
    // (As the server: a new checkout closes the one before it.)
    const closed = at.checkouts.length > Number(/\d+$/.exec(session)![0]);
    await r.fulfill({ json: at.paid.has(session) ? { status: "paid", coins: 200, first: false } : closed ? { status: "ended", message: BUY_LINES.paidEnded } : { status: "pending", message: BUY_LINES.paidPending } });
  });
  await ctx.route("https://checkout.stripe.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<title>Stripe</title><p>Stripe's page</p>" }));
  return at;
}
const parts = (page: Page) => {
  const card = page.locator(".coin-checkout");
  return { card, pay: card.getByRole("button", { name: "Pay $1.99" }), cancel: card.getByRole("button", { name: "Cancel" }), msg: card.locator(".coin-dialog-msg"), reveal: page.getByTestId("coin-reveal"), lead: page.locator(".coins-lead") };
};
async function openCard(page: Page) {
  await page.goto("/shop");
  await page.locator(".shop-coins-buy").click();
  await page.locator(".coins-pack[data-pack='coins-200'] .coins-buy").click();
  const p = parts(page);
  // (Its slide-in over, so its box is its own.)
  await p.card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  return p;
}
/** Pay pressed: the new tab, on Stripe's page. */
async function payIn(page: Page, pay = parts(page).pay): Promise<Page> {
  const opened = page.waitForEvent("popup");
  await pay.click();
  const tab = await opened;
  await tab.waitForURL("https://checkout.stripe.com/**");
  return tab;
}
/** The tab sent back by Stripe. (It may close before its page is done loading.) */
const sendBack = (tab: Page, paid: string) => tab.evaluate((to) => void (location.href = to), `${new URL(test.info().project.use.baseURL ?? "http://localhost:8788").origin}/shop?paid=${paid}`);
const look = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

test("Pay opens Stripe in a new tab inside the tap; the card keeps its size and waits; back from paying, that tab closes and the coins show in the game's, once", async ({ page, context }) => {
  const at = await till(context);
  await named(page, "Pat");
  const { card, pay, cancel, msg, reveal, lead } = await openCard(page);
  // (What the game keeps for its own tab, as a 1 v 1 search: a new tab starts with a copy, and must not take it over.)
  await page.evaluate(() => sessionStorage.setItem("mine", "1"));
  await expect(card.locator(".coin-checkout-redirect")).toHaveText("Stripe opens in a new tab.");
  const [box, steps] = [await card.boundingBox(), await page.evaluate(() => history.length)];
  let answer = () => {};
  at.hold = new Promise<void>((r) => (answer = r));
  const opened = page.waitForEvent("popup");
  await pay.click();
  const tab = await opened;
  await expect(tab.locator("body")).toHaveText("Opening Stripe…");
  expect(await tab.evaluate(() => [window.opener, sessionStorage.getItem("mine")])).toEqual([null, null]);
  expect(await page.evaluate(() => sessionStorage.getItem("mine"))).toBe("1");
  await expect(pay).toBeDisabled();
  answer();
  await tab.waitForURL("https://checkout.stripe.com/**");
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await expect(msg).toHaveText("Finish paying in the other tab.");
  await expect(pay).toBeDisabled();
  await expect(cancel).toBeEnabled();
  expect(await card.boundingBox()).toEqual(box);
  await look(page);
  await expect(msg).toHaveText("Finish paying in the other tab.");
  expect(new URL(page.url()).pathname).toBe("/shop");

  // Credited while the other tab is in front: the reveal waits for a look at this one.
  await page.evaluate(() => Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }));
  at.paid.add("cs_test_tab1");
  const closed = tab.waitForEvent("close");
  await sendBack(tab, "cs_test_tab1").catch(() => undefined);
  await closed;
  await expect(lead).toHaveText("200 coins added.");
  await expect(reveal).toHaveCount(0);
  await page.evaluate(() => delete (document as { visibilityState?: unknown }).visibilityState);
  await look(page);
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(card).toHaveCount(0);
  await reveal.getByRole("button", { name: "OK" }).click();
  await look(page);
  await expect(reveal).toHaveCount(0);
  expect(await page.evaluate(() => history.length)).toBe(steps);
  // (Back is one step: the pop-up closes, on the shop.)
  await page.goBack();
  await expect(page.getByTestId("coins-layer")).toHaveCount(0);
  await expect(page.locator(".shop-cards")).toBeVisible();
});

test("not paid: Stripe's page left, its tab closed, the server's refusal and a second game tab each free Pay, one request id a card", async ({ page, context }) => {
  const at = await till(context);
  const { card, pay, msg, reveal } = await openCard(page);
  // Refused by the server: the new tab goes, and the card says why.
  at.refuse = BUY_LINES.paused;
  const opened = page.waitForEvent("popup");
  await pay.click();
  const refused = await opened;
  await expect(msg).toHaveText(BUY_LINES.paused);
  expect(refused.isClosed()).toBe(true);
  await expect(pay).toBeEnabled();
  at.refuse = undefined;
  // Left without paying.
  const first = await payIn(page);
  const gone = first.waitForEvent("close");
  await sendBack(first, "canceled").catch(() => undefined);
  await gone;
  await expect(msg).toHaveText("You left the checkout, so no money was taken.");
  await expect(pay).toBeEnabled();
  await look(page);
  await expect(msg).toHaveText("You left the checkout, so no money was taken.");
  // The tab closed: seen when the game is looked at.
  const second = await payIn(page);
  await expect(msg).toHaveText("Finish paying in the other tab.");
  await expect(pay).toBeDisabled();
  await second.close();
  await look(page);
  await expect(pay).toBeEnabled();
  await expect(msg).toHaveText("");
  // Paid in another game tab: this card's checkout is closed by it, and says so.
  await payIn(page);
  const other = await context.newPage();
  const theirs = await openCard(other);
  await payIn(other, theirs.pay);
  await look(page);
  await expect(msg).toHaveText(BUY_LINES.paidEnded);
  await expect(pay).toBeEnabled();
  await expect(theirs.msg).toHaveText("Finish paying in the other tab.");
  const mine = at.checkouts.slice(0, 4);
  expect(new Set(mine.map((c) => c.request)).size).toBe(1);
  expect(mine.map((c) => c.after)).toEqual([undefined, undefined, "cs_test_tab2", "cs_test_tab3"]);
  expect(at.checkouts[4]!.request).not.toBe(mine[0]!.request);
  // Paid, and its tab closed before coming back: the coins show at the next look. Offline then: it says it keeps checking.
  const last = await payIn(page);
  at.paid.add("cs_test_tab6");
  at.offline = true;
  await last.close();
  await look(page);
  await expect(msg).toHaveText("HunChess didn't answer. If you paid, your coins will still arrive. We'll keep checking.");
  await expect(pay).toBeDisabled();
  at.offline = false;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(card).toHaveCount(0);
});

test("the game's tab gone, its card canceled, a tab that can't close itself, and nobody signed in there", async ({ page, context, browser }) => {
  const at = await till(context);
  const { cancel, reveal, lead } = await openCard(page);
  // Canceled, the coin pop-up still up: a payment made anyway shows there.
  const kept = await payIn(page);
  await cancel.click();
  await expect(parts(page).card).toHaveCount(0);
  at.paid.add("cs_test_tab1");
  // (And a tab its browser won't let close says it can be closed.)
  await context.addInitScript(() => (window.close = () => undefined));
  await sendBack(kept, "cs_test_tab1");
  await expect(kept.getByTestId("pay-tab")).toHaveText("You can close this tab.");
  await expect(reveal).toHaveAttribute("data-total", "200");
  await reveal.getByRole("button", { name: "OK" }).click();
  await kept.close();
  // The game's tab loaded again meanwhile: the shop opens in the new one, with the coins, and not a second time in the game's.
  const p = await openCard(page);
  const alone = await payIn(page, p.pay);
  await page.reload();
  at.paid.add("cs_test_tab2");
  await sendBack(alone, "cs_test_tab2");
  await expect(parts(alone).reveal).toHaveAttribute("data-total", "200");
  expect(new URL(alone.url()).search).toBe("");
  await page.goto("/shop?paid=cs_test_tab2");
  await expect(lead).toHaveText("200 coins added.");
  await expect(reveal).toHaveCount(0);
  // Signed out there (an iPhone's app opens links in a browser of its own): one line, and nothing asked about the payment.
  const phone = await browser.newContext();
  const away = await till(phone);
  await phone.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
  const guest = await phone.newPage();
  await guest.goto("/shop?paid=cs_test_tab9");
  await expect(guest.getByTestId("pay-tab")).toHaveText("Go back to HunChess to see your coins.");
  await expect(guest.locator(".shop")).toHaveCount(0);
  await guest.goto("/shop?paid=canceled");
  await expect(guest.getByTestId("pay-tab")).toHaveText("You left the checkout, so no money was taken.");
  expect(away.asked).toEqual([]);
  await phone.close();
});
