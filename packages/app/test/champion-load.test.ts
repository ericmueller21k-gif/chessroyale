// The champion you wear comes with his file (Dec 24; src/champion-load.ts): a battle waits for it, never for good, and never changes its figure for it.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FRONT_DOOR } from "@chessroyale/core";

const NINJA = { champion: "ninja", chroma: null, colors: "primary" } as const;
/** The app's modules afresh, the Ninja's file answering as `answers` says, try by try: he's in, it fails, or nothing yet (`later` brings him in). */
async function open(answers: readonly ("in" | "fails" | "nothing")[], kept: Record<string, string> = {}) {
  vi.resetModules();
  const store = new Map(Object.entries(kept));
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  let tries = 0;
  let later = () => undefined as void;
  vi.doMock("../src/lazy.tsx", () => ({
    lazyGroup: () => ({
      preload: () => {
        const how = answers[Math.min(tries++, answers.length - 1)]!;
        const come = () => (champion.championIn("ninja"), {});
        return how === "in" ? Promise.resolve(come()) : how === "fails" ? Promise.resolve(null) : new Promise((ok) => (later = () => ok(come())));
      },
    }),
  }));
  const champion = await import("../src/champion-on.ts");
  const file = await import("../src/champion-load.ts");
  return { ...file, champion, store, tries: () => tries, later: () => later() };
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock("../src/lazy.tsx");
});

it("is asked for as he's put on, once, and he's in play as it comes; the God King's needs none", async () => {
  const a = await open(["nothing"]);
  expect([a.championFile.here(), a.champion.championId()]).toEqual([true, "god-king"]);
  a.champion.setAccountChampion(NINJA);
  a.askChampion();
  a.askChampion();
  expect([a.tries(), a.championFile.here(), a.champion.championId()]).toEqual([1, false, "god-king"]);
  a.later();
  await a.championFile.load();
  expect([a.tries(), a.championFile.here(), a.champion.championId()]).toEqual([1, true, "ninja"]);
});

it("that fails is tried once more, then the God King stands in for the whole battle, and it's asked for again after it", async () => {
  const a = await open(["fails", "fails", "in"]);
  a.champion.setAccountChampion(NINJA);
  const waited = a.championFile.load();
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.loadAgainMs - 1);
  expect([a.tries(), a.championFile.here()]).toEqual([1, false]);
  await vi.advanceTimersByTimeAsync(1);
  await waited;
  expect([a.tries(), a.championFile.here()]).toEqual([2, true]);
  a.noteBattle(true);
  await a.championFile.load();
  expect([a.tries(), a.champion.championId()]).toEqual([2, "god-king"]);
  a.noteBattle(false);
  await a.championFile.load();
  expect([a.tries(), a.champion.championId()]).toEqual([3, "ninja"]);
});

it("that comes after the limit changes nothing in the battle under way", async () => {
  const a = await open(["nothing"]);
  a.champion.setAccountChampion(NINJA);
  const waited = a.championFile.load();
  await vi.advanceTimersByTimeAsync(FRONT_DOOR.championWaitMs - 1);
  expect(a.championFile.here()).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await waited;
  a.noteBattle(true);
  a.later();
  await vi.advanceTimersByTimeAsync(0);
  expect([a.championFile.here(), a.champion.championId()]).toEqual([true, "god-king"]);
  a.noteBattle(false);
  expect(a.champion.championId()).toBe("ninja");
});

it("an account that answers under a battle changes nothing in it", async () => {
  const a = await open(["in"]);
  a.noteBattle(true);
  a.champion.setAccountChampion(NINJA);
  a.askChampion();
  expect([a.championFile.here(), a.champion.championId()]).toEqual([true, "god-king"]);
  a.noteBattle(false);
  await a.championFile.load();
  expect(a.champion.championId()).toBe("ninja");
});

it("the one this device last wore is known before the account answers; taken off, or not one the game knows, he isn't", async () => {
  const a = await open(["in"]);
  a.champion.setAccountChampion({ ...NINJA, chroma: "opal", colors: "secondary" });
  const b = await open(["in"], Object.fromEntries(a.store));
  expect([b.champion.championPicked(), b.champion.championChroma(), b.champion.championColors()]).toEqual(["ninja", "opal", "secondary"]);
  b.champion.setAccountChampion(null);
  expect([b.champion.championPicked(), b.store.size]).toEqual(["god-king", 0]);
  expect((await open(["in"], { "hunchess.championWorn": '{"champion":"nobody"}' })).champion.championPicked()).toBe("god-king");
});
