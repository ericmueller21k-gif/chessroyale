import { describe, expect, it } from "vitest";
import { LOOKS, mixTint, skyOverride, skyWeights } from "../src/town/sky.ts";
import { TOWN_FEEL } from "../src/town/feel.ts";
import { Snowfall, centralDay, snowOn } from "../src/town/snow.ts";

/** The town square's sky by the time of day (src/town/sky.ts): which look shows when, and how they blend. */
const at = (h: number, m = 0) => skyWeights(h * 60 + m);
const sum = (w: Record<string, number>) => LOOKS.reduce((s, l) => s + w[l]!, 0);

describe("town square sky", () => {
  it("dawn at sunrise, day at noon, dusk in the evening, night at midnight", () => {
    expect(at(6, 30)).toEqual({ dawn: 1, day: 0, dusk: 0, night: 0 });
    expect(at(12)).toEqual({ dawn: 0, day: 1, dusk: 0, night: 0 });
    expect(at(18, 30)).toEqual({ dawn: 0, day: 0, dusk: 1, night: 0 });
    expect(at(0)).toEqual({ dawn: 0, day: 0, dusk: 0, night: 1 });
    expect(at(23, 59)).toEqual({ dawn: 0, day: 0, dusk: 0, night: 1 });
  });

  it("the looks always add up to 1, and every change blends over its half hour, never at once", () => {
    for (let m = 0; m < 1440; m += 1) {
      const w = skyWeights(m);
      expect(sum(w)).toBeCloseTo(1, 9);
      for (const l of LOOKS) expect(w[l]).toBeGreaterThanOrEqual(-1e-9);
      // A minute later, no look has moved by more than a minute's share of the blend.
      const next = skyWeights(m + 1);
      for (const l of LOOKS) expect(Math.abs(next[l] - w[l])).toBeLessThanOrEqual(1 / TOWN_FEEL.skyBlendMinutes + 1e-9);
    }
    // Halfway through each blend, half of each look, in order: night to dawn, dawn to day, day to dusk, dusk to night.
    const { dawn, day, dusk, night } = TOWN_FEEL.skyHours;
    for (const [m, a, b] of [
      [dawn, "night", "dawn"],
      [day, "dawn", "day"],
      [dusk, "day", "dusk"],
      [night, "dusk", "night"],
    ] as const) {
      expect(skyWeights(m)[a]).toBeCloseTo(0.5);
      expect(skyWeights(m)[b]).toBeCloseTo(0.5);
    }
  });

  it("?sky= picks one look, anything else leaves the clock in charge", () => {
    expect(skyOverride("dawn")).toEqual({ dawn: 1, day: 0, dusk: 0, night: 0 });
    expect(skyOverride("day")).toEqual({ dawn: 0, day: 1, dusk: 0, night: 0 });
    expect(skyOverride("dusk")).toEqual({ dawn: 0, day: 0, dusk: 1, night: 0 });
    expect(skyOverride("night")).toEqual({ dawn: 0, day: 0, dusk: 0, night: 1 });
    expect(skyOverride(null)).toBeNull();
    expect(skyOverride("noon")).toBeNull();
  });

  it("the world's tint: none by day, soft at dawn, warm at dusk, cool and darker at night, light enough to read through", () => {
    expect(mixTint({ dawn: 0, day: 1, dusk: 0, night: 0 })[3]).toBe(0);
    const dusk = mixTint({ dawn: 0, day: 0, dusk: 1, night: 0 });
    expect(dusk[0]).toBeGreaterThan(dusk[2]);
    const dawnTint = mixTint({ dawn: 1, day: 0, dusk: 0, night: 0 });
    expect(dawnTint[3]).toBeLessThan(dusk[3]); // dawn is softer than dusk
    const night = mixTint({ dawn: 0, day: 0, dusk: 0, night: 1 });
    expect(night[2]).toBeGreaterThan(night[0]);
    expect(night[3]).toBeGreaterThan(dusk[3]);
    expect(night[3]).toBeLessThanOrEqual(0.4);
  });
});

/** Snow in the town (Nov 30, src/town/snow.ts): settings.ts SNOW's window by the date in Central time, and `?snow=1|0` forcing it. */
describe("town snow switch", () => {
  const win = { from: "2026-12-01", until: "2027-01-29" };
  const at = (iso: string, asked: string | null = null, w = win) => snowOn(asked, new Date(iso), w);
  it("is on from the first day's Central midnight to the last day's end, both days included (CST, UTC-6)", () => {
    expect(centralDay(new Date("2026-12-01T05:59:59Z"))).toBe("2026-11-30");
    expect(at("2026-12-01T05:59:59Z")).toBe(false);
    expect(at("2026-12-01T06:00:00Z")).toBe(true);
    expect(at("2027-01-30T05:59:59Z")).toBe(true);
    expect(at("2027-01-30T06:00:00Z")).toBe(false);
  });
  it("follows Central daylight time in summer (UTC-5)", () => {
    const july = { from: "2026-07-04", until: "2026-07-04" };
    expect(at("2026-07-04T04:59:59Z", null, july)).toBe(false);
    expect(at("2026-07-04T05:00:00Z", null, july)).toBe(true);
    expect(at("2026-07-05T05:00:00Z", null, july)).toBe(false);
  });
  it("is off for everyone with an empty window, whatever the date", () => {
    expect(at("2026-12-15T12:00:00Z", null, { from: "", until: "" })).toBe(false);
    expect(at("2026-12-15T12:00:00Z", null, { from: "2026-12-01", until: "" })).toBe(false);
  });
  it("?snow=1 forces it on and ?snow=0 off, either way round the window; anything else leaves it to the window", () => {
    expect(at("2026-06-01T12:00:00Z", "1", { from: "", until: "" })).toBe(true);
    expect(at("2026-12-15T12:00:00Z", "0")).toBe(false);
    expect(at("2026-12-15T12:00:00Z", "yes")).toBe(true);
    expect(at("2026-06-01T12:00:00Z", "yes")).toBe(false);
  });
});

describe("town snowfall", () => {
  // (Nov 30: a held frame read before and after a pixel-ratio round trip differed: a resize scattered the flakes again.)
  it("a resize and back draws the same flakes: a resize never moves one, it only sets how many are drawn", () => {
    const rects = (f: Snowfall) => {
      const out: number[] = [];
      const ctx = { fillStyle: "", globalAlpha: 1, fillRect: (x: number, y: number, w: number, h: number) => out.push(x, y, w, h) };
      f.draw(ctx as never, 0, 0);
      return out;
    };
    const f = new Snowfall();
    f.resize(390, 664);
    f.draw({ fillStyle: "", globalAlpha: 1, fillRect: () => {} } as never, 0.05, 0);
    const before = rects(f);
    expect(f.drawn).toBe(Math.round((390 * 664) / TOWN_FEEL.snow.flakeArea));
    f.resize(366, 664);
    expect(f.drawn).toBeGreaterThan(0);
    rects(f);
    expect(f.drawn).toBeLessThan(before.length / 12);
    f.resize(390, 664);
    expect(rects(f)).toEqual(before);
  });
});
