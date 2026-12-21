import { readFileSync, statSync } from "node:fs";
import { expect, type Page, type Route } from "@playwright/test";
import { RECLUSE_MUSIC, TOWN_BAKED_FALLBACK, TOWN_PICTURES } from "@chessroyale/core";
import { asAdmin, asSignedIn, leaveQueue, pickMode, tapInTown, test } from "./helpers.ts";
import type { TownManifest } from "../packages/app/src/town/manifest.ts";
import { ALL_HOMES } from "../packages/app/src/town/world.ts";
import { unpng } from "../scripts/png.ts";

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
 * Split from e2e/town-street.spec.ts (Dec 2, for CI's shards): the loading. The loading screen, by district, the town doubled, the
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
type Hooks = {
  __townAt?: (k: string, id?: unknown) => { x: number; y: number } | null;
  __townGlide?: (to: string | readonly [number, number]) => void;
  __townCam?: () => { zoom: number; zoomTarget: number; focus: number[] };
  __townBossBack?: (id: string) => boolean;
};

/**
 * What the GPU should hold for each picture a town's loading screen puts in place, in its order, worked out from the build's own
 * files (dist/town-pictures: order.json's list for this town, the manifest's places, the pages' pixels): each picture's size and
 * texels (its colors multiplied into its alpha, as the browser uploads them), hashed as the painter hashes what it holds
 * (paint-gl.ts `texels`, behind `__townPictureSum(true)`).
 */
function bakedTexels(kind: "player" | "admin"): number[] {
  const dir = "packages/app/dist/town-pictures";
  const order = JSON.parse(readFileSync(`${dir}/order.json`, "utf8")) as Record<"player" | "admin", number[]> & { manifest: string };
  const m = JSON.parse(readFileSync(`${dir}/${order.manifest}`, "utf8")) as TownManifest;
  const names = Object.keys(m.pictures);
  const pages = new Map<number, ReturnType<typeof unpng>>();
  return order[kind].map((i) => {
    const [f, x, y, w, h] = m.pictures[names[i]!]!;
    let pg = pages.get(f);
    if (!pg) pages.set(f, (pg = unpng(readFileSync(`${dir}/${m.files[f]!.name}`))));
    const d = pg.data;
    let k = Math.imul(Math.imul(0x811c9dc5 ^ w, 16777619) ^ h, 16777619);
    for (let yy = 0; yy < h; yy++)
      for (let xx = 0, o = ((y + yy) * pg.w + x) * 4; xx < w; xx++, o += 4) {
        const a = d[o + 3]!;
        const pre = (c: number) => Math.round((c * a) / 255);
        k = Math.imul(k ^ (pre(d[o]!) | (pre(d[o + 1]!) << 8) | (pre(d[o + 2]!) << 16) | (a << 24)), 16777619);
      }
    return k >>> 0;
  });
}

// (Dec 7, ?engine=old, our own switch for now: the world engine has no atlas, districts or picture service: this test is of the old renderer's own, and goes with its code)
test("the town's loading screen (Eric, Nov 11: \"loads it all in at once and then it stays there\"): its bar fills and goes, then walking across the town at night among the bots and a crowd's tags (Nov 26), a full turn and zooming in and out paint nothing new, upload nothing (Nov 25) and start no atlas page again, on a first visit and a second (both load the build's baked pictures, Nov 28); a lost context brings the card back until every picture is on the GPU again", { tag: "@phone-only" }, async ({ page }) => {
  type R = { __townReport: () => { state: string; summary: { frames: number; bakes: number; resets: number; uploads: number; uploadsBy: [string, number][]; between: { made: number; madeMs: number; ups: number; upMs: number } } | null } | null; __townTags: () => { text: string; size: number; made: number }[]; __townYou: () => { moving: boolean } | null; __townHeading: (d: number | null) => void; __townWalk: (s: readonly [number, number]) => boolean; __townHush: (on: boolean) => void; __townChips: () => { faces: number }; __townPaint: () => { loading: boolean; lost: boolean; resets: number; loadSteps: { line: string }[]; atlas: { kept: number; keptPages: number; unkept: number; groups: { pages: number; pictures: number; px: number }[] }; service: { ready: number[]; waiting: number; stuck: number; evicted: number; failed: number; close: number }; pictures: { baked: boolean; open: boolean; count: number } } };
  const errors = watchErrors(page);
  const bar = page.locator(".town-loading").getByRole("progressbar", { name: "Loading Chess Town" });
  // The bar's share as it shows (sampled every frame until it goes): it only goes up. And the step named under it (Nov 14), each new one.
  await page.addInitScript(() => {
    const seen: number[] = ((window as unknown as { __bar: number[] }).__bar = []);
    const steps: string[] = ((window as unknown as { __steps: string[] }).__steps = []);
    const f = () => {
      const v = document.querySelector(".town-loading [role=progressbar]")?.getAttribute("aria-valuenow");
      if (v !== null && v !== undefined) seen.push(Number(v));
      const step = document.querySelector(".town-loading .boss-loading-note")?.textContent;
      if (step && steps.at(-1) !== step) steps.push(step);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await asAdmin(page);
  // (At night, Nov 26: Eric's laptop's 1,211 uploads in 16.7 s of walking were the windows' lights, each baked and uploaded as it first
  // shone; by day none shine. A crowd: more tags than the bots'. A run of 120 s, not the report's 30 (Nov 26): the town's steps are
  // capped at 0.1 s, so on a CI runner drawing two software-WebGL towns at once, at 4 fps, the roam took 40 s, the run ended itself
  // and Done was greyed; every frame of the roam is recorded now, checked below as Done is pressed.)
  const at = "/town?engine=old&sky=night&crowd=12&report=120";
  await page.goto(at);
  await expect(bar).toBeVisible({ timeout: 30_000 });
  // (Dec 6, audit pass 3 item 44) The town's box resized under the loading card (iOS's address bar, the town chat's keyboard) draws
  // nothing yet: drawn, a town not yet built threw "the roof … isn't baked" (`errors`, checked at the end).
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: vp.width, height: vp.height - 60 });
  await page.evaluate(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go))));
  await page.setViewportSize(vp);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page.locator(".town-loading")).toHaveCount(0);
  const shares = await page.evaluate(() => (window as unknown as { __bar: number[] }).__bar);
  expect(shares.length, "the bar showed").toBeGreaterThan(0);
  expect(shares.every((v, i) => i === 0 || v >= shares[i - 1]!), `the bar only goes up: ${shares.join(",")}`).toBe(true);
  // (Its lines, Dec 8: each piece of the load and each district's pictures as they land, load-steps.ts.)
  const steps = await page.evaluate(() => (window as unknown as { __steps: string[] }).__steps);
  expect([steps[0], steps.at(-1)], `its lines, in order: ${steps.join(" / ")}`).toEqual(["Loading the town's pictures…", "Building the town…"]);
  const paint = await page.evaluate(() => (window as unknown as R).__townPaint());
  // (Every line it said, some in the same frame: a line for each piece and each district.)
  expect(paint.loadSteps.length, "a line for each piece and district").toBeGreaterThan(15);
  expect(paint.loading).toBe(false);
  expect(paint.atlas.kept, "the town's pictures kept").toBeGreaterThan(1000);
  expect(paint.atlas.unkept, "all of them").toBe(0);
  // (Nov 28, phase 2) What the device makes itself comes through the picture service, onto atlas pages of its own: the labels (group
  // 1) and the pawns, outfits and sky (group 2), all there before the first frame. The text is one picture a name, scaled by the GPU:
  // on a phone 8.7 million pixels until then (a picture for each of a tag's five sizes and a name's nine), about 1.5 million now with
  // this crowd's tags.
  expect(paint.atlas.groups[1]!.pictures, "the labels' pictures, on their own pages").toBeGreaterThan(40);
  expect(paint.atlas.groups[2]!.pictures, "the pawns', outfits' and sky's pictures, on theirs").toBeGreaterThan(10);
  // (A 1x screen keeps a picture for every size a label shows at, `picOneSizeFrom`: scaled down there, small text goes dim.)
  const oneSize = test.info().project.name === "phone";
  expect(paint.atlas.groups[1]!.px, "the text's pixels").toBeLessThan(oneSize ? 2_500_000 : 4_500_000);
  expect({ stuck: paint.service.stuck, evicted: paint.service.evicted }, "none waited for room, none was let go to make any").toEqual({ stuck: 0, evicted: 0 });
  // (The delta review of phase 2) The statues' close-ups are made under the loading card too, both ready as it lifts: this roam never
  // comes to a statue, and asked for only as you walk up to one their long steps would run between the glide's frames.
  expect(paint.service.close, "the statues' close-ups ready as the card lifts").toBe(2);
  const tags = (await page.evaluate(() => (window as unknown as R).__townTags())).filter((t) => t.made);
  expect(tags.length, "tags drawn in the first frame").toBeGreaterThan(0);
  if (oneSize) expect([...new Set(tags.map((t) => t.made))], `every tag from its one picture, made at 12 px, drawn at ${[...new Set(tags.map((t) => t.size))].sort().join(", ")}`).toEqual([12]);
  else expect(tags.filter((t) => t.made !== t.size), "on a 1x screen every tag from a picture made at the size it's drawn at").toEqual([]);
  // (Nov 28, phase 1) None of them painted here: the build's baked files, fetched and uploaded whole (town/baked.ts), then their decoded
  // copies let go: the GPU holds them (phase 1c).
  expect({ baked: paint.pictures.baked, open: paint.pictures.open }, "the first visit loads the build's baked pictures, and lets their decoded files go once uploaded").toEqual({ baked: true, open: false });
  // (Phase 3: 1,645, with one painting a roof and no wall again a step darker; over 2,300 until then.)
  expect(paint.pictures.count, "pictures the loading screen put in place").toBeGreaterThan(1400);
  // Walking, then a full turn on the spot (360° in about 2 s), then zooming in and out: nothing painted, nothing uploaded (Eric's laptop,
  // Nov 25: "1063 uploads" in 15 s of walking, every worst frame one with uploads), no page started again. (The bosses hushed: a line
  // said is a new picture, its bubble, the one thing made as it comes.)
  const roam = async (visit: string) => {
    await page.evaluate(() => (window as unknown as R).__townHush(true));
    // Across the town (Nov 26): the square, the park, the east homes, north, round to the west (a new area's lights and tags on the way).
    for (const sq of [[24, 30], [36, 30], [39, 12], [17, 9], [5, 27]] as const) {
      await page.evaluate((s) => (window as unknown as R).__townWalk(s), sq);
      await page.waitForTimeout(300);
      await page.waitForFunction(() => !(window as unknown as R).__townYou()?.moving, null, { timeout: 8000 }).catch(() => undefined);
    }
    await page.evaluate(() => {
      const w = window as unknown as R & { __spin?: boolean };
      let h = 0;
      let last = performance.now();
      w.__spin = true;
      const f = (now: number) => {
        if (!w.__spin) return;
        h += (180 * (now - last)) / 1000;
        last = now;
        w.__townHeading(h);
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await page.waitForTimeout(2200);
    await page.evaluate(() => ((window as unknown as { __spin: boolean }).__spin = false));
    await page.evaluate(() => (window as unknown as R).__townHeading(null));
    for (const z of ["Zoom in", "Zoom out", "Zoom in"]) {
      await page.getByRole("button", { name: z, exact: true }).click();
      await page.waitForTimeout(900);
    }
    expect((await page.evaluate(() => (window as unknown as R).__townReport()))!.state, `${visit}: still recording as the roam ends (all of it in the run)`).toBe("rec");
    await page.locator(".tfr-pill").getByRole("button", { name: "Done" }).click();
    const s = (await page.evaluate(() => (window as unknown as R).__townReport()))!.summary!;
    expect(s.frames, `${visit}: frames recorded`).toBeGreaterThan(10);
    expect(s.bakes, `${visit}: pictures painted after the loading screen`).toBe(0);
    expect(s.uploads, `${visit}: pictures uploaded after the loading screen (${(s.uploadsBy ?? []).map(([k, n]) => `${k} ${n}`).join(", ")})`).toBe(0);
    expect(s.resets, `${visit}: atlas pages started again`).toBe(0);
    const after = await page.evaluate(() => (window as unknown as R).__townPaint());
    expect(after.resets).toBe(0);
    // (Nov 28, phase 2; its review) And none between frames either. The painter can't upload inside a frame any more, so `uploads`
    // above is always 0: this is the check behind "load first, then show". The roam needs nothing new (the bosses are hushed, so no
    // line's bubble is asked for; the statues' close-ups are made under the loading card): a picture the load forgot (the night's
    // clouds, a crowd's tags) would be made and uploaded a slice after it came into view, and counted here.
    expect(s.between.ups, `${visit}: pictures uploaded between frames after the loading screen (${s.between.made} made in ${Math.round(s.between.madeMs)} ms, ${s.between.ups} uploaded in ${Math.round(s.between.upMs)} ms)`).toBe(0);
    expect({ stuck: after.service.stuck, evicted: after.service.evicted, unkept: after.atlas.unkept, failed: after.service.failed }, `${visit}: pictures that waited for room, were let go to make some, or couldn't be made`).toEqual({ stuck: 0, evicted: 0, unkept: 0, failed: 0 });
    // (Nov 28) The chips' faces: each place's drawn once, on a canvas of its own, however often the chips changed places on the way
    // (until then a chip's one canvas was cleared and drawn again at every change: 151 times on a walk like this one, where 15 places
    // had a chip). Every home and the Colosseum, at most.
    const faces = (await page.evaluate(() => (window as unknown as R).__townChips())).faces;
    expect(faces, `${visit}: chips' faces drawn`).toBeGreaterThan(4);
    expect(faces, `${visit}: chips' faces drawn, one a place at most`).toBeLessThanOrEqual(ALL_HOMES.length + 1);
  };
  // (Nov 25; Nov 28, phase 1c) The context lost and back: nothing is drawn until the town's pictures are on the GPU again. Its loading
  // card comes back up while its files are fetched again (their decoded copies were let go once uploaded: the service worker has them)
  // and everything is uploaded as on the loading screen. Then what the GPU holds for every picture is what it held before.
  const lossCheck = async (visit: string) => {
    type S = { __townPictureSum: (each: boolean) => { each: number[] | null } };
    const sums = () => page.evaluate(() => (window as unknown as S).__townPictureSum(true).each!);
    await page.evaluate(() => (window as unknown as { __townHold: (on: boolean) => void }).__townHold(true));
    // (Nov 28, phase 2) And what the device made itself (the labels, the pawns, the sky): the picture service's, on its own pages.
    const made = () => page.evaluate(() => (window as unknown as R).__townPaint().atlas.groups.slice(1).map((g) => g.pictures));
    await expect.poll(() => page.evaluate(() => (window as unknown as R).__townPaint().service.waiting), { message: `${visit}: the picture service at rest`, timeout: 15_000 }).toBe(0);
    const madeBefore = await made();
    const before = await sums();
    expect(before.every((k) => k !== 0), `${visit}: every kept picture on the GPU`).toBe(true);
    const card = await page.evaluate(async () => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.town-canvas")!;
      const ext = (cv.getContext("webgl2") as WebGL2RenderingContext).getExtension("WEBGL_lose_context")!;
      const lost = new Promise((ok) => cv.addEventListener("webglcontextlost", ok, { once: true }));
      ext.loseContext();
      await lost;
      await new Promise((ok) => setTimeout(ok, 50));
      const back = new Promise((ok) => cv.addEventListener("webglcontextrestored", ok, { once: true }));
      ext.restoreContext();
      await back;
      // (The card is up from the moment the context is back, and until then every picture is off the GPU.)
      await new Promise((ok) => requestAnimationFrame(ok));
      return { card: !!document.querySelector(".town-loading [role=progressbar]"), lost: (window as unknown as R).__townPaint().lost };
    });
    expect(card, `${visit}: the context back, the loading card up again and nothing drawn yet`).toEqual({ card: true, lost: true });
    await expect.poll(() => page.evaluate(() => (window as unknown as R).__townPaint().lost), { message: `${visit}: the pictures on the GPU again`, timeout: 30_000 }).toBe(false);
    await expect(page.locator(".town-loading")).toHaveCount(0);
    expect(await sums(), `${visit}: every picture on the GPU again, as before the context was lost`).toEqual(before);
    expect(await made(), `${visit}: and every picture the device made, uploaded again under the card`).toEqual(madeBefore);
    expect((await page.evaluate(() => (window as unknown as R).__townPaint())).pictures.open, `${visit}: the files' decoded copies let go again`).toBe(false);
    await page.evaluate(() => (window as unknown as { __townHold: (on: boolean) => void }).__townHold(false));
  };
  await roam("the first visit");
  await lossCheck("the first visit");
  // The second visit: the same files (the service worker's kept copies now), uploaded whole again (paint-gl.ts `adopt`), and the labels
  // made again; the same.
  await page.goto(at);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  expect((await page.evaluate(() => (window as unknown as R).__townPaint())).pictures.baked, "the second visit loads the baked pictures too").toBe(true);
  await roam("the second visit");
  await lossCheck("the second visit");
  expect(errors).toEqual([]);
});

/**
 * The build's baked town, kept by the service worker (Nov 28, phase 1b: sw-template.js TOWN_FILE, town/baked-files.ts). Home fetches
 * this town's files when idle, before any visit to the town; they're in the worker's cache then, each under its contents' name, and the
 * town loads them.
 */
/**
 * The town loads by district (Nov 29, the town's structure, phase 4, job C: town/district-load.ts,
 * docs/decisions/2026-11-29-town-loads-by-district.md). Today every district is within the camera's reach of the plan's start (24 to 46
 * squares of a town 54 across), so an ordinary load is every full page and no far copy. `?townreach=N` (a test switch) takes the reach
 * as N squares, `?townat=c,r` starts you on a square and `?townpages=N` sets the atlas pages the town's own pictures may fill: the town
 * as it will load once it's bigger than the camera's reach.
 */
// (Dec 7, ?engine=old, our own switch for now: districts are the old renderer's own loading (the engine loads the whole town once); this test goes with its code)
test("by district (Nov 29, phase 4, job C): an ordinary load holds every district in full and no far copy; with a short reach the districts out of it are in from afar before the loading card lifts, none with nothing, and their full pages go up between frames until every picture is on the GPU as an ordinary load has it; with too little room the farthest stay from afar, and one's page goes for a nearer one's", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  type Town = { room: number; files: number; far: number; soft: number; bare: number; farDraws: number };
  type W = { __townPaint: () => { uploads: number; inFrames: number; resets: number; pictures: { open: boolean; files: number }; districts: { full: string[]; far: string[]; bare: string[]; busy: string | null }; atlas: { keptPages: number; town: Town } }; __townPictureSum: (each: boolean) => { n: number; each: number[] } };
  const errors = watchErrors(page);
  const paint = () => page.evaluate(() => (window as unknown as W).__townPaint());
  const each = () => page.evaluate(() => (window as unknown as W).__townPictureSum(true).each);
  const open = async (query: string) => {
    await page.goto(`/town?engine=old&sky=day${query}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  };
  /** Waits until no district is coming in and none has for three seconds (between two jobs there's a moment with none under way). */
  const atRest = async () => {
    let same = 0;
    let last = "";
    await expect(async () => {
      await page.waitForTimeout(750);
      const d = (await paint()).districts;
      const now = d.busy === null ? d.full.join() : "";
      same = now && now === last ? same + 1 : 0;
      last = now;
      expect(same, `districts at rest (${d.busy ?? "none"} coming in)`).toBeGreaterThanOrEqual(4);
    }).toPass({ timeout: 150_000, intervals: [0] });
    return paint();
  };
  // An ordinary load, from the plan's start: all twelve districts in full, no far copy fetched or held, nothing drawn from one.
  await open("");
  const whole = await paint();
  expect([whole.districts.full.length, whole.districts.far, whole.districts.bare, whole.districts.busy]).toEqual([12, [], [], null]);
  expect(whole.atlas.town, "every file a full page, every picture in full").toMatchObject({ far: 0, soft: 0, bare: 0, farDraws: 0 });
  expect(whole.atlas.keptPages, "the town's own atlas pages, as before it loaded by district").toBeLessThanOrEqual(TOWN_PICTURES.atlasPages);
  const texels = await each();
  expect(texels.filter((t) => !t).length, "pictures the GPU doesn't hold in full").toBe(0);

  // A short reach, from the south-west corner, with room for everything: the north and the park are out of it. Before the card lifts
  // each is there from afar (its far copy; none of its pictures with nothing), and what's near is in full.
  const corner = "&townat=6,6&townreach=4";
  await open(`${corner}&townpages=8`);
  const first = await paint();
  // (Six of them as the card lifts: the nearest may have come in full by the time this reads it.)
  expect(first.districts.far.length, `districts from afar: ${first.districts.far}`).toBeGreaterThanOrEqual(4);
  expect(first.districts.bare, "districts with neither copy").toEqual([]);
  expect(first.districts.full).toEqual(expect.arrayContaining(["meadow-w", "south-w"]));
  expect(first.atlas.town.far, "far copies on the GPU").toBeGreaterThanOrEqual(6);
  expect(first.atlas.town.soft, "pictures held from afar only").toBeGreaterThan(100);
  expect(first.atlas.town.bare, "pictures with neither copy on the GPU").toBe(0);
  expect(first.pictures.files, "fewer files than an ordinary load's, not more").toBeLessThanOrEqual(whole.pictures.files);
  // Then the rest come in, nearest first, between frames: never an upload inside one (the painter's running total over every frame
  // since the load), no page started again, no picture ever bare.
  let bare = 0;
  await expect
    .poll(
      async () => {
        const p = await paint();
        bare += p.atlas.town.bare + p.districts.bare.length;
        return [...p.districts.far, ...p.districts.bare];
      },
      { timeout: 120_000, intervals: [250], message: "districts still from afar" },
    )
    .toEqual([]);
  const all = await paint();
  expect([all.inFrames + all.resets, bare, all.atlas.town.soft, all.atlas.town.farDraws, all.pictures.open], "uploads inside frames, bare pictures, pictures from afar, decoded files open").toEqual([0, 0, 0, 0, false]);
  // (A page that went up a strip a slice holds the very texels one uploaded whole does.)
  expect(await each(), "what the GPU holds for each picture, as an ordinary load has it").toEqual(texels);

  // Too little room for them all (5 pages): what's near comes in, the farthest stay from afar, and nothing is tried over and over.
  await open(`${corner}&townpages=5`);
  const tight = await atRest();
  expect(tight.districts.far.length, `districts left from afar: ${tight.districts.far}`).toBeGreaterThanOrEqual(1);
  expect(tight.districts.far.every((d) => d.startsWith("north") || d.startsWith("park")), `the farthest ones: ${tight.districts.far}`).toBe(true);
  expect([tight.atlas.keptPages, tight.atlas.town.bare, tight.districts.bare]).toEqual([5, 0, []]);
  // The camera taken to the Colosseum's plaza, at the far end: its district's page comes in, and one behind you goes for it (its far
  // copy stays: still none bare).
  const gone = tight.districts.far.filter((d) => d.startsWith("north"));
  expect(gone.length, "a northern district is from afar").toBeGreaterThanOrEqual(1);
  await page.evaluate(() => (window as unknown as Hooks).__townGlide?.([27, 44]));
  await expect.poll(async () => (await paint()).districts.full, { timeout: 120_000, intervals: [500], message: "the Colosseum's district in full" }).toContain("north-c");
  const swapped = await atRest();
  expect(swapped.districts.far.some((d) => tight.districts.full.includes(d)), `a district in full before is from afar now: ${swapped.districts.far}`).toBe(true);
  expect([swapped.atlas.keptPages, swapped.atlas.town.bare, swapped.districts.bare, swapped.inFrames, swapped.resets]).toEqual([5, 0, [], 0, 0]);
  expect(errors).toEqual([]);
});

/**
 * The town doubled (Nov 29, the town's structure, phase 4, job D: docs/areas/town-square.md "The town doubled"). `?towndouble` (a test
 * switch, in a build that baked it: `TOWN_DOUBLED=1`, as the e2e's builds are) is the town twice, side by side (town/plan.ts
 * `doublePlan`), the second half's pictures its own files. What keeps a bigger town's frame and load what they are, by numbers (the
 * times are `@perf`'s, e2e/perf.spec.ts "Chess Town doubled").
 */
// (Dec 7, ?engine=old, our own switch for now: the doubled town's grid and atlas are the old renderer's own (the engine builds the whole town once); this test goes with its code)
test("the town doubled (Nov 29, phase 4, job D): twice the boxes and things, yet a frame plans and places about what today's does; the loading card waits for the districts in reach in full and the rest from afar; a walk over the seam into the second half draws none from afar and uploads nothing inside a frame", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  type Grid = { boxes: number; allBoxes: number; still: number; allStill: number; missed: unknown[] };
  type W = {
    __townGrid: () => Grid;
    __townHush: (on: boolean) => void;
    __townWalk: (s: readonly [number, number]) => boolean;
    __townYou: () => { moving: boolean } | null;
    __townPaint: () => { inFrames: number; resets: number; districts: { full: string[]; far: string[]; first: { full: number; far: number; files: number } }; atlas: { keptPages: number; town: { bare: number; farDraws: number; farTotal: number } } };
  };
  const errors = watchErrors(page);
  const open = async (query: string) => {
    await page.goto(`/town?engine=old&sky=day${query}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    return page.evaluate(() => [(window as unknown as W).__townGrid(), (window as unknown as W).__townPaint()] as const);
  };
  const [today, todays] = await open("");
  const [grid, paint] = await open("&towndouble");
  const first = paint.districts.first;
  expect(first.full + first.far, "the doubled town's 24 districts: if not, the test plan isn't baked (a build without TOWN_DOUBLED=1) or the switch didn't take").toBe(24);
  // Twice the town; a frame's share of it is the camera's reach (the grid), which today's town, 54 across, is narrower than.
  expect([grid.allBoxes, grid.missed], "the doubled town's boxes; what the grid left out").toEqual([2 * today.allBoxes, []]);
  expect(grid.allStill, "its things that stand still").toBeGreaterThan(1.9 * today.allStill);
  expect([grid.boxes / today.boxes, grid.still / today.still].map((x) => +x.toFixed(2)).every((x) => x < 1.3), `boxes planned ${grid.boxes} against ${today.boxes}, things placed ${grid.still} against ${today.still}`).toBe(true);
  // The card: every district there (24), those out of reach from afar, none bare; more files than today's, and the atlas's pages for them.
  expect([paint.atlas.town.bare, paint.atlas.town.farTotal], "bare pictures, pictures drawn from a far copy so far").toEqual([0, 0]);
  expect(first.far, "districts out of the camera's reach at the start: from afar under the card").toBeGreaterThanOrEqual(2);
  expect(first.files, "files the card waited for, against today's").toBeGreaterThan(todays.districts.first.files);
  expect(paint.atlas.keptPages, "the atlas pages the doubled town's own pictures fill (docs/areas/town-square.md: what must grow)").toBeLessThanOrEqual(9);
  // The walk: down the promenade and east along South Street, over the seam (column 54) into the second half.
  await page.evaluate(() => (window as unknown as W).__townHush(true));
  let bare = 0;
  for (const sq of [[22, 14], [60, 14]] as const) {
    expect(await page.evaluate((s) => (window as unknown as W).__townWalk(s), sq), `a way to (${sq})`).toBe(true);
    await expect
      .poll(
        async () => {
          const [p, g, moving] = await page.evaluate(() => [(window as unknown as W).__townPaint(), (window as unknown as W).__townGrid(), !!(window as unknown as W).__townYou()?.moving] as const);
          bare += p.atlas.town.bare;
          expect(g.missed).toEqual([]);
          return moving ? null : await you(page);
        },
        { timeout: 120_000, intervals: [500], message: `walking to (${sq})` },
      )
      .toEqual([...sq]);
  }
  const end = await page.evaluate(() => (window as unknown as W).__townPaint());
  // Running totals since the town opened (`inFrames`, `farTotal`), so no frame of the walk goes unread.
  expect([end.inFrames + end.resets, bare, end.atlas.town.farTotal], "uploads inside frames, bare pictures, pictures drawn from a far copy on the walk").toEqual([0, 0, 0]);
  expect(end.districts.full, "the second half's districts round you, in full").toEqual(expect.arrayContaining(["south-w-2", "meadow-w-2"]));
  expect(end.atlas.keptPages).toBeLessThanOrEqual(9);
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
   * docs/decisions/2026-11-28-town-load-baked.md, 2026-11-28-town-no-device-painting.md). What the GPU holds for every picture the
   * loading screen put in place is the build's own file's pixels (`bakedTexels`: worked out here from dist/town-pictures; that those
   * are the painting code's, packages/app/test/town-bake.test.ts). Nothing is painted on the device since phase 1c: a file that fails
   * once is asked for again and the town loads; one that keeps failing, and the card says the town didn't load, with Retry.
   */
  for (const kind of ["player", "admin"] as const)
// (Dec 7, ?engine=old, our own switch for now: the world engine has no atlas, districts or picture service: this test is of the old renderer's own, and goes with its code)
    test(`the town loads the build's baked pictures (Nov 28): ${kind === "admin" ? "an admin" : "a player"}'s town its own files alone, its sidekicks' frames among them, and what the GPU holds for each picture is its file's pixels; a file that fails once is asked for again; one that keeps failing: "The town didn't load. Please retry." with Retry, never a half town`, { tag: "@phone-only" }, async ({ page }) => {
      type P = { __townPictureSum: (each?: boolean) => { n: number; each: number[] | null }; __townPaint: () => { pictures: { baked: boolean; files: number; bytes: number; open: boolean }; atlas: { unkept: number; groups: { pages: number }[] } } };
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
      await page.goto("/town?engine=old&sky=day&dungeon=0");
      await ready();
      const paint = await page.evaluate(() => (window as unknown as P).__townPaint());
      expect(paint.pictures, "the town loaded the build's baked pictures, and let their decoded files go once uploaded").toMatchObject({ baked: true, open: false });
      expect(paint.pictures.files, "files fetched").toBe(pngs.length);
      expect(paint.pictures.files, "files fetched").toBeGreaterThan(20);
      expect(pngs.filter((n) => n.includes(kind === "admin" ? ".player." : ".admin.")), "files only the other town draws").toEqual([]);
      // (The ladder's fourteen and the shop's penguin, both ways (Dec 17); an admin's town has Rivet's and Tick's too, the admins-first bosses' kids.)
      expect(pngs.filter((n) => n.startsWith("sidekick-")).length, "the sidekicks' frames: a file each").toBe(kind === "admin" ? 18 : 16);
      expect(pngs.filter((n) => n.startsWith("sidekick-shoppenguin")).length, "the shop's penguin, both ways").toBe(2);
      expect(pngs.filter((n) => n.startsWith("sidekick-timber.")).length, "Rivet's, Timber's kid").toBe(kind === "admin" ? 1 : 0);
      expect(paint.atlas.unkept, "pictures the atlas couldn't keep").toBe(0);
      // (Nov 28, phase 3: one painting a roof, and the darker step in the shader, not a second copy of every wall. A player's town's own
      // pictures took 10 atlas pages until then, 16 MB each on the GPU.)
      expect(paint.atlas.groups[0]!.pages, "atlas pages of the town's own pictures").toBeLessThanOrEqual(7);
      if (kind === "player") await expect.poll(saved, { message: "the town this device saved before, let go" }).toEqual({ pictures: false, tops: false });
      // What the GPU holds for every picture the loading screen put in place, in its order: the build's files' pixels.
      const want = bakedTexels(kind);
      const got = (await page.evaluate(() => (window as unknown as P).__townPictureSum(true))).each!;
      // (Phase 3: 1,530 a player's; 2,250 until then.)
      expect(want.length, "pictures the loading screen put in place").toBeGreaterThan(1400);
      expect(got.length, "as many as the build's list for this town").toBe(want.length);
      expect(got.flatMap((k, i) => (k === want[i] ? [] : [i])).slice(0, 5), "pictures the GPU holds otherwise than the build's files have them").toEqual([]);
      // One file failing once (a hiccup): asked for again, and the town loads all the same. Nothing to report.
      const files = [...new Set(pngs)];
      Object.assign(fail, { name: files[3]!, times: 1 });
      pngs.length = 0;
      await page.goto("/town?engine=old&sky=day&dungeon=0");
      await ready();
      expect(pngs.filter((n) => n === fail.name).length, "the file that failed once: asked for twice").toBe(2);
      expect((await page.evaluate(() => (window as unknown as P).__townPaint())).pictures.baked).toBe(true);
      expect(reported).toEqual([]);
      // One file failing every time: asked for three times, then the town's box says it didn't load, with Retry, and nothing else:
      // never a half town (and nothing is painted here instead, as until phase 1c).
      Object.assign(fail, { name: files[5]!, times: Infinity });
      pngs.length = 0;
      await page.goto("/town?engine=old&sky=day&dungeon=0");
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
