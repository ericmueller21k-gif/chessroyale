import { beforeEach, describe, expect, it, vi } from "vitest";

/** Rush's pictures made ahead (rush/ready.ts): what the countdown waits for, and the order the heroes are made in. */
const made: string[] = [];
const here = new Set<string>();
vi.mock("../src/rush/figures/index.ts", () => ({
  figureSteps: (_: unknown, looks?: string[]) => (looks ?? ["piece"]).map((l) => () => made.push(l)),
  effectSteps: () => [() => made.push("effect")],
  dropHeroes: (but: string[]) => [...here].forEach((id) => but.includes(id) || here.delete(id)),
  heroIn: (id: string) => here.has(id),
  heroSteps: (id: string) => [1, 2].map((n) => () => made.push(`${id} ${n}`)),
  loadHeroes: async (ids: string[]) => ids.forEach((id) => id !== "missing" && here.add(id)),
}));
vi.mock("../src/rush/champ-fx/index.ts", () => ({ loadLooks: async () => {}, lookSteps: () => [], dropLooks: () => {} }));
vi.mock("../src/rush/sounds.ts", () => ({ rushSoundSteps: () => [() => made.push("sound")] }));

describe("Rush's pictures, made ahead", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    made.length = 0;
    here.clear();
  });

  it("the countdown waits for the pieces, the effects and the sounds, and for no hero", async () => {
    const { ready } = await import("../src/rush/ready.ts");
    const wait = ready([]);
    await vi.advanceTimersByTimeAsync(100);
    await wait;
    expect(made.slice(0, 3)).toEqual(["piece", "effect", "sound"]);
  });

  it("a hero played before he's made is still made, though no hand or deck has him any more", async () => {
    const { heroReady, heroesNext, paced } = await import("../src/rush/ready.ts");
    heroesNext(["ninja", "reina"]);
    await vi.advanceTimersByTimeAsync(0);
    heroesNext(["reina"]);
    expect(heroReady("ninja")).toBe(false);
    paced("play");
    await vi.advanceTimersByTimeAsync(1000);
    expect(heroReady("ninja") && heroReady("reina")).toBe(true);
    expect(made.indexOf("reina 2"), "the hero asked for first").toBeLessThan(made.indexOf("ninja 1"));
    expect(made.slice(-2), "the looks come last").toEqual(["flash", "frozen"]);
  });

  it("a hero whose drawing comes when all else is done is made then", async () => {
    const { heroReady, heroesNext, paced } = await import("../src/rush/ready.ts");
    paced("play");
    await vi.advanceTimersByTimeAsync(1000);
    heroesNext(["missing", "clown"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(heroReady("clown")).toBe(true);
    expect(heroReady("missing")).toBe(false);
  });

  it("a new battle lets go of the heroes it doesn't hold, and one back in a later deck is made again", async () => {
    const { heroReady, heroesNext, ready, warm } = await import("../src/rush/ready.ts");
    warm(["ninja", "reina"]);
    await vi.advanceTimersByTimeAsync(1000);
    void ready(["reina"]);
    expect([...here]).toEqual(["reina"]);
    expect(heroReady("reina")).toBe(true);
    expect(heroReady("ninja")).toBe(false);
    heroesNext(["reina", "ninja"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(heroReady("ninja")).toBe(true);
    expect(made.filter((m) => m === "reina 1")).toHaveLength(1);
  });
});
