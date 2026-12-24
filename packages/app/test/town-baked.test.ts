import { afterEach, describe, expect, it, vi } from "vitest";
import { loadBaked, settledOrStalled, type Baked, type BakedNet, type NetAsk } from "../src/town/baked.ts";
import { Pictures, packPictures, type Page, type PageIO, type PicSource } from "../src/town/keep-pictures.ts";
import { BAKED_NAME, aheadOf, districtFiles, districtsOf, filesOf, manifestFrom, type TownManifest } from "../src/town/manifest.ts";
import { FileRoom, countPages } from "../src/town/paint-gl.ts";
import { ATLAS } from "../src/town/paint.ts";

/**
 * The town loads the build's baked pictures (Nov 28, the town's structure, phase 1: town/baked.ts, town/manifest.ts,
 * docs/decisions/2026-11-28-town-load-baked.md, 2026-11-28-town-no-device-painting.md): the manifest read and checked, this town's
 * files fetched and decoded, each picture a canvas standing in for it by name, the files placed whole on the atlas's layers, then let
 * go and fetched again after a lost context; a file that fails asked for again, twice; and anything still odd gives nothing at all
 * and says why (the loading card then says the town didn't load: the device paints nothing since phase 1c).
 */
const H = "0123456789ab";
/**
 * A small town: a home both towns draw (in the start district), a row only a player's draws and an admin's home (in another), and a
 * sidekick's frames (common's); then the districts' far copies (phase 4: one a district and its towns), each picture's far copy and
 * its place there after its place.
 */
const manifest = (): TownManifest => ({
  v: 5,
  start: "mid",
  files: [
    { name: `home-a.mid.${H}.png`, group: "home:a", district: "mid", towns: ["player", "admin"], w: 200, h: 100, bytes: 3000 },
    { name: `row-x-n.east.player.${H}.png`, group: "row:x:N", district: "east", towns: ["player"], w: 300, h: 50, bytes: 1000 },
    { name: `home-b.east.admin.${H}.png`, group: "home:b", district: "east", towns: ["admin"], w: 120, h: 80, bytes: 500 },
    { name: `sidekick-moo.common.admin.${H}.png`, group: "sidekick:moo", district: "common", towns: ["admin"], w: 136, h: 68, bytes: 700 },
    { name: `far.mid.${H}.png`, group: "far", district: "mid", far: true, towns: ["player", "admin"], w: 100, h: 50, bytes: 900 },
    { name: `far.east.player.${H}.png`, group: "far", district: "east", far: true, towns: ["player"], w: 150, h: 25, bytes: 300 },
    { name: `far.east.admin.${H}.png`, group: "far", district: "east", far: true, towns: ["admin"], w: 60, h: 40, bytes: 200 },
  ],
  pictures: {
    "a#0": [0, 2, 2, 40, 30, 4, 2, 2],
    // (The same pixels as a#0: one place, two names.)
    "a#1": [0, 2, 2, 40, 30, 4, 2, 2],
    "roof:a/0": [0, 50, 2, 60, 60, 4, 26, 2],
    "glow:a": [0, 120, 2, 20, 20, 4, 60, 2],
    "x#0": [1, 2, 2, 100, 40, 5, 2, 2],
    "b#0": [2, 2, 2, 50, 50, 6, 2, 2],
    "sidekick:moo:idle#0": [3, 2, 2, 64, 64],
    "sidekick:moo:idle#1": [3, 70, 2, 64, 64],
  },
  roofs: { "roof:a": [0, 0, 0, 30, 30, 0.5, 1.5, 0, 0, 30, 20, 20, -1, 2], "roof:none": [] },
  glows: { "glow:a": [0, 0, 5, 6, 21.5, 5, 0], "glow:none": [] },
  anims: { a: [100, 200], x: [1000], b: [1000] },
  tops: { "box-a": 41.5 },
  rows: { a: 3 },
});

const closed: string[] = [];
type Stand = { width: number; height: number; cuts: string[]; source: () => PicSource | null };
/** What a stand-in was last filled from: its page and place there, "gpu" for pixels read back; none: nowhere to read it. */
const cutsOf = (c: unknown) => (c as Stand).cuts;
/**
 * Files as blobs naming themselves; decoding gives a page of the manifest's size (or `width`; or fails, `fail` times at most if
 * `failTimes` is given); a stand-in keeps what gives its pixels, and `fill` notes where they came from.
 */
const io = (m: TownManifest, o: { fail?: string; failTimes?: number; width?: number } = {}): PageIO & { decodes: string[]; recut: string[] } => {
  const decodes: string[] = [];
  const recut: string[] = [];
  return {
    decodes,
    recut,
    decode: async (b) => {
      const name = await b.text();
      decodes.push(name);
      if (name === o.fail && (o.failTimes === undefined || decodes.filter((d) => d === name).length <= o.failTimes)) throw new Error("decode");
      const f = m.files.find((x) => x.name === name)!;
      let open = true;
      return { width: o.width ?? f.w, height: f.h, name, close: () => void (open && ((open = false), closed.push(name))) } as Page;
    },
    standIn: (w, h, source) => ({ width: w, height: h, cuts: [], source }) as unknown as HTMLCanvasElement,
    fill: (c) => {
      const from = (c as unknown as Stand).source();
      if (!from) return false;
      cutsOf(c).push("page" in from ? `${(from.page as Page & { name: string }).name}@${from.x},${from.y}` : "gpu");
      return true;
    },
    // (Asked to cut a stand-in again (one that was cut from its far copy): what it would be cut from now.)
    again: (c) => {
      const from = (c as unknown as Stand).source();
      recut.push(from && "page" in from ? `${(from.page as Page & { name: string }).name}@${from.x},${from.y}` : "none");
    },
  } as PageIO & { decodes: string[]; recut: string[] };
};
const net = (m: TownManifest | null, o: { missing?: string; missingTimes?: number; manifestFails?: number } = {}): BakedNet & { asked: string[]; manifests: number } => {
  const asked: string[] = [];
  const n = {
    asked,
    manifests: 0,
    manifest: async () => (++n.manifests <= (o.manifestFails ?? 0) ? null : m),
    file: async (name: string) => {
      asked.push(name);
      if (name === o.missing && (o.missingTimes === undefined || asked.filter((a) => a === name).length <= o.missingTimes)) throw new Error(`${name}: 404`);
      return new Blob([name]);
    },
  };
  return n;
};
/** (No wait between tries: the tests' clock.) */
const NOW = { retryMs: [0, 0] };

describe("the baked town's manifest (town/manifest.ts)", () => {
  it("reads the build's manifest as it is, and names files as the bake names them", () => {
    const m = manifest();
    expect(manifestFrom(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(BAKED_NAME.test(`manifest.${H}.json`)).toBe(true);
    expect(BAKED_NAME.test(`row-colosseum-row-s.player.${H}.png`)).toBe(true);
    for (const bad of ["order.json", "manifest.json", `../x.${H}.png`, `a/b.${H}.png`, `x.${H}.js`, `X.${H}.png`]) expect(BAKED_NAME.test(bad), bad).toBe(false);
  });
  it("anything else is no manifest: the app's page sent for a missing file, another version, a file's name that leaves the folder, a picture off its file, pieces not in sevens", () => {
    const broken: [string, (m: TownManifest) => unknown][] = [
      ["a page", () => "<!doctype html>"],
      ["nothing", () => null],
      ["another version", (m) => ({ ...m, v: 6 })],
      ["phase 4, job B's version (no places' top rows)", (m) => ({ ...m, v: 4, rows: undefined })],
      ["no places' top rows", (m) => ({ ...m, rows: undefined })],
      ["a top row that's no number", (m) => ({ ...m, rows: { a: "1" } })],
      ["phase 3's version (no districts, no far copies)", (m) => ({ ...m, v: 3 })],
      ["no start district", (m) => ({ ...m, start: undefined })],
      ["a file in no district", (m) => ({ ...m, files: [{ ...m.files[0]!, district: undefined }, ...m.files.slice(1)] })],
      ["a far copy that isn't marked as one is", (m) => ({ ...m, files: [...m.files.slice(0, 6), { ...m.files[6]!, far: 2 }] })],
      ["a far copy of common's", (m) => ({ ...m, files: [...m.files.slice(0, 6), { ...m.files[6]!, district: "common" }] })],
      ["a picture whose far copy is another district's", (m) => ({ ...m, files: [...m.files.slice(0, 6), { ...m.files[6]!, district: "mid" }] })],
      ["a picture whose far copy is for other towns than its file", (m) => ({ ...m, files: [...m.files.slice(0, 6), { ...m.files[6]!, towns: ["player", "admin"] }] })],
      ["a picture whose far copy is no far copy", (m) => ({ ...m, pictures: { ...m.pictures, "a#0": [0, 2, 2, 40, 30, 0, 2, 2] } })],
      ["a picture on a far copy", (m) => ({ ...m, pictures: { ...m.pictures, "a#0": [4, 2, 2, 40, 30, 4, 2, 2] } })],
      ["a district's picture on no far copy", (m) => ({ ...m, pictures: { ...m.pictures, "a#0": [0, 2, 2, 40, 30] } })],
      ["a picture off its far copy (half its size there, rounded up)", (m) => ({ ...m, pictures: { ...m.pictures, "a#0": [0, 2, 2, 40, 31, 4, 2, 35] } })],
      ["a far place for a picture of common's", (m) => ({ ...m, pictures: { ...m.pictures, "sidekick:moo:idle#0": [3, 2, 2, 64, 64, 6, 2, 2] } })],
      ["phase 1b's version (the sidekicks' sheets listed apart)", (m) => ({ ...m, v: 1, sheets: {} })],
      ["phase 2's version (a roof painted once a camera quarter, its faces whole and in triangles)", (m) => ({ ...m, v: 2, roofs: { "roof:a:flat": [[0, 0, 0, 30, 30, 0.5, 1.5]] } })],
      ["a roof's faces each a list of their own (phase 2's)", (m) => ({ ...m, roofs: { r: [[0, 0, 0, 30, 30, 0.5, 1.5]] } })],
      ["a part missing", (m) => ({ ...m, tops: undefined })],
      ["a name out of the folder", (m) => ({ ...m, files: [{ ...m.files[0]!, name: `../../api/x.${H}.png` }, ...m.files.slice(1)] })],
      ["a file of no size", (m) => ({ ...m, files: [{ ...m.files[0]!, w: 0 }, ...m.files.slice(1)] })],
      ["a town it doesn't know", (m) => ({ ...m, files: [{ ...m.files[0]!, towns: ["guest"] }, ...m.files.slice(1)] })],
      ["a picture off its file", (m) => ({ ...m, pictures: { ...m.pictures, "a#0": [0, 180, 2, 40, 30] } })],
      ["a picture on no file", (m) => ({ ...m, pictures: { ...m.pictures, "a#0": [9, 2, 2, 40, 30] } })],
      ["a roof's pieces not in sevens", (m) => ({ ...m, roofs: { r: [0, 0, 0, 30, 30, 0.5] } })],
      ["a glow's pieces not in sevens", (m) => ({ ...m, glows: { g: [0, 0, 5] } })],
      ["an animation of no frames", (m) => ({ ...m, anims: { a: [] } })],
      ["a top that's no number", (m) => ({ ...m, tops: { b: "1" } })],
    ];
    for (const [what, make] of broken) expect(manifestFrom(JSON.parse(JSON.stringify(make(manifest())) ?? "null")), what).toBeNull();
  });
  it("a town's files: the pages it draws from, its sidekicks' frames among them (phase 1c), never the other town's own, never a far copy (phase 4: the app loads as before)", () => {
    expect(filesOf(manifest(), "player")).toEqual([0, 1]);
    expect(filesOf(manifest(), "admin")).toEqual([0, 2, 3]);
  });
  it("the least a town's loading card waits for (phase 4; the bake's report): the start district's and common's pages, every other district's far copies", () => {
    expect(aheadOf(manifest(), "player")).toEqual([0, 5]);
    expect(aheadOf(manifest(), "admin")).toEqual([0, 3, 6]);
  });
  it("a town by district (phase 4, job C): its districts, and each one's full pages and far copies", () => {
    const m = manifest();
    expect([districtsOf(m, "player"), districtsOf(m, "admin")]).toEqual([["mid", "east"], ["mid", "east"]]);
    expect([districtFiles(m, "player", "east"), districtFiles(m, "player", "east", true), districtFiles(m, "admin", "east"), districtFiles(m, "admin", "east", true)]).toEqual([[1], [5], [2], [6]]);
    expect([districtFiles(m, "player", "common"), districtFiles(m, "admin", "common"), districtFiles(m, "admin", "common", true)]).toEqual([[], [3], []]);
  });
});

describe("loading the baked town (town/baked.ts)", () => {
  it("fetches this town's files alone, tells its share as each lands, and stands a canvas in for each picture asked for, on its file", async () => {
    const m = manifest();
    const n = net(m);
    const shares: number[] = [];
    const d = io(m);
    const b = (await loadBaked("player", n, d, { onShare: (s) => shares.push(s) })) as Baked;
    expect(n.asked.sort()).toEqual([m.files[0]!.name, m.files[1]!.name]);
    // (Its bytes in so far, of this town's 4,000: one file, then both.)
    expect(shares.length).toBe(2);
    expect([0.25, 0.75]).toContain(shares[0]);
    expect(shares[1]).toBe(1);
    expect({ files: b.files, bytes: b.bytes, open: b.open }).toEqual({ files: 2, bytes: 4000, open: true });
    // (A player's town has no picture of an admin's home or sidekick, nor one the manifest doesn't name.)
    expect([b.has("a#0"), b.has("x#0"), b.has("b#0"), b.has("sidekick:moo:idle#0"), b.has("nope")]).toEqual([true, true, false, false, false]);
    expect(() => b.pic("b#0")).toThrow(/no picture/);
    const a0 = b.pic("a#0");
    expect(a0).toMatchObject({ width: 40, height: 30 });
    // (A new canvas each time it's asked for, as the device kept a canvas a painting; two names of the same pixels share a place.)
    const again = b.pic("a#0");
    const a1 = b.pic("a#1");
    const x0 = b.pic("x#0");
    expect(again).not.toBe(a0);
    const pages = b.pages();
    expect(pages.map((p) => [p.id, p.far, p.width, p.height, p.pics.length])).toEqual([[0, false, 200, 100, 3], [1, false, 300, 50, 1]]);
    expect(pages[0]!.pics).toEqual([{ src: a0, x: 2, y: 2 }, { src: again, x: 2, y: 2 }, { src: a1, x: 2, y: 2 }]);
    expect(pages[1]!.pics).toEqual([{ src: x0, x: 2, y: 2 }]);
    expect(b.pages([1]).map((p) => p.id), "those of a few files").toEqual([1]);
    // (Its pixels, asked for: cut from its file's page, at its place there.)
    expect(d.fill(x0)).toBe(true);
    expect(cutsOf(x0)).toEqual([`${m.files[1]!.name}@2,2`]);
    closed.length = 0;
    b.close();
    expect(closed.sort()).toEqual([m.files[0]!.name, m.files[1]!.name]);
    expect(b.open).toBe(false);
  });
  it("an admin's town fetches its own files, its sidekick's frames among them", async () => {
    const m = manifest();
    const n = net(m);
    const b = (await loadBaked("admin", n, io(m))) as Baked;
    expect(n.asked.sort()).toEqual([m.files[0]!.name, m.files[2]!.name, m.files[3]!.name].sort());
    expect([b.has("b#0"), b.has("x#0"), b.has("sidekick:moo:idle#1")]).toEqual([true, false, true]);
  });
  it("a file that fails is asked for again, twice (phase 1c: nothing is painted on the device, so a hiccup mustn't cost the town): the manifest, a file that didn't come, one that didn't decode; the third try in, the town loads", async () => {
    const m = manifest();
    const n = net(m, { missing: m.files[1]!.name, missingTimes: 2, manifestFails: 2 });
    const d = io(m, { fail: m.files[0]!.name, failTimes: 2 });
    const b = (await loadBaked("player", n, d, NOW)) as Baked;
    expect(typeof b, "loaded").toBe("object");
    expect(n.manifests, "the manifest asked for three times").toBe(3);
    expect(n.asked.filter((a) => a === m.files[1]!.name).length, "the missing file asked for three times").toBe(3);
    // (One that didn't decode is fetched again, then decoded again.)
    expect(n.asked.filter((a) => a === m.files[0]!.name).length).toBe(3);
    expect(d.decodes.filter((x) => x === m.files[0]!.name).length).toBe(3);
    expect(b.pages().length).toBe(2);
    // (The waits between tries are the setting's: 500 ms, then 1,500.)
    vi.useFakeTimers();
    try {
      const slow = net(m, { missing: m.files[1]!.name, missingTimes: 2 });
      let done = false;
      void loadBaked("player", slow, io(m), { retryMs: [500, 1500] }).then(() => (done = true));
      const tries = () => slow.asked.filter((a) => a === m.files[1]!.name).length;
      await vi.advanceTimersByTimeAsync(400);
      expect(tries()).toBe(1);
      await vi.advanceTimersByTimeAsync(200);
      expect(tries()).toBe(2);
      await vi.advanceTimersByTimeAsync(1300);
      expect([tries(), done]).toEqual([2, false]);
      await vi.advanceTimersByTimeAsync(200);
      expect([tries(), done]).toEqual([3, true]);
    } finally {
      vi.useRealTimers();
    }
  });
  it("all or nothing, and it says why (the review of phase 1b, S3): no manifest, a file missing, one that doesn't decode or isn't its size, each after three tries, or a browser that can't decode gives none of it, the decoded files let go", async () => {
    const m = manifest();
    const none = net(null);
    expect(await loadBaked("player", none, io(m), NOW)).toBe("manifest");
    expect(none.manifests, "three tries").toBe(3);
    expect(await loadBaked("player", { manifest: () => Promise.reject(new Error("offline")), file: async () => new Blob([]) }, io(m), NOW)).toBe("manifest");
    expect(await loadBaked("player", net(m), null)).toBe("decode");
    const gone = net(m, { missing: m.files[1]!.name });
    const cases: [string, () => ReturnType<typeof loadBaked>][] = [
      ["file", () => loadBaked("player", gone, io(m), NOW)],
      ["decode", () => loadBaked("player", net(m), io(m, { fail: m.files[1]!.name }), NOW)],
      ["size", () => loadBaked("player", net(m), io(m, { width: 199 }), NOW)],
    ];
    for (const [why, make] of cases) {
      closed.length = 0;
      expect(await make()).toBe(why);
      await new Promise((go) => setTimeout(go));
      // (What did decode is closed: no page left in memory.)
      expect(closed).toContain(m.files[0]!.name);
    }
    expect(gone.asked.filter((a) => a === m.files[1]!.name).length, "the missing file: three tries").toBe(3);
  });
  /** A network whose second file (the row) hangs until `land` is called; `asks`: what each fetch was handed. */
  const hung = (m: TownManifest) => {
    const asks: NetAsk[] = [];
    const o = {
      asks,
      land: (_b: Blob) => {},
      net: {
        manifest: async () => m,
        file: (name: string, ask: NetAsk) => (asks.push(ask), name === m.files[1]!.name ? new Promise<Blob>((ok) => (o.land = ok)) : Promise.resolve(new Blob([name]))),
      } satisfies BakedNet,
    };
    return o;
  };
  it("nothing arriving for the stall limit (a connection that hangs, S2): it stops waiting and says so, every fetch stopped and what had decoded let go; a slow connection still coming in is never cut off, nor does time with the page hidden count", async () => {
    vi.useFakeTimers();
    try {
      const m = manifest();
      const h = hung(m);
      closed.length = 0;
      let done: unknown = "waiting";
      const p = loadBaked("player", h.net, io(m), { stallMs: 3000 });
      void p.then((v) => (done = v));
      // (Slow, but moving: a few bytes every 2 s for 10 s.)
      for (let k = 0; k < 5; k++) {
        await vi.advanceTimersByTimeAsync(2000);
        h.asks[1]!.moved();
      }
      // (The page hidden, a phone's other app: its requests are held, and the wait doesn't count.)
      vi.stubGlobal("document", { visibilityState: "hidden" });
      await vi.advanceTimersByTimeAsync(20_000);
      vi.stubGlobal("document", { visibilityState: "visible" });
      await vi.advanceTimersByTimeAsync(2000);
      expect(done).toBe("waiting");
      expect(h.asks[1]!.signal.aborted).toBe(false);
      // (Nothing for 3 s, the page showing.)
      await vi.advanceTimersByTimeAsync(1500);
      expect(done).toBe("stall");
      expect(h.asks.every((a) => a.signal.aborted), "every fetch stopped").toBe(true);
      expect(closed).toEqual([m.files[0]!.name]);
      // (The file landing after all isn't decoded.)
      h.land(new Blob([m.files[1]!.name]));
      await vi.advanceTimersByTimeAsync(10);
      expect(closed).toEqual([m.files[0]!.name]);
      expect(vi.getTimerCount(), "its watch stopped").toBe(0);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
  it("the town closing mid-load (S1): the fetches are stopped, a file landing after isn't decoded, what had decoded is let go, and it's no failure (null); closed before it starts, nothing is asked", async () => {
    const m = manifest();
    const h = hung(m);
    const shut = new AbortController();
    closed.length = 0;
    const p = loadBaked("player", h.net, io(m), { closed: shut.signal });
    await new Promise((go) => setTimeout(go));
    expect(h.asks.length).toBe(2);
    shut.abort();
    expect(await p).toBeNull();
    expect(h.asks.every((a) => a.signal.aborted)).toBe(true);
    h.land(new Blob([m.files[1]!.name]));
    await new Promise((go) => setTimeout(go));
    expect(closed).toEqual([m.files[0]!.name]);
    const n = net(m);
    expect(await loadBaked("player", n, io(m), { closed: shut.signal })).toBeNull();
    expect(n.asked).toEqual([]);
  });
  it("memory (phase 1c, the review of 1b, S6): once uploaded the decoded files are let go, and a picture's pixels then come from the GPU; after a lost context the files are fetched again for the painter, the same pictures on them; a file that won't come again says why", async () => {
    const m = manifest();
    const n = net(m);
    const d = io(m);
    const b = (await loadBaked("player", n, d)) as Baked;
    const a0 = b.pic("a#0");
    const x0 = b.pic("x#0");
    const early = b.pic("glow:a");
    // (Read while its file is in memory: cut from it, once, and its canvas keeps them.)
    d.fill(early);
    closed.length = 0;
    let gpu: boolean = true;
    const read: unknown[] = [];
    b.release((c) => (read.push(c), gpu ? ({ width: c.width, height: c.height } as ImageData) : null));
    expect(b.open).toBe(false);
    expect(closed.sort(), "every decoded file let go").toEqual([m.files[0]!.name, m.files[1]!.name]);
    // (Asked for now: what the GPU holds for it.)
    expect(d.fill(a0)).toBe(true);
    expect([cutsOf(a0), read]).toEqual([["gpu"], [a0]]);
    // (The context lost: nothing to read just now; it says so, and is asked again later.)
    gpu = false;
    expect(d.fill(x0)).toBe(false);
    expect(cutsOf(x0)).toEqual([]);
    // (Fetched again: the same files, decoded again, the same pictures standing on them, the ones made since too.)
    n.asked.length = 0;
    const shares: number[] = [];
    const late = b.pic("roof:a/0");
    expect(await b.load([0, 1], n, { onShare: (s) => shares.push(s) })).toBe("ok");
    expect([b.open, n.asked.sort(), shares.at(-1)]).toEqual([true, [m.files[0]!.name, m.files[1]!.name], 1]);
    const pages = b.pages();
    expect(pages.map((p) => [p.width, p.height])).toEqual([[200, 100], [300, 50]]);
    expect(pages[0]!.pics.map((p) => p.src)).toEqual([a0, early, late]);
    expect(d.fill(x0)).toBe(true);
    expect(cutsOf(x0)).toEqual([`${m.files[1]!.name}@2,2`]);
    // (Let go again once uploaded; a file that fails then, three times: why, and nothing left open.)
    b.release(() => null);
    expect(await b.load([0, 1], net(m, { missing: m.files[0]!.name }), NOW)).toBe("file");
    expect(b.open).toBe(false);
    // (The town closing meanwhile: stopped, nothing to say.)
    const shut = new AbortController();
    shut.abort();
    expect(await b.load([0, 1], n, { closed: shut.signal })).toBeNull();
  });
  it("by district (phase 4, job C): the loading card's files are the ones it's told; a district in from afar is its far copy, each picture standing on it at its place there, and read from it at half size; its full page comes later, alone, and is let go alone", async () => {
    const m = manifest();
    const n = net(m);
    const d = io(m);
    // (The start district in full, the east from afar.)
    const b = (await loadBaked("player", n, d, { first: () => [0, 5] })) as Baked;
    expect(n.asked.sort()).toEqual([m.files[0]!.name, m.files[5]!.name].sort());
    expect({ files: b.files, bytes: b.bytes }).toEqual({ files: 2, bytes: 3300 });
    // (Its pictures are the town's all the same: a picture of the east has a stand-in, on its far copy's page for now.)
    const x0 = b.pic("x#0");
    const a0 = b.pic("a#0");
    expect(b.pages().map((p) => [p.id, p.far, p.pics.map((q) => [q.src, q.x, q.y])])).toEqual([[0, false, [[a0, 2, 2]]], [5, true, [[x0, 2, 2]]]]);
    // (Read now: from its far copy, marked half size.)
    expect((x0 as unknown as Stand).source()).toMatchObject({ x: 2, y: 2, half: true });
    expect((a0 as unknown as Stand).source()).not.toHaveProperty("half");
    // (Its full page, later: fetched alone; the same stand-in is on it, at its own place.)
    n.asked.length = 0;
    expect(await b.load([1], n)).toBe("ok");
    expect(n.asked).toEqual([m.files[1]!.name]);
    expect({ files: b.files, bytes: b.bytes }).toEqual({ files: 3, bytes: 4300 });
    expect(b.pages([1]).map((p) => [p.id, p.far, p.pics])).toEqual([[1, false, [{ src: x0, x: 2, y: 2 }]]]);
    expect((x0 as unknown as Stand).source()).not.toHaveProperty("half");
    // (Open already: not fetched again. Another town's file: never.)
    n.asked.length = 0;
    expect([await b.load([0, 1], n), await b.load([2], n), n.asked]).toEqual(["ok", "ok", []]);
    // (Let go alone, once it's uploaded: the others stay open. Its pictures are cut again first, from it, while it's open: a park
    // thing's tap mask cut from its far copy is its full page's for the rest of the visit.)
    closed.length = 0;
    b.release(() => null, [1]);
    expect([closed, b.pages().map((p) => p.id), d.recut]).toEqual([[m.files[1]!.name], [0, 5], [`${m.files[1]!.name}@2,2`]]);
    // (One that doesn't come is no failure of the town: why, and what's open stays open.)
    expect(await b.load([1], net(m, { missing: m.files[1]!.name }), NOW)).toBe("file");
    expect(b.pages().map((p) => p.id)).toEqual([0, 5]);
  });
});

describe("the loading screen's waits with no time cap (baked.ts settledOrStalled; Eric, Nov 27-28: load first, then show)", () => {
  it("waits until every font, crate item or ride is in or has failed, however long; only nothing arriving for the stall limit ends it early, and time with the page hidden doesn't count", async () => {
    vi.useFakeTimers();
    try {
      const gate = () => {
        let go!: () => void;
        let no!: (e: Error) => void;
        const p = new Promise<void>((a, b) => ((go = a), (no = b)));
        return { p, go, no };
      };
      expect(await settledOrStalled([], 3000)).toBe(true);
      // (Three things, each 1.5 s after the last: 4.5 s in all, past the old 3 s cap, and never 3 s with nothing arriving.)
      const [a, b, c] = [gate(), gate(), gate()];
      let done: boolean | "waiting" = "waiting";
      void settledOrStalled([a.p, b.p, c.p], 3000).then((v) => (done = v));
      await vi.advanceTimersByTimeAsync(1500);
      a.go();
      await vi.advanceTimersByTimeAsync(1500);
      // (One that failed has settled too: its wait is over.)
      b.no(new Error("its drawing didn't come"));
      await vi.advanceTimersByTimeAsync(1500);
      expect(done).toBe("waiting");
      c.go();
      await vi.advanceTimersByTimeAsync(0);
      expect(done).toBe(true);
      expect(vi.getTimerCount(), "its watch stopped").toBe(0);
      // (Nothing arriving: hidden time doesn't count; 3 s showing does. False: the town shows without, and says so.)
      const d = gate();
      done = "waiting";
      void settledOrStalled([d.p], 3000).then((v) => (done = v));
      vi.stubGlobal("document", { visibilityState: "hidden" });
      await vi.advanceTimersByTimeAsync(20_000);
      vi.stubGlobal("document", { visibilityState: "visible" });
      await vi.advanceTimersByTimeAsync(2000);
      expect(done).toBe("waiting");
      await vi.advanceTimersByTimeAsync(1500);
      expect(done).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
      // (The town closing ends the wait at once.)
      const shut = new AbortController();
      done = "waiting";
      void settledOrStalled([gate().p], 3000, shut.signal).then((v) => (done = v));
      shut.abort();
      await vi.advanceTimersByTimeAsync(0);
      expect(done).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});

describe("the baked pictures in the loading screen's list (keep-pictures.ts Pictures)", () => {
  it("a baked picture is listed once (the list has no way to hand one to the painter: its file is adopted whole); a roof's pieces come from the manifest, a piece a face (phase 3), each sheet one canvas a roof", async () => {
    const m = manifest();
    const d = io(m);
    const b = (await loadBaked("player", net(m), d)) as Baked;
    const P = new Pictures(b);
    const a0 = b.pic("a#0");
    P.add(a0);
    P.add(a0);
    expect(P.list).toEqual([a0]);
    const roof = P.bakedRoof("roof:a");
    expect(roof.faces.map((p) => [p.sx, p.sy, p.w, p.h, p.ox, p.oy])).toEqual([[0, 0, 30, 30, 0.5, 1.5], [0, 30, 20, 20, -1, 2]]);
    expect(P.bakedRoof("roof:none").faces, "a building with no roof (the Battle Tower)").toEqual([]);
    const sheets = new Set(roof.faces.map((p) => p.cv));
    expect(sheets.size, "one canvas for the roof's one sheet").toBe(1);
    const sheet = [...sheets][0] as HTMLCanvasElement;
    expect(sheet).toMatchObject({ width: 60, height: 60 });
    d.fill(sheet);
    expect(cutsOf(sheet)).toEqual([`${m.files[0]!.name}@50,2`]);
    // (Another roof of the same name, a second box of the same art: sheets of its own, as the device painted it twice.)
    expect(P.bakedRoof("roof:a").faces[0]!.cv).not.toBe(roof.faces[0]!.cv);
    for (const p of roof.faces) P.add(p.cv as HTMLCanvasElement);
    expect(P.list.length).toBe(2);
  });
  it("pictures are packed as the WebGL atlas holds them (Nov 25; the bake packs each group's with it): pages no bigger than its, the padding clear round each, a big one alone", () => {
    const { page, pad, big } = ATLAS;
    const sizes = [...Array.from({ length: 400 }, (_, i) => [10 + ((i * 41) % 500), 10 + ((i * 29) % 300)] as const), [3000, 40] as const, [1025, 1025] as const, [1024, 1024] as const];
    const { at, pages } = packPictures(sizes);
    const rects = at.map(([p, x, y], i) => ({ p, x, y, w: sizes[i]![0], h: sizes[i]![1] }));
    for (const r of rects) {
      const [pw, ph] = pages[r.p]!;
      if (r.w > big || r.h > big) {
        // (A big one: alone, at its page's top left, its page its size: the atlas gives it a texture of its own.)
        expect([r.x, r.y, pw, ph]).toEqual([0, 0, r.w, r.h]);
        expect(rects.filter((o) => o.p === r.p).length).toBe(1);
        continue;
      }
      expect(pw).toBeLessThanOrEqual(page);
      expect(ph).toBeLessThanOrEqual(page);
      expect(r.x - pad).toBeGreaterThanOrEqual(0);
      expect(r.y - pad).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w + pad).toBeLessThanOrEqual(pw);
      expect(r.y + r.h + pad).toBeLessThanOrEqual(ph);
    }
    // (Padding included, no two overlap.)
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i]!;
        const b = rects[j]!;
        if (a.p === b.p) expect(a.x + a.w + pad <= b.x - pad || b.x + b.w + pad <= a.x - pad || a.y + a.h + pad <= b.y - pad || b.y + b.h + pad <= a.y - pad).toBe(true);
      }
    expect(new Set(rects.filter((r) => r.w > big || r.h > big).map((r) => r.p)).size).toBe(2);
  });
});

describe("whole files on the town's layers of the atlas (paint-gl.ts FileRoom, countPages)", () => {
  const S = ATLAS.page;
  // The town's own shapes: files nearly a layer wide, some hundreds of pixels tall, and a few narrow ones.
  const sizes: [number, number][] = [[2047, 2042], [2036, 504], [2048, 695], [872, 116], [958, 171], [2002, 1059], [2035, 86], [1325, 158], [2048, 1156], [1912, 417]];
  const tallestFirst = sizes.map((_, i) => i).sort((a, b) => sizes[b]![1] - sizes[a]![1] || sizes[b]![0] - sizes[a]![0]);
  it("places each file as it is, tallest first, one under another and side by side where both fit, none over another", () => {
    const room = new FileRoom();
    const at: { layer: number; x: number; y: number }[] = [];
    for (const i of tallestFirst) at[i] = room.place(sizes[i]![0], sizes[i]![1], 8)!;
    for (let i = 0; i < sizes.length; i++) {
      const { layer: l, x, y } = at[i]!;
      expect(x >= 0 && y >= 0 && x + sizes[i]![0] <= S && y + sizes[i]![1] <= room.layers[l]!.top && room.layers[l]!.top <= S, `file ${i} on its layer`).toBe(true);
      for (let j = 0; j < i; j++) {
        const { layer: l2, x: x2, y: y2 } = at[j]!;
        const apart = l !== l2 || x + sizes[i]![0] <= x2 || x2 + sizes[j]![0] <= x || y + sizes[i]![1] <= y2 || y2 + sizes[j]![1] <= y;
        expect(apart, `files ${i} and ${j} apart`).toBe(true);
      }
    }
    // (The tallest takes a layer nearly whole; the rest stack on three more, as their heights need: 12.6 M pixels on four layers of
    // 4.2 M. The two narrow ones go beside each other.)
    expect(room.used).toBe(4);
    expect([at[3]!.layer, at[3]!.y], "the two narrow files share a shelf").toEqual([at[4]!.layer, at[4]!.y]);
  });
  it("a file bigger than a layer can't be placed, nor one more than the layers it may have", () => {
    const room = new FileRoom();
    expect([room.place(S + 1, 10, 4), room.place(10, S + 1, 4), room.used]).toEqual([null, null, 0]);
    expect([room.place(S, S, 2), room.place(S, S, 2), room.place(10, 10, 2), room.used]).toEqual([{ layer: 0, x: 0, y: 0 }, { layer: 1, x: 0, y: 0 }, null, 2]);
  });
  it("a file let go leaves its place to the next that fits (phase 4, job C: a far district's full page goes, a nearer one's comes): beside a neighbor still there, or its whole shelf given back", () => {
    const room = new FileRoom();
    const a = room.place(S, 1000, 1)!;
    const b = room.place(1000, 600, 1)!;
    const c = room.place(1000, 500, 1)!;
    // (The layer: a 1,000 tall shelf, then a 600 tall one with two files side by side; 448 rows left.)
    expect([a, b, c, room.layers[0]!.top]).toEqual([{ layer: 0, x: 0, y: 0 }, { layer: 0, x: 0, y: 1000 }, { layer: 0, x: 1000, y: 1000 }, 1600]);
    expect(room.place(S, 500, 1), "no room for a full-width file 500 tall").toBeNull();
    // (One of the two goes: its place takes a file no wider and no taller; not a wider one.)
    room.free(0, b.x, b.y, 1000);
    expect(room.place(1001, 500, 1)).toBeNull();
    expect(room.place(900, 600, 1)).toEqual({ layer: 0, x: 0, y: 1000 });
    // (Both go: the shelf, at the bottom of the layer, is given back, and a file of any height that fits under the first takes it.)
    room.free(0, 0, 1000, 900);
    room.free(0, c.x, c.y, 1000);
    expect(room.layers[0]!.top).toBe(1000);
    expect(room.place(S, 1048, 1)).toEqual({ layer: 0, x: 0, y: 1000 });
    // (An empty shelf taller than the file is cut in two: a far copy 150 tall in the place a full page 600 tall left takes its 150
    // rows, and the 450 under it take the next; both gone, the 600 are one shelf again.)
    const cut = new FileRoom();
    cut.place(S, 1000, 1);
    const gone = cut.place(S, 600, 1)!;
    cut.place(S, 448, 1);
    cut.free(0, gone.x, gone.y, S);
    const far1 = cut.place(2041, 150, 1)!;
    const far2 = cut.place(888, 92, 1)!;
    const far3 = cut.place(S, 350, 1)!;
    expect([far1, far2, far3]).toEqual([{ layer: 0, x: 0, y: 1000 }, { layer: 0, x: 0, y: 1150 }, { layer: 0, x: 0, y: 1242 }]);
    expect(cut.place(S, 9, 1), "8 rows left of the 600, and 1,160 texels beside the second").toBeNull();
    expect(cut.place(1000, 92, 1)).toEqual({ layer: 0, x: 888, y: 1150 });
    cut.free(0, 888, 1150, 1000);
    for (const f of [[far1, 2041], [far2, 888], [far3, S]] as const) cut.free(0, f[0].x, f[0].y, f[1]);
    expect(cut.place(S, 600, 1)).toEqual({ layer: 0, x: 0, y: 1000 });
    // (The shortest shelf that takes it is taken first: a small file doesn't break up a tall shelf while a low one has room.)
    const two = new FileRoom();
    two.place(1000, 900, 1);
    expect(two.place(1100, 200, 1), "too wide to go beside the first: a shelf of its own").toEqual({ layer: 0, x: 0, y: 900 });
    expect(two.place(500, 150, 1)).toEqual({ layer: 0, x: 1100, y: 900 });
  });
  it("the kept pictures' pages are counted with the room left under the adopted pages", () => {
    // A layer filled 1,500 px down by adopted pages has 548 px left: three shelves of 150 (padding included) go there, the fourth on a new page.
    const open = [{ shelves: [], top: 1500 }];
    expect(countPages([[2048, 150], [2048, 150], [2048, 150]], open)).toBe(0);
    expect(countPages([[2048, 150], [2048, 150], [2048, 150], [2048, 150]], open)).toBe(1);
    expect(open, "the pages there aren't changed").toEqual([{ shelves: [], top: 1500 }]);
    expect(countPages([[2048, 1024]], [{ shelves: [], top: S }])).toBe(1);
  });
});

describe("fetching the baked files (town/baked-files.ts)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.doUnmock("@chessroyale/core");
    vi.doUnmock("../src/install.ts");
    vi.resetModules();
  });
  const NAME = `manifest.${H}.json`;
  const wait = (ms: number) => new Promise((go) => setTimeout(go, ms));
  /** Each town's pages' names, as the build hands them to the app (`__TOWN_PAGES__`: vite.config.ts, from the manifest's `filesOf`). */
  const pagesOf = (m: TownManifest) => Object.fromEntries((["player", "admin"] as const).map((t) => [t, filesOf(m, t).map((i) => m.files[i]!.name)]));
  /** The module as a build with a baked town has it, over a pretend network. `o.afterMs`: home's wait (4 s on home). */
  const load = async (answer: (path: string, signal?: AbortSignal) => Response | Promise<Response>, o: { afterMs?: number } = {}) => {
    const asked: { path: string; low: boolean; signal?: AbortSignal }[] = [];
    vi.stubGlobal("__TOWN_PICTURES__", NAME);
    vi.stubGlobal("__TOWN_PAGES__", pagesOf(manifest()));
    vi.stubGlobal("fetch", async (path: string, init?: { priority?: string; signal?: AbortSignal }) => {
      asked.push({ path, low: init?.priority === "low", ...(init?.signal ? { signal: init.signal } : {}) });
      return answer(path, init?.signal);
    });
    if (o.afterMs !== undefined)
      vi.doMock("@chessroyale/core", async (orig) => {
        const core = await orig<typeof import("@chessroyale/core")>();
        return { ...core, TOWN_PICTURES: { ...core.TOWN_PICTURES, homeFetchAfterMs: o.afterMs } };
      });
    return { asked, paths: () => asked.map((a) => a.path.replace("/town-pictures/", "")), mod: await import("../src/town/baked-files.ts") };
  };
  const json = (x: unknown) => new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
  const png = (name: string) => new Response(name, { headers: { "content-type": "image/png" } });
  /** An answer that never comes, until its request is stopped. */
  const never = (signal?: AbortSignal) => new Promise<Response>((_, no) => signal?.addEventListener("abort", () => no(new DOMException("stopped", "AbortError"))));

  it("reads this build's manifest once a page, by the name the build gave it", async () => {
    const m = manifest();
    const { asked, mod } = await load(() => json(m));
    expect(mod.TOWN_MANIFEST).toBe(NAME);
    expect(await mod.bakedManifest()).toEqual(m);
    expect(await mod.bakedManifest()).toEqual(m);
    expect(asked).toEqual([{ path: `/town-pictures/${NAME}`, low: false }]);
  });
  it("the app's page sent for a file the server no longer has is no file, and no manifest (asked again the next time)", async () => {
    let page = true;
    const m = manifest();
    const { asked, mod } = await load((path) => (page ? new Response("<!doctype html>", { headers: { "content-type": "text/html" } }) : path.endsWith(".json") ? json(m) : png(path)));
    expect(await mod.bakedManifest()).toBeNull();
    await expect(mod.bakedFile(m.files[0]!.name)).rejects.toThrow();
    page = false;
    expect(await mod.bakedManifest()).toEqual(m);
    expect(await (await mod.bakedFile(m.files[0]!.name)).text()).toBe(`/town-pictures/${m.files[0]!.name}`);
    expect(asked.filter((a) => a.path.endsWith(".json")).length).toBe(2);
  });
  it("the dev server's build is handed order.json: the manifest is the one it names, read fresh each time the town loads (an art edit bakes a new one); a name that isn't a baked file's is no manifest; home fetches nothing ahead", async () => {
    const m = manifest();
    let named: unknown = NAME;
    const asked: string[] = [];
    vi.stubGlobal("__TOWN_PICTURES__", "order.json");
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("fetch", async (path: string) => (asked.push(path), path.endsWith("order.json") ? json({ manifest: named, player: [] }) : json(m)));
    const mod = await import("../src/town/baked-files.ts");
    expect(await mod.bakedManifest()).toEqual(m);
    expect(asked).toEqual(["/town-pictures/order.json", `/town-pictures/${NAME}`]);
    // (The town opened again after an art edit: the new bake's manifest, by the name order.json gives now.)
    const NEXT = `manifest.${H.split("").reverse().join("")}.json`;
    named = NEXT;
    expect(await mod.bakedManifest()).toEqual(m);
    expect(asked.slice(2)).toEqual(["/town-pictures/order.json", `/town-pictures/${NEXT}`]);
    vi.resetModules();
    named = "../../api/me.json";
    asked.length = 0;
    const again = await import("../src/town/baked-files.ts");
    expect(await again.bakedManifest()).toBeNull();
    expect(asked).toEqual(["/town-pictures/order.json"]);
    // (Home's fetch ahead would make the dev server bake the town for every page that rests on home: none there.)
    vi.doMock("@chessroyale/core", async (orig) => {
      const core = await orig<typeof import("@chessroyale/core")>();
      return { ...core, TOWN_PICTURES: { ...core.TOWN_PICTURES, homeFetchAfterMs: 10 } };
    });
    vi.resetModules();
    asked.length = 0;
    (await import("../src/town/baked-files.ts")).fetchTownAhead("player");
    await wait(80);
    expect(asked).toEqual([]);
  });
  it("an error's answer is no file; a file's bytes are told as they arrive (the loading screen's stall watch); the town's request is its own, never joined to one home started at low priority", async () => {
    const { asked, mod } = await load((path, signal) => (path.includes("gone") ? new Response("", { status: 404, headers: { "content-type": "image/png" } }) : path.includes("slow") ? never(signal) : png("a")));
    await expect(mod.bakedFile(`gone.${H}.png`)).rejects.toThrow(/404/);
    let moves = 0;
    const b = await mod.bakedFile(`a.${H}.png`, { moved: () => void moves++ });
    expect([await b.text(), b.type, moves > 0]).toEqual(["a", "image/png", true]);
    // (Home's, on its way at low priority; the town asks for the same file: a request of its own at the usual priority. Home's stopped:
    // its own request ends, the town's is untouched.)
    const homes = new AbortController();
    const one = mod.bakedFile(`slow.${H}.png`, { low: true, signal: homes.signal });
    const towns = new AbortController();
    const two = mod.bakedFile(`slow.${H}.png`, { signal: towns.signal });
    const slow = asked.filter((a) => a.path.includes("/slow."));
    expect(slow.map((a) => a.low)).toEqual([true, false]);
    homes.abort();
    await expect(one).rejects.toThrow(/stopped/);
    expect(towns.signal.aborted).toBe(false);
    towns.abort();
    await expect(two).rejects.toThrow(/stopped/);
  });
  it("home's fetch ahead: after its wait, the manifest and this town's pages by the names the build handed it, one at a time, all at low priority (the manifest never read on home); stopped before its wait, none", async () => {
    const m = manifest();
    vi.stubGlobal("navigator", {});
    const { asked, paths, mod } = await load((path) => (path.endsWith(".json") ? new Response("not read", { headers: { "content-type": "application/json" } }) : png(path)), { afterMs: 60 });
    const stop = mod.fetchTownAhead("admin");
    await wait(20);
    expect(asked).toEqual([]);
    await wait(150);
    expect(paths()).toEqual([NAME, m.files[0]!.name, m.files[2]!.name, m.files[3]!.name]);
    expect(asked.every((a) => a.low)).toBe(true);
    stop();
    asked.length = 0;
    mod.fetchTownAhead("player")();
    await wait(150);
    expect(asked).toEqual([]);
  });
  it("home's fetch ahead never asks again for a file this page has read (after each match home shows again): only what's new to it", async () => {
    const m = manifest();
    vi.stubGlobal("navigator", {});
    const { asked, paths, mod } = await load((path) => (path.endsWith(".json") ? json(m) : png(path)), { afterMs: 10 });
    mod.fetchTownAhead("player");
    await wait(100);
    expect(paths()).toEqual([NAME, m.files[0]!.name, m.files[1]!.name]);
    // (Home again: nothing. An admin's town then: only what's its own, and of those not the page the town's load has read.)
    asked.length = 0;
    mod.fetchTownAhead("player");
    await wait(100);
    expect(asked).toEqual([]);
    await mod.bakedFile(m.files[2]!.name);
    asked.length = 0;
    mod.fetchTownAhead("admin");
    await wait(100);
    expect(paths()).toEqual([m.files[3]!.name]);
  });
  it("home's fetch ahead is stopped as home closes or its queue shows (S1): the file on its way is stopped too, and nothing more is asked for", async () => {
    const m = manifest();
    vi.stubGlobal("navigator", {});
    const { asked, paths, mod } = await load((path, signal) => (path.endsWith(".json") ? json(m) : never(signal)), { afterMs: 10 });
    const stop = mod.fetchTownAhead("player");
    await wait(100);
    expect(paths()).toEqual([NAME, m.files[0]!.name]);
    expect(asked[1]!.signal?.aborted).toBe(false);
    stop();
    expect(asked[1]!.signal?.aborted, "the file on its way").toBe(true);
    await wait(50);
    expect(paths()).toEqual([NAME, m.files[0]!.name]);
  });
  it("home fetches nothing ahead on a connection that asks to save data, nor on a slow one (2g, 3g); on 4g it does", async () => {
    const m = manifest();
    const { asked, mod } = await load((path) => (path.endsWith(".json") ? json(m) : png(path)), { afterMs: 10 });
    for (const connection of [{ saveData: true, effectiveType: "4g" }, { effectiveType: "slow-2g" }, { effectiveType: "2g" }, { effectiveType: "3g" }]) {
      vi.stubGlobal("navigator", { connection });
      mod.fetchTownAhead("player");
      await wait(60);
      expect(asked, JSON.stringify(connection)).toEqual([]);
    }
    vi.stubGlobal("navigator", { connection: { saveData: false, effectiveType: "4g" } });
    mod.fetchTownAhead("player");
    await wait(60);
    expect(asked.length).toBe(3);
  });
  it("on a first visit home's fetch ahead waits until the service worker answers the page (S4: a file fetched before that passes it by, and isn't kept); with no worker to come, it doesn't wait", async () => {
    const m = manifest();
    const on = new Map<string, () => void>();
    const sw = { controller: null as object | null, addEventListener: (t: string, f: () => void) => void on.set(t, f), removeEventListener: (t: string) => void on.delete(t) };
    vi.stubGlobal("navigator", { serviceWorker: sw });
    const { asked, mod } = await load((path) => (path.endsWith(".json") ? json(m) : png(path)), { afterMs: 10 });
    mod.fetchTownAhead("player");
    await wait(80);
    expect(asked, "the worker still installing").toEqual([]);
    sw.controller = {};
    on.get("controllerchange")!();
    await wait(60);
    expect(asked.length).toBe(3);
    expect(on.size, "its listener let go").toBe(0);
    // (A page its worker answers already, any later visit: at once.)
    vi.resetModules();
    asked.length = 0;
    (await import("../src/town/baked-files.ts")).fetchTownAhead("player");
    await wait(60);
    expect(asked.length).toBe(3);
    // (Home closed while it waits, on a page the worker never answers: nothing is left waiting, which would hold the closed home. Dec 24.)
    vi.resetModules();
    const held = new Set<() => void>();
    vi.doMock("../src/install.ts", () => ({ whenNoWorker: (f: () => void) => (held.add(f), () => void held.delete(f)) }));
    sw.controller = null;
    const close = (await import("../src/town/baked-files.ts")).fetchTownAhead("player");
    await wait(60);
    expect([held.size, on.size], "waiting").toEqual([1, 1]);
    close();
    await wait(10);
    expect([held.size, on.size], "closed: let go").toEqual([0, 0]);
    // (No worker to come, install.ts `whenNoWorker`: a browser without one, or its registration failed.)
    vi.resetModules();
    vi.doMock("../src/install.ts", () => ({ whenNoWorker: (f: () => void) => (f(), () => {}) }));
    sw.controller = null;
    asked.length = 0;
    (await import("../src/town/baked-files.ts")).fetchTownAhead("player");
    await wait(60);
    expect(asked.length).toBe(3);
  });
});
