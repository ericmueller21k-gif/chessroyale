import { describe, expect, it } from "vitest";
import { makeGrid } from "../src/town/grid.ts";

/** A fixed stream of numbers in [0, 1). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0) / 2 ** 32);
}

/**
 * The town's grid (Nov 28, the town's structure, phase 4): a frame visits only the cells within reach of the camera, so placing and
 * sorting cost what's near, not the town's size.
 */
describe("the town's grid", () => {
  for (const [wrapX, wrapY] of [[true, false], [true, true], [false, false]] as const)
    it(`never misses a thing within reach, lists each once, and leaves out what's wholly behind (${wrapX ? "wrapping east-west" : "no wrap"}${wrapY ? " and north-south" : ""})`, () => {
      const cols = 54, rows = 54;
      const r = rng(7);
      const g = makeGrid(cols, rows, 6, wrapX, wrapY);
      // (Things all over, a few past the edges of a world that doesn't wrap: a box's front line can stand just off it.)
      const at = Array.from({ length: 900 }, () => [r() * (cols + 6) - 3.5, r() * (rows + 6) - 3.5] as const);
      at.forEach(([x, y], id) => g.add(id, x, y));
      const out = new Int32Array(at.length);
      const off = (a: number, b: number, n: number, wraps: boolean) => (wraps ? ((((a - b + n / 2) % n) + n) % n) - n / 2 : a - b);
      for (let q = 0; q < 400; q++) {
        const x = r() * (cols + 10) - 5, y = r() * (rows + 10) - 5, reach = 2 + r() * 26;
        const a = r() * Math.PI * 2, hx = Math.sin(a), hy = Math.cos(a), behind = q % 3 ? 2 + r() * 8 : Infinity;
        // (The camera's rim: `reach` ahead, 1.2 or 1.6 times it across, as the phone's and the computer's are; or a circle.)
        const stretch = [1, 1.2, 1.6, 0.8][q % 4]!;
        const n = g.near(x, y, reach, out, hx, hy, behind, stretch);
        const got = new Set(out.subarray(0, n));
        expect(got.size, "each id once").toBe(n);
        at.forEach(([px, py], id) => {
          const ox = off(px, x, cols, wrapX), oy = off(py, y, rows, wrapY);
          const ahead = ox * hx + oy * hy, across = ox * hy - oy * hx;
          if (Math.hypot(across / stretch, ahead) <= reach && ahead >= -behind) expect(got.has(id), `thing ${id} at (${px.toFixed(1)}, ${py.toFixed(1)}), ${across.toFixed(1)} across and ${ahead.toFixed(1)} ahead of (${x.toFixed(1)}, ${y.toFixed(1)}), reach ${reach.toFixed(1)} x ${stretch}`).toBe(true);
        });
      }
    });

  it("a town twice as wide costs a frame the same: the cells read and the things listed for one view don't grow with it", () => {
    const fill = (cols: number) => {
      const g = makeGrid(cols, 54, 6, true, false);
      const r = rng(3);
      const town = Array.from({ length: 700 }, () => [r() * 54, r() * 54] as const);
      let id = 0;
      // (The same town side by side, as many times as fit.)
      for (let k = 0; k < cols / 54; k++) for (const [x, y] of town) g.add(id++, x + k * 54, y);
      const out = new Int32Array(id);
      return { n: g.near(22, 25, 18, out, 0, 1, 9, 1.2), cells: g.visited, all: id };
    };
    const one = fill(54), two = fill(108), four = fill(216);
    expect([two.all, four.all]).toEqual([one.all * 2, one.all * 4]);
    expect(one.n).toBeLessThan(one.all * 0.55);
    expect([two.n, two.cells, four.n, four.cells]).toEqual([one.n, one.cells, one.n, one.cells]);
  });

  it("can't be added to once it's read", () => {
    const g = makeGrid(12, 12, 6, false, false);
    g.add(0, 1, 1);
    expect(g.near(1, 1, 3, new Int32Array(4))).toBe(1);
    expect(() => g.add(1, 2, 2)).toThrow(/sealed/);
  });
});
