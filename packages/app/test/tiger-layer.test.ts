import { h, render } from "preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TIGER_UI } from "../src/components/Tiger.tsx";
import { LAND_MS, landBeats, resetTiger } from "../src/tiger-show.ts";
import { El, elements, stubPage } from "./fake-page.ts";

/**
 * Babur's layer over the board keeps to its own clock (Dec 22, docs/decisions/2026-12-22-babur-layer-clock.md): the screens of your turn
 * draw it every 200 ms at best, so each beat of a landing is drawn when the layer wakes for it, with no draw of the screen around it.
 */

describe("Babur's layer over the board, on a screen that doesn't draw again", () => {
  const START = 1_000_000;
  beforeEach(() => {
    vi.useFakeTimers({ now: START });
    stubPage();
    resetTiger();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    resetTiger();
  });

  it("draws a landing's flight as it leaves the pump, then the landing, then nothing", async () => {
    const board = { fen: "4k3/8/8/3p4/8/8/8/4K3 w - - 0 1", generation: 0 };
    const boss = (events: unknown[]) => ({ id: "tiger", startMove: 1, crowdSide: "w", board, powers: { events, hoops: null } });
    const layer = (b: ReturnType<typeof boss>) => TIGER_UI.board!({ boss: b, p: b.powers, board: board.fen, orientation: "white", turn: 0, moments: [], now: Date.now(), appearAt: () => 0 } as never).over;
    const root = new El("div");
    const draw = (b: ReturnType<typeof boss>) => render(h("div", null, layer(b)), root as never);
    const at = async (t: number) => {
      await vi.advanceTimersByTimeAsync(t - Date.now());
      return elements(root).map((e) => e.attrs.class).filter((c) => c === "tg-fly" || c === "tg-land");
    };
    draw(boss([]));
    // The one draw of the screen: the landing's event comes.
    draw(boss([{ kind: "balloonLand", turn: 1, shape: "p", color: 0, square: "d5" }]));
    const beats = landBeats(START);
    expect(await at(beats.flyAt - 20)).toEqual([]);
    expect(await at(beats.flyAt + 40)).toEqual(["tg-fly"]);
    expect(await at(beats.landAt - 20)).toEqual(["tg-fly"]);
    expect(await at(beats.landAt + 40)).toEqual(["tg-land"]);
    expect(await at(beats.landAt + LAND_MS + 40)).toEqual([]);
  });
});
