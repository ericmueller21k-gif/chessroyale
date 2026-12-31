import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUY_LINES, PAYMENTS } from "@chessroyale/core";
import type { PaidAnswer } from "../src/payments.ts";

/**
 * Back from Stripe's page (Dec 23; payments.ts watchPaid): asked until the payment is settled, soon and then more slowly, and at once when
 * the page is looked at again. And a Refund or an item's Return pressed again after no answer (refundPurchase, returnShopItem).
 */
const W = PAYMENTS.paidAsk;
const PENDING = { status: "pending", message: "soon" };
let answers: (object | number | "lost")[] = [];
let sent: { path: string; body: Record<string, unknown> }[] = [];
let page: EventTarget & { visibilityState: string };
let tab: EventTarget;
let t: (typeof import("../src/i18n/index.ts"))["t"];
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(async () => {
  vi.useFakeTimers();
  [answers, sent] = [[], []];
  page = Object.assign(new EventTarget(), { visibilityState: "visible", documentElement: {} });
  tab = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("addEventListener", tab.addEventListener.bind(tab));
  vi.stubGlobal("removeEventListener", tab.removeEventListener.bind(tab));
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (!path.startsWith("/api/buy/")) return Response.json({ message: "no" }, { status: 400 });
    sent.push({ path, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    const a = answers.shift() ?? PENDING;
    if (a === "lost") throw new TypeError("Failed to fetch");
    return typeof a === "number" ? Response.json({ message: `status ${a}` }, { status: a }) : Response.json(a);
  });
  vi.resetModules();
  // (The coin screen's words, as its chunk loads them.)
  const words = await import("../src/i18n/index.ts");
  await words.loadAllWords();
  t = words.t;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("back from Stripe's page", () => {
  it("another watch starting asks about the one before a last time: paid, that's still heard, as late; anything else isn't, and it's not asked again", async () => {
    const { watchPaid } = await import("../src/payments.ts");
    const heard: [string, PaidAnswer, boolean?][] = [];
    const watch = (id: string) => watchPaid(id, (r, late) => heard.push([id, r, late]));
    const paid = (first: boolean) => ({ status: "paid", coins: 200, first });
    watch("cs_1");
    await flush();
    answers = [paid(true), paid(false)];
    watch("cs_2");
    await flush();
    expect(heard.slice(1)).toEqual([["cs_1", paid(true), true], ["cs_2", paid(false), undefined]]);
    // (Settled, so not asked about again; the next, replaced unpaid, says nothing more.)
    watch("cs_3");
    await flush();
    watch("cs_4");
    await flush();
    expect(sent.map((s) => s.body.session)).toEqual(["cs_1", "cs_1", "cs_2", "cs_3", "cs_3", "cs_4"]);
    expect(heard.slice(3).map(([id]) => id)).toEqual(["cs_3", "cs_4"]);
    await vi.advanceTimersByTimeAsync(W.soonMs);
    expect(sent.at(-1)!.body.session).toBe("cs_4");
    expect(sent).toHaveLength(7);
  });

  it("asks soon, then more slowly, then only when the page is looked at again; paid, it stops for good", async () => {
    const { watchPaid } = await import("../src/payments.ts");
    const heard: PaidAnswer[] = [];
    watchPaid("cs_1", (r) => heard.push(r));
    await flush();
    expect(sent).toEqual([{ path: "/api/buy/paid", body: { session: "cs_1" } }]);
    await vi.advanceTimersByTimeAsync(W.soonMs * (W.soon - 1));
    expect(sent).toHaveLength(W.soon);
    await vi.advanceTimersByTimeAsync(W.laterMs - 1);
    expect(sent).toHaveLength(W.soon);
    await vi.advanceTimersByTimeAsync(1 + W.laterMs * W.later * 2);
    expect(sent).toHaveLength(W.soon + W.later);
    // Hidden: nothing. Looked at again: asked at once, and the coins are in.
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(sent).toHaveLength(W.soon + W.later);
    answers = [{ status: "paid", coins: 200, first: true }];
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(heard.at(-1)).toEqual({ status: "paid", coins: 200, first: true });
    const n = sent.length;
    page.dispatchEvent(new Event("visibilitychange"));
    tab.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(W.laterMs * 3);
    expect(sent).toHaveLength(n);
  });

  it("says the server's line in the language shown: still confirming, and ended before it was paid", async () => {
    const words = await import("../src/i18n/index.ts");
    await words.loadLang("de");
    await words.loadAllWords();
    words.tryWords({ "server.buy.paidPending": "Kommt gleich.", "server.buy.paidEnded": "Nicht bezahlt." });
    const { watchPaid } = await import("../src/payments.ts");
    const heard: PaidAnswer[] = [];
    answers = [{ status: "pending", message: BUY_LINES.paidPending }, { status: "ended", message: BUY_LINES.paidEnded }];
    watchPaid("cs_1", (r) => heard.push(r));
    await vi.advanceTimersByTimeAsync(W.soonMs);
    expect(heard).toEqual([{ status: "pending", message: "Kommt gleich." }, { status: "ended", message: "Nicht bezahlt." }]);
  });

  it("no answer: says the coins will still arrive and asks again, at once as the connection comes back; a refusal ends it with its line; the pop-up closed, it still asks", async () => {
    const { watchPaid } = await import("../src/payments.ts");
    const heard: PaidAnswer[] = [];
    answers = ["lost", 500];
    const watch = watchPaid("cs_1", (r) => heard.push(r));
    await flush();
    tab.dispatchEvent(new Event("online"));
    await flush();
    expect(heard).toEqual([1, 2].map(() => ({ status: "pending", message: t("coins.paidNoAnswer") })));
    watch.stop();
    answers = [409];
    await vi.advanceTimersByTimeAsync(W.soonMs);
    expect([sent.length, heard.length]).toEqual([3, 2]);
    await vi.advanceTimersByTimeAsync(W.laterMs * 3);
    expect(sent).toHaveLength(3);
  });

  it("asked too often (429): still being confirmed, and asked again until the coins are in", async () => {
    const { watchPaid } = await import("../src/payments.ts");
    const heard: PaidAnswer[] = [];
    answers = [429, { status: "paid", coins: 200, first: false }];
    watchPaid("cs_1", (r) => heard.push(r));
    await vi.advanceTimersByTimeAsync(W.soonMs);
    expect(heard).toEqual([
      { status: "pending", message: BUY_LINES.paidPending },
      { status: "paid", coins: 200, first: false },
    ]);
  });
});

it("a Refund with no answer, pressed again: it says so, and gets the refund made", async () => {
  const { refundPurchase } = await import("../src/payments.ts");
  const { NO_ANSWER } = await import("../src/account.ts");
  answers = ["lost", { coins: 200, cents: 199 }, 409];
  expect(await refundPurchase("A").catch((e: Error) => e.message)).toBe(t(NO_ANSWER));
  expect(await refundPurchase("A")).toEqual({ coins: 200, cents: 199 });
  await refundPurchase("A").catch(() => undefined);
  expect(sent.map((s) => s.body)).toEqual([{ order: "A" }, { order: "A", again: true }, { order: "A" }]);
});

it("an item's Return with no answer, pressed again: it gets the return made", async () => {
  const { returnShopItem } = await import("../src/payments.ts");
  answers = ["lost", { coins: 350 }, 409];
  await returnShopItem("king-storm").catch(() => undefined);
  expect(await returnShopItem("king-storm")).toEqual({ coins: 350 });
  await returnShopItem("king-storm").catch(() => undefined);
  expect(sent.map((s) => s.body)).toEqual([{ item: "king-storm" }, { item: "king-storm", again: true }, { item: "king-storm" }]);
});
