import { BUY_LINES, PAYMENTS, checkoutLine, packOf } from "@chessroyale/core";
import { sessionEnded, type Sql, type User } from "./accounts.ts";
import { readCapped } from "./body.ts";
import { cond, requestId, type Cond } from "./ledger.ts";
import {
  adminLogRow,
  buyStatus,
  chargeback,
  creditPurchase,
  dashboardRefund,
  expireCheckout,
  firstPurchase,
  failedLine,
  handLine,
  orderNumber,
  pendingCheckouts,
  recordCheckout,
  refundUnclaimed,
  salesOpen,
  stalePending,
  voidReturned,
  type Credit,
} from "./purchases.ts";
import {
  atStripe,
  checkoutKey,
  createCheckout,
  expireSession,
  isStripeKey,
  isTestKey,
  listRefunds,
  paidSession,
  readSession,
  sessionOf,
  disputeStatus,
  stripeOf,
  stripeRefunds,
  verifySignature,
  type CheckoutSession,
  type Stripe,
  type StripeEnv,
} from "./stripe.ts";
import { type WaysIn } from "./signed-in.ts";

/**
 * Buying coins through Stripe (payments PR 8, Dec 13; the design's section 1; docs/areas/payments.md; the calls: stripe.ts). Every
 * write goes through purchases.ts (its rule, its statements); this file only decides when.
 *   - **The checkout** (POST /api/buy/checkout, startCheckout): who may buy is checked before anything is made at Stripe, then the
 *     account's pending checkouts are closed at Stripe (one paid meanwhile is credited, and the Buy says so and stops there), then the
 *     session is made, then recordCheckout (its statement holds the rule); refused there, the new session is expired. Only then does its URL
 *     reach the browser.
 *   - **Credit once, from Stripe's word** (settle): the webhook, the return trip (`/shop?paid=<session>`) and the sweep all read the
 *     session from Stripe and hand it to creditPurchase (op `pay:<ref>`), so whichever comes first credits and the rest change nothing.
 *     Coins never come from the redirect's word. A payment we didn't credit (`unclaimed`: a card from elsewhere, no account) is refunded
 *     at once.
 *   - **The webhook** (POST /api/stripe/webhook): its signature checked (stripe.ts verifySignature) before anything is read from it.
 *   - **PAUSE_PAYMENTS** stops new checkouts only: the webhook, the return check, the sweep and refunds never consult it.
 */

const MIN = 60_000;

/** The env the checkout reads: Stripe's keys and the test switches (admin.ts AdminEnv has them all). */
export type CheckoutEnv = StripeEnv & { SALES_TEST?: string; TEST_SWITCHES?: string };

/**
 * Coin packs on sale to this account here (Dec 13, Eric: "he wants to do test payments with Stripe";
 * docs/decisions/2026-12-13-stripe-test-mode.md). With a Stripe key: a **test** key (sk_test_) sells to admins only (ADMIN_EMAILS: Eric
 * on the private site), whatever PAYMENTS.live says, so turning `live` on before the live key is in never sells free coins to players
 * (the review's S2); a live key sells to everyone while PAYMENTS.live is on, else to nobody. With no key only the
 * stand-in can take a payment, so only a test server sells (salesOpen: SALES_TEST or PAYMENTS.live); anywhere else nothing is on sale
 * (Dec 26: with `live` on and no key, every Buy opened a checkout that couldn't be paid).
 */
export function salesFor(env: CheckoutEnv, admin: boolean): boolean {
  const key = env.STRIPE_SECRET_KEY;
  if (!isStripeKey(key)) return checkoutKind(env) === "stand-in" && salesOpen(env);
  return isTestKey(key) ? admin : PAYMENTS.live;
}

/** How this server takes payment: Stripe's page (a key is set), the stand-in (TEST_SWITCHES, no key), or not at all. */
export const checkoutKind = (env: CheckoutEnv): "stripe" | "stand-in" | "none" =>
  isStripeKey(env.STRIPE_SECRET_KEY) ? "stripe" : env.TEST_SWITCHES === "1" ? "stand-in" : "none";

/** Packs on sale here with a test key: the coin screen says "Test mode: no real money." */
export const testMode = (env: CheckoutEnv, onSale: boolean): boolean => onSale && isTestKey(env.STRIPE_SECRET_KEY);

/** What a session read from Stripe did here: the credit's answer, or still open, or expired (and marked so). */
export type Settled = Credit | { ok: false; why: "open" | "expired" };

/**
 * A Checkout Session as Stripe has it now, applied here: expired → the row marked expired; complete → credited once (creditPurchase),
 * and a payment we didn't credit (the row `unclaimed`, just now or before) refunded at once (refundUnclaimed, by the row's status);
 * open → nothing yet.
 */
export async function applySession(sql: Sql, stripe: Stripe, s: CheckoutSession, now: number): Promise<Settled> {
  if (s.status === "expired") {
    await expireCheckout(sql, s.id);
    return { ok: false, why: "expired" };
  }
  if (s.status !== "complete") return { ok: false, why: "open" };
  const credit = await creditPurchase(sql, paidSession(s), now);
  const row = await sql.first<{ status: string }>("SELECT status FROM purchases WHERE session_id = ?", s.id);
  if (row?.status === "unclaimed") await refundUnclaimed(sql, s.id, now, stripeRefunds(stripe));
  return credit;
}

/** A pending checkout closed before a new one (one open at a time): expired at Stripe, or applied as it is there (paid meanwhile: credited). */
async function closeCheckout(sql: Sql, stripe: Stripe, id: string, now: number): Promise<void> {
  // (Not Stripe's: a stand-in's left pending. Nothing to close there.)
  if (!id.startsWith("cs_")) {
    await expireCheckout(sql, id);
    return;
  }
  await applySession(sql, stripe, await expireSession(stripe, id), now);
}

/** What a Buy says when an earlier checkout turns out paid (Dec 23): credited, or refunded at once. Null: it wasn't paid (or isn't the account's). */
async function paidWord(sql: Sql, stripe: Stripe, userId: string, id: unknown, now: number): Promise<string | null> {
  const r = await returnCheck(sql, stripe, userId, id, now);
  return r.status === "paid" ? BUY_LINES.wentThrough : r.message === BUY_LINES.paidRefunded ? r.message : null;
}

/**
 * What the checkout answers: Stripe's page, or what our window opens Stripe's form with (`secret`), and its session; or why not (its HTTP status; `reload`: the price shown is no longer the price;
 * `ended`: this Buy is over, as when an earlier checkout was paid, so the next press is a new one).
 */
export type CheckoutStart = { ok: true; url: string; session: string } | { ok: true; secret: string; session: string } | { ok: false; status: number; message: string; reload?: true; ended?: true };

/**
 * A Buy (POST /api/buy/checkout {pack, cents, request}): Stripe's page for the pack, for this account. In order:
 *   1. **Paused** (PAUSE_PAYMENTS): nothing is made at Stripe at all.
 *   2. The pack, and **the price shown is the price charged** (PR 7's delta review D2): `cents` must be the server's price now, else
 *      refused with `reload` and nothing made (the screen reads the packs again).
 *   3. **The last page this player was sent to** (`after`, its session, from the app; Dec 23): paid, the answer says so and no other page
 *      opens (`ended`). It comes before the rule, which that payment can change (the 16-17 month's cap).
 *   4. **Who may buy** (core's rule as buyStatus answers it, with the band question first): refused with its line, nothing made.
 *   5. Every pending checkout of the account's closed at Stripe; one paid meanwhile is credited, and the answer says so, as in 3.
 *   6. The session at Stripe (`embedded`: for our window, else for Stripe's page), then recordCheckout (the rule again, in its statement). Refused: the new session expired at Stripe, and
 *      the line.
 */
export async function startCheckout(
  sql: Sql,
  stripe: Stripe,
  user: Pick<User, "id"> & WaysIn,
  body: { pack?: unknown; cents?: unknown; request?: unknown; after?: unknown },
  c: { country: string | null; region: string | null; paused: boolean; onSale: boolean; origin: string; now: number; embedded?: boolean },
): Promise<CheckoutStart> {
  if (c.paused) return { ok: false, status: 409, message: BUY_LINES.paused };
  const pack = packOf(body.pack);
  if (!pack) return { ok: false, status: 409, message: BUY_LINES.noPack };
  if (body.cents !== pack.cents) return { ok: false, status: 409, message: BUY_LINES.priceChanged, reload: true };
  const request = requestId(body.request);
  if (!request) return { ok: false, status: 400, message: BUY_LINES.retry };
  const before = body.after === undefined ? null : await paidWord(sql, stripe, user.id, body.after, c.now);
  if (before) return { ok: false, status: 409, message: before, ended: true };
  const line = checkoutLine(await buyStatus(sql, user.id, c.country, c.now, c.paused, c.onSale, c.region), pack.id);
  if (line) return { ok: false, status: 409, message: line };
  let word: string | null = null;
  for (const id of await pendingCheckouts(sql, user.id)) {
    await closeCheckout(sql, stripe, id, c.now);
    word = (await paidWord(sql, stripe, user.id, id, c.now)) ?? word;
  }
  // (Credited by the webhook since `after` was looked at, so no longer pending.)
  if (!word && body.after !== undefined) word = await paidWord(sql, stripe, user.id, body.after, c.now);
  if (word) return { ok: false, status: 409, message: word, ended: true };
  // (Its own key: the window's checkout given up for Stripe's page may be asked for within the same second, with other parameters.)
  const made = await createCheckout(stripe, pack, c.origin, c.now, await checkoutKey(user.id, c.embedded ? `${request}:embedded` : request, c.now), c.embedded);
  const rec = await recordCheckout(sql, user, pack.id, made.id, c.now, c.country, c.paused, c.onSale, c.region);
  const opens = c.embedded ? made.client_secret : made.url;
  if (!rec.ok || !opens) {
    // (Refused (or Stripe gave no page): this session is closed, so it can never be paid.)
    await expireSession(stripe, made.id).catch(() => undefined);
    // (`ended`: pressed twice within a second, this page is the first press's, closed above, so the next press starts again.)
    return { ok: false, status: 409, message: rec.ok ? BUY_LINES.retry : rec.message, ...(!rec.ok && rec.message === BUY_LINES.ended ? { ended: true as const } : {}) };
  }
  return { ok: true, ...(c.embedded ? { secret: opens } : { url: opens }), session: made.id };
}

/** What the return trip answers the coin screen: the coins added (and whether it was the first purchase), still confirming, or why not. */
export type PaidAnswer = { status: "paid"; coins: number; first: boolean } | { status: "pending"; message: string } | { status: "ended"; message: string };

/**
 * The return trip (POST /api/buy/paid {session}; Stripe sends the buyer to `/shop?paid=<session>`): the account's own checkout only (any
 * other session, or none, answers as unknown). Still pending here (the webhook not in yet), the session is read from Stripe and applied
 * (settle), so the coins don't wait for the webhook; they never come from the redirect's word. Then the row says what happened.
 */
export async function returnCheck(sql: Sql, stripe: Stripe | null, userId: string, session: unknown, now: number): Promise<PaidAnswer> {
  const id = typeof session === "string" && /^cs_[A-Za-z0-9_]{8,250}$/.test(session) ? session : null;
  const read = () => (id ? sql.first<{ user_id: string; status: string; coins: number; ref: string | null }>("SELECT user_id, status, coins, ref FROM purchases WHERE session_id = ?", id) : null);
  const row = await read();
  if (!id || !row || row.user_id !== userId) return { status: "ended", message: BUY_LINES.paidUnknown };
  if (row.status === "pending" && stripe) await applySession(sql, stripe, await readSession(stripe, id), now);
  const after = (await read()) ?? row;
  if (after.status === "pending") return { status: "pending", message: BUY_LINES.paidPending };
  if (after.status === "expired") return { status: "ended", message: BUY_LINES.paidEnded };
  // (A payment we didn't credit, refunded at once: its refunds row is kind `unclaimed`.)
  if (after.status === "unclaimed" || (await sql.first("SELECT 1 AS ok FROM refunds WHERE session_id = ? AND kind = 'unclaimed'", id))) return { status: "ended", message: BUY_LINES.paidRefunded };
  return { status: "paid", coins: after.coins, first: await firstPurchase(sql, userId) };
}

/**
 * The sweep for lost events (the review's m2; the Worker's 15-minute schedule): pending checkouts past their minutes and 5 more are
 * asked of Stripe, at most 20 a run, the oldest first: expired → marked so (a 16-17 buyer's month stops counting it); complete → credited
 * (or refunded at once, if we can't credit it). Answers how many it settled.
 */
export async function sweepCheckouts(sql: Sql, stripe: Stripe, now: number, failed?: (e: unknown) => void): Promise<number> {
  let n = 0;
  for (const id of await stalePending(sql, now, 5 * MIN, 20)) {
    try {
      const r = await applySession(sql, stripe, await readSession(stripe, id), now);
      if (r.ok || r.why !== "open") n++;
    } catch (e) {
      failed?.(e);
    }
  }
  return n;
}

/**
 * A refund or a dispute of a payment we haven't heard was paid (Dec 24: Stripe sends its events in any order, and one can be lost): its
 * checkout is found at Stripe by the payment intent and applied first (applySession), so the refund or the dispute lands on it. It used to
 * be dropped as a payment not ours, and the coins still came. A payment that isn't ours: nothing.
 */
async function knowPayment(sql: Sql, stripe: Stripe, pi: string, now: number): Promise<void> {
  // (One `unclaimed` was cut off before its refund was written: applied again, so ours comes before one made by hand is booked.)
  if (await sql.first("SELECT 1 AS ok FROM purchases WHERE payment_intent = ? AND status != 'unclaimed'", pi)) return;
  const id = await sessionOf(stripe, pi);
  if (id && (await sql.first("SELECT 1 AS ok FROM purchases WHERE session_id = ?", id))) await applySession(sql, stripe, await readSession(stripe, id), now);
}

/** What the webhook's handler needs besides the request: the database, Stripe's calls, the live hub's forget and ops' alert. */
export interface WebhookDeps {
  sql: Sql | null;
  fetcher?: typeof fetch;
  /** A closed account forgotten by the live hub (its chat lines and presence), as Delete account's route does. */
  forget?: (userId: string) => Promise<unknown>;
  /** Something support must do by hand (a dispute closed won, a refund that failed): /admin/ops and the alerts. */
  alert?: (message: string) => void;
  now?: number;
}

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** An event as Stripe sends it (only what we read). */
interface StripeEvent {
  type?: string;
  livemode?: boolean;
  created?: number;
  data?: { object?: Record<string, unknown> };
}
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** A dispute the bank has really opened (Stripe's statuses): not an inquiry (`warning_…`), won or `prevented`. */
const REAL_DISPUTE = /^((appeal_)?(needs_response|under_review)|lost)$/;

/**
 * A `charge.dispute.*` event (Dec 24). **An inquiry** (status `warning_…`: the bank only asks about the payment, and no money has moved)
 * takes no coins, counts nothing and closes nothing: support is told once, with the day the bank wants its answer by, and once more when
 * it's over (`warning_closed`). Each is a payments_log row, once by its op_id; one that comes late, after the inquiry's end or a
 * dispute, says nothing. **A real dispute** is a chargeback (purchases.ts chargeback, once per purchase), whichever event says it first:
 * Stripe turns an inquiry into one under the same id, with no second `created` promised (docs: "transitions the inquiry to a full dispute
 * and debits your account"), so `updated`, `funds_withdrawn` and `closed` lost count too. `opened`: a `created` event's own time; else
 * when the money was taken (an inquiry is older than its dispute, and a refund pressed between the two came before the dispute). One the
 * bank opens again on the same purchase takes nothing more, and support is told once; after its chargeback was undone it's a new one. **`prevented`** takes and counts nothing, and support
 * is told once: Stripe's docs have prevention refund some disputes and block others, and don't say which this status is.
 */
async function heardDispute(sql: Sql, stripe: Stripe, event: StripeEvent, o: Record<string, unknown>, now: number, deps: WebhookDeps): Promise<void> {
  const id = str(o.id) ?? "?";
  const pi = str(o.payment_intent);
  const status = str(o.status) ?? "";
  const first = event.type === "charge.dispute.created";
  if (event.type === "charge.dispute.closed" && status === "won") {
    const won = pi ? await sql.first<{ session_id: string }>("SELECT session_id FROM purchases WHERE payment_intent = ?", pi) : null;
    deps.alert?.(
      won
        ? `stripe: dispute ${id} closed won (the buyer withdrew it, or the bank sided with us). Find order ${await orderNumber(won.session_id)} on the Payments tab (/admin/payments): if it's marked disputed there, Undo chargeback gives its coins back`
        : `stripe: dispute ${id} closed won, on a payment we have no order for: look at it in Stripe`,
    );
  }
  const asks = status.startsWith("warning_");
  const prevented = status === "prevented";
  if (!pi || !(asks || prevented || first || REAL_DISPUTE.test(status))) return;
  await knowPayment(sql, stripe, pi, now);
  const p = await sql.first<{ session_id: string; user_id: string; status: string }>("SELECT session_id, user_id, status FROM purchases WHERE payment_intent = ?", pi);
  if (!p) return;
  const order = await orderNumber(p.session_id);
  /** A line in the account's log, once by `op` (and only `when`): is it new, so support is told? */
  const fresh = async (op: string, action: string, detail: string, when: Cond = cond("1")) => {
    const row = adminLogRow("stripe", p.user_id, action, detail, now, cond(`NOT EXISTS (SELECT 1 FROM payments_log WHERE op_id = ?) AND ${when.sql}`, op, ...when.params), cond("?", op));
    return !!(await sql.first(`${row.sql} RETURNING 1 AS ok`, ...row.params));
  };
  if (prevented) {
    if (await fresh(`prevented:${id}`, "dispute prevented", `A dispute of order ${order} was prevented.`))
      deps.alert?.(`stripe: dispute ${id} of order ${order} was prevented. ${p.status === "disputed" ? "It took nothing more: the order's coins were taken by an earlier dispute" : "No coins were taken and nothing was counted"}. Look in Stripe whether the buyer got the money back, and don't send it twice`);
    return;
  }
  if (asks) {
    const open = cond("EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND status != 'disputed') AND NOT EXISTS (SELECT 1 FROM payments_log WHERE op_id = ?)", p.session_id, `inquiry-over:${id}`);
    if (status === "warning_closed") {
      if (await fresh(`inquiry-over:${id}`, "bank inquiry over", `The bank's question about order ${order} is over.`, open))
        deps.alert?.(`stripe: the bank's inquiry ${id} about order ${order} is over with no dispute: nothing to do`);
      return;
    }
    const due = (o.evidence_details as { due_by?: number | null } | undefined)?.due_by;
    const by = due ? new Date(due * 1000).toISOString().slice(0, 10) : null;
    const told = await fresh(`inquiry:${id}`, "bank inquiry", `The bank asked about order ${order}.${by ? ` It wants an answer by ${by}.` : ""}`, open);
    // (Under review: it has its answer already.)
    if (told && status === "warning_needs_response")
      deps.alert?.(`stripe: the bank asks about order ${order} (inquiry ${id}). No coins were taken. ${by ? `Answer it in Stripe's Dashboard by ${by}, or` : "The bank takes no answer, but you can"} refund the whole payment there, or it may become a chargeback`);
    return;
  }
  // (Undone since (purchases.ts undoChargeback): what Stripe says of this dispute now decides, as an event from before the bank decided may
  // come late. Taken back again, by an appeal or another dispute, it's a new chargeback.)
  const undone = !!(await sql.first("SELECT 1 AS ok FROM refunds WHERE session_id = ? AND kind = 'chargeback' AND status = 'won'", p.session_id));
  if (undone && !REAL_DISPUTE.test(await disputeStatus(stripe, id))) return;
  const seconds = (v: unknown) => (typeof v === "number" ? v * 1000 : null);
  const taken = (Array.isArray(o.balance_transactions) ? (o.balance_transactions as { created?: number }[]) : []).flatMap((t) => seconds(t.created) ?? []);
  const asked = !!(await sql.first("SELECT 1 AS ok FROM payments_log WHERE op_id = ?", `inquiry:${id}`));
  const opened = (!first && !undone && taken.length ? Math.min(...taken) : seconds(asked || undone ? event.created : o.created)) ?? now;
  const done = await chargeback(sql, { paymentIntent: pi }, now, str(o.id), opened);
  if (!done.ok && done.why === "retry") throw new Error("stripe webhook: a chargeback changed twice while it was recorded");
  if (done.ok && "closed" in done && done.closed) {
    sessionEnded();
    await deps.forget?.(p.user_id);
    for (const s of await pendingCheckouts(sql, p.user_id)) await closeCheckout(sql, stripe, s, now).catch(() => undefined);
  }
  if (undone && done.ok && "taken" in done) {
    deps.alert?.(`stripe: the bank took order ${order} back again (dispute ${id}) after its chargeback was undone. It's a new chargeback: ${done.taken} coins were taken${done.closed ? ", and it closed the account" : ""}`);
    return;
  }
  // (A chargeback is once per purchase, so one the bank opens again takes nothing: another dispute, or an appeal of this one.)
  const another = await sql.first("SELECT 1 AS ok FROM refunds WHERE session_id = ? AND kind = 'chargeback' AND status != 'won' AND stripe_ref != ?", p.session_id, id);
  const appeal = status.startsWith("appeal_");
  if ((another || (appeal && !undone)) && (await fresh(`${appeal ? "appeal" : "again"}:${id}`, "disputed again", `Order ${order} was disputed again.`)))
    deps.alert?.(`stripe: the bank disputes order ${order} again (${appeal ? "an appeal of dispute" : "dispute"} ${id}). Its coins were taken the first time, so nothing more was. Undo chargeback works once the bank has closed every dispute of it in our favor`);
}

/**
 * POST /api/stripe/webhook (Stripe's servers; Cloudflare Access must let this one path through). The signature first (stripe.ts
 * verifySignature: every v1, constant time, 300 s), with no session, cookie or origin. No webhook secret (or key, or database): 503, and
 * the return check still credits (it reads the session itself). A bad or old signature: 400 and nothing read. An event of the other mode
 * (a live event to a test key) is ignored. Every handler is once by its own key (the credit's op, the expire's status, a dispute's op, a
 * Dashboard refund's Stripe id), so a replay within the 300 s or Stripe's retries change nothing. A handler that throws answers 500, and
 * Stripe sends the event again.
 *   - `checkout.session.completed` / `async_payment_succeeded`: the session read from Stripe and settled (applySession).
 *   - `checkout.session.expired`: the row marked expired (a paid one is never undone).
 *   - `charge.refunded`: each refund of the payment intent that isn't ours (no metadata `key`) recorded as a Dashboard refund, or, when it
 *     sends one of our own refunds' money by hand (pending, or failed at Stripe), that refund of ours settled with it (dashboardRefund). Once the
 *     whole payment is back, one of ours still pending is void (voidReturned).
 *   - `charge.dispute.created` / `updated` / `funds_withdrawn` / `closed`: a real dispute is a chargeback (one that closes the account has
 *     the live hub forget it and closes its open checkouts); an inquiry only tells support (heardDispute). Closed won: ops is alerted
 *     (an admin gives the coins back: the Payments tab's Undo chargeback).
 *   - A refund (one that failed too) or a dispute before we've heard the payment went through: the payment first (knowPayment).
 *   - `refund.failed`: ops is told how much of it to send by hand, or to send nothing (failedLine).
 */
export async function handleStripeWebhook(request: Request, env: StripeEnv, deps: WebhookDeps): Promise<Response> {
  const stripe = stripeOf(env, deps.fetcher);
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !stripe || !deps.sql) return answer({ message: "Payments aren't set up here." }, 503);
  const sql = deps.sql;
  const now = deps.now ?? Date.now();
  const payload = await readCapped(request, 262_144);
  if (payload === null) return answer({ message: "Too big." }, 413);
  const checked = await verifySignature(payload, request.headers.get("stripe-signature"), secret, now);
  if (checked !== "ok") return answer({ message: checked === "old" ? "Signed too long ago." : "Bad signature." }, 400);
  let event: StripeEvent;
  try {
    event = JSON.parse(payload) as StripeEvent;
  } catch {
    return answer({ message: "Not JSON." }, 400);
  }
  if (typeof event.livemode === "boolean" && event.livemode === stripe.test) return answer({ ignored: "mode" });
  const o = event.data?.object ?? {};
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const id = str(o.id);
      if (id && (await sql.first("SELECT 1 AS ok FROM purchases WHERE session_id = ?", id))) await applySession(sql, stripe, await readSession(stripe, id), now);
      break;
    }
    case "checkout.session.expired": {
      const id = str(o.id);
      if (id) await expireCheckout(sql, id);
      break;
    }
    case "charge.refunded": {
      const pi = str(o.payment_intent);
      if (pi) await knowPayment(sql, stripe, pi, now);
      if (!pi || !(await sql.first("SELECT 1 AS ok FROM purchases WHERE payment_intent = ?", pi))) break;
      const all = await listRefunds(stripe, pi);
      const known = atStripe(all);
      let hand: string | null = null;
      // (The oldest first (Stripe lists the newest first), so a refund sent by hand for one of ours settles the oldest owed.)
      for (const [i, r] of [...all.entries()].reverse()) {
        if (known[i]!.key || !known[i]!.live) continue;
        const done = await dashboardRefund(sql, pi, { id: r.id, amount: r.amount, created: r.created }, now, known);
        if (!done.ok && done.why === "retry") throw new Error("stripe webhook: a Dashboard refund changed twice while it was recorded");
        hand = r.id;
      }
      // (What Stripe took, and what holds there now: the event's `refunded` may be older than a refund that failed since.)
      const charged = typeof o.amount === "number" ? o.amount : 0;
      await voidReturned(sql, pi, known.reduce((n, r) => n + (r.live ? r.amount : 0), 0), charged, known);
      // (Sent by hand for one of ours, but not its amount, whether settled here or by the retry: support is told what's left.)
      const line = hand && (await handLine(sql, pi, hand, known, charged, now));
      if (line) deps.alert?.(line);
      break;
    }
    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.funds_withdrawn":
    case "charge.dispute.closed":
      await heardDispute(sql, stripe, event, o, now, deps);
      break;
    case "refund.failed":
    case "refund.updated":
    case "charge.refund.updated":
      if (o.status === "failed") {
        const pi = str(o.payment_intent) ?? "";
        if (pi) await knowPayment(sql, stripe, pi, now);
        // (What Stripe took: a refund's event doesn't say.)
        const id = pi && (await sessionOf(stripe, pi));
        const took = id ? paidSession(await readSession(stripe, id)) : null;
        deps.alert?.(await failedLine(sql, pi, str(o.id) ?? "?", typeof o.amount === "number" ? o.amount : 0, pi ? atStripe(await listRefunds(stripe, pi)) : [], took ? took.subtotalCents + took.taxCents : Infinity, now));
      }
      break;
    default:
      break;
  }
  return answer({ ok: true });
}
