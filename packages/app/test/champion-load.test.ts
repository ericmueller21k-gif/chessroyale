// The champion you wear comes with his file (Dec 24; src/champion-load.ts): only a boss battle waits for it, never for good, and it shows the same figure from its first picture to its result.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FRONT_DOOR } from "@chessroyale/core";
import { El, stubPage } from "./fake-page.ts";

const wears = (champion: string, chroma: "opal" | "cobalt" | null = null) => ({ champion, chroma, colors: "primary" }) as const;
type Answer = "in" | "fails" | "nothing";
/** The app's modules afresh, each champion's file answering as `files` says, try by try (the last one again after that): he's in, it fails, or nothing yet (`come` brings him in). */
async function open(files: Record<string, readonly Answer[]>, kept: Record<string, string> = {}) {
  vi.resetModules();
  const store = new Map(Object.entries(kept));
  stubPage();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  const tries: Record<string, number> = {};
  const later: Record<string, () => void> = {};
  // (By which address each try came: its own, or another, as an older browser needs once it has failed.)
  const by: string[] = [];
  const answer = (id: string) => {
    const n = (tries[id] = (tries[id] ?? 0) + 1);
    const all = files[id]!;
    const come = () => (champion.championIn(id as never), {});
    const how = all[Math.min(n, all.length) - 1]!;
    return how === "in" ? Promise.resolve(come()) : how === "fails" ? Promise.resolve(null) : new Promise((ok) => (later[id] = () => ok(come())));
  };
  vi.doMock("../src/stale.ts", async (real) => ({
    ...(await real<typeof import("../src/stale.ts")>()),
    // (`quiet`, or its failure could load the page again under the player: Jan 1.)
    afresh: (file: (names: object) => string, how?: { quiet?: boolean }) => (by.push(how?.quiet ? "another" : "another, which may load the page again"), answer(file({ champions: Object.fromEntries(Object.keys(files).map((id) => [id, id])) }))),
  }));
  vi.doMock("../src/lazy.tsx", async (real) => ({
    ...(await real<typeof import("../src/lazy.tsx")>()),
    lazyGroup: (load: () => Promise<unknown>) => ({
      preload: () => {
        by.push("its own");
        return answer(/champion-([a-z-]+)\.ts/.exec(String(load))![1]!);
      },
    }),
  }));
  const champion = await import("../src/champion-on.ts");
  const file = await import("../src/champion-load.ts");
  const { h, render } = await import("preact");
  const root = new El("div");
  // (What a battle's page shows, drawing by drawing: nothing while it waits, else who stands there.)
  const shown: (string | null)[] = [];
  const Battle = ({ on, running }: { on: boolean; running: boolean }) => (shown.push(file.useBattleChampion(on, running) ? champion.championId() : null), null);
  return {
    ...file,
    champion,
    store,
    tries,
    by,
    come: (id: string) => later[id]!(),
    /** A battle on screen (true), or its result (false). `running`: online, its clock running. */
    battle: async (on: boolean, running = false) => (render(h(Battle, { on, running }), root as never), await vi.advanceTimersByTimeAsync(50), shown.at(-1)),
    /** A second battle's page beside the first, as it's first drawn. */
    another: () => (render(h(Battle, { on: true, running: false }), new El("div") as never), shown.at(-1)),
    shown,
    pick: (w: ReturnType<typeof wears>) => (champion.setAccountChampion(w), file.askChampion()),
  };
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const m of ["../src/lazy.tsx", "../src/stale.ts", "../src/match-load.ts", "../src/characters/champion-ninja.ts"]) vi.doUnmock(m);
});

it("is asked for as he's put on, once; a battle waits for it and opens with him; the God King's needs none", async () => {
  const a = await open({ ninja: ["nothing"] });
  expect([a.championFile.here(), a.champion.championId()]).toEqual([true, "god-king"]);
  a.pick(wears("ninja"));
  a.askChampion();
  expect([a.tries.ninja, a.championFile.here(), await a.battle(true)]).toEqual([1, false, null]);
  a.come("ninja");
  await vi.advanceTimersByTimeAsync(50);
  expect([a.tries.ninja, a.shown]).toEqual([1, [null, "ninja"]]);
});

it("that fails is tried once more, then the God King stands in for the whole battle, and it's asked for again at its result", async () => {
  const a = await open({ ninja: ["fails", "fails", "in"] });
  a.champion.setAccountChampion(wears("ninja", "opal"));
  const waited = a.championFile.load();
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.loadAgainMs - 1);
  expect([a.tries.ninja, a.championFile.here()]).toEqual([1, false]);
  await vi.advanceTimersByTimeAsync(1);
  await waited;
  expect([a.tries.ninja, await a.battle(true), a.champion.championChroma()]).toEqual([2, "god-king", null]);
  await a.championFile.load();
  expect([a.tries.ninja, a.champion.championId()]).toEqual([2, "god-king"]);
  await a.battle(false);
  expect([a.tries.ninja, await a.battle(true), a.champion.championChroma()]).toEqual([3, "ninja", "opal"]);
  // (Dec 24: an older browser never asks the server for a failed file again, so by its own address he never came back.)
  expect(a.by).toEqual(["its own", "another", "another"]);
});

it("that comes after the limit changes nothing in the battle under way", async () => {
  const a = await open({ ninja: ["nothing"] });
  a.pick(wears("ninja"));
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.championWaitMs - 100);
  expect(await a.battle(true)).toBeNull();
  await vi.advanceTimersByTimeAsync(50);
  expect(a.shown).toEqual([null, "god-king"]);
  a.come("ninja");
  expect(await a.battle(true)).toBe("god-king");
  await a.battle(false);
  expect(a.champion.championId()).toBe("ninja");
});

it("that never answers keeps an online battle whose clock runs 3 s at most, counted from its clock's start, and then stays out of it", async () => {
  const a = await open({ ninja: ["nothing"] });
  a.pick(wears("ninja"));
  // (Its intro: no clock yet.)
  await a.battle(true);
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.championWaitOnlineMs + 500);
  expect(await a.battle(true, true)).toBeNull();
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.championWaitOnlineMs - 100);
  expect(a.shown.at(-1)).toBeNull();
  await vi.advanceTimersByTimeAsync(100);
  expect(a.shown.at(-1)).toBe("god-king");
  a.come("ninja");
  expect(await a.battle(true, true)).toBe("god-king");
  await a.battle(false);
  expect(await a.battle(true, true)).toBe("ninja");
});

it("another champion on the account, changed on another device, waits for the battle's result, his file in or not", async () => {
  for (const goose of ["in", "nothing"] as const) {
    const a = await open({ ninja: ["in"], goose: [goose] });
    if (goose === "in") a.champion.championIn("goose");
    a.pick(wears("ninja", "opal"));
    expect(await a.battle(true)).toBe("ninja");
    a.pick(wears("goose", "cobalt"));
    expect([await a.battle(true), a.champion.championChroma()]).toEqual(["ninja", "opal"]);
    await a.battle(false);
    if (goose === "nothing") a.come("goose");
    expect([await a.battle(true), a.champion.championChroma()]).toEqual(["goose", "cobalt"]);
  }
});

it("a second battle's page beside one that holds its figure is ready at once with him, the one picked since not in", async () => {
  const a = await open({ ninja: ["in"], goose: ["nothing"] });
  a.pick(wears("ninja"));
  await a.battle(true);
  a.pick(wears("goose"));
  // (Read before anything is awaited: waiting here once meant asking again without end, which would hang the test too.)
  expect([a.championFile.here(), a.another()]).toEqual([false, "ninja"]);
  await vi.advanceTimersByTimeAsync(50);
  expect(a.shown.at(-1)).toBe("ninja");
});

it("another picked while the first one's file never answers: the first's limit says nothing about him", async () => {
  const a = await open({ ninja: ["nothing"], goose: ["fails", "fails"] });
  a.pick(wears("ninja"));
  await vi.advanceTimersByTimeAsync(1000);
  a.pick(wears("goose"));
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.loadAgainMs);
  expect(a.championFile.here()).toBe(true);
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.championWaitMs);
  expect([a.championFile.here(), await a.battle(true)]).toEqual([true, "god-king"]);
});

it("the one this device last wore is known before the account answers; taken off, or not one the game knows, he isn't", async () => {
  const a = await open({});
  a.champion.setAccountChampion({ ...wears("ninja", "opal"), colors: "secondary" });
  const b = await open({}, Object.fromEntries(a.store));
  expect([b.champion.championPicked(), b.champion.championChroma(), b.champion.championColors()]).toEqual(["ninja", "opal", "secondary"]);
  b.champion.setAccountChampion(null);
  expect([b.champion.championPicked(), b.store.size]).toEqual(["god-king", 0]);
  expect((await open({}, { "hunchess.championWorn": '{"champion":"nobody"}' })).champion.championPicked()).toBe("god-king");
});

it("that never answers holds up no mode without him: a 1 v 1's screen and its search go on at once, a boss battle's start waits its limit", async () => {
  vi.resetModules();
  stubPage();
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  Object.assign(document, { documentElement: Object.assign(new El("html"), { dataset: {} }) });
  const drawn: string[] = [];
  vi.doMock("../src/match-load.ts", () => ({ loadGame: async () => ({ DuelFront: () => (drawn.push("duel"), null) }) }));
  let asked = 0;
  vi.doMock("../src/characters/champion-ninja.ts", () => (asked++, new Promise(() => undefined)));
  const champion = await import("../src/champion-on.ts");
  const { askChampion } = await import("../src/champion-load.ts");
  const { battleScreens, game, searchOnceDrawn } = await import("../src/lazy-game.ts");
  const { h, render } = await import("preact");
  // (Real time for the imports, which fake timers don't move.)
  vi.useRealTimers();
  champion.setAccountChampion(wears("ninja"));
  askChampion();
  const started = vi.fn();
  searchOnceDrawn({ start: started });
  render(h(game.screen("DuelFront") as never, null), new El("div") as never);
  await vi.waitFor(() => expect([started.mock.calls.length, drawn.length]).toEqual([1, 1]), { timeout: 4000 });
  expect(await battleScreens(false)).toBeTruthy();
  const late = Symbol();
  expect(await Promise.race([battleScreens(true), new Promise((ok) => setTimeout(() => ok(late), 200))])).toBe(late);
  expect(asked).toBe(1);
});
