import { readFileSync, statSync } from "node:fs";
import { expect, type Page, type Route } from "@playwright/test";
import { RECLUSE_MUSIC, TOWN_BAKED_FALLBACK, TOWN_PICTURES } from "@chessroyale/core";
import { asAdmin, asSignedIn, leaveQueue, pickMode, tapInTown, test } from "./helpers.ts";
import { ALL_HOMES } from "../packages/app/src/town/world.ts";

/**
 * The street town, round 2: the layout (Nov 5; docs/decisions/2026-11-05-street-town-layout.md), in an admin's town only
 * (everyone's since Nov 13; was admin-only via admin-town.ts STREET_TOWN until then). On a phone and a computer: it opens zoomed in, at the start (22, 25), the camera facing
 * north; a tap on Ginger Igloo walks you down Fountain Street to its door square and its card opens; the up arrow into Smudgy's Art
 * Gallery from its door opens his card; a park table works. Since Nov 13 it is everyone's town (players and guests): the old one is gone.
 * `STILLS=docs/street-town` also writes the stills: each street, the park and a home's card.
 * Round 3 (Nov 5): the buildings are boxes and the camera turns: the turn walked on both renderers (a tap and an arrow mid-turn and
 * after, every figure on screen at rest). Round 4 (the rows, the chase camera, the plan wrapping east-west only, its rows 6 up): the
 * squares moved with the plan; the turn is the chase camera's (behind you, the way you walk); round 2's and 3's stills tests went with
 * their plans (round 4's are in e2e/town-rows.spec.ts). Round 5 (one fixed view): the chase camera's turn test went with it
 * (e2e/town-fixed.spec.ts has the fixed view, the strips and the look round). Nov 6: on WebGL only. Nov 13: never the old town (a context
 * lost for good reloads the street town once, then says so).
 *
 * Split from e2e/town-street.spec.ts (Dec 2, for CI's shards): the loading. The loading screen, the town doubled, the
 * baked pictures and the music. The streets and places stay in e2e/town-street.spec.ts; the drawing is e2e/town-street-render.spec.ts.
 */
test.use({ actionTimeout: 15_000 });

// The chat log's box lies over a corner of the map and takes taps there (as in e2e/town.spec.ts): these tests aim at the map.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

const STILLS = process.env.STILLS;

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // (A failed load names its address: Nov 13's "status of 500" on Meadow Street said nothing of which.)
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().startsWith("Failed to load resource") ? `${m.text()} (${m.location().url})` : m.text()));
  return errors;
}
const canvas = (p: Page) => p.locator("canvas.town-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];

test("the town's decoded pages are let go once they're on the GPU: none of the big pictures decoded for its load is still open as it shows", async ({ page }) => {
  // Every picture decoded with a side of 256 px or more, counted as it's made and as it's first closed.
  await page.addInitScript(() => {
    const w = window as unknown as { __pages: { made: number; open: number } };
    w.__pages = { made: 0, open: 0 };
    const own = window.createImageBitmap;
    window.createImageBitmap = async function (this: unknown, ...a: unknown[]) {
      const b = (await (own as unknown as (...a: unknown[]) => Promise<ImageBitmap>).apply(window, a)) as ImageBitmap;
      if (Math.max(b.width, b.height) < 256) return b;
      w.__pages.made++;
      w.__pages.open++;
      const close = b.close;
      let gone = false;
      b.close = () => {
        if (!gone) ((gone = true), w.__pages.open--);
        close.call(b);
      };
      return b;
    } as typeof window.createImageBitmap;
  });
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const pages = await page.evaluate(() => (window as unknown as { __pages: { made: number; open: number } }).__pages);
  expect(pages.made, "the town's pages decoded").toBeGreaterThan(0);
  expect(pages.open, `still open, of ${pages.made}`).toBe(0);
});

test("the town's loading screen (Eric, Nov 11: \"loads it all in at once and then it stays there\"): the town's box resized under it draws nothing and breaks nothing, the town shows, and a turn all round draws each chip's face once", async ({ page }) => {
  type R = { __townHeading: (d: number | null) => void; __townChips: () => { faces: number } };
  const errors = watchErrors(page);
  await page.goto("/town?sky=night&crowd=12");
  await expect(page.locator(".town-loading").getByRole("progressbar", { name: "Loading Chess Town" })).toBeVisible({ timeout: 30_000 });
  // (Dec 6, audit pass 3 item 44) The town's box resized under the loading card (iOS's address bar, the town chat's keyboard) draws
  // nothing yet: drawn, a town not yet built threw (`errors`, checked at the end).
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: vp.width, height: vp.height - 60 });
  await page.evaluate(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go))));
  await page.setViewportSize(vp);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page.locator(".town-loading")).toHaveCount(0);
  // (Nov 28) The chips' faces: each place's drawn once, on a canvas of its own, however often the chips change places on the way
  // (until then a chip's one canvas was cleared and drawn again at every change). Every home and the Colosseum, at most.
  for (let k = 0; k < 2; k++)
    for (let h = 0; h < 360; h += 45) {
      await page.evaluate((d) => (window as unknown as R).__townHeading(d), h);
      await page.waitForTimeout(150);
    }
  await page.evaluate(() => (window as unknown as R).__townHeading(null));
  const faces = (await page.evaluate(() => (window as unknown as R).__townChips())).faces;
  expect(faces, "chips' faces drawn").toBeGreaterThan(4);
  expect(faces, "chips' faces drawn, one a place at most").toBeLessThanOrEqual(ALL_HOMES.length + 1);
  expect(errors).toEqual([]);
});

/**
 * The build's baked town, kept by the service worker (Nov 28, phase 1b: sw-template.js TOWN_FILE, town/baked-files.ts). Home fetches
 * this town's files when idle, before any visit to the town; they're in the worker's cache then, each under its contents' name, and the
 * town loads them.
 */
/**
 * The town doubled (Nov 29, the town's structure, phase 4, job D: docs/areas/town-square.md "The town doubled"). `?towndouble` (a test
 * switch, in a build that baked it: `TOWN_DOUBLED=1`, as the e2e's builds are) is the town twice, side by side (town/plan.ts
 * `doublePlan`), the second half's pictures its own files. Its times are `@perf`'s (e2e/perf.spec.ts "Chess Town doubled").
 */
test("the town doubled (Nov 29, phase 4, job D): twice the blocks and more files, nothing missing from its bake; a walk over the seam into the second half", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  type W = {
    __townHush: (on: boolean) => void;
    __townWalk: (s: readonly [number, number]) => boolean;
    __townPaint: () => { pictures: { files: number } };
    __town3d: () => { blocks: number; gaps: { pictures: string[]; roofs: string[] } };
  };
  const errors = watchErrors(page);
  const open = async (query: string) => {
    await page.goto(`/town?sky=day${query}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    return page.evaluate(() => ({ ...(window as unknown as W).__town3d(), files: (window as unknown as W).__townPaint().pictures.files }));
  };
  const today = await open("");
  const doubled = await open("&towndouble");
  expect(doubled.files, "its files: if not more than today's, the test plan isn't baked (a build without TOWN_DOUBLED=1) or the switch didn't take").toBeGreaterThan(today.files);
  expect(doubled.blocks, "its blocks: about twice today's").toBeGreaterThan(1.8 * today.blocks);
  // (But one, on main too: the second Colosseum's way in, drawn in the test plan only.)
  const lacks = { ...doubled.gaps, pictures: doubled.gaps.pictures.filter((n) => n !== "coliseum-portal@2#0") };
  expect(lacks, "what its bake didn't have").toEqual({ pictures: [], roofs: [] });
  // The walk: down the promenade and east along South Street, over the seam (column 54) into the second half.
  await page.evaluate(() => (window as unknown as W).__townHush(true));
  for (const sq of [[22, 14], [60, 14]] as const) {
    expect(await page.evaluate((s) => (window as unknown as W).__townWalk(s), sq), `a way to (${sq})`).toBe(true);
    await expect.poll(() => you(page), { timeout: 60_000, message: `walking to (${sq})` }).toEqual([...sq]);
  }
  expect(errors).toEqual([]);
});

test.describe(() => {
  test.use({ serviceWorkers: "allow" }); // (the service worker keeps the town's pictures: the test is about it)
  test("home fetches Chess Town's baked pictures when idle and the service worker keeps them (Nov 28): none while its queue shows; then every file of a player's town in the worker's cache before the town opens; then the town loads them", { tag: "@phone-only" }, async ({ page }) => {
    const errors = watchErrors(page);
    const pngs: string[] = [];
    page.on("request", (r) => void (/\/town-pictures\/[^/]+\.png$/.test(r.url()) && pngs.push(r.url())));
    // Home with its queue showing (50 v 50's lobby, people only so it waits; a boss battle's lobby, a match loading and a 1 v 1's search
    // are the same: home's frame with the queue in it): the network is the match's, and none is fetched ahead however long it shows (the
    // review of phase 1b, S1). The worker is answering the page by then (a first visit: after its own files are in), which is what the
    // fetch waits for, never a time (S4).
    await page.addInitScript(() => localStorage.setItem("brc.matchmaking", "botsoff"));
    await page.goto(`/?nolanding&pool=bk${Math.random().toString(36).slice(2, 9)}`);
    await pickMode(page, "50 v 50");
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await page.getByRole("checkbox", { name: "Keep me in the queue" }).waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 });
    // (The moment home's own effects take to stop, then everything from here on.)
    await page.waitForTimeout(500);
    pngs.length = 0;
    await page.waitForTimeout(TOWN_PICTURES.homeFetchAfterMs + 3000);
    expect(pngs, "fetched ahead while the queue showed").toEqual([]);
    await leaveQueue(page);
    await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).first().waitFor({ timeout: 60_000 });
    // The files this town draws from (the manifest, by the name order.json gives; its sidekicks' frames among them since phase 1c).
    // Its pages, not their half-size far copies (phase 4, job B: baked, and fetched by nothing until the app loads by district).
    const kept = () =>
      page.evaluate(async () => {
        const order = (await (await fetch("/town-pictures/order.json")).json()) as { manifest: string };
        const m = (await (await fetch(`/town-pictures/${order.manifest}`)).json()) as { files: { name: string; towns: string[]; far?: true }[] };
        const want = [order.manifest, ...m.files.filter((f) => f.towns.includes("player") && !f.far).map((f) => f.name)];
        let n = 0;
        for (const name of want) if (await caches.match(`/town-pictures/${name}`)) n++;
        const inCache = async (files: typeof m.files) => (await Promise.all(files.map((f) => caches.match(`/town-pictures/${f.name}`)))).filter(Boolean).length;
        return { want: want.length, kept: n, admins: await inCache(m.files.filter((f) => !f.towns.includes("player"))), far: await inCache(m.files.filter((f) => f.far)), fars: m.files.filter((f) => f.far).length };
      });
    // (Home's fetch starts TOWN_PICTURES.homeFetchAfterMs after it shows, a file at a time, each through the worker: all of them kept.)
    await expect.poll(async () => ((k) => k.want - k.kept)(await kept()), { message: "files of a player's town, and the manifest, not in the worker's cache yet", timeout: 60_000, intervals: [1000] }).toBe(0);
    const all = await kept();
    // (The manifest and 36 files since Nov 29, a full page a district; 48 files until then, a page a group.)
    expect(all.want).toBeGreaterThan(30);
    expect(all.admins, "none of an admin's town's own files").toBe(0);
    expect([all.fars >= 12, all.far], "far copies baked (one a district at least), none fetched").toEqual([true, 0]);
    // (Each once at most: home never asks again for a file this page has read.)
    expect(new Set(pngs).size, "each page fetched ahead once").toBe(pngs.length);
    await page.goto("/town?sky=day");
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    const pictures = await page.evaluate(() => (window as unknown as { __townPaint: () => { pictures: { baked: boolean; files: number } } }).__townPaint().pictures);
    expect(pictures, "the town loaded them").toMatchObject({ baked: true, files: all.want - 1 });
    expect((await kept()).far, "far copies the town fetched").toBe(0);
    expect(errors).toEqual([]);
  });
});

// (Its own service worker blocked: page.route sees only what the page fetches itself, never what a worker answers.)
test.describe(() => {
  test.use({ serviceWorkers: "block" });

  /**
   * The town loads the build's baked pictures, and only those (Nov 28, the town's structure, phase 1: scripts/bake-town.ts, town/baked.ts;
   * docs/decisions/2026-11-28-town-load-baked.md, 2026-11-28-town-no-device-painting.md; that their pixels are the painting code's:
   * packages/app/test/town-bake.test.ts). Nothing is painted on the device since phase 1c: a file that fails
   * once is asked for again and the town loads; one that keeps failing, and the card says the town didn't load, with Retry.
   */
  for (const kind of ["player", "admin"] as const)
    test(`the town loads the build's baked pictures (Nov 28): ${kind === "admin" ? "an admin" : "a player"}'s town its own files alone, its sidekicks' frames among them; a file that fails once is asked for again; one that keeps failing: "The town didn't load. Please retry." with Retry, never a half town`, { tag: "@phone-only" }, async ({ page }) => {
      type P = { __townPictureSum: () => { n: number }; __townPaint: () => { pictures: { baked: boolean; files: number; bytes: number } } };
      const errors = watchErrors(page);
      if (kind === "admin") await asAdmin(page);
      // (The town this device saved before the build baked its pictures, and its tops: let go once a baked load is in. S5.)
      const saved = () =>
        page.evaluate(
          () =>
            new Promise<{ pictures: boolean; tops: boolean }>((ok) => {
              const q = indexedDB.open("hunchess-town", 1);
              q.onupgradeneeded = () => q.result.createObjectStore("pictures");
              q.onsuccess = () => {
                const g = q.result.transaction("pictures").objectStore("pictures").get("town");
                g.onsuccess = () => (q.result.close(), ok({ pictures: g.result !== undefined, tops: localStorage.getItem("brc.townTops") !== null }));
              };
            }),
        );
      if (kind === "player") {
        await page.goto("/version.json");
        await page.evaluate(
          () =>
            new Promise<void>((ok) => {
              localStorage.setItem("brc.townTops", JSON.stringify({ key: "old", tops: [1] }));
              const q = indexedDB.open("hunchess-town", 1);
              q.onupgradeneeded = () => q.result.createObjectStore("pictures");
              q.onsuccess = () => {
                const tx = q.result.transaction("pictures", "readwrite");
                tx.objectStore("pictures").put({ manifest: { key: "old" }, blobs: [] }, "town");
                tx.oncomplete = () => (q.result.close(), ok());
              };
            }),
        );
        expect(await saved()).toEqual({ pictures: true, tops: true });
      }
      // (Why the town didn't load: said once a page, in the request an error goes in. S3.)
      const reported: string[] = [];
      page.on("request", (r) => {
        if (!r.url().endsWith("/api/problems")) return;
        for (const e of (JSON.parse(r.postData() ?? "{}") as { errors?: { kind: string; message: string }[] }).errors ?? []) if (e.kind === TOWN_BAKED_FALLBACK.kind) reported.push(e.message);
      });
      const pngs: string[] = [];
      /** A file that fails: `times` requests of it (Infinity: every one). */
      const fail = { name: "", times: 0 };
      await page.route("**/town-pictures/*.png", (route) => {
        const name = route.request().url().split("/").pop()!;
        pngs.push(name);
        return name === fail.name && fail.times-- > 0 ? route.abort() : route.continue();
      });
      const ready = () => expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      // The baked files, loaded: this town's alone, its sidekicks' frames among them (a file a sidekick), none painted on the device.
      // (The plain west gate, `dungeon=0`: the build's list is the plain town's; the gate's holiday dress, open wherever the test switches
      // are since Dec 19, is a few pictures beside it, put in place only when the dungeon is open.)
      await page.goto("/town?sky=day&dungeon=0");
      await ready();
      const paint = await page.evaluate(() => (window as unknown as P).__townPaint());
      expect(paint.pictures, "the town loaded the build's baked pictures").toMatchObject({ baked: true });
      expect(paint.pictures.files, "files fetched").toBe(pngs.length);
      expect(paint.pictures.files, "files fetched").toBeGreaterThan(20);
      expect(pngs.filter((n) => n.includes(kind === "admin" ? ".player." : ".admin.")), "files only the other town draws").toEqual([]);
      // (The ladder's fourteen and the shop's penguin, both ways (Dec 17); an admin's town has Rivet's and Tick's too, the admins-first bosses' kids.)
      expect(pngs.filter((n) => n.startsWith("sidekick-")).length, "the sidekicks' frames: a file each").toBe(kind === "admin" ? 18 : 16);
      expect(pngs.filter((n) => n.startsWith("sidekick-shoppenguin")).length, "the shop's penguin, both ways").toBe(2);
      expect(pngs.filter((n) => n.startsWith("sidekick-timber.")).length, "Rivet's, Timber's kid").toBe(kind === "admin" ? 1 : 0);
      if (kind === "player") await expect.poll(saved, { message: "the town this device saved before, let go" }).toEqual({ pictures: false, tops: false });
      // (Every picture it draws is in them: 1,530 a player's at phase 3.)
      expect((await page.evaluate(() => (window as unknown as P).__townPictureSum())).n, "pictures the town draws").toBeGreaterThan(1400);
      // One file failing once (a hiccup): asked for again, and the town loads all the same. Nothing to report.
      const files = [...new Set(pngs)];
      Object.assign(fail, { name: files[3]!, times: 1 });
      pngs.length = 0;
      await page.goto("/town?sky=day&dungeon=0");
      await ready();
      expect(pngs.filter((n) => n === fail.name).length, "the file that failed once: asked for twice").toBe(2);
      expect((await page.evaluate(() => (window as unknown as P).__townPaint())).pictures.baked).toBe(true);
      expect(reported).toEqual([]);
      // One file failing every time: asked for three times, then the town's box says it didn't load, with Retry, and nothing else:
      // never a half town (and nothing is painted here instead, as until phase 1c).
      Object.assign(fail, { name: files[5]!, times: Infinity });
      pngs.length = 0;
      await page.goto("/town?sky=day&dungeon=0");
      const box = page.locator(".town-broken");
      await expect(box).toBeVisible({ timeout: 30_000 });
      await expect(box).toHaveText(/^The town didn't load\. Please retry\.\s*Retry$/);
      expect(pngs.filter((n) => n === fail.name).length, "the file that keeps failing: three tries").toBe(3);
      await expect(canvas(page)).not.toHaveAttribute("data-ready", "1");
      await expect(page.locator(".town-loading:not(.town-broken)")).toHaveCount(0);
      await expect.poll(() => reported, { message: "why, reported once", timeout: 15_000 }).toEqual(["file"]);
      if (STILLS) await page.screenshot({ path: `${STILLS}/town-pictures-didnt-load-${kind}-${test.info().project.name}.png` });
      // Retry, the file coming again: the town.
      fail.times = 0;
      await box.getByRole("button", { name: "Retry" }).click();
      await ready();
      await expect(box).toHaveCount(0);
      // (The requests that failed, by design.)
      expect(errors.filter((e) => !files.slice(3, 6).some((f) => e.includes(f)))).toEqual([]);
    });
  test("the town's first frame doesn't wait for the music (Eric, Nov 14: \"christ it's taking forever\"); then the town's own theme, played in the street (Nov 15), and its solos, one piece at a time; no boss theme fetched (Eric, Nov 29: his as you challenge him) and none decoded; Music off fetches none", { tag: "@phone-only" }, async ({ page }) => {
    const dir = "packages/app/public/music";
    const themes = JSON.parse(readFileSync(`${dir}/themes.json`, "utf8")) as { themes: Record<string, { intro: string | null; loop: string }>; town: { loop: string; solos: { file: string }[] } };
    const town = [themes.town.loop, ...themes.town.solos.map((s) => s.file)].map((n) => `/music/${n}.mp3`);
    const hidden: string[] = Object.values(RECLUSE_MUSIC);
    // (Each file once: a loop shared by two themes, Birdie's theme and his ult's, is fetched once.)
    const names = [
      ...new Set(
        Object.entries(themes.themes)
          .filter(([k]) => !hidden.includes(k))
          .flatMap(([, t]) => (t.intro ? [t.intro, t.loop] : [t.loop])),
      ),
    ];
    const sizes = names.map((n) => statSync(`${dir}/${n}.mp3`).size);
    // (Every decode's size: a theme's would be its file's.)
    await page.addInitScript(() => {
      const w = window as unknown as { __soundLog: string[]; __decoded: number[] };
      w.__soundLog = [];
      w.__decoded = [];
      const dec = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = function (this: AudioContext, b: ArrayBuffer, ...rest: unknown[]) {
        w.__decoded.push(b.byteLength);
        return (dec as (...a: unknown[]) => Promise<AudioBuffer>).call(this, b, ...rest);
      } as typeof dec;
    });
    const gets: string[] = [];
    page.on("request", (r) => void (/^\/music\/.*\.mp3$/.test(new URL(r.url()).pathname) && gets.push(new URL(r.url()).pathname)));
    // Every piece held (never answered) until released: the town must draw its first frame all the same.
    const held: Route[] = [];
    let release = false;
    await page.route(/\/music\/.*\.mp3$/, (route) => void (release ? route.continue() : held.push(route)));
    await asAdmin(page);
    await page.goto("/town?sky=day");
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    // Then, in the background, one piece at a time: the first held (the town's theme), no second asked for meanwhile.
    await expect.poll(() => held.length, { timeout: 15_000 }).toBe(1);
    await page.waitForTimeout(1000);
    expect(held.length, "one piece at a time").toBe(1);
    expect(new URL(held[0]!.request().url()).pathname, "the town's theme first").toBe(town[0]);
    release = true;
    for (const r of held.splice(0)) await r.continue();
    // The town's theme plays in the street once decoded (Nov 15).
    const townLog = () => page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((l) => l.startsWith("music:town:")));
    await expect.poll(townLog, { timeout: 30_000 }).toContain("music:town:start");
    await expect.poll(() => gets.length, { timeout: 30_000 }).toBe(town.length);
    await page.waitForTimeout(3000);
    expect(gets, "the town's theme, then its solos, each once, and no boss's (fetched as you challenge him)").toEqual(town);
    const decoded = await page.evaluate(() => (window as unknown as { __decoded: number[] }).__decoded);
    expect(decoded.filter((b) => sizes.includes(b)), "no theme decoded").toEqual([]);
    // (The town's solos: fetched, not decoded till a solo's turn nears; Nov 15, memory on phones. Since Nov 16 a third of the starts are
    // partway in, the first solo (a) under 70 s away: that one, and only it, decoded at once.)
    const soloSizes = town.slice(1).map((u) => statSync(`${dir}/${u.slice("/music/".length)}`).size);
    const early = (await townLog()).some((l) => l.startsWith("music:town:entry:"));
    const solosDecoded = async () => (await page.evaluate(() => (window as unknown as { __decoded: number[] }).__decoded)).filter((b) => soloSizes.includes(b));
    if (early) await expect.poll(solosDecoded, { timeout: 15_000, message: "only the first solo decoded" }).toEqual([soloSizes[0]]);
    else expect(decoded.filter((b) => soloSizes.includes(b)), "no solo decoded").toEqual([]);
    const log = await page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog);
    expect(log.filter((l) => l.startsWith("music:load")), "no theme loaded to play").toEqual([]);
    // Music off (Settings → Sound): none fetched.
    await page.evaluate(() => localStorage.setItem("brc.music", "0"));
    gets.length = 0;
    await page.reload();
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    await page.waitForTimeout(3000);
    expect(gets, "Music off: nothing fetched").toEqual([]);
  });
});

test("the town opened again after a visit that ended inside a shop (the app closed there, a reload) starts on the plaza with the street loaded, not back in the shop, and no spot is kept for a shop (Eric, Dec 9: \"a switch in the battle tower ... Everything else you can always just spawn back in the center of town\")", { tag: "@phone-only" }, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const room = page.locator("canvas.town-shop-canvas");
  const spots = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brc.town.spot")));
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const start = await you(page);
  const card = await tapInTown(page, "home", "gardener", page.getByRole("dialog", { name: "Puddles' Botanical Garden", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room).toHaveAttribute("data-room", "gardener");
  expect(await spots(), "inside a building that isn't the return point: no spot kept").toEqual([]);
  // The page loaded again, as the app opened again: the street, you at its start. (The tower's side, straight back in: e2e/battle-tower.spec.ts.)
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page.locator(".town-loading")).toHaveCount(0, { timeout: 40_000 });
  await expect(room).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Town square" })).toBeVisible();
  expect(await you(page), "on the plaza, where the town starts you").toEqual(start);
  expect(await spots()).toEqual([]);
  expect(errors).toEqual([]);
});

// (No service worker here: it would answer for the file from its own cache, past the page's route.)
test.describe("a room's file that never arrives", () => {
  test.use({ serviceWorkers: "block" });
  roomFails();
});

function roomFails() {
  test("a room that doesn't load (its own cards' file fails, his room's up the walk-up's stairs): the black lifts on the room you were in, and his room's server, which counted you in as you climbed, is told you've left (Dec 9, the review of #1344)", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(180_000);
    type Hooks = { __shopAt?: (k: string, s?: unknown) => { x: number; y: number } | null; __shopLook?: (k: string, to?: string) => boolean };
    const room = page.locator("canvas.town-shop-canvas");
    const fade = () => page.evaluate(() => Number(getComputedStyle(document.querySelector(".town-fade")!).opacity));
    // (What his room's server is asked, in order.)
    const asks: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/town/hidden") asks.push((r.postDataJSON() as { action: string }).action);
    });
    // (His room's own cards, a file of their own loaded with his room: shops.ts `ShopDef.cards`. It never arrives.)
    let blocked = 0;
    await page.route(/\/assets\/hidden-cards-[^/]*\.js$/, (r) => (blocked++, r.abort()));
    const shopAt = async (to: string) => {
      const xy = await page.evaluate((t) => (window as unknown as Hooks).__shopAt?.("pass", t) ?? null, to);
      const cv = xy && (await room.boundingBox());
      return xy && cv ? { x: cv.x + xy.x, y: cv.y + xy.y } : null;
    };
    const stairs = async (to: "landing" | "top") => {
      const card = page.getByRole("dialog", { name: "Stairs", exact: true });
      await expect(async () => {
        if (await card.isVisible()) return;
        if (!(await shopAt(to))) await page.evaluate((t) => (window as unknown as Hooks).__shopLook?.("pass", t), to);
        const at = await shopAt(to);
        expect(at, `the stairs to ${to} on screen`).not.toBeNull();
        await page.mouse.click(at!.x, at!.y);
        await expect(card).toBeVisible({ timeout: 8000 });
      }).toPass({ timeout: 40_000 });
      await card.getByRole("button", { name: "Go up" }).click();
    };
    await page.goto("/");
    await asSignedIn(page, "roomfail");
    await page.goto(`/town?sky=day&townroom=fail-${Date.now().toString(36)}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const card = await tapInTown(page, "home", "recluse", page.getByRole("dialog", { name: "The Walk-up", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await stairs("landing");
    await expect(room).toHaveAttribute("data-part", "landing", { timeout: 20_000 });
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await expect.poll(fade, { message: "the landing shows", timeout: 10_000 }).toBe(0);
    // (Eric, Dec 9: up from the hall you stand at the head of the stairs you climbed, not by the next flight up.)
    await expect(room, "on the landing, at the head of the stairs from the hall").toHaveAttribute("data-you", "3,5");
    // Up to his room: the server counts you in, the room's cards don't load, and you're back on the landing with the black lifted.
    await stairs("top");
    await expect.poll(() => blocked, { message: "his room's cards were asked for", timeout: 20_000 }).toBeGreaterThan(0);
    await expect.poll(() => asks.filter((a) => a === "enter" || a === "leave"), { message: "counted in, then told you've left", timeout: 20_000 }).toEqual(["enter", "leave"]);
    await expect.poll(fade, { message: "the black lifts", timeout: 10_000 }).toBe(0);
    await expect(room).toHaveAttribute("data-part", "landing");
    await expect(room).toHaveAttribute("data-ready", "1");
    // (Still a room you can walk in and leave: the stairs' card opens again.)
    await page.waitForTimeout(600);
    await expect(async () => {
      const at = await shopAt("front");
      expect(at).not.toBeNull();
      await page.mouse.click(at!.x, at!.y);
      await expect(page.getByRole("dialog", { name: "Stairs", exact: true })).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 30_000 });
  });
}
