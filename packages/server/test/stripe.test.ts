import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BUY_LINES, PAYMENTS, REFUND_LINES, keyPrice, taxBack } from "@chessroyale/core";
import { buyKey, createGuest, createSession, ensureSchema, sessionsEndedSoFar, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { forgetSecrets, handleAccountApi } from "../src/api.ts";
import { applySession, handleStripeWebhook, returnCheck, salesFor, startCheckout, sweepCheckouts } from "../src/checkout.ts";
import { chargeback, claimRefund, creditPurchase, orderNumber, refundCoins, retryRefunds, stuckRefunds, type SendRefund } from "../src/purchases.ts";
import { PAY_LINES, undoOrder } from "../src/payments-admin.ts";
import { answerBand, recordCheckout } from "./buying.ts";
import { checkoutKey, disputeAsker, formBody, forgetTax, isTestKey, paidSession, publishableKey, readSession, refundSender, signPayload, stripeClient, stripeRefunds, verifySignature, type CheckoutSession } from "../src/stripe.ts";
import { deleteAccount } from "../src/account-data.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Stripe in test mode (Dec 13, payments PR 8; stripe.ts, checkout.ts; docs/decisions/2026-12-13-stripe-test-mode.md). No Stripe key
 * here: a fake Stripe answers with recorded Stripe-shaped payloads (the API's own field names), and the webhook's events are signed as
 * Stripe signs them. PAYMENTS.live is set by the tests it matters to: the checkout's own tests pass `onSale` as the route would for an admin with a
 * test key.
 */

const T0 = Date.UTC(2026, 11, 13, 12, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 86_400_000;
const KEY = "sk_test_51FakeKeyForTests";
const WHSEC = "whsec_testSigningSecret";
const ORIGIN = "https://hunchess.com";
const pack = (coins: number) => PAYMENTS.packs.find((p) => p.coins === coins)!;

async function world() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, db, d1 };
}
async function account(sql: Sql, email: string, now = T0): Promise<User & { token: string }> {
  const user = await signInWithIdentity(sql, (await createGuest(sql, now, "Player")).user, "email", email, {}, now);
  return { ...user, token: await createSession(sql, user.id, now) };
}
/** An account that may buy (its band answered 18+), packs on sale. */
async function buyer(sql: Sql, email: string, now = T0) {
  const u = await account(sql, email, now);
  expect(await answerBand(sql, u.id, "18+", "US", now, false, true)).toMatchObject({ ok: true });
  return u;
}
const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const rowOf = (sql: Sql, session: string) =>
  sql.first<{ status: string; remaining: number; refunded_cents: number; card_country: string | null; tax_cents: number }>(
    "SELECT status, remaining, refunded_cents, card_country, tax_cents FROM purchases WHERE session_id = ?",
    session,
  );

/** One request the fake Stripe saw: method, path, form params (decoded), headers. */
interface Seen {
  method: string;
  path: string;
  params: URLSearchParams;
  key: string | null;
  auth: string | null;
  version: string | null;
}

/**
 * A fake Stripe: Checkout Sessions (made, read, expired; paid by `pay`), Refunds (listed, made; idempotent by key), the tax settings.
 * Its answers are Stripe's shapes, recorded from its API reference: only the fields we read, plus a few beside them.
 */
function fakeStripe(opts: { tax?: "active" | "pending" } = {}) {
  const sessions = new Map<string, Record<string, unknown>>();
  const refunds: Record<string, unknown>[] = [];
  const disputes: { id: string; payment_intent: string; status: string }[] = [];
  const byKey = new Map<string, { sent: string; body: unknown }>();
  const seen: Seen[] = [];
  let n = 0;
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const fail = (status: number, code: string, message: string) => reply({ error: { type: "invalid_request_error", code, message } }, status);
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    const params = new URLSearchParams(method === "GET" ? url.search : String(init?.body ?? ""));
    const s: Seen = { method, path: url.pathname, params, key: headers.get("idempotency-key"), auth: headers.get("authorization"), version: headers.get("stripe-version") };
    seen.push(s);
    if (s.auth !== `Bearer ${KEY}`) return fail(401, "api_key_invalid", "Invalid API Key provided");
    // (As Stripe does: a key again with the same parameters answers as it did the first time, a session's state then too; with others, refused.)
    const had = s.key ? byKey.get(s.key) : undefined;
    if (had) return had.sent === params.toString() ? reply(had.body) : fail(400, "idempotency_key_in_use", "Keys for idempotent requests can only be used with the same parameters they were first used with.");
    const keep = (body: unknown) => (s.key && byKey.set(s.key, { sent: params.toString(), body: structuredClone(body) }), reply(body));
    if (method === "GET" && url.pathname === "/v1/tax/settings") return reply({ object: "tax.settings", status: opts.tax ?? "pending" });
    if (method === "GET" && url.pathname === "/v1/checkout/sessions")
      return reply({ object: "list", data: [...sessions.values()].filter((x) => (x.payment_intent as { id?: string } | null)?.id === params.get("payment_intent")), has_more: false, url: "/v1/checkout/sessions" });
    if (method === "POST" && url.pathname === "/v1/checkout/sessions") {
      const id = `cs_test_a1${String(++n).padStart(6, "0")}Fake`;
      const session = {
        id,
        object: "checkout.session",
        // (An embedded one has a secret for the app's form, and no page.)
        ...(params.get("ui_mode") === "embedded" ? { url: null, client_secret: `${id}_secret_Fake` } : { url: `https://checkout.stripe.com/c/pay/${id}#fidkdWxOYHwnPyd1blpxYHZxWjA0`, client_secret: null }),
        status: "open",
        payment_status: "unpaid",
        mode: "payment",
        livemode: false,
        currency: params.get("line_items[0][price_data][currency]"),
        amount_subtotal: Number(params.get("line_items[0][price_data][unit_amount]")),
        amount_total: Number(params.get("line_items[0][price_data][unit_amount]")),
        total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
        expires_at: Number(params.get("expires_at")),
        payment_intent: null,
        client_reference_id: params.get("client_reference_id"),
      };
      sessions.set(id, session);
      return keep(session);
    }
    const m = url.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)(\/expire)?$/);
    if (m) {
      const session = sessions.get(decodeURIComponent(m[1]!));
      if (!session) return fail(404, "resource_missing", "No such checkout.session");
      if (m[2]) {
        if (session.status !== "open") return fail(400, "checkout_session_not_open", "Only Checkout Sessions with a status of open can be expired.");
        session.status = "expired";
        return reply(session);
      }
      // (GET with expand[0]=payment_intent.latest_charge: the payment intent expanded, its latest charge too.)
      return reply(session);
    }
    if (method === "GET" && url.pathname === "/v1/refunds") {
      const pi = params.get("payment_intent");
      return reply({ object: "list", data: refunds.filter((r) => r.payment_intent === pi).reverse(), has_more: false, url: "/v1/refunds" });
    }
    if (method === "GET" && url.pathname === "/v1/disputes") return reply({ object: "list", data: disputes.filter((d) => d.payment_intent === params.get("payment_intent")), has_more: false, url: "/v1/disputes" });
    const dp = method === "GET" ? url.pathname.match(/^\/v1\/disputes\/([^/]+)$/) : null;
    if (dp) return disputes.some((d) => d.id === dp[1]) ? reply(disputes.find((d) => d.id === dp[1])) : fail(404, "resource_missing", "No such dispute");
    if (method === "POST" && url.pathname === "/v1/refunds") {
      // (No amount: the rest of the charge, as Stripe does: the session's total less what's refunded and holding.)
      const pi = params.get("payment_intent");
      const paid = [...sessions.values()].find((x) => (x.payment_intent as { id?: string } | null)?.id === pi);
      const total = paid ? Number(paid.amount_subtotal) + Number((paid.total_details as { amount_tax: number }).amount_tax) : 0;
      const rest = total - refunds.filter((x) => x.payment_intent === pi && x.status !== "failed").reduce((a, x) => a + Number(x.amount), 0);
      const r = { id: `re_test_${++n}Fake`, object: "refund", amount: params.has("amount") ? Number(params.get("amount")) : rest, currency: "usd", status: "succeeded", created: Math.floor(T0 / 1000), payment_intent: pi, metadata: { key: params.get("metadata[key]") } };
      refunds.push(r);
      return keep(r);
    }
    return fail(404, "resource_missing", `Unrecognized request URL (${method}: ${url.pathname})`);
  }) as typeof fetch;
  return {
    fetcher,
    seen,
    sessions,
    refunds,
    disputes,
    /** The buyer paid on Stripe's page: complete and paid, a payment intent with its charge (the card's country), the tax. */
    pay(id: string, o: { country?: string; tax?: number; subtotal?: number; currency?: string } = {}) {
      const session = sessions.get(id)!;
      const pi = `pi_test_${id.slice(-10)}`;
      Object.assign(session, {
        status: "complete",
        payment_status: "paid",
        ...(o.subtotal !== undefined ? { amount_subtotal: o.subtotal } : {}),
        ...(o.currency ? { currency: o.currency } : {}),
        total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: o.tax ?? 0 },
        payment_intent: { id: pi, object: "payment_intent", latest_charge: { id: `ch_test_${id.slice(-10)}`, object: "charge", payment_method_details: { type: "card", card: { brand: "visa", country: o.country ?? "US", last4: "4242" } } } },
      });
      return pi;
    },
    /** Stripe keeps a key's first answer 24 hours. */
    forgetKeys: () => byKey.clear(),
    /** A refund made by hand in Stripe's Dashboard (no metadata key), at `at`. */
    dashboardRefund(pi: string, amount: number, at = T0) {
      const r = { id: `re_test_${++n}Dash`, object: "refund", amount, currency: "usd", status: "succeeded", created: Math.floor(at / 1000), payment_intent: pi, metadata: {} };
      refunds.push(r);
      return r;
    },
    calls: (method: string, path: string | RegExp) => seen.filter((s) => s.method === method && (typeof path === "string" ? s.path === path : path.test(s.path))),
  };
}

/** A webhook request as Stripe sends it: the event's JSON, signed at `t` (seconds) with `secret`. */
async function hook(event: unknown, t = Math.floor(T0 / 1000), secret = WHSEC): Promise<Request> {
  const body = JSON.stringify(event);
  return new Request(`${ORIGIN}/api/stripe/webhook`, { method: "POST", body, headers: { "content-type": "application/json", "stripe-signature": await signPayload(body, secret, t) } });
}
/** A recorded event's shape: evt id, type, livemode false, data.object. */
const event = (type: string, object: Record<string, unknown>) => ({ id: `evt_test_${type.replace(/\W/g, "")}`, object: "event", api_version: "2024-06-20", livemode: false, type, created: Math.floor(T0 / 1000), data: { object } });
const env = { STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: WHSEC };
const ctx = (now = T0, o: Partial<{ paused: boolean; onSale: boolean; country: string | null; region: string | null }> = {}) => ({ country: "US", region: null, paused: false, onSale: true, origin: ORIGIN, now, ...o });

beforeEach(() => forgetTax());

describe("the webhook's signature (Stripe's scheme: HMAC-SHA256 of t.payload, every v1, constant time, 300 s)", () => {
  it("good, bad, old and replayed; a v1 among several; the header's other parts ignored", async () => {
    const payload = JSON.stringify(event("checkout.session.completed", { id: "cs_test_x" }));
    const t = Math.floor(T0 / 1000);
    const good = await signPayload(payload, WHSEC, t);
    expect(await verifySignature(payload, good, WHSEC, T0)).toBe("ok");
    // (Stripe sends a v0 and, while a secret rolls, two v1s: any v1 that matches.)
    const other = (await signPayload(payload, "whsec_other", t)).split(",")[1]!;
    expect(await verifySignature(payload, `${good.split(",")[0]},${other},v0=abc,${good.split(",")[1]}`, WHSEC, T0)).toBe("ok");
    // Bad: another secret, a changed body, a changed time, no v1, no header.
    expect(await verifySignature(payload, await signPayload(payload, "whsec_other", t), WHSEC, T0)).toBe("bad");
    expect(await verifySignature(payload.replace("cs_test_x", "cs_test_y"), good, WHSEC, T0)).toBe("bad");
    expect(await verifySignature(payload, good.replace(`t=${t}`, `t=${t + 1}`), WHSEC, T0)).toBe("bad");
    expect(await verifySignature(payload, `t=${t}`, WHSEC, T0)).toBe("bad");
    expect(await verifySignature(payload, null, WHSEC, T0)).toBe("bad");
    expect(await verifySignature(payload, good, "", T0)).toBe("bad");
    // Old: a recorded event replayed more than 300 s later is refused; within them it's good (and the handlers are once each: below).
    expect(await verifySignature(payload, good, WHSEC, T0 + 300_000)).toBe("ok");
    expect(await verifySignature(payload, good, WHSEC, T0 + 301_000)).toBe("old");
    expect(await verifySignature(payload, good, WHSEC, T0 - 301_000)).toBe("old");
  });

  it("the route: 400 for a bad or old signature (nothing read), 503 with no signing secret, a live event to a test key ignored", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const deps = { sql, fetcher: stripe.fetcher, now: T0 };
    const e = event("checkout.session.completed", { id: "cs_test_x" });
    expect((await handleStripeWebhook(await hook(e, Math.floor(T0 / 1000), "whsec_wrong"), env, deps)).status).toBe(400);
    expect((await handleStripeWebhook(await hook(e, Math.floor(T0 / 1000) - 400), env, deps)).status).toBe(400);
    expect((await handleStripeWebhook(await hook(e), { STRIPE_SECRET_KEY: KEY }, deps)).status).toBe(503);
    expect((await handleStripeWebhook(await hook({ ...e, livemode: true }), env, deps)).status).toBe(200);
    expect(stripe.seen).toEqual([]);
  });
});

describe("the checkout: what goes to Stripe, and what doesn't", () => {
  it("a session for the pack: mode payment, its price inline before tax, cards only, 31 minutes, back to the shop; no ledger id, email or account", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const ann = await buyer(sql, "ann@example.com");
    const r = await startCheckout(sql, stripeClient(KEY, stripe.fetcher), ann, { pack: "coins-520", cents: 499, request: "req-ann-00001" }, ctx());
    expect(r).toMatchObject({ ok: true, url: expect.stringMatching(/^https:\/\/checkout\.stripe\.com\//) });
    const [made] = stripe.calls("POST", "/v1/checkout/sessions");
    const p = Object.fromEntries(made!.params);
    expect(p).toEqual({
      mode: "payment",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": "499",
      "line_items[0][price_data][tax_behavior]": "exclusive",
      "line_items[0][price_data][product_data][name]": "520 HunChess coins",
      "payment_method_types[0]": "card",
      submit_type: "pay",
      success_url: `${ORIGIN}/shop?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${ORIGIN}/shop?paid=canceled`,
      expires_at: String(Math.floor(T0 / 1000) + 31 * 60),
    });
    expect(PAYMENTS.buyers.checkoutMinutes * 60).toBeGreaterThan(30 * 60);
    // The Idempotency-Key: from the account, the request id and the second (`expires_at` changes with it, and Stripe refuses a key sent
    // again with other parameters), hashed; another account gets another.
    expect(made!.key).toBe(await checkoutKey(ann.id, "req-ann-00001", T0));
    expect(made!.key).not.toContain(ann.id);
    expect(await checkoutKey("someone-else", "req-ann-00001", T0)).not.toBe(made!.key);
    expect(await checkoutKey(ann.id, "req-ann-00001", T0 + 1000)).not.toBe(made!.key);
    expect(made!.version).toBe("2024-06-20");
    // Nothing that names the ledger or the buyer.
    const ref = (await sql.first<{ ref: string }>("SELECT ref FROM purchases"))!.ref;
    const sent = JSON.stringify(stripe.seen.map((s) => [s.path, [...s.params], s.key]));
    for (const secret of [ref, ann.id, "ann@example.com"]) expect(sent).not.toContain(secret);
    expect(await sql.first("SELECT user_id, pack, cents, status FROM purchases")).toEqual({ user_id: ann.id, pack: "coins-520", cents: 499, status: "pending" });
  });

  it("for our window (Dec 30): the same session but embedded, no page to go to, back to the shop only after a bank's own page; its secret for the app; credited the same way", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    const buy = { pack: "coins-520", cents: 499, request: "req-ann-00001" };
    const embedded = { ...ctx(), embedded: true };
    const r = await startCheckout(sql, s, ann, buy, embedded);
    const [id] = [...stripe.sessions.keys()];
    expect(r).toEqual({ ok: true, secret: `${id}_secret_Fake`, session: id });
    // The form didn't open, so the same Buy goes to Stripe's page within the same second: a session of its own, the first closed.
    const page = await startCheckout(sql, s, ann, { ...buy, after: id }, ctx());
    expect(page).toMatchObject({ ok: true, url: expect.stringMatching(/^https:\/\/checkout\.stripe\.com\//) });
    const [a, b] = stripe.calls("POST", "/v1/checkout/sessions").map((c) => ({ ...Object.fromEntries(c.params) }));
    const { ui_mode, redirect_on_completion, return_url, ...same } = a!;
    expect({ ui_mode, redirect_on_completion, return_url }).toEqual({ ui_mode: "embedded", redirect_on_completion: "if_required", return_url: `${ORIGIN}/shop?paid={CHECKOUT_SESSION_ID}` });
    const { success_url: _to, cancel_url: _back, ...hosted } = b!;
    expect(same).toEqual(hosted);
    expect(stripe.sessions.get(id!)!.status).toBe("expired");
    // A second window while a first is open: the first is closed at Stripe, so only one can be paid; then paid, the coins are in once.
    const next = await startCheckout(sql, s, ann, buy, { ...embedded, now: T0 + 1000 });
    const ids = [...stripe.sessions.keys()];
    expect(ids.map((x) => stripe.sessions.get(x)!.status)).toEqual(["expired", "expired", "open"]);
    expect(next).toMatchObject({ ok: true, session: ids[2] });
    stripe.pay(ids[2]!);
    expect(await returnCheck(sql, s, ann.id, ids[2], T0 + 2000)).toEqual({ status: "paid", coins: 520, first: true });
    expect(await returnCheck(sql, s, ann.id, ids[2], T0 + 3000)).toMatchObject({ status: "paid" });
    expect(await coinsOf(sql, ann.id)).toBe(520);
    // Nothing kept: the secret is the buyer's alone.
    expect(JSON.stringify(await sql.first("SELECT * FROM purchases WHERE session_id = ?", ids[2]))).not.toContain("_secret_");
  });

  it("the publishable key (Dec 30): only one of the secret key's own kind, test with test and live with live", () => {
    const pair = (STRIPE_SECRET_KEY: string | undefined, STRIPE_PUBLISHABLE_KEY: string | undefined) => publishableKey({ STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY });
    expect(pair("sk_test_51A", "pk_test_51A")).toBe("pk_test_51A");
    expect(pair("sk_live_51A", "pk_live_51A")).toBe("pk_live_51A");
    for (const [secret, pk] of [["sk_test_51A", "pk_live_51A"], ["sk_live_51A", "pk_test_51A"], ["sk_live_51A", "sk_live_51A"], ["sk_test_51A", undefined], ["sk_test_51A", ""], [undefined, "pk_test_51A"]] as const) expect(pair(secret, pk)).toBeNull();
  });

  it("Stripe Tax only while the account has it on", async () => {
    const { sql } = await world();
    const on = fakeStripe({ tax: "active" });
    const ann = await buyer(sql, "ann@example.com");
    await startCheckout(sql, stripeClient(KEY, on.fetcher), ann, { pack: "coins-200", cents: 199, request: "req-tax-00001" }, ctx());
    expect(on.calls("POST", "/v1/checkout/sessions")[0]!.params.get("automatic_tax[enabled]")).toBe("true");
  });

  it("refused before Stripe is asked: paused, a price that changed (reload), the rule's line (the band question first, not on sale)", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    const fresh = await account(sql, "new@example.com");
    expect(await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-00000001" }, ctx(T0, { paused: true }))).toEqual({ ok: false, status: 409, message: BUY_LINES.paused });
    expect(await startCheckout(sql, s, ann, { pack: "coins-520", cents: 399, request: "req-00000001" }, ctx())).toEqual({ ok: false, status: 409, message: BUY_LINES.priceChanged, reload: true });
    expect(await startCheckout(sql, s, fresh, { pack: "coins-520", cents: 499, request: "req-00000001" }, ctx())).toEqual({ ok: false, status: 409, message: BUY_LINES.band });
    expect(await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-00000001" }, ctx(T0, { onSale: false }))).toEqual({ ok: false, status: 409, message: BUY_LINES.notOnSale });
    expect(await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-00000001" }, ctx(T0, { country: "FR" }))).toEqual({ ok: false, status: 409, message: BUY_LINES.country });
    expect(await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-00000001" }, ctx(T0, { country: "CA", region: "SK" }))).toEqual({ ok: false, status: 409, message: BUY_LINES.province });
    expect(stripe.calls("POST", "/v1/checkout/sessions")).toEqual([]);
    expect(await sql.first("SELECT COUNT(*) AS n FROM purchases")).toEqual({ n: 0 });
  });

  it("one checkout to pay at a time: a Buy again, the same or another, closes the open one at Stripe first and gets a page of its own", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    const a = await startCheckout(sql, s, ann, { pack: "coins-200", cents: 199, request: "req-first-001" }, ctx());
    const again = await startCheckout(sql, s, ann, { pack: "coins-200", cents: 199, request: "req-first-001" }, ctx(T0 + 1000));
    const b = await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-second-01" }, ctx(T0 + MIN));
    const ids = [...stripe.sessions.keys()];
    expect([a, again, b]).toEqual(ids.map((id) => ({ ok: true, url: stripe.sessions.get(id)!.url, session: id })));
    expect(ids.map((id) => stripe.sessions.get(id)!.status)).toEqual(["expired", "expired", "open"]);
    expect(await Promise.all(ids.map(async (id) => (await rowOf(sql, id))!.status))).toEqual(["expired", "expired", "pending"]);
  });

  /** A Buy whose page was paid, its coins not in yet. */
  async function paidUnseen(o: Parameters<ReturnType<typeof fakeStripe>["pay"]>[1] = {}) {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    const first = { pack: "coins-520", cents: 499, request: "req-first-001" };
    const a = await startCheckout(sql, s, ann, first, ctx());
    const session = a.ok ? a.session : "";
    stripe.pay(session, o);
    const buy = (body: object, now: number) => startCheckout(sql, s, ann, { ...first, ...body }, ctx(now));
    return { sql, stripe, s, ann, session, buy };
  }
  const WENT = { ok: false, status: 409, message: BUY_LINES.wentThrough, ended: true };

  it("the last one was paid (the browser's back from Stripe's page, then Pay): it says so with the coins in and opens no other page; Pay again does", async () => {
    // (Told by closing it: the same Buy, or another card's.)
    for (const body of [{}, { pack: "coins-200", cents: 199, request: "req-second-01" }]) {
      const { sql, stripe, ann, session, buy } = await paidUnseen();
      expect(await buy(body, T0 + MIN)).toEqual(WENT);
      expect((await rowOf(sql, session))!.status).toBe("paid");
      expect(await coinsOf(sql, ann.id)).toBe(520);
      expect(stripe.sessions.size).toBe(1);
      // On purpose, after the line: a page of its own.
      expect(await buy({ ...body, request: "req-third-001" }, T0 + 2 * MIN)).toMatchObject({ ok: true });
      expect([...stripe.sessions.values()].map((x) => x.status)).toEqual(["complete", "open"]);
      expect(await coinsOf(sql, ann.id)).toBe(520);
    }
  });

  it("paid, and the webhook was first: the Buy after it says so too (`after`, the page the player was last sent to), once; another account's says nothing", async () => {
    const { sql, stripe, s, ann, session, buy } = await paidUnseen();
    await applySession(sql, s, await readSession(s, session), T0 + 1000);
    expect(await coinsOf(sql, ann.id)).toBe(520);
    expect(await buy({ after: session }, T0 + MIN)).toEqual(WENT);
    expect(stripe.sessions.size).toBe(1);
    expect(await buy({ request: "req-second-01" }, T0 + 2 * MIN)).toMatchObject({ ok: true });
    const bo = await buyer(sql, "bo@example.com");
    expect(await startCheckout(sql, s, bo, { pack: "coins-200", cents: 199, request: "req-bo-000001", after: session }, ctx(T0 + 2 * MIN))).toMatchObject({ ok: true });
  });

  it("the webhook landing while a Buy is being checked: still said, and no other page", async () => {
    const { sql, stripe, s, ann, session } = await paidUnseen();
    // (Not paid yet as `after` is looked at; paid and credited as the rule is read, before the pending checkouts are.)
    Object.assign(stripe.sessions.get(session)!, { status: "open" });
    let once = true;
    const racing: Sql = {
      ...sql,
      async first<T>(...a: Parameters<Sql["first"]>) {
        if (once && String(a[0]).includes("buy_band")) {
          once = false;
          Object.assign(stripe.sessions.get(session)!, { status: "complete" });
          await applySession(sql, s, await readSession(s, session), T0 + MIN);
        }
        return sql.first<T>(...a);
      },
    };
    expect(await startCheckout(racing, s, ann, { pack: "coins-520", cents: 499, request: "req-first-001", after: session }, ctx(T0 + MIN))).toEqual(WENT);
    expect(once).toBe(false);
    expect([stripe.sessions.size, await coinsOf(sql, ann.id)]).toEqual([1, 520]);
  });

  it("the same Buy twice within a second: the second's page is the first's, closed by then, so it's told to start again, and does", async () => {
    const { sql } = await world();
    const s = stripeClient(KEY, fakeStripe().fetcher);
    const ann = await buyer(sql, "ann@example.com");
    const buy = (request: string) => startCheckout(sql, s, ann, { pack: "coins-200", cents: 199, request }, ctx());
    expect(await buy("req-first-001")).toMatchObject({ ok: true });
    expect(await buy("req-first-001")).toEqual({ ok: false, status: 409, message: BUY_LINES.ended, ended: true });
    expect(await buy("req-second-01")).toMatchObject({ ok: true });
  });

  it("left unpaid, then Pay again: a new page, the one before closed; a payment we refunded at once says that, and opens no other", async () => {
    const { sql, stripe, session, buy } = await paidUnseen({ country: "FR" });
    expect(await buy({ after: session }, T0 + MIN)).toEqual({ ok: false, status: 409, message: BUY_LINES.paidRefunded, ended: true });
    expect([stripe.sessions.size, stripe.refunds.length]).toEqual([1, 1]);
    const next = await buy({}, T0 + 2 * MIN);
    const open = next.ok ? next.session : "";
    expect(await buy({ after: open }, T0 + 3 * MIN)).toMatchObject({ ok: true });
    expect((await rowOf(sql, open))!.status).toBe("expired");
  });

  it("refused by recordCheckout after Stripe made the session (a hold landing meanwhile): that session is expired at Stripe", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const ann = await buyer(sql, "ann@example.com");
    // (The hold lands as Stripe makes the session: between the rule's read and recordCheckout's.)
    const racing = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await stripe.fetcher(input, init);
      if (String(input).endsWith("/v1/checkout/sessions")) await sql.run("UPDATE users SET hold_until = ? WHERE id = ?", T0 + 90 * 86_400_000, ann.id);
      return res;
    }) as typeof fetch;
    const r = await startCheckout(sql, stripeClient(KEY, racing), ann, { pack: "coins-200", cents: 199, request: "req-held-0001" }, ctx());
    expect(r).toEqual({ ok: false, status: 409, message: BUY_LINES.held });
    expect([...stripe.sessions.values()].map((x) => x.status)).toEqual(["expired"]);
    expect(await sql.first("SELECT COUNT(*) AS n FROM purchases")).toEqual({ n: 0 });
  });
});

describe("credit once: the webhook, the return trip and the sweep all read Stripe's word", () => {
  async function paidCheckout() {
    const w = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(w.sql, "ann@example.com");
    expect((await startCheckout(w.sql, s, ann, { pack: "coins-1100", cents: 999, request: "req-paid-0001" }, ctx())).ok).toBe(true);
    const id = [...stripe.sessions.keys()][0]!;
    return { ...w, stripe, s, ann, id };
  }

  it("two webhooks and a return check racing credit once; a replay later changes nothing; the row has the tax, payment intent and card country", async () => {
    const { sql, stripe, s, ann, id } = await paidCheckout();
    const pi = stripe.pay(id, { tax: 87 });
    const completed = event("checkout.session.completed", { id, object: "checkout.session", payment_status: "paid", status: "complete" });
    const deps = { sql, fetcher: stripe.fetcher, now: T0 + MIN };
    const [h1, h2, back] = await Promise.all([handleStripeWebhook(await hook(completed), env, deps), handleStripeWebhook(await hook(completed), env, deps), returnCheck(sql, s, ann.id, id, T0 + MIN)]);
    expect([h1.status, h2.status]).toEqual([200, 200]);
    expect(back).toEqual({ status: "paid", coins: 1100, first: true });
    expect(await coinsOf(sql, ann.id)).toBe(1100);
    expect(await sql.first("SELECT COUNT(*) AS n FROM ledger WHERE op_id LIKE 'pay:%' AND leg = 0")).toEqual({ n: 1 });
    expect(await rowOf(sql, id)).toEqual({ status: "paid", remaining: 1100, refunded_cents: 0, card_country: "US", tax_cents: 87 });
    expect(await sql.first("SELECT payment_intent FROM purchases")).toEqual({ payment_intent: pi });
    // The same event again (within its 300 s), and the return trip again: nothing more.
    expect((await handleStripeWebhook(await hook(completed, Math.floor(T0 / 1000) + 200), env, { ...deps, now: T0 + 3 * MIN })).status).toBe(200);
    expect(await returnCheck(sql, s, ann.id, id, T0 + 4 * MIN)).toEqual({ status: "paid", coins: 1100, first: true });
    expect(await coinsOf(sql, ann.id)).toBe(1100);
  });

  it("the return trip credits with no webhook (its secret missing: 503), and only for the account's own checkout; never from the redirect's word", async () => {
    const { sql, d1, stripe, s, ann, id } = await paidCheckout();
    expect(await returnCheck(sql, s, ann.id, id, T0 + MIN)).toEqual({ status: "pending", message: BUY_LINES.paidPending });
    stripe.pay(id);
    expect((await handleStripeWebhook(await hook(event("checkout.session.completed", { id })), { STRIPE_SECRET_KEY: KEY }, { sql, fetcher: stripe.fetcher, now: T0 + MIN })).status).toBe(503);
    const bo = await buyer(sql, "bo@example.com");
    expect(await returnCheck(sql, s, bo.id, id, T0 + MIN)).toEqual({ status: "ended", message: BUY_LINES.paidUnknown });
    expect(await returnCheck(sql, s, ann.id, "cs_test_madeUpSession", T0 + MIN)).toEqual({ status: "ended", message: BUY_LINES.paidUnknown });
    expect(await coinsOf(sql, ann.id)).toBe(0);
    // Through the API: POST /api/buy/paid {session}, the account's own.
    const res = await handleAccountApi(
      new Request(`${ORIGIN}/api/buy/paid`, { method: "POST", body: JSON.stringify({ session: id }), headers: { "content-type": "application/json", origin: ORIGIN, cookie: `hc_session=${ann.token}` } }),
      { DB: d1, ...env } as never,
      stripe.fetcher,
    );
    expect(await res!.json()).toEqual({ status: "paid", coins: 1100, first: true });
    expect(await coinsOf(sql, bo.id)).toBe(0);
  });

  it("a wrong currency or amount never credits: recorded unclaimed and the whole payment refunded at once, so the sweep stops reading it (PR 8's review, M1)", async () => {
    for (const wrong of [{ subtotal: 499 }, { currency: "cad" }]) {
      const { sql, stripe, s, ann, id } = await paidCheckout();
      const pi = stripe.pay(id, { ...wrong, tax: 40 });
      expect(await applySession(sql, s, await readSession(s, id), T0 + MIN)).toEqual({ ok: false, why: "mismatch" });
      expect(await returnCheck(sql, s, ann.id, id, T0 + MIN)).toEqual({ status: "ended", message: BUY_LINES.paidRefunded });
      expect(await coinsOf(sql, ann.id)).toBe(0);
      expect(await sql.first("SELECT COUNT(*) AS n FROM ledger")).toEqual({ n: 0 });
      // (Its payment intent kept, for a later dispute or Dashboard refund. Stripe is asked for no amount: all it took goes back.)
      expect(await sql.first("SELECT status, payment_intent FROM purchases")).toEqual({ status: "refunded", payment_intent: pi });
      expect(stripe.calls("POST", "/v1/refunds").map((c) => c.params.has("amount"))).toEqual([false]);
      expect(stripe.refunds).toEqual([expect.objectContaining({ payment_intent: pi, amount: (wrong.subtotal ?? 999) + 40, metadata: { key: `${id}:unclaimed` } })]);
      const reads = stripe.calls("GET", /^\/v1\/checkout\/sessions\//).length;
      expect(await sweepCheckouts(sql, s, T0 + 2 * 60 * MIN)).toBe(0);
      expect(stripe.calls("GET", /^\/v1\/checkout\/sessions\//).length).toBe(reads);
    }
  });

  it("a card from outside the US and Canada: never credited, refunded at once in full (price and tax), once", async () => {
    const { sql, stripe, s, ann, id } = await paidCheckout();
    const pi = stripe.pay(id, { country: "FR", tax: 50 });
    const deps = { sql, fetcher: stripe.fetcher, now: T0 + MIN };
    await Promise.all([handleStripeWebhook(await hook(event("checkout.session.completed", { id })), env, deps), returnCheck(sql, s, ann.id, id, T0 + MIN)]);
    expect(await coinsOf(sql, ann.id)).toBe(0);
    expect(await rowOf(sql, id)).toMatchObject({ status: "refunded", refunded_cents: 999, card_country: "FR" });
    expect(stripe.refunds).toEqual([expect.objectContaining({ payment_intent: pi, amount: 1049, metadata: { key: `${id}:unclaimed` } })]);
    expect(await sql.first("SELECT kind, cents, coins, status, stripe_ref FROM refunds")).toEqual({ kind: "unclaimed", cents: 999, coins: 0, status: "sent", stripe_ref: stripe.refunds[0]!.id });
    expect(await returnCheck(sql, s, ann.id, id, T0 + 2 * MIN)).toEqual({ status: "ended", message: BUY_LINES.paidRefunded });
    // It counts toward no hold.
    expect(await sql.first("SELECT refund_count FROM users WHERE id = ?", ann.id)).toEqual({ refund_count: 0 });
  });

  it("checkout.session.expired marks it expired; the sweep asks Stripe about lost events (expired, or paid: credited)", async () => {
    const { sql, stripe, s, ann, id } = await paidCheckout();
    const deps = { sql, fetcher: stripe.fetcher, now: T0 + 40 * MIN };
    stripe.sessions.get(id)!.status = "expired";
    expect((await handleStripeWebhook(await hook(event("checkout.session.expired", { id }), Math.floor((T0 + 40 * MIN) / 1000)), env, deps)).status).toBe(200);
    expect((await rowOf(sql, id))!.status).toBe("expired");
    // A paid one whose event never came: not yet at 31 + 4 minutes, then credited by the sweep.
    expect((await startCheckout(sql, s, ann, { pack: "coins-200", cents: 199, request: "req-sweep-001" }, ctx(T0 + 50 * MIN))).ok).toBe(true);
    const lost = [...stripe.sessions.keys()][1]!;
    stripe.pay(lost);
    expect(await sweepCheckouts(sql, s, T0 + 50 * MIN + 35 * MIN)).toBe(0);
    expect(await sweepCheckouts(sql, s, T0 + 50 * MIN + 37 * MIN)).toBe(1);
    expect((await rowOf(sql, lost))!.status).toBe("paid");
    expect(await coinsOf(sql, ann.id)).toBe(200);
  });
});

describe("refunds' money through Stripe (PR 9's seam)", () => {
  it("the call's shape: the payment's refunds listed first, then POST /v1/refunds with the payment intent, the amount and the key (header and metadata)", async () => {
    const stripe = fakeStripe();
    const send = stripeRefunds(stripeClient(KEY, stripe.fetcher));
    expect(await send({ session: "cs_test_x", paymentIntent: "pi_test_1", cents: 512, key: "cs_test_x:coins", paid: 1079 })).toEqual({ ok: true, ref: expect.stringMatching(/^re_test_/) });
    const [list, post] = stripe.seen;
    expect([list!.method, list!.path, list!.params.get("payment_intent")]).toEqual(["GET", "/v1/refunds", "pi_test_1"]);
    expect([post!.method, post!.path, post!.key, Object.fromEntries(post!.params)]).toEqual(["POST", "/v1/refunds", "cs_test_x:coins", { payment_intent: "pi_test_1", amount: "512", "metadata[key]": "cs_test_x:coins" }]);
    // Never twice, past Stripe's 24 hours too: one made with this key is the answer, and nothing is posted.
    const before = stripe.seen.length;
    expect(await send({ session: "cs_test_x", paymentIntent: "pi_test_1", cents: 512, key: "cs_test_x:coins", paid: 1079 })).toEqual({ ok: true, ref: stripe.refunds[0]!.id });
    expect(stripe.seen.slice(before).map((s) => s.method)).toEqual(["GET"]);
    // No payment intent: nothing sent (pending for support).
    expect(await send({ session: "cs_test_y", paymentIntent: null, cents: 512, key: "cs_test_y:coins", paid: 1079 })).toEqual({ ok: false });
    // The stand-in's purchases sent nothing; with no key, any other stays pending.
    expect(await refundSender(env, stripe.fetcher)({ session: "fake_abc", paymentIntent: null, cents: 5, key: "fake_abc:coins", paid: 1079 })).toEqual({ ok: true, ref: null });
    expect(await refundSender({})({ session: "cs_test_z", paymentIntent: "pi_z", cents: 5, key: "cs_test_z:coins", paid: 1079 })).toEqual({ ok: false });
  });

  it("the player's Refund sends the money through Stripe and keeps its refund id; nothing sent names the ledger", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-refund-01" }, ctx());
    const id = [...stripe.sessions.keys()][0]!;
    const pi = stripe.pay(id, { tax: 40 });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    const order = (await sql.first<{ n: string }>("SELECT session_id AS n FROM purchases"))!.n;
    const { orderNumber } = await import("../src/purchases.ts");
    expect(await refundCoins(sql, ann.id, await orderNumber(order), T0 + 2 * MIN, refundSender(env, stripe.fetcher))).toEqual({ ok: true, coins: 520, cents: 499, sent: true });
    expect(stripe.refunds).toEqual([expect.objectContaining({ payment_intent: pi, amount: 539, metadata: { key: `${id}:coins` } })]);
    expect(await sql.first("SELECT status, stripe_ref FROM refunds")).toEqual({ status: "sent", stripe_ref: stripe.refunds[0]!.id });
    const ref = (await sql.first<{ ref: string }>("SELECT ref FROM purchases"))!.ref;
    expect(JSON.stringify(stripe.seen.map((x) => [x.path, [...x.params], x.key]))).not.toContain(ref);
  });

  for (const gone of [false, true])
    for (const by of ["the player's Refund", "support's button"] as const)
      it(`${by}, Stripe's answer lost${gone ? " and the account deleted" : ""}: the retry finds the refund it made and never sends another, support's button too (Dec 23)`, async () => {
        const { sql } = await world();
        const stripe = fakeStripe();
        const s = stripeClient(KEY, stripe.fetcher);
        const ann = await buyer(sql, "ann@example.com");
        await startCheckout(sql, s, ann, { pack: "coins-520", cents: 499, request: "req-refund-02" }, ctx());
        const id = [...stripe.sessions.keys()][0]!;
        stripe.pay(id, { tax: 40 });
        await applySession(sql, s, await readSession(s, id), T0 + MIN);
        const order = await orderNumber(id);
        // (Stripe makes the refund, and its answer never arrives.)
        const lost = (async (input: RequestInfo | URL, init?: RequestInit) => {
          const res = await stripe.fetcher(input, init);
          if (init?.method === "POST" && String(input).endsWith("/v1/refunds")) throw new TypeError("connection lost");
          return res;
        }) as typeof fetch;
        const send = refundSender(env, lost);
        const pressed = by === "support's button" ? await claimRefund(sql, order, T0 + 2 * MIN, send) : await refundCoins(sql, ann.id, order, T0 + 2 * MIN, send);
        expect(pressed).toMatchObject({ ok: true, sent: false });
        if (gone) await deleteAccount(sql, ann, T0 + 3 * MIN);
        // Support presses while it's pending: refused, nothing asked of Stripe.
        const asked = stripe.seen.length;
        expect(await claimRefund(sql, order, T0 + 4 * MIN, refundSender(env, stripe.fetcher))).toEqual({ ok: false, message: REFUND_LINES.refunded });
        expect(stripe.seen).toHaveLength(asked);
        expect([await retryRefunds(sql, T0 + 15 * MIN, refundSender(env, stripe.fetcher)), await retryRefunds(sql, T0 + 30 * MIN, refundSender(env, stripe.fetcher))]).toEqual([1, 0]);
        expect(stripe.calls("POST", "/v1/refunds")).toHaveLength(1);
        expect(stripe.refunds).toEqual([expect.objectContaining({ amount: 539 })]);
        expect(await sql.first("SELECT status, stripe_ref FROM refunds")).toEqual({ status: "sent", stripe_ref: stripe.refunds[0]!.id });
      });

  it("charge.refunded: a refund made in Stripe's Dashboard takes the coins back once and counts; ours (with a key) are a no-op", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    await startCheckout(sql, s, ann, { pack: "coins-1100", cents: 999, request: "req-dash-0001" }, ctx());
    const id = [...stripe.sessions.keys()][0]!;
    const pi = stripe.pay(id, { tax: 80 });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    const deps = { sql, fetcher: stripe.fetcher, now: T0 + 2 * MIN };
    const refunded = event("charge.refunded", { id: "ch_test_1", object: "charge", payment_intent: pi, amount_refunded: 1079 });
    // Half the money (with its tax) back by hand: half the coins, part refunded, one count.
    stripe.dashboardRefund(pi, 539);
    await Promise.all([handleStripeWebhook(await hook(refunded), env, deps), handleStripeWebhook(await hook(refunded), env, deps)]);
    expect(await rowOf(sql, id)).toMatchObject({ status: "part_refunded", refunded_cents: 499, remaining: 0 });
    expect(await coinsOf(sql, ann.id)).toBe(1100 - 549);
    expect(await sql.first("SELECT refund_count FROM users WHERE id = ?", ann.id)).toEqual({ refund_count: 1 });
    // The rest by hand: in full, every coin not taken back yet.
    stripe.dashboardRefund(pi, 540);
    expect((await handleStripeWebhook(await hook(refunded), env, deps)).status).toBe(200);
    expect(await rowOf(sql, id)).toMatchObject({ status: "refunded", refunded_cents: 999 });
    expect(await coinsOf(sql, ann.id)).toBe(0);
    expect(await sql.all("SELECT kind, cents, coins, status FROM refunds ORDER BY cents")).toEqual([
      { kind: "dashboard", cents: 499, coins: 549, status: "sent" },
      { kind: "dashboard", cents: 500, coins: 551, status: "sent" },
    ]);
    // One of ours (metadata key) is never taken for a Dashboard refund.
    stripe.refunds.push({ id: "re_test_ours", object: "refund", amount: 1, status: "succeeded", payment_intent: pi, metadata: { key: `${id}:coins` } });
    expect((await handleStripeWebhook(await hook(refunded), env, deps)).status).toBe(200);
    expect(await sql.first("SELECT COUNT(*) AS n FROM refunds")).toEqual({ n: 2 });
  });

  /** A pack of 1,100 (tax 80) paid, a key bought with some of its coins, the rest refunded while Stripe doesn't answer: that refund pending. */
  async function pendingRefund(email: string) {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const who = await buyer(sql, email);
    await startCheckout(sql, s, who, { pack: "coins-1100", cents: 999, request: "req-hand-0001" }, ctx());
    const id = [...stripe.sessions.keys()][0]!;
    const pi = stripe.pay(id, { tax: 80 });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    expect(await buyKey(sql, who.id, "tap-hand-0001", T0 + 2 * MIN)).toMatchObject({ ok: true });
    const r = await refundCoins(sql, who.id, await orderNumber(id), T0 + 3 * MIN, async () => ({ ok: false }));
    expect(r).toMatchObject({ ok: true, coins: 1100 - keyPrice(), sent: false });
    const cents = r.ok ? r.cents : 0;
    const state = async () => ({
      row: await rowOf(sql, id),
      coins: await coinsOf(sql, who.id),
      counts: await sql.first("SELECT refund_count FROM users WHERE id = ?", who.id),
      refunds: await sql.all("SELECT kind, status, stripe_ref FROM refunds"),
    });
    return { sql, stripe, id, pi, money: cents + taxBack(80, cents, 999), state };
  }
  const refundedHook = async (pi: string, at: number) => hook(event("charge.refunded", { id: "ch_test_1", object: "charge", payment_intent: pi }), Math.floor(at / 1000));

  it("a Dashboard refund that sends one of our pending refunds' money settles ours: no second coin take, count or refunded_cents, and the stuck alert stops (PR 8's review, S1)", async () => {
    const { sql, stripe, pi, money, state } = await pendingRefund("ann@example.com");
    const before = await state();
    expect(before.row).toMatchObject({ status: "part_refunded" });
    // Past the retry's hours, the alert; support sends that money by hand in Stripe's Dashboard, and its webhook comes (twice).
    const later = T0 + 3 * MIN + PAYMENTS.refundRetryHours * 60 * MIN;
    expect(await stuckRefunds(sql, later)).toBe(1);
    const dash = stripe.dashboardRefund(pi, money, later);
    const alerts: string[] = [];
    const deps = { sql, fetcher: stripe.fetcher, now: later + MIN, alert: (m: string) => alerts.push(m) };
    await Promise.all([handleStripeWebhook(await refundedHook(pi, later + MIN), env, deps), handleStripeWebhook(await refundedHook(pi, later + MIN), env, deps)]);
    expect(await state()).toEqual({ ...before, refunds: [{ kind: "coins", status: "sent", stripe_ref: dash.id }] });
    expect(await stuckRefunds(sql, later + 2 * MIN)).toBe(0);
    expect([alerts, stripe.calls("POST", "/v1/refunds")]).toEqual([[], []]);
  });

  it("the retry never sends twice after support sent it by hand (its webhook late); one of ours that failed at Stripe is settled by one made by hand", async () => {
    const { sql, stripe, pi, money, state } = await pendingRefund("bo@example.com");
    const before = await state();
    // Within the retry's hours: sent by hand, then the retry lists the payment's refunds, takes that one as ours and posts nothing.
    const dash = stripe.dashboardRefund(pi, money, T0 + 10 * MIN);
    expect(await retryRefunds(sql, T0 + 15 * MIN, refundSender(env, stripe.fetcher))).toBe(1);
    expect(stripe.calls("POST", "/v1/refunds")).toEqual([]);
    expect(await state()).toEqual({ ...before, refunds: [{ kind: "coins", status: "sent", stripe_ref: dash.id }] });
    // Its webhook, late: recorded before, nothing booked.
    expect((await handleStripeWebhook(await refundedHook(pi, T0 + 16 * MIN), env, { sql, fetcher: stripe.fetcher, now: T0 + 16 * MIN })).status).toBe(200);
    expect(await state()).toEqual({ ...before, refunds: [{ kind: "coins", status: "sent", stripe_ref: dash.id }] });

    // Another: ours went to Stripe, which failed it later; support refunds it by hand (not the same amount: ops is told).
    const o = await pendingRefund("cy@example.com");
    expect(await retryRefunds(o.sql, T0 + 15 * MIN, refundSender(env, o.stripe.fetcher))).toBe(1);
    const ours = o.stripe.refunds[0]!;
    Object.assign(ours, { status: "failed" });
    const was = await o.state();
    const hand = o.stripe.dashboardRefund(o.pi, o.money - 1, T0 + 2 * DAY);
    const alerts: string[] = [];
    expect((await handleStripeWebhook(await refundedHook(o.pi, T0 + 2 * DAY), env, { sql: o.sql, fetcher: o.stripe.fetcher, now: T0 + 2 * DAY, alert: (m: string) => alerts.push(m) })).status).toBe(200);
    expect(await o.state()).toEqual({ ...was, refunds: [{ kind: "coins", status: "sent", stripe_ref: hand.id }] });
    expect(alerts).toEqual([expect.stringContaining(`refund ${hand.id} made by hand sent too little. Still to send by hand, taking no more coins: 1 cents in all`)]);
  });

  it("less sent by hand than ours was to: support is told what's left, and sending it takes no coins and doesn't count again (Dec 24)", async () => {
    // (The webhook settles ours, or the schedule's retry does before the webhook comes.)
    for (const retryFirst of [false, true]) {
      const { sql, stripe, pi, money, state } = await pendingRefund(`${retryFirst ? "bo" : "ann"}@example.com`);
      const before = await state();
      const alerts: string[] = [];
      const hears = async (at: number) => (await handleStripeWebhook(await refundedHook(pi, at), env, { sql, fetcher: stripe.fetcher, now: at, alert: (m) => alerts.push(m) })).status;
      const one = stripe.dashboardRefund(pi, money - 100, T0 + 10 * MIN);
      if (retryFirst) expect(await retryRefunds(sql, T0 + 15 * MIN, refundSender(env, stripe.fetcher))).toBe(1);
      expect(await hears(T0 + 16 * MIN)).toBe(200);
      expect(alerts).toEqual([expect.stringContaining(`refund ${one.id} made by hand sent too little. Still to send by hand, taking no more coins: 100 cents in all`)]);
      // As the alert asks, in two parts: the first says what's left, and nothing is taken or counted.
      stripe.dashboardRefund(pi, 40, T0 + 20 * MIN);
      expect(await hears(T0 + 21 * MIN)).toBe(200);
      expect(alerts[1]).toContain("no more coins: 60 cents in all");
      stripe.dashboardRefund(pi, 60, T0 + 22 * MIN);
      expect([await hears(T0 + 23 * MIN), await hears(T0 + 24 * MIN)]).toEqual([200, 200]);
      expect(alerts.length).toBe(2);
      expect({ ...(await state()), refunds: [] }).toEqual({ ...before, refunds: [] });
      expect(await sql.all("SELECT kind, cents, coins FROM refunds WHERE kind = 'dashboard'")).toEqual([{ kind: "dashboard", cents: 0, coins: 0 }, { kind: "dashboard", cents: 0, coins: 0 }]);
    }
  });

  /** 1,000 of 1,100 coins spent, the rest refunded (97 cents with its tax, not sent yet); then support sends `amount` by hand instead. */
  async function sentTooMuch(amount: number) {
    const d = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
    await sql1000(d.sql, d.who.id);
    const order = await orderNumber(d.id);
    expect(await refundCoins(d.sql, d.who.id, order, T0 + 2 * MIN, async () => ({ ok: false }))).toMatchObject({ ok: true, coins: 100, cents: 90, sent: false });
    const hand = d.stripe.dashboardRefund(d.pi, amount, T0 + 5 * MIN);
    expect(await d.hears("charge.refunded", { id: "ch_test_1" }, T0 + 6 * MIN)).toBe(200);
    expect(d.alerts).toEqual([expect.stringContaining(`refund ${hand.id} made by hand sent too much, by ${amount - 97} cents. The coins of the rest of order ${order} weren't taken: Refund in full takes them`)]);
    const claim = await claimRefund(d.sql, order, T0 + 10 * MIN, refundSender(env, d.stripe.fetcher));
    expect(claim).toMatchObject({ ok: true, coins: 1000, cents: 909, sent: true });
    expect(await d.hears("charge.refunded", { id: "ch_test_1" }, T0 + 11 * MIN)).toBe(200);
    expect(d.alerts.length).toBe(1);
    expect([(await rowOf(d.sql, d.id))!.status, await coinsOf(d.sql, d.who.id), await stuckRefunds(d.sql, T0 + 30 * DAY)]).toEqual(["refunded", -1000, 0]);
    return d;
  }
  /** 1,000 coins spent, all of them the purchase's. */
  const sql1000 = async (sql: Sql, id: string) => {
    await sql.run("UPDATE wallets SET coins = coins - 1000 WHERE user_id = ?", id);
    await sql.run("UPDATE purchases SET remaining = remaining - 1000 WHERE user_id = ?", id);
  };

  it("more sent by hand than ours was to: support is told the rest of the coins weren't taken, and Refund in full takes them, sending only what's left (Dec 24)", async () => {
    // (The whole payment: nothing is left to send, so the claim's money is void, never stuck.)
    const all = await sentTooMuch(1079);
    expect(await all.sql.first("SELECT status FROM refunds WHERE kind = 'claim'")).toEqual({ status: "void" });
    expect(all.stripe.calls("POST", "/v1/refunds")).toEqual([]);
    // (Part of it.)
    const part = await sentTooMuch(300);
    expect(await part.sql.first("SELECT status FROM refunds WHERE kind = 'claim'")).toEqual({ status: "sent" });
    expect(part.stripe.calls("POST", "/v1/refunds").map((c) => c.params.get("amount"))).toEqual(["779"]);
  });

  it("a payment whose amount isn't our price, partly sent back by hand: the rest goes back too, all of it, and nobody is told too much went (Dec 24)", async () => {
    // (Heard of the payment with Stripe working; or our refund fails first, and support's comes before the retry or after it stops.)
    for (const how of ["at once", "retried", "stuck"]) {
      const d = await paidUnheard("ann@example.com", { subtotal: 5000 });
      const down = (async (u: RequestInfo | URL, i?: RequestInit) => (i?.method === "POST" && String(u).endsWith("/v1/refunds") ? Promise.reject(new Error("down")) : d.stripe.fetcher(u, i))) as typeof fetch;
      if (how !== "at once") await applySession(d.sql, stripeClient(KEY, down), await readSession(d.s, d.id), T0 + MIN);
      const late = T0 + (how === "stuck" ? 5 * DAY : 5 * MIN);
      d.stripe.dashboardRefund(d.pi, 1200, late);
      expect(await d.hears("charge.refunded", { id: "ch_test_1", amount: 5000, refunded: false }, late + MIN), how).toBe(200);
      if (how === "stuck") {
        // (Still owed, so the stuck alert goes on until support has sent the rest; the schedule no longer does, so support is told how much.)
        expect(d.alerts.splice(0)).toEqual([expect.stringMatching(/too little\. Still to send by hand, taking no more coins: 3800 cents in all$/)]);
        expect(await stuckRefunds(d.sql, late + MIN)).toBe(1);
        d.stripe.dashboardRefund(d.pi, 3800, late + 2 * MIN);
        expect(await d.hears("charge.refunded", { id: "ch_test_1", amount: 5000, refunded: true }, late + 3 * MIN)).toBe(200);
      } else await retryRefunds(d.sql, late + 15 * MIN, refundSender(env, d.stripe.fetcher));
      expect(d.stripe.refunds.map((r) => r.amount), how).toEqual([1200, 3800]);
      expect([d.alerts, await stuckRefunds(d.sql, T0 + 30 * DAY), (await rowOf(d.sql, d.id))!.status, await coinsOf(d.sql, d.who.id)], how).toEqual([[], 0, "refunded", 0]);
    }
  });

  it("the same with less taken than our price: only what Stripe took goes back, and nobody is asked to send more (Dec 24)", async () => {
    const d = await paidUnheard("ann@example.com", { subtotal: 500 });
    d.stripe.dashboardRefund(d.pi, 100, T0 + 2 * MIN);
    for (const refunded of [false, true]) expect(await d.hears("charge.refunded", { id: "ch_test_1", amount: 500, refunded }, T0 + 3 * MIN)).toBe(200);
    expect([d.stripe.refunds.map((r) => r.amount), d.alerts]).toEqual([[100, 400], []]);
  });

  it("a payment never credited whose refund failed at Stripe: support is told what's left until all of it is back (Dec 24)", async () => {
    // (Ours failed; or support's own did, after ours was void or beside ours.)
    for (const [how, first] of [["ours", 0], ["by hand, all of it", 1079], ["by hand, a part", 300]] as const) {
      const d = await paidUnheard("ann@example.com", { country: "IE", tax: 80 });
      const hand = async (amount: number, at: number) => {
        const r = d.stripe.dashboardRefund(d.pi, amount, at);
        // (Stripe's docs don't say if a charge's `refunded` turns back when a refund fails.)
        await d.hears("charge.refunded", { id: "ch_test_1", amount: 1079, refunded: true }, at + MIN);
        return r;
      };
      const sent = first ? await hand(first, T0 + MIN) : (await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN), d.stripe.refunds[0]!);
      expect(d.alerts, how).toEqual([]);
      const gone = Number(sent.amount);
      Object.assign(sent, { status: "failed" });
      await d.hears("refund.failed", { id: sent.id, status: "failed", amount: gone }, T0 + DAY);
      const one = await hand(100, T0 + DAY + MIN);
      const two = await hand(gone - 101, T0 + DAY + 3 * MIN);
      await hand(1, T0 + DAY + 5 * MIN);
      const left = (r: { id: string }, n: number) => `stripe: refund ${r.id} made by hand sent too little. Still to send by hand, taking no more coins: ${n} cents in all`;
      expect(d.alerts, how).toEqual([`stripe: refund ${sent.id} failed, so its money didn't go back (any coins it took stay taken): send its ${gone} cents by hand in Stripe's Dashboard`, left(one, gone - 100), left(two, 1)]);
      expect([await coinsOf(d.sql, d.who.id), await d.counts()], how).toEqual([0, { counted: 0, chargebacks: 0 }]);
    }
  });

  it("all of a payment never credited sent back by hand, failed before we hear it was: ours still goes (Dec 24)", async () => {
    // (All of it failed, or only a part.)
    for (const parts of [[1079], [1000, 79]]) {
      const d = await paidUnheard("ann@example.com", { country: "IE", tax: 80 });
      const down = (async (u: RequestInfo | URL, i?: RequestInit) => (i?.method === "POST" && String(u).endsWith("/v1/refunds") ? Promise.reject(new Error("down")) : d.stripe.fetcher(u, i))) as typeof fetch;
      await applySession(d.sql, stripeClient(KEY, down), await readSession(d.s, d.id), T0 + MIN);
      const [one] = parts.map((n) => d.stripe.dashboardRefund(d.pi, n, T0 + 2 * MIN));
      Object.assign(one!, { status: "failed" });
      await d.hears("charge.refunded", { id: "ch_test_1", amount: 1079, refunded: true }, T0 + 3 * MIN);
      await retryRefunds(d.sql, T0 + 20 * MIN, refundSender(env, d.stripe.fetcher));
      expect(d.stripe.refunds.at(-1), String(parts)).toMatchObject({ amount: parts[0], metadata: { key: `${d.id}:unclaimed` } });
      expect(await d.sql.first("SELECT status FROM refunds WHERE kind = 'unclaimed'"), String(parts)).toEqual({ status: "sent" });
    }
  });

  it("one of ours sent while Stripe's list of refunds is on its way isn't missing: nobody is told to send it (Dec 24)", async () => {
    const d = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
    d.stripe.dashboardRefund(d.pi, 300, T0 + 2 * MIN);
    await d.hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + 3 * MIN);
    expect(await claimRefund(d.sql, await orderNumber(d.id), T0 + 4 * MIN, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    // (Stripe has answered, and before we read our rows the retry sends ours.)
    let once = true;
    const between = (async (u: RequestInfo | URL, i?: RequestInit) => {
      const answer = await d.stripe.fetcher(u, i);
      if (once && (i?.method ?? "GET") === "GET" && String(u).includes("/v1/refunds")) {
        once = false;
        expect(await retryRefunds(d.sql, T0 + 20 * MIN, refundSender(env, d.stripe.fetcher))).toBe(1);
      }
      return answer;
    }) as typeof fetch;
    const e = { ...event("charge.refunded", { payment_intent: d.pi, id: "ch_test_1", amount: 1079 }), created: Math.floor((T0 + 20 * MIN) / 1000) };
    expect((await handleStripeWebhook(await hook(e, e.created), env, { sql: d.sql, fetcher: between, now: T0 + 20 * MIN, alert: (m) => d.alerts.push(m) })).status).toBe(200);
    expect([once, d.stripe.refunds.map((r) => r.amount), d.alerts]).toEqual([false, [300, 778], []]);
  });

  it("two refunds of one purchase round their tax a cent short together: nobody is told to send it (Dec 24)", async () => {
    for (const tax of [41, 53, 67, 80, 99]) {
      const d = await paidUnheard("ann@example.com", { tax });
      await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
      await d.sql.run("UPDATE purchases SET remaining = 1000 WHERE session_id = ?", d.id);
      expect(await refundCoins(d.sql, d.who.id, await orderNumber(d.id), T0 + 2 * MIN, refundSender(env, d.stripe.fetcher))).toMatchObject({ ok: true, sent: true });
      expect(await claimRefund(d.sql, await orderNumber(d.id), T0 + 3 * MIN, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
      const { cents } = (await d.sql.first<{ cents: number }>("SELECT cents FROM refunds WHERE kind = 'claim'"))!;
      d.stripe.dashboardRefund(d.pi, cents + Math.floor((tax * cents) / 999), T0 + 4 * MIN);
      await d.hears("charge.refunded", { id: "ch_test_1", amount: 999 + tax }, T0 + 5 * MIN);
      expect(d.alerts, `tax ${tax}`).toEqual([]);
    }
  });

  it("a refund failed at Stripe while one of ours still goes by itself: support sends only what's missing beside it, or nothing (Dec 24)", async () => {
    const nothing = "Send nothing by hand";
    const paid = async (country = "US") => {
      const d = await paidUnheard("ann@example.com", { tax: 80, country });
      return { ...d, order: await orderNumber(d.id), fails: async (r: Record<string, unknown>, at: number) => (Object.assign(r, { status: "failed" }), await d.hears("refund.failed", { id: r.id, status: "failed", amount: r.amount }, at), d.alerts.at(-1)) };
    };
    const down: SendRefund = async () => ({ ok: false });
    // Ours is pending, and support's for it fails before we heard of it: ours goes by itself; past the retry's hours, it doesn't.
    for (const [at, says] of [[T0 + 60 * MIN, nothing], [T0 + 2 * DAY, "send its 1079 cents by hand"]] as const) {
      const d = await paid();
      await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
      await claimRefund(d.sql, d.order, T0 + 2 * MIN, down);
      expect(await d.fails(d.stripe.dashboardRefund(d.pi, 1079, T0 + 3 * MIN), at)).toContain(says);
    }
    // One made by hand and booked fails, and the rest is on its way from us: its own money is still to send.
    const b = await paid();
    await applySession(b.sql, b.s, await readSession(b.s, b.id), T0 + MIN);
    const one = b.stripe.dashboardRefund(b.pi, 540, T0 + 2 * MIN);
    await b.hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + 3 * MIN);
    await claimRefund(b.sql, b.order, T0 + 4 * MIN, down);
    expect(await b.fails(one, T0 + 5 * MIN)).toContain("send its 540 cents by hand");
    // Ours failed, its answer lost: Stripe answers its key with the failed one, so it doesn't go by itself.
    const c = await paid();
    await applySession(c.sql, c.s, await readSession(c.s, c.id), T0 + MIN);
    await claimRefund(c.sql, c.order, T0 + 2 * MIN, async (r) => (await refundSender(env, c.stripe.fetcher)(r), { ok: false }));
    expect(await c.fails(c.stripe.refunds[0]!, T0 + 3 * MIN)).toContain("send its 1079 cents by hand");
    // Sent again before we hear it failed: all of it is back.
    const again = await paid();
    await applySession(again.sql, again.s, await readSession(again.s, again.id), T0 + MIN);
    await claimRefund(again.sql, again.order, T0 + 2 * MIN, refundSender(env, again.stripe.fetcher));
    again.stripe.refunds[0]!.status = "failed";
    again.stripe.dashboardRefund(again.pi, 1079, T0 + 3 * MIN);
    expect(await again.fails(again.stripe.refunds[0]!, T0 + 4 * MIN)).toContain(nothing);
    // A payment never credited, ours pending: ours sends all that's left.
    const n = await paid("IE");
    await applySession(n.sql, stripeClient(KEY, (async (u: RequestInfo | URL, i?: RequestInit) => (i?.method === "POST" && String(u).endsWith("/v1/refunds") ? Promise.reject(new Error("down")) : n.stripe.fetcher(u, i))) as typeof fetch), await readSession(n.s, n.id), T0 + MIN);
    expect(await n.fails(n.stripe.dashboardRefund(n.pi, 500, T0 + 2 * MIN), T0 + 3 * MIN)).toContain(nothing);
  });

  it("support's own refund failed before we counted it: nothing was taken, and it's told to send it again if it's still meant (Dec 24)", async () => {
    const d = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
    const r = d.stripe.dashboardRefund(d.pi, 1079, T0 + 2 * MIN);
    Object.assign(r, { status: "failed" });
    await d.hears("refund.failed", { id: r.id, status: "failed", amount: 1079 }, T0 + 3 * MIN);
    await d.hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + 4 * MIN);
    expect(d.alerts).toEqual([`stripe: refund ${r.id} failed, so its money didn't go back, and our records don't count it. Send its 1079 cents by hand in Stripe's Dashboard, unless that's been done since`]);
    expect([(await rowOf(d.sql, d.id))!.status, await coinsOf(d.sql, d.who.id)]).toEqual(["paid", 1100]);
    // (On a payment the bank disputes, the money is the bank's.)
    await d.hears("charge.dispute.created", { id: "dp_test_9", created: opened, status: "needs_response" }, T0 + 5 * MIN);
    await d.hears("refund.failed", { id: r.id, status: "failed", amount: 1079 }, T0 + 6 * MIN);
    expect(d.alerts.slice(1)).toEqual([`stripe: refund ${r.id} failed, and the bank disputes its payment and has the money. Send nothing by hand before looking at the dispute in Stripe. If the bank closes it in our favor, send its ${r.amount} cents by hand then, unless that's been done since`]);
  });

  it("a payment above our price, cut off before its refund was written, then partly sent back by hand: the rest still goes (Dec 24)", async () => {
    const d = await paidUnheard("ann@example.com", { subtotal: 5000 });
    // (Known and never credited, with no refund of it written.)
    await creditPurchase(d.sql, paidSession(await readSession(d.s, d.id)), T0 + MIN);
    expect((await rowOf(d.sql, d.id))!.status).toBe("unclaimed");
    d.stripe.dashboardRefund(d.pi, 1200, T0 + 2 * MIN);
    await d.hears("charge.refunded", { id: "ch_test_1", amount: 5000 }, T0 + 3 * MIN);
    expect([d.stripe.refunds.map((r) => r.amount), (await rowOf(d.sql, d.id))!.status, d.alerts]).toEqual([[1200, 3800], "refunded", []]);
  });

  it("a refund by hand failed at Stripe: whatever is short is told, also when the one sent again went for another of ours (Dec 24)", async () => {
    // (A part sent by hand fails while the rest is on its way from us, and our retry hears of the one sent again first.)
    const { sql, stripe, s, id, pi, hears, alerts } = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    const one = stripe.dashboardRefund(pi, 540, T0 + 2 * MIN);
    await hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + 3 * MIN);
    Object.assign(one, { status: "failed" });
    await hears("refund.failed", { id: one.id, status: "failed", amount: 540 }, T0 + DAY);
    expect(await claimRefund(sql, await orderNumber(id), T0 + DAY + MIN, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    const two = stripe.dashboardRefund(pi, 540, T0 + DAY + 2 * MIN);
    await retryRefunds(sql, T0 + DAY + 20 * MIN, refundSender(env, stripe.fetcher));
    await hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + DAY + 21 * MIN);
    expect(alerts.slice(1)).toEqual([expect.stringContaining(`refund ${two.id} made by hand`)]);
    expect(alerts[1]).toMatch(/Still to send by hand.*: 539 cents in all$/);
    stripe.dashboardRefund(pi, 539, T0 + DAY + 30 * MIN);
    await hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + DAY + 31 * MIN);
    expect([alerts.length, (await rowOf(sql, id))!.status, await stuckRefunds(sql, T0 + 30 * DAY)]).toEqual([2, "refunded", 0]);
  });

  it("a whole refund of ours that Stripe says has gone back already is void (Dec 24)", async () => {
    const d = await paidUnheard("ann@example.com", { subtotal: 5000 });
    const says = (code: string) => (async (u: RequestInfo | URL, i?: RequestInit) => (i?.method === "POST" && String(u).endsWith("/v1/refunds") ? new Response(JSON.stringify({ error: { code } }), { status: 400 }) : d.stripe.fetcher(u, i))) as typeof fetch;
    const status = async () => (await d.sql.first<{ status: string }>("SELECT status FROM refunds"))!.status;
    await applySession(d.sql, stripeClient(KEY, says("charge_disputed")), await readSession(d.s, d.id), T0 + MIN);
    expect(await status()).toBe("pending");
    await retryRefunds(d.sql, T0 + 15 * MIN, refundSender(env, says("charge_already_refunded")));
    expect(await status()).toBe("void");
  });

  it("a Dashboard refund that failed at Stripe and is sent again takes its coins and counts once (Dec 24)", async () => {
    const { sql, stripe, s, who, id, pi, hears, counts, alerts } = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    const one = stripe.dashboardRefund(pi, 540, T0 + 2 * MIN);
    await hears("charge.refunded", { id: "ch_test_1" }, T0 + 3 * MIN);
    const state = async () => [await rowOf(sql, id), await coinsOf(sql, who.id), await counts()];
    const before = await state();
    expect(before.slice(1)).toEqual([550, { counted: 1, chargebacks: 0 }]);
    Object.assign(one, { status: "failed" });
    await hears("refund.failed", { id: one.id, status: "failed" }, T0 + DAY);
    const two = stripe.dashboardRefund(pi, 540, T0 + DAY + MIN);
    await hears("charge.refunded", { id: "ch_test_1" }, T0 + DAY + 2 * MIN);
    expect(await state()).toEqual(before);
    expect(await sql.all("SELECT kind, stripe_ref FROM refunds")).toEqual([{ kind: "dashboard", stripe_ref: two.id }]);
    expect(alerts.length).toBe(1);
  });

  /** A checkout paid at Stripe that we've not heard of yet. */
  async function paidUnheard(email: string, card: { country?: string; tax?: number; subtotal?: number } = {}) {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const who = await buyer(sql, email);
    await startCheckout(sql, s, who, { pack: "coins-1100", cents: 999, request: "req-late-0001" }, ctx());
    const id = [...stripe.sessions.keys()][0]!;
    const pi = stripe.pay(id, card);
    const alerts: string[] = [];
    const hears = async (type: string, object: Record<string, unknown>, now: number) =>
      (await handleStripeWebhook(await hook({ ...event(type, { payment_intent: pi, ...object }), created: Math.floor(now / 1000) }, Math.floor(now / 1000)), env, { sql, fetcher: stripe.fetcher, now, alert: (m) => alerts.push(m) })).status;
    const counts = async () => sql.first("SELECT refund_count AS counted, chargebacks FROM users WHERE id = ?", who.id);
    return { sql, stripe, s, who, id, pi, hears, counts, alerts };
  }
  const opened = Math.floor((T0 + 2 * MIN) / 1000);

  it("a refund or a dispute heard before the payment itself still lands on it: no coins stay (Dec 24)", async () => {
    const d = await paidUnheard("ann@example.com");
    expect(await d.hears("charge.dispute.created", { id: "dp_test_3", created: opened }, T0 + 3 * MIN)).toBe(200);
    expect(await d.hears("checkout.session.completed", { id: d.id }, T0 + 4 * MIN)).toBe(200);
    expect([(await rowOf(d.sql, d.id))!.status, await coinsOf(d.sql, d.who.id), await d.counts()]).toEqual(["disputed", 0, { counted: 1, chargebacks: 1 }]);

    const r = await paidUnheard("bo@example.com", { tax: 80 });
    r.stripe.dashboardRefund(r.pi, 1079, T0 + 2 * MIN);
    expect(await r.hears("charge.refunded", { id: "ch_test_1" }, T0 + 3 * MIN)).toBe(200);
    expect(await r.hears("checkout.session.completed", { id: r.id }, T0 + 4 * MIN)).toBe(200);
    expect([(await rowOf(r.sql, r.id))!.status, await coinsOf(r.sql, r.who.id)]).toEqual(["refunded", 0]);

    // (A card from abroad, whose whole payment support sent back before we heard of it: nothing to tell.)
    const f = await paidUnheard("cy@example.com", { country: "IE", tax: 80 });
    f.stripe.dashboardRefund(f.pi, 1079, T0 + 2 * MIN);
    expect(await f.hears("charge.refunded", { id: "ch_test_1" }, T0 + 3 * MIN)).toBe(200);
    expect([(await rowOf(f.sql, f.id))!.status, f.alerts, await f.sql.all("SELECT status FROM refunds WHERE status = 'pending'")]).toEqual(["refunded", [], []]);
  });

  it("a payment never credited (a card from abroad), disputed before our refund of it went: takes no coins and doesn't count (Dec 24)", async () => {
    const { sql, stripe, who, id, hears, counts } = await paidUnheard("ann@example.com", { country: "IE" });
    await sql.run("INSERT INTO wallets (user_id, coins) VALUES (?1, 500) ON CONFLICT (user_id) DO UPDATE SET coins = 500", who.id);
    // (Stripe refuses a refund of a disputed payment.)
    const refuses = (async (u: RequestInfo | URL, i?: RequestInit) => (i?.method === "POST" && String(u).endsWith("/v1/refunds") ? new Response(JSON.stringify({ error: { code: "charge_disputed" } }), { status: 400 }) : stripe.fetcher(u, i))) as typeof fetch;
    const s = stripeClient(KEY, refuses);
    await applySession(sql, s, await readSession(s, id), T0 + 3 * MIN);
    expect(await sql.first("SELECT kind, status FROM refunds")).toEqual({ kind: "unclaimed", status: "pending" });
    expect(await hears("charge.dispute.created", { id: "dp_test_4", created: opened }, T0 + 4 * MIN)).toBe(200);
    expect([(await rowOf(sql, id))!.status, await coinsOf(sql, who.id), await counts()]).toEqual(["disputed", 500, { counted: 0, chargebacks: 0 }]);
  });

  it("the whole payment sent back by hand before ours went: ours is void, so nothing retries it and the stuck alert stops (Dec 24)", async () => {
    const { sql, stripe, s, who, id, pi, hears, alerts } = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    stripe.dashboardRefund(pi, 1079, T0 + 2 * MIN);
    // (Refund pressed before we hear of it: Stripe has nothing left to send.)
    expect(await refundCoins(sql, who.id, await orderNumber(id), T0 + 5 * MIN, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    expect(await hears("charge.refunded", { id: "ch_test_1" }, T0 + 6 * MIN)).toBe(200);
    expect(await sql.first("SELECT status FROM refunds WHERE kind = 'coins'")).toEqual({ status: "void" });
    expect(alerts).toEqual([]);
    expect(await stuckRefunds(sql, T0 + 30 * DAY)).toBe(0);
    expect([(await rowOf(sql, id))!.status, await coinsOf(sql, who.id)]).toEqual(["refunded", 0]);
  });

  it("an account deleted as its dispute is written: the record kept names nobody (Dec 24)", async () => {
    const { sql, s, who, id } = await paidUnheard("ann@example.com", { country: "IE" });
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    let armed = true;
    const racing: Sql = { ...sql, batch: async (b) => (armed && ((armed = false), await deleteAccount(sql, who, T0 + 3 * MIN)), sql.batch(b)) };
    expect(await chargeback(racing, { session: id }, T0 + 3 * MIN, "dp_test_5", T0 + 2 * MIN)).toMatchObject({ ok: true, taken: 0 });
    expect(await sql.all("SELECT DISTINCT user_id FROM refunds")).toEqual([{ user_id: "deleted" }]);
    expect((await rowOf(sql, id))!.status).toBe("disputed");
  });

  /** A bank's inquiry as Stripe sends it (docs.stripe.com/disputes/how-disputes-work, "Inquiries"): a dispute whose status starts `warning_`. */
  const inquiry = (status: string, more: Record<string, unknown> = {}) => ({ id: "dp_test_ask", created: opened, status, evidence_details: { due_by: Math.floor((T0 + 9 * DAY) / 1000) }, balance_transactions: [], ...more });

  it("a bank's inquiry takes no coins and counts nothing: support is told once, by when, and once that it's over (Dec 24)", async () => {
    const { sql, who, id, hears, counts, alerts } = await paidUnheard("ann@example.com");
    const state = async () => [(await rowOf(sql, id))!.status, await coinsOf(sql, who.id), await counts()];
    const paid = ["paid", 1100, { counted: 0, chargebacks: 0 }];
    // (Heard before the payment, twice, and again once its answer is in.)
    for (const [type, status] of [["created", "warning_needs_response"], ["created", "warning_needs_response"], ["updated", "warning_under_review"], ["updated", "warning_needs_response"]] as const)
      expect(await hears(`charge.dispute.${type}`, inquiry(status), T0 + 3 * MIN)).toBe(200);
    expect(await state()).toEqual(paid);
    expect(alerts).toEqual([expect.stringMatching(/the bank asks about order \S+ \(inquiry dp_test_ask\).*by 2026-12-22/)]);
    for (const [type, status] of [["closed", "warning_closed"], ["closed", "warning_closed"], ["created", "warning_needs_response"]] as const)
      expect(await hears(`charge.dispute.${type}`, inquiry(status), T0 + 4 * MIN)).toBe(200);
    expect(alerts.slice(1)).toEqual([expect.stringMatching(/inquiry dp_test_ask about order \S+ is over/)]);
    expect(await state()).toEqual(paid);
  });

  it("an inquiry that becomes a dispute is a chargeback then, once, whichever event says so first (Dec 24)", async () => {
    for (const type of ["updated", "funds_withdrawn", "closed"]) {
      const { sql, who, id, hears, counts, alerts } = await paidUnheard("ann@example.com");
      const real = inquiry(type === "closed" ? "lost" : "needs_response");
      const swapped = type === "funds_withdrawn";
      if (!swapped) await hears("charge.dispute.created", inquiry("warning_needs_response"), T0 + 3 * MIN);
      for (const t of [type, "updated", "funds_withdrawn"]) expect(await hears(`charge.dispute.${t}`, real, T0 + DAY)).toBe(200);
      // (The inquiry's own event, late.)
      await hears("charge.dispute.created", inquiry("warning_needs_response"), T0 + DAY + MIN);
      expect([(await rowOf(sql, id))!.status, await coinsOf(sql, who.id), await counts()], type).toEqual(["disputed", 0, { counted: 1, chargebacks: 1 }]);
      expect(alerts.length, type).toBe(swapped ? 0 : 1);
    }
  });

  it("a refund pressed during the inquiry came before the dispute, so the dispute doesn't count (Dec 24)", async () => {
    // (When the money was taken, as the dispute says; or, with none listed yet, the event's own time, a second `created` too.)
    for (const [type, taken] of [["updated", [{ created: Math.floor((T0 + DAY) / 1000) }]], ["updated", []], ["created", []]] as const) {
      const { sql, s, who, id, hears, counts } = await paidUnheard("ann@example.com");
      await applySession(sql, s, await readSession(s, id), T0 + MIN);
      await sql.run("UPDATE wallets SET coins = coins - 100 WHERE user_id = ?", who.id);
      await hears("charge.dispute.created", inquiry("warning_needs_response"), T0 + 3 * MIN);
      expect(await refundCoins(sql, who.id, await orderNumber(id), T0 + 60 * MIN, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
      expect(await hears(`charge.dispute.${type}`, inquiry("needs_response", { balance_transactions: taken }), T0 + DAY)).toBe(200);
      expect([(await rowOf(sql, id))!.status, await counts()]).toEqual(["disputed", { counted: 1, chargebacks: 0 }]);
    }
  });

  it("a prevented dispute takes and counts nothing, and support is told once (Dec 24)", async () => {
    const { sql, who, id, hears, counts, alerts } = await paidUnheard("ann@example.com");
    for (const type of ["created", "created", "updated", "closed"]) expect(await hears(`charge.dispute.${type}`, inquiry("prevented"), T0 + 3 * MIN)).toBe(200);
    expect([(await rowOf(sql, id))!.status, await coinsOf(sql, who.id), await counts()]).toEqual(["paid", 1100, { counted: 0, chargebacks: 0 }]);
    expect(alerts).toEqual([expect.stringMatching(new RegExp(`dp_test_ask of order ${await orderNumber(id)} was prevented. No coins were taken`))]);
    // (Charged back before: its coins were.)
    await hears("charge.dispute.created", { id: "dp_test_a", created: opened, status: "needs_response" }, T0 + DAY);
    await hears("charge.dispute.created", { id: "dp_test_b", created: opened, status: "prevented" }, T0 + 2 * DAY);
    expect(alerts.slice(1)).toEqual([expect.stringContaining("was prevented. It took nothing more: the order's coins were taken by an earlier dispute")]);
    expect(await counts()).toEqual({ counted: 1, chargebacks: 1 });
  });

  it("a purchase the bank disputes again, or appeals: nothing more is taken, and support is told once each (Dec 24)", async () => {
    const { sql, id, hears, counts, alerts } = await paidUnheard("ann@example.com");
    const says = (n: string, status: string) => ({ id: n, created: opened, status });
    for (const [type, status] of [["created", "needs_response"], ["updated", "under_review"], ["closed", "won"]]) await hears(`charge.dispute.${type}`, says("dp_test_a", status!), T0 + DAY);
    expect(alerts).toEqual([expect.stringContaining("dp_test_a closed won")]);
    for (const type of ["created", "created", "funds_withdrawn"]) await hears(`charge.dispute.${type}`, says("dp_test_b", "needs_response"), T0 + 2 * DAY);
    for (const status of ["appeal_needs_response", "appeal_under_review"]) await hears("charge.dispute.updated", says("dp_test_a", status), T0 + 3 * DAY);
    const order = await orderNumber(id);
    expect(alerts.slice(1)).toEqual([expect.stringContaining(`disputes order ${order} again (dispute dp_test_b)`), expect.stringContaining(`disputes order ${order} again (an appeal of dispute dp_test_a)`)]);
    expect([(await rowOf(sql, id))!.status, await counts()]).toEqual(["disputed", { counted: 1, chargebacks: 1 }]);
  });

  /** A purchase of 1,100 coins paid, disputed (dp_test_a) and won, its chargeback undone by an admin. `says`: an event of a dispute, as Stripe has it now. */
  async function undoneOne(email: string) {
    const d = await paidUnheard(email);
    const says = async (id: string, status: string, at: number, type = "updated", now = status) => {
      const had = d.stripe.disputes.find((x) => x.id === id);
      if (had) had.status = now;
      else d.stripe.disputes.push({ id, payment_intent: d.pi, status: now });
      return d.hears(`charge.dispute.${type}`, { id, created: opened, status }, at);
    };
    const undo = async (at: number) => undoOrder(d.sql, "admin:eric@example.com", d.who.id, await orderNumber(d.id), "The bank sided with us", at, disputeAsker(env, d.stripe.fetcher), refundSender(env, d.stripe.fetcher));
    await says("dp_test_a", "needs_response", T0 + 3 * MIN, "created");
    expect(await undo(T0 + HOUR)).toBe(PAY_LINES.stillOpen);
    await says("dp_test_a", "won", T0 + DAY, "closed");
    expect(d.alerts.splice(0)).toEqual([expect.stringContaining(`Find order ${await orderNumber(d.id)} on the Payments tab (/admin/payments): if it's marked disputed there, Undo chargeback gives its coins back`)]);
    expect(await undo(T0 + DAY + MIN)).toMatch(/^Undid the chargeback .*: 1,100 coins given back/);
    const state = async () => [(await rowOf(d.sql, d.id))!.status, await coinsOf(d.sql, d.who.id), await d.counts()];
    expect(await state()).toEqual(["paid", 1100, { counted: 0, chargebacks: 0 }]);
    return { ...d, says, undo, state };
  }

  it("after a chargeback is undone: a late or repeated event of the dispute we won changes nothing (Dec 25)", async () => {
    const d = await undoneOne("ann@example.com");
    for (const [type, status] of [["created", "needs_response"], ["updated", "under_review"], ["funds_withdrawn", "needs_response"]] as const) expect(await d.says("dp_test_a", status, T0 + 2 * DAY, type, "won")).toBe(200);
    expect([await d.state(), d.alerts]).toEqual([["paid", 1100, { counted: 0, chargebacks: 0 }], []]);
    // (Stripe can't be asked: nothing is guessed, and Stripe sends the event again.)
    d.stripe.disputes.length = 0;
    await expect(d.hears("charge.dispute.updated", { id: "dp_test_a", created: opened, status: "needs_response" }, T0 + 2 * DAY)).rejects.toThrow("resource_missing");
    expect(await d.state()).toEqual(["paid", 1100, { counted: 0, chargebacks: 0 }]);
  });

  it("after a chargeback is undone: an appeal of it, or another dispute, is a new chargeback, told once, and can be undone too (Dec 25)", async () => {
    for (const [id, status, type] of [["dp_test_a", "appeal_needs_response", "updated"], ["dp_test_b", "needs_response", "created"]] as const) {
      const d = await undoneOne("ann@example.com");
      for (let i = 0; i < 2; i++) expect(await d.says(id, status, T0 + 3 * DAY + i * MIN, type)).toBe(200);
      expect(await d.state(), id).toEqual(["disputed", 0, { counted: 1, chargebacks: 1 }]);
      expect(d.alerts, id).toEqual([expect.stringContaining(`(dispute ${id}) after its chargeback was undone. It's a new chargeback: 1100 coins were taken`)]);
      expect(await d.sql.all("SELECT status, stripe_ref FROM refunds ORDER BY created_at")).toEqual([{ status: "won", stripe_ref: "dp_test_a" }, { status: "lost", stripe_ref: id }]);
      expect(await d.undo(T0 + 4 * DAY)).toBe(PAY_LINES.stillOpen);
      await d.says(id, "won", T0 + 5 * DAY, "closed");
      expect(await d.undo(T0 + 5 * DAY + MIN)).toMatch(/^Undid/);
      expect(await d.state(), id).toEqual(["paid", 1100, { counted: 0, chargebacks: 0 }]);
    }
  });

  /**
   * 1,100 coins ($9.99 + $0.80 tax), 550 spent. The player's Refund of the other 550 ($5.38 with tax) reaches Stripe after the bank's
   * dispute opened, and doesn't go (`lost`: Stripe made it and its answer never came). The chargeback stops it, and then the bank closes the
   * dispute in our favor.
   */
  async function stopped(lost = false) {
    const d = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
    await d.sql.run("UPDATE wallets SET coins = coins - 550 WHERE user_id = ?", d.who.id);
    await d.sql.run("UPDATE purchases SET remaining = remaining - 550 WHERE user_id = ?", d.who.id);
    const order = await orderNumber(d.id);
    const real = refundSender(env, d.stripe.fetcher);
    expect(await refundCoins(d.sql, d.who.id, order, T0 + 3 * MIN, async (r) => (lost && (await real(r)), { ok: false }))).toMatchObject({ ok: true, coins: 550, sent: false });
    await d.hears("charge.dispute.created", { id: "dp_test_a", created: opened, status: "needs_response" }, T0 + HOUR);
    expect([await coinsOf(d.sql, d.who.id), (await d.sql.first<{ status: string }>("SELECT status FROM refunds WHERE kind = 'coins'"))!.status]).toEqual([-550, "void"]);
    const win = async (at: number) => (d.stripe.disputes.push({ id: "dp_test_a", payment_intent: d.pi, status: "won" }), await d.hears("charge.dispute.closed", { id: "dp_test_a", status: "won" }, at), d.alerts.splice(0));
    const undo = (at: number) => undoOrder(d.sql, "admin:eric@example.com", d.who.id, order, "The bank sided with us", at, disputeAsker(env, d.stripe.fetcher), real);
    const heard = (at: number) => d.hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, at);
    /** The money the buyer has back, the coins, and what's still owed. */
    const end = async (at = T0 + 30 * DAY) => [d.stripe.refunds.filter((r) => r.status !== "failed").reduce((n, r) => n + Number(r.amount), 0), await coinsOf(d.sql, d.who.id), await stuckRefunds(d.sql, at), (await rowOf(d.sql, d.id))!.status];
    return { ...d, order, win, undo, heard, end, real };
  }

  it("a refund the dispute stopped, sent by hand before the undo: its money goes once, whether we hear of it before or after the undo (Dec 25)", async () => {
    for (const first of ["heard", "undone", "undo alone"]) {
      const d = await stopped();
      await d.win(T0 + DAY);
      if (first !== "undo alone") d.stripe.dashboardRefund(d.pi, 538, T0 + DAY + HOUR);
      if (first === "heard") await d.heard(T0 + DAY + 2 * HOUR);
      const line = await d.undo(T0 + 2 * DAY);
      if (first === "heard") expect(line).not.toContain("sent");
      else expect(line).toMatch(/1 refund the dispute stopped, to be sent \(\$4\.99 before tax\)\. 1 refund sent\.$/);
      await d.heard(T0 + 2 * DAY + HOUR);
      expect([await d.end(), d.alerts], first).toEqual([[538, 0, 0, "part_refunded"], []]);
    }
  });

  it("another amount by hand than the stopped refund's, during the dispute: support is told what's left, or to take the rest of the coins after the undo (Dec 25)", async () => {
    // (Less: what's left goes by hand, and takes no coins.)
    const less = await stopped();
    await less.win(T0 + DAY);
    const a = less.stripe.dashboardRefund(less.pi, 300, T0 + DAY + HOUR);
    await less.heard(T0 + DAY + 2 * HOUR);
    expect(less.alerts.splice(0)).toEqual([`stripe: refund ${a.id} made by hand sent too little. If the bank closes the dispute in our favor, still to send by hand, taking no more coins: 238 cents in all`]);
    less.stripe.dashboardRefund(less.pi, 238, T0 + DAY + 3 * HOUR);
    await less.heard(T0 + DAY + 4 * HOUR);
    await less.undo(T0 + 2 * DAY);
    expect([await less.end(), less.alerts]).toEqual([[538, 0, 0, "part_refunded"], []]);
    // (The whole payment: nothing more is sent, and Refund in full takes the coins the undo gave back.)
    const all = await stopped();
    await all.win(T0 + DAY);
    const b = all.stripe.dashboardRefund(all.pi, 1079, T0 + DAY + HOUR);
    await all.heard(T0 + DAY + 2 * HOUR);
    expect(all.alerts.splice(0)).toEqual([`stripe: refund ${b.id} made by hand sent too much, by 541 cents. Undo chargeback gives back the coins of the rest of order ${all.order}: once it's undone, Refund in full takes them`]);
    expect(await all.undo(T0 + 2 * DAY)).not.toContain("sent");
    expect(await claimRefund(all.sql, all.order, T0 + 2 * DAY + MIN, all.real)).toMatchObject({ ok: true, coins: 550 });
    expect(await all.end()).toEqual([1079, -550, 0, "refunded"]);
  });

  it("the whole payment sent back by hand: no refund the dispute stopped is owed any more, and the undo says none is sent (Dec 25)", async () => {
    // (Two of ours stopped: the refund by hand is one's money, and leaves nothing of the other's to send.)
    const d = await paidUnheard("ann@example.com", { tax: 80 });
    await applySession(d.sql, d.s, await readSession(d.s, d.id), T0 + MIN);
    await d.sql.run("UPDATE wallets SET coins = coins - 550 WHERE user_id = ?", d.who.id);
    await d.sql.run("UPDATE purchases SET remaining = remaining - 550 WHERE user_id = ?", d.who.id);
    const order = await orderNumber(d.id);
    const down: SendRefund = async () => ({ ok: false });
    await refundCoins(d.sql, d.who.id, order, T0 + 3 * MIN, down);
    await claimRefund(d.sql, order, T0 + 4 * MIN, down);
    await d.hears("charge.dispute.created", { id: "dp_test_a", created: opened, status: "needs_response" }, T0 + HOUR);
    d.stripe.disputes.push({ id: "dp_test_a", payment_intent: d.pi, status: "won" });
    d.stripe.dashboardRefund(d.pi, 1079, T0 + DAY);
    await d.hears("charge.refunded", { id: "ch_test_1", amount: 1079 }, T0 + DAY + MIN);
    const undo = (x: typeof d, at: number) => undoOrder(x.sql, "admin:eric@example.com", x.who.id, order, "The bank sided with us", at, disputeAsker(env, x.stripe.fetcher), refundSender(env, x.stripe.fetcher));
    expect(await undo(d, T0 + 2 * DAY)).toMatch(/^Undid (?!.*sent)/);
    expect([d.alerts, d.stripe.refunds.length, await coinsOf(d.sql, d.who.id), await stuckRefunds(d.sql, T0 + 30 * DAY)]).toEqual([[], 1, -550, 0]);
  });

  it("a refund the dispute stopped that Stripe had made, and that fails later: the alert says the undo sends it, and its money goes once (Dec 25)", async () => {
    const d = await stopped(true);
    Object.assign(d.stripe.refunds[0]!, { status: "failed" });
    const id = d.stripe.refunds[0]!.id;
    await d.hears("refund.failed", { id, status: "failed", amount: 538 }, T0 + 2 * HOUR);
    expect(d.alerts.splice(0)).toEqual([`stripe: refund ${id} failed, and the bank disputes its payment and has the money. Send nothing by hand: if the bank closes it in our favor, Undo chargeback sends it again`]);
    await d.win(T0 + DAY);
    // (Past Stripe's 24 hours, its key makes a new one.)
    d.stripe.forgetKeys();
    expect(await d.undo(T0 + 2 * DAY)).toMatch(/1 refund sent\.$/);
    expect(await d.end()).toEqual([538, 0, 0, "part_refunded"]);
    // (Inside them, Stripe answers as it did the first time, before it failed: it stays pending, the page says so, and support sends it once.)
    const e = await stopped(true);
    Object.assign(e.stripe.refunds[0]!, { status: "failed" });
    await e.win(T0 + 5 * HOUR);
    expect(await e.undo(T0 + 6 * HOUR)).toMatch(/1 refund didn't go: check it in Stripe\.$/);
    e.stripe.dashboardRefund(e.pi, 538, T0 + 8 * DAY);
    await e.heard(T0 + 8 * DAY + MIN);
    expect([await e.end(), e.alerts]).toEqual([[538, 0, 0, "part_refunded"], []]);
  });

  it("a second dispute still open, or lost: the first one won undoes nothing (Dec 25)", async () => {
    const d = await undoneOne("ann@example.com");
    await d.says("dp_test_b", "needs_response", T0 + 3 * DAY, "created");
    await d.says("dp_test_c", "needs_response", T0 + 3 * DAY, "created");
    await d.says("dp_test_b", "won", T0 + 4 * DAY, "closed");
    expect(await d.undo(T0 + 4 * DAY)).toBe(PAY_LINES.stillOpen);
    await d.says("dp_test_c", "lost", T0 + 4 * DAY, "closed");
    expect(await d.undo(T0 + 5 * DAY)).toBe(PAY_LINES.lost);
    expect(await d.state()).toEqual(["disputed", 0, { counted: 1, chargebacks: 1 }]);
  });

  it("charge.dispute.created: a chargeback, opened at the dispute's own time (seconds × 1000)", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    await startCheckout(sql, s, ann, { pack: "coins-200", cents: 199, request: "req-disp-0001" }, ctx());
    const id = [...stripe.sessions.keys()][0]!;
    const pi = stripe.pay(id);
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    const dispute = event("charge.dispute.created", { id: "dp_test_1", object: "dispute", amount: 199, payment_intent: pi, created: Math.floor((T0 + 5 * MIN) / 1000), status: "needs_response" });
    const deps = { sql, fetcher: stripe.fetcher, now: T0 + 6 * MIN };
    expect((await handleStripeWebhook(await hook(dispute, Math.floor((T0 + 6 * MIN) / 1000)), env, deps)).status).toBe(200);
    expect((await handleStripeWebhook(await hook(dispute, Math.floor((T0 + 6 * MIN) / 1000)), env, deps)).status).toBe(200);
    expect(await rowOf(sql, id)).toMatchObject({ status: "disputed", remaining: 0 });
    expect(await coinsOf(sql, ann.id)).toBe(0);
    expect(await sql.first("SELECT chargebacks, refund_count FROM users WHERE id = ?", ann.id)).toEqual({ chargebacks: 1, refund_count: 1 });
    expect(await sql.first("SELECT kind, stripe_ref FROM refunds")).toEqual({ kind: "chargeback", stripe_ref: "dp_test_1" });
  });

  it("charge.dispute.created that closes the account: its sessions end, and this instance counts it (accounts.ts sessionEnded)", async () => {
    const { sql } = await world();
    const stripe = fakeStripe();
    const s = stripeClient(KEY, stripe.fetcher);
    const ann = await buyer(sql, "ann@example.com");
    await createSession(sql, ann.id, T0);
    await sql.run("UPDATE users SET chargebacks = 1 WHERE id = ?", ann.id);
    await startCheckout(sql, s, ann, { pack: "coins-200", cents: 199, request: "req-disp-0002" }, ctx());
    const id = [...stripe.sessions.keys()][0]!;
    const pi = stripe.pay(id);
    await applySession(sql, s, await readSession(s, id), T0 + MIN);
    const dispute = event("charge.dispute.created", { id: "dp_test_2", object: "dispute", amount: 199, payment_intent: pi, created: Math.floor((T0 + 5 * MIN) / 1000), status: "needs_response" });
    const before = sessionsEndedSoFar();
    expect((await handleStripeWebhook(await hook(dispute, Math.floor((T0 + 6 * MIN) / 1000)), env, { sql, fetcher: stripe.fetcher, now: T0 + 6 * MIN })).status).toBe(200);
    expect(await sql.first("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", ann.id)).toEqual({ n: 0 });
    expect(sessionsEndedSoFar()).toBeGreaterThan(before);
  });
});

describe("test payments for admins only (Dec 13: a test key sells to ADMIN_EMAILS, whatever PAYMENTS.live says)", () => {
  const set = PAYMENTS.live;
  const live = (on: boolean) => void ((PAYMENTS as { live: boolean }).live = on);
  afterEach(() => {
    live(set);
    forgetSecrets();
  });

  it("salesFor: live off: a test key sells to admins only, a live key to nobody; no key: the stand-in's test servers. On: a live key to everyone, a test key still to admins only", () => {
    live(false);
    expect(isTestKey(KEY)).toBe(true);
    expect(salesFor({ STRIPE_SECRET_KEY: KEY }, true)).toBe(true);
    expect(salesFor({ STRIPE_SECRET_KEY: KEY }, false)).toBe(false);
    expect(salesFor({ STRIPE_SECRET_KEY: "sk_live_51RealKey" }, true)).toBe(false);
    expect(salesFor({ STRIPE_SECRET_KEY: KEY, SALES_TEST: "1" }, false)).toBe(false);
    expect(salesFor({ SALES_TEST: "1", TEST_SWITCHES: "1" }, false)).toBe(true);
    expect(salesFor({ SALES_TEST: "1" }, false)).toBe(false);
    expect(salesFor({}, true)).toBe(false);
    live(true);
    for (const admin of [true, false]) {
      expect(salesFor({ STRIPE_SECRET_KEY: "sk_live_51RealKey" }, admin)).toBe(true);
      expect(salesFor({ STRIPE_SECRET_KEY: KEY }, admin)).toBe(admin);
      // (No key, or one that isn't a key: nothing can take the payment, so nothing is on sale.)
      expect(salesFor({}, admin)).toBe(false);
      expect(salesFor({ STRIPE_SECRET_KEY: "sk_live_" }, admin)).toBe(false);
    }
  });

  it("the API: an admin sees test mode and gets Stripe's page; a player sees packs not on sale and Stripe is never asked; the stand-in is gone", async () => {
    const { sql, d1 } = await world();
    const stripe = fakeStripe();
    const now = Date.now();
    const admin = await account(sql, "eric@example.com", now);
    const player = await account(sql, "ann@example.com", now);
    const e = { DB: d1, ...env, ADMIN_EMAILS: "eric@example.com", TEST_SWITCHES: "1" };
    const call = async (path: string, who: { token: string }, body?: unknown, over: object = {}, cf: object = { country: "US" }) => {
      const request = new Request(`${ORIGIN}${path}`, {
        method: body === undefined ? "GET" : "POST",
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { "content-type": "application/json", origin: ORIGIN, cookie: `hc_session=${who.token}` },
      });
      Object.defineProperty(request, "cf", { value: cf });
      const res = (await handleAccountApi(request, { ...e, ...over } as never, stripe.fetcher))!;
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    };
    expect((await call("/api/buy", admin)).body).toMatchObject({ line: null, askBand: true, checkout: "stripe", testMode: true });
    expect((await call("/api/buy", player)).body).toMatchObject({ line: BUY_LINES.notOnSale, checkout: "stripe", testMode: false });
    // The band, then the checkout: the admin's goes to Stripe, the player's is refused before Stripe is asked.
    expect((await call("/api/buy/band", admin, { band: "18+" })).status).toBe(200);
    expect((await call("/api/buy/band", player, { band: "18+" })).status).toBe(409);
    const pay = { pack: "coins-200", cents: 199, request: "req-api-00001" };
    expect(await call("/api/buy/checkout", player, pay)).toEqual({ status: 409, body: { message: BUY_LINES.notOnSale } });
    // Nor is Stripe asked from a province where packs aren't sold.
    expect(await call("/api/buy/checkout", admin, pay, {}, { country: "CA", regionCode: "SK" })).toEqual({ status: 409, body: { message: BUY_LINES.province } });
    expect(stripe.calls("POST", "/v1/checkout/sessions")).toEqual([]);
    const made = await call("/api/buy/checkout", admin, pay);
    expect(made).toMatchObject({ status: 200, body: { url: expect.stringMatching(/^https:\/\/checkout\.stripe\.com\//) } });
    expect(await call("/api/buy/checkout", admin, { ...pay, cents: 99 })).toEqual({ status: 409, body: { message: BUY_LINES.priceChanged, reload: true } });
    // The window over the game: only with the publishable key, and one of the wrong kind is none. Without it, Stripe's page as ever.
    const form = { STRIPE_PUBLISHABLE_KEY: "pk_test_51FakeKeyForTests" };
    expect((await call("/api/buy", admin, undefined, form)).body).toMatchObject({ stripeKey: "pk_test_51FakeKeyForTests" });
    const window = { ...pay, request: "req-api-window", embedded: true };
    expect((await call("/api/buy/checkout", admin, window, form)).body).toEqual({ secret: expect.stringMatching(/_secret_Fake$/), session: expect.stringMatching(/^cs_test_/) });
    for (const [i, none] of [{}, { STRIPE_PUBLISHABLE_KEY: "pk_live_51RealKey" }].entries()) {
      expect((await call("/api/buy", admin, undefined, none)).body).not.toHaveProperty("stripeKey");
      expect((await call("/api/buy/checkout", admin, { ...window, request: `req-api-page${i}` }, none)).body).toHaveProperty("url");
    }
    // A live key with PAYMENTS.live off sells to nobody, admins included; on, to everyone (a test key still to admins only).
    const real = { STRIPE_SECRET_KEY: "sk_live_51RealKey" };
    live(false);
    for (const who of [admin, player]) expect((await call("/api/buy", who, undefined, real)).body).toMatchObject({ line: BUY_LINES.notOnSale, testMode: false });
    live(true);
    for (const who of [admin, player]) expect((await call("/api/buy", who, undefined, real)).body).toMatchObject({ line: null, testMode: false });
    expect((await call("/api/buy", player)).body).toMatchObject({ line: BUY_LINES.notOnSale });
    // With a key, the stand-in checkout isn't there (TEST_SWITCHES or not).
    expect((await call("/api/buy/fake", admin, { pack: "coins-200" })).status).toBe(404);
    // No key at all: no Stripe here.
    expect((await call("/api/buy/checkout", admin, pay, { STRIPE_SECRET_KEY: undefined })).status).toBe(503);
    // Paused: refused, and Stripe isn't asked.
    const before = stripe.calls("POST", "/v1/checkout/sessions").length;
    expect(await call("/api/buy/checkout", admin, { ...pay, request: "req-api-00002" }, { PAUSE_PAYMENTS: "1" })).toEqual({ status: 409, body: { message: BUY_LINES.paused } });
    expect(stripe.calls("POST", "/v1/checkout/sessions").length).toBe(before);
  });

  it("a refused call's error names no key (Stripe quotes a bad one masked)", async () => {
    const bad = stripeClient("sk_test_51WrongKey", fakeStripe().fetcher);
    const e = await bad.call("GET", "/v1/tax/settings").catch((x: Error) => x);
    expect(String(e)).toContain("stripe 401 api_key_invalid");
    const quoting = stripeClient(KEY, (async () => new Response(JSON.stringify({ error: { code: "api_key_invalid", message: "Invalid API Key provided: sk_test_****************1234" } }), { status: 401 })) as typeof fetch);
    const e2 = await quoting.call("GET", "/v1/tax/settings").catch((x: Error) => x);
    expect(String(e2)).not.toMatch(/sk_test_|1234/);
  });

  it("formBody: Stripe's nested form encoding", () => {
    expect(decodeURIComponent(formBody({ a: 1, b: { c: "x y", d: [{ e: true }] }, skip: undefined, none: null }))).toBe("a=1&b[c]=x y&b[d][0][e]=true");
  });
});

it("an old recordCheckout caller can't forget the pause: it's required (the typecheck), and a credit never consults it", async () => {
  const { sql } = await world();
  const ann = await buyer(sql, "ann@example.com");
  expect(await recordCheckout(sql, ann, "coins-200", "cs_test_paused01", T0, "US", true, true)).toEqual({ ok: false, message: BUY_LINES.paused });
  expect(await recordCheckout(sql, ann, "coins-200", "cs_test_paused01", T0, "US", false, true)).toMatchObject({ ok: true });
  const session: CheckoutSession = { id: "cs_test_paused01", status: "complete", payment_status: "paid", amount_subtotal: 199, currency: "usd", total_details: { amount_tax: 0 }, payment_intent: { id: "pi_p", latest_charge: { payment_method_details: { card: { country: "CA" } } } } };
  const { paidSession } = await import("../src/stripe.ts");
  expect(await creditPurchase(sql, paidSession(session), T0 + MIN)).toMatchObject({ ok: true, credited: "now", coins: 200 });
});
