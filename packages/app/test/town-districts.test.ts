import { describe, expect, it } from "vitest";
import { Districts, type DistrictPort } from "../src/town/district-load.ts";
import { DISTRICTS, districtAt, districtDist } from "../src/town/districts.ts";
import type { TownManifest } from "../src/town/manifest.ts";
import PLAN from "../src/town/street-plan.json" with { type: "json" };

/**
 * Chess Town loaded by district (Nov 29, the town's structure, phase 4, job C: town/district-load.ts,
 * docs/decisions/2026-11-29-town-loads-by-district.md): which files the loading card waits for, which come in between frames and in
 * what order, and what goes when the atlas is short of room. The painter and the files are a fake port here (e2e/town-street-load.spec.ts,
 * "by district", runs the real ones).
 */
const H = "0123456789ab";
/** A street of five districts, a to e, each 10 squares long (a at 0 to 10, e at 40 to 50), and common: a full page and a far copy each. */
const IDS = ["a", "b", "c", "d", "e"];
const manifest = (): TownManifest => ({
  v: 5,
  start: "a",
  files: [
    { name: `shared.common.${H}.png`, group: "shared", district: "common", towns: ["player", "admin"], w: 100, h: 100, bytes: 1 },
    ...IDS.map((d) => ({ name: `full.${d}.${H}.png`, group: "full", district: d, towns: ["player", "admin"] as ("player" | "admin")[], w: 100, h: 100, bytes: 1 })),
    ...IDS.map((d) => ({ name: `far.${d}.${H}.png`, group: "far", district: d, far: true as const, towns: ["player", "admin"] as ("player" | "admin")[], w: 50, h: 50, bytes: 1 })),
  ],
  pictures: {},
  roofs: {},
  glows: {},
  anims: {},
  tops: {},
  rows: {},
});
const FULL = (d: string) => 1 + IDS.indexOf(d);
const FAR = (d: string) => 6 + IDS.indexOf(d);
/** How far x is from a district on the street (its 10 squares). */
const dist = (id: string, x: number) => Math.max(IDS.indexOf(id) * 10 - x, 0, x - (IDS.indexOf(id) * 10 + 10));
const SET = { fullAhead: 2, swapGap: 4, againMs: 1000 };

/** A file's size on the atlas here: a full page 2, a far copy 1. */
const size = (files: Iterable<number>) => [...files].reduce((s, f) => s + (f >= 6 ? 1 : 2), 0);
/** A painter with `room` on its atlas (99: for everything), uploads that land when the test says so, and a network that can lose a file. */
function fake(room: number) {
  const log: string[] = [];
  const onGpu = new Set<number>();
  const going = new Set<number>();
  const open = new Set<number>();
  const o = {
    log,
    onGpu,
    open,
    now: 0,
    missing: new Set<number>(),
    /** The painter refuses a far copy handed over to go up at once (it can't, in the room its own page left; if it did). */
    refuseNow: false,
    /** The context is lost: the painter places nothing. */
    dark: false,
    /** Everything handed over is uploaded. */
    land: () => {
      for (const f of going) onGpu.add(f);
      going.clear();
    },
    port: {
      fetch: async (files) => {
        log.push(`fetch ${files}`);
        if (files.some((f) => o.missing.has(f))) return false;
        for (const f of files) open.add(f);
        return true;
      },
      adopt: (files, now) => {
        if (o.dark) return (log.push(`lost ${files}`), false);
        if (size(onGpu) + size(going) + size(files) > room || (now && o.refuseNow)) return (log.push(`no room ${files}`), false);
        for (const f of files) (now ? onGpu : going).add(f);
        log.push(`adopt ${files}${now ? " at once" : ""}`);
        return true;
      },
      placed: (files) => files.every((f) => onGpu.has(f)),
      drop: (files) => {
        for (const f of files) onGpu.delete(f);
        log.push(`drop ${files}`);
      },
      close: (files) => {
        for (const f of files) open.delete(f);
      },
      lost: () => o.dark,
      now: () => o.now,
    } satisfies DistrictPort,
  };
  return o;
}
/** Lets the loader's steps run (its promises). */
const settle = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};
/** Lets the loader's steps run, then ticks at x. */
const step = async (d: Districts, x: number) => {
  await settle();
  d.tick(x, 0);
  await settle();
};

describe("Chess Town by district (town/district-load.ts)", () => {
  it("the loading card waits for common's pages, the full page of each district within the camera's reach and a little more, and the far copy of every other: no district has nothing", () => {
    const f = fake(99);
    // (At 12, in b, reaching 6 squares, 2 more ahead: a (2 away), b and c (8 away) in full; d (18) and e (28) from afar.)
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    expect(d.first(12, 0)).toEqual([0, FULL("a"), FULL("b"), FULL("c"), FAR("d"), FAR("e")]);
    expect(d.state()).toEqual({ full: ["a", "b", "c"], far: ["d", "e"], bare: [], busy: null });
    expect(d.held(), "what's loaded again after a lost context").toEqual([0, FULL("a"), FULL("b"), FULL("c"), FAR("d"), FAR("e")]);
    // (Every district of the town is in one list or the other: none is left with nothing to draw.)
    expect([...d.state().full, ...d.state().far].sort()).toEqual(IDS);
  });

  it("between frames the nearest district not in full comes in, one at a time: fetched, handed to the painter, drawn from once all of it is up, its decoded copy let go; then the next", async () => {
    const f = fake(99);
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    for (const i of d.first(12, 0)) f.onGpu.add(i);
    expect(d.wants(12, 0)).toBe(true);
    await step(d, 12);
    expect([d.state().busy, f.log, d.uploading]).toEqual(["d", [`fetch ${FULL("d")}`, `adopt ${FULL("d")}`], true]);
    // (Its strips still going up: nothing else starts, and it isn't in full yet.)
    await step(d, 12);
    expect([d.state().full, f.log.length, [...f.open]]).toEqual([["a", "b", "c"], 2, [FULL("d")]]);
    f.land();
    await step(d, 12);
    expect([d.state().full, [...f.open]], "in full once it's all up, its decoded copy let go").toEqual([["a", "b", "c", "d"], []]);
    await step(d, 12);
    f.land();
    await step(d, 12);
    expect(d.state()).toEqual({ full: IDS, far: [], bare: [], busy: null });
    expect(f.log).toEqual([`fetch ${FULL("d")}`, `adopt ${FULL("d")}`, `fetch ${FULL("e")}`, `adopt ${FULL("e")}`]);
    // (Every district in: nothing more to do, whatever the camera does.)
    expect([d.wants(12, 0), d.wants(40, 0)]).toEqual([false, false]);
  });

  it("no room on the atlas: the farthest district's full page goes, its far copy put there first, but only one out of the camera's reach and well farther than the one coming in; with none, it waits until you've moved", async () => {
    // (Room for common, three full pages and two far copies: what the card loads at 12.)
    const f = fake(10);
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    for (const i of d.first(12, 0)) f.onGpu.add(i);
    // (At 12: d is 18 away; a, the farthest in full, is 2 away. None may go for it.)
    await step(d, 12);
    expect([d.state().busy, f.log, [...f.open]]).toEqual([null, [`fetch ${FULL("d")}`, `no room ${FULL("d")}`], []]);
    // (Nothing is tried again from here: not d, nor e, which is farther still.)
    f.log.length = 0;
    await step(d, 12);
    await step(d, 13);
    expect([f.log, d.wants(13, 0)]).toEqual([[], false]);
    // (A box grown, the reach raised: it looks again at once. Still no room: a, b and c are all in reach.)
    d.reach = 7;
    expect(d.wants(13, 0)).toBe(true);
    await step(d, 13);
    expect(f.log).toEqual([`fetch ${FULL("d")}`, `no room ${FULL("d")}`]);
    // (A lost context and back: what waited for room is tried afresh.)
    f.log.length = 0;
    d.lost();
    await step(d, 13);
    expect(f.log).toEqual([`fetch ${FULL("d")}`, `no room ${FULL("d")}`]);
    d.reach = 6;
    f.log.length = 0;
    // (Walked to 27, in c: d is 3 away; a is 17 away, out of reach and well farther. a's far copy has no room beside its full page,
    // the atlas full: it goes up at once in that page's place, so a is never without a copy. That leaves room for half of d's page:
    // b, 7 away, may not go, so d waits, from afar still.)
    await step(d, 27);
    expect(f.log).toEqual([`fetch ${FULL("d")}`, `no room ${FULL("d")}`, `fetch ${FAR("a")}`, `no room ${FAR("a")}`, `drop ${FULL("a")}`, `adopt ${FAR("a")} at once`, `no room ${FULL("d")}`]);
    expect([d.state(), [...f.open]]).toEqual([{ full: ["b", "c"], far: ["a", "d", "e"], bare: [], busy: null }, []]);
    expect(d.held(), "every district has a copy on the GPU").toEqual([0, FAR("a"), FULL("b"), FULL("c"), FAR("d"), FAR("e")]);
    // (Walked on to 33, in d: b is 13 away now. There's room for its far copy beside its page this time: up first, a strip a slice,
    // then its page goes and d's has room.)
    f.log.length = 0;
    await step(d, 33);
    expect(f.log).toEqual([`fetch ${FULL("d")}`, `no room ${FULL("d")}`, `fetch ${FAR("b")}`, `adopt ${FAR("b")}`]);
    f.land();
    await step(d, 33);
    expect(f.log.slice(4)).toEqual([`drop ${FULL("b")}`, `adopt ${FULL("d")}`]);
    f.land();
    await step(d, 33);
    expect(d.state().full).toEqual(["c", "d"]);
  });

  it("a far copy refused the room its own page left (it can't be): the district has neither copy, and its far copy is put up before anything else", async () => {
    const f = fake(10);
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    for (const i of d.first(12, 0)) f.onGpu.add(i);
    f.refuseNow = true;
    await step(d, 27);
    expect(d.state().full).toEqual(["b", "c"]);
    expect(d.held(), "a has neither copy").toEqual([0, FULL("b"), FULL("c"), FAR("d"), FAR("e")]);
    expect([d.state().far, d.state().bare], "the hook names it so").toEqual([["d", "e"], ["a"]]);
    f.refuseNow = false;
    f.log.length = 0;
    expect(d.wants(27, 0)).toBe(true);
    await step(d, 27);
    await step(d, 27);
    expect(f.log.slice(0, 2)).toEqual([`fetch ${FAR("a")}`, `adopt ${FAR("a")} at once`]);
    expect(d.held()).toEqual([0, FAR("a"), FULL("b"), FULL("c"), FAR("d"), FAR("e")]);
  });

  it("with room for a far copy, the swap: the far district's far copy up, its full page dropped, the near one's in; a lost context drops what was on its way", async () => {
    // (Room for what the card loads at 12, one full page more and one far copy more.)
    const f = fake(13);
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    for (const i of d.first(12, 0)) f.onGpu.add(i);
    // (At 12 there's room for one more full page: d comes in. Then e has none, and nothing may go for it: a is only 2 away.)
    await step(d, 12);
    f.land();
    await step(d, 12);
    await step(d, 12);
    expect([d.state().full, f.log.at(-1)]).toEqual([["a", "b", "c", "d"], `no room ${FULL("e")}`]);
    // (Walked to 38, in d: e is 2 away; a is 28 away, out of reach and well farther. a's far copy goes up first; a is still drawn in
    // full meanwhile.)
    f.log.length = 0;
    await step(d, 38);
    expect(f.log).toEqual([`fetch ${FULL("e")}`, `no room ${FULL("e")}`, `fetch ${FAR("a")}`, `adopt ${FAR("a")}`]);
    expect([d.state().full, d.uploading]).toEqual([["a", "b", "c", "d"], true]);
    // (Its far copy up: its full page goes, e's is handed over. Not in full until all of it is up.)
    f.land();
    await step(d, 38);
    expect(f.log.slice(4)).toEqual([`drop ${FULL("a")}`, `adopt ${FULL("e")}`]);
    expect(d.state()).toEqual({ full: ["b", "c", "d"], far: ["a", "e"], bare: [], busy: "e" });
    // (The context lost with e's page on its way: dropped, its decoded copy let go. What was on the GPU is what's loaded again: a
    // from afar now, e from afar still.)
    d.lost();
    await settle();
    expect([d.state().busy, [...f.open]]).toEqual([null, []]);
    expect(d.held()).toEqual([0, FAR("a"), FULL("b"), FULL("c"), FULL("d"), FAR("d"), FAR("e")]);
  });

  it("a context lost while a district's page is on its way (Nov 29's review): nothing is let go, nothing is put off, and once it's back the card loads the reach in full with what was held", async () => {
    // (The review's case: reach 25, 2 more ahead. From 0, a b c in full, d e from afar; room for exactly that.)
    const f = fake(10);
    const d = new Districts(manifest(), "player", 25, f.port, SET, dist);
    expect(d.first(0, 0)).toEqual([0, FULL("a"), FULL("b"), FULL("c"), FAR("d"), FAR("e")]);
    for (const i of d.held()) f.onGpu.add(i);
    // (The camera at 45: e's page is fetched, and the context is lost before it lands.)
    d.tick(45, 0);
    f.dark = true;
    await settle();
    expect(f.log, "e's page landed as the context is lost: not handed over, no far copy fetched, no page dropped").toEqual([`fetch ${FULL("e")}`]);
    expect([d.state(), d.held(), [...f.open]]).toEqual([{ full: ["a", "b", "c"], far: ["d", "e"], bare: [], busy: null }, [0, FULL("a"), FULL("b"), FULL("c"), FAR("d"), FAR("e")], []]);
    // (While it's lost, nothing is tried.)
    f.log.length = 0;
    await step(d, 45);
    expect([f.log, d.wants(45, 0)]).toEqual([[], false]);
    // (Back: the card loads the reach from 45 in full (b c d e) and what was held (a in full, d e's far copies).)
    f.dark = false;
    d.lost();
    expect(d.first(45, 0)).toEqual([0, FULL("a"), FULL("b"), FULL("c"), FULL("d"), FAR("d"), FULL("e"), FAR("e")]);
    expect(d.state()).toEqual({ full: IDS, far: [], bare: [], busy: null });
  });

  it("with a glide on, what's nearest where the camera is going comes in first; what may go is out of reach of both where it is and where it's going", async () => {
    // (At 12, gliding to 45: e comes in before d.)
    const f = fake(99);
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    for (const i of d.first(12, 0)) f.onGpu.add(i);
    expect(d.wants(45, 0)).toBe(true);
    d.tick(12, 0, 45, 0);
    await settle();
    expect(f.log).toEqual([`fetch ${FULL("e")}`, `adopt ${FULL("e")}`]);
    // (Short of room: a, b and c are near the camera still, so none goes for e, however far they are from where it's going.)
    const g = fake(10);
    const t = new Districts(manifest(), "player", 6, g.port, SET, dist);
    for (const i of t.first(12, 0)) g.onGpu.add(i);
    t.tick(12, 0, 45, 0);
    await settle();
    expect([g.log, t.state().full]).toEqual([[`fetch ${FULL("e")}`, `no room ${FULL("e")}`], ["a", "b", "c"]]);
  });

  it("a district's page that doesn't come is no failure of the town: its far copy stays, and it's asked for again later", async () => {
    const f = fake(99);
    const d = new Districts(manifest(), "player", 6, f.port, SET, dist);
    for (const i of d.first(12, 0)) f.onGpu.add(i);
    f.missing.add(FULL("d"));
    await step(d, 12);
    // (d didn't come: e, the next nearest, does. d isn't asked for again before `againMs`.)
    await step(d, 12);
    f.land();
    await step(d, 12);
    await step(d, 12);
    expect([d.state().full, f.log.filter((l) => l === `fetch ${FULL("d")}`).length]).toEqual([["a", "b", "c", "e"], 1]);
    f.missing.clear();
    f.now = 999;
    await step(d, 12);
    expect(f.log.filter((l) => l === `fetch ${FULL("d")}`).length).toBe(1);
    f.now = 1001;
    await step(d, 12);
    f.land();
    await step(d, 12);
    expect(d.state().full).toEqual(IDS);
  });
});

describe("the plan's districts by distance (town/districts.ts districtDist)", () => {
  it("a square is no way from its own district; a district is as far as its nearest square, the short way round where the plan wraps", () => {
    const N = PLAN.size;
    for (const [c, r] of [[PLAN.start.c, PLAN.start.r], [0, 0], [N - 1, N - 1], [20, 40]] as const) expect(districtDist(districtAt(c, r), c, r)).toBe(0);
    const west = DISTRICTS.find((d) => d.id === "meadow-w")!;
    const [, , c1, r1] = west.squares[0]!;
    // (Three squares east of its east edge, level with it: 2.5 from the edge of its last square.)
    expect(districtDist("meadow-w", c1 + 3, 2)).toBe(2.5);
    // (North of it, and past its corner.)
    expect(districtDist("meadow-w", 2, r1 + 4)).toBe(3.5);
    expect(districtDist("meadow-w", c1 + 3.5, r1 + 4.5)).toBeCloseTo(5);
    // (From the east edge of the plan, round the wrap: a square or two, not the town's width.)
    expect(PLAN.wrap.ew && districtDist("meadow-w", N - 1, 2)).toBe(0.5);
    expect(districtDist("nowhere", 0, 0)).toBe(Infinity);
  });
});
