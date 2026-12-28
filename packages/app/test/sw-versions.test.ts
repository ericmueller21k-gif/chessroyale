import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BAKED_NAME, TOWN_FILE_PATH } from "../src/town/manifest.ts";

/**
 * The service worker's caches across a deploy (sw-template.js, Nov 15): a tab left open on an older version keeps that version's files
 * until it loads again, and a version no open tab runs goes. The real template, run against a pretend browser.
 */
const ORIGIN = "https://hunchess.com";
/** What a cache keeps a file by: its path and its query (a request with another query is another file, as in a browser). */
const pathOf = (req: string | { url: string }) => {
  const u = new URL(typeof req === "string" ? req : req.url, ORIGIN);
  return u.pathname + u.search;
};

class FakeCache {
  readonly files = new Map<string, Response>();
  async match(req: string | { url: string }) {
    return this.files.get(pathOf(req))?.clone();
  }
  async put(req: string | { url: string }, res: Response) {
    this.files.set(pathOf(req), res);
  }
  async keys() {
    return [...this.files.keys()].map((p) => ({ url: ORIGIN + p }));
  }
  async delete(req: string | { url: string }) {
    return this.files.delete(pathOf(req));
  }
}
class FakeCaches {
  readonly named = new Map<string, FakeCache>();
  async open(name: string) {
    if (!this.named.has(name)) this.named.set(name, new FakeCache());
    return this.named.get(name)!;
  }
  async keys() {
    return [...this.named.keys()];
  }
  async delete(name: string) {
    return this.named.delete(name);
  }
  async match(req: string | { url: string }) {
    for (const c of this.named.values()) {
      const r = await c.match(req);
      if (r) return r;
    }
    return undefined;
  }
}

const V = (c: string) => `brc-${c.repeat(12)}`;
/** A tab: the entry script it says it runs, or `null`, one that never answers (asleep, or from before tabs were asked). */
const tab = (entry: string | null) => ({
  postMessage: (msg: { type: string }, ports: MessagePort[]) => {
    if (msg.type === "brc-entry?" && entry !== null) ports[0]!.postMessage(entry);
  },
});

/**
 * The worker of version `current`, with `caches` as the device has them and `tabs` open; the network has nothing (`net`, else 404; an
 * Error: no answer at all, the fetch fails as it does offline).
 */
function worker(current: string, store: FakeCaches, tabs: ReturnType<typeof tab>[], net: (path: string) => Response | Error | null | Promise<Response> = () => null, townFiles: string[] = [], files: string[] = []) {
  const code = readFileSync(new URL("../sw-template.js", import.meta.url), "utf8")
    .replace("__VERSION__", current)
    .replace("__FILES__", JSON.stringify(files))
    .replace("__HASHES__", "{}")
    .replace("__MUSIC_HASHES__", JSON.stringify({ "/music/kept.mp3": "aaaaaaaaaaaa", "/music/themes.json": "cccccccccccc" }))
    .replace("__TOWN_FILES__", JSON.stringify(townFiles))
    // (As the build fills it in: vite.config.ts.)
    .replace("__TOWN_FILE_PATH__", String(TOWN_FILE_PATH))
    .replace("__MAIA__", "brc-maia-new")
    .replace("__KEEP_VERSIONS__", "3")
    // (The page's wait for the network: 30 ms here, not 3 s.)
    .replace("__PAGE_WAIT_MS__", "30")
    // (A tab that doesn't answer is given up on in 20 ms here, not 1.5 s.)
    .replace("const ASK_MS = 1500;", "const ASK_MS = 20;");
  const on = new Map<string, (e: unknown) => void>();
  const self = {
    addEventListener: (type: string, fn: (e: unknown) => void) => on.set(type, fn),
    skipWaiting: () => Promise.resolve(),
    clients: { matchAll: async () => tabs, claim: async () => {} },
  };
  const fetched: string[] = [];
  const fetch = async (req: string | { url: string }) => {
    const p = pathOf(req);
    fetched.push(p);
    const answer = await net(p);
    if (answer instanceof Error) throw answer;
    return answer ?? new Response("", { status: 404 });
  };
  new Function("self", "caches", "location", "fetch", code)(self, store, { origin: ORIGIN }, fetch);
  /** Runs an event to its end (its waitUntil), returning what it answered (respondWith), if anything. */
  const fire = async (type: string, fields: object) => {
    let wait: Promise<unknown> = Promise.resolve();
    let answer: Promise<Response> | null = null;
    on.get(type)!({ ...fields, waitUntil: (p: Promise<unknown>) => void (wait = p), respondWith: (p: Promise<Response>) => void (answer = p) });
    await wait;
    return answer ? await answer : null;
  };
  return {
    fetched,
    install: (fields: object = {}) => fire("install", fields),
    activate: () => fire("activate", {}),
    loaded: () => fire("message", { data: { type: "brc-loaded" } }),
    get: (path: string) => fire("fetch", { request: { method: "GET", mode: "no-cors", url: ORIGIN + path } }),
    /** A page opened (a navigation: a link, a reload, the installed app's start). */
    open: (path: string) => fire("fetch", { request: { method: "GET", mode: "navigate", url: ORIGIN + path } }),
  };
}

/** The device after some deploys: each version's cache with its entry script and a room's chunk (only its own), and one engine file (one name). */
async function device(versions: string[]) {
  const store = new FakeCaches();
  for (const v of versions) {
    const c = await store.open(v);
    await c.put(`/assets/index-${v}.js`, new Response(`entry ${v}`));
    await c.put(`/assets/ShopRoom-${v}.js`, new Response(`room ${v}`));
    await c.put("/engine/stockfish.js", new Response(`engine ${v}`));
  }
  const music = await store.open("brc-music");
  await music.put("/music/kept.mp3", new Response("kept", { headers: { "x-brc-hash": "aaaaaaaaaaaa" } }));
  await music.put("/music/gone.mp3", new Response("gone", { headers: { "x-brc-hash": "bbbbbbbbbbbb" } }));
  await store.open("brc-maia-old");
  await store.open("brc-maia-new");
  return store;
}
const entry = (v: string) => `/assets/index-${v}.js`;

afterEach(() => vi.restoreAllMocks());

describe("a deploy while a tab is open: the new worker takes over", () => {
  it("keeps the version an open tab runs, and lets go of one no tab runs (all tabs answered: no extra kept)", async () => {
    const [a, b, c] = [V("a"), V("b"), V("c")];
    const store = await device([a, b, c]);
    await worker(c, store, [tab(entry(b)), tab(entry(c))]).activate();
    expect(await store.keys()).toEqual([b, c, "brc-music", "brc-maia-new"]);
    // (The music this version doesn't have goes, as before.)
    expect([...store.named.get("brc-music")!.files.keys()]).toEqual(["/music/kept.mp3"]);
  });

  it("the old tab's room opens from its own version's files (gone from the server), without the network", async () => {
    const [b, c] = [V("b"), V("c")];
    const store = await device([b, c]);
    const sw = worker(c, store, [tab(entry(b))]);
    await sw.activate();
    expect(await (await sw.get(`/assets/ShopRoom-${b}.js`))!.text()).toBe(`room ${b}`);
    expect(sw.fetched).toEqual([]);
  });

  it("a file with one name in every version (not under /assets/) comes from this version, never an older copy", async () => {
    const [b, c] = [V("b"), V("c")];
    const store = await device([b, c]);
    const sw = worker(c, store, [tab(entry(b))]);
    await sw.activate();
    expect(await (await sw.get("/engine/stockfish.js"))!.text()).toBe(`engine ${c}`);
  });

  it("a tab that doesn't answer (asleep in the background, or from before tabs were asked): the newest 3 versions stay", async () => {
    const [a, b, c, d] = [V("a"), V("b"), V("c"), V("d")];
    const store = await device([a, b, c, d]);
    await worker(d, store, [tab(null), tab(entry(d))]).activate();
    expect(await store.keys()).toEqual([b, c, d, "brc-music", "brc-maia-new"]);
  });

  it("a tab on a version older than the newest 3 keeps it while it answers", async () => {
    const [a, b, c, d] = [V("a"), V("b"), V("c"), V("d")];
    const store = await device([a, b, c, d]);
    await worker(d, store, [tab(entry(a)), tab(null)]).activate();
    expect(await store.keys()).toEqual([a, b, c, d, "brc-music", "brc-maia-new"]);
  });

  it("once the old tab loads again (a page's brc-loaded, the old tab gone), its version goes", async () => {
    const [b, c] = [V("b"), V("c")];
    const store = await device([b, c]);
    const tabs = [tab(entry(b))];
    const sw = worker(c, store, tabs);
    await sw.activate();
    expect(await store.keys()).toContain(b);
    tabs.splice(0, 1, tab(entry(c)));
    await sw.loaded();
    expect(await store.keys()).toEqual([c, "brc-music", "brc-maia-new"]);
  });

  it("a file the server no longer has and answers with the app's page: passed on, never kept as that file", async () => {
    const c = V("c");
    const store = await device([c]);
    const page = () => new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    const sw = worker(c, store, [], (p) => (p.startsWith("/assets/") ? page() : null));
    expect((await sw.get("/assets/Gone-x.js"))!.headers.get("content-type")).toContain("text/html");
    await new Promise((ok) => setTimeout(ok, 0));
    expect(await store.match("/assets/Gone-x.js")).toBeUndefined();
  });
});

describe("the Maia box and the music (audit pass 3, item 30: a page kept in their caches stayed on the device for good)", () => {
  const page = () => new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  const MAIA_FILE = "/engine/maia/maia.wasm";
  const SONG = "/music/kept.mp3";

  it("the app's page sent for one (a deploy caught half way, the site's gate): passed on, never kept; the next ask fetches it again and keeps the file", async () => {
    const c = V("c");
    const store = await device([c]);
    await store.named.get("brc-music")!.delete(SONG);
    let paged = true;
    const sw = worker(c, store, [], (p) => (paged ? page() : new Response(`file ${p}`, { headers: { "content-type": "application/octet-stream" } })));
    for (const path of [MAIA_FILE, SONG]) expect((await sw.get(path))!.headers.get("content-type")).toContain("text/html");
    await new Promise((ok) => setTimeout(ok, 0));
    expect(await store.named.get("brc-maia-new")!.match(MAIA_FILE)).toBeUndefined();
    expect(await store.named.get("brc-music")!.match(SONG)).toBeUndefined();
    paged = false;
    for (const path of [MAIA_FILE, SONG]) expect(await (await sw.get(path))!.text()).toBe(`file ${path}`);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(await (await store.named.get("brc-maia-new")!.match(MAIA_FILE))!.text()).toBe(`file ${MAIA_FILE}`);
    expect(await (await store.named.get("brc-music")!.match(SONG))!.text()).toBe(`file ${SONG}`);
  });

  it("a page kept there by an older worker is never answered: fetched again", async () => {
    const c = V("c");
    const store = await device([c]);
    await store.named.get("brc-maia-new")!.put(MAIA_FILE, page());
    const pageSong = page();
    pageSong.headers.set("x-brc-hash", "aaaaaaaaaaaa");
    await store.named.get("brc-music")!.put(SONG, pageSong);
    const sw = worker(c, store, [], (p) => new Response(`file ${p}`));
    for (const path of [MAIA_FILE, SONG]) expect(await (await sw.get(path))!.text()).toBe(`file ${path}`);
    expect(sw.fetched).toEqual([MAIA_FILE, SONG]);
  });

  it("a copy that fails (no room left) still answers the file", async () => {
    const c = V("c");
    const store = await device([c]);
    for (const name of ["brc-maia-new", "brc-music"]) store.named.get(name)!.put = () => Promise.reject(new Error("QuotaExceededError"));
    const failed = vi.fn();
    process.on("unhandledRejection", failed);
    try {
      const sw = worker(c, store, [], (p) => new Response(`file ${p}`));
      await store.named.get("brc-music")!.delete(SONG);
      for (const path of [MAIA_FILE, SONG]) expect(await (await sw.get(path))!.text()).toBe(`file ${path}`);
      await new Promise((ok) => setTimeout(ok, 10));
    } finally {
      process.off("unhandledRejection", failed);
    }
    expect(failed).not.toHaveBeenCalled();
  });
});

describe("the song list right after a deploy (Dec 28: Bramble's battle was silent until a reload)", () => {
  it("a new page whose files the old worker still answers gets the new list: asked for by its hash, never the one the old version kept", async () => {
    const old = V("a");
    const store = await device([old]);
    await store.named.get("brc-music")!.put("/music/themes.json", new Response("the old list", { headers: { "x-brc-hash": "cccccccccccc" } }));
    const sw = worker(old, store, [], () => new Response("the new list"));
    // (The cause: by its plain name, the old worker's own.)
    expect(await (await sw.get("/music/themes.json"))!.text()).toBe("the old list");
    expect(await (await sw.get("/music/themes.json?v=dddddddddddd"))!.text()).toBe("the new list");
  });

  it("the game asks for it so: the build gives the list's hash, and nothing in the app asks by the plain name", () => {
    expect(readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8")).toMatch(/__THEMES_HASH__: JSON\.stringify\(createHash\("sha256"\)\.update\(readFileSync\(join\(APP, "public\/music\/themes\.json"\)\)\)/);
    const music = readFileSync(new URL("../src/music.ts", import.meta.url), "utf8");
    expect(music).toContain("`/music/themes.json?v=${__THEMES_HASH__}`");
    expect(music).not.toContain("fetch(\"/music/themes.json");
    expect(music).toContain("fetch(THEMES_URL)");
  });
});

describe("the baked town's files (Nov 28: Chess Town's pictures, each named by its contents)", () => {
  const HOME = "/town-pictures/home-alfil.0123456789ab.png";
  const ROW = "/town-pictures/row-south-st-s.player.ba9876543210.png";
  const LIST = "/town-pictures/manifest.00112233aabb.json";
  it("a new version, as it installs, copies over the ones an older version keeps and fetches none: a deploy that leaves the town alone downloads nothing of it", async () => {
    const [a, b] = [V("a"), V("b")];
    const store = await device([a]);
    await (await store.open(a)).put(HOME, new Response("home"));
    await (await store.open(a)).put(LIST, new Response("list"));
    // (This version's town: the same home and list, and a row the device never fetched.)
    const sw = worker(b, store, [], () => null, [HOME, LIST, ROW]);
    await sw.install();
    expect([...store.named.get(b)!.files.keys()].sort()).toEqual([HOME, LIST].sort());
    expect(sw.fetched).toEqual([]);
    // The old version gone (no tab runs it): the town's files stay, in this version's cache.
    await sw.activate();
    expect(await store.keys()).not.toContain(a);
    expect(await (await sw.get(HOME))!.text()).toBe("home");
    expect(sw.fetched).toEqual([]);
  });
  it("one is answered from any version's cache; one not kept yet is fetched once, then kept; a page sent for one the server no longer has is never kept", async () => {
    const [a, b] = [V("a"), V("b")];
    const store = await device([a, b]);
    await (await store.open(a)).put(HOME, new Response("home"));
    const sw = worker(b, store, [tab(entry(a)), tab(entry(b))], (p) => (p === ROW ? new Response("row", { headers: { "content-type": "image/png" } }) : p === LIST ? new Response("<!doctype html>", { headers: { "content-type": "text/html" } }) : null), [HOME, ROW]);
    await sw.activate();
    expect(await (await sw.get(HOME))!.text()).toBe("home");
    expect(sw.fetched).toEqual([]);
    expect(await (await sw.get(ROW))!.text()).toBe("row");
    expect(await (await sw.get(ROW))!.text()).toBe("row");
    expect(sw.fetched).toEqual([ROW]);
    expect(store.named.get(b)!.files.has(ROW)).toBe(true);
    await sw.get(LIST);
    expect(store.named.get(b)!.files.has(LIST)).toBe(false);
  });
  it("the worker's test of a town file's path is the bake's test of its name (filled in by the build: the two can't drift)", () => {
    // (Nothing left to fill in the template but what the build fills: a new placeholder would have to be filled here too.)
    expect(readFileSync(new URL("../sw-template.js", import.meta.url), "utf8")).toContain("const TOWN_FILE = __TOWN_FILE_PATH__;");
    for (const name of ["home-alfil.0123456789ab.png", "manifest.00112233aabb.json", "order.json", "x.0123456789ab.js", "../x.0123456789ab.png"]) expect(TOWN_FILE_PATH.test(`/town-pictures/${name}`), name).toBe(BAKED_NAME.test(name));
    expect(TOWN_FILE_PATH.test("/assets/home-alfil.0123456789ab.png")).toBe(false);
  });
  it("a copy that fails as a new version installs (no room left) never fails the install: the town fetches that file again", async () => {
    const [a, b] = [V("a"), V("b")];
    const store = await device([a]);
    await (await store.open(a)).put(HOME, new Response("home"));
    const full = await store.open(b);
    full.put = async () => Promise.reject(new DOMException("no room", "QuotaExceededError"));
    await expect(worker(b, store, [], () => null, [HOME]).install()).resolves.toBeNull();
    expect(full.files.has(HOME)).toBe(false);
  });
  it("a file there with one name in every version (order.json) is this version's, never an older copy", async () => {
    const [a, b] = [V("a"), V("b")];
    const store = await device([a, b]);
    await (await store.open(a)).put("/town-pictures/order.json", new Response("old order"));
    const sw = worker(b, store, [tab(entry(a))], (p) => (p === "/town-pictures/order.json" ? new Response("new order") : null));
    expect(await (await sw.get("/town-pictures/order.json"))!.text()).toBe("new order");
  });
});

describe("the precache keeps only the file itself (Nov 28, the review of phase 1b)", () => {
  const page = () => new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  const js = (text: string) => new Response(text, { status: 200, headers: { "content-type": "text/javascript" } });
  const APP = "/assets/index-new.js";
  it("the app's page sent for a file under /assets/ (a deploy caught half way) is never kept: the install fails, and the next try keeps the file", async () => {
    const b = V("b");
    const store = await device([]);
    let half = true;
    const sw = worker(b, store, [], (p) => (p === "/" ? page() : p === APP ? (half ? page() : js("app")) : null), [], ["/", APP]);
    await expect(sw.install()).rejects.toThrow(/precache: \/assets\/index-new\.js 200/);
    // (The page itself is a page: kept. The file isn't there.)
    expect([...store.named.get(b)!.files.keys()]).toEqual(["/"]);
    half = false;
    await sw.install();
    expect(await (await store.match(APP))!.text()).toBe("app");
  });
  it("nor an answer that isn't a 200; nor is a page an older version kept under that name copied over (fetched again)", async () => {
    const [a, b] = [V("a"), V("b")];
    const store = await device([a]);
    await (await store.open(a)).put(APP, page());
    const sw = worker(b, store, [], (p) => (p === APP ? js("app") : p === "/engine/x.js" ? new Response(null, { status: 204 }) : null), [], [APP, "/engine/x.js"]);
    await expect(sw.install()).rejects.toThrow(/precache: \/engine\/x\.js 204/);
    expect(await (await (await store.open(b)).match(APP))!.text()).toBe("app");
    expect(sw.fetched).toEqual([APP, "/engine/x.js"]);
  });
});

describe("the API passes this worker by (Dec 2: the town's heartbeat kept an old worker from letting go after a deploy)", () => {
  it("as it installs, the worker routes every /api/ request straight to the network, where the browser can (Chrome's static routes)", async () => {
    const routes: unknown[] = [];
    await worker(V("a"), new FakeCaches(), []).install({ addRoutes: async (r: unknown) => void routes.push(r) });
    expect(routes).toEqual([[{ condition: { urlPattern: "/api/*" }, source: "network" }]]);
  });
  it("a browser without routes, or one that refuses them, still installs, and the fetch handler lets the API pass", async () => {
    for (const addRoutes of [undefined, () => Promise.reject(new TypeError("no")), () => { throw new TypeError("no"); }]) {
      const sw = worker(V("a"), new FakeCaches(), [], () => new Response("ok"), [], ["/x.js"]);
      await expect(sw.install({ addRoutes })).resolves.toBeNull();
      expect(sw.fetched).toEqual(["/x.js"]);
      expect(await sw.get("/api/town/here")).toBeNull();
    }
  });
});

describe("a page opened: the network's answer, or the saved app only offline (Nov 20)", () => {
  /** What a page's fetch gets for a redirect: the browser follows it (status 0, no body). Not constructible, so a stand-in. */
  const gateRedirect = () => ({ type: "opaqueredirect", status: 0, ok: false }) as unknown as Response;
  async function deviceWithApp(v: string) {
    const store = await device([v]);
    await (await store.open(v)).put("/", new Response("saved app", { headers: { "content-type": "text/html" } }));
    return store;
  }

  it("the site's gate answers with a redirect to its login: passed on for the browser to follow, never the saved app", async () => {
    const c = V("c");
    const sw = worker(c, await deviceWithApp(c), [], (p) => (p === "/" || p === "/profile" ? gateRedirect() : null));
    expect((await sw.open("/profile"))!.type).toBe("opaqueredirect");
    expect((await sw.open("/"))!.type).toBe("opaqueredirect");
  });

  it("an error page the network answered is passed on too", async () => {
    const c = V("c");
    const sw = worker(c, await deviceWithApp(c), [], () => new Response("down", { status: 503 }));
    expect((await sw.open("/"))!.status).toBe(503);
  });

  it("no answer at all (offline): the saved app, so solo play still opens", async () => {
    const c = V("c");
    const sw = worker(c, await deviceWithApp(c), [], () => new TypeError("Failed to fetch"));
    expect(await (await sw.open("/lobby/ABCD"))!.text()).toBe("saved app");
  });

  it("a connection that has stopped answering (Dec 3): the saved app once the network has had its moment, never a wait with no end", async () => {
    const c = V("c");
    const sw = worker(c, await deviceWithApp(c), [], () => new Promise<Response>(() => {}));
    const t = Date.now();
    expect(await (await sw.open("/"))!.text()).toBe("saved app");
    expect(Date.now() - t).toBeGreaterThanOrEqual(25);
  });

  it("an answer inside that moment is the network's (an update shows on this open), and a first visit with nothing saved waits for it", async () => {
    const c = V("c");
    const quick = worker(c, await deviceWithApp(c), [], (p) => (p === "/" ? new Response("new app", { headers: { "content-type": "text/html" } }) : null));
    expect(await (await quick.open("/"))!.text()).toBe("new app");
    const slow = worker(c, await device([c]), [], (p) =>
      p === "/" ? new Promise<Response>((ok) => setTimeout(() => ok(new Response("first app", { headers: { "content-type": "text/html" } })), 80)) : null,
    );
    expect(await (await slow.open("/"))!.text()).toBe("first app");
  });
});

describe("the page's side: it says which version it runs", () => {
  it("answers the worker's ask with its entry script's path, on the ask's port (and starts the worker's messages)", async () => {
    vi.stubGlobal("location", { href: `${ORIGIN}/town` });
    const { answerWorker, entryScript } = await import("../src/install.ts");
    const doc = { querySelector: (sel: string) => (sel.includes("/assets/") ? { src: `${ORIGIN}/assets/index-abc.js` } : null) } as unknown as Document;
    expect(entryScript(doc)).toBe("/assets/index-abc.js");
    let listener: ((e: unknown) => void) | null = null;
    let started = 0;
    answerWorker({ addEventListener: (_: string, fn: (e: unknown) => void) => void (listener = fn), startMessages: () => void started++ } as never, () => entryScript(doc));
    expect(started).toBe(1);
    const replies: unknown[] = [];
    listener!({ data: { type: "brc-entry?" }, ports: [{ postMessage: (v: unknown) => replies.push(v) }] });
    listener!({ data: { type: "something else" }, ports: [{ postMessage: (v: unknown) => replies.push(v) }] });
    expect(replies).toEqual(["/assets/index-abc.js"]);
    vi.unstubAllGlobals();
  });
});

it("the fonts for letters English doesn't use aren't downloaded ahead: the build's list and the service worker tell the same files apart", () => {
  const read = (name: string, file: string) => new RegExp(new RegExp(`const ${name} = /(.+)/;`).exec(readFileSync(new URL(file, import.meta.url), "utf8"))![1]!);
  const build = read("LAZY_FILES", "../vite.config.ts");
  expect(read("LAZY", "../sw-template.js").source).toBe(build.source);
  const fonts = readdirSync(new URL("../public/fonts", import.meta.url)).filter((f) => f.endsWith(".woff2"));
  const lazy = fonts.filter((f) => build.test(`/fonts/${f}`)).sort();
  expect(lazy).toEqual(["archivo-black-cyrillic", "archivo-cyrillic", "inter-black-italic-cyrillic", "inter-black-italic-extra", "press-start-2p-cyrillic"].map((f) => `${f}.woff2`));
  // (Each is fetched only for its letters: a face with a `unicode-range`.)
  const faces = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8").match(/@font-face \{[^}]*\}/g)!;
  for (const f of lazy) expect(faces.filter((x) => x.includes(f)).every((x) => x.includes("unicode-range")), f).toBe(true);
});
