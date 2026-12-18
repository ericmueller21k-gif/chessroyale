import { afterEach, describe, expect, it } from "vitest";
import { FrameRec, setRec } from "../src/town/frame-report.ts";
import { giveFree, placeOn, shelfTakes, type FreePlace } from "../src/town/paint-gl.ts";
import { ATLAS } from "../src/town/paint.ts";
import { PIC_GROUP, PictureService } from "../src/town/picture-service.ts";
import { TAG_KEY_SPAN, TAG_KINDS, dropGoneTags, tagKey, tagMade, type TagKind } from "../src/town/tags.ts";

/**
 * The town's picture service (Nov 28, the town's structure, phase 2; docs/decisions/2026-11-28-town-picture-service.md): the one door
 * for the pictures the device makes. Asking makes and uploads nothing; a slice between frames (`pump`) does, within its budget; a
 * picture is drawn only once the GPU holds it; one asked again with a new stamp goes on being drawn until its new picture is ready;
 * when a group's pages are full the picture least lately asked for makes room, never one in use or one held; no room: it waits.
 * (Until phase 2 the name tags had a cache of their own, tags.ts `TagCache`, with the same rules: its three checks are the first
 * three below, on the service.)
 * The review of phase 2: a job in steps goes to the back of the queue after each; a `make` that throws fails alone; and only
 * pictures whose places would take the new one are let go, a round a try (the last block, on the atlas's own packing).
 * The delta review: whoever leaves the town takes their pictures with them (their places are the next comer's), and a picture
 * that isn't held and whose `make` threw is tried again a second of frames later.
 */
type Cv = { id: string; width: number };
const cv = (id: string): Cv => ({ id, width: 8 });
const src = (c: Cv) => c as unknown as CanvasImageSource;

/** A painter that holds up to `room[group]` pictures a group, uploading only in `kept`. */
function painter(room: number[] = [99, 99, 99]) {
  const queue: [Cv, number][] = [];
  const held = new Map<Cv, number>();
  const p = {
    lost: false,
    uploads: 0,
    freed: [] as string[],
    keeps: [] as string[],
    keep(c: CanvasImageSource, group = 0) {
      const x = c as unknown as Cv;
      p.keeps.push(x.id);
      queue.push([x, group]);
    },
    kepts: 0,
    kept() {
      p.kepts++;
      for (const [c, g] of queue.splice(0)) {
        if ([...held.values()].filter((x) => x === g).length >= room[g]!) continue;
        held.set(c, g);
        p.uploads++;
      }
      return 1;
    },
    holds: (c: CanvasImageSource) => held.has(c as unknown as Cv),
    free(c: CanvasImageSource) {
      const x = c as unknown as Cv;
      p.freed.push(x.id);
      held.delete(x);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i]![0] === x) queue.splice(i, 1);
    },
    held: () => [...held.keys()].map((c) => c.id).sort(),
  };
  return p;
}
const T = PIC_GROUP.text;
const L = PIC_GROUP.looks;

describe("the picture service: asked ahead, made and uploaded between frames, drawn when ready", () => {
  // (One test below sets the frame recorder: off again after each, so none runs with another's.)
  afterEach(() => setRec(null));

  it("a slice runs the painter's kept once (Nov 29, phase 4 job C's review): with a district's page going up, even with no picture sent; with nothing to upload, not at all", () => {
    const p = painter();
    const s = new PictureService(p);
    s.pump(5);
    expect(p.kepts, "nothing to upload").toBe(0);
    s.pump(5, true, true);
    expect(p.kepts, "a district's page going up, no picture sent: its strip").toBe(1);
    s.ask(T, "tag|bot|12|Ann", 0, () => ({ cv: src(cv("Ann")) }));
    s.pump(5, true, true);
    expect([p.kepts, p.held()], "pictures sent and a page going up: one kept for both, not one each").toEqual([2, ["Ann"]]);
  });

  it("holds one picture per key: a sidekick's blue tag, a pawn's white and yours gold are three of the same name; another name or size is another picture", () => {
    const p = painter();
    const s = new PictureService(p);
    const made: string[] = [];
    const ask = (key: string) => s.ask(T, key, 0, () => (made.push(key), { cv: src(cv(key)) }));
    for (const k of ["tag|bot|12|Squirt", "tag|sidekick|12|Squirt", "tag|you|12|Squirt", "tag|bot|9|Squirt", "tag|bot|12|Tex"]) expect(ask(k), "nothing is ready as it's asked").toBeNull();
    expect(made, "and nothing is made by asking").toEqual([]);
    s.pump(1e9);
    expect(made.length).toBe(5);
    expect(p.held().length).toBe(5);
    // Asked again: the same picture each, nothing made again.
    const a = ask("tag|bot|12|Squirt");
    expect(a).not.toBeNull();
    expect(ask("tag|bot|12|Squirt")).toBe(a);
    expect(ask("tag|sidekick|12|Squirt")).not.toBe(a);
    expect(made.length).toBe(5);
    expect(s.stats().ready[T]).toBe(5);
  });

  it("when its group is full, lets go of the picture least lately asked for, never one asked for in this frame or the last, and makes it again if it's asked for again", () => {
    const p = painter([99, 3, 99]);
    const s = new PictureService(p);
    const ask = (key: string) => s.ask(T, key, 0, () => ({ cv: src(cv(key)) }));
    for (const k of ["A", "B", "C"]) ask(k);
    s.pump(1e9);
    expect(p.held()).toEqual(["A", "B", "C"]);
    // Frames go by: A and C are drawn in each, B in none.
    for (let i = 0; i < 5; i++) (s.tick(), ask("A"), ask("C"));
    ask("D");
    s.pump(1e9);
    s.pump(1e9);
    expect(p.held(), "B, the least lately asked for, made room for D").toEqual(["A", "C", "D"]);
    expect(s.evicted).toBe(1);
    expect(ask("B"), "B is gone: asked for again, it's made again").toBeNull();
    // Full, and everything was asked for in this frame: nothing goes, B waits.
    s.pump(1e9);
    s.pump(1e9);
    expect(p.held()).toEqual(["A", "C", "D"]);
    expect(s.stats().stuck, "B waits for room").toBe(1);
    expect(ask("A"), "the ones in use are all still here").not.toBeNull();
    expect(ask("D")).not.toBeNull();
  });

  it("keeps a group's other pictures, and every other group's, when one is let go; one held is never let go", () => {
    const p = painter([99, 2, 1]);
    const s = new PictureService(p);
    s.ask(T, "name", 0, () => ({ cv: src(cv("name")) }), true);
    s.ask(T, "old tag", 0, () => ({ cv: src(cv("old tag")) }));
    s.ask(L, "look", 0, () => ({ cv: src(cv("look")) }));
    s.pump(1e9);
    for (let i = 0; i < 3; i++) s.tick();
    s.ask(T, "new tag", 0, () => ({ cv: src(cv("new tag")) }));
    s.pump(1e9);
    s.pump(1e9);
    expect(p.held(), "the held name stays though it's the oldest; the looks' picture is another group's").toEqual(["look", "name", "new tag"]);
    // The looks' one place: the next look takes it from the one no longer drawn; the text keeps all of its own.
    s.ask(L, "look 2", 0, () => ({ cv: src(cv("look 2")) }));
    s.pump(1e9);
    s.pump(1e9);
    expect(p.held()).toEqual(["look 2", "name", "new tag"]);
  });

  it("makes within its budget, a slice at a time, a long job a step a call; uploads only in the pump, never as it's asked", () => {
    const p = painter();
    let now = 0;
    const s = new PictureService(p, () => now);
    let steps = 0;
    const slow = (id: string) => () => ((now += 2), { cv: src(cv(id)) });
    for (const k of ["a", "b", "c", "d"]) s.ask(T, k, 0, slow(k));
    s.ask(L, "statue", 0, () => ((now += 2), ++steps < 3 ? null : { cv: src(cv("statue")) }));
    expect(p.uploads).toBe(0);
    expect(s.pump(3), "a 3 ms slice of 2 ms jobs: two made, more to do").toBe(true);
    expect(p.held()).toEqual(["a", "b"]);
    expect(s.busy).toBe(true);
    s.pump(3);
    expect(p.held()).toEqual(["a", "b", "c", "d"]);
    // The statue's three steps: a slice makes what fits, and it's ready only after the last.
    s.pump(3);
    expect(s.get("statue")).toBeNull();
    s.pump(3);
    expect(s.get("statue")).not.toBeNull();
    expect(steps).toBe(3);
    expect(s.busy).toBe(false);
    expect(s.waiting).toBe(0);
  });

  it("a job in steps never holds up the queue: after each step it goes to the back, and every slice's time is in the report's 'Between frames'", () => {
    const p = painter();
    let now = 0;
    const s = new PictureService(p, () => now);
    const rec = new FrameRec(() => now);
    rec.state = "rec";
    setRec(rec);
    // A statue's close-up, 55 steps of 4 ms, asked for first; then a newcomer's tag.
    let steps = 0;
    s.ask(L, "close", 0, () => ((now += 4), ++steps < 55 ? null : { cv: src(cv("close")) }), true);
    s.ask(T, "tag", 0, () => ((now += 1), { cv: src(cv("tag")) }));
    s.pump(3);
    expect(steps, "one step of the long job").toBe(1);
    s.pump(3);
    expect(s.get("tag"), "the tag is ready after two slices (it waited behind all 55 steps until the review: 56 slices)").not.toBeNull();
    expect(s.get("close")).toBeNull();
    expect(rec.run.between, "both slices' time counted, though only the second finished a picture").toMatchObject({ made: 1, madeMs: 9 });
    let slices = 2;
    while (s.busy) (s.pump(3), slices++);
    expect(steps).toBe(55);
    expect(s.get("close")).not.toBeNull();
    expect(rec.run.between, "every step's time is in the report, not only the last's").toMatchObject({ made: 2, madeMs: 55 * 4 + 1 });
    expect(slices, "a step a slice (each is over the budget; the tag rode with the second)").toBe(55);
  });

  it("a `make` that throws fails alone: said once, left out, not made again in the next frames, and everything else is made as ever; a new stamp is a new try", () => {
    const p = painter();
    const s = new PictureService(p);
    const said: [string, string, boolean][] = [];
    s.onFail = (key, e, hold) => said.push([key, (e as Error).message, hold]);
    let tries = 0;
    const bad = (stamp: number) => s.ask(T, "tag|bot|12|Squirt", stamp, () => { tries++; throw new Error("no 2D context"); });
    bad(1);
    s.ask(T, "good", 0, () => ({ cv: src(cv("good")) }));
    s.ask(L, "sky", 0, () => { throw new Error("no 2D context"); }, true);
    s.ask(L, "pawn", 0, () => ({ cv: src(cv("pawn")) }), true);
    for (let i = 0; i < 5; i++) s.pump(1e9);
    expect(p.held(), "the others are made (until the review the first throw stopped the service for good)").toEqual(["good", "pawn"]);
    expect(said).toEqual([["tag|bot|12|Squirt", "no 2D context", false], ["sky", "no 2D context", true]]);
    expect({ busy: s.busy, waiting: s.waiting, failed: s.stats().failed }, "nothing left waiting: the loading screen goes on").toEqual({ busy: false, waiting: 0, failed: 2 });
    // Asked again every frame it would be drawn: left out, never made again, never said again.
    for (let i = 0; i < 5; i++) (s.tick(), expect(bad(1)).toBeNull(), s.pump(1e9));
    expect(tries).toBe(1);
    expect(said.length).toBe(2);
    // A new stamp (its font came, another pixel ratio) is a new try.
    bad(2);
    s.pump(1e9);
    expect(tries).toBe(2);
    // One that had a picture keeps it drawn when its remake throws.
    const old = s.ask(T, "good", 0, () => ({ cv: src(cv("never")) }));
    expect(s.ask(T, "good", 1, () => { throw new Error("no"); })).toBe(old);
    s.pump(1e9);
    expect(s.ask(T, "good", 1, () => { throw new Error("no"); }), "its last picture goes on being drawn").toBe(old);
    expect(p.held()).toEqual(["good", "pawn"]);
  });

  it("one that isn't held and threw is tried again a second of frames later, while it's still asked for, and said once however often it throws; a held one never is (until Nov 28 none was: a tag or a bubble that threw once was missing for the whole visit)", () => {
    const p = painter();
    const s = new PictureService(p);
    const said: string[] = [];
    s.onFail = (key) => said.push(key);
    // A phone out of canvas memory for a while: no 2D context for a boss's bubble, nor for a home's sign.
    let memory = false;
    const tries = { bubble: 0, sign: 0 };
    const bubble = () => s.ask(T, "bubble|Hi", 0, () => { tries.bubble++; if (!memory) throw new Error("no 2D context"); return { cv: src(cv("bubble")) }; });
    const sign = () => s.ask(T, "sign", 0, () => { tries.sign++; throw new Error("no 2D context"); }, true);
    const frame = () => (s.tick(), bubble(), sign(), s.pump(1e9));
    expect(s.failedNow("bubble|Hi"), "never asked for: not failed").toBe(false);
    bubble();
    sign();
    expect(s.failedNow("bubble|Hi"), "on its way: not failed").toBe(false);
    s.pump(1e9);
    expect({ tries, failed: s.failedNow("bubble|Hi"), busy: s.busy }).toEqual({ tries: { bubble: 1, sign: 1 }, failed: true, busy: false });
    // 59 frames ask for both again: neither is tried.
    for (let i = 0; i < 59; i++) frame();
    expect(tries).toEqual({ bubble: 1, sign: 1 });
    // The 60th: the bubble is tried again (it throws again, and isn't said again); the held sign is not.
    frame();
    expect({ tries, said, failed: s.stats().failed }).toEqual({ tries: { bubble: 2, sign: 1 }, said: ["bubble|Hi", "sign"], failed: 3 });
    expect(s.failedNow("bubble|Hi")).toBe(true);
    // The memory is back: its next try, a second later, makes it.
    memory = true;
    for (let i = 0; i < 59; i++) frame();
    expect(bubble()).toBeNull();
    frame();
    expect({ tries, bubble: !!bubble(), failed: s.failedNow("bubble|Hi"), held: p.held() }).toEqual({ tries: { bubble: 3, sign: 1 }, bubble: true, failed: false, held: ["bubble"] });
    // One nobody asks for any more is never tried again.
    let gone = 0;
    s.ask(T, "tag|bot|12|Gone", 0, () => { gone++; throw new Error("no 2D context"); });
    for (let i = 0; i < 200; i++) (s.tick(), s.pump(1e9));
    expect({ gone, busy: s.busy, waiting: s.waiting }).toEqual({ gone: 1, busy: false, waiting: 0 });
  });

  it("what `onFail` throws comes out of the slice (the loading screen fails its load on a picture the first frame needs), the service's books straight: the next slice makes the rest", () => {
    const p = painter();
    const s = new PictureService(p);
    s.onFail = (_key, e, hold) => { if (hold) throw e; };
    s.ask(T, "sign", 0, () => { throw new Error("no 2D context"); }, true);
    s.ask(T, "tag", 0, () => ({ cv: src(cv("tag")) }));
    expect(() => s.pump(1e9, false)).toThrow("no 2D context");
    expect(s.pump(1e9), "nothing more to do after it").toBe(false);
    expect(p.held()).toEqual(["tag"]);
  });

  it("a new stamp (another pixel ratio, its font come) makes it again while the old picture is still drawn, then swaps and lets the old one go", () => {
    const p = painter();
    const s = new PictureService(p);
    let n = 0;
    const ask = (stamp: number) => s.ask(T, "tag", stamp, () => ({ cv: src(cv(`v${++n}`)), stamp }));
    ask(1);
    s.pump(1e9);
    const one = ask(1)!;
    expect(one.stamp).toBe(1);
    expect(ask(2), "the old one is drawn while the new one is on its way").toBe(one);
    expect(ask(2), "asked again meanwhile: not queued twice").toBe(one);
    s.pump(1e9);
    expect(ask(2)!.stamp).toBe(2);
    expect(n).toBe(2);
    expect(p.held()).toEqual(["v2"]);
    expect(p.freed).toEqual(["v1"]);
  });

  it("the loading screen: made without uploading, then ready once the painter's own loop has uploaded and `settle` is told", () => {
    const p = painter();
    const s = new PictureService(p);
    s.ask(T, "sign", 0, () => ({ cv: src(cv("sign")) }), true);
    s.ask(L, "ride", 0, () => ({ cvs: [src(cv("f1")), src(cv("f2"))] }));
    expect(s.pump(1e9, false), "nothing left to make").toBe(false);
    expect(p.uploads, "handed over, not uploaded").toBe(0);
    expect(s.get("sign")).toBeNull();
    p.kept();
    s.settle(true);
    expect(s.get("sign")).not.toBeNull();
    expect(s.get("ride"), "a picture of several is ready once all are on the GPU").not.toBeNull();
    expect(p.held()).toEqual(["f1", "f2", "sign"]);
  });

  it("two keys sharing one canvas hand it over once and free it with the last; dropping one on its way never makes it", () => {
    const p = painter();
    const s = new PictureService(p);
    const pawn = src(cv("pawn"));
    s.ask(L, "look 1", 0, () => ({ cvs: [pawn, src(cv("hat"))] }));
    s.ask(L, "look 2", 0, () => ({ cvs: [pawn] }));
    let made = false;
    s.ask(L, "never", 0, () => ((made = true), { cv: src(cv("never")) }));
    s.drop("never");
    s.pump(1e9);
    expect(made).toBe(false);
    expect(p.keeps.filter((k) => k === "pawn").length).toBe(1);
    s.drop("look 1");
    expect(p.held(), "the pawn stays for the look that still wears it").toEqual(["pawn"]);
    s.drop("look 2");
    expect(p.held()).toEqual([]);
  });

  it("a picture waiting for room has given back what it handed over: dropping it, or asking for it with a new stamp, doesn't free a canvas another key shares a second time", () => {
    const p = painter([99, 99, 2]);
    const s = new PictureService(p);
    const pawn = src(cv("pawn"));
    s.ask(L, "look 1", 0, () => ({ cvs: [pawn, src(cv("hat"))] }));
    s.pump(1e9);
    // Look 2 shares the pawn and brings two frames of its own: no room for both, and look 1 is in use, so it waits.
    const ask2 = (stamp: number) => s.ask(L, "look 2", stamp, () => ({ cvs: [pawn, src(cv(`f1 v${stamp}`)), src(cv(`f2 v${stamp}`))] }));
    ask2(0);
    s.pump(1e9);
    expect(s.stats().stuck).toBe(1);
    expect(p.held(), "the pawn stays: look 1 draws it").toEqual(["hat", "pawn"]);
    // (Until the review each of these let go what look 2 had already given back: the pawn left the GPU under look 1, which went on
    // counting it ready.)
    ask2(1);
    expect(p.held()).toEqual(["hat", "pawn"]);
    s.pump(1e9);
    s.drop("look 2");
    expect(p.held()).toEqual(["hat", "pawn"]);
    expect(s.get("look 1")).not.toBeNull();
  });

  it("with the context lost nothing is uploaded, counted ready or let go to make room: it all waits for the town to put it back", () => {
    const p = painter([99, 1, 99]);
    const s = new PictureService(p);
    s.ask(T, "A", 0, () => ({ cv: src(cv("A")) }));
    s.pump(1e9);
    for (let i = 0; i < 3; i++) s.tick();
    p.lost = true;
    s.ask(T, "B", 0, () => ({ cv: src(cv("B")) }));
    s.pump(1e9);
    expect(s.evicted).toBe(0);
    expect(s.get("A")).not.toBeNull();
    expect(s.get("B")).toBeNull();
    expect(s.busy).toBe(true);
  });
});

/**
 * The review of phase 2, on the atlas's own packing: a painter whose pages are filled by paint-gl.ts's `placeOn` (a freed place
 * first, then a shelf), `giveFree` and `shelfTakes`, exactly as GLPainter's `place`, `free` and `fits` use them. Only the GL upload
 * is left out. `pages` pages of 2048 px a group.
 */
type Pic = { id: string; width: number; height: number };
const pic = (id: string, width: number, height: number) => ({ id, width, height }) as unknown as CanvasImageSource;
function atlasPainter(pages: number) {
  const PAD = ATLAS.pad;
  type Pg = { shelves: { y: number; h: number; x: number }[]; top: number; free: FreePlace[] };
  const groups = new Map<number, Pg[]>();
  const queue: [Pic, number][] = [];
  const at = new Map<Pic, { pg: Pg; x: number; y: number; W: number; sh: number }>();
  const p = {
    freed: [] as string[],
    keep(c: CanvasImageSource, group = 0) {
      queue.push([c as unknown as Pic, group]);
    },
    kept() {
      for (const [c, g] of queue.splice(0)) {
        if (!groups.has(g)) groups.set(g, Array.from({ length: pages }, () => ({ shelves: [], top: 0, free: [] })));
        const W = c.width + 2 * PAD;
        for (const pg of groups.get(g)!) {
          const a = placeOn(pg, W, c.height + 2 * PAD);
          if (!a) continue;
          at.set(c, { pg, x: a.x, y: a.y, W, sh: a.h });
          break;
        }
      }
      return 1;
    },
    holds: (c: CanvasImageSource) => at.has(c as unknown as Pic),
    free(c: CanvasImageSource) {
      const x = c as unknown as Pic;
      const e = at.get(x);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i]![0] === x) queue.splice(i, 1);
      if (!e) return;
      p.freed.push(x.id);
      at.delete(x);
      giveFree(e.pg.free, e.x, e.y, e.W, e.sh);
    },
    fits: (c: CanvasImageSource, held: CanvasImageSource) => {
      const e = at.get(held as unknown as Pic);
      return !!e && shelfTakes(e.sh, (c as unknown as Pic).height + 2 * PAD);
    },
    held: () => [...at.keys()].map((c) => c.id),
  };
  return p;
}

describe("letting go to make room, on the atlas's own shelves (the review of phase 2)", () => {
  // A phone's text page as a long, busy session leaves it: a shelf of 5 bubbles (400 x 100), then 8 shelves of 11 tags each
  // (170 x 232: 236 texels a shelf with their padding), shelved to the bottom (56 texels left).
  const full = () => {
    const p = atlasPainter(1);
    const s = new PictureService(p);
    const bubbles = Array.from({ length: 5 }, (_, i) => `bubble ${i}`);
    const tags = Array.from({ length: 88 }, (_, i) => `tag ${i}`);
    const ask = (key: string, w = 170, h = 232) => s.ask(T, key, 0, () => ({ cv: pic(key, w, h) }));
    for (const k of bubbles) ask(k, 400, 100);
    for (const k of tags) ask(k);
    s.pump(1e9);
    expect(p.held().length, "the page holds them all").toBe(93);
    // Full: one tag more finds no room, and nothing may go (all were asked for in this frame).
    ask("one more");
    s.pump(1e9);
    s.pump(1e9);
    expect({ held: p.holds(pic("", 0, 0)), stuck: s.stats().stuck, evicted: s.evicted }).toEqual({ held: false, stuck: 1, evicted: 0 });
    s.drop("one more");
    return { p, s, ask, bubbles, tags };
  };

  it("a picture no shelf takes (a statue's quote, taller than every shelf) lets nothing go, however long it waits: until the review all 93 others went for it, again every second", () => {
    const { p, s, ask } = full();
    for (let i = 0; i < 5; i++) s.tick();
    // 400 x 300: the tags' shelves are 236 high, the bubbles' 104, and 56 texels are left under them.
    ask("quote", 400, 300);
    for (let i = 0; i < 200; i++) (s.pump(1e9), s.tick(), ask("quote", 400, 300));
    expect(s.evicted, "none let go").toBe(0);
    expect(p.freed.filter((id) => id !== "quote" && id !== "one more"), "none left the GPU").toEqual([]);
    expect(p.held().length).toBe(93);
    expect({ quote: s.get("quote"), stuck: s.stats().stuck }, "it waits").toEqual({ quote: null, stuck: 1 });
  });

  it("only pictures on a shelf that takes the new one are let go, the least lately asked for first; their places side by side join into its room", () => {
    const { p, s, ask, bubbles, tags } = full();
    // Frames go by: every tag but the first four (side by side on the first shelf) is drawn; the bubbles never are, so they're the
    // least lately asked for of all.
    for (let i = 0; i < 5; i++) (s.tick(), tags.slice(4).forEach((k) => ask(k)));
    // A long name's tag, 300 wide: no place of one tag (174) takes it.
    ask("long tag", 300, 232);
    s.pump(1e9);
    s.pump(1e9);
    expect(s.get("long tag"), "it has its room").not.toBeNull();
    expect(p.freed.filter((id) => id.startsWith("tag ")), "the four tags not drawn made it: a bubble's shelf (104 high) couldn't take it").toEqual(tags.slice(0, 4));
    expect(bubbles.every((k) => s.get(k)), "every bubble is still there, though none was asked for since the start").toBe(true);
    expect(s.evicted).toBe(4);
  });

  it("a player leaves: every size of their tag is gone, its keys with it, and its places are the next comer's; a tag someone still here wears stays, yours too when you share the leaver's name (until Nov 28 nothing let a leaver's pictures go, and the pages filled with everyone seen on a visit)", () => {
    const p = atlasPainter(1);
    const s = new PictureService(p);
    // The tags' keys by name, as render.ts keeps them (`tagPic`): each kind's sizes side by side, one key each that was asked for.
    const keys = new Map<string, (string | undefined)[]>();
    const tag = (name: string, kind: TagKind, S = 12) => {
      const ks = keys.get(name) ?? keys.set(name, []).get(name)!;
      const key = (ks[TAG_KINDS.indexOf(kind) * TAG_KEY_SPAN + S] ??= tagKey(kind, S, name));
      return s.ask(T, key, 0, () => ({ cv: pic(key, 170, 232) }));
    };
    // A full text page: a shelf of 5 bubbles, then 88 tags on 8 shelves. You, called Ann (your gold tag); Ann, a player (her white
    // tag, at two sizes: a 1x screen); Sam the bot and a player of the same name (one white tag between them); 84 more players.
    type Who = { name: string; kind: TagKind; draw: () => unknown };
    const one = (name: string, kind: TagKind = "bot"): Who => ({ name, kind, draw: () => tag(name, kind) });
    const ann: Who = { name: "Ann", kind: "bot", draw: () => (tag("Ann", "bot"), tag("Ann", "bot", 9)) };
    const sam2 = one("Sam");
    let here: Who[] = [one("Ann", "you"), one("Sam"), sam2, ann, ...Array.from({ length: 84 }, (_, i) => one(`Player ${i}`))];
    const frame = () => (s.tick(), here.forEach((w) => w.draw()), s.pump(1e9));
    for (let i = 0; i < 5; i++) s.ask(T, `bubble|${i}`, 0, () => ({ cv: pic(`bubble|${i}`, 400, 100) }));
    frame();
    expect({ held: p.held().length, waiting: s.waiting }, "the page holds the 5 bubbles and all 88 tags").toEqual({ held: 93, waiting: 0 });
    // Bo comes: the page is full and everyone is drawn every frame, so nothing may make room. His tag waits.
    here.push(one("Bo"));
    for (let i = 0; i < 3; i++) frame();
    expect({ bo: s.get(tagKey("bot", 12, "Bo")), stuck: s.stats().stuck, evicted: s.evicted }).toEqual({ bo: null, stuck: 1, evicted: 0 });
    // Ann and the player called Sam leave (render.ts `forgetTags`, from the town's people).
    const hers = [tagKey("bot", 9, "Ann"), tagKey("bot", 12, "Ann")];
    here = here.filter((w) => w !== ann && w !== sam2);
    dropGoneTags(keys, here, (key) => s.drop(key));
    expect(hers.map((k) => s.get(k)), "both sizes of her tag are gone").toEqual([null, null]);
    expect(p.freed, "and off the GPU: only hers").toEqual(hers);
    expect(keys.get("Ann")!.filter(Boolean), "her keys forgotten; yours, of the same name, kept").toEqual([tagKey("you", 12, "Ann")]);
    expect({ you: !!s.get(tagKey("you", 12, "Ann")), sam: !!s.get(tagKey("bot", 12, "Sam")), names: keys.size }, "your tag and Sam the bot's are still drawn").toEqual({ you: true, sam: true, names: 87 });
    expect(s.stats().ready[T]).toBe(91);
    // Bo's tag takes one of her places in the next slice: nothing else let go for it, no new shelf.
    frame();
    expect({ bo: !!s.get(tagKey("bot", 12, "Bo")), stuck: s.stats().stuck, evicted: s.evicted, held: p.held().length }).toEqual({ bo: true, stuck: 0, evicted: 0, held: 92 });
    // She comes back: her tag is asked for again, made again, and takes the other place she left.
    here.push(one("Ann"));
    frame();
    expect({ ann: !!s.get(tagKey("bot", 12, "Ann")), evicted: s.evicted, stuck: s.stats().stuck, held: p.held().length }).toEqual({ ann: true, evicted: 0, stuck: 0, held: 93 });
    // The same list again lets nothing more go. You change your name: the old one's tag goes, and its name with it.
    dropGoneTags(keys, here, (key) => s.drop(key));
    expect(p.held().length).toBe(93);
    here[0] = one("Zed", "you");
    dropGoneTags(keys, here, (key) => s.drop(key));
    expect({ old: s.get(tagKey("you", 12, "Ann")), ann: keys.get("Ann")!.filter(Boolean), held: p.held().length }).toEqual({ old: null, ann: [tagKey("bot", 12, "Ann")], held: 92 });
    here = here.filter((w) => w.name !== "Ann");
    dropGoneTags(keys, here, (key) => s.drop(key));
    expect({ ann: keys.has("Ann"), held: p.held().length }).toEqual({ ann: false, held: 91 });
  });

  it("a test hook reading the last frame's tags asks for nothing: a leaver's tag, let go, stays gone (Nov 29, main run 46218396278: `__townHere` read between `forgetTags` and the next frame, asking as a frame does, and her tag was made again for good)", () => {
    const p = painter();
    const s = new PictureService(p);
    const keys = new Map<string, (string | undefined)[]>();
    const key = tagKey("bot", 12, "Ann");
    keys.set("Ann", [])!.get("Ann")![TAG_KINDS.indexOf("bot") * TAG_KEY_SPAN + 12] = key;
    // Ann is drawn (the frame asks for her tag) and it's made between frames.
    s.tick();
    s.ask(T, key, 0, () => ({ cv: src(cv(key)) }));
    s.pump(1e9);
    expect(tagMade(keys, "Ann", "bot", 12, (k) => s.get(k)), "the hook reads her tag").not.toBeNull();
    // She leaves (render.ts `forgetTags`); the last frame still listed her tag when the hook reads it, before the next frame.
    dropGoneTags(keys, [], (k) => s.drop(k));
    expect(tagMade(keys, "Ann", "bot", 12, (k) => s.get(k)), "nothing of hers to read").toBeNull();
    s.tick();
    s.pump(1e9);
    expect({ hers: s.get(key), waiting: s.waiting, held: p.held() }, "nothing made again: the service and the GPU hold nothing of hers").toEqual({ hers: null, waiting: 0, held: [] });
  });

  it("stops after a round that made no room: one round of four a try, not round after round until all that may go are gone", () => {
    const { p, s, ask, tags } = full();
    // Eight tags not drawn, each on a shelf of its own (no two side by side): tags 0, 12, 24, 36 the least lately, then 48, 60, 72, 84.
    const first = [0, 12, 24, 36].map((i) => tags[i]!);
    const next = [48, 60, 72, 84].map((i) => tags[i]!);
    const drawn = tags.filter((k) => !first.includes(k) && !next.includes(k));
    const frame = (also: string[] = []) => (s.tick(), [...drawn, ...also].forEach((k) => ask(k)));
    frame(next);
    for (let i = 0; i < 3; i++) frame();
    ask("long tag", 300, 232);
    for (let i = 0; i < 10; i++) (s.pump(1e9), frame(), ask("long tag", 300, 232));
    expect(p.freed.filter((id) => id.startsWith("tag ")), "one round: the four least lately drawn. Their places, apart, don't take it").toEqual(first);
    expect({ evicted: s.evicted, stuck: s.stats().stuck, tag: s.get("long tag") }, "and then it waits (until the review the next slice let four more go, and so on)").toEqual({ evicted: 4, stuck: 1, tag: null });
    // Its next try, a second of frames later: one more round.
    for (let i = 0; i < 60; i++) (s.pump(1e9), frame(), ask("long tag", 300, 232));
    expect(s.evicted).toBe(8);
    for (let i = 0; i < 200; i++) (s.pump(1e9), frame(), ask("long tag", 300, 232));
    expect(s.evicted, "nothing more may go (the rest are drawn every frame): nothing more is let go").toBe(8);
    // A place freed is the next picture's that fits it: a newcomer's tag takes one, nothing let go for it.
    ask("newcomer", 150, 232);
    s.pump(1e9);
    expect({ newcomer: !!s.get("newcomer"), evicted: s.evicted }).toEqual({ newcomer: true, evicted: 8 });
  });
});
