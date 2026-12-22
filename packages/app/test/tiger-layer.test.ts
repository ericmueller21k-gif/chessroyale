import { h, render } from "preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TIGER_UI } from "../src/components/Tiger.tsx";
import { LAND_MS, landBeats, resetTiger } from "../src/tiger-show.ts";

/**
 * Babur's layer over the board keeps to its own clock (Dec 22, docs/decisions/2026-12-22-babur-layer-clock.md): the screens of your turn
 * draw it every 200 ms at best, so each beat of a landing is drawn when the layer wakes for it, with no draw of the screen around it.
 */

/** Just enough of a page for Preact to draw into: elements with their class, no layout and no canvas. */
class El {
  childNodes: El[] = [];
  parentNode: El | null = null;
  style: Record<string, unknown> = { setProperty() {} };
  attrs: Record<string, string> = {};
  nodeType = 1;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  constructor(readonly localName: string) {}
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get nextSibling(): El | null {
    const all = this.parentNode?.childNodes ?? [];
    return all[all.indexOf(this) + 1] ?? null;
  }
  setAttribute(k: string, v: unknown) {
    this.attrs[k] = String(v);
  }
  removeAttribute(k: string) {
    delete this.attrs[k];
  }
  addEventListener() {}
  removeEventListener() {}
  contains(o: El | null): boolean {
    for (; o; o = o.parentNode) if (o === this) return true;
    return false;
  }
  insertBefore(n: El, before: El | null) {
    n.remove();
    n.parentNode = this;
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, n);
    return n;
  }
  appendChild(n: El) {
    return this.insertBefore(n, null);
  }
  removeChild(n: El) {
    this.childNodes.splice(this.childNodes.indexOf(n), 1);
    n.parentNode = null;
    return n;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  closest() {
    return null;
  }
  getContext() {
    return null;
  }
}
const classes = (e: El): string[] => [e.attrs.class ?? "", ...e.childNodes.flatMap(classes)].filter(Boolean);

describe("Babur's layer over the board, on a screen that doesn't draw again", () => {
  const START = 1_000_000;
  beforeEach(() => {
    vi.useFakeTimers({ now: START });
    const make = (_ns: string, tag: string) => new El(tag);
    vi.stubGlobal("document", { visibilityState: "visible", createElementNS: make, createElement: (t: string) => new El(t), createTextNode: () => new El("#text"), addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 16));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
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
      return classes(root).filter((c) => c === "tg-fly" || c === "tg-land");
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
