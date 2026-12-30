import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { boardsOn, loadAccount, putOnBoard } from "../src/account.ts";

/**
 * A board pick always wins (the board-colors flake, Dec 21): a free board picked while the account still loads (the locker opens before it
 * answers, #1592) is saved once it loads instead of being lost to the load, and picks made while a save is out go one at a time, the latest
 * last, an older answer never shown over a newer pick.
 */

const CONFIG = { accounts: true, google: false, email: false };
const both = (board: string | null) => ({ w: board, b: board });
const shopWith = (board: string | null) => ({ owned: ["board-walnut", "board-oak"], board });
const PROFILE = { user: { id: "u", name: "P", icon: "", signedIn: false, email: null, google: false }, stats: {}, rating: null, recent: [], shop: shopWith("board-walnut") };

/** A server whose answers wait until released: /api/me, and each board save (its answer the board it was asked for). */
function server() {
  const saves: string[] = [];
  const waiting: (() => void)[] = [];
  let meGo!: () => void;
  const me = new Promise<void>((r) => (meGo = r));
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
    if (path.startsWith("/api/me")) return me.then(() => Response.json(PROFILE));
    const item = path === "/api/shop/board-off" ? null : (JSON.parse(String(init?.body)) as { item: string }).item;
    saves.push(item ?? "off");
    await new Promise<void>((r) => waiting.push(r));
    return Response.json(shopWith(item));
  });
  const tick = () => new Promise((r) => setTimeout(r, 0));
  return { saves, meGo, tick, answer: async () => (waiting.shift()!(), tick()) };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubEnv("DEV", false);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("board picks", () => {
  it("a free board picked while the account loads: the load doesn't put the account's board back, and the pick is saved", async () => {
    const s = server();
    const load = loadAccount();
    await s.tick();
    void putOnBoard(null);
    s.meGo();
    await load;
    expect(boardsOn()).toEqual(both(null));
    expect(s.saves).toEqual(["off"]);
    await s.answer();
    expect(boardsOn()).toEqual(both(null));
  });

  it("picks while a save is out: one save at a time, the latest last, the older answer never shown over it", async () => {
    const s = server();
    const load = loadAccount();
    s.meGo();
    await load;
    const first = putOnBoard("board-oak");
    void putOnBoard(null);
    const last = putOnBoard("board-oak");
    void putOnBoard("board-walnut");
    await s.tick();
    expect(s.saves).toEqual(["board-oak"]);
    await s.answer();
    expect(boardsOn()).toEqual(both("board-walnut"));
    expect(s.saves).toEqual(["board-oak", "board-walnut"]);
    await s.answer();
    await Promise.all([first, last]);
    expect(boardsOn()).toEqual(both("board-walnut"));
  });

  it("a pick for White, then one for Black (Dec 30): each saved in its place; one that fails goes back, the other stays", async () => {
    const { loadAccount, boardsOn, pickBoard } = await import("../src/account.ts");
    const asked: unknown[] = [];
    let boards: { w: string | null; b: string | null } = { w: "board-walnut", b: "board-walnut" };
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path.startsWith("/api/auth/config")) return Response.json(CONFIG);
      if (path.startsWith("/api/me")) return Response.json({ ...PROFILE, shop: { ...shopWith("board-walnut"), boards } });
      const b = JSON.parse(String(init?.body)) as { place: "w" | "b" | "both"; item: string | null };
      asked.push([path, b]);
      if (b.item === "board-oak" && b.place === "b") return Response.json({ message: "no" }, { status: 400 });
      boards = b.place === "both" ? { w: b.item, b: b.item } : { ...boards, [b.place]: b.item };
      return Response.json({ ...shopWith(null), boards });
    });
    await loadAccount();
    const white = pickBoard("random", "random", ["w"]);
    const black = pickBoard("oak", "board-oak", ["b"]);
    expect(boardsOn()).toEqual({ w: "random", b: "board-oak" });
    await Promise.allSettled([white, black]);
    expect(asked).toEqual([
      ["/api/shop/board", { place: "w", item: "random" }],
      ["/api/shop/board", { place: "b", item: "board-oak" }],
    ]);
    expect(boardsOn()).toEqual({ w: "random", b: "board-walnut" });
  });
});

/** One device (`stored`), its page opened again as often as asked, and the account `theirs`, which other devices change too. */
describe("a pick and the next page (the review of Dec 30)", () => {
  const device = (stored: Map<string, string>, theirs: { boards: { w: string | null; b: string | null } } | null) => ({
    open: async () => {
      vi.resetModules();
      vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v), removeItem: (k: string) => void stored.delete(k) });
      vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
        if (path.startsWith("/api/auth/config")) return Response.json({ ...CONFIG, accounts: !!theirs });
        const shop = () => ({ ...shopWith(null), owned: ["board-walnut", "board-slate"], boards: theirs!.boards });
        if (path.startsWith("/api/me")) return Response.json({ ...PROFILE, shop: shop() });
        const b = init?.body ? (JSON.parse(String(init.body)) as { place?: "w" | "b" | "both"; item: string | null }) : { item: null };
        theirs!.boards = !b.place || b.place === "both" ? both(b.item) : { ...theirs!.boards, [b.place]: b.item };
        return Response.json(shop());
      });
      const account = await import("../src/account.ts");
      const prefs = await import("../src/prefs.ts");
      account.onAccountChange(account.followBoards);
      const shown = () => ({ w: prefs.boardPick("w"), b: prefs.boardPick("b") });
      return { ...account, shown, first: shown() };
    },
  });

  it("a board picked shows from the next page's first paint, never the one before it", async () => {
    const d = device(new Map(), { boards: both("board-walnut") });
    let p = await d.open();
    await p.loadAccount();
    expect(p.shown()).toEqual(both("walnut"));
    await p.pickBoard("slate", "board-slate");
    p = await d.open();
    expect(p.first).toEqual(both("slate"));
    await p.loadAccount();
    await p.pickBoard("random", "random", ["b"]);
    p = await d.open();
    expect(p.first).toEqual({ w: "slate", b: "random" });
  });

  it("Random is the account's: another device turns it off here, and the free board this device had comes back", async () => {
    const theirs = { boards: both(null) };
    const computer = device(new Map(), theirs);
    const p = await computer.open();
    await p.loadAccount();
    await p.pickBoard("green", null);
    await p.pickBoard("random", "random");
    expect(p.shown()).toEqual(both("random"));
    const phone = await device(new Map(), theirs).open();
    await phone.loadAccount();
    expect(phone.shown()).toEqual(both("random"));
    await phone.pickBoard("classic", null);
    const again = await computer.open();
    await again.loadAccount();
    expect(again.shown()).toEqual(both("green"));
  });

  it("Random with no account is this device's, picked before or after the page knows there's none, and a free pick after it stays", async () => {
    for (const early of [true, false]) {
      const d = device(new Map(), null);
      let p = await d.open();
      const load = early ? null : await p.loadAccount();
      void p.pickBoard("random", "random", ["b"]);
      if (early) await p.loadAccount();
      expect(load ?? undefined).toBeUndefined();
      expect(p.shown()).toEqual({ w: "classic", b: "random" });
      p = await d.open();
      await p.loadAccount();
      expect(p.shown()).toEqual({ w: "classic", b: "random" });
      await p.pickBoard("green", null);
      p.followBoards();
      expect(p.shown()).toEqual(both("green"));
    }
  });
});
