// Battle Royale Chess service worker. Generated at build time by vite.config.ts from sw-template.js:
// VERSION, FILES, HASHES and KEEP are filled in. Caches the app shell and the chess engine so the app opens
// instantly and solo matches work offline. The API is never cached.
const VERSION = "__VERSION__";
const FILES = __FILES__;
// The Maia box (/engine/maia/: the worker, its runtime and the model, about 40 MB): not precached, but kept once
// fetched (a battle that uses it, or the boss menu's prefetch), in a cache named by its files' contents.
const MAIA = "__MAIA__";
// Pictures, and the fonts for letters English doesn't use (Dec 24) (not precached: vite.config.ts's LAZY_FILES, the same test): kept in
// this version's cache the first time they're shown, then answered from it. The landing page's demo video (/media/) streams from the network.
const LAZY = /\.(png|jpe?g|webp|gif|avif)$|-(cyrillic|extra)\.woff2$/;
// The bosses' music (/music/, not precached: fetched after the town's first frame or when a battle needs it, music.ts): kept once
// fetched in MUSIC_CACHE, which every version shares, each piece with its contents' hash (HASH_HEADER), and answered from it only
// while that's the hash in MUSIC_HASHES (Nov 14): a deploy fetches again only the songs it changed.
const MUSIC = "/music/";
const MUSIC_CACHE = "brc-music";
const MUSIC_HASHES = __MUSIC_HASHES__;

// The baked town (/town-pictures/, Nov 28: Chess Town's pictures as the build painted them, and their manifest): not precached, as the
// music isn't: fetched by the town's loading screen, or by home when idle (town/baked-files.ts), then kept in this version's cache. Each
// is named by its contents (TOWN_FILE), so it's answered from any version's cache, and a new version copies over the ones an older
// version keeps (precache): a deploy fetches only the groups it changed, and a deploy that leaves the town alone fetches none.
const TOWN_FILES = __TOWN_FILES__;
// (A baked file's path: filled in from the bake's own test of a name, the app's town/manifest.ts TOWN_FILE_PATH, so the two can't drift.)
const TOWN_FILE = __TOWN_FILE_PATH__;

// The app's page (the server sends it for any path it doesn't have: the single-page app's fallback), never kept as a file.
const isPage = (res) => (res.headers.get("content-type") ?? "").includes("text/html");

// Each precached file's contents' hash (but under /assets/, where Vite puts it in the name), kept on its cached copy as HASH_HEADER.
const HASHES = __HASHES__;
const HASH_HEADER = "x-brc-hash";

// The precache (Nov 10, "the first time was slow because it was downloading"): one file at a time at low priority, so what the page
// asks for meanwhile (PLAY's screens and engine, right after a first visit's load) isn't stuck behind 127 files at once (10 Mbps: 4.4 s
// for those, 2.7 s now). After a deploy only what changed is downloaded: a file an older version keeps with the same contents (the
// same name under /assets/, else the same hash) is copied over (a deploy's update: 3.8 MB before). A file already in this version's
// cache (an install tried before) is left as it is.
// Only the file itself is kept (Nov 28, the review of phase 1b): a 200, and under /assets/ never the app's page (a deploy caught half
// way answers a file it doesn't have yet with the page; kept under a name that carries its contents' hash, every later version would
// have copied it). Anything else fails this install, and the browser tries again at its next check.
async function precache() {
  const cache = await caches.open(VERSION);
  for (const file of FILES) {
    if (await cache.match(file)) continue;
    const hashed = file.startsWith("/assets/");
    const kept = await caches.match(file);
    if (kept && (hashed ? !isPage(kept) : HASHES[file] && kept.headers.get(HASH_HEADER) === HASHES[file])) {
      await cache.put(file, kept);
      continue;
    }
    const res = await fetch(file, { priority: "low" });
    if (res.status !== 200 || (hashed && isPage(res))) throw new Error(`precache: ${file} ${res.status}${res.status === 200 ? " (the app's page)" : ""}`);
    if (!HASHES[file]) await cache.put(file, res);
    else {
      const headers = new Headers(res.headers);
      headers.set(HASH_HEADER, HASHES[file]);
      await cache.put(file, new Response(res.body, { status: res.status, statusText: res.statusText, headers }));
    }
  }
  // (The baked town's files an older version keeps: copied, never fetched here. A saving only: a copy that fails (no room left) never
  // fails the install, and the town fetches that file again.)
  try {
    for (const file of TOWN_FILES) {
      if (await cache.match(file)) continue;
      const kept = await caches.match(file);
      if (kept) await cache.put(file, kept);
    }
  } catch {
    // (Fetched again when the town asks.)
  }
}

// The API goes straight to the network, never through this worker (Dec 2), where the browser can route requests past it (Chrome's static
// routes; elsewhere the fetch handler below lets it pass). The town's heartbeat and the live counts ask every few seconds, and each ask
// woke this worker and kept it running. After a deploy that kept the old worker from going: Chrome stops it to let the next one take over,
// and a heartbeat arriving as it stopped started it again, as a fresh worker no longer marked to go. That worker then waits for 30 s with
// no event before it lets go, and the heartbeats never gave it one, so the new version waited up to Chrome's 5-minute limit (town.spec's
// "an old tab after a deploy", Nov 19 to Dec 2). (A route that can't be added fails nothing: the fetch handler still lets the API pass.)
function routeApiPast(event) {
  try {
    return event.addRoutes?.([{ condition: { urlPattern: "/api/*" }, source: "network" }]).catch(() => undefined);
  } catch {
    return undefined;
  }
}

self.addEventListener("install", (event) => {
  const routed = routeApiPast(event);
  event.waitUntil(Promise.all([routed, precache()]).then(() => self.skipWaiting()));
});

// (The music cache's pieces that this version doesn't have, or has with other contents: let go.)
async function dropOldMusic() {
  const cache = await caches.open(MUSIC_CACHE);
  for (const req of await cache.keys()) {
    const kept = await cache.match(req);
    if (!kept || kept.headers.get(HASH_HEADER) !== MUSIC_HASHES[new URL(req.url).pathname]) await cache.delete(req);
  }
}

// An open tab keeps its version's files until it loads again (Nov 15: a tab left open across a deploy tapped a challenge, and its room's
// code was gone from the server and, deleted by the new worker as it took over, from the device: the page loaded again, the town at its
// center). Each version's cache stays while a tab runs that version: each tab is asked which entry script it runs (its index-*.js under
// /assets/), and a version whose cache holds one stays. A tab that doesn't answer in time (asleep in the background, or a version from
// before this) can't be told apart: then the newest KEEP versions stay too. The rest go, here and each time a page loads (its "brc-loaded"),
// so an old version's cache goes once no tab runs it.
const KEEP = __KEEP_VERSIONS__;
const ASK_MS = 1500;
const VERSION_NAME = /^brc-[0-9a-f]{12}$/;

/**
 * The version caches to keep (`versions`: every version's cache name, oldest first): this one, each one an open tab runs (`runs`: per
 * tab, the versions holding its entry script; null for a tab that didn't say), and, if any tab didn't say, the newest `keep`.
 */
function keptVersions(versions, current, runs, keep) {
  const kept = new Set([current]);
  for (const r of runs) for (const v of r ?? []) kept.add(v);
  if (runs.some((r) => r === null)) for (const v of versions.slice(-keep)) kept.add(v);
  return kept;
}

/** Which entry script a tab runs (its path), or null if it doesn't answer within ASK_MS. */
function askEntry(client) {
  return new Promise((ok) => {
    const ch = new MessageChannel();
    const done = (v) => {
      clearTimeout(timer);
      ch.port1.close();
      ok(v);
    };
    const timer = setTimeout(() => done(null), ASK_MS);
    ch.port1.onmessage = (e) => done(typeof e.data === "string" && e.data.startsWith("/assets/") ? e.data : null);
    try {
      client.postMessage({ type: "brc-entry?" }, [ch.port2]);
    } catch {
      done(null);
    }
  });
}

/** Lets go of the caches no open tab needs: other versions' (but those kept, keptVersions), an older Maia box's, and music this version doesn't have. */
async function prune() {
  const keys = await caches.keys();
  const versions = keys.filter((k) => VERSION_NAME.test(k));
  const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const entries = await Promise.all(tabs.map(askEntry));
  const runs = await Promise.all(
    entries.map(async (entry) => {
      if (!entry) return null;
      const holding = [];
      for (const v of versions) if (await (await caches.open(v)).match(entry)) holding.push(v);
      return holding;
    }),
  );
  const kept = keptVersions(versions, VERSION, runs, KEEP);
  await Promise.all(keys.filter((k) => !kept.has(k) && k !== MAIA && k !== MUSIC_CACHE).map((k) => caches.delete(k)));
  await dropOldMusic();
}

self.addEventListener("activate", (event) => {
  event.waitUntil(prune().then(() => self.clients.claim()));
});

// (A page loaded: the tabs it replaced are gone, so their versions' caches may go now.)
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "brc-loaded") event.waitUntil(prune());
});

// The app's page on a return visit (Dec 3, the app audit): the network's answer if it comes within PAGE_WAIT_MS, else the kept copy. A
// connection that has stopped answering (a phone between Wi-Fi and cell) never fails a request, so waiting for it to fail drew nothing,
// not even the logo, for 30 s and more. With no copy kept (a first visit), the page waits for the network as any page does.
const PAGE_WAIT_MS = __PAGE_WAIT_MS__;

/** The app's page as this version keeps it (else as any version does), or null. */
const keptPage = () =>
  caches
    .open(VERSION)
    .then((cache) => cache.match("/"))
    .then((kept) => kept || caches.match("/"))
    .then((kept) => kept || null);

function openPage(request) {
  // (No answer at all, offline: the kept page, else the browser's own error.)
  const network = fetch(request).catch(() => keptPage().then((kept) => kept || Response.error()));
  const late = new Promise((ok) => setTimeout(ok, PAGE_WAIT_MS)).then(() => keptPage().then((kept) => kept || network));
  return Promise.race([network, late]);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // (The landing page's demo video and the soundtrack's songs: streamed too, never cached.)
  if (url.pathname.startsWith("/media/") || url.pathname.startsWith("/tracks/")) return;

  // Every page (including /lobby/CODE invite links) is the single-page app. Fetch it fresh so an
  // update shows up on the next open; fall back to the cached copy when offline, or when the network hasn't answered in PAGE_WAIT_MS.
  // Whatever the network answers is passed on as it is: an error page, and the site's gate's redirect to its login (before launch,
  // Cloudflare Access; a page's request keeps its redirects for the browser to follow, so it comes here as an "opaqueredirect"), which
  // the browser then follows. The cached app is only for no answer at all (the fetch failing: offline, or no answer in time), never in
  // place of an answer (Nov 20: the app shell running behind an expired gate, every /api/* call failing, and no way to the gate's login;
  // site-gate.ts). (A gate that answers only after PAGE_WAIT_MS: the kept app opens, and its first /api/* call finds the gate.)
  if (request.mode === "navigate") {
    event.respondWith(openPage(request));
    return;
  }

  // (Not its source archive, which the game never fetches: from the network, like any other file not precached.)
  // (Here and in the music below, the app's page sent in a file's place (a deploy caught half way, the site's gate) is passed on, never
  // kept as that file, and one kept so before is fetched again: audit pass 3, item 30, a page kept in these caches stayed for good.)
  if (url.pathname.startsWith("/engine/maia/") && !url.pathname.endsWith(".tar.gz")) {
    event.respondWith(
      caches.open(MAIA).then((cache) =>
        cache.match(request).then((cached) =>
          cached && !isPage(cached)
            ? cached
            : fetch(request).then((res) => {
                if (res.ok && res.status === 200 && !isPage(res)) void cache.put(request, res.clone()).catch(() => undefined);
                return res;
              }),
        ),
      ),
    );
    return;
  }

  if (url.pathname.startsWith(MUSIC)) {
    const hash = MUSIC_HASHES[url.pathname];
    event.respondWith(
      caches.open(MUSIC_CACHE).then((cache) =>
        cache.match(request).then((cached) =>
          cached && hash && cached.headers.get(HASH_HEADER) === hash && !isPage(cached)
            ? cached
            : fetch(request).then((res) => {
                if (hash && res.ok && res.status === 200 && !isPage(res)) {
                  const headers = new Headers(res.headers);
                  headers.set(HASH_HEADER, hash);
                  void cache.put(request, new Response(res.clone().body, { status: 200, statusText: res.statusText, headers })).catch(() => undefined);
                }
                return res;
              }),
        ),
      ),
    );
    return;
  }

  // A file under /assets/ (Vite's names carry their contents' hash) from any version kept: an older tab's own files are its version's.
  // The baked town's files too (TOWN_FILE: named by their contents).
  // Any other file (one name, whatever the version) from this version only, as the server would answer it: never an older copy.
  const hashed = url.pathname.startsWith("/assets/") || TOWN_FILE.test(url.pathname);
  event.respondWith(
    (hashed ? caches.match(request) : caches.open(VERSION).then((cache) => cache.match(request))).then(
      (cached) =>
        cached ||
        fetch(request).then((res) => {
          // (And a Vite asset fetched here, a new version's while the old worker still answers: the next version's precache copies it.
          // Not a page sent for a file the server no longer has.)
          // (A request the page stopped part way, home's fetch ahead as home closes: its copy fails, and nothing is kept.)
          if ((LAZY.test(url.pathname) || hashed) && res.ok && res.status === 200 && !isPage(res)) {
            const copy = res.clone();
            void caches
              .open(VERSION)
              .then((cache) => cache.put(request, copy))
              .catch(() => undefined);
          }
          return res;
        }),
    ),
  );
});
