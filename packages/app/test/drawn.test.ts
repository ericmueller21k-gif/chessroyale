import { afterEach, beforeEach, expect, test, vi } from "vitest";

// What's been drawn, let go once it's old (drawn.ts; Dec 24): every boss met in one evening kept his drawn frames for good.
type Drawn = typeof import("../src/characters/drawn.ts");
let d: Drawn;
beforeEach(async () => {
  vi.resetModules();
  d = await import("../src/characters/drawn.ts");
});
afterEach(() => void vi.unstubAllGlobals());

/** Draws `id`'s one frame if it isn't kept: whether it had to. */
const store = () => {
  const of = d.drawings<object, string>();
  const frames = new Map<string, object>();
  return (id: string): boolean => {
    const f = frames.get(id) ?? frames.set(id, {}).get(id)!;
    const own = of(id);
    if (own.has(f)) return false;
    own.set(f, id);
    return true;
  };
};
const meet = (draw: (id: string) => boolean, id: string) => (d.bossUp(id), draw(id));

test("a boss's drawings go once four others have come up, and he's drawn again when he's back", () => {
  const draw = store();
  expect(meet(draw, "a")).toBe(true);
  for (const id of ["b", "c", "d"]) meet(draw, id);
  expect(meet(draw, "a"), "three others: still kept").toBe(false);
  for (const id of ["e", "f", "g", "h"]) meet(draw, id);
  expect(meet(draw, "a"), "four others: gone").toBe(true);
});

test("the same few bosses again and again are never drawn twice, nor is what's drawn all the time", () => {
  const draw = store();
  for (const id of ["a", "b", "c"]) meet(draw, id);
  for (let i = 0; i < 30; i++) for (const id of ["a", "b", "c"]) expect(meet(draw, id)).toBe(false);
  draw("yours");
  for (const id of "defghijklm") (meet(draw, id), expect(draw("yours")).toBe(false));
});

test("what a battle draws ahead is drawn ahead again once it may have gone", () => {
  const draw = store();
  const battle = (id: string) => (d.bossUp(id), d.drawAhead(id) && draw(id));
  expect(battle("a")).toBe(true);
  expect(battle("a"), "once while it's kept").toBe(false);
  for (const id of ["b", "c", "d", "e"]) battle(id);
  expect(battle("a")).toBe(true);
});

test("the sound worker keeps no copy of a sound it has sent", async () => {
  const scope = { postMessage: vi.fn(), onmessage: null as ((e: { data: unknown }) => void) | null };
  vi.stubGlobal("self", scope);
  await import("../src/sound-worker.ts");
  const { soundCache } = await import("../src/characters/synth.ts");
  scope.onmessage!({ data: { sound: ["ginger", "crunch"], rate: 8000 } });
  expect(scope.postMessage.mock.calls[0]![0].data.length).toBeGreaterThan(100);
  expect(soundCache("ginger").size).toBe(0);
});
