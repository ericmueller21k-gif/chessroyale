import { describe, expect, it } from "vitest";
import { MOVE_MEAN_DB, MOVE_PEAK, soundCache } from "../src/characters/synth.ts";
import { CHAMPION_CUES } from "../src/rush/champion-sounds.ts";
import { BED, Escapement, loadOf, whirrOf, type Beat, type Load } from "../src/rush/clockwork.ts";
import { mayCry } from "../src/rush/hear.ts";
import { makeSome, RATE, RUSH_SOUNDS, rushSound, takesOf } from "../src/rush/sounds.ts";
import { measureSound } from "./rush/measure-sound.ts";

/** Rush's sounds, measured: a box of wind-up toys, with no dings (Eric, Dec 31). */
const each = RUSH_SOUNDS.flatMap((name) => Array.from({ length: takesOf(name) }, (_, take) => ({ id: `${name} ${take}`, name, s: rushSound(name, take) })));
const measured = each.map((e) => ({ ...e, m: measureSound(e.s, RATE) }));

describe("Rush's sounds", () => {
  it("each is heard, and under a piece's move in peak and loudness", () => {
    for (const { id, m } of measured) {
      expect(Number.isFinite(m.mean), id).toBe(true);
      expect(m.peak, `${id} is heard`).toBeGreaterThan(0.06);
      expect(m.peak, `${id} peak`).toBeLessThan(MOVE_PEAK / 2);
      expect(m.mean, `${id} loudness`).toBeLessThan(MOVE_MEAN_DB - 2);
    }
  });

  it("none dings: no clear note above 1.2 kHz lasts, half of each is under 800 Hz, and a phone's speaker has something to play", () => {
    for (const { id, m } of measured) {
      expect(m.rings, `${id} rings`).toBeLessThan(0.08);
      expect(m.center, `${id} center`).toBeLessThan(800);
      expect(m.middle, `${id}, 80 Hz to 1.5 kHz`).toBeGreaterThan(0.6);
      expect(m.phone, `${id}, 250 to 800 Hz`).toBeGreaterThan(0.15);
    }
  });

  it("every piece cries in 0.17 to 0.56 s, in at least two takes that differ", () => {
    const cries = RUSH_SOUNDS.filter((n) => n.startsWith("cry:"));
    expect(cries).toHaveLength(13);
    for (const name of cries) {
      expect(takesOf(name), name).toBeGreaterThanOrEqual(2);
      const [a, b] = [rushSound(name, 0), rushSound(name, 1)];
      for (const s of [a, b]) expect(s.length / RATE).toBeGreaterThan(0.17), expect(s.length / RATE).toBeLessThan(0.57);
      let same = 0;
      for (let i = 0; i < Math.min(a.length, b.length); i++) same += a[i]! * b[i]!;
      expect(Math.abs(same) / Math.sqrt(a.reduce((n, v) => n + v * v, 0) * b.reduce((n, v) => n + v * v, 0)), name).toBeLessThan(0.9);
    }
  });

  it("all 22 champions have two sounds of their own, short, soft on top and no louder than the rest", () => {
    expect(CHAMPION_CUES).toHaveLength(44);
    const heard = CHAMPION_CUES.map((cue) => ({ cue, s: rushSound(cue), m: measureSound(rushSound(cue), RATE) }));
    for (const { cue, m } of heard) {
      expect(m.seconds, cue).toBeGreaterThan(0.2);
      expect(m.seconds, cue).toBeLessThan(1.1);
      expect(m.peak, `${cue} peak`).toBeGreaterThan(0.06);
      expect(m.peak, `${cue} peak`).toBeLessThan(MOVE_PEAK / 2);
      expect(m.mean, `${cue} loudness`).toBeLessThan(MOVE_MEAN_DB);
      expect(m.small, `${cue}, on a phone`).toBeGreaterThan(0.2);
      expect(m.center, `${cue} center`).toBeLessThan(1600);
      expect(m.rings, `${cue} rings`).toBeLessThan(0.3);
    }
    expect(new Set(heard.map(({ s }) => s.slice(500, 520).join())).size, "no two alike").toBe(44);
  });

  it("a sound made a piece at a time is whole, and kept", () => {
    let some: Float32Array | null = null;
    let steps = 0;
    const once = rushSound("gone", 1);
    soundCache("rush").clear();
    while (!some) (some = makeSome("gone", 1, 1000)), steps++;
    expect(steps).toBe(Math.ceil(some.length / 1000));
    expect(some).toEqual(once);
    expect(rushSound("gone", 1)).toBe(some);
  });
});

const beatsOf = (load: Load, seconds: number, esc = new Escapement(), from = 0): Beat[] => {
  const all: Beat[] = [];
  for (let t = from; t < from + seconds; t += 0.08) all.push(...esc.beats(load, t, t + 0.08));
  return all;
};
describe("Rush's clockwork", () => {
  it("is silent when nothing walks", () => {
    expect(beatsOf({ light: 0, heavy: 0, wound: 0 }, 5)).toEqual([]);
    expect(whirrOf({ light: 0, heavy: 0, wound: 0 }).level).toBe(0);
  });

  it("thickens with the pieces and stays one bed: 60 walking tick no more than 25 times a second", () => {
    const rate = (light: number) => beatsOf({ light, heavy: 0, wound: 1 }, 10).length / 10;
    expect(rate(1)).toBeGreaterThan(2);
    expect(rate(8)).toBeGreaterThan(1.5 * rate(1));
    expect(rate(60)).toBeLessThan(25);
  });

  it("slows as they run down, and big ones tread", () => {
    const n = (l: Load) => beatsOf(l, 10).filter((b) => b.name === "tick").length;
    expect(n({ light: 3, heavy: 0, wound: 0.1 })).toBeLessThan(0.7 * n({ light: 3, heavy: 0, wound: 1 }));
    expect(beatsOf({ light: 3, heavy: 0, wound: 1 }, 5).some((b) => b.name === "tread")).toBe(false);
    expect(beatsOf({ light: 3, heavy: 1, wound: 1 }, 5).filter((b) => b.name === "tread").length).toBeGreaterThan(4);
  });

  it("sits far under everything else, and lower once it has gone on", () => {
    const esc = new Escapement();
    const mean = (b: Beat[]) => b.reduce((s, x) => s + x.level, 0) / b.length;
    const early = beatsOf({ light: 10, heavy: 2, wound: 1 }, 3, esc);
    beatsOf({ light: 10, heavy: 2, wound: 1 }, 27, esc, 3);
    const late = beatsOf({ light: 10, heavy: 2, wound: 1 }, 3, esc, 30);
    expect(Math.max(...early.map((b) => b.level))).toBeLessThan(2 * BED);
    expect(mean(late)).toBeLessThan(0.85 * mean(early));
  });

  it("counts what walks: a stopped, resting or frozen piece makes no noise", () => {
    const u = (kind: string, more: object = {}) => ({ kind, wind: 100, on: [], ...more }) as never;
    const load = loadOf({ units: [u("pawn"), u("queen"), u("hero:ninja"), u("pawn", { wind: 0 }), u("king", { resting: true }), u("rook", { on: [{ effect: "frozen", left: 9 }] })] });
    expect(load).toEqual({ light: 1, heavy: 2, wound: 1 });
  });
});

describe("Rush's battle cries", () => {
  it("five pawns sent fast don't shout five times, and yours comes over theirs", () => {
    const heard = [0, 150, 300, 450, 600].filter((ms) => mayCry("pawn", true, 10_000 + ms));
    expect(heard).toHaveLength(1);
    expect(mayCry("rook", false, 20_000)).toBe(true);
    expect(mayCry("queen", false, 20_100)).toBe(false);
    expect(mayCry("queen", true, 20_150)).toBe(true);
  });
});
