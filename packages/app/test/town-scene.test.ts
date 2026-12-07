import { describe, expect, it } from "vitest";
import { ROW_FLOATS, SLOTS, STRIPS, SceneRows, rowCorner, stripCols, wallAffine, wallBox, wallReach, writeWall, type TexPlace, type WallArt } from "../src/town/scene.ts";
import { SceneIndex } from "../src/town/scene-gl.ts";
import type { WallPlan } from "../src/town/boxes.ts";

/** A fixed stream of numbers in [0, 1). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0) / 2 ** 32);
}

/** A wall as the plan makes them: its ends on a phone's or a computer's screen, their scales, its strips and near cut. */
function wallOf(r: () => number): { w: WallPlan; ch: WallArt } {
  const k0 = 8 + r() * 300;
  const k1 = 8 + r() * 300;
  const x0 = r() * 1400 - 100;
  const near = r() < 0.3;
  const w: WallPlan = {
    on: true,
    x0,
    y0: 200 + r() * 1600,
    k0,
    x1: x0 + 4 + r() * 900,
    y1: 200 + r() * 1600,
    k1,
    dx: 0,
    dz: 0,
    strips: 1 + Math.floor(r() * STRIPS),
    shade: 0,
    step: 0,
    s0: near ? r() * 0.6 : 0,
    s1: near ? 0.6 + r() * 0.4 : 1,
  };
  const h = 20 + Math.floor(r() * 300);
  return { w, ch: { w: 16 + Math.floor(r() * 500), h, foot: [0, h - Math.floor(r() * 4)] } };
}

/**
 * Strip j's corners as render.ts drew them before the scene (`drawWall`'s strip loop: `wallAffine`, then `drawT`: the painter's
 * `drawImage` through `DPR` times the affine, its seam; `uvOf`): in device pixels, rounded to float32 as the painter stores them.
 */
function cpuCorner(w: WallPlan, ch: WallArt, tp: TexPlace, dpr: number, seam: boolean, tall: boolean, j: number, c: number): number[] {
  const m = new Float64Array(6);
  const q = new Float64Array(3);
  const uu = new Float64Array(2);
  stripCols(w, ch, j, uu);
  const u0 = uu[0]!;
  const u1 = uu[1]!;
  wallAffine(w, ch, u0, u1, tall, m, q);
  const sw = u1 - u0;
  const dw = seam && j < w.strips - 1 ? sw + 0.6 / Math.max(0.01, Math.sqrt(m[0]! * m[0]! + m[1]! * m[1]!)) : sw;
  const M = m.map((v) => dpr * v);
  const X = c === 1 || c === 2 ? u0 + dw : u0;
  const Y = c >= 2 ? ch.h : 0;
  const U = c === 1 || c === 2 ? u0 + sw : u0;
  return [M[0]! * X + M[2]! * Y + M[4]!, M[1]! * X + M[3]! * Y + M[5]!, (tp.ox + U * tp.k) / tp.tw, (tp.oy + Y * tp.k) / tp.th].map(Math.fround);
}

describe("the town's scene (Dec 6, the town engine: walls)", () => {
  it("a wall's row gives the shader's corners the CPU's strips' corners, number for number (to float32's rounding)", () => {
    const r = rng(1206);
    const f = new Float32Array(4 * ROW_FLOATS);
    const out = new Float64Array(4);
    let worst = 0;
    let worstUv = 0;
    for (let t = 0; t < 400; t++) {
      const { w, ch } = wallOf(r);
      const tp: TexPlace = { ox: Math.floor(r() * 1800), oy: Math.floor(r() * 1800), tw: 2048, th: 2048, k: r() < 0.2 ? 0.5 : 1 };
      const dpr = [1, 1.5, 2, 3][t % 4]!;
      const seam = t % 3 !== 0;
      const tall = t % 2 === 0;
      const row = t % 4;
      writeWall(f, row, w, ch, tp, 0.8, 0x1234567, dpr, tall, seam);
      for (let j = 0; j < w.strips; j++)
        for (let c = 0; c < 4; c++) {
          rowCorner(f, row, j, c, out);
          const want = cpuCorner(w, ch, tp, dpr, seam, tall, j, c);
          // (The shader's inputs are float32: a corner moves by float32's rounding of the plan's numbers, well under a hundredth of a pixel.)
          worst = Math.max(worst, Math.abs(out[0]! - want[0]!), Math.abs(out[1]! - want[1]!));
          worstUv = Math.max(worstUv, Math.abs(out[2]! - want[2]!) * 2048, Math.abs(out[3]! - want[3]!) * 2048);
        }
    }
    expect(worst).toBeLessThan(0.01);
    expect(worstUv).toBeLessThan(0.001);
  });

  it("a row holds its flags exactly (two 16-bit halves) and its alpha as the painter packs it", () => {
    const f = new Float32Array(ROW_FLOATS);
    const { w, ch } = wallOf(rng(3));
    writeWall(f, 0, w, ch, { ox: 0, oy: 0, tw: 1, th: 1, k: 1 }, 0.5, 0x3fff_fe41, 2, false, true);
    expect((f[1]! | (f[2]! << 16)) >>> 0).toBe(0x3fff_fe41);
    expect(f[3]).toBe(Math.round(0.5 * 255));
  });

  it("a wall's reach holds every corner of every strip (never too small: a cut is left out only where it can't cover a light)", () => {
    const r = rng(77);
    const bb = new Float64Array(4);
    const box = new Float64Array(4);
    const m = new Float64Array(6);
    const q = new Float64Array(3);
    const uu = new Float64Array(2);
    for (let t = 0; t < 400; t++) {
      const { w, ch } = wallOf(r);
      wallReach(w, ch, bb);
      for (const tall of [false, true]) {
        wallBox(w, ch, tall, box, m, q, uu);
        expect(box[0]).toBeGreaterThanOrEqual(bb[0]!);
        expect(box[1]).toBeGreaterThanOrEqual(bb[1]!);
        expect(box[2]).toBeLessThanOrEqual(bb[2]!);
        expect(box[3]).toBeLessThanOrEqual(bb[3]!);
      }
    }
  });

  it("a stream's index list, from its first wall to its last: its vertices between them in order and each wall's slots where it was drawn, two triangles a strip", () => {
    const ix = new SceneIndex();
    ix.room(2000, 64);
    // (3 vertices, then a wall in row 2 with 2 strips, then 6 more vertices, then a wall in row 0 with 1 strip, then whatever follows:
    // the vertices before the first wall and after the last are drawn without the list.)
    const segs = new Int32Array([3, 2, 2, 9, 0, 1]);
    const n = ix.build(segs, 2, 1000);
    const b = 2 * SLOTS;
    const want = [b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 5, b + 6, b + 4, b + 6, b + 7, 1003, 1004, 1005, 1006, 1007, 1008, 0, 1, 2, 0, 2, 3];
    expect([...ix.a.slice(ix.outAt, ix.outAt + n)]).toEqual(want);
    // (Grown for a bigger buffer, the same list; and at a place far into it.)
    ix.room(300000, 10000);
    expect([...ix.a.slice(ix.outAt, ix.outAt + ix.build(segs, 2, 1000))]).toEqual(want);
    expect(ix.a.slice(ix.outAt, ix.outAt + ix.build(segs, 2, 250000))[12]).toBe(250003);
  });

  it("rows are taken one at a time, and say which were written since they were last sent", () => {
    const R = new SceneRows(3);
    expect([R.take(), R.take(), R.take(), R.take()]).toEqual([0, 1, 2, -1]);
    expect([R.lo, R.hi]).toEqual([0, 3]);
    R.sent();
    R.reset();
    expect(R.take()).toBe(0);
    expect([R.lo, R.hi]).toEqual([0, 1]);
  });
});
