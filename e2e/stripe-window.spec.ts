import { expect, type Page } from "@playwright/test";
import { BUY_LINES } from "@chessroyale/core";
import { asSignedIn, enterTown, named, pickMode, test } from "./helpers.ts";
import { bankCheck, openCard, till } from "./stripe-form.ts";

/**
 * Stripe's payment form in a window over the game (Eric, Dec 30: "Ideally, it doesn't close out of their game"; stripe-form.ts, Coins.tsx
 * StripeCheckout): the game never leaves its page, and the coins are the server's word. Stripe is stood in (stripe-form.ts here).
 */
const look = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
/** The browser's Back, on a page that must stay: left or loaded again, its mark is gone (`stays`). */
const back = (page: Page) => page.evaluate(() => ((window as unknown as { mark?: number }).mark = 1, history.back()));
const stays = async (page: Page) => expect(await page.evaluate(() => (window as unknown as { mark?: number }).mark)).toBe(1);
/** Every time the page itself goes somewhere, from now on. */
const leaves = (page: Page) => {
  const went: string[] = [];
  page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && went.push(r.url())));
  return went;
};
/** The page looked at again, and the paid answer it asks for heard by the page itself: the coin count it reads with it is on the screen. */
const lookAndHear = async (page: Page, coins: number) => {
  await page.route("**/api/me", async (r) => {
    const res = await r.fetch();
    const me = (await res.json()) as { shop: { coins: number } };
    await r.fulfill({ response: res, json: { ...me, shop: { ...me.shop, coins } } });
  });
  await look(page);
  await expect(page.locator(".coins-count")).toHaveText(String(coins));
};

test("Pay turns the card into a window with Stripe's form, its script asked for only then; paid, the window closes and the coins show in place, once; one Back after it leaves the pop-up", async ({ page }) => {
  const refused: string[] = [];
  page.on("console", (m) => void (/Content Security Policy|Permissions policy/i.test(m.text()) && refused.push(m.text())));
  const at = await till(page.context());
  await named(page, "Pat");
  await page.goto("/shop");
  await page.locator(".shop-coins-buy").click();
  await expect(page.locator(".coins-pack:not(.greyed)").first()).toBeVisible();
  expect(at.scripts).toBe(0);
  const went = leaves(page);
  const { card, pay, msg, box, x, form, lead, reveal } = await openCard(page, true);
  await expect(card.locator(".coin-checkout-redirect")).toHaveText("Stripe takes the payment.");
  const steps = await page.evaluate(() => history.length);
  const cardBox = await card.boundingBox();
  let answer = () => {};
  at.hold = new Promise<void>((r) => (answer = r));
  await pay.click();
  await expect(msg).toHaveText("Opening Stripe…");
  await expect(pay).toBeDisabled();
  expect(await card.boundingBox()).toEqual(cardBox);
  answer();
  await expect(form.getByText("A stand-in for Stripe's form")).toBeAttached();
  await expect(card).toHaveCount(0);
  expect(at.checkouts).toEqual([{ pack: "coins-200", cents: 199, request: expect.stringMatching(/^[A-Za-z0-9_-]{8,64}$/), embedded: true }]);
  const frame = page.locator("iframe[name='stripe-form']");
  expect(await frame.evaluate((f: HTMLIFrameElement) => ({ ...f.dataset }))).toEqual({ key: "pk_test_stoodin", secret: "cs_test_window1_secret_x" });
  // The window is on the screen whole, with its ✕, and the form scrolls inside it, never the page or sideways.
  await box.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const [b, screen] = [(await box.boundingBox())!, page.viewportSize()!];
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(screen.width);
  expect(b.y + b.height).toBeLessThanOrEqual(screen.height);
  await expect(x).toBeInViewport({ ratio: 1 });
  await form.getByText("A stand-in for Stripe's form").scrollIntoViewIfNeeded();
  await expect(form.getByText("A stand-in for Stripe's form")).toBeInViewport();
  expect(await box.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollTop, scrollY])).toEqual([0, 0, 0]);
  // Nobody asks how it went while the form is open.
  await look(page);
  expect(at.asked).toEqual([]);

  await form.getByRole("button", { name: "Pay", exact: true }).click();
  // Stripe says it's done; the coins wait for the server's word.
  await expect(box).toHaveCount(0);
  await expect(lead).toHaveText(BUY_LINES.paidPending);
  await expect(reveal).toHaveCount(0);
  at.paid.add("cs_test_window1");
  await look(page);
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(lead).toHaveText("200 coins added.");
  await reveal.getByRole("button", { name: "OK" }).click();
  await look(page);
  await expect(reveal).toHaveCount(0);
  expect(went).toEqual([]);
  expect(refused).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { stoodIn?: unknown }).stoodIn)).toBeUndefined();
  // (The window's step went with it: the history is as long as it was, but for the step ahead that a closed one leaves.)
  expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(steps + 1);
  // Another Buy on the same page opens at once: the paid one isn't asked about again.
  await (await openCard(page, true)).pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  expect(at.checkouts.map((c) => c.after)).toEqual([undefined, undefined]);
  await x.click();
  await expect(box).toHaveCount(0);
  await back(page);
  await expect(page.getByTestId("coins-layer")).toHaveCount(0);
  await expect(page.locator(".shop-cards")).toBeVisible();
  await stays(page);
  expect(new URL(page.url()).pathname).toBe("/shop");
});

test("closed without paying: the ✕, Escape and one Back each close only the window and say nothing about money; a tap outside doesn't; the next Pay names the session before it; paid just before closing, the coins still show, or Pay says so", async ({ page }) => {
  const at = await till(page.context());
  await named(page, "Pat");
  const { box, x, form, lead, reveal } = await openCard(page);
  const opened = async () => {
    const card = await openCard(page, true);
    await card.pay.click();
    await expect(form.locator("#pay")).toBeVisible();
  };
  const closed = async () => {
    await expect(box).toHaveCount(0);
    await expect(page.getByTestId("coins-layer")).toBeVisible();
    await expect(lead).toHaveText("");
  };
  await page.locator(".coin-checkout").getByRole("button", { name: "Pay $1.99" }).click();
  await expect(form.locator("#pay")).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(box).toBeVisible();
  await x.click();
  await closed();
  await opened();
  await page.keyboard.press("Escape");
  await closed();
  await opened();
  await back(page);
  await closed();
  await stays(page);
  // Each names the one before it, so the server can say whether that one was paid; the server closes it (stripe.test.ts).
  expect(at.checkouts.map((c) => c.after)).toEqual([undefined, "cs_test_window1", "cs_test_window2"]);
  await expect.poll(() => at.asked.at(-1)).toBe("cs_test_window3");
  // Paid, and closed before Stripe's word came. Pay pressed before the server's is heard: the card says so, and opens nothing.
  at.offline = true;
  at.paid.add("cs_test_window3");
  const { pay, msg } = await openCard(page, true);
  await pay.click();
  await expect(msg).toHaveText(BUY_LINES.wentThrough);
  await expect(pay).toBeEnabled();
  await expect(box).toHaveCount(0);
  // Heard: the coins show.
  at.offline = false;
  await look(page);
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(lead).toHaveText("200 coins added.");
});

test("Stripe's own page in the same tab: with no publishable key (its script never asked for), when the script doesn't load, and when the form doesn't open; the server's refusal stays on the card", async ({ page }) => {
  const at = await till(page.context(), "");
  await named(page, "Pat");
  const toPage = async () => {
    const { card, pay } = await openCard(page);
    await pay.click();
    await page.waitForURL("https://checkout.stripe.com/**");
    await expect(card).toHaveCount(0);
  };
  await toPage();
  expect(at.scripts).toBe(0);
  expect(at.checkouts.map((c) => c.embedded)).toEqual([undefined]);

  await page.context().unrouteAll({ behavior: "ignoreErrors" });
  const keyed = await till(page.context());
  keyed.script = "down";
  await toPage();
  expect(keyed.checkouts.map((c) => c.embedded)).toEqual([undefined]);
  // The form doesn't open: the same Buy, asked again for Stripe's page, naming the session it had.
  keyed.script = "stuck";
  await toPage();
  const [, first, second] = keyed.checkouts;
  expect([first!.embedded, second!.embedded, second!.after, second!.request === first!.request]).toEqual([true, undefined, "cs_test_window2", true]);

  keyed.script = undefined;
  keyed.refuse = BUY_LINES.paused;
  const { card, pay, msg, box } = await openCard(page);
  await pay.click();
  await expect(msg).toHaveText(BUY_LINES.paused);
  await expect(pay).toBeEnabled();
  await expect(card).toBeVisible();
  await expect(box).toHaveCount(0);
});

test("reloaded in the middle, offline as it's paid, the account switched, and two game tabs: the server's word decides, and nothing opens twice", async ({ page, context }) => {
  const at = await till(context);
  await named(page, "Pat");
  // Reloaded: the shop, with no window. A bank's own page comes back to the address it always did.
  const first = await openCard(page);
  await first.pay.click();
  await expect(first.form.locator("#pay")).toBeVisible();
  await page.reload();
  await expect(page.locator(".shop-cards")).toBeVisible();
  await expect(first.box).toHaveCount(0);
  at.paid.add("cs_test_window1");
  await page.goto("/shop?paid=cs_test_window1");
  await expect(first.reveal).toHaveAttribute("data-total", "200");
  await first.reveal.getByRole("button", { name: "OK" }).click();
  await expect(first.reveal).toHaveCount(0);

  // Offline as Stripe says it's done: it says so, and asks again once the connection is back.
  await (await openCard(page, true)).pay.click();
  await expect(first.form.locator("#pay")).toBeVisible();
  at.offline = true;
  at.paid.add("cs_test_window2");
  await first.form.locator("#pay").click();
  await expect(first.lead).toHaveText("HunChess didn't answer. If you paid, your coins will still arrive. We'll keep checking.");
  at.offline = false;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(first.reveal).toBeVisible();
  await first.reveal.getByRole("button", { name: "OK" }).click();
  await expect(first.reveal).toHaveCount(0);

  // Another account by now: this one is told nothing was found, and gets no coins.
  await (await openCard(page, true)).pay.click();
  await expect(first.form.locator("#pay")).toBeVisible();
  at.switched = true;
  await first.form.locator("#pay").click();
  await expect(first.lead).toHaveText(BUY_LINES.paidUnknown);
  await expect(first.reveal).toHaveCount(0);
  at.switched = false;

  // Two game tabs: the second's checkout is the one that can be paid, and only its tab shows the coins.
  await (await openCard(page, true)).pay.click();
  await expect(first.form.locator("#pay")).toBeVisible();
  const other = await context.newPage();
  const theirs = await openCard(other);
  await theirs.pay.click();
  at.paid.add("cs_test_window5");
  await theirs.form.locator("#pay").click();
  await expect(theirs.reveal).toHaveAttribute("data-total", "200");
  await first.x.click();
  await expect.poll(() => at.asked.at(-1)).toBe("cs_test_window4");
  await look(page);
  await expect(first.reveal).toHaveCount(0);
  await expect(first.lead).toHaveText("");
});

test("a bank's check in Stripe's frame leaves its steps in the history: closed by the ✕, Escape, Back or paying, one Back then leaves the pop-up, with no Back that does nothing and none too far", async ({ page }) => {
  const at = await till(page.context());
  await named(page, "Pat");
  await page.goto("/shop");
  let n = 0;
  for (const by of ["x", "escape", "back", "back, then x", "paid"]) {
    for (const sends of [0, 1, 2]) {
      if (by === "back, then x" && !sends) continue;
      const { pay, form, box, x, reveal } = await openCard(page, true);
      await pay.click();
      await expect(form.locator("#pay")).toBeVisible();
      n++;
      await bankCheck(page, sends);
      if (by === "x") await x.click();
      else if (by === "escape") await x.press("Escape");
      else if (by === "paid") {
        at.paid.add(`cs_test_window${n}`);
        await form.locator("#pay").click();
        await reveal.getByRole("button", { name: "OK" }).click();
      } else {
        // (The browser goes back through the frame's own pages first.)
        const inFrame = by === "back" ? sends : 1;
        for (let i = sends - 1; i >= sends - inFrame; i--) {
          await back(page);
          await expect.poll(() => new URL(page.frame({ name: "stripe-form" })!.url()).search).toBe(i ? `?bank=${i}` : "");
          await expect(box).toBeVisible();
        }
        await (by === "back" ? back(page) : x.click());
      }
      await expect(box, `${by}, ${sends}`).toHaveCount(0);
      await expect(page.getByTestId("coins-layer")).toBeVisible();
      await back(page);
      await expect(page.getByTestId("coins-layer"), `${by}, ${sends}: one Back`).toHaveCount(0);
      await expect(page.locator(".shop-cards")).toBeVisible();
      await stays(page);
    }
  }
});

test("an earlier payment's late answer never takes the open form away: it's told once the window is closed", async ({ page }) => {
  const at = await till(page.context());
  await named(page, "Pat");
  const { pay, msg, form, x, box, lead, reveal } = await openCard(page);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  // Paid as it's closed, with our server out of reach; Pay says so, and the next one opens a form.
  at.offline = true;
  at.paid.add("cs_test_window1");
  await x.click();
  await openCard(page, true);
  await pay.click();
  await expect(msg).toHaveText(BUY_LINES.wentThrough);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  at.offline = false;
  await lookAndHear(page, 201);
  await expect(lead).not.toHaveText("200 coins added.");
  await expect(form.locator("#pay")).toBeVisible();
  await expect(reveal).toHaveCount(0);
  await x.click();
  await expect(box).toHaveCount(0);
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(lead).toHaveText("200 coins added.");
  await reveal.getByRole("button", { name: "OK" }).click();
  await expect(page.locator(".coin-first")).toHaveCount(0);

  // The same with the account's first purchase, and the open form paid too: its coins show, then the first purchase's words, once.
  await openCard(page, true);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  const [one, two] = [at.checkouts.length, at.checkouts.length + 2].map((n) => `cs_test_window${n}`);
  at.first = one;
  at.offline = true;
  at.paid.add(one!);
  await x.click();
  await openCard(page, true);
  await pay.click();
  await expect(msg).toHaveText(BUY_LINES.wentThrough);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  at.offline = false;
  const late = page.waitForResponse("**/api/buy/paid");
  await look(page);
  await (await late).finished();
  at.paid.add(two!);
  await form.locator("#pay").click();
  await reveal.getByRole("button", { name: "OK" }).click();
  await expect(page.getByText("Your refundable balance is always in your profile.")).toBeVisible();
});

test("the first purchase's words are owed until they're read: its answer still on its way as the next payment's form closes, they come once, after the coins, whichever answer is first and whether or not the next is paid", async ({ page }) => {
  const at = await till(page.context());
  await named(page, "Pat");
  const { pay, msg, form, x, box, lead, reveal } = await openCard(page);
  const words = page.locator(".coin-first");
  /** The first purchase paid as its form is closed, the next one's form open, and the first's answer asked for but held: sends it. */
  const between = async () => {
    await pay.click();
    await expect(form.locator("#pay")).toBeVisible();
    const one = `cs_test_window${at.checkouts.length}`;
    at.first = one;
    at.offline = true;
    at.paid.add(one);
    await x.click();
    await openCard(page, true);
    await pay.click();
    await expect(msg).toHaveText(BUY_LINES.wentThrough);
    await pay.click();
    await expect(form.locator("#pay")).toBeVisible();
    let send = () => {};
    at.slow = { session: one, until: new Promise<void>((r) => (send = r)) };
    at.offline = false;
    const asked = page.waitForRequest("**/api/buy/paid");
    await look(page);
    expect((await asked).postDataJSON()).toEqual({ session: one });
    return async () => {
      // (Heard by the page: the count is read again before it's told.)
      const read = page.waitForResponse("**/api/me");
      send();
      await (await read).finished();
    };
  };
  const once = async () => {
    await expect(words).toContainText("Your refundable balance is always in your profile.");
    await words.getByRole("button", { name: "OK" }).click();
    await expect(words).toHaveCount(0);
    await look(page);
    await expect(reveal).toHaveCount(0);
    await expect(words).toHaveCount(0);
  };

  // The first's answer, then the next's: the next one's coins, then the words.
  let send = await between();
  const two = `cs_test_window${at.checkouts.length}`;
  let next = () => {};
  const held = new Promise<void>((r) => (next = r));
  await page.route("**/api/buy/paid", async (r) => ((r.request().postDataJSON() as { session: string }).session === two && (await held), r.fallback()));
  at.paid.add(two);
  await form.locator("#pay").click();
  await expect(box).toHaveCount(0);
  await send();
  await expect(words).toHaveCount(0);
  next();
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(words).toHaveCount(0);
  await reveal.getByRole("button", { name: "OK" }).click();
  await once();

  // The next's first, its coins read already: the words come with the late answer.
  await openCard(page, true);
  send = await between();
  at.paid.add(`cs_test_window${at.checkouts.length}`);
  await form.locator("#pay").click();
  await reveal.getByRole("button", { name: "OK" }).click();
  await expect(words).toHaveCount(0);
  await send();
  await once();

  // The next closed without paying: the words all the same, and never over its form.
  await openCard(page, true);
  send = await between();
  await x.click();
  await expect(box).toHaveCount(0);
  await expect(lead).not.toHaveText(BUY_LINES.paidPending);
  await send();
  await once();
});

test("two payments' answers close together: a reveal that takes another's place counts its own coins; one replaced as it was asked about says its coins in the line box, with no reveal", async ({ page }) => {
  const at = await till(page.context());
  await named(page, "Pat");
  const { pay, msg, form, x, box, lead, reveal } = await openCard(page);
  const hold = (session: string) => {
    let send = () => {};
    at.slow = { session, until: new Promise<void>((r) => (send = r)) };
    return () => send();
  };
  /** The next Buy after one that was paid: Pay says so, and the next press opens a form. */
  const nextForm = async () => {
    await openCard(page, true);
    await pay.click();
    await expect(msg).toHaveText(BUY_LINES.wentThrough);
    await pay.click();
    await expect(form.locator("#pay")).toBeVisible();
  };
  // Paid as Stripe says; its answer is still on its way as the next form is closed.
  let send = hold("cs_test_window1");
  await pay.click();
  at.paid.add("cs_test_window1");
  await form.locator("#pay").click();
  await expect(lead).toHaveText("Checking your payment…");
  await nextForm();
  await x.click();
  await expect(box).toHaveCount(0);
  await expect(lead).toHaveText("");
  send();
  await expect(lead).toHaveText("200 coins added.");
  await expect(reveal).toHaveCount(0);

  // Both paid as their forms were closed, two packs: the first's reveal is open as the second's takes its place.
  await openCard(page, true);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  const [one, two] = [at.checkouts.length, at.checkouts.length + 2].map((n) => `cs_test_window${n}`) as [string, string];
  at.offline = true;
  at.paid.add(one);
  await x.click();
  await nextForm();
  at.offline = false;
  await lookAndHear(page, 401);
  at.coins = { [two]: 1100 };
  at.paid.add(two);
  send = hold(two);
  await x.click();
  await expect(reveal).toHaveAttribute("data-total", "200");
  send();
  await expect(reveal).toHaveAttribute("data-total", "1100");
  await expect(reveal).toHaveAttribute("data-cr", "done");
  await expect(page.getByTestId("coin-reveal-total")).toHaveText("1,100");
});

test("Chess Town never counts you away while Stripe's form is open over it, typing in it or in your bank's app; closed, the away clock starts again", async ({ page }) => {
  await till(page.context());
  await asSignedIn(page, "payaway");
  // (Out after 6 s idle or 4 s in the background.)
  await enterTown(page, "/town?sky=day&townafk=3,6,4&townroom=pay" + Math.random().toString(36).slice(2, 9));
  await page.waitForFunction(() => typeof (window as unknown as { __townHere?: unknown }).__townHere === "function");
  if (test.info().project.name === "desktop") await page.locator(".fd-side").getByRole("button", { name: "Shop & crates" }).click();
  else await page.locator(".town-bar").getByRole("button", { name: "Shop & crates" }).click();
  const { pay, form, box, x } = await openCard(page, true);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  const hide = (on: boolean) =>
    page.evaluate((on) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => on });
      document.dispatchEvent(new Event("visibilitychange"));
    }, on);
  await page.waitForTimeout(7_500);
  await expect(box).toBeVisible();
  await hide(true);
  await page.waitForTimeout(5_500);
  await hide(false);
  await expect(box).toBeVisible();
  await x.click();
  await expect(page.locator("canvas.town-canvas")).toHaveCount(1);
  await expect(page.locator("canvas.town-canvas")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByTestId("coins-layer")).toHaveCount(0);
});

test("a search goes on untouched under the window, from Pay to the coins", async ({ page }) => {
  const at = await till(page.context());
  await named(page, "Ann Pays");
  await page.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
  await page.goto(`/?nolanding&debug&pool=p${test.info().project.name.slice(0, 1)}${Math.random().toString(36).slice(2, 9)}`);
  await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await page.getByRole("button", { name: "Exit", exact: true }).click();
  await expect(page.locator(".fd-search-acts")).toBeVisible();
  await page.locator(test.info().project.name === "desktop" ? ".fd-side" : ".fd-top").getByRole("button", { name: "Shop & crates" }).click();
  const bar = page.locator(".dq-bar");
  await expect(bar).toContainText("Searching");
  const went = leaves(page);
  const { pay, form, reveal } = await openCard(page, true);
  await pay.click();
  at.paid.add("cs_test_window1");
  await form.locator("#pay").click();
  await reveal.getByRole("button", { name: "OK" }).click();
  await expect(bar).toContainText("Searching");
  expect(went).toEqual([]);
});

test("an opponent found as the payment is sent takes the screen, the window with it: the server is still asked, and the count read again with the coins", async ({ page, browser }) => {
  const at = await till(page.context());
  await named(page, "Ann Found");
  const pool = `/1v1?nolanding&pool=w${test.info().project.name.slice(0, 1)}${Math.random().toString(36).slice(2, 9)}`;
  await page.goto(pool);
  await page.locator(".dv-search").getByRole("button", { name: /^Back/ }).click();
  await page.locator(test.info().project.name === "desktop" ? ".fd-side" : ".fd-top").getByRole("button", { name: "Shop & crates" }).click();
  await expect(page.locator(".dq-bar")).toContainText("Searching");
  const { pay, form, box } = await openCard(page, true);
  await pay.click();
  await expect(form.locator("#pay")).toBeVisible();
  // (Sent to the bank and paid there; Stripe's own word never comes.)
  await bankCheck(page, 1);
  at.paid.add("cs_test_window1");
  const heard: string[] = [];
  page.on("response", (r) => void heard.push(new URL(r.url()).pathname));
  const other = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(other, "Bo Found");
  await other.goto(pool);
  await expect(page.getByTestId("coins-layer")).toHaveCount(0, { timeout: 30_000 });
  await expect(box).toHaveCount(0);
  await expect.poll(() => heard.indexOf("/api/buy/paid")).toBeGreaterThan(-1);
  await expect.poll(() => heard.slice(heard.indexOf("/api/buy/paid")).includes("/api/me")).toBe(true);
  expect(at.asked).toEqual(["cs_test_window1"]);
  await other.context().close();
});

test("in the fitted window (the game in a frame, fit.spec.ts) the form opens inside the frame, which may ask for a wallet's payment; paid, the coins show there", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "a phone's screen isn't fitted");
  await page.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.test.fit", "1");
    } catch {
      // (Stripe's frame, or a blank one: no storage.)
    }
  });
  const at = await till(page.context());
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/shop");
  const fit = page.locator("iframe#fit");
  await expect(fit).toHaveAttribute("allow", "payment");
  const g = page.frameLocator("iframe#fit");
  await g.locator(".shop-coins-buy").click();
  await g.locator(".coins-pack[data-pack='coins-200'] .coins-buy").click();
  await g.locator(".coin-checkout").getByRole("button", { name: "Pay $1.99" }).click();
  await expect(g.locator(".stripe-window")).toBeVisible();
  at.paid.add("cs_test_window1");
  await g.frameLocator("iframe[name='stripe-form']").locator("#pay").click();
  await expect(g.getByTestId("coin-reveal")).toHaveAttribute("data-total", "200");
  await expect(g.locator(".stripe-window")).toHaveCount(0);
  await expect(page).toHaveURL(/\/shop$/);
  // Again, closed by its ✕ after a bank's check, then by Back: each closes only the window, and one Back more only the pop-up.
  await g.getByTestId("coin-reveal").getByRole("button", { name: "OK" }).click();
  const open = async () => {
    await g.locator(".coins-pack[data-pack='coins-200'] .coins-buy").click();
    await g.locator(".coin-checkout").getByRole("button", { name: "Pay $1.99" }).click();
    await expect(g.frameLocator("iframe[name='stripe-form']").locator("#pay")).toBeVisible();
  };
  await open();
  await bankCheck(page, 2);
  await g.locator(".stripe-window").getByRole("button", { name: "Close" }).click();
  await expect(g.locator(".stripe-window")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (history.state as { pageLayer?: boolean }).pageLayer)).toBe(true);
  await open();
  await back(page);
  await expect(g.locator(".stripe-window")).toHaveCount(0);
  await expect(g.getByTestId("coins-layer")).toBeVisible();
  await back(page);
  await expect(g.getByTestId("coins-layer")).toHaveCount(0);
  await expect(g.locator(".shop-cards")).toBeVisible();
  await stays(page);
});
