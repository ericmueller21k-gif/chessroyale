import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A page's address after a game (#1216: the Weekly Cup's "Back to the event" stayed at "/"): one history entry, as a browser keeps it. */
let entry: { state: unknown; url: URL };
const loc = {
  get pathname() {
    return entry.url.pathname;
  },
  get search() {
    return entry.url.search;
  },
  get hash() {
    return entry.url.hash;
  },
  get href() {
    return entry.url.href;
  },
};
const hist = {
  get state() {
    return entry.state;
  },
  replaceState(state: unknown, _t: string, url?: string) {
    entry = { state, url: new URL(url ?? entry.url.href, entry.url) };
  },
  pushState(state: unknown, t: string, url?: string) {
    hist.replaceState(state, t, url);
  },
};

beforeEach(() => {
  vi.resetModules();
  entry = { state: null, url: new URL("https://hunchess.test/") };
  vi.stubGlobal("location", loc);
  vi.stubGlobal("history", hist);
});
afterEach(() => vi.unstubAllGlobals());

const steps = () => import("../src/front-steps.ts");
const path = () => entry.url.pathname + entry.url.search;

describe("a page on a step with no page (front-steps.ts, syncStep)", () => {
  it("after a game (its address '/'), the event's page takes its own address; the query stays", async () => {
    const { appDrawn, syncStep } = await steps();
    appDrawn();
    // (leaveDuel: the game's step, its address home's.)
    hist.replaceState(null, "", "/?nolanding&debug");
    syncStep({ page: "events", event: { id: "wc-2026-12-05" } });
    expect(path()).toBe("/events/wc-2026-12-05?nolanding&debug");
    expect((entry.state as { front: unknown }).front).toEqual({ page: "events", event: { id: "wc-2026-12-05" } });
  });

  it("the side menu out of a game: the ladder's own address, from the game's /1v1/CODE too", async () => {
    const { appDrawn, syncStep } = await steps();
    appDrawn();
    hist.replaceState(null, "", "/1v1/ABCDE");
    syncStep({ page: "ladder" });
    expect(path()).toBe("/ladder");
  });

  it("a link's address on the first draw stays as it is (?mode=raid opens Boss Battle at '/'); home after a game keeps '/'", async () => {
    const { appDrawn, syncStep } = await steps();
    hist.replaceState(null, "", "/?mode=raid");
    syncStep({ page: "boss", full: true });
    expect(path()).toBe("/?mode=raid");
    appDrawn();
    hist.replaceState(null, "", "/?debug");
    syncStep({ page: "home" });
    expect(path()).toBe("/?debug");
  });
});
