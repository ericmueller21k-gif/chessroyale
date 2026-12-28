import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A crate key bought for coins (Dec 3, the Shop's Crate Key card; account.ts buyCrateKey, Shop.tsx KeyPop). A buy whose answers are lost
 * on the way (the buy went through, the phone never heard) says so in a plain line, reads the coins again, and the next buy is asked under
 * the same request id, so the server answers the first buy and charges nothing more (PR #1218's review, M1: the next tap was a second buy).
 * The id is kept by buyCrateKey, not the pop-up, so a close and a reopen keep it too (the delta review, D1). Each test loads account.ts
 * afresh: the kept id is the module's.
 */

const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], shop: { coins: 300 }, locker: { items: [], equipped: {}, look: {}, crates: 0, keys: 0 } };

type Answer = "lost" | "cut" | "gate" | { status: number; message?: string };

/**
 * The server: buys a key once per request id (the price 100). `answers`: what each send gets back in turn after the buy went through or
 * was refused (`lost`: no answer; `cut`: a 200 cut off on the way; `gate`: the site's gate; a status: refused, nothing bought, with no
 * message a bare page); past the list, the buy's answer. `meDown`: the profile's re-reads get no answer.
 */
function server(answers: Answer[] = []) {
  const bought = new Set<string>();
  const sent: string[] = [];
  const me: string[] = [];
  let coins = 300;
  const s = { bought, sent, me, coins: () => coins, meDown: false };
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const profile = () => Response.json({ ...PROFILE, shop: { coins }, locker: { ...PROFILE.locker, keys: bought.size } });
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/me")) {
      me.push(path);
      if (s.meDown) throw new TypeError("Load failed");
      return profile();
    }
    const { request } = JSON.parse(String(init?.body)) as { request: string };
    sent.push(request);
    const a = answers.shift();
    if (a && typeof a === "object") return a.message ? Response.json({ message: a.message }, { status: a.status }) : new Response("Bad gateway", { status: a.status });
    if (a === "gate") return new Response("", { status: 403, headers: { "www-authenticate": "Cloudflare-Access domain=example" } });
    if (!bought.has(request)) (bought.add(request), (coins -= 100));
    if (a === "lost") throw new TypeError("Load failed");
    if (a === "cut") return new Response('{"shop":', { status: 200 });
    return Response.json({ shop: { coins }, locker: { ...PROFILE.locker, keys: bought.size } });
  });
  return s;
}

let m: typeof import("../src/account.ts");
beforeEach(async () => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.resetModules();
  m = await import("../src/account.ts");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

type Thrown = Error & { status?: number; lost?: boolean };
const fails = () => m.buyCrateKey().then(() => null, (e: Thrown) => e);

describe("a crate key buy", () => {
  it("whose answers are both lost: a plain line, the coins read again, and the next buy asks under the same id, answered as the first", async () => {
    const s = server(["lost", "lost"]);
    await m.loadAccount();
    // First tap: tried twice under one id, both answers lost. The line is ours, not the browser's "Load failed".
    const first = await fails();
    expect(first).toBeInstanceOf(Error);
    expect(first?.message).toBe(m.KEY_LOST_LINE);
    expect(first?.lost).toBe(true);
    const id = s.sent[0]!;
    expect(s.sent).toEqual([id, id]);
    expect(s.bought.size).toBe(1);
    // The coins are read again: the count on screen matches the server's (300 - 100).
    await vi.waitFor(() => expect(m.account().profile?.shop?.coins).toBe(200));
    expect(m.account().profile?.locker?.keys).toBe(1);
    // The player taps Buy again: the same id, so the server answers the first buy and charges nothing more.
    await m.buyCrateKey();
    expect(s.sent).toEqual([id, id, id]);
    expect(s.bought.size).toBe(1);
    expect(s.coins()).toBe(200);
    expect(m.account().profile?.shop?.coins).toBe(200);
    expect(m.account().profile?.locker?.keys).toBe(1);
    // A buy after that answer is a new buy, under a new id.
    await m.buyCrateKey();
    expect(s.sent[3]).not.toBe(id);
    expect(s.bought.size).toBe(2);
    expect(m.account().profile?.shop?.coins).toBe(100);
    expect(m.account().profile?.locker?.keys).toBe(2);
  });

  it("D1: lost with the coins' re-read lost too (the pop-up closed, the count still old): the next buy, from a new pop-up, is the same buy, charged once", async () => {
    const s = server(["lost", "lost"]);
    await m.loadAccount();
    s.meDown = true;
    expect((await fails())?.lost).toBe(true);
    await vi.waitFor(() => expect(s.me.length).toBeGreaterThan(1));
    // The screen still says 300 coins and no key; the server has 200 and 1.
    expect([m.account().profile?.shop?.coins, m.account().profile?.locker?.keys]).toEqual([300, 0]);
    expect([s.coins(), s.bought.size]).toEqual([200, 1]);
    // A new pop-up's Buy, with no id of its own: buyCrateKey asks about the kept one, and the server answers the first buy.
    await m.buyCrateKey();
    expect(s.sent).toHaveLength(3);
    expect(new Set(s.sent).size).toBe(1);
    expect([s.coins(), s.bought.size]).toEqual([200, 1]);
    expect([m.account().profile?.shop?.coins, m.account().profile?.locker?.keys]).toEqual([200, 1]);
  });

  it("refused by the server: its own line, no `lost`, and the next buy is a new id; short of coins reads them again", async () => {
    const short = { status: 402, message: "You need 100 coins. You have 40." };
    const s = server([short, short]);
    await m.loadAccount();
    const before = s.me.length;
    const e = await fails();
    expect(e?.message).toBe("You need 100 coins. You have 40.");
    expect(e?.status).toBe(402);
    expect(e?.lost).toBeUndefined();
    // (A refusal isn't asked again.)
    expect(s.sent).toHaveLength(1);
    await vi.waitFor(() => expect(s.me.length).toBe(before + 1));
    await fails();
    expect(s.sent).toHaveLength(2);
    expect(s.sent[1]).not.toBe(s.sent[0]);
    expect(s.bought.size).toBe(0);
  });

  it("the server's own error twice: marked `lost` (it may have bought) with our line (the delta review's N1), the coins read again, the id kept", async () => {
    const oops = { status: 500, message: "Something went wrong. Try again." };
    const s = server([oops, oops]);
    await m.loadAccount();
    const before = s.me.length;
    const e = await fails();
    expect(e?.message).toBe(m.KEY_LOST_LINE);
    expect(e?.status).toBe(500);
    expect(e?.lost).toBe(true);
    const id = s.sent[0]!;
    expect(s.sent).toEqual([id, id]);
    await vi.waitFor(() => expect(s.me.length).toBe(before + 1));
    await m.buyCrateKey();
    expect(s.sent).toEqual([id, id, id]);
    expect(s.bought.size).toBe(1);
  });

  it("N1: a 200 cut off on the way and a bare 502 say our line too; the gate and the shop resting keep their own; every one keeps the id", async () => {
    const resting = { status: 503, message: "The shop is resting. Try again soon." };
    const s = server(["cut", "cut", { status: 502 }, { status: 502 }, resting, "gate"]);
    await m.loadAccount();
    const cut = await fails();
    expect([cut?.message, cut?.lost]).toEqual([m.KEY_LOST_LINE, true]);
    const bare = await fails();
    expect([bare?.message, bare?.lost]).toEqual([m.KEY_LOST_LINE, true]);
    // (The resting shop isn't asked again: one send. Nothing is recorded under its id, so keeping it costs nothing.)
    const rest = await fails();
    expect([rest?.message, rest?.status, rest?.lost]).toEqual([resting.message, 503, true]);
    const gate = await fails();
    expect([gate?.message, gate?.status, gate?.lost]).toEqual(["You're signed out of the site.", 0, true]);
    // One id for all six sends and the next buy; one key bought, at the first send.
    await m.buyCrateKey();
    expect(s.sent).toHaveLength(7);
    expect(new Set(s.sent).size).toBe(1);
    expect(s.bought.size).toBe(1);
  });
});

/**
 * A crate or the bundle bought for coins (Dec 13; account.ts buyShopCrate, Shop.tsx CratePop): built as the key's buy, with each offer
 * keeping its own request id after a lost answer, so a lost Winter Crate buy is asked about again by the next Winter Crate tap, never by a
 * Beta Crate's or the key's, and the answer is what the server stored for that id.
 */
describe("a crate buy", () => {
  /** The server: a buy per request id, its crates stored with it; `lose` loses the next N answers (after the buy went through). */
  function crateServer() {
    const bought = new Map<string, { offer: string; crates: string[] }>();
    const sent: { path: string; offer?: string; request: string }[] = [];
    const s = { bought, sent, lose: 0 };
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
      if (path.startsWith("/api/me")) return Response.json(PROFILE);
      const { offer, request } = JSON.parse(String(init?.body)) as { offer?: string; request: string };
      sent.push({ path, ...(offer ? { offer } : {}), request });
      if (!bought.has(request)) bought.set(request, { offer: offer ?? "key", crates: offer === "beta" ? ["beta-001"] : offer === "gift" ? ["winter-1"] : [] });
      if (s.lose > 0) {
        s.lose--;
        throw new TypeError("Load failed");
      }
      return Response.json({ shop: { coins: 0 }, locker: PROFILE.locker, bought: { crates: bought.get(request)!.crates, keys: 0 } });
    });
    return s;
  }

  it("a lost Winter Crate buy keeps its id for the next Winter Crate tap only; a Beta Crate's tap between is its own buy", async () => {
    const s = crateServer();
    await m.loadAccount();
    s.lose = 2;
    const lost = await m.buyShopCrate("gift").then(() => null, (e: Thrown) => e);
    expect([lost?.message, lost?.lost]).toEqual([m.KEY_LOST_LINE, true]);
    const gift = s.sent[0]!.request;
    expect(s.sent.map((x) => x.request)).toEqual([gift, gift]);
    // A Beta Crate's tap: a new id, its own buy.
    expect(await m.buyShopCrate("beta")).toEqual({ crates: ["beta-001"], keys: 0 });
    expect(s.sent[2]!.request).not.toBe(gift);
    // The key's too.
    await m.buyCrateKey();
    expect([s.sent[3]!.path, s.sent[3]!.request === gift]).toEqual(["/api/shop/key", false]);
    // The next Winter Crate tap asks about the lost one: answered as stored, nothing more bought.
    expect(await m.buyShopCrate("gift")).toEqual({ crates: ["winter-1"], keys: 0 });
    expect(s.sent[4]).toEqual({ path: "/api/shop/crate", offer: "gift", request: gift });
    expect(s.bought.size).toBe(3);
    // Answered: the next Winter Crate tap is a new buy.
    await m.buyShopCrate("gift");
    expect(s.sent[5]!.request).not.toBe(gift);
  });
});

/** The price a buy sends (Dec 22): what the Shop shows (account.ts priceNow), so a page left open is never charged another. */
describe("the price shown", () => {
  const BUYS = [
    ["key", () => m.buyCrateKey()],
    ["gift", () => m.buyShopCrate("gift")],
    ["bundle", () => m.buyShopCrate("bundle")],
    ["champion", () => m.buyRandomChampion(["ninja"])],
    ["forge", () => m.buyForge()],
  ] as const;
  const core = () => import("@chessroyale/core");

  it("is this page's own, the discount taken off, a champion's too", async () => {
    const { SHOP } = (await core()) as unknown as { SHOP: { discount: number; prices: Record<string, number>; champions: { price: number } } };
    const [champion, key] = [SHOP.champions.price, SHOP.prices.key!];
    expect([m.priceNow("champion"), m.priceNow("key")]).toEqual([champion, key]);
    SHOP.discount = 0.5;
    try {
      expect([m.priceNow("champion"), m.priceNow("key")]).toEqual([champion / 2, key / 2]);
    } finally {
      SHOP.discount = 0;
    }
  });

  for (const [what, buy] of BUYS)
    it(`goes with a ${what} buy; the server's is another: refused, then shown and sent with the next buy, under the same id (a first try still on its way is never paid for twice)`, async () => {
      const sent: { request: string; price: number }[] = [];
      const { priceMoved } = await core();
      vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
        if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
        if (path.startsWith("/api/me")) return Response.json(PROFILE);
        const body = JSON.parse(String(init?.body)) as { request: string; price: number };
        sent.push(body);
        if (body.price !== 123) return Response.json({ message: priceMoved(123), price: 123 }, { status: 409 });
        return Response.json({ shop: { coins: 177 }, coins: 177, forge: { id: "f", tier: "silver", gotAt: 0 }, forges: [], locker: PROFILE.locker, bought: { crates: [], keys: 0 } });
      });
      await m.loadAccount();
      const shown = m.priceNow(what);
      let told = 0;
      m.onAccountChange(() => told++);
      const no = await buy().then(() => null, (e: Thrown & { price?: number }) => e);
      expect([no?.message, no?.status, no?.price, no?.lost]).toEqual(["The price is 123 coins now. You weren't charged.", 409, 123, undefined]);
      // (What shows the price is told, and only that thing's price changed.)
      expect(told).toBeGreaterThan(0);
      expect(BUYS.map(([w]) => m.priceNow(w) === 123)).toEqual(BUYS.map(([w]) => w === what));
      await buy();
      expect(sent.map((x) => x.price)).toEqual([shown, 123]);
      expect(sent[1]!.request).toBe(sent[0]!.request);
      expect(m.account().profile!.shop!.coins).toBe(177);
    });

  // (The review of #1752: a sale ended with the page open, and the crate's window still added up the key's sale price: 125, not 175.)
  for (const [name, page, server] of [
    ["ends", 0.5, 0],
    ["starts", 0, 0.5],
  ] as const)
    it(`a sale that ${name} with the page open: one refused buy, and every price is the server's, a crate with its key and the coin packs' crates too`, async () => {
      const { SHOP, PAYMENTS, SHOP_ITEMS, cratesFor, crateAndKey, offerPrice, priceMoved, shopPrices } = await core();
      const sale = SHOP as { discount: number };
      const [{ cratesLine }, { crateFacts }] = [await import("../src/payments.ts"), await import("../src/components/buy-odds.ts")];
      await (await import("../src/i18n/index.ts")).loadWords(["coins", "crates"]);
      const sent: unknown[] = [];
      try {
        sale.discount = server;
        const [now, both] = [shopPrices(), crateAndKey("gift").low];
        const crates = PAYMENTS.packs.map((p) => cratesFor(p.coins));
        sale.discount = page;
        const offers = Object.keys(SHOP.prices) as (keyof typeof SHOP.prices)[];
        expect(crateAndKey("gift", m.priceNow).low).not.toBe(both);
        expect(offers.filter(m.discounted)).toEqual(page ? offers : []);
        vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
          if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
          if (path.startsWith("/api/me")) return Response.json(PROFILE);
          sent.push((JSON.parse(String(init?.body)) as { price: number }).price);
          return Response.json({ message: priceMoved(now.gift), price: now.gift, prices: now }, { status: 409 });
        });
        await m.loadAccount();
        await expect(m.buyShopCrate("gift")).rejects.toThrow(priceMoved(now.gift));
        expect(sent).toEqual([offerPrice("gift")]);
        expect(offers.map((o) => m.priceNow(o))).toEqual(offers.map((o) => now[o]));
        // (No price struck through, so no ribbon and no "50% off" line: Shop.tsx draws them by this.)
        expect(offers.filter(m.discounted)).toEqual([]);
        expect([m.priceNow("champion"), m.priceNow("forge"), ...SHOP_ITEMS.map((i) => m.itemPrice(i.id))]).toEqual([now.champion, now.forge, ...SHOP_ITEMS.map((i) => now[`item:${i.id}`])]);
        expect(crateFacts("gift", m.priceNow).rows.find((r) => r.name === "Crate and its key")!.value).toBe(String(both));
        expect(PAYMENTS.packs.map((p) => cratesLine(p.coins))).toEqual(crates.map((n) => (n === 1 ? "opens 1 crate with its key" : `opens ${n} crates with keys`)));
      } finally {
        sale.discount = 0;
      }
    });

  for (const [what, item, price, buy] of [
    ["a God King effect (free while the shop is)", "king-storm", async () => { const c = await core(); return c.SHOP_FREE ? 0 : c.shopItem("king-storm")!.price; }, () => m.buyShopItem("king-storm")],
    ["a board", "board-walnut", async () => { const c = await core(); return c.boardPrice(c.boardOfItem("board-walnut")!); }, () => m.buyBoard("board-walnut")],
  ] as const)
    it(`goes with ${what}; the server's is another: refused, then shown and sent with the next buy`, async () => {
      const { priceMoved, boardOfItem, boardPrice } = await core();
      const own = await price();
      const sent: { item: string; price: number }[] = [];
      vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
        if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
        if (path.startsWith("/api/me")) return Response.json(PROFILE);
        const body = JSON.parse(String(init?.body)) as { item: string; price: number };
        sent.push(body);
        if (body.price !== 123) return Response.json({ message: priceMoved(123), price: 123 }, { status: 409 });
        return Response.json({ coins: 177, owned: [item], equipped: {}, chat: {} });
      });
      await m.loadAccount();
      expect(m.itemPrice(item)).toBe(own);
      expect((await buy().then(() => null, (e: Thrown) => e))?.message).toBe("The price is 123 coins now. You weren't charged.");
      expect([m.itemPrice(item), m.itemPrice("board-slate")]).toEqual([123, boardPrice(boardOfItem("board-slate")!)]);
      await buy();
      expect(sent).toEqual([{ item, price: own }, { item, price: 123 }]);
      expect(m.account().profile!.shop!.coins).toBe(177);
    });
});
