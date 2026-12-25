/**
 * Moo & Moon's barn (Dec 17; docs/areas/town-square.md, "Moo & Moon's barn"): the room (a 16 x 16 barn, an aisle between three cow stalls
 * a side), Twinkle the Shopkeeper's place on the counter, the battle spot at the hay table under the cowbell, and their intro as data
 * (the star, the bell's ring, the beam bringing the board down). Pure: the art, the room (room.ts), the timeline.
 */
import { describe, expect, it } from "vitest";
import * as A from "../src/town/shops/moo-art.ts";
import { SHOPS } from "../src/town/shops/shops.ts";
import { isFloor, makeRoom, stepsFrom, tapTarget, walkable } from "../src/town/shops/room.ts";
import { introOf, marksOf } from "../src/town/shops/challenge.ts";
import { PARK_TABLE, TABLE_BOARD } from "../src/town/houses/park.ts";
import { MOO_INTRO, MOO_INTRO_FEEL } from "../src/town/shops/intros/moo.ts";
import { clipsOf, timelineAt, timelineBeats, timelineCues } from "../src/town/shops/timeline.ts";
import { SIDEKICK_SHEETS } from "../src/town/sidekick-sheets.ts";

const def = SHOPS.moo!;
const N = A.SHOP_MOO_N;
const L = A.SHOP_MOO_LAYOUT;
const room = makeRoom(L, def.keeper, N);
const at = (name: string) => L.filter((p) => p.name === name);

describe("Moo & Moon's barn", () => {
  it("is a 16 x 16 barn: its way out the doorway in the front wall's middle, the aisle reached from it to the counter", () => {
    expect(room.exits.map((s) => `${s.c},${s.r}`)).toEqual(["7,15", "8,15"]);
    const d = stepsFrom(room, room.start);
    for (let r = 4; r <= 14; r++) for (const c of [5, 10]) expect(d[r * N + c], `${c},${r}`).toBeGreaterThanOrEqual(0);
  });
  it("a tap on floor you can't walk to (behind the back stalls' walls) walks you to the square nearest it, never nowhere", () => {
    const d = stepsFrom(room, room.start);
    const cut = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        if (walkable(room, c, r) && d[r * N + c]! < 0) cut.push(`${c},${r}`);
        const to = tapTarget(room, room.start, c, r).dest!;
        expect(d[to.r * N + to.c], `a tap on ${c},${r} goes to ${to.c},${to.r}`).toBeGreaterThanOrEqual(0);
      }
    expect(cut).toContain("2,2");
  });
  it("has three cow stalls down each side of the aisle, a cow in each facing the aisle, and none of Wrangler's pens, saddles or board stand", () => {
    const walls = at("stall-wall");
    expect(walls.map((p) => `${p.col},${p.row}${p.flip ? "f" : ""}`).sort()).toEqual(["11,11f", "11,3f", "11,7f", "1,11", "1,3", "1,7"].sort());
    const cows = L.filter((p) => p.name.startsWith("cow-"));
    expect(cows).toHaveLength(6);
    // (West of the aisle facing east, as drawn; east of it mirrored, facing west: each between two partitions.)
    for (const c of cows) {
      expect(c.flip ?? false, c.name).toBe(c.col > N / 2);
      expect([3, 7, 11].some((r) => c.row > r && c.row < r + 4), c.name).toBe(true);
    }
    for (const n of ["pen", "pen-b", "saddle", "board-stand", "backdrop", "bucket", "crate"]) expect(at(n), n).toEqual([]);
    for (const p of L) expect(A.SHOP_MOO_PIECES[p.name]?.id, p.name).toMatch(/^shop-moo-/);
    // (Its floors lie flat: the aisle's concrete, the stalls' straw, the battle spot's loose hay.)
    for (const p of L) if (/^(floor|ring)/.test(p.name)) expect(isFloor(p.name), p.name).toBe(true);
  });
  it("Twinkle is the Shopkeeper: on the counter's middle, raised to its top, his squares behind it", () => {
    expect(def.kid).toBe("moo");
    expect(SIDEKICK_SHEETS[def.kid]).toBeDefined();
    expect(def.crate).toBeNull();
    expect(def.says!.length).toBeGreaterThan(1);
    expect(def.at).toEqual(A.SHOP_MOO_KEEPER_AT);
    expect(def.keeper).toEqual(A.SHOP_MOO_KEEPER);
    expect(def.lift).toBe(27);
    const counter = at("counter")[0]!;
    expect(def.at[0]).toBe(counter.col + (counter.w! - 1) / 2);
    expect(def.at[1]).toBe(counter.row);
    for (const k of def.keeper) {
      expect(k.r).toBe(counter.row - 1);
      expect(k.c >= counter.col && k.c < counter.col + counter.w!, `${k.c}`).toBe(true);
    }
  });
});

describe("Moo & Moon's challenge: the hay table, the cowbell, the beam", () => {
  const marks = marksOf(L, "across", A.SHOP_MOO_MARKS)!;
  it("its battle spot is the hay table's in the aisle: you either side of it, clear of its seats, the boss on the left", () => {
    expect(marks.table).toEqual({ c: 7.5, r: 10 });
    expect([marks.boss.c, marks.you.c]).toEqual([5.5, 9.5]);
    for (const s of [marks.bossSq, marks.youSq]) expect(walkable(room, s.c, s.r), `${s.c},${s.r}`).toBe(true);
    for (const c of [7, 8]) expect(walkable(room, c, 10), `${c},10`).toBe(false);
    // (The park table's size and foot: the board's slab lies on the stack's top.)
    expect([A.SHOP_MOO_TABLE.w, A.SHOP_MOO_TABLE.h, A.SHOP_MOO_TABLE.foot]).toEqual([PARK_TABLE.w, PARK_TABLE.h, PARK_TABLE.foot]);
    // (Eric: "a big stack of hay that the board sits on": the stack's top at the board's, at least twice as tall as the seats.)
    const t = A.SHOP_MOO_TABLE;
    const layers = t.anims.idle!.frames[0]!.layers;
    const top = layers[layers.length - 1]!;
    const grid = t.parts[top.part]!.grid;
    const height = (x: number) => t.foot[1] - (top.y + grid.findIndex((row) => row[x - top.x] !== undefined && row[x - top.x] !== "."));
    expect(Math.abs(height(t.foot[0]) - TABLE_BOARD.top)).toBeLessThanOrEqual(2);
    for (const x of [17, t.w - 17]) expect(height(t.foot[0]), `seat at ${x}`).toBeGreaterThanOrEqual(2 * height(x));
    // (The cowbell hangs right over it, its rope running up off the room's top; low enough to hang over the board, not over the counter
    // and Twinkle at the far end, with room under its mouth for the board to float down.)
    const bell = at("cowbell")[0]!;
    expect([bell.col, bell.row, bell.w]).toEqual([7, 10, 2]);
    expect(A.SHOP_MOO_BELL_MOUTH).toBeGreaterThan(TABLE_BOARD.top + 16);
    expect(A.SHOP_MOO_BELL_MOUTH).toBeLessThanOrEqual(60);
  });
  it("plays Moo's line, the star up to the bell and its smack, the bell's ring, the beam with the board floating down it, the table, the swing", () => {
    const intro = introOf("moo")!;
    expect(intro.custom).toBe(true);
    expect(intro.cues).toMatchObject({ moo: "mooHappy", ring: "mooBell", beam: "mooBeam" });
    const tl = MOO_INTRO.timeline;
    const beats = timelineBeats(tl);
    expect(beats.map((b) => b.step)).toEqual(["face", "line", "pause", "star", "smack", "beam", "table", "swing", "done"]);
    const b = Object.fromEntries(beats.map((x) => [x.step, x]));
    // (From the walk in: the hay table, and the bell hanging still; no star, beam or board.)
    const c0 = timelineAt(tl, 0).cast;
    expect(c0.table?.on).toBe(true);
    expect(c0.bell?.anim).toBe("idle");
    for (const k of ["star", "beam", "board"]) expect(c0[k]?.on ?? false, k).toBe(false);
    // (The star: from behind the stack up to the bell's west side; smacks it, falls back out of sight before the beam.)
    expect(timelineAt(tl, b.star!.at + 1).cast.star?.lift).toBeLessThan(0.2);
    expect(timelineAt(tl, b.smack!.at).cast.star).toMatchObject({ anim: "smack", lift: MOO_INTRO_FEEL.starUp });
    expect(timelineAt(tl, b.beam!.at).cast.star?.on).toBe(false);
    // (The bell rings through the smack, a clank each way, then hangs still again.)
    expect(timelineAt(tl, b.smack!.at + 1).cast.bell?.anim).toBe("ring");
    const clanks = timelineCues(tl).filter((q) => q.cue === "ring");
    expect(clanks.length).toBeGreaterThanOrEqual(3);
    for (const q of clanks) expect(q.at >= b.smack!.at && q.at < b.smack!.end).toBe(true);
    const ring = clipsOf(A.SHOP_MOO_COWBELL).ring!;
    expect(ring.ms.reduce((x, y) => x + y, 0)).toBe(b.smack!.end - b.smack!.at);
    // (The beam: the board under the bell's mouth, floating down onto the stack; the beam out by the table's beat, the board stays.)
    const top = timelineAt(tl, b.beam!.at + 1).cast;
    expect(top.beam?.on).toBe(true);
    expect(top.board?.on).toBe(true);
    expect((top.board!.lift * 37 + TABLE_BOARD.top)).toBeLessThan(A.SHOP_MOO_BELL_MOUTH);
    const end = timelineAt(tl, b.table!.at + 1).cast;
    expect(end.beam?.on).toBe(false);
    expect(end.board).toMatchObject({ on: true, lift: 0 });
    // (It stands in for the room's own hay table and bell.)
    for (const n of MOO_INTRO.stands!) expect(at(n).length, n).toBe(1);
    expect(MOO_INTRO.table).toBe(A.SHOP_MOO_TABLE);
  });
});
