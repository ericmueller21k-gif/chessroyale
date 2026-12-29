import { expect, it } from "vitest";
import KEY_SIZES from "../src/sizes/key-sizes.json" with { type: "json" };
import { fitSize } from "../src/fit/fit-size.ts";

const show = (w: number, h: number, touch = false) => {
  const f = fitSize(w, h, touch);
  return `${f.width}x${f.height} at ${f.scale.toFixed(3)}`;
};

it("a window that is a real size shows itself, untouched, whatever it showed before", () => {
  for (const s of KEY_SIZES.filter((s) => !s.mobile || s.name === "tablet"))
    for (const was of [null, ...KEY_SIZES.map((k) => k.name)]) expect(fitSize(s.width, s.height, s.mobile, was)).toMatchObject({ name: s.name, scale: 1 });
});

it("another window shows the real size that fills it best, near its own size", () => {
  expect([show(1100, 900), show(1366, 1024), show(1536, 864), show(2560, 1080), show(3440, 1440), show(1920, 950), show(1366, 650), show(500, 900)]).toEqual([
    "900x700 at 1.222", "1366x768 at 1.000", "1366x768 at 1.124", "1920x1080 at 1.000", "1920x1080 at 1.333", "1920x1080 at 0.880", "1366x768 at 0.846", "430x932 at 0.966",
  ]);
  // Tablets: across is the laptop's screen (as tablet-across.ts has it), upright the tablet's.
  expect([show(1024, 768, true), show(1366, 1024, true), show(1180, 820, true), show(820, 1180, true)]).toEqual([
    "1366x768 at 0.750", "1366x768 at 1.000", "1366x768 at 0.864", "768x1024 at 1.068",
  ]);
});

it("never cuts a size off, and a drag never flips it back and forth", () => {
  const drag = (path: [number, number][]) => {
    let was: string | null = null;
    let switches = 0;
    for (const [w, h] of path) {
      const f = fitSize(w, h, false, was);
      expect(f.width * f.scale).toBeLessThanOrEqual(w + 1e-6);
      expect(f.height * f.scale).toBeLessThanOrEqual(h + 1e-6);
      if (was !== null && f.name !== was) switches++;
      was = f.name;
    }
    return switches;
  };
  for (const h of [600, 777, 950, 1301]) {
    // Back and forth by a pixel at every width: at most one switch at each (onto a better size, never back).
    for (let w = 320; w < 3000; w++) expect(drag([[w, h], [w + 1, h], [w, h], [w + 1, h], [w, h]]), `${w} x ${h}`).toBeLessThanOrEqual(1);
    // One slow drag all the way out goes through each size once at most.
    expect(drag(Array.from({ length: 2700 }, (_, i) => [320 + i, h] as [number, number])), `out at ${h}`).toBeLessThanOrEqual(6);
  }
});
