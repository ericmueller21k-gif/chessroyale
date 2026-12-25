import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChampionWorn } from "@chessroyale/core";

/**
 * Whose champion shows (Dec 21, champion-on.ts): a tester's address, then a tester's pick on the device, then the one worn on the account,
 * then the God King. Everyone but a tester has only the last two.
 */
const WORN: ChampionWorn = { champion: "ninja", chroma: "opal", colors: "secondary" };
const KEYS = { champion: "hunchess.test.champion", chroma: "hunchess.test.chroma", colors: "hunchess.test.championColors" };
const profile = (id: string, on: ChampionWorn | null) => ({ user: { id, name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], shop: { owned: [], board: null, champions: { owned: [], on } } });

/** The app opened fresh, wired as main.tsx does: a tester or not, what the device kept, the address, and what the account wears. */
async function open(o: { tester?: boolean; kept?: Record<string, string>; address?: string; on?: ChampionWorn | null } = {}) {
  const kept = new Map(Object.entries(o.kept ?? {}));
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal("location", { search: o.address ?? "", pathname: "/", href: `https://test.local/${o.address ?? ""}`, origin: "https://test.local" });
  const saves: { body: unknown; answer: (on: ChampionWorn | null | "fail") => Promise<void> }[] = [];
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  let next = profile("guest", null);
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false, ...(o.tester ? { testSwitches: true } : {}) });
    if (path.startsWith("/api/auth/logout")) return Response.json(next);
    if (path.startsWith("/api/me")) return Response.json(profile("u", o.on ?? null));
    if (path !== "/api/shop/champion-on") return Response.json({});
    return new Promise<Response>((r) =>
      saves.push({
        body: JSON.parse(String(init?.body)),
        answer: (on) => (r(on === "fail" ? Response.json({ message: "no" }, { status: 400 }) : Response.json(profile("u", on).shop)), tick()),
      }),
    );
  });
  vi.resetModules();
  const account = await import("../src/account.ts");
  const champion = await import("../src/champion-on.ts");
  await Promise.all([import("../src/characters/champion-ninja.ts"), import("../src/characters/champion-storm-wizard.ts")]);
  const { wear } = await import("../src/champion-shop/wear.ts");
  account.onAccountChange(() => champion.setAccountChampion(account.championWorn()));
  await account.loadAccount();
  const shown = () => [champion.championId(), champion.championChroma(), champion.championColors()];
  return { wear, champion, shown, kept, saves, tick, signOutTo: (p: ReturnType<typeof profile>) => ((next = p), account.signOut()) };
}

beforeEach(() => vi.stubEnv("DEV", false));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const KEPT = { [KEYS.champion]: "storm-wizard", [KEYS.chroma]: "pearl", [KEYS.colors]: "primary" };
const ADDRESS = "?champion=ninja&chroma=cobalt&colors=primary";

describe("which champion shows", () => {
  it("a tester: the address, then the device's pick, then the account's, then the God King; each with its own colors only", async () => {
    expect((await open({ tester: true, kept: KEPT, address: ADDRESS, on: WORN })).shown()).toEqual(["ninja", "cobalt", "primary"]);
    expect((await open({ tester: true, kept: KEPT, on: WORN })).shown()).toEqual(["storm-wizard", "pearl", "primary"]);
    expect((await open({ tester: true, on: WORN })).shown()).toEqual(["ninja", "opal", "secondary"]);
    // (Colors left behind with no champion of their own never land on the worn one.)
    expect((await open({ tester: true, kept: { [KEYS.chroma]: "pearl", [KEYS.colors]: "primary" }, on: WORN })).shown()).toEqual(["ninja", "opal", "secondary"]);
    expect((await open({ tester: true })).shown()).toEqual(["god-king", null, "primary"]);
  });

  it("everyone else: the account's, whatever the address or the device says; the God King with none, or one this app doesn't know", async () => {
    expect((await open({ kept: KEPT, address: ADDRESS, on: WORN })).shown()).toEqual(["ninja", "opal", "secondary"]);
    expect((await open({ kept: KEPT, address: ADDRESS })).shown()).toEqual(["god-king", null, "primary"]);
    expect((await open({ on: { ...WORN, champion: "not-here-yet" } })).shown()).toEqual(["god-king", null, "primary"]);
  });

  it("signed out, or in as another account, the last one's champion is gone at once, a pick still saving too", async () => {
    const a = await open({ on: WORN });
    await a.signOutTo(profile("guest", null));
    expect(a.shown()).toEqual(["god-king", null, "primary"]);
    const b = await open({ on: WORN });
    const saving = b.wear({ champion: "storm-wizard", chroma: null, colors: "primary" });
    await b.tick();
    await b.signOutTo(profile("other", { champion: "ninja", chroma: "red", colors: "primary" }));
    expect(b.shown()).toEqual(["ninja", "red", "primary"]);
    await b.saves[0]!.answer({ champion: "storm-wizard", chroma: null, colors: "primary" });
    await saving;
    expect(b.shown()).toEqual(["ninja", "red", "primary"]);
  });

  it("one whose drawing failed is the God King for the page", async () => {
    const a = await open({ on: WORN });
    a.champion.retireChampion("ninja");
    expect(a.shown()).toEqual(["god-king", null, "primary"]);
  });
});

describe("wearing one", () => {
  it("shows at once, lets go of the tester's champion, chroma and colors together, and saves the latest pick last", async () => {
    const a = await open({ tester: true, kept: KEPT, on: null });
    const done = a.wear(WORN);
    expect(a.shown()).toEqual(["ninja", "opal", "secondary"]);
    expect([...a.kept.keys()].filter((k) => Object.values(KEYS).includes(k))).toEqual([]);
    void a.wear({ ...WORN, chroma: "red" });
    void a.wear(null);
    await a.tick();
    expect(a.saves.map((s) => s.body)).toEqual([WORN]);
    await a.saves[0]!.answer(WORN);
    expect(a.shown()).toEqual(["god-king", null, "primary"]);
    expect(a.saves.map((s) => s.body)).toEqual([WORN, { champion: null }]);
    await a.saves[1]!.answer(null);
    await done;
    expect(a.shown()).toEqual(["god-king", null, "primary"]);
  });

  it("an address pick still shows over it, and one that isn't saved puts back the account's", async () => {
    const a = await open({ tester: true, address: ADDRESS, on: null });
    void a.wear({ champion: "storm-wizard", chroma: null, colors: "primary" }).catch(() => undefined);
    expect(a.shown()).toEqual(["ninja", "cobalt", "primary"]);
    const b = await open({ on: WORN });
    const lost = b.wear(null);
    expect(b.shown()[0]).toBe("god-king");
    await b.tick();
    void b.saves[0]!.answer("fail");
    await expect(lost).rejects.toThrow();
    expect(b.shown()).toEqual(["ninja", "opal", "secondary"]);
  });
});

it("with no tester's pick, the test switches aren't asked: the words are read in Node too (the e2e specs), where asking throws", async () => {
  vi.resetModules();
  vi.doMock("../src/test-switches.ts", () => ({
    CHAMPION_ASKED: null,
    CHROMA_ASKED: null,
    COLORS_ASKED: null,
    testSwitchesAllowed: () => {
      throw new Error("asked");
    },
  }));
  const champion = await import("../src/champion-on.ts");
  await Promise.all([import("../src/characters/champion-ninja.ts"), import("../src/characters/champion-storm-wizard.ts")]);
  expect([champion.championName(), champion.championChroma(), champion.championColors()]).toEqual(["God King", null, "primary"]);
  champion.setAccountChampion(WORN);
  expect([champion.championName(), champion.championChroma(), champion.championColors()]).toEqual(["Ninja", "opal", "secondary"]);
  vi.doUnmock("../src/test-switches.ts");
});
