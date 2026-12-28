import { afterEach, describe, expect, it, vi } from "vitest";

/** A tab: its session storage (or none) and how often the page was loaded again. */
function tab(noStorage = false, path = "/town") {
  const m = new Map<string, string>();
  const fail = () => {
    throw new Error("no storage");
  };
  vi.stubGlobal(
    "sessionStorage",
    noStorage ? { getItem: fail, setItem: fail, removeItem: fail } : { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) },
  );
  const reloads = { n: 0, storage: m };
  vi.stubGlobal("location", { pathname: path, reload: () => void reloads.n++ });
  return reloads;
}
const stale = async () => {
  vi.resetModules();
  return import("../src/stale.ts");
};

afterEach(() => vi.unstubAllGlobals());

describe("a chunk gone after a deploy (the town square opened on an old page)", () => {
  it("loads the page again, once: a second miss on the same load waits for it", async () => {
    const reloads = tab();
    const { reloadForStaleChunk } = await stale();
    expect(reloadForStaleChunk(1_000_000)).toBe(true);
    expect(reloadForStaleChunk(1_000_001)).toBe(true);
    expect(reloads.n).toBe(1);
  });

  it("not again within a minute (after the reload, a chunk still missing is reported), and again after it", async () => {
    const reloads = tab();
    expect((await stale()).reloadForStaleChunk(1_000_000)).toBe(true);
    // (The page loaded again: a fresh module, the same tab's storage.)
    expect((await stale()).reloadForStaleChunk(1_030_000)).toBe(false);
    expect((await stale()).reloadForStaleChunk(1_061_000)).toBe(true);
    expect(reloads.n).toBe(2);
  });

  it("never without storage to remember that it tried (no loop)", async () => {
    const reloads = tab(true);
    expect((await stale()).reloadForStaleChunk(1_000_000)).toBe(false);
    expect(reloads.n).toBe(0);
  });
});

describe("a file asked for by another address that fails too (afresh)", () => {
  /** A page of build "b1", its server on the same one, in a place it comes back to. */
  const page = async () => {
    const reloads = tab();
    vi.stubGlobal("__APP_VERSION__", "b1");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ version: "b1", champions: { ninja: "/assets/not-there.js" } })));
    const s = await stale();
    s.setPlace(() => ({ raid: true }));
    const ask = async (how?: { again?: boolean; quiet?: boolean }) => {
      expect(await s.afresh((n) => n.champions?.ninja, how)).toBeNull();
      await new Promise((ok) => setTimeout(ok, 20));
      return reloads.n;
    };
    return { reloads, s, ask };
  };
  it("counts as a failed chunk: the second on the same build loads the page again", async () => {
    const { ask } = await page();
    expect(await ask()).toBe(0);
    expect(await ask()).toBe(1);
  });
  it("quiet: never loads the page again, and a file dropped once later doesn't either", async () => {
    const { s, ask } = await page();
    for (const again of [false, true, true]) expect(await ask({ again, quiet: true })).toBe(0);
    expect(await s.chunkFailed(new Error("dropped once"), async () => "same")).toBe(false);
  });
});

describe("the reload keeps your place (Nov 15: back in the town at its center, the challenge gone)", () => {
  const place = { town: { stand: { c: 12, r: 30, facing: -1, view: 0 }, open: { home: "pig", challenge: true } } };

  it("what the screen says as the page loads again comes back on the next load, once, then is gone from storage", async () => {
    const reloads = tab();
    const first = await stale();
    first.setPlace(() => place);
    expect(first.reloadForStaleChunk(1_000_000)).toBe(true);
    const next = await stale();
    expect(reloads.storage.has("brc.stalePlace"), "read as the page loads, and let go").toBe(false);
    expect(next.takePlace("raid"), "another screen's key: not taken").toBeNull();
    expect(next.takePlace("town")).toEqual(place.town);
    expect(next.takePlace("town"), "once only").toBeNull();
    // (And a later load of the same tab doesn't bring it back.)
    expect((await stale()).takePlace("town")).toBeNull();
  });

  it("a solo start on its way in comes back before the screen's place, and is kept only while there is one (Dec 23)", async () => {
    tab();
    const solo = { solo: { mode: "crowd", fill: true, botLevel: 1500 } };
    let start: typeof solo | null = solo;
    const a = await stale();
    a.setPlace(() => place);
    a.setStart(() => start);
    a.reloadOnTap();
    const next = await stale();
    expect(next.takePlace("town")).toBeNull();
    expect(next.takePlace("solo")).toEqual(solo.solo);
    // (Its battle on the board: the screen's own place again.)
    start = null;
    tab();
    const b = await stale();
    b.setPlace(() => place);
    b.setStart(() => start);
    b.reloadOnTap();
    expect((await stale()).takePlace("town")).toEqual(place.town);
  });

  it("a solo start alone never makes the page load again by itself, however often a file fails", async () => {
    const reloads = tab();
    const a = await stale();
    a.setStart(() => ({ solo: {} }));
    for (let i = 0; i < 3; i++) expect(await a.chunkFailed(new Error("x"), async () => "same")).toBe(false);
    expect(reloads.n).toBe(0);
  });

  it("only at the address it was kept at, and nothing when no screen says (setPlace(null)) or the reload doesn't happen", async () => {
    tab();
    const a = await stale();
    a.setPlace(() => place);
    a.reloadForStaleChunk(1_000_000);
    expect((await stale()).takePlace("town", "/")).toBeNull();

    tab();
    const b = await stale();
    b.setPlace(() => place);
    b.setPlace(null);
    b.reloadForStaleChunk(1_000_000);
    expect((await stale()).takePlace("town")).toBeNull();

    // (A screen's place dropped as it goes: only its own, never one another screen has set since.)
    tab();
    const d = await stale();
    const raid = () => ({ raid: true });
    d.setPlace(raid);
    d.setPlace(() => place);
    d.dropPlace(raid);
    d.reloadForStaleChunk(1_000_000);
    expect((await stale()).takePlace("town")).toEqual(place.town);
    tab();
    const e = await stale();
    e.setPlace(raid);
    e.dropPlace(raid);
    e.reloadForStaleChunk(1_000_000);
    expect((await stale()).takePlace("raid")).toBeNull();

    // (Within the minute: no reload, so nothing kept: no loop of reloads reopening the same room.)
    tab();
    (await stale()).reloadForStaleChunk(1_000_000);
    const c = await stale();
    c.setPlace(() => place);
    expect(c.reloadForStaleChunk(1_010_000)).toBe(false);
    expect((await stale()).takePlace("town")).toBeNull();
  });

  it("without storage: no place, no throw", async () => {
    tab(true);
    const s = await stale();
    s.setPlace(() => place);
    expect(s.takePlace("town")).toBeNull();
  });
});

describe("a chunk gone while the page loads again: nothing goes on to use it (Nov 15: reading 'loadIntro' of undefined)", () => {
  it("chunk() passes a module on, and, a deploy landed, holds an import that gave nothing (Vite's, once stale.ts took over) forever, never rejecting", async () => {
    const reloads = tab();
    const { chunk, chunkFailed } = await stale();
    expect(await chunk(Promise.resolve({ loadIntro: 1 }))).toEqual({ loadIntro: 1 });
    // (Vite's event, as watchStaleChunks hears it: the server runs another build.)
    expect(await chunkFailed(new Error("gone"), async () => "another")).toBe(true);
    expect(reloads.n).toBe(1);
    const used = vi.fn();
    const failed = vi.fn();
    void chunk(Promise.resolve(undefined as unknown as { loadIntro: number }))
      .then((m) => used(m.loadIntro))
      .catch(failed);
    await new Promise((ok) => setTimeout(ok, 20));
    expect(used).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
    // (A real failure, not taken over by stale.ts, still fails as before.)
    await expect(chunk(Promise.reject(new Error("offline")))).rejects.toThrow("offline");
  });
});

describe("a file that failed with no deploy (a dropped connection; main's run 45559755980, Nov 25): no reload, the load just fails", () => {
  it("the same build on the server: the page stays (Boss Battle stays Boss Battle), and the import fails with its own error, to be tried again", async () => {
    const reloads = tab(false, "/");
    const { chunk, chunkFailed } = await stale();
    const err = new Error("Failed to fetch dynamically imported module: /assets/openings-x.js");
    const asked = chunkFailed(err, async () => "same");
    await expect(chunk(Promise.resolve(undefined as unknown as { default: unknown }))).rejects.toBe(err);
    expect(await asked).toBe(false);
    expect(reloads.n).toBe(0);
    // (And the next failure asks again: a deploy since then still reloads.)
    expect(await chunkFailed(err, async () => "another")).toBe(true);
    expect(reloads.n).toBe(1);
  });

  it("no answer from the server (offline): never a reload, however often it fails (the caller says \"Check your connection\")", async () => {
    const reloads = tab(false, "/");
    const { chunkFailed } = await stale();
    for (let i = 0; i < 3; i++) expect(await chunkFailed(i, async () => null)).toBe(false);
    expect(reloads.n).toBe(0);
  });

  it("a second failure on the same build (older Chromium keeps a failed import: #942, Nov 25): the page loads again, keeping Boss Battle", async () => {
    const reloads = tab(false, "/");
    const { chunk, chunkFailed, setPlace } = await stale();
    setPlace(() => ({ raid: true }));
    expect(await chunkFailed(1, async () => "same")).toBe(false);
    expect(reloads.n, "one failure: tried again, no reload").toBe(0);
    expect(await chunkFailed(2, async () => "same")).toBe(true);
    expect(reloads.n).toBe(1);
    // (The import that failed waits for the page, never rejecting into "Couldn't load the game.")
    const failed = vi.fn();
    void chunk(Promise.resolve(undefined as unknown as { default: unknown })).catch(failed);
    await new Promise((ok) => setTimeout(ok, 20));
    expect(failed).not.toHaveBeenCalled();
    expect((await stale()).takePlace("raid")).toBe(true);
  });

  it("a second failure on the same build on a screen with no place (on the way into a match from home, Dec 3): no reload; the screen says so", async () => {
    const reloads = tab(false, "/");
    const { chunkFailed } = await stale();
    expect(await chunkFailed(1, async () => "same")).toBe(false);
    expect(await chunkFailed(2, async () => "same")).toBe(false);
    expect(reloads.n).toBe(0);
  });

  it("the player's Try again (reloadOnTap) loads the page again at once, keeping its place, even within the minute", async () => {
    const reloads = tab(false, "/");
    reloads.storage.set("brc.staleReloadAt", String(Date.now()));
    const { reloadForStaleChunk, reloadOnTap, setPlace } = await stale();
    expect(reloadForStaleChunk(), "on its own: not again within the minute").toBe(false);
    setPlace(() => ({ raid: true }));
    reloadOnTap();
    expect(reloads.n).toBe(1);
    expect((await stale()).takePlace("raid")).toBe(true);
  });

  it("failures together ask the server once", async () => {
    tab();
    const { chunkFailed } = await stale();
    const landed = vi.fn(async () => "same" as const);
    await Promise.all([chunkFailed(1, landed), chunkFailed(2, landed), chunkFailed(3, landed)]);
    expect(landed).toHaveBeenCalledTimes(1);
  });

  it("serverBuild: another build in /version.json, \"another\"; this one, \"same\"; no answer, an error page or a page without a build (dev), null", async () => {
    const { serverBuild } = await stale();
    const answer = (r: (() => Promise<Response>) | null) => {
      const f = vi.fn(r ?? (() => Promise.reject(new TypeError("Failed to fetch"))));
      vi.stubGlobal("fetch", f);
      return f;
    };
    const json = (v: unknown) => () => Promise.resolve(new Response(JSON.stringify(v), { status: 200 }));
    answer(json({ version: "bbbbbbbbbbbb", commit: "b" }));
    expect(await serverBuild("aaaaaaaaaaaa", 100)).toBe("another");
    answer(json({ version: "aaaaaaaaaaaa" }));
    expect(await serverBuild("aaaaaaaaaaaa", 100)).toBe("same");
    answer(null);
    expect(await serverBuild("aaaaaaaaaaaa", 100)).toBeNull();
    answer(() => Promise.resolve(new Response("x", { status: 500 })));
    expect(await serverBuild("aaaaaaaaaaaa", 100)).toBeNull();
    answer(json({}));
    expect(await serverBuild("aaaaaaaaaaaa", 100)).toBeNull();
    const f = answer(json({ version: "bbbbbbbbbbbb" }));
    expect(await serverBuild("dev", 100)).toBeNull();
    expect(f).not.toHaveBeenCalled();
    // (The page's own build is the one vite.config.ts writes: "dev" here, under the unit tests.)
    expect(await serverBuild(undefined, 100)).toBeNull();
  });
});

describe("Resume's tap, carried across that reload (solo-kept.ts noteResuming; main's run 45088115360, Nov 23)", () => {
  const kept = async () => {
    vi.resetModules();
    return import("../src/solo-kept.ts");
  };
  it("the page loaded mid-resume takes it once, for that game alone, within the minute", async () => {
    tab();
    (await kept()).noteResuming("g1", 1_000_000);
    const next = await kept();
    expect(next.takeCarriedResume("g2", 1_001_000)).toBe(false);
    expect(next.takeCarriedResume("g1", 1_001_000)).toBe(true);
    expect(next.takeCarriedResume("g1", 1_001_000)).toBe(false);
    // (Gone from storage as it was read: the page after this one shows the card.)
    expect((await kept()).takeCarriedResume("g1", 1_002_000)).toBe(false);
  });
  it("not once the resume is in, nor after the minute, nor without storage", async () => {
    tab();
    const k = await kept();
    k.noteResuming("g1", 1_000_000);
    k.noteResuming(null);
    expect((await kept()).takeCarriedResume("g1", 1_001_000)).toBe(false);
    (await kept()).noteResuming("g1", 1_000_000);
    expect((await kept()).takeCarriedResume("g1", 1_000_000 + 60_001)).toBe(false);
    tab(true);
    (await kept()).noteResuming("g1", 1_000_000);
    expect((await kept()).takeCarriedResume("g1", 1_001_000)).toBe(false);
  });
});

describe("a part asked for ahead of time that didn't load", () => {
  it("is asked for once more at once, so Safari lets the failed one go and the next page load can have it; a file that isn't one isn't", async () => {
    tab();
    class Link {
      constructor(
        readonly rel: string,
        readonly href: string,
      ) {}
    }
    const heard: ((e: unknown) => void)[] = [];
    const fetched = vi.fn(() => Promise.reject(new TypeError("Load failed")));
    vi.stubGlobal("HTMLLinkElement", Link);
    vi.stubGlobal("addEventListener", (type: string, f: (e: unknown) => void) => type === "error" && heard.push(f));
    vi.stubGlobal("fetch", fetched);
    (await stale()).watchStaleChunks();
    const fail = (target: unknown) => heard.forEach((f) => f({ target }));
    fail(new Link("icon", "https://x.test/icons/icon.svg"));
    fail({ rel: "modulepreload", href: "https://x.test/assets/a.js" });
    expect(fetched).not.toHaveBeenCalled();
    fail(new Link("modulepreload", "https://x.test/assets/Colosseum-abc.js"));
    expect(fetched.mock.calls).toEqual([["https://x.test/assets/Colosseum-abc.js", { cache: "reload" }]]);
  });
});
