import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Which open window Escape (`useEscape`) and Back (`useBackStep`) close, whatever order they opened and closed in (Dec 24). */

// A window here is its hooks, run once: `shut` is its cleanup, as when it leaves the screen.
let cleanups: (() => void)[] = [];
vi.mock("preact/hooks", async (real) => ({
  ...(await real<object>()),
  useRef: (v: unknown) => ({ current: v }),
  useLayoutEffect: (f: () => void | (() => void)) => void cleanups.push(f() ?? (() => {})),
}));

let keys: ((e: unknown) => void)[] = [];
let steps: { state: unknown }[] = [];
let at = 0;
/** The pops on their way: a browser's `history.back()` is heard later. */
let going = 0;
beforeEach(() => {
  vi.resetModules();
  cleanups = [];
  keys = [];
  steps = [{ state: null }];
  at = going = 0;
  vi.stubGlobal("addEventListener", (_: string, f: (e: unknown) => void) => void keys.push(f));
  vi.stubGlobal("removeEventListener", (_: string, f: (e: unknown) => void) => void keys.splice(keys.indexOf(f), 1));
  vi.stubGlobal("location", { href: "https://hunchess.test/" });
  vi.stubGlobal("history", {
    get state() {
      return steps[at]!.state;
    },
    pushState: (state: unknown) => void (steps = [...steps.slice(0, ++at), { state }]),
    back: () => void going++,
  });
});
afterEach(() => vi.unstubAllGlobals());

/** Opens a window with `hook`; its close says so in `closed` and takes it off the screen, as a real one's does. */
function open(name: string, hook: (close: () => void) => void, closed: string[]) {
  let up = true;
  const n = cleanups.length;
  const shut = () => {
    if (!up) return;
    up = false;
    cleanups[n]!();
  };
  hook(() => (closed.push(name), shut()));
  return shut;
}

function escape() {
  let stopped = false;
  for (const f of [...keys]) if (!stopped) f({ key: "Escape", stopImmediatePropagation: () => (stopped = true) });
}

it("Escape closes the window opened last, one at a time", async () => {
  const { useEscape } = await import("../src/hooks.ts");
  const closed: string[] = [];
  for (const name of ["under", "middle", "top"]) open(name, useEscape, closed);
  escape();
  expect(closed).toEqual(["top"]);
  escape();
  escape();
  escape();
  expect(closed).toEqual(["top", "middle", "under"]);
});

it("a window that closes under another leaves Escape to the one still open", async () => {
  const { useEscape } = await import("../src/hooks.ts");
  const closed: string[] = [];
  const under = open("under", useEscape, closed);
  open("top", useEscape, closed);
  under();
  escape();
  expect(closed).toEqual(["top"]);
});

/** The back gesture, or the app's own `history.back()` arriving: true when a window took it. */
const pop = (layerTakesPop: () => boolean) => (at--, layerTakesPop());
/** The app's own pops land. */
function settle(layerTakesPop: () => boolean) {
  for (; going; going--) expect(pop(layerTakesPop)).toBe(true);
}

it("Back closes the window on top, and each window takes one step", async () => {
  const { useBackStep, layerTakesPop } = await import("../src/back-steps.ts");
  const closed: string[] = [];
  open("under", useBackStep, closed);
  open("top", useBackStep, closed);
  expect(pop(layerTakesPop)).toBe(true);
  settle(layerTakesPop);
  expect([closed, at]).toEqual([["top"], 1]);
  expect(pop(layerTakesPop)).toBe(true);
  settle(layerTakesPop);
  expect([closed, at]).toEqual([["top", "under"], 0]);
});

it("windows closed out of order leave nothing behind: the next Back is the page's", async () => {
  const { useBackStep, layerTakesPop } = await import("../src/back-steps.ts");
  const closed: string[] = [];
  steps = [{ state: null }, { state: null }];
  at = 1;
  const under = open("under", useBackStep, closed);
  const top = open("top", useBackStep, closed);
  under();
  settle(layerTakesPop);
  top();
  settle(layerTakesPop);
  expect(at).toBe(1);
  expect(pop(layerTakesPop)).toBe(false);
  expect(closed).toEqual([]);
});

it("a window opened as another closes (a menu's Report) waits for its step to land, then takes one: Back closes it, and the page stays (Dec 30)", async () => {
  const { useBackStep, layerTakesPop } = await import("../src/back-steps.ts");
  const closed: string[] = [];
  steps = [{ state: null }, { state: null }];
  at = 1;
  const menu = open("menu", useBackStep, closed);
  menu();
  open("report", useBackStep, closed);
  // (Nothing pushed yet: the page's two entries and the menu's. A browser goes back from where it was asked, and took both.)
  expect(steps.length).toBe(3);
  settle(layerTakesPop);
  expect(at).toBe(2);
  expect(pop(layerTakesPop)).toBe(true);
  settle(layerTakesPop);
  expect([closed, at]).toEqual([["report"], 1]);
  expect(pop(layerTakesPop)).toBe(false);
});
