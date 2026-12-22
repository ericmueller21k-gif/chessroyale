import { h, render } from "preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EFFECTS, animLength } from "../src/characters/power-art.ts";
import { GARDENER_UI, resetGarden } from "../src/components/Gardener.tsx";
import { El, elements, stubPage } from "./fake-page.ts";

/**
 * Puddles' layer over the board keeps to its own clock, as Babur's does (tiger-layer.test.ts; Dec 22): a plant that has left is cleared
 * as its leaves have fallen, with no draw of the screen around it.
 */
const START = 1_000_000;
beforeEach(() => {
  vi.useFakeTimers({ now: START });
  stubPage();
  resetGarden();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetGarden();
});

it("clears a plant that left once its last leaves have fallen, on a screen that doesn't draw again", async () => {
  const board = { fen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1", generation: 0 };
  // (No boss of this name: no figure to toss a seed.)
  const boss = (plants: unknown[]) => ({ id: "gardener", name: "nobody", startMove: 1, crowdSide: "w", board, powers: { events: [], garden: { since: START, base: 0, fixed: null, taken: null, plants, water: null, waterings: 0 } } });
  const root = new El("div");
  const draw = (plants: unknown[]) => {
    const b = boss(plants);
    render(h("div", null, GARDENER_UI.board!({ boss: b, p: b.powers, board: board.fen, orientation: "white", turn: 0, moments: [], now: Date.now(), appearAt: () => 0 } as never).over), root as never);
  };
  const at = async (t: number) => {
    await vi.advanceTimersByTimeAsync(t - Date.now());
    return elements(root).filter((e) => e.attrs.class === "gd-plant").map((e) => `${e.attrs["data-square"]}:${e.attrs["data-state"]}`);
  };
  draw([{ square: "d4", at: 1, until: 1, left: 1 }]);
  expect(await at(START + 10)).toEqual(["d4:drop"]);
  // The one draw of the screen: the plant is gone from the view.
  draw([]);
  const gone = START + 10 + animLength(EFFECTS.gardenPlant.ch.anims.gone!);
  expect(await at(gone - 20)).toEqual(["d4:gone"]);
  expect(await at(gone + 80)).toEqual([]);
});
