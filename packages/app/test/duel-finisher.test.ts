// Whose champion finishes the losing king of a ranked 1 v 1 (Dec 28; src/duel-finisher.ts), and when none does.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChampionWorn } from "@chessroyale/core";
import type { DuelSnapshot } from "../src/duel.ts";
import { retireChampion } from "../src/champion-on.ts";
// (The one file here: the goose's never comes in.)
import "../src/characters/champion-ninja.ts";
import { finisherOf } from "../src/duel-finisher.ts";
import { stubPage } from "./fake-page.ts";

const ninja: ChampionWorn = { champion: "ninja", chroma: "opal", colors: "secondary" };
/** A game that ended: White's and Black's champions, its result and reason. */
const game = (w: ChampionWorn | undefined, b: ChampionWorn | undefined, result = "1-0", reason = "checkmate", more: object = {}) =>
  ({ code: "ABCDE", bot: false, players: { w: { uid: "a", ...(w ? { champion: w } : {}) }, b: { uid: "b", ...(b ? { champion: b } : {}) } }, end: { result, reason, by: null, at: 1 }, ...more }) as unknown as DuelSnapshot;
const who = (s: DuelSnapshot) => {
  const f = finisherOf(s);
  return f && [f.c.id, f.look, f.loser];
};
afterEach(() => vi.unstubAllGlobals());

describe("the winner's champion", () => {
  it("the winner's, in his color, and the other side's king; by mate, resignation or the clock alike", () => {
    for (const reason of ["checkmate", "resign", "timeout"]) {
      expect(who(game(ninja, undefined, "1-0", reason))).toEqual(["ninja", "opal-secondary", "b"]);
      expect(who(game(undefined, { ...ninja, chroma: null }, "0-1", reason))).toEqual(["ninja", "black", "w"]);
    }
    expect(who(game({ champion: "ninja", chroma: null, colors: "primary" }, undefined))).toEqual(["ninja", undefined, "b"]);
  });
  it("no champion worn, an older server's game or one this page doesn't know: the God King in the winner's armor", () => {
    expect(who(game(undefined, ninja))).toEqual(["god-king", undefined, "b"]);
    expect(who(game(ninja, undefined, "0-1"))).toEqual(["god-king", "black", "w"]);
    expect(who(game({ champion: "not-yet", chroma: null, colors: "primary" }, undefined))).toEqual(["god-king", undefined, "b"]);
  });
  it("nothing: a draw, a game called off or never come to, a bot's, the town's or the tutorial's, or a file that isn't here", () => {
    for (const [result, reason] of [["1/2-1/2", "agreement"], ["1/2-1/2", "timeout_vs_insufficient"], ["aborted", "abort"], ["1-0", "no_show"], ["1-0", "no_first_move"]] as const) expect(who(game(undefined, undefined, result, reason)), reason).toBeNull();
    expect(who(game(undefined, undefined, "1-0", "checkmate", { end: null }))).toBeNull();
    for (const more of [{ bot: true }, { town: true }, { code: null }]) expect(who(game(undefined, undefined, "1-0", "checkmate", more))).toBeNull();
    expect(who(game({ champion: "goose", chroma: "red", colors: "primary" }, undefined))).toBeNull();
  });
  it("one that failed on this page: nothing", () => {
    retireChampion("ninja");
    expect(who(game(ninja, undefined))).toBeNull();
  });
});

describe("asking for his file", () => {
  /** The loader afresh; each try answers as `answers` says, in turn. */
  async function open(answers: ("in" | "fails")[]) {
    vi.resetModules();
    vi.useFakeTimers();
    stubPage();
    /** Each ask: by its own address, or another (`again`). */
    const asked: boolean[] = [];
    vi.doMock("../src/stale.ts", async (real) => ({
      ...(await real<typeof import("../src/stale.ts")>()),
      MINE: "a-build",
      afresh: (file: (n: object) => string | undefined, { again = true, quiet = false } = {}) => {
        expect(quiet, "never a failure that loads the page again").toBe(true);
        asked.push(again);
        const name = file({ champions: { ninja: "/assets/champion-ninja-x.js" } });
        return Promise.resolve(answers.shift() === "in" && name ? (champion.championIn("ninja"), {}) : null);
      },
    }));
    const champion = await import("../src/champion-on.ts");
    const { askDuelChampion } = await import("../src/champion-load.ts");
    return { asked, champion, askDuelChampion };
  }
  afterEach(() => (vi.useRealTimers(), vi.doUnmock("../src/stale.ts")));
  it("once for both players', at its own address, never by an import whose failure loads the page again; failed, once more by another", async () => {
    const a = await open(["fails", "in"]);
    void a.askDuelChampion("ninja");
    void a.askDuelChampion("ninja");
    await vi.advanceTimersByTimeAsync(0);
    expect(a.asked).toEqual([false]);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(a.asked).toEqual([false, true]);
    expect(a.champion.isChampionIn("ninja")).toBe(true);
    // (Here now: not asked for again. The God King's, or none this page knows: nothing to ask for.)
    for (const id of ["ninja", "god-king", "not-yet", undefined]) await a.askDuelChampion(id);
    expect(a.asked).toHaveLength(2);
  });
  it("twice failed: given up quietly, and asked for again by the next game", async () => {
    const a = await open(["fails", "fails", "in"]);
    const first = a.askDuelChampion("ninja");
    await vi.advanceTimersByTimeAsync(5_000);
    await first;
    expect([a.asked.length, a.champion.isChampionIn("ninja")]).toEqual([2, false]);
    await a.askDuelChampion("ninja");
    expect(a.champion.isChampionIn("ninja")).toBe(true);
  });
});
