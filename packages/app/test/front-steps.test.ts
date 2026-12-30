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

describe("a reload on a page's own address (#1216's run 47190686658)", () => {
  it("opening Boss Battle pushes its own address, the query kept: a same-page change, not a load (Playwright's framenavigated fires for it)", async () => {
    const { appDrawn, syncStep } = await steps();
    hist.replaceState(null, "", "/?debug&boss=gingerbread");
    syncStep({ page: "home" });
    appDrawn();
    syncStep({ page: "boss" });
    expect(path()).toBe("/boss?debug&boss=gingerbread");
    expect(entry.state).toEqual({ front: { page: "boss" }, under: { page: "home" } });
  });

  it("the reloaded page (a battle's, or a dropped file's) finds Boss Battle in its step, home under it, and adds no step", async () => {
    entry = { state: { front: { page: "boss" }, under: { page: "home" } }, url: new URL("https://hunchess.test/boss?debug") };
    const { syncStep, viewOfStep, viewOfAddress, viewUnder } = await steps();
    expect(viewOfStep()).toEqual({ page: "boss" });
    expect(viewOfAddress("/boss")).toEqual({ page: "boss" });
    expect(viewUnder()).toEqual({ page: "home" });
    const before = entry;
    syncStep({ page: "boss" });
    expect(entry).toBe(before);
  });

  it("every page's own address opens that page on a reload with no step (a link): Ladder, Settings, the Weekly Cup, the shop, Friends, a profile", async () => {
    const { viewOfAddress } = await steps();
    expect(viewOfAddress("/ladder")).toEqual({ page: "ladder" });
    expect(viewOfAddress("/settings")).toEqual({ page: "settings" });
    expect(viewOfAddress("/events/wc-2026-12-05")).toEqual({ page: "events", event: { id: "wc-2026-12-05" } });
    expect(viewOfAddress("/events/past")).toEqual({ page: "events", event: { past: true } });
    expect(viewOfAddress("/shop")).toEqual({ page: "shop" });
    expect(viewOfAddress("/friends")).toEqual({ page: "friends" });
    expect(viewOfAddress("/profile")).toEqual({ page: "profile", target: { you: true, name: "" } });
  });
});

describe("one screen back (Eric, Dec 21): an inner view's step", () => {
  it("a new page over an inner view's or a pop-up's step takes that step's place, so Back never has a dead step to take; over a page's, it pushes", async () => {
    const { syncStep } = await steps();
    const push = vi.spyOn(hist, "pushState");
    hist.replaceState({ front: { page: "home" } }, "", "/");
    syncStep({ page: "shop" });
    expect(push).toHaveBeenCalledTimes(1);
    // (A crate's page open over the Crates list: its step is the shop's with the layer's key, PageLayer.tsx's useInnerStep.)
    hist.replaceState({ ...(entry.state as object), pageLayer: true }, "", entry.url.href);
    syncStep({ page: "settings" });
    expect(push).toHaveBeenCalledTimes(1);
    expect(entry.state).toEqual({ front: { page: "settings" }, under: { page: "shop" } });
    expect(path()).toBe("/settings");
  });

  it("a page from Auto chess's side menu opens over its step, without its ?start: Back is Auto chess (Dec 30)", async () => {
    const { appDrawn, onAutoChess, syncStep } = await steps();
    appDrawn();
    hist.replaceState({ under: { page: "home" } }, "", "/autochess?nolanding&start");
    const push = vi.spyOn(hist, "pushState");
    expect(onAutoChess()).toBe(true);
    syncStep({ page: "settings" });
    expect(push).toHaveBeenCalledTimes(1);
    expect(entry.state).toEqual({ front: { page: "settings" }, under: { page: "home" } });
    expect(path()).toBe("/settings?nolanding");
    expect(onAutoChess()).toBe(false);
  });

  it("a queue, a lobby or a game takes a step over the page it began from, never that page's own (Dec 30)", async () => {
    const { gameStep } = await steps();
    const push = vi.spyOn(hist, "pushState");
    const home = { page: "home" };
    hist.replaceState({ front: home }, "", "/?nolanding");
    gameStep("/1v1?nolanding");
    expect(push).toHaveBeenCalledTimes(1);
    expect([entry.state, path()]).toEqual([{ under: home }, "/1v1?nolanding"]);
    // (Found: the game on the queue's step. A reload of it, home drawn on it first: no other step.)
    gameStep("/1v1/ABCDE?nolanding");
    hist.replaceState({ under: home, front: home }, "", "/1v1/ABCDE?nolanding");
    gameStep("/1v1/ABCDE?nolanding");
    expect(push).toHaveBeenCalledTimes(1);
    expect([entry.state, path()]).toEqual([{ under: home }, "/1v1/ABCDE?nolanding"]);
    // (Opened by its own link: home goes under it.)
    hist.replaceState({ front: home }, "", "/1v1");
    gameStep("/1v1");
    expect(push).toHaveBeenCalledTimes(2);
    // (Through a party's link: home under it at its own address.)
    const replace = vi.spyOn(hist, "replaceState");
    hist.replaceState({ front: home }, "", "/squads/party/ABCDE");
    gameStep("/squads/FGHJK");
    expect(replace).toHaveBeenCalledWith({ front: home }, "", "/");
    expect([entry.state, path()]).toEqual([{ under: home }, "/squads/FGHJK"]);
    // (The town's step was pushed over a page: in place. Back having taken it: a step again.)
    hist.replaceState({ townStep: true }, "", "/town");
    gameStep("/1v1/ABCDE");
    expect(push).toHaveBeenCalledTimes(3);
    expect(entry.state).toEqual({ under: home });
    gameStep("/1v1/ABCDE", true);
    expect(push).toHaveBeenCalledTimes(4);
    // (A battle at Boss Battle's own address: over that page, once, a reload's too.)
    const boss = { page: "boss" };
    hist.replaceState({ front: boss, under: home }, "", "/boss");
    gameStep("/boss");
    expect(push).toHaveBeenCalledTimes(5);
    expect(entry.state).toEqual({ under: boss });
    hist.replaceState({ under: boss, front: boss }, "", "/boss");
    gameStep("/boss");
    expect(push).toHaveBeenCalledTimes(5);
    expect(entry.state).toEqual({ under: boss });
  });

  it("a game on screen always has home or its page under it, however it came (Dec 30)", async () => {
    const { holdStep } = await steps();
    const push = vi.spyOn(hist, "pushState");
    // (Reopened in a new tab: its waiting page was drawn first, no page of ours before it.)
    hist.replaceState(null, "", "/1v1/ABCDE?nolanding");
    const replace = vi.spyOn(hist, "replaceState");
    holdStep();
    expect(replace).toHaveBeenCalledWith({ front: { page: "home" } }, "", "/?nolanding");
    expect([entry.state, path()]).toEqual([{ under: { page: "home" } }, "/1v1/ABCDE?nolanding"]);
    // (Asked after every drawing: once is enough. A window's own step, and the town's, are let be.)
    holdStep();
    for (const state of [{ under: { page: "home" }, pageLayer: true }, { townStep: true }]) {
      hist.replaceState(state, "", "/");
      holdStep();
      expect(entry.state).toEqual(state);
    }
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("tells Forward from Back by how deep each step is, whoever wrote it (Dec 30)", async () => {
    const all: { state: unknown }[] = [{ state: null }];
    let at = 0;
    vi.stubGlobal("history", {
      get state() {
        return all[at]!.state;
      },
      replaceState: (state: unknown) => void (all[at] = { state }),
      pushState: (state: unknown) => void all.splice(++at, all.length, { state }),
    });
    const { countSteps, stepTaken } = await steps();
    countSteps();
    history.pushState({ townStep: true }, "");
    history.pushState(null, "");
    history.replaceState({ pageLayer: true }, "");
    const go = (by: number) => ((at += by), stepTaken());
    expect([go(-1), go(-1), go(1), go(1), go(-2), go(2)]).toEqual([false, false, true, true, false, true]);
    // (A step's own words are kept.)
    expect(history.state).toMatchObject({ pageLayer: true });
  });
});
