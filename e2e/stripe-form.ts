import type { BrowserContext, Page } from "@playwright/test";
import { BUY_LINES } from "@chessroyale/core";

/**
 * Stripe stood in for the checkout's window (Dec 30; stripe-window.spec.ts): its script, its form in a frame of its own (about the real
 * one's size), its page, the checkout's answer and the server's word on the payment. Nothing reaches Stripe.
 */
export type Till = {
  /** What Pay sent, and the sessions the server was asked about. */
  checkouts: { request: string; after?: string; embedded?: boolean }[];
  asked: string[];
  paid: Set<string>;
  /** The session whose payment is the account's first. */
  first?: string;
  /** Stripe's script asked for; `down`: it doesn't load, `stuck`: its form never opens. */
  scripts: number;
  script?: "down" | "stuck";
  hold?: Promise<void>;
  refuse?: string;
  offline?: boolean;
  /** The server's word on this session is on its way until `until`. */
  slow?: { session: string; until: Promise<void> };
  /** What a session's pack gives, when it isn't 200. */
  coins?: Record<string, number>;
  /** This page's account isn't the one that opened the checkout any more. */
  switched?: boolean;
};
const FORM = `<!doctype html><title>Stripe's form, stood in</title><style>
*{box-sizing:border-box}body{margin:0;padding:24px 20px;font:14px -apple-system,Arial,sans-serif;color:#30313d}label,b{display:block;margin:18px 0 6px;font-weight:600}
.f{height:44px;border:1px solid #d8d8df;border-radius:6px;padding:12px;color:#8a8a94}.r{display:flex}.r .f{flex:1}button{width:100%;height:44px;border:0;border-radius:6px;font:600 16px Arial;color:#fff;background:#0074d4;margin-top:24px}
.w{background:#000;margin-top:20px}h1{font-size:34px;margin:4px 0}small{display:block;text-align:center;margin-top:20px;color:#8a8a94}</style>
<div>200 coins</div><h1>$1.99</h1><button class="w">Apple Pay or Google Pay</button><label>Email</label><div class="f">email@example.com</div><b>Payment method</b>
<label>Card information</label><div class="f">1234 1234 1234 1234</div><div class="r"><div class="f">MM / YY</div><div class="f">CVC</div></div>
<label>Cardholder name</label><div class="f">Full name on card</div><label>Country or region</label><div class="f">United States</div><div class="f">ZIP</div>
<button id="pay" onclick="parent.postMessage('stood-in paid','*')">Pay</button><small>A stand-in for Stripe's form</small>`;
const script = (stuck: boolean) => `window.Stripe = (key) => ({ initEmbeddedCheckout: async ({ fetchClientSecret, onComplete }) => {
  ${stuck ? "await new Promise(() => {});" : ""}
  if (window.stoodIn) throw new Error("You cannot have multiple Embedded Checkout objects.");
  const f = document.createElement("iframe");
  f.name = "stripe-form"; f.dataset.key = key; f.dataset.secret = await fetchClientSecret();
  f.style.cssText = "display:block;border:0;width:100%;height:860px"; f.src = "https://js.stripe.com/v3/stood-in.html";
  const paid = (e) => e.data === "stood-in paid" && onComplete();
  window.stoodIn = f; addEventListener("message", paid);
  return { mount: (el) => el.append(f), destroy: () => { f.remove(); window.stoodIn = undefined; removeEventListener("message", paid); } };
} });`;

export async function till(ctx: BrowserContext, stripeKey: string | undefined = "pk_test_stoodin"): Promise<Till> {
  const at: Till = { checkouts: [], asked: [], paid: new Set(), scripts: 0 };
  await ctx.route("**/api/buy", async (r) => {
    const res = await r.fetch();
    const buy = (await res.json()) as { packs: object[] };
    await r.fulfill({ response: res, json: { ...buy, line: null, askBand: false, headsUp: false, checkout: "stripe", testMode: false, stripeKey, packs: buy.packs.map((p) => ({ ...p, line: null })) } });
  });
  await ctx.route("**/api/buy/checkout", async (r) => {
    const asked = r.request().postDataJSON() as Till["checkouts"][number];
    at.checkouts.push(asked);
    const session = `cs_test_window${at.checkouts.length}`;
    await at.hold;
    // (As the server: the last one paid, it says so instead of opening another.)
    if (asked.after && at.paid.has(asked.after)) return r.fulfill({ status: 409, json: { message: BUY_LINES.wentThrough, ended: true } });
    if (at.refuse) return r.fulfill({ status: 409, json: { message: at.refuse } });
    await r.fulfill({ json: asked.embedded ? { secret: `${session}_secret_x`, session } : { url: `https://checkout.stripe.com/c/pay/${session}`, session } });
  });
  await ctx.route("**/api/buy/paid", async (r) => {
    const { session } = r.request().postDataJSON() as { session: string };
    at.asked.push(session);
    if (at.offline) return r.abort();
    if (at.slow?.session === session) await at.slow.until;
    if (at.switched) return r.fulfill({ json: { status: "ended", message: BUY_LINES.paidUnknown } });
    // (As the server: a new checkout closes the one before it.)
    const closed = at.checkouts.length > Number(/\d+$/.exec(session)![0]);
    await r.fulfill({ json: at.paid.has(session) ? { status: "paid", coins: at.coins?.[session] ?? 200, first: session === at.first } : closed ? { status: "ended", message: BUY_LINES.paidEnded } : { status: "pending", message: BUY_LINES.paidPending } });
  });
  await ctx.route("https://js.stripe.com/v3/", (r) => (at.scripts++, at.script === "down" ? r.abort() : r.fulfill({ contentType: "text/javascript", body: script(at.script === "stuck") })));
  await ctx.route("https://js.stripe.com/v3/stood-in.html*", (r) => r.fulfill({ contentType: "text/html", body: FORM }));
  await ctx.route("https://checkout.stripe.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<title>Stripe</title><p>Stripe's page</p>" }));
  return at;
}

/** Stripe's frame sent to a page of the bank's and on (`times`): each is a step in the tab's history that stays after the frame is gone. */
export async function bankCheck(page: Page, times: number) {
  for (let i = 1; i <= times; i++) {
    const at = `https://js.stripe.com/v3/stood-in.html?bank=${i}`;
    const f = page.frame({ name: "stripe-form" })!;
    await Promise.all([f.waitForURL(at), f.evaluate((to) => void setTimeout(() => location.assign(to)), at)]);
  }
}

/** The coin pop-up's checkout card for the 200 pack, open and still. (`shop`: the page is there already.) */
export async function openCard(page: Page, shop = false) {
  if (!shop) await page.goto("/shop");
  if (!(await page.getByTestId("coins-layer").count())) await page.locator(".shop-coins-buy").click();
  await page.locator(".coins-pack[data-pack='coins-200'] .coins-buy").click();
  const card = page.locator(".coin-checkout");
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = page.locator(".stripe-window");
  return {
    card,
    pay: card.getByRole("button", { name: "Pay $1.99" }),
    cancel: card.getByRole("button", { name: "Cancel" }),
    msg: card.locator(".coin-dialog-msg"),
    box,
    x: box.getByRole("button", { name: "Close" }),
    form: page.frameLocator("iframe[name='stripe-form']"),
    lead: page.locator(".coins-lead"),
    reveal: page.getByTestId("coin-reveal"),
  };
}
