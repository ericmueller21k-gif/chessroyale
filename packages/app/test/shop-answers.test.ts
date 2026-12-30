import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAMPION_LINES, PAGE_TOO_OLD, SHOP_ITEMS, championOdds } from "@chessroyale/core";

/**
 * Shop answers that land in another order than they were asked (Dec 21, #1605's review): a save's late answer changes only what it saved, so
 * a buy made meanwhile stays on screen; a buy's late answer leaves what you picked meanwhile; a save that fails never drops a newer pick.
 */
const NINJA = { champion: "ninja", chroma: "red" };
const ON = { champion: "ninja", chroma: "red", colors: "primary" as const };
const SHOP = { coins: 1000, owned: ["board-walnut", "board-oak", "fx-a"], equipped: { king: "starter" }, chat: { lines: ["old"] }, board: "board-walnut", champions: { owned: [NINJA], on: null as unknown } };
const BOUGHT = { champion: "storm-wizard", chroma: "opal" };
const AFTER_BUY = { ...SHOP, coins: 500, champions: { owned: [NINJA, BOUGHT], on: null } };

const me = (id: string, shop: object) => ({ user: { id, name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], shop });

/** `loading`: the account's answer held until `arrive()`, so the page is still loading. */
async function open(loading = false) {
  let arrive = () => {};
  const here = loading ? new Promise<void>((r) => (arrive = r)) : null;
  const asked: { path: string; body: { item?: string; champions?: string[] } | null; answer: (shop: object | "fail", status?: number) => Promise<void> }[] = [];
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/me")) return (await here, Response.json(me("u", SHOP)));
    if (path.startsWith("/api/auth/logout")) return Response.json(me("next", { ...SHOP, coins: 7, board: null }));
    return new Promise<Response>((r) => asked.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null, answer: (a, status = 200) => (r(a === "fail" ? Response.json({ message: "no" }, { status: 400 }) : Response.json(a, { status })), tick()) }));
  });
  vi.resetModules();
  const account = await import("../src/account.ts");
  const loaded = account.loadAccount();
  if (!loading) await loaded;
  /** The oldest unanswered request to `path`. */
  const to = async (path: string) => {
    await tick();
    const i = asked.findIndex((a) => a.path === path);
    expect(i, path).toBeGreaterThanOrEqual(0);
    return asked.splice(i, 1)[0]!;
  };
  return { account, to, asked, tick, loaded, arrive: () => arrive(), shop: () => account.account().profile!.shop! };
}
/** Your boards, the same one on both places. */
const both = (board: string | null) => ({ w: board, b: board });
beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a save's late answer, after a buy", () => {
  type Opened = Awaited<ReturnType<typeof open>>;
  const SAVES: [string, string, (a: Opened["account"]) => Promise<unknown>, object][] = [
    ["a champion worn", "/api/shop/champion-on", (a) => a.wearChampion(ON), { champions: { owned: [NINJA], on: ON } }],
    ["a board", "/api/shop/equip", (a) => a.putOnBoard("board-oak"), { board: "board-oak" }],
    ["a God King effect", "/api/shop/equip", (a) => a.equipShopItem("fx-a"), { equipped: { king: "fx-a" } }],
    ["quick chat", "/api/shop/chat", (a) => a.saveChatPicks({}), { chat: { lines: ["new"] } }],
  ];
  for (const [name, path, save, saved] of SAVES)
    it(`${name}: the coins stay spent, the champion stays, and the pick is saved`, async () => {
      const o = await open();
      const saving = save(o.account);
      const slow = await o.to(path);
      const buying = o.account.buyRandomChampion(["ninja"]);
      await (await o.to("/api/shop/champion")).answer({ shop: AFTER_BUY, bought: BOUGHT });
      expect(await buying).toEqual(BOUGHT);
      // (Read before the buy: its coins and champions are the old ones.)
      await slow.answer({ ...SHOP, ...saved });
      await saving;
      expect(o.shop()).toEqual({ ...AFTER_BUY, ...saved, champions: { owned: AFTER_BUY.champions.owned, on: "champions" in saved ? ON : null } });
    });
});

it("a buy's late answer leaves the champion and the board picked meanwhile", async () => {
  const o = await open();
  const buying = o.account.buyRandomChampion(["ninja"]);
  const slow = await o.to("/api/shop/champion");
  const saving = [o.account.wearChampion(ON), o.account.putOnBoard("board-oak")];
  await (await o.to("/api/shop/champion-on")).answer({ ...SHOP, champions: { owned: [NINJA], on: ON } });
  await (await o.to("/api/shop/equip")).answer({ ...SHOP, board: "board-oak" });
  await Promise.all(saving);
  await slow.answer({ shop: AFTER_BUY, bought: BOUGHT });
  await buying;
  expect(o.shop()).toEqual({ ...AFTER_BUY, board: "board-oak", champions: { owned: AFTER_BUY.champions.owned, on: ON } });
});

describe("a pick while another is saving", () => {
  const OTHER = { ...ON, colors: "secondary" as const };
  it("the first one fails: the newer is still sent and saved, for a champion and a board", async () => {
    const o = await open();
    const worn = [o.account.wearChampion(ON), o.account.wearChampion(OTHER)];
    await (await o.to("/api/shop/champion-on")).answer("fail");
    expect(o.account.championWorn()).toEqual(OTHER);
    await (await o.to("/api/shop/champion-on")).answer({ ...SHOP, champions: { owned: [NINJA], on: OTHER } });
    await Promise.all(worn);
    expect(o.account.championWorn()).toEqual(OTHER);
    const boards = [o.account.putOnBoard("board-oak"), o.account.putOnBoard(null)];
    await (await o.to("/api/shop/equip")).answer("fail");
    expect(o.account.boardsOn()).toEqual(both(null));
    await (await o.to("/api/shop/board-off")).answer({ ...SHOP, board: null });
    await Promise.all(boards);
    expect(o.account.boardsOn()).toEqual(both(null));
  });
  it("the first is saved and the newer fails: the first shows, as the account has it", async () => {
    const o = await open();
    const worn = [o.account.wearChampion(ON), o.account.wearChampion(OTHER)].map((p) => p.catch(() => "failed"));
    await (await o.to("/api/shop/champion-on")).answer({ ...SHOP, champions: { owned: [NINJA], on: ON } });
    expect(o.account.championWorn()).toEqual(OTHER);
    await (await o.to("/api/shop/champion-on")).answer("fail");
    expect(await Promise.all(worn)).toEqual(["failed", "failed"]);
    expect(o.account.championWorn()).toEqual(ON);
    const boards = [o.account.putOnBoard("board-oak"), o.account.putOnBoard(null)].map((p) => p.catch(() => "failed"));
    await (await o.to("/api/shop/equip")).answer({ ...SHOP, board: "board-oak" });
    await (await o.to("/api/shop/board-off")).answer("fail");
    await Promise.all(boards);
    expect(o.account.boardsOn()).toEqual(both("board-oak"));
  });
});

it("a champion or a color newer than the open page is bought and yours, with the line to reload in place of its opening", async () => {
  for (const got of [{ champion: "ninja", chroma: "not-here-yet" }, { champion: "not-here-yet", chroma: "opal" }, BOUGHT]) {
    const o = await open();
    const { buyChampion } = await import("../src/champion-shop/wear.ts");
    const buying = buyChampion().catch((e: Error) => e.message);
    await (await o.to("/api/shop/champion")).answer({ shop: { ...AFTER_BUY, champions: { owned: [NINJA, got], on: null } }, bought: got });
    expect(await buying).toEqual(got === BOUGHT ? BOUGHT : CHAMPION_LINES.reload);
    expect([o.shop().coins, o.shop().champions!.owned]).toEqual([500, [NINJA, got]]);
  }
});

it("a champion's buy sends the champions its odds are for; refused as the page is out of date, it says to reload and sends no other", async () => {
  const o = await open();
  const { buyChampion, championRoll, reloadLine } = await import("../src/champion-shop/wear.ts");
  const shown = championOdds([], championRoll()).champions.map((c) => c.id);
  expect(shown.length).toBeGreaterThan(1);
  const buying = buyChampion().catch((e: Error) => e.message);
  const sent = await o.to("/api/shop/champion");
  expect(sent.body!.champions).toEqual(shown);
  expect(reloadLine()).toBeNull();
  await sent.answer({ message: PAGE_TOO_OLD, price: 500 }, 409);
  expect(await buying).toBe(PAGE_TOO_OLD);
  expect(reloadLine()).toBe(PAGE_TOO_OLD);
  await expect(buyChampion()).rejects.toThrow(PAGE_TOO_OLD);
  await o.tick();
  expect(o.asked.filter((a) => a.path === "/api/shop/champion")).toEqual([]);
  expect(o.shop().coins).toBe(1000);
});

describe("two coin buys at once", () => {
  type Opened = Awaited<ReturnType<typeof open>>;
  const FIRST: [string, string, (a: Opened["account"]) => Promise<unknown>, (shop: object) => object, object][] = [
    ["a crate", "/api/shop/crate", (a) => a.buyShopCrate("gift"), (shop) => ({ shop, bought: { crates: [], keys: 0 } }), {}],
    ["a board", "/api/shop/buy", (a) => a.buyBoard("board-snow"), (shop) => shop, { owned: [...SHOP.owned, "board-snow"] }],
    ["an item", "/api/shop/buy", (a) => a.buyShopItem("fx-b"), (shop) => shop, { owned: [...SHOP.owned, "fx-b"] }],
    ["a forge", "/api/shop/forge", (a) => a.buyForge(), () => ({ forge: {}, forges: [], coins: 900 }), {}],
  ];
  for (const [name, path, buy, answer, got] of FIRST)
    it(`${name}, then a champion: the second waits its turn, and the screen ends with both paid for and both yours`, async () => {
      const o = await open();
      const both = [buy(o.account), o.account.buyRandomChampion(["ninja"])];
      const first = await o.to(path);
      expect(o.asked).toEqual([]);
      // (A champion put on while the first is out stays on.)
      const worn = o.account.wearChampion(ON);
      await (await o.to("/api/shop/champion-on")).answer({ ...SHOP, champions: { owned: [NINJA], on: ON } });
      await worn;
      await first.answer(answer({ ...SHOP, ...got, coins: 900 }));
      expect(o.shop()).toEqual({ ...SHOP, ...got, coins: 900, champions: { owned: [NINJA], on: ON } });
      await (await o.to("/api/shop/champion")).answer({ shop: { ...AFTER_BUY, ...got, coins: 400 }, bought: BOUGHT });
      await Promise.all(both);
      expect(o.shop()).toEqual({ ...AFTER_BUY, ...got, coins: 400, champions: { owned: AFTER_BUY.champions.owned, on: ON } });
    });

  it("one refused doesn't stop the next; one still waiting as you sign out is never sent", async () => {
    const o = await open();
    const [no, yes] = [o.account.buyShopItem("fx-b").catch((e: Error) => e.message), o.account.buyRandomChampion(["ninja"])];
    await (await o.to("/api/shop/buy")).answer("fail");
    expect(await no).toBe("no");
    await (await o.to("/api/shop/champion")).answer({ shop: AFTER_BUY, bought: BOUGHT });
    await yes;
    const out = [o.account.buyBoard("board-snow"), o.account.buyRandomChampion(["ninja"])].map((p) => p.catch((e: Error) => e.message));
    const slow = await o.to("/api/shop/buy");
    await o.account.signOut();
    await slow.answer({ ...SHOP, coins: 1 });
    expect((await Promise.all(out))[1]).toContain("no coins were spent");
    expect(o.asked).toEqual([]);
    expect(o.shop().coins).toBe(7);
  });
});

it("signed out while a board saves and a newer pick waits: the newer one isn't sent as the next account's", async () => {
  const o = await open();
  const picks = [o.account.putOnBoard("board-oak"), o.account.putOnBoard(null)];
  const slow = await o.to("/api/shop/equip");
  await o.account.signOut();
  await slow.answer({ ...SHOP, board: "board-oak" });
  await Promise.all(picks);
  await o.tick();
  expect(o.asked).toEqual([]);
  expect([o.account.boardsOn(), o.shop().coins]).toEqual([both(null), 7]);
});

it("a pick waiting as you sign out never goes to the next account, and one the next account makes is saved for it", async () => {
  const o = await open();
  const picks = [o.account.putOnBoard("board-oak"), o.account.putOnBoard(null), o.account.wearChampion(ON), o.account.wearChampion(null)];
  const [board, champion] = [await o.to("/api/shop/equip"), await o.to("/api/shop/champion-on")];
  await o.account.signOut();
  expect([o.account.boardsOn(), o.account.championWorn()]).toEqual([both(null), null]);
  const next = [o.account.putOnBoard("board-walnut"), o.account.wearChampion(ON)];
  await board.answer({ ...SHOP, board: "board-oak" });
  await champion.answer({ ...SHOP, champions: { owned: [NINJA], on: ON } });
  expect(o.asked.map((a) => [a.path, a.body])).toEqual([
    ["/api/shop/equip", { item: "board-walnut" }],
    ["/api/shop/champion-on", ON],
  ]);
  await (await o.to("/api/shop/equip")).answer({ ...SHOP, board: "board-walnut" });
  await (await o.to("/api/shop/champion-on")).answer({ ...SHOP, champions: { owned: [NINJA], on: ON } });
  await Promise.all([...picks, ...next]);
  expect([o.account.boardsOn(), o.account.championWorn(), o.shop().coins]).toEqual([both("board-walnut"), ON, 7]);
});

it("a board picked while the account loads is that account's: saved once it's there, and let go when it signs out", async () => {
  const o = await open(true);
  const first = o.account.putOnBoard("board-oak");
  await o.tick();
  expect(o.asked).toEqual([]);
  o.arrive();
  await o.loaded;
  const slow = await o.to("/api/shop/equip");
  expect([slow.body, o.account.boardsOn()]).toEqual([{ item: "board-oak" }, both("board-oak")]);
  // (A newer pick waits behind it as you sign out: neither reaches the next account.)
  const second = o.account.putOnBoard("board-snow");
  await o.account.signOut();
  await slow.answer({ ...SHOP, board: "board-oak" });
  await Promise.all([first, second]);
  await o.tick();
  expect(o.asked).toEqual([]);
  expect([o.account.boardsOn(), o.shop().coins]).toEqual([both(null), 7]);
});

it("a chat pack's lines are in your quick chat as it's bought; any other item leaves the lines picked meanwhile", async () => {
  const o = await open();
  const pack = SHOP_ITEMS.find((i) => i.slot === "chat")!.id;
  const lines = { lines: ["old", "new1", "new2"] };
  for (const [item, chat] of [[pack, lines], ["fx-b", lines]] as const) {
    const buying = o.account.buyShopItem(item);
    await (await o.to("/api/shop/buy")).answer({ ...SHOP, chat: item === pack ? lines : SHOP.chat });
    await buying;
    expect(o.shop().chat, item).toEqual(chat);
  }
});

it("a buy that got no answer reads your account again, and that read, late, never undoes a buy made since", async () => {
  const o = await open();
  // (From here on every request waits for its answer, your account's too.)
  const waiting: { path: string; answer: (body: object, status?: number) => void }[] = [];
  vi.stubGlobal("fetch", (path: string) => new Promise<Response>((r) => waiting.push({ path, answer: (body, status = 200) => r(Response.json(body, { status })) })));
  const next = async (path: string) => {
    await vi.waitFor(() => expect(waiting.map((w) => w.path.split("?")[0])).toContain(path), { timeout: 3000 });
    return waiting.splice(waiting.findIndex((w) => w.path.startsWith(path)), 1)[0]!;
  };
  const lost = o.account.buyRandomChampion(["ninja"]).catch((e: Error) => e.message);
  for (let i = 0; i < 2; i++) (await next("/api/shop/champion")).answer({ message: "no" }, 500);
  expect(await lost).toBe(o.account.KEY_LOST_LINE);
  const read = await next("/api/me");
  const buying = o.account.buyRandomChampion(["ninja"]);
  (await next("/api/shop/champion")).answer({ shop: AFTER_BUY, bought: BOUGHT });
  await buying;
  // (Read before the buy: dropped, and asked again.)
  read.answer(me("u", SHOP));
  const again = await next("/api/me");
  expect([o.shop().coins, o.shop().champions!.owned]).toEqual([500, AFTER_BUY.champions.owned]);
  again.answer(me("u", { ...AFTER_BUY, coins: 450 }));
  await vi.waitFor(() => expect(o.shop().coins).toBe(450));
});
