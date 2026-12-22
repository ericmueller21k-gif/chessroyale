import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAMPION_LINES } from "@chessroyale/core";

/**
 * Shop answers that land in another order than they were asked (Dec 21, #1605's review): a save's late answer changes only what it saved, so
 * a buy made meanwhile stays on screen; a buy's late answer leaves what you picked meanwhile; a save that fails never drops a newer pick.
 */
const NINJA = { champion: "ninja", chroma: "red" };
const ON = { champion: "ninja", chroma: "red", colors: "primary" as const };
const SHOP = { coins: 1000, owned: ["board-walnut", "board-oak", "fx-a"], equipped: { king: "starter" }, chat: { lines: ["old"] }, board: "board-walnut", champions: { owned: [NINJA], on: null as unknown } };
const BOUGHT = { champion: "storm-wizard", chroma: "opal" };
const AFTER_BUY = { ...SHOP, coins: 500, champions: { owned: [NINJA, BOUGHT], on: null } };

async function open() {
  const asked: { path: string; body: { item?: string } | null; answer: (shop: object | "fail") => Promise<void> }[] = [];
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/me")) return Response.json({ user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], shop: SHOP });
    return new Promise<Response>((r) => asked.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null, answer: (a) => (r(a === "fail" ? Response.json({ message: "no" }, { status: 400 }) : Response.json(a)), tick()) }));
  });
  vi.resetModules();
  const account = await import("../src/account.ts");
  await account.loadAccount();
  /** The oldest unanswered request to `path`. */
  const to = async (path: string) => {
    await tick();
    const i = asked.findIndex((a) => a.path === path);
    expect(i, path).toBeGreaterThanOrEqual(0);
    return asked.splice(i, 1)[0]!;
  };
  return { account, to, asked, tick, shop: () => account.account().profile!.shop! };
}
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
      const buying = o.account.buyRandomChampion();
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
  const buying = o.account.buyRandomChampion();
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
    expect(o.account.boardOn()).toBeNull();
    await (await o.to("/api/shop/board-off")).answer({ ...SHOP, board: null });
    await Promise.all(boards);
    expect(o.account.boardOn()).toBeNull();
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
    expect(o.account.boardOn()).toBe("board-oak");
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
