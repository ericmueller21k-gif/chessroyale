import { PAYMENTS, type CoinPack } from "@chessroyale/core";
import type { OursAtStripe, PaidSession, SendRefund } from "./purchases.ts";

/**
 * Stripe, the money (payments PR 8, Dec 13; the design's section 1, docs/decisions/2026-11-17-payments-design.md; the flows that use it:
 * checkout.ts; docs/areas/payments.md). Hosted Checkout and no SDK: the Worker's few calls are form-encoded `fetch`es with the secret key
 * (`STRIPE_SECRET_KEY`, a Worker secret or a Secrets Store binding: api.ts withSecrets), and the webhook's signature is checked here with
 * WebCrypto. Since Dec 30 the page can also be Stripe's form in a window over the game (`embedded`), where the publishable key is set
 * (`publishableKey`): only then, and only once a checkout opens, does a page load Stripe's script (the app's stripe-form.ts).
 *   - **Nothing sent to Stripe names the ledger** (the review's M1, Nov 26): no `client_reference_id`, no metadata on a session, an
 *     idempotency key made from the account and the app's request id only through a hash, and a refund's key `<session>:<kind>`. Our own
 *     purchase row maps a session to its buyer.
 *   - **Never a secret in a log or an error:** a failed call's error carries Stripe's status, code and message, never the key or the request.
 */

/** Stripe's API, and the version every call asks for (the shapes read here: a Checkout Session, a Refund, a Charge, a Dispute). */
export const STRIPE_API = "https://api.stripe.com";
export const STRIPE_VERSION = "2024-06-20";
/** A call gives up after this long (Stripe answers in well under a second; a Worker request has its own limits). */
const CALL_MS = 10_000;
/** The webhook's signature is good for this long after Stripe signed it (Stripe's own default tolerance). */
export const SIGNATURE_TOLERANCE_S = 300;

/** The Worker's Stripe settings: the secret key (sk_test_… or sk_live_…) and the webhook endpoint's signing secret (whsec_…). */
export interface StripeEnv {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** The publishable key (pk_test_… or pk_live_…), public by design: with it, the checkout is a window over the game. */
  STRIPE_PUBLISHABLE_KEY?: string;
}

/** A test-mode key (sk_test_… or a restricted rk_test_…): no real money moves. */
export const isTestKey = (key: unknown): boolean => typeof key === "string" && /^[sr]k_test_[A-Za-z0-9]+$/.test(key);
/** Any Stripe secret key, test or live. */
export const isStripeKey = (key: unknown): key is string => typeof key === "string" && /^[sr]k_(test|live)_[A-Za-z0-9]+$/.test(key);

/**
 * The publishable key the app may open Stripe's form with, or null: none set, not one, or a test key beside a live secret key (or the other
 * way round), which Stripe would refuse at the first payment. Null: Stripe's own page, as before.
 */
export function publishableKey(env: StripeEnv): string | null {
  const key = env.STRIPE_PUBLISHABLE_KEY;
  if (!isStripeKey(env.STRIPE_SECRET_KEY) || typeof key !== "string" || !/^pk_(test|live)_[A-Za-z0-9_]+$/.test(key)) return null;
  return key.startsWith("pk_test_") === isTestKey(env.STRIPE_SECRET_KEY) ? key : null;
}

/** A call Stripe refused or that never answered: its HTTP status (0: no answer), Stripe's error code and message. Never the key. */
export class StripeError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
  ) {
    // (Stripe's own message for a bad key quotes it masked: anything key-shaped is taken out, so no part of a secret reaches a log.)
    super(`stripe ${status}${code ? ` ${code}` : ""}: ${message.replace(/\b(?:[sr]k|whsec|pk)_[A-Za-z0-9_*]+/g, "[key]").slice(0, 200)}`);
    this.name = "StripeError";
  }
}

/**
 * Stripe's form encoding of nested parameters: `{line_items: [{price_data: {currency: "usd"}}]}` is `line_items[0][price_data][currency]=usd`.
 * Undefined and null are left out.
 */
export function formBody(params: Record<string, unknown>): string {
  const out: string[] = [];
  const add = (key: string, v: unknown): void => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => add(`${key}[${i}]`, x));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v)) add(`${key}[${k}]`, x);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  };
  for (const [k, v] of Object.entries(params)) add(k, v);
  return out.join("&");
}

/** One Stripe account's API, with its key: `test` while the key is a test key. */
export interface Stripe {
  test: boolean;
  call<T>(method: "GET" | "POST", path: string, params?: Record<string, unknown>, idempotencyKey?: string): Promise<T>;
}

/** Stripe's API with this key. `fetcher`: the tests' stand-in for Stripe (recorded Stripe-shaped answers). */
export function stripeClient(key: string, fetcher: typeof fetch = fetch): Stripe {
  return {
    test: isTestKey(key),
    async call<T>(method: "GET" | "POST", path: string, params: Record<string, unknown> = {}, idempotencyKey?: string): Promise<T> {
      const body = formBody(params);
      const headers: Record<string, string> = { authorization: `Bearer ${key}`, "stripe-version": STRIPE_VERSION };
      if (method === "POST") headers["content-type"] = "application/x-www-form-urlencoded";
      if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
      const url = `${STRIPE_API}${path}${method === "GET" && body ? `?${body}` : ""}`;
      let res: Response;
      try {
        res = await fetcher(url, { method, headers, body: method === "POST" ? body : undefined, signal: AbortSignal.timeout(CALL_MS) });
      } catch (e) {
        throw new StripeError(0, null, e instanceof Error ? e.message : "no answer");
      }
      const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
      if (!res.ok || !data) throw new StripeError(res.status, data?.error?.code ?? null, data?.error?.message ?? "no answer");
      return data as T;
    },
  };
}

/** The account's Stripe, or null where no key is set (the e2e's and local servers: the stand-in checkout, TEST_SWITCHES). */
export const stripeOf = (env: StripeEnv, fetcher?: typeof fetch): Stripe | null => (isStripeKey(env.STRIPE_SECRET_KEY) ? stripeClient(env.STRIPE_SECRET_KEY, fetcher) : null);

// ---------------- Checkout Sessions ----------------

/** A Checkout Session as Stripe answers it (only what we read). `payment_intent` expanded to its latest charge where asked. */
export interface CheckoutSession {
  id: string;
  url?: string | null;
  /** What the app opens Stripe's form with (an embedded session's, which has no page): for its buyer only, never kept or logged. */
  client_secret?: string | null;
  /** open | complete | expired */
  status: string | null;
  /** paid | unpaid | no_payment_required */
  payment_status: string | null;
  amount_subtotal: number | null;
  total_details?: { amount_tax?: number | null } | null;
  currency: string | null;
  payment_intent?: string | { id: string; latest_charge?: string | { payment_method_details?: { card?: { country?: string | null } | null } | null } | null } | null;
}

/** Stripe Tax on for the account (GET /v1/tax/settings: "active"), read at most every 10 minutes per Worker instance. */
let taxCache: { test: boolean; at: number; on: boolean } | null = null;
const TAX_MS = 10 * 60_000;
/**
 * Whether checkouts add Stripe's automatic tax: only while the account has Stripe Tax on (the brief: "only if the account has it on";
 * turned on with automatic tax and no tax settings, Stripe refuses every session). Unknown (the read failed): the last answer, else off.
 */
export async function taxOn(stripe: Stripe, now: number): Promise<boolean> {
  if (taxCache && taxCache.test === stripe.test && now - taxCache.at < TAX_MS) return taxCache.on;
  try {
    const s = await stripe.call<{ status?: string }>("GET", "/v1/tax/settings");
    taxCache = { test: stripe.test, at: now, on: s.status === "active" };
  } catch {
    return taxCache?.test === stripe.test ? taxCache.on : false;
  }
  return taxCache.on;
}
/** Forgets the tax setting's answer (tests). */
export const forgetTax = () => void (taxCache = null);

/** SHA-256 of a string, hex. */
async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * A checkout's idempotency key: the account, the app's request id for this Buy and the second, hashed (so it never names the account or
 * the ledger at Stripe, and two accounts never share one). The second, as `expires_at` moves with it: Stripe refuses a key sent again with
 * other parameters, so a Pay pressed again would never get a page (Dec 23). That one closes the checkout before it (checkout.ts).
 */
export const checkoutKey = async (userId: string, request: string, now: number): Promise<string> =>
  `checkout:${(await sha256(`${userId}:${request}:${Math.floor(now / 1000)}`)).slice(0, 40)}`;

/**
 * A Checkout Session for one coin pack (the design's section 1): `mode=payment`, the pack's price inline (`price_data`, before tax:
 * `tax_behavior` exclusive) from the pack as the server sells it, cards and wallets only (`card` covers Apple Pay and Google Pay), Stripe
 * Tax only while the account has it on, expiring PAYMENTS.buyers.checkoutMinutes after `now` (Stripe's least is 30 minutes by its own
 * clock: we send 31 and count a checkout open as long), and back to the shop, `/shop?paid=<session>` (paid) or `/shop?paid=canceled`. No
 * `client_reference_id`, email or metadata: our row maps the session to its buyer. `embedded`: Stripe's form in our window, which stays
 * where it is once paid and goes to the same address only if a bank takes the buyer away (`embedded` is the name in STRIPE_VERSION;
 * `embedded_page` since 2026-03-25).
 */
export async function createCheckout(stripe: Stripe, pack: CoinPack, origin: string, now: number, idempotencyKey: string, embedded = false): Promise<CheckoutSession> {
  const tax = await taxOn(stripe, now);
  return stripe.call<CheckoutSession>(
    "POST",
    "/v1/checkout/sessions",
    {
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: PAYMENTS.currency,
            unit_amount: pack.cents,
            tax_behavior: "exclusive",
            product_data: { name: `${pack.coins.toLocaleString("en-US")} HunChess coins` },
          },
        },
      ],
      payment_method_types: ["card"],
      submit_type: "pay",
      ...(embedded
        ? { ui_mode: "embedded", redirect_on_completion: "if_required", return_url: `${origin}/shop?paid={CHECKOUT_SESSION_ID}` }
        : { success_url: `${origin}/shop?paid={CHECKOUT_SESSION_ID}`, cancel_url: `${origin}/shop?paid=canceled` }),
      expires_at: Math.floor(now / 1000) + PAYMENTS.buyers.checkoutMinutes * 60,
      ...(tax ? { automatic_tax: { enabled: true } } : {}),
    },
    idempotencyKey,
  );
}

/** A Checkout Session read from Stripe, its payment intent's latest charge expanded (the card's country). */
export const readSession = (stripe: Stripe, id: string) =>
  stripe.call<CheckoutSession>("GET", `/v1/checkout/sessions/${encodeURIComponent(id)}`, { expand: ["payment_intent.latest_charge"] });

/** The Checkout Session a payment intent was paid through (its id), or null. */
export const sessionOf = async (stripe: Stripe, paymentIntent: string): Promise<string | null> =>
  (await stripe.call<{ data?: { id: string }[] }>("GET", "/v1/checkout/sessions", { payment_intent: paymentIntent, limit: 1 })).data?.[0]?.id ?? null;

/**
 * An open Checkout Session closed at Stripe (POST …/expire), so it can't be paid any more. Refused (it isn't open: paid meanwhile, or
 * expired already): the session as it is now, read again, so the caller credits one paid and marks one expired.
 */
export async function expireSession(stripe: Stripe, id: string): Promise<CheckoutSession> {
  try {
    return await stripe.call<CheckoutSession>("POST", `/v1/checkout/sessions/${encodeURIComponent(id)}/expire`);
  } catch (e) {
    if (e instanceof StripeError && e.status >= 400 && e.status < 500) return readSession(stripe, id);
    throw e;
  }
}

/** A session as the credit reads it (purchases.ts PaidSession): paid only when complete and paid; the card's country from its charge. */
export function paidSession(s: CheckoutSession): PaidSession {
  const pi = s.payment_intent;
  const charge = pi && typeof pi === "object" && pi.latest_charge && typeof pi.latest_charge === "object" ? pi.latest_charge : null;
  const country = charge?.payment_method_details?.card?.country;
  return {
    id: s.id,
    paid: s.status === "complete" && s.payment_status === "paid",
    subtotalCents: typeof s.amount_subtotal === "number" ? s.amount_subtotal : -1,
    taxCents: s.total_details?.amount_tax ?? 0,
    currency: s.currency ?? "",
    paymentIntent: typeof pi === "string" ? pi : (pi?.id ?? null),
    cardCountry: typeof country === "string" && /^[A-Z]{2}$/.test(country) ? country : null,
  };
}

// ---------------- Refunds ----------------

/** A Refund as Stripe answers it (only what we read). */
export interface StripeRefund {
  id: string;
  amount: number;
  status: string | null;
  created: number;
  payment_intent: string | null;
  metadata?: Record<string, string> | null;
}

/** A payment intent's refunds, newest first (at most 100: a purchase has a few at most). */
export const listRefunds = async (stripe: Stripe, paymentIntent: string): Promise<StripeRefund[]> =>
  (await stripe.call<{ data: StripeRefund[] }>("GET", "/v1/refunds", { payment_intent: paymentIntent, limit: 100 })).data ?? [];

/** A refund that hasn't failed (failed and canceled ones moved no money). */
const live = (r: StripeRefund) => r.status !== "failed" && r.status !== "canceled";
/** A payment's refunds, as purchases.ts reads them. */
export const atStripe = (all: readonly StripeRefund[]): OursAtStripe => all.map((r) => ({ key: r.metadata?.key || null, id: r.id, live: live(r), amount: r.amount }));

/**
 * The refund seam's real call (PR 9's SendRefund; Stripe's Refund API): POST /v1/refunds with the payment intent, the amount (tax back in
 * proportion, worked out by the caller; none for a `whole` payment, so Stripe gives all of it back), the seam's `key` as the
 * Idempotency-Key and as the refund's metadata `key`. **Never twice**, even past Stripe's 24 hours of idempotency (the review's finding
 * 3): first the payment intent's refunds are listed, and one already made with this `key` is the answer. So is one **sent by hand**
 * (PR 8's review, S1): a refund made in Stripe's Dashboard (no key) at or after this one was pressed (`since`), the oldest such, that
 * none of our rows holds yet (`known`): support sent this one's money, and nothing is posted (the webhook's dashboardRefund settles
 * it the same way); never for a `whole` one, which sends whatever is left. A purchase with no payment intent can't be refunded here (it
 * stays pending for support).
 */
export const stripeRefunds =
  (stripe: Stripe): SendRefund =>
  async (r) => {
    if (!r.paymentIntent || r.cents <= 0) return { ok: false };
    const all = await listRefunds(stripe, r.paymentIntent);
    const had = all.find((x) => x.metadata?.key === r.key && live(x));
    if (had) return { ok: true, ref: had.id };
    const since = r.since === undefined ? null : Math.floor(r.since / 1000);
    const byHand = since === null || r.whole ? undefined : [...all].reverse().find((x) => !x.metadata?.key && live(x) && x.created >= since && !r.known?.includes(x.id));
    if (byHand) return { ok: true, ref: byHand.id };
    // (Support may have sent more by hand than we knew of: only what's left of the payment, or nothing when it's all back. A `whole` one's
    // amount is Stripe's to know, not our price: it's asked for whatever is left, and Stripe says when nothing is.)
    const left = r.paid - all.reduce((n, x) => n + (live(x) ? x.amount : 0), 0);
    if (!r.whole && left <= 0) return { ok: false, back: true };
    const made = await stripe.call<StripeRefund>("POST", "/v1/refunds", { payment_intent: r.paymentIntent, amount: r.whole ? undefined : Math.min(r.cents, left), metadata: { key: r.key } }, r.key).catch((e: unknown) => {
      if (e instanceof StripeError && e.code === "charge_already_refunded") return null;
      throw e;
    });
    if (!made) return { ok: false, back: true };
    // (For 24 hours Stripe answers a key as it did the first time, even when that refund has failed since: its money didn't go.)
    if (all.some((x) => x.id === made.id && !live(x))) return { ok: false };
    return live(made) ? { ok: true, ref: made.id } : { ok: false };
  };

/** The stand-in checkout's purchases (`fake_` sessions, TEST_SWITCHES' servers) took no money: none goes back, and it's "sent" at once. */
const standIn: SendRefund = async (r) => (r.session.startsWith("fake_") ? { ok: true, ref: null } : { ok: false });

/**
 * How refunds send money on this server: Stripe's Refund API where a key is set (a stand-in checkout's `fake_` purchase still sends
 * nothing), else the stand-in (no key: only `fake_` purchases are sent; any other stays pending).
 */
export function refundSender(env: StripeEnv, fetcher?: typeof fetch): SendRefund {
  const stripe = stripeOf(env, fetcher);
  if (!stripe) return standIn;
  const send = stripeRefunds(stripe);
  return (r) => (r.session.startsWith("fake_") ? standIn(r) : send(r));
}

// ---------------- Disputes ----------------

/** A payment's disputes as Stripe has them now (the seam the Payments tab's Undo chargeback asks through); null: it can't be asked. */
export type AskDisputes = (paymentIntent: string) => Promise<{ id: string; status: string }[] | null>;

/** Stripe asked for a payment's disputes. No key set, or no answer: null. */
export function disputeAsker(env: StripeEnv, fetcher?: typeof fetch): AskDisputes {
  const stripe = stripeOf(env, fetcher);
  return async (paymentIntent) => {
    if (!stripe) return null;
    try {
      return (await stripe.call<{ data?: { id: string; status: string }[] }>("GET", "/v1/disputes", { payment_intent: paymentIntent, limit: 100 })).data ?? null;
    } catch (e) {
      console.error(`stripe: a payment's disputes couldn't be read (${String(e)})`);
      return null;
    }
  };
}

/** A dispute's status as Stripe has it now. */
export const disputeStatus = async (stripe: Stripe, id: string): Promise<string> => (await stripe.call<{ status: string }>("GET", `/v1/disputes/${encodeURIComponent(id)}`)).status;

// ---------------- The webhook's signature ----------------

/** Two hex strings equal, in time that doesn't depend on where they differ. */
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/**
 * A webhook's `Stripe-Signature` checked (Stripe's scheme): `t=<seconds>,v1=<hex>[,v1=<hex>…]`, each `v1` the HMAC-SHA256 of
 * `<t>.<payload>` with the endpoint's signing secret (the whole `whsec_…` string). Good when any `v1` matches (compared in constant
 * time; every one is compared) and `t` is within SIGNATURE_TOLERANCE_S of now: "old" when it matches but was signed longer ago (or
 * ahead) than that, so a recorded event replayed later is refused; "bad" otherwise. `payload`: the request's raw body, unparsed.
 */
export async function verifySignature(payload: string, header: string | null, secret: string, nowMs: number, toleranceS = SIGNATURE_TOLERANCE_S): Promise<"ok" | "bad" | "old"> {
  if (!header || !secret) return "bad";
  let t: number | null = null;
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const at = part.indexOf("=");
    if (at < 0) continue;
    const k = part.slice(0, at).trim();
    const v = part.slice(at + 1).trim();
    if (k === "t" && /^\d{1,12}$/.test(v)) t = Number(v);
    else if (k === "v1" && /^[0-9a-f]{64}$/i.test(v)) v1.push(v.toLowerCase());
  }
  if (t === null || !v1.length) return "bad";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  const want = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  let match = false;
  for (const sig of v1) match = sameHex(want, sig) || match;
  if (!match) return "bad";
  return Math.abs(nowMs / 1000 - t) > toleranceS ? "old" : "ok";
}

/** A Stripe-Signature header for a payload (the tests' recorded events, signed as Stripe signs them). */
export async function signPayload(payload: string, secret: string, t: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  return `t=${t},v1=${[...mac].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
