import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { itemDef } from "@chessroyale/core";
import { pathOf, routeOf, type Route } from "../src/control/routes.ts";
import type { Done, Found, PlayerAnswer, Preview } from "../src/control/shapes.ts";

vi.stubGlobal("window", globalThis);
vi.stubGlobal("matchMedia", () => ({ matches: false }));
const { actOf } = await import("../src/control/give/Give.tsx");
const { madeUp } = await import("../src/control/made-up.ts");
const { dayOf } = await import("../src/control/parts.tsx");

const SRC = join(import.meta.dirname, "../src");

describe("the Control Room's addresses", () => {
  it("each page's address opens that page", () => {
    const pages: Route[] = [
      { page: "home" },
      { page: "players", find: "" },
      { page: "players", find: "maple & co" },
      { page: "player", id: "u_1-x" },
      { page: "give", to: null, kind: "items", pick: null, sure: false },
      { page: "give", to: "u_1", kind: "crates", pick: "crate.winter-1", sure: true },
      { page: "take", to: "u_1", pick: "item.a1" },
      { page: "undo", to: "u_1", id: "control:ab/c:1234#0" },
      { page: "back", to: "u_1", op: "delete:x y&z", leg: 0 },
      { page: "change" },
      { page: "requests" },
      { page: "request", n: 31 },
    ];
    for (const r of pages) {
      const u = new URL(pathOf(r), "https://control.test");
      expect(u.pathname).toMatch(/^\/control(\/|$)/);
      expect(routeOf(u.pathname, u.search)).toEqual(r);
    }
  });
  it("any other address is no page, so its link loads from the server", () => {
    const none = ["/", "/players", "/admin/fairplay", "/control/devices", "/control/sign-in", "/control/requests/0", "/control/players/a/b", "/control/players/%", "/control/take", "/control/undo?to=u_1", "/control/back?to=u_1&op=x&leg=-1"];
    for (const p of none) expect(routeOf(...(p.split("?") as [string, string?])), p).toEqual({ page: "missing" });
  });
});

describe("what Give sends", () => {
  const setup = { color: "red", color2: "emerald", purity: 82, n: 1, free: false };
  const item: Found = { kind: "item", id: "santa-hat", name: "Santa Hat", about: "", colors: [{ id: "red", name: "Red", hex: "#f00" }] };
  it("a gift can be traded only when it's ticked, and never for a thing that never trades", () => {
    expect(actOf(item, setup)).toEqual({ do: "give", thing: { kind: "item", id: "santa-hat", color: "red", purity: 82 } });
    expect(actOf(item, { ...setup, free: true })).toMatchObject({ tradeable: true });
    expect(actOf({ ...item, neverTrades: true }, { ...setup, free: true })).not.toHaveProperty("tradeable");
  });
  it("no amount is no gift", () => {
    const coins: Found = { kind: "coins", id: "coins", name: "Coins", about: "" };
    expect(actOf(coins, { ...setup, n: 0 })).toBeNull();
    expect(actOf(coins, { ...setup, n: 250 })).toEqual({ do: "give", thing: { kind: "coins", n: 250 } });
  });
});

it("a date has its year only once it's long ago", () => {
  const now = new Date(2027, 0, 1, 12).getTime();
  const day = (y: number, m: number, d: number) => dayOf(new Date(y, m, d, 9).getTime(), now);
  expect([day(2027, 0, 1), day(2026, 11, 31), day(2026, 11, 28), day(2025, 11, 28)]).toEqual(["Today", "Yesterday", "Dec 28", "Dec 28, 2025"]);
});

describe("the dev server's made-up answers", () => {
  afterEach(() => vi.useRealTimers());
  it("a gift arrives once however often it's sent, and an undo takes it back", async () => {
    const at = "/api/control/players/tulip";
    const own = async () => ((await madeUp.get(at)) as PlayerAnswer).owns.length;
    const act = { do: "give", thing: { kind: "item", id: "santa-hat", color: "red", purity: 82 } };
    const before = await own();
    const seen = (await madeUp.send(`${at}/preview`, { act })) as Extract<Preview, { ok: true }>;
    const form = { request: "request-1", act, why: "Testing it", look: seen.look };
    const done = (await madeUp.change(`${at}/do`, form)) as Extract<Done, { ok: true }>;
    expect(await madeUp.change(`${at}/do`, form)).toEqual(done);
    expect(await own()).toBe(before + 1);
    await madeUp.change(`${at}/do`, { request: "request-2", act: { do: "undo", id: done.id }, why: "Testing it", look: "" });
    expect(await own()).toBe(before);
  });
  it("finds things by their words and a color", async () => {
    const { things } = (await madeUp.get("/api/control/things?kind=items&q=santa%20hat%20red")) as { things: Found[] };
    expect(things[0]).toMatchObject({ id: "santa-hat", color: "red" });
    expect(itemDef(things[0]!.id)).toBeDefined();
  });
});

describe("kept apart", () => {
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  const textOf = (f: string) => readFileSync(join(SRC, f), "utf8");
  it("the game never imports the Control Room, so none of it is in the game's files", () => {
    const game = files.filter((f) => !f.startsWith("control/"));
    expect(game.length).toBeGreaterThan(300);
    expect(game.filter((f) => /["'](?:\.{1,2}\/)+control\//.test(textOf(f)))).toEqual([]);
  });
  it("only the dev server loads the made-up answers", () => {
    const uses = files.filter((f) => f.startsWith("control/") && /made-up\.ts["']/.test(textOf(f)));
    expect(uses).toEqual(["control/server.ts"]);
    expect(textOf("control/server.ts")).toContain('import.meta.env.DEV && !client ? import("./made-up.ts")');
  });
});
