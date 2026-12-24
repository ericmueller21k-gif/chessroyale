import { h, render } from "preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRedrawOn } from "../src/hooks.ts";
import { El, stubPage } from "./fake-page.ts";

/**
 * A component that draws a store hears it from its first draw (Dec 24, docs/decisions/2026-12-24-listen-hook.md): a leader alone in a
 * Squads party saw no members and no PLAY when the party's first news came between the draw and the listening.
 */

const store = () => {
  const heard = new Set<() => void>();
  return {
    value: 0,
    heard,
    subscribe: (f: () => void) => (heard.add(f), () => void heard.delete(f)),
    set(v: number) {
      this.value = v;
      for (const f of heard) f();
    },
  };
};
type Store = ReturnType<typeof store>;

let root: El;
let drawn: (number | null)[];
const Shows = ({ of }: { of: Store | null }) => {
  useRedrawOn(of);
  drawn.push(of?.value ?? null);
  return null;
};
const draw = (of: Store | null) => render(h(Shows, { of }), root as never);

beforeEach(() => {
  vi.useFakeTimers();
  stubPage();
  root = new El("div");
  drawn = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("a change right after the draw, before the paint, is drawn", async () => {
  const s = store();
  draw(s);
  s.set(1);
  await vi.advanceTimersByTimeAsync(1000);
  expect(drawn).toEqual([0, 1]);
});

it("nothing changed: nothing is drawn again", async () => {
  draw(store());
  await vi.advanceTimersByTimeAsync(1000);
  expect(drawn).toEqual([0]);
});

it("another store, or none: only the one shown is heard, and none once it's gone", async () => {
  const [a, b] = [store(), store()];
  draw(null);
  draw(a);
  draw(b);
  a.set(1);
  b.set(2);
  await vi.advanceTimersByTimeAsync(1000);
  expect(drawn).toEqual([null, 0, 0, 2]);
  render(null, root as never);
  expect([a.heard.size, b.heard.size]).toEqual([0, 0]);
});

it("takes a listener such as onAccountChange, and counts the changes it hears", async () => {
  const s = store();
  const counts: number[] = [];
  const Counts = () => (counts.push(useRedrawOn(s.subscribe)), null);
  render(h(Counts, null), root as never);
  s.set(1);
  await vi.advanceTimersByTimeAsync(1000);
  s.set(2);
  await vi.advanceTimersByTimeAsync(1000);
  expect(counts).toEqual([0, 1, 2]);
});
