import { afterAll, describe, expect, it, vi } from "vitest";
import { PAYMENTS, SHOP_ITEMS, keyPrice, taxBack } from "@chessroyale/core";
import { buyItem, buyKey, ensureSchema, grantReward, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount, eraseClosed } from "../src/account-data.ts";
import { handleStripeWebhook, returnCheck, startCheckout, sweepCheckouts } from "../src/checkout.ts";
import { ledgerCheck } from "../src/ledger.ts";
import { eraseAccount, liftHold, refundAll, refundOrder, reopen, undoOrder } from "../src/payments-admin.ts";
import { closedSignIn, orderNumber, refundCoins, retryRefunds, returnItem } from "../src/purchases.ts";
import { answerBand } from "./buying.ts";
import { disputeAsker, forgetTax, refundSender, signPayload, stripeClient } from "../src/stripe.ts";
import { memoryDb } from "./memory-db.ts";
import { Fault, STORY_MS, seedCrypto, seeded, seeds, Turns, type Rng } from "./story.ts";

/**
 * Buying coins as random stories (Dec 24; docs/areas/payments.md): three people buy, spend, return, refund, dispute, delete their accounts and
 * come back, while a fake Stripe sends its events late, twice, in any order or not at all, and support refunds from both ends.
 *   - **One thing at a time:** a small model of our own rules tells the same story, and after every step the wallet, each purchase, the
 *     refunds, the counts, the hold and the closing are the model's, and the ledger agrees with the balances.
 *   - **At once:** two or three requests meet in any order and calls fail or lose their answer. Whatever happened, once Stripe's events are in
 *     and the schedule has run, the money at Stripe and the coins here tell one story (`settled`).
 */

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return { ...real, SHOP_FREE: false, PAYMENTS: { ...real.PAYMENTS, live: true } };
});

const T0 = Date.UTC(2026, 11, 13, 12, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const KEY = "sk_test_51FakeKeyForTests";
const WHSEC = "whsec_testSigningSecret";
const env = { STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: WHSEC };
const ITEMS = SHOP_ITEMS.filter((i) => i.price > 0 && i.slot === "king").map((i) => ({ id: i.id, price: i.price }));

// ---------------- Stripe ----------------

interface Session {
  id: string;
  pi: string;
  status: "open" | "complete" | "expired";
  /** What Stripe took, before tax: our price, but for the odd payment that isn't. */
  cents: number;
  tax: number;
  country: string | null;
  expires: number;
  disputed: number | null;
  /** The bank's inquiry (its dispute's id), and whether it's over. */
  asked: { id: string; at: number; over: boolean } | null;
}
interface Back {
  id: string;
  pi: string;
  amount: number;
  created: number;
  key: string | null;
  live: boolean;
}
interface Event {
  at: number;
  type: string;
  object: Record<string, unknown>;
}

/** Stripe as far as we use it, and strict where it is: no refund past what's left of a payment, none on a disputed one, no key used twice. */
class FakeStripe {
  sessions = new Map<string, Session>();
  refunds: Back[] = [];
  disputes: { id: string; payment_intent: string; status: string }[] = [];
  events: Event[] = [];
  private keys = new Map<string, { sent: string; body: unknown; at: number }>();
  private n = 0;
  now = T0;
  /** What the next POST of a refund does: it works, it never gets there, or its answer is lost. */
  refundFate: "works" | "down" | "lost" = "works";
  constructor(private turns: Turns) {}
  byPi = (pi: string | null) => [...this.sessions.values()].find((s) => s.pi === pi);
  returned = (pi: string) => this.refunds.filter((r) => r.pi === pi && r.live).reduce((n, r) => n + r.amount, 0);
  emit(type: string, object: Record<string, unknown>) {
    this.events.push({ type, object, at: Math.floor(this.now / 1000) });
  }
  /** Time passes: open sessions past their time expire, as Stripe expires them. */
  tick(now: number) {
    this.now = now;
    for (const s of this.sessions.values())
      if (s.status === "open" && now >= s.expires) {
        s.status = "expired";
        this.emit("checkout.session.expired", { id: s.id });
      }
  }
  pay(s: Session, country: string | null, tax: number, cents = s.cents) {
    Object.assign(s, { status: "complete", country, tax, cents });
    this.emit("checkout.session.completed", { id: s.id });
  }
  /** A refund, or why Stripe refuses it. */
  refund(pi: string, amount: number | null, key: string | null): Back | string {
    const s = this.byPi(pi);
    if (!s || s.status !== "complete") return "resource_missing";
    if (s.disputed !== null) return "charge_disputed";
    const left = s.cents + s.tax - this.returned(pi);
    if (left <= 0) return "charge_already_refunded";
    const take = amount ?? left;
    if (take > left || take <= 0) return "amount_too_large";
    const r: Back = { id: `re_test_${++this.n}`, pi, amount: take, created: Math.floor(this.now / 1000), key, live: true };
    this.refunds.push(r);
    this.emit("charge.refunded", { payment_intent: pi, amount: s.cents + s.tax, refunded: this.returned(pi) >= s.cents + s.tax });
    return r;
  }
  /** The bank disputes a payment, again too once we won (another dispute, or an appeal); or it only asks first (an inquiry), which later ends or becomes the dispute, under the same id. */
  dispute(s: Session, appeal = false) {
    const now = Math.floor(this.now / 1000);
    const was = s.asked && !s.asked.over ? s.asked : null;
    const won = appeal && !was ? this.disputes.find((d) => d.payment_intent === s.pi) : undefined;
    s.disputed = now;
    const status = won ? "appeal_needs_response" : "needs_response";
    const id = won?.id ?? was?.id ?? `dp_test_${++this.n}`;
    if (won) won.status = status;
    else this.disputes.push({ id, payment_intent: s.pi, status });
    const o = { id, payment_intent: s.pi, created: was?.at ?? now, status, balance_transactions: [{ created: now }] };
    for (const type of was || won ? ["updated", "funds_withdrawn"] : ["created", "funds_withdrawn"]) this.emit(`charge.dispute.${type}`, o);
    if (was) was.over = true;
  }
  /** The bank closes a payment's dispute in our favor: its money is ours again, and may be refunded. */
  won(s: Session) {
    s.disputed = null;
    for (const d of this.disputes.filter((x) => x.payment_intent === s.pi && x.status !== "won")) {
      d.status = "won";
      this.emit("charge.dispute.closed", { ...d });
    }
  }
  asks(s: Session) {
    s.asked = { id: `dp_test_${++this.n}`, at: Math.floor(this.now / 1000), over: false };
    this.emit("charge.dispute.created", this.inquiry(s, "warning_needs_response"));
  }
  askedNoMore(s: Session) {
    s.asked!.over = true;
    this.emit("charge.dispute.closed", this.inquiry(s, "warning_closed"));
  }
  private inquiry = (s: Session, status: string) => ({ id: s.asked!.id, payment_intent: s.pi, created: s.asked!.at, status, evidence_details: { due_by: s.asked!.at + 9 * 86_400 }, balance_transactions: [] });
  private view(s: Session) {
    const paid = s.status === "complete";
    return {
      id: s.id,
      url: `https://checkout.stripe.com/c/pay/${s.id}`,
      status: s.status,
      payment_status: paid ? "paid" : "unpaid",
      currency: "usd",
      amount_subtotal: s.cents,
      total_details: { amount_tax: s.tax },
      payment_intent: paid ? { id: s.pi, latest_charge: { payment_method_details: { card: { country: s.country } } } } : null,
    };
  }
  fetcher = ((input: string, init: RequestInit) => this.turns.call(async () => this.answer(new URL(input), init))) as unknown as typeof fetch;
  private answer(url: URL, init: RequestInit): Response {
    const post = init.method === "POST";
    const p = new URLSearchParams(post ? String(init.body ?? "") : url.search);
    const key = new Headers(init.headers).get("idempotency-key");
    const reply = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;
    const no = (code: string) => reply({ error: { code, message: code } }, code === "resource_missing" ? 404 : 400);
    // (Stripe keeps a key's first answer 24 hours.)
    const kept24 = key ? this.keys.get(key) : undefined;
    const had = kept24 && this.now < kept24.at + DAY ? kept24 : undefined;
    if (post && url.pathname === "/v1/refunds" && this.refundFate === "down") throw new Error("Stripe is down");
    if (had) return had.sent === p.toString() ? reply(had.body) : no("idempotency_key_in_use");
    const kept = (body: unknown) => (key && this.keys.set(key, { sent: p.toString(), body: structuredClone(body), at: this.now }), reply(body));
    if (url.pathname === "/v1/tax/settings") return reply({ status: "pending" });
    if (url.pathname === "/v1/checkout/sessions") {
      if (!post) return reply({ data: [...this.sessions.values()].filter((s) => s.status === "complete" && s.pi === p.get("payment_intent")).map((s) => this.view(s)) });
      const n = String(++this.n).padStart(6, "0");
      const s: Session = { id: `cs_test_story${n}`, pi: `pi_test_story${n}`, status: "open", cents: Number(p.get("line_items[0][price_data][unit_amount]")), tax: 0, country: null, expires: Number(p.get("expires_at")) * 1000, disputed: null, asked: null };
      this.sessions.set(s.id, s);
      return kept(this.view(s));
    }
    const m = url.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)(\/expire)?$/);
    if (m) {
      const s = this.sessions.get(m[1]!);
      if (!s) return no("resource_missing");
      if (m[2] && s.status !== "open") return no("checkout_session_not_open");
      if (m[2]) {
        s.status = "expired";
        this.emit("checkout.session.expired", { id: s.id });
      }
      return reply(this.view(s));
    }
    const shown = (r: Back) => ({ id: r.id, amount: r.amount, status: r.live ? "succeeded" : "failed", created: r.created, payment_intent: r.pi, metadata: r.key ? { key: r.key } : {} });
    if (url.pathname === "/v1/refunds" && !post) return reply({ data: this.refunds.filter((r) => r.pi === p.get("payment_intent")).reverse().map(shown) });
    if (url.pathname === "/v1/disputes") return reply({ data: this.disputes.filter((d) => d.payment_intent === p.get("payment_intent")) });
    const d = this.disputes.find((x) => url.pathname === `/v1/disputes/${x.id}`);
    if (d) return reply(d);
    if (url.pathname === "/v1/refunds") {
      const r = this.refund(p.get("payment_intent")!, p.has("amount") ? Number(p.get("amount")) : null, p.get("metadata[key]"));
      if (typeof r === "string") return no(r);
      const body = kept(shown(r));
      if (this.refundFate === "lost") throw new Error("Stripe's answer was lost");
      return body;
    }
    throw new Error(`the fake Stripe doesn't know ${init.method} ${url.pathname}`);
  }
}

// ---------------- The model: our rules, told once more and simply ----------------

interface Owed {
  kind: "coins" | "claim" | "unclaimed" | "dashboard";
  cents: number;
  pressed: number;
  state: "pending" | "sent" | "void";
  ref: string | null;
  /** Void because a dispute stopped it: owed again with the undo, or sent by hand before it. */
  stopped?: boolean;
}
/** A purchase. `back`: its coins taken back; `handled`: Stripe's refunds made by hand that are booked or settled one of ours. */
interface Sale {
  session: string;
  pi: string;
  who: Account | null;
  coins: number;
  cents: number;
  tax: number;
  status: "pending" | "expired" | "paid" | "part_refunded" | "refunded" | "disputed" | "unclaimed";
  credited: boolean;
  left: number;
  back: number;
  refunded: number;
  paidAt: number;
  owed: Owed[];
  handled: Set<string>;
  /** Each refund booked from the Dashboard: what it gave back of the price. */
  booked: Owed[];
  /** The chargeback that stands: what it took and changed, and the refunds booked by hand since. Whether one was undone before. */
  taken: { at: number; coins: number; left: number; counted: boolean; hold: [number | null, number | null]; since: Owed[] } | null;
  undone: boolean;
  /** The bank's inquiry as support was told of it. */
  asked: "told" | "over" | null;
}
interface Account {
  user: User;
  person: Person;
  coins: number;
  count: number;
  chargebacks: number;
  hold: number | null;
  closed: number | null;
  returns: number;
  items: Map<string, { price: number; from: { sale: Sale; n: number }[] }>;
}
interface Person {
  email: string;
  account: Account | null;
  barred: boolean;
  kept: { count: number; chargebacks: number; hold: number | null; debt: number } | null;
}

class World {
  turns: Turns;
  stripe: FakeStripe;
  now = T0;
  sales: Sale[] = [];
  people: Person[] = ["ann", "bo", "cy"].map((n) => ({ email: `${n}@example.com`, account: null, barred: false, kept: null }));
  /** What happened, one line a step: shown when a seed fails. */
  log: string[] = [];
  request = 0;
  /** What support was told. */
  alerts: string[] = [];
  /** What support still has to send by hand, by payment, as the last alert about it says. */
  toSend = new Map<string, number>();
  alert = (line: string) => {
    this.alerts.push(line);
    const m = line.match(/^stripe: refund (\S+) made by hand .* no more coins: (\d+) cents in all$/);
    if (m) {
      const { pi } = this.stripe.refunds.find((r) => r.id === m[1])!;
      this.toSend.set(pi, Number(m[2]));
      // (What failed there by now is in that amount.)
      for (const r of this.stripe.refunds) if (r.pi === pi && !r.live) this.failed.set(r.id, "seen to");
    }
    const failed = line.match(/^stripe: refund (\S+) failed(?:\. Send nothing|.* [Ss]end its (\d+) cents by hand)/);
    if (failed && !this.failed.has(failed[1]!)) this.failed.set(failed[1]!, Number(failed[2] ?? 0) || "seen to");
    const over = line.match(/^stripe: refund (\S+) made by hand .* too much, .* Refund in full takes them$/);
    if (over) this.toClaim.add(this.stripe.refunds.find((r) => r.id === over[1])!.pi);
  };
  /** Refunds support made by hand for one of ours whose money hadn't gone, to the cent: each is that one's money, never a refund of its own. */
  forOurs = new Set<string>();
  /** Payments support sent too much of: their purchases' other coins are taken with Refund in full. */
  toClaim = new Set<string>();
  /** Refunds support was told failed: it sends what the alert says by hand (or too little, now and then: then an alert says what's left). */
  failed = new Map<string, number | "seen to">();
  failedOf = (pi: string) => this.stripe.refunds.find((r) => r.pi === pi && typeof this.failed.get(r.id) === "number");
  /** (Nothing while the bank disputes it: Stripe refuses, and the alert says to wait.) */
  asks = (pi: string) => this.stripe.byPi(pi)!.disputed === null && (this.toSend.has(pi) || !!this.failedOf(pi));
  /** Support sends what it was last asked to (once each time it's asked). */
  sends(pi: string): Back | null {
    const s = this.stripe.byPi(pi)!;
    const again = this.failedOf(pi);
    const asked = again && (this.failed.get(again.id) as number);
    const n = Math.min((asked && this.rng.chance(0.3) ? 1 + this.rng.int(asked) : asked) ?? this.toSend.get(pi) ?? 0, s.cents + s.tax - this.stripe.returned(pi));
    if (again) this.failed.set(again.id, "seen to");
    this.toSend.delete(pi);
    const r = n > 0 ? this.stripe.refund(pi, n, null) : null;
    return typeof r === "string" ? null : r;
  }
  constructor(
    readonly rng: Rng,
    readonly raw: Sql,
    readonly paused = { on: false },
  ) {
    this.turns = new Turns(rng);
    this.stripe = new FakeStripe(this.turns);
  }
  get sql() {
    return this.turns.sql(this.raw);
  }
  get client() {
    return stripeClient(KEY, this.stripe.fetcher);
  }
  get send() {
    return refundSender(env, this.stripe.fetcher);
  }
  /** Support undoes a chargeback, as the alert of a dispute won says: does it? */
  undo = async (user: string, session: string) =>
    (await undoOrder(this.sql, "admin:a@example.com", user, await orderNumber(session), "The bank sided with us", this.now, disputeAsker(env, this.stripe.fetcher), this.send)).startsWith("Undid");
  pass(ms: number) {
    this.now += ms;
    this.stripe.tick(this.now);
  }
  say(line: string) {
    this.log.push(`${new Date(this.now).toISOString().slice(5, 19)} ${line}`);
  }

  // The server's side of each step.
  webhook = async (e: Event) => {
    const body = JSON.stringify({ type: e.type, livemode: false, created: e.at, data: { object: e.object } });
    const request = new Request("https://hunchess.com/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": await signPayload(body, WHSEC, Math.floor(this.now / 1000)) } });
    return (await handleStripeWebhook(request, env, { sql: this.sql, fetcher: this.stripe.fetcher, now: this.now, alert: this.alert })).status;
  };
  buy = async (u: User, pack: { id: string; cents: number }) => {
    // (The age question, answered as it comes up: someone back with a debt is asked once it's paid.)
    await answerBand(this.raw, u.id, "18+", "US", this.now);
    return startCheckout(this.sql, this.client, u, { pack: pack.id, cents: pack.cents, request: `story-request-${++this.request}` }, { country: "US", region: null, paused: this.paused.on, onSale: true, origin: "https://hunchess.com", now: this.now });
  };
  async signIn(email: string): Promise<User | null> {
    if (await closedSignIn(this.sql, "email", email)) return null;
    const u = await signInWithIdentity(this.sql, null, "email", email, {}, this.now);
    return u;
  }
  async schedule() {
    await eraseClosed(this.sql, this.now);
    await retryRefunds(this.sql, this.now, this.send);
    await sweepCheckouts(this.sql, this.client, this.now);
  }
}

const HOLD = (now: number) => now + PAYMENTS.hold.days * DAY;
const strike = (a: Account, now: number) => {
  a.count++;
  if (a.count >= PAYMENTS.hold.after) a.hold = Math.max(a.hold ?? 0, HOLD(now));
};
const held = (a: Account, now: number) => a.hold !== null && now < a.hold;
const salesOf = (w: World, a: Account) => w.sales.filter((s) => s.who === a);
const buyer = (w: World) => w.rng.pick(w.people.filter((p) => p.account && p.account.closed === null).map((p) => p.account!));

/** The money of a refund just written goes to Stripe (the model's side: what the fake Stripe holds under its key says whether it went). */
function sent(w: World, s: Sale, o: Owed) {
  if (o.state !== "pending") return;
  const key = `${s.session}:${o.kind}`;
  const money = o.cents + taxBack(s.tax, o.cents, s.cents);
  const at = w.stripe.refunds.find((r) => r.key === key && r.live);
  if (money <= 0) o.state = "sent";
  else if (at && w.stripe.refundFate !== "lost") gone(s, o, at.id);
  else if (!at && allBack(w, s, o)) o.state = "void";
}
/** Is all of the payment back? (One never credited goes back whole, whatever Stripe took, unless Stripe can't be asked.) */
const allBack = (w: World, s: Sale, o: Owed) => {
  const took = o.kind === "unclaimed" ? w.stripe.byPi(s.pi)! : s;
  return w.stripe.returned(s.pi) >= took.cents + took.tax && (o.kind !== "unclaimed" || (w.stripe.refundFate !== "down" && w.stripe.byPi(s.pi)!.disputed === null));
};
/** A refund's money went, with Stripe's id. (A deleted account's settled refund keeps only its day.) */
const gone = (s: Sale, o: Owed, ref: string) => void Object.assign(o, { state: "sent", ref, stopped: false }, s.who ? {} : { pressed: o.pressed - (o.pressed % DAY) });
/** A paid session's word reaches us (an event, the return, the sweep or a new Buy). */
function settle(w: World, s: Sale) {
  const at = w.stripe.sessions.get(s.session)!;
  if (at.status === "expired" && s.status === "pending") s.status = "expired";
  if (at.status !== "complete" || (s.status !== "pending" && s.status !== "expired")) return;
  const a = s.who;
  s.tax = at.tax;
  s.paidAt = w.now;
  if (s.status === "pending" && a && a.closed === null && at.country === "US" && at.cents === s.cents) {
    Object.assign(s, { status: "paid", credited: true, left: s.coins });
    a.coins += s.coins;
    return;
  }
  Object.assign(s, { status: "refunded", refunded: s.cents });
  s.owed.push({ kind: "unclaimed", cents: s.cents, pressed: w.now, state: "pending", ref: null });
}
const unsettled = (s: Sale) => s.owed.filter((o) => o.state === "pending");

/** How much less than our refunds say was sent, to a cent for each one booked from the Dashboard. */
function shortNow(w: World, s: Sale): number {
  const said = new Map([...s.booked, ...s.owed.filter((o) => o.kind !== "unclaimed")].flatMap((o) => (o.state === "sent" && o.ref ? [[o.ref, o.cents] as const] : [])));
  const n = w.stripe.refunds.filter((r) => r.live && said.has(r.id)).reduce((sum, r) => sum + said.get(r.id)! + taxBack(s.tax, said.get(r.id)!, s.cents) - r.amount, 0);
  return Math.abs(n) <= s.booked.length ? 0 : n;
}

/** A refund made by hand in Stripe's Dashboard, as we hear of it: one of ours it sends, or one of its own. */
function byHand(w: World, s: Sale, r: Back) {
  s.handled.add(r.id);
  const failed = (o: Owed) => o.state === "sent" && o.ref !== null && !w.stripe.refunds.find((x) => x.id === o.ref)!.live;
  const all = [...s.owed.filter((o) => o.kind !== "unclaimed"), ...s.booked].sort((a, b) => a.pressed - b.pressed);
  const mine = all.find((o) => o.pressed < (r.created + 1) * 1000 && (((o.state === "pending" || o.stopped) && !w.stripe.refunds.some((x) => x.key === `${s.session}:${o.kind}` && x.live)) || failed(o)));
  if (mine) return gone(s, mine, r.id);
  // (What support still owes of one of ours comes first: its coins and its count were taken when it was pressed.)
  const short = Math.max(0, shortNow(w, s));
  const amount = short && r.amount - short <= 2 ? 0 : r.amount - short;
  const owed = s.cents - s.refunded;
  const rest = amount >= owed + taxBack(s.tax, owed, s.cents);
  const cents = rest ? owed : Math.min(owed, Math.round((amount * s.cents) / (s.cents + s.tax)));
  const o: Owed = { kind: "dashboard", cents, pressed: w.now, state: "sent", ref: r.id };
  s.booked.push(o);
  s.taken?.since.push(o);
  s.refunded += cents;
  const full = s.refunded >= s.cents;
  if (s.who && s.credited && s.status !== "disputed") {
    const take = full ? s.coins - s.back : Math.min(s.coins - s.back, Math.floor((s.coins * cents) / s.cents));
    s.back += take;
    s.who.coins -= take;
    s.left = 0;
    s.status = full ? "refunded" : "part_refunded";
    if (cents > 0) strike(s.who, w.now);
  } else if (full && s.status !== "disputed") s.status = "refunded";
}

/** A bank's dispute, as we hear of it. */
function disputed(w: World, s: Sale, opened: number) {
  if (s.status === "disputed") return;
  const a = s.credited ? s.who : null;
  const after = unsettled(s).some((o) => o.pressed >= opened);
  const before = unsettled(s).some((o) => o.pressed < opened);
  s.taken = { at: w.now, coins: 0, left: s.left, counted: false, hold: [a?.hold ?? null, null], since: [] };
  if (a && (s.status !== "refunded" || after)) {
    const take = s.coins - s.back;
    s.taken.coins = take;
    a.coins -= take;
    s.back = s.coins;
    if (!(s.status === "part_refunded" && before)) {
      s.taken.counted = true;
      a.chargebacks++;
      strike(a, w.now);
      if (a.chargebacks >= 2 && a.closed === null) a.closed = w.now;
      if (a.closed !== null) a.person.barred = true;
    }
    s.taken.hold[1] = a.hold;
  }
  s.left = 0;
  s.status = "disputed";
  for (const o of unsettled(s)) Object.assign(o, { state: "void", stopped: true });
}

/** Support undoes it, the bank having sided with us: what it took and changed is as before, but for what was sent back by hand since. */
function undone(w: World, s: Sale) {
  const t = s.taken!;
  const a = s.who;
  const full = s.refunded >= s.cents;
  Object.assign(s, { taken: null, undone: true, status: full ? "refunded" : s.owed.length || s.booked.length ? "part_refunded" : "paid" });
  for (const o of s.owed.filter((x) => x.stopped)) {
    Object.assign(o, { state: "pending", stopped: false }, a ? {} : { pressed: o.pressed - (o.pressed % DAY) });
    retried(w, s, o);
  }
  if (!a) return;
  const since = t.since.filter((o) => o.cents > 0);
  const gives = !since.length ? t.coins : full ? 0 : t.coins - Math.min(t.coins, since.reduce((n, o) => n + Math.floor((s.coins * o.cents) / s.cents), 0));
  a.coins += gives;
  s.back -= gives;
  s.left = since.length ? 0 : t.left;
  if (!t.counted) return;
  a.count--;
  a.chargebacks--;
  if (held(a, w.now)) {
    if (a.count < PAYMENTS.hold.after) a.hold = w.now;
    else if (a.hold === t.hold[1]) a.hold = Math.min(a.hold!, Math.max(w.now, t.hold[0] ?? 0));
  }
  // (One that came just after it found the hold this one left.)
  for (const x of salesOf(w, a)) if (x.taken && t.hold[1] !== null && x.taken.hold[0] === t.hold[1]) x.taken.hold[0] = t.hold[0];
  const later = salesOf(w, a).some((x) => x.taken?.counted && x.taken.at > t.at);
  if (a.closed !== null && (a.chargebacks < 2 || (a.closed === t.at && !later)) && w.now < a.closed + PAYMENTS.closed.keepDays * DAY) (a.closed = null), (a.person.barred = false);
}

function deleted(w: World, a: Account) {
  const k = a.person.kept;
  const debt = Math.max(0, -a.coins);
  if (a.count || a.chargebacks || a.hold !== null || debt)
    a.person.kept = { count: Math.max(k?.count ?? 0, a.count), chargebacks: Math.max(k?.chargebacks ?? 0, a.chargebacks), hold: a.hold === null ? (k?.hold ?? null) : Math.max(k?.hold ?? 0, a.hold), debt: Math.max(k?.debt ?? 0, debt) };
  // (Its log loses each line's key, so an inquiry heard again is told again.)
  for (const s of salesOf(w, a)) {
    Object.assign(s, { who: null, left: 0, asked: null });
    for (const o of [...s.owed, ...s.booked]) if (o.state === "sent") gone(s, o, o.ref!);
  }
  a.person.account = null;
}

// ---------------- The steps, one at a time: the server's and the model's ----------------

/** What a buyer pays: our price, or now and then another amount (never one of ours: it's all sent back). */
const odd = (rng: Rng, s: Session) => (rng.chance(0.08) ? rng.pick([Math.floor(s.cents / 2), s.cents * 5]) : s.cents);

type Step = (w: World) => Promise<string | null>;
const mustBe = (got: unknown, want: unknown, what: string) => {
  if (got !== want) throw new Error(`${what}: the server says ${String(got)}, the story ${String(want)}`);
};

const STEPS: [number, Step][] = [
  [
    6,
    async function signIn(w) {
      const p = w.rng.pick(w.people);
      const u = await w.signIn(p.email);
      mustBe(!!u, p.account?.closed == null, "signed in");
      if (!u) return `${p.email} is refused: closed`;
      if (!p.account) {
        const k = p.kept;
        p.kept = null;
        p.account = { user: u, person: p, coins: -(k?.debt ?? 0), count: k?.count ?? 0, chargebacks: k?.chargebacks ?? 0, hold: k?.hold ?? null, closed: null, returns: 0, items: new Map() };
        return `${p.email} signs in to a new account`;
      }
      return null;
    },
  ],
  [
    10,
    async function buys(w) {
      const a = buyer(w);
      if (!a) return null;
      const pack = w.rng.pick(PAYMENTS.packs);
      const pending = salesOf(w, a).filter((s) => s.status === "pending");
      const r = await w.buy(a.user, pack);
      const may = () => !w.paused.on && a.closed === null && !held(a, w.now) && !a.person.barred && a.coins >= 0;
      const could = may();
      if (could) for (const s of pending) settle(w, s), s.owed.forEach((o) => sent(w, s, o));
      const paid = could && pending.some((s) => s.status !== "expired");
      mustBe(r.ok, could && !paid, `${a.person.email} buys (${r.ok ? "" : r.message})`);
      if (r.ok) {
        const at = w.stripe.sessions.get(r.session)!;
        w.sales.push({ session: at.id, pi: at.pi, who: a, coins: pack.coins, cents: pack.cents, tax: 0, status: "pending", credited: false, left: 0, back: 0, refunded: 0, paidAt: 0, owed: [], handled: new Set(), booked: [], asked: null, taken: null, undone: false });
      }
      return `${a.person.email} buys ${pack.id}: ${r.ok ? r.session : r.message}`;
    },
  ],
  [
    12,
    async function pays(w) {
      const open = [...w.stripe.sessions.values()].filter((s) => s.status === "open");
      if (!open.length) return null;
      const s = w.rng.pick(open);
      w.stripe.pay(s, w.rng.chance(0.88) ? "US" : w.rng.pick(["IE", null]), w.rng.chance(0.5) ? 0 : w.rng.int(Math.floor(s.cents / 8)), odd(w.rng, s));
      return `${s.id} is paid ${s.cents} from ${s.country}, tax ${s.tax}`;
    },
  ],
  [
    26,
    async function event(w) {
      if (!w.stripe.events.length) return null;
      const i = w.rng.int(w.stripe.events.length);
      const e = w.stripe.events[i]!;
      const again = w.rng.chance(0.2);
      if (!again) w.stripe.events.splice(i, 1);
      const about = w.sales.find((s) => s.pi === e.object.payment_intent);
      const asks = String(e.object.status).startsWith("warning_") && about;
      const over = e.type === "charge.dispute.closed";
      const tells = asks && about.status !== "disputed" && about.asked !== "over" && (over || about.asked === null);
      const told = w.alerts.length;
      // (An event that never comes: only those the sweep makes up for.)
      if (e.type.startsWith("checkout.") && w.rng.chance(0.15)) return `${e.type} ${String(e.object.id)} is lost`;
      mustBe(await w.webhook(e), 200, e.type);
      // (Support is told too much went only where Refund in full still has coins to take.)
      if (w.alerts.slice(told).some((x) => x.includes("too much"))) (hear(w, e), mustBe(about!.back < about!.coins && about!.status !== "refunded", true, `too much of ${about!.session} went`));
      if (asks) mustBe(w.alerts.length - told, tells ? 1 : 0, "support is told of an inquiry");
      if (tells) about.asked = over ? "over" : "told";
      if (e.object.status === "won") mustBe(w.alerts.length, told + 1, "support is told of a dispute won");
      hear(w, e);
      // (An account a dispute closes has its open checkouts closed at Stripe too; one paid already goes back.)
      for (const s of w.sales) if (s.status === "pending" && s.who?.closed === w.now) settle(w, s);
      heard(w);
      return `${e.type} ${String(e.object.payment_intent ?? e.object.id)}${again ? " (and will come again)" : ""}`;
    },
  ],
  [
    6,
    async function comesBack(w) {
      const s = w.rng.pick(w.sales.filter((x) => x.who?.closed === null));
      if (!s) return null;
      const r = await returnCheck(w.sql, w.client, s.who!.user.id, s.session, w.now);
      if (s.status === "pending") settle(w, s);
      heard(w);
      return `${s.who!.person.email} comes back from ${s.session}: ${r.status}`;
    },
  ],
  [
    20,
    async function time(w) {
      const ms = w.rng.pick([1000, 5 * MIN, 20 * MIN, HOUR, 20 * HOUR, 3 * DAY, 15 * DAY, 40 * DAY]) + w.rng.int(1000);
      // (The schedule runs every 15 minutes, so no long time passes without it.)
      if (ms > HOUR + 1000) {
        w.pass(16 * MIN);
        await scheduled(w);
        await same(w);
      }
      w.pass(ms);
      if (ms >= 5 * MIN) await scheduled(w);
      return `time passes: ${Math.round(ms / MIN)} min`;
    },
  ],
  [
    8,
    async function earns(w) {
      const a = buyer(w);
      if (!a) return null;
      const n = 10 + w.rng.int(400);
      await grantReward(w.sql, a.user.id, n, 0, undefined, w.now);
      a.coins += n;
      return `${a.person.email} earns ${n}`;
    },
  ],
  [
    12,
    async function spends(w) {
      const a = buyer(w);
      if (!a) return null;
      // (An item, which can be returned, or a crate key, which can't.)
      const item = w.rng.chance(0.4) ? w.rng.pick(ITEMS) : { id: "a key", price: keyPrice() };
      const key = item.id === "a key";
      const had = a.items.has(item.id);
      const r = key ? await buyKey(w.sql, a.user.id, `story-key-${++w.request}`, w.now, false, item.price) : await buyItem(w.sql, a.user.id, item.id, w.now, false, item.price);
      mustBe(r.ok, had || a.coins >= item.price, `${a.person.email} buys ${item.id} (${r.ok ? "" : r.message})`);
      if (!r.ok || had) return null;
      const bought = salesOf(w, a).filter((s) => s.left > 0);
      let rest = item.price - Math.min(item.price, Math.max(0, a.coins - bought.reduce((n, s) => n + s.left, 0)));
      const from: { sale: Sale; n: number }[] = [];
      for (const s of await inOrder(w, bought)) {
        const n = Math.min(rest, s.left);
        if (n) from.push({ sale: s, n });
        s.left -= n;
        rest -= n;
      }
      a.coins -= item.price;
      if (!key) a.items.set(item.id, { price: item.price, from });
      return `${a.person.email} spends ${item.price} on ${item.id}`;
    },
  ],
  [
    4,
    async function returns(w) {
      const a = buyer(w);
      const item = a && w.rng.pick([...a.items.keys()]);
      if (!a || !item) return null;
      const r = await returnItem(w.sql, a.user.id, item, w.now);
      mustBe(r.ok, a.returns < PAYMENTS.itemReturns, "an item return");
      if (!r.ok) return null;
      const { price, from } = a.items.get(item)!;
      a.items.delete(item);
      a.returns++;
      a.coins += price;
      for (const f of from) if (f.sale.status === "paid") f.sale.left += f.n;
      return `${a.person.email} returns ${item} for ${price}`;
    },
  ],
  [
    10,
    async function refunds(w) {
      const a = buyer(w);
      const s = a && w.rng.pick(salesOf(w, a).filter((x) => x.paidAt));
      if (!a || !s) return null;
      const n = Math.min(s.left, Math.max(0, a.coins));
      const cents = Math.floor((s.cents * n) / s.coins);
      const may = s.status === "paid" && !held(a, w.now) && w.now - s.paidAt < PAYMENTS.refundDays * DAY && cents > 0;
      w.stripe.refundFate = w.rng.pick(["works", "works", "down", "lost"] as const);
      const r = await refundCoins(w.sql, a.user.id, await orderNumber(s.session), w.now, w.send);
      mustBe(r.ok, may, `a refund (${r.ok ? "" : r.message})`);
      if (r.ok) {
        mustBe(`${r.coins}/${r.cents}`, `${n}/${cents}`, "a refund's coins and cents");
        a.coins -= n;
        Object.assign(s, { left: 0, back: s.back + n, refunded: s.refunded + cents, status: n === s.coins ? "refunded" : "part_refunded" });
        s.owed.push({ kind: "coins", cents, pressed: w.now, state: "pending", ref: null });
        strike(a, w.now);
      }
      heard(w);
      return `${a.person.email} refunds ${s.session}: ${r.ok ? `${n} coins, ${cents} cents, sent ${r.sent}` : r.message}`;
    },
  ],
  [
    5,
    async function supportRefunds(w) {
      const s = w.rng.pick(w.sales.filter((x) => w.toClaim.has(x.pi) && x.status !== "disputed")) ?? w.rng.pick(w.sales.filter((x) => x.paidAt));
      if (!s) return null;
      if (s.status !== "disputed") w.toClaim.delete(s.pi);
      w.stripe.refundFate = w.rng.pick(["works", "works", "down", "lost"] as const);
      const may = (s.status === "paid" || s.status === "part_refunded") && (!s.who || s.back < s.coins);
      const r = await refundOrder(w.sql, "admin:a@example.com", await orderNumber(s.session), w.now, w.send);
      mustBe(r.ok, may, `support's refund of ${s.session} (${r.ok ? "" : r.message})`);
      if (r.ok) claimed(w, s, true);
      heard(w);
      return `support refunds ${s.session}: ${r.ok ? `${r.coins} coins, ${r.cents} cents` : r.message}`;
    },
  ],
  [
    2,
    async function supportRefundsAll(w) {
      const p = w.rng.pick(w.people.filter((x) => x.account));
      const a = p?.account;
      if (!a) return null;
      w.stripe.refundFate = w.rng.pick(["works", "down", "lost"] as const);
      const all = salesOf(w, a).filter((s) => s.status === "paid" || (s.status === "part_refunded" && s.back < s.coins));
      const line = await refundAll(w.sql, "admin:a@example.com", a.user.id, w.now, w.send);
      for (const s of all) claimed(w, s, false);
      if (all.length) strike(a, w.now);
      heard(w);
      return `support refunds everything of ${p.email}: ${line}`;
    },
  ],
  [
    5,
    async function dashboard(w) {
      const s = w.rng.pick([...w.stripe.sessions.values()].filter((x) => x.status === "complete"));
      if (!s) return null;
      const left = s.cents + s.tax - w.stripe.returned(s.pi);
      // (While one of our own refunds is owed, support sends exactly that, as its alert asks.)
      const sale = w.sales.find((x) => x.session === s.id)!;
      const owed = sale.owed.find((o) => o.state === "pending" || o.stopped);
      // (Or another amount, now and then, up to the whole payment: then an alert says what to do.)
      const all = owed ? (owed.kind === "unclaimed" ? left : Math.min(left, owed.cents + taxBack(s.tax, owed.cents, s.cents))) : 0;
      const r = w.asks(s.pi) ? (w.sends(s.pi) ?? "") : w.stripe.refund(s.pi, owed ? (w.rng.chance(0.4) ? w.rng.pick([null, 1 + w.rng.int(Math.max(1, all)), 1 + w.rng.int(Math.max(1, left))]) : all) : w.rng.chance(0.5) ? null : 1 + w.rng.int(Math.max(1, left)), null);
      return typeof r === "string" ? null : `by hand in Stripe: ${r.id}, ${r.amount} of ${s.id}`;
    },
  ],
  [
    6,
    async function dispute(w) {
      const s = w.rng.pick([...w.stripe.sessions.values()].filter((x) => x.status === "complete" && x.disputed === null));
      if (!s) return null;
      w.stripe.dispute(s, w.rng.chance(0.5));
      return `the bank disputes ${s.id}`;
    },
  ],
  [
    6,
    async function inquiry(w) {
      const s = w.rng.pick([...w.stripe.sessions.values()].filter((x) => x.status === "complete" && x.disputed === null && !x.asked?.over));
      if (!s) return null;
      if (!s.asked) return w.stripe.asks(s), `the bank asks about ${s.id}`;
      if (w.rng.chance(0.5)) return w.stripe.askedNoMore(s), `the bank's inquiry about ${s.id} is over`;
      return w.stripe.dispute(s), `the bank's inquiry about ${s.id} becomes a dispute`;
    },
  ],
  [
    5,
    async function disputeWon(w) {
      const s = w.rng.pick([...w.stripe.sessions.values()].filter((x) => x.disputed !== null));
      if (!s) return null;
      w.stripe.won(s);
      return `the bank gives ${s.id} back to us`;
    },
  ],
  [
    5,
    async function undoes(w) {
      // (Now and then before the bank has decided: refused.)
      const s = w.rng.pick(w.sales.filter((x) => x.status === "disputed" && (w.stripe.byPi(x.pi)!.disputed === null || w.rng.chance(0.2))));
      if (!s) return null;
      if (w.rng.chance(0.2)) w.stripe.refundFate = "down";
      const may = w.stripe.byPi(s.pi)!.disputed === null;
      mustBe(await w.undo(s.who?.user.id ?? "deleted", s.session), may, `support undoes ${s.session}'s chargeback`);
      if (may) undone(w, s);
      heard(w);
      return `support ${may ? "undoes" : "can't undo"} the chargeback of ${s.session}`;
    },
  ],
  [
    3,
    async function refundFails(w) {
      const r = w.rng.pick(w.stripe.refunds.filter((x) => x.live));
      if (!r) return null;
      r.live = false;
      w.stripe.emit("refund.failed", { id: r.id, status: "failed", amount: r.amount, payment_intent: r.pi });
      return `${r.id} fails at Stripe after all`;
    },
  ],
  [
    4,
    async function deletes(w) {
      const a = buyer(w);
      if (!a) return null;
      await deleteAccount(w.sql, a.user, w.now);
      deleted(w, a);
      return `${a.person.email} deletes the account`;
    },
  ],
  [
    4,
    async function support(w) {
      const a = w.rng.pick(w.people.filter((p) => p.account))?.account;
      if (!a) return null;
      const by = "admin:a@example.com";
      if (a.closed !== null && w.rng.chance(0.3)) {
        await eraseAccount(w.sql, by, a.user.id, w.now);
        deleted(w, a);
        return `support erases ${a.person.email}`;
      }
      if (a.closed !== null) {
        const may = w.now < a.closed + PAYMENTS.closed.keepDays * DAY;
        await reopen(w.sql, by, a.user.id, w.now);
        if (may) Object.assign(a, { closed: null }), (a.person.barred = false);
        return `support reopens ${a.person.email}`;
      }
      if (!held(a, w.now)) return null;
      await liftHold(w.sql, by, a.user.id, w.now);
      a.hold = w.now;
      return `support lifts ${a.person.email}'s hold`;
    },
  ],
  [
    2,
    async function pause(w) {
      w.paused.on = !w.paused.on;
      return `payments ${w.paused.on ? "paused" : "back on"}`;
    },
  ],
];
/** The schedule's run; now and then Stripe refuses every refund it tries. */
async function scheduled(w: World) {
  for (const p of w.people) if (p.account?.closed != null && p.account.closed <= w.now - PAYMENTS.closed.keepDays * DAY) deleted(w, p.account);
  const owed = w.sales.flatMap((s) => (s.status === "disputed" ? [] : unsettled(s).filter((o) => o.pressed > w.now - PAYMENTS.refundRetryHours * HOUR).map((o) => ({ s, o }))));
  w.stripe.refundFate = w.rng.chance(0.3) ? "down" : "works";
  await w.schedule();
  for (const { s, o } of owed) retried(w, s, o);
  // (The sweep: every checkout past its minutes and five more.)
  for (const s of w.sales) if (s.status === "pending" && w.now >= (await madeAt(w, s)) + (PAYMENTS.buyers.checkoutMinutes + 5) * MIN) settle(w, s);
  heard(w);
}
const madeAt = async (w: World, s: Sale) => (await w.raw.first<{ created_at: number }>("SELECT created_at FROM purchases WHERE session_id = ?", s.session))!.created_at;

/** Oldest paid first, a tie by the purchase's own reference, as the spend's rule says. */
async function inOrder(w: World, sales: Sale[]): Promise<Sale[]> {
  const refs = new Map((await w.raw.all<{ session_id: string; ref: string }>("SELECT session_id, ref FROM purchases WHERE ref IS NOT NULL")).map((r) => [r.session_id, r.ref]));
  return [...sales].sort((a, b) => a.paidAt - b.paidAt || (refs.get(a.session)! < refs.get(b.session)! ? -1 : 1));
}
function claimed(w: World, s: Sale, counts: boolean) {
  const cents = s.cents - s.refunded;
  if (s.who) {
    s.who.coins -= s.coins - s.back;
    if (counts) strike(s.who, w.now);
    s.back = s.coins;
  }
  Object.assign(s, { left: 0, refunded: s.cents, status: "refunded" });
  s.owed.push({ kind: "claim", cents, pressed: w.now, state: "pending", ref: null });
}
/** A retry's money: ours at Stripe by its key, or one support made by hand since that nothing here holds yet. */
function retried(w: World, s: Sale, o: Owed) {
  if (o.state !== "pending") return;
  const holds = new Set([...s.owed.map((x) => x.ref), ...s.handled]);
  const own = w.stripe.refunds.find((r) => r.key === `${s.session}:${o.kind}` && r.live);
  const hand = own ?? w.stripe.refunds.find((r) => o.kind !== "unclaimed" && r.pi === s.pi && !r.key && r.live && r.created >= Math.floor(o.pressed / 1000) && !holds.has(r.id));
  // (Ours failed at Stripe after its answer was lost: for 24 hours Stripe answers its key as it did the first time, and it stays pending.)
  const dead = w.stripe.refundFate !== "down" && w.stripe.refunds.some((r) => r.key === `${s.session}:${o.kind}` && w.now < r.created * 1000 + DAY);
  if (!hand && !(o.kind === "unclaimed" && dead) && allBack(w, s, o)) return void (o.state = "void");
  if (!hand) return;
  if (!hand.key) s.handled.add(hand.id);
  gone(s, o, hand.id);
}
/** An event's word, before the server hears it. */
function hear(w: World, e: Event) {
  const s = w.sales.find((x) => x.session === e.object.id || x.pi === e.object.payment_intent);
  // (A dispute won: only support is told, and undoes it by hand.)
  if (!s || e.object.status === "won") return;
  // (Every event about a payment starts from the payment itself: a refund or a dispute may come before the word that it was paid.)
  // (One that can't be credited goes back at once, before the refund we heard of is read.)
  if (e.type !== "checkout.session.expired") {
    settle(w, s);
    for (const o of s.owed) if (o.pressed === w.now) sent(w, s, o);
  } else if (s.status === "pending") s.status = "expired";
  if (e.type === "charge.refunded") {
    for (const r of w.stripe.refunds.filter((x) => x.pi === s.pi && !x.key && x.live)) if (!s.handled.has(r.id)) byHand(w, s, r);
    const took = w.stripe.byPi(s.pi)!;
    for (const o of s.owed.filter((x) => x.state === "pending" || x.stopped)) if ((o.kind === "unclaimed" ? w.stripe.returned(s.pi) >= took.cents + took.tax : allBack(w, s, o)) && !w.stripe.refunds.some((x) => x.key === `${s.session}:${o.kind}` && x.live)) Object.assign(o, { state: "void", stopped: false });
  }
  // (Opened when the money was taken: an inquiry before it takes nothing.)
  // (After an undo, only a dispute the bank still holds against us: a new one, or an appeal, opened when we're told.)
  const real = (status: unknown) => status === "needs_response" || status === "appeal_needs_response";
  if (!real(e.object.status)) return;
  if (!s.undone) disputed(w, s, (e.object.balance_transactions as { created: number }[])[0]!.created * 1000);
  else if (real(w.stripe.disputes.find((d) => d.id === e.object.id)!.status)) disputed(w, s, e.at * 1000);
}
/** After a step: each refund whose money the server just tried to send. */
function heard(w: World) {
  for (const s of w.sales) for (const o of s.owed) if (o.pressed === w.now) sent(w, s, o);
  w.stripe.refundFate = "works";
}

// ---------------- What must hold ----------------

const rowsOf = (sql: Sql) =>
  sql.all<{ session_id: string; ref: string | null; user_id: string; coins: number; remaining: number; cents: number; tax_cents: number; status: string; refunded_cents: number; payment_intent: string | null }>("SELECT * FROM purchases");
const refundsOf = (sql: Sql) => sql.all<{ op_id: string; session_id: string; user_id: string; kind: string; cents: number; coins: number; stripe_ref: string | null; status: string }>("SELECT * FROM refunds");

/** The database is what the model says, to the coin. */
async function same(w: World) {
  const rows = new Map((await rowsOf(w.raw)).map((r) => [r.session_id, r]));
  const got: string[] = [];
  const want: string[] = [];
  for (const s of w.sales) {
    const r = rows.get(s.session)!;
    got.push(`${s.session} ${r.user_id === "deleted" ? "nobody" : r.user_id} ${r.status} left ${r.remaining} refunded ${r.refunded_cents}`);
    want.push(`${s.session} ${s.who?.user.id ?? "nobody"} ${s.status} left ${s.left} refunded ${s.refunded}`);
    const owed = (await refundsOf(w.raw)).filter((x) => x.session_id === s.session && x.kind !== "chargeback");
    got.push(...owed.map((x) => `  ${x.kind} ${x.cents} ${x.status} ${x.status === "void" ? null : x.stripe_ref}`).sort());
    want.push(...[...s.owed, ...s.booked].map((x) => `  ${x.kind} ${x.cents} ${x.state} ${x.state === "void" ? null : x.ref}`).sort());
  }
  for (const p of w.people) {
    const a = p.account;
    if (!a) continue;
    const u = await w.raw.first<{ coins: number; refund_count: number; chargebacks: number; hold_until: number | null; closed_at: number | null }>(
      "SELECT COALESCE((SELECT coins FROM wallets WHERE user_id = users.id), 0) AS coins, refund_count, chargebacks, hold_until, closed_at FROM users WHERE id = ?",
      a.user.id,
    );
    got.push(`${p.email} coins ${u?.coins} counted ${u?.refund_count} chargebacks ${u?.chargebacks} hold ${u?.hold_until} closed ${u?.closed_at}`);
    want.push(`${p.email} coins ${a.coins} counted ${a.count} chargebacks ${a.chargebacks} hold ${a.hold} closed ${a.closed}`);
  }
  if (got.join("\n") !== want.join("\n")) throw new Error(`the server and the story differ:\n- ${got.filter((x) => !want.includes(x)).join("\n- ")}\n+ ${want.filter((x) => !got.includes(x)).join("\n+ ")}\n`);
}

/** True at any moment, however requests met: the balances are the ledger's, and no purchase gives or takes more than it is. */
async function sound(w: World) {
  expect(await ledgerCheck(w.raw, 50)).toEqual([]);
  const users = new Set((await w.raw.all<{ id: string }>("SELECT id FROM users")).map((u) => u.id));
  for (const x of await w.raw.all<{ user_id: string }>("SELECT user_id FROM wallets UNION SELECT user_id FROM inventory")) expect(users.has(x.user_id), `a wallet or an item of ${x.user_id}, who's gone`).toBe(true);
  const legs = await w.raw.all<{ op_id: string; asset_kind: string; delta: number; source_id: string | null }>("SELECT op_id, asset_kind, delta, source_id FROM ledger WHERE asset_kind = 'coins' AND source_id IS NOT NULL");
  const refunds = await refundsOf(w.raw);
  for (const r of await rowsOf(w.raw)) {
    const at = w.stripe.sessions.get(r.session_id)!;
    const mine = refunds.filter((x) => x.session_id === r.session_id);
    expect(r.user_id === "deleted" || users.has(r.user_id), `${r.session_id} names an account that's gone`).toBe(true);
    for (const x of mine) expect(x.user_id === "deleted" || users.has(x.user_id), `${x.op_id} names an account that's gone`).toBe(true);
    expect(r.ref === null, `${r.session_id} keeps its reference with its account only`).toBe(r.user_id === "deleted");
    if (r.status !== "paid") expect(r.remaining, `${r.session_id} is ${r.status}`).toBe(0);
    // (Each of our refunds went once at most, and no refund at Stripe is on two rows.)
    const refs = mine.flatMap((x) => (x.stripe_ref && x.kind !== "chargeback" ? [x.stripe_ref] : []));
    expect(new Set(refs).size).toBe(refs.length);
    const keys = w.stripe.refunds.filter((x) => x.pi === at.pi && x.live && x.key).map((x) => x.key);
    expect(new Set(keys).size).toBe(keys.length);
    if (!r.ref) continue;
    const ops = (start: string) => legs.filter((l) => l.op_id.startsWith(`${start}:${r.ref}`)).reduce((n, l) => n + l.delta, 0);
    const credited = ops("pay");
    const back = 0 - (ops("refund") + ops("claim") + ops("chargeback") + ops("undo:chargeback") + ops("dashboard"));
    expect([0, r.coins]).toContain(credited);
    if (credited) expect([at.status, at.country]).toEqual(["complete", "US"]);
    expect(back, `${r.session_id}: coins taken back of ${credited} given`).toBeLessThanOrEqual(credited);
    if (r.status === "disputed" || r.status === "refunded") expect(back, `${r.session_id} is ${r.status}`).toBe(credited);
    if (r.status === "paid") expect(back).toBe(0);
  }
}

/** What support was told to send since `from` (but for its own refund that we don't count: it knows if it's sent) is really missing, to the cent, or the buyer would have it twice. */
async function asksRight(w: World, from: number) {
  for (const line of w.alerts.slice(from)) {
    const m = line.match(/^stripe: refund (\S+) .*(?:no more coins: | send its )(\d+) cents/);
    if (!m || line.endsWith("unless that's been done since")) continue;
    const { pi } = w.stripe.refunds.find((r) => r.id === m[1])!;
    const s = w.stripe.byPi(pi)!;
    const p = (await rowsOf(w.raw)).find((r) => r.session_id === s.id)!;
    const mine = await w.raw.all<{ kind: string; cents: number; status: string; created_at: number; stopped: number | null }>("SELECT kind, cents, status, created_at, stopped FROM refunds WHERE session_id = ? AND kind != 'chargeback'", s.id);
    const never = mine.some((r) => r.kind === "unclaimed");
    const coming = mine.filter((r) => (r.stopped && !w.stripe.refunds.some((x) => x.live && x.key === `${s.id}:${r.kind}`)) || (r.status === "pending" && r.created_at > w.now - PAYMENTS.refundRetryHours * 60 * MIN && !w.stripe.refunds.some((x) => x.key === `${s.id}:${r.kind}`)));
    const says = never ? s.cents + s.tax : p.refunded_cents + taxBack(p.tax_cents, p.refunded_cents, p.cents);
    const lacks = never && coming.length ? 0 : says - w.stripe.returned(pi) - coming.reduce((n, r) => n + r.cents + taxBack(p.tax_cents, r.cents, p.cents), 0);
    expect(lacks, `${s.id} lacks ${lacks}, and support was told: ${line}`).toBeGreaterThanOrEqual(Number(m[2]));
    expect(lacks, `${s.id} lacks only what rounding takes, and support was told: ${line}`).toBeGreaterThan(never ? 0 : mine.length - 1);
  }
}

/** Everything Stripe has to say is heard, the schedule runs, and support sends what's stuck, as its alert asks. Then money and coins tell one story. */
async function settled(w: World) {
  w.paused.on = false;
  for (let round = 0; round < 6; round++) {
    while (w.stripe.events.length) mustBe(await w.webhook(w.stripe.events.shift()!), 200, "an event");
    w.pass(40 * MIN);
    await w.schedule();
    // (Every dispute the bank closed in our favor is undone, as its alert asks.)
    for (const r of await rowsOf(w.raw)) if (r.status === "disputed" && w.stripe.sessions.get(r.session_id)!.disputed === null) mustBe(await w.undo(r.user_id, r.session_id), true, `support undoes ${r.session_id}'s chargeback`);
    if (round < 2) continue;
    if (round === 2) w.pass(DAY);
    const owed = await w.raw.all<{ session_id: string; kind: string; cents: number; status: string }>("SELECT session_id, kind, cents, status FROM refunds WHERE kind != 'chargeback' AND status IN ('pending', 'sent') ORDER BY created_at");
    for (const pi of [...w.toClaim]) w.toClaim.delete(pi), await refundOrder(w.sql, "admin:a@example.com", await orderNumber(w.stripe.byPi(pi)!.id), w.now, w.send);
    for (const s of w.stripe.sessions.values()) if (w.asks(s.pi)) w.sends(s.pi);
    for (const o of owed) {
      const s = w.stripe.sessions.get(o.session_id)!;
      if (o.status === "pending") w.stripe.refund(s.pi, Math.min(o.kind === "unclaimed" ? Infinity : o.cents + taxBack(s.tax, o.cents, s.cents), s.cents + s.tax - w.stripe.returned(s.pi)), null);
    }
  }
  await sound(w);
  const rows = await rowsOf(w.raw);
  const refunds = await refundsOf(w.raw);
  for (const s of w.stripe.sessions.values()) {
    const r = rows.find((x) => x.session_id === s.id);
    if (s.status !== "complete") {
      if (r) expect(r.status).toBe("expired");
      continue;
    }
    // (Every payment has its row, and a row is never left waiting.)
    expect(r, `${s.id} was paid`).toBeDefined();
    expect(["paid", "refunded", "part_refunded", "disputed"], `${s.id} was paid`).toContain(r!.status);
    expect(r!.status === "disputed", `${s.id} disputed`).toBe(s.disputed !== null);
    const mine = refunds.filter((x) => x.session_id === s.id && x.kind !== "chargeback");
    if (s.disputed !== null) {
      expect(mine.filter((x) => x.status === "pending")).toEqual([]);
      continue;
    }
    expect(mine.filter((x) => x.status !== "sent" && !(x.status === "void" && w.stripe.returned(s.pi) === s.cents + s.tax)).map((x) => `${x.kind} ${x.cents} ${x.status}`), `${s.id}: every refund went, at Stripe ${JSON.stringify(w.stripe.refunds.filter((x) => x.pi === s.pi))}`).toEqual([]);
    // (What the buyer has back is what we say we gave, its tax with it, to the cent a proportion rounds.)
    const back = w.stripe.returned(s.pi);
    // (Never one of ours to keep: whatever Stripe took goes back.)
    const said = s.cents === r!.cents ? r!.refunded_cents + taxBack(s.tax, r!.refunded_cents, s.cents) : s.cents + s.tax;
    // (Another amount by hand than ours was to send is put right by now, as each alert asked.)
    expect(Math.abs(back - said), `${s.id}: ${back} went back and we say ${said}`).toBeLessThanOrEqual(mine.length);
    // (Never more than was paid, never one refund's money twice, and never both the coins and their money.)
    expect(back, `${s.id}: ${back} went back of ${s.cents + s.tax}`).toBeLessThanOrEqual(s.cents + s.tax);
    expect(mine.filter((x) => x.kind === "dashboard" && w.forOurs.has(x.stripe_ref!)).map((x) => x.stripe_ref), `${s.id}: made by hand for one of ours, and booked as another`).toEqual([]);
    const ref = r!.ref;
    if (ref) {
      const kept = (await w.raw.first<{ n: number }>("SELECT COALESCE(SUM(delta), 0) AS n FROM ledger WHERE asset_kind = 'coins' AND source_id IS NOT NULL AND (op_id LIKE ? OR op_id LIKE ?)", `%:${ref}`, `%:${ref}:%`))!.n;
      const price = Math.round((kept * r!.cents) / r!.coins) + Math.round((back * s.cents) / (s.cents + s.tax));
      expect(price, `${s.id}: the buyer keeps ${kept} of ${r!.coins} coins, and has ${back} back`).toBeLessThanOrEqual(s.cents + mine.length + 1);
    }
    // (A deleted account's sale refunded in part by hand stays `paid`: only the record, and `refunded` in full.)
    if (r!.status === "paid" && r!.user_id !== "deleted") expect(back).toBe(0);
  }
}

async function world(seed: number) {
  const rng = seeded(seed);
  seedCrypto(rng);
  forgetTax();
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return new World(rng, sql);
}
const told = async (seed: number, w: World, tell: () => Promise<void>) => {
  try {
    await tell();
  } catch (e) {
    throw new Error(`seed ${seed}: ${e instanceof Error ? e.message : String(e)}\n${w.log.slice(-Number(process.env.STORY_LOG ?? 25)).join("\n")}`, { cause: e });
  }
};

// ---------------- At once ----------------

/** What two or three requests of one moment do, mostly about one person and one of their purchases. */
async function moment(w: World, users: Map<string, User>): Promise<string> {
  const { rng } = w;
  const by = "admin:a@example.com";
  const email = rng.pick([...users.keys()]);
  const u = users.get(email)!;
  const mine = await w.raw.all<{ session_id: string }>("SELECT session_id FROM purchases WHERE user_id = ? ORDER BY session_id", u.id);
  const sale = rng.pick(mine)?.session_id;
  const pi = sale && w.stripe.sessions.get(sale)!.pi;
  const about = w.stripe.events.filter((e) => sale && (e.object.id === sale || e.object.payment_intent === pi));
  const order = sale ? await orderNumber(sale) : null;
  const owned = rng.pick(await w.raw.all<{ item_id: string }>("SELECT item_id FROM inventory WHERE user_id = ? ORDER BY item_id", u.id))?.item_id;
  const item = rng.pick(ITEMS);
  const said: string[] = [];
  const hears = (events: Event[]) => {
    const e = rng.pick(events);
    if (!e) return null;
    return ["hears", async () => {
      // (Stripe sends it again until we say we have it; now and then it does so anyway.)
      // (Changed twice while it was read: the server asks for it again on purpose.)
      const status = await w.webhook(e).catch((x: Error) => (x.message.includes("changed twice") ? 500 : Promise.reject(x)));
      if (status === 200 && rng.chance(0.8)) w.stripe.events = w.stripe.events.filter((x) => x !== e);
      return `${e.type} ${status}`;
    }] as const;
  };
  const kinds: [number, () => readonly [string, () => Promise<unknown>] | null][] = [
    [8, () => hears(about)],
    [3, () => hears(w.stripe.events)],
    [4, () => (sale ? ["comes back", () => returnCheck(w.sql, w.client, u.id, sale, w.now)] : null)],
    [4, () => ["buys coins", () => w.buy(u, rng.pick(PAYMENTS.packs))]],
    [6, () => (order ? ["refunds", () => refundCoins(w.sql, u.id, order, w.now, w.send)] : null)],
    [3, () => (order ? ["support refunds", () => refundOrder(w.sql, by, order, w.now, w.send)] : null)],
    [6, () => (sale && w.stripe.disputes.some((d) => d.payment_intent === pi && d.status === "won") ? ["support undoes the chargeback", () => w.undo(u.id, sale)] : null)],
    [1, () => ["support refunds all", () => refundAll(w.sql, by, u.id, w.now, w.send)]],
    [4, () => ["buys an item", () => buyItem(w.sql, u.id, item.id, w.now, false, item.price)]],
    [2, () => ["buys a key", () => buyKey(w.sql, u.id, `story-key-${++w.request}`, w.now, false, keyPrice())]],
    [3, () => (owned ? ["returns an item", () => returnItem(w.sql, u.id, owned, w.now)] : null)],
    [3, () => ["deletes the account", () => deleteAccount(w.sql, u, w.now)]],
    [3, () => ["the schedule", () => w.schedule()]],
    [1, () => ["support lifts the hold", () => liftHold(w.sql, by, u.id, w.now)]],
    [1, () => ["support reopens", () => reopen(w.sql, by, u.id, w.now)]],
    [1, () => ["support erases", () => eraseAccount(w.sql, by, u.id, w.now)]],
  ];
  const all = kinds.flatMap(([n, k]) => Array.from({ length: n }, () => k));
  const actors: (() => Promise<unknown>)[] = [];
  for (let tries = 0; actors.length < 2 + rng.int(2) && tries < 20; tries++) {
    const a = rng.pick(all)();
    if (a) actors.push(a[1]), said.push(a[0]);
  }
  w.paused.on = rng.chance(0.15);
  const fault = rng.chance(0.4) ? 0.08 : 0;
  const out = await w.turns.together(actors, fault);
  // (Nothing went wrong but the meeting itself: every request has an answer.)
  if (!fault) for (const [i, o] of out.entries()) if (o.status === "rejected") throw new Error(`${said[i]} broke: ${o.reason instanceof Error ? o.reason.stack : String(o.reason)}`);
  const how = (o: PromiseSettledResult<unknown>) => (o.status === "rejected" ? String(o.reason) : (JSON.stringify(o.value) ?? "done").slice(0, 120));
  return `${email} ${sale ?? ""}: ${said.map((x, i) => `${x} -> ${how(out[i]!)}`).join(" | ")}`;
}
/** What happens at Stripe between moments: a buyer pays, the bank disputes, a refund fails, support refunds there. */
async function meanwhile(w: World): Promise<string | null> {
  const { rng } = w;
  const has = new Set((await w.raw.all<{ session_id: string }>("SELECT session_id FROM purchases")).map((r) => r.session_id));
  const all = [...w.stripe.sessions.values()];
  // (A checkout we keep no purchase of was never shown to the buyer.)
  const open = rng.pick(all.filter((s) => s.status === "open" && has.has(s.id)));
  if (open && rng.chance(0.7)) return w.stripe.pay(open, rng.chance(0.9) ? "US" : null, rng.chance(0.5) ? 0 : rng.int(Math.floor(open.cents / 8)), odd(rng, open)), `${open.id} is paid ${open.cents} from ${open.country}`;
  const paid = rng.pick(all.filter((s) => s.status === "complete" && s.disputed === null));
  if (paid && rng.chance(0.08)) return w.stripe.dispute(paid, rng.chance(0.5)), `the bank disputes ${paid.id}`;
  const theirs = rng.pick(all.filter((s) => s.disputed !== null));
  if (theirs && rng.chance(0.25)) return w.stripe.won(theirs), `the bank gives ${theirs.id} back to us`;
  if (paid && w.toClaim.has(paid.pi) && !(await w.raw.first("SELECT 1 AS ok FROM purchases WHERE session_id = ? AND status = 'disputed'", paid.id)) && rng.chance(0.3) && w.toClaim.delete(paid.pi)) return `support takes the rest of ${paid.id}: ${JSON.stringify(await refundOrder(w.sql, "admin:a@example.com", await orderNumber(paid.id), w.now, w.send))}`;
  if (paid && !paid.asked && rng.chance(0.08)) return w.stripe.asks(paid), `the bank asks about ${paid.id}`;
  if (paid?.asked && !paid.asked.over && rng.chance(0.2)) return w.stripe.askedNoMore(paid), `the bank's inquiry about ${paid.id} is over`;
  const went = rng.pick(w.stripe.refunds.filter((r) => r.live));
  if (went && rng.chance(0.05)) return (went.live = false), w.stripe.emit("refund.failed", { id: went.id, status: "failed", amount: went.amount, payment_intent: went.pi }), `${went.id} fails at Stripe after all`;
  // (Support sends what's owed, as its alert asks: one of ours not sent yet, or one that failed.)
  const ours = paid ? await w.raw.all<{ cents: number; kind: string; status: string; stripe_ref: string | null }>("SELECT cents, kind, status, stripe_ref FROM refunds WHERE session_id = ? AND (status IN ('pending', 'sent') OR stopped = 1) AND kind != 'chargeback' ORDER BY created_at, op_id", paid.id) : [];
  const owed = ours.find((o) => o.status !== "sent");
  // (One made there that we haven't heard of yet: support waits for it.)
  const known = new Set((await w.raw.all<{ stripe_ref: string }>("SELECT stripe_ref FROM refunds WHERE stripe_ref IS NOT NULL")).map((x) => x.stripe_ref));
  if (paid && !w.stripe.refunds.some((x) => x.pi === paid.pi && !x.key && !known.has(x.id)) && rng.chance(0.08)) {
    const left = paid.cents + paid.tax - w.stripe.returned(paid.pi);
    const all = owed ? (owed.kind === "unclaimed" ? left : Math.min(left, owed.cents + taxBack(paid.tax, owed.cents, paid.cents))) : 0;
    const r = w.asks(paid.pi) ? w.sends(paid.pi) : w.stripe.refund(paid.pi, owed ? (rng.chance(0.4) ? rng.pick([null, 1 + rng.int(Math.max(1, all)), 1 + rng.int(Math.max(1, left))]) : all) : rng.chance(0.5) ? null : 1 + rng.int(Math.max(1, left)), null);
    if (r && typeof r !== "string") {
      if (owed && owed.kind !== "unclaimed" && r.amount === all && !w.stripe.refunds.some((x) => x.key === `${paid.id}:${owed.kind}`)) w.forOurs.add(r.id);
      return `by hand in Stripe: ${r.id}, ${r.amount} of ${paid.id}${w.forOurs.has(r.id) ? `, our ${owed!.kind}'s money` : ""}`;
    }
  }
  return null;
}

const weighted = STEPS.flatMap(([n, s]) => Array.from({ length: n }, () => s));

afterAll(() => void vi.unstubAllGlobals());

describe("buying coins, as random stories", () => {
  it("one thing at a time: the wallet, every purchase, its refunds, the counts, the hold and the closing are the story's after every step", async () => {
    for (const seed of seeds(30, 37)) {
      const w = await world(seed);
      await told(seed, w, async () => {
        await STEPS[0]![1](w);
        for (let i = 0; i < 70; i++) {
          w.pass(1 + w.rng.int(2000));
          const from = w.alerts.length;
          const line = await w.rng.pick(weighted)(w);
          if (!line) continue;
          w.say(line);
          await same(w);
          await asksRight(w, from);
        }
        await settled(w);
      });
    }
  }, STORY_MS);

  it("at once, with calls that fail: no coin made or lost at any moment, and in the end the money at Stripe and the coins tell one story", async () => {
    for (const seed of seeds(30, 91, 920016)) {
      const w = await world(seed);
      await told(seed, w, async () => {
        const users = new Map<string, User>();
        for (let i = 0; i < 30; i++) {
          for (const p of w.people) {
            const there = users.get(p.email) && (await w.raw.first("SELECT 1 AS ok FROM users WHERE id = ?", users.get(p.email)!.id));
            const u = there ? null : await w.signIn(p.email);
            if (u) users.set(p.email, u), await grantReward(w.raw, u.id, w.rng.int(600), 0, undefined, w.now);
          }
          const ms = w.rng.pick([1000, 1000, 30_000, 20 * MIN, 3 * DAY]) + w.rng.int(1000);
          // (No long time passes without the schedule.)
          if (ms > DAY) w.pass(20 * MIN), await w.schedule();
          w.pass(ms);
          const line = await meanwhile(w);
          if (line) w.say(line);
          w.pass(1000 + w.rng.int(1000));
          const from = w.alerts.length;
          w.say(await moment(w, users));
          await sound(w);
          await asksRight(w, from);
        }
        await settled(w);
      });
    }
  }, STORY_MS);
});
