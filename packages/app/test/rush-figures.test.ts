import { describe, expect, it } from "vitest";
import { crankAt, lookOf, WOKEN_MS } from "../src/rush/figures/figure.ts";
import type { UnitKind } from "@chessroyale/chess/rush";
import { build, buildKey, DRAWN, type Drawn } from "../src/rush/figures/pieces.ts";
import { LOOKS, PALETTES } from "../src/rush/figures/palette.ts";
import { poseOf, TIMES, type PoseName } from "../src/rush/figures/pose.ts";
import { FOOT, H, paintShape, readShapes, RIM_KEY, SHAPE_IDS, shapeText, W } from "../src/rush/figures/shape-art.ts";
import SHAPES from "../src/rush/figures/shapes.txt?raw";
import { RUSH_CARD } from "../src/rush/figures/home-card.ts";
import { frameKeys } from "../src/characters/sprite.ts";
import { makeSome, RUSH_SOUNDS, rushSound } from "../src/rush/sounds.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";

const [X, Y] = FOOT;

describe("Rush's pieces", () => {
  it("every piece, in every frame and from both sides, is whole in its picture, in colors both sides have", () => {
    for (const kind of DRAWN)
      for (const name of Object.keys(TIMES) as PoseName[])
        for (let i = 0; i < TIMES[name].frames; i++)
          for (const view of [0, 180]) {
            const { rows, key } = build(kind, poseOf(name, i)).draw(W, H, X, Y, view);
            const at = `${kind} ${name} ${i} ${view}`;
            const text = rows.join("");
            expect(text.replaceAll(".", "").length, at).toBeGreaterThan(80);
            // (A pixel clear all round, for its outline and its rim.)
            for (const edge of [rows[0]!, rows[1]!, rows[H - 1]!, rows[H - 2]!, rows.map((r) => r[0]! + r[1]! + r[W - 1]! + r[W - 2]!).join("")]) expect(/^\.+$/.test(edge), `${at} is cut off`).toBe(true);
            for (const k of new Set(text)) if (k !== ".") for (const p of PALETTES) expect(p[k], `${at}: ${k}`).toMatch(/^#[0-9a-f]{6}$/);
            // (The hand's own key is left out while it winds another's.)
            if (name !== "crank") expect(key, at).not.toBeNull();
          }
  });

  it("out of wind, every piece slumps: lower than it walks, from both sides, with its feet on the ground", () => {
    const top = (kind: Drawn, name: PoseName, view: number) => build(kind, poseOf(name, 0)).draw(W, H, X, Y, view).rows.findIndex((r) => /[^.]/.test(r));
    for (const kind of DRAWN)
      for (const view of [0, 180]) {
        expect((Y - top(kind, "stopped", view)) / (Y - top(kind, "walk", view)), `${kind} ${view}`).toBeLessThan(0.95);
        expect(poseOf("stopped", 0).left[1] + poseOf("stopped", 1).right[1]).toBe(0);
      }
  });

  it("out of wind it's gray whatever its upgrades, and a hand brings its colors back halfway", () => {
    expect([lookOf("stopped", 0, "gold"), lookOf("woken", 0, "steel"), lookOf("woken", WOKEN_MS / 2, "steel"), lookOf("tired", 0), lookOf("stopped", 0, "frozen")]).toEqual(["spent", "spent", "steel", undefined, "frozen"]);
  });

  it("a hand reaches from where it stands to its friend's key, and back", () => {
    const [hand, px] = [{ x: 100, y: 160 }, 40];
    for (const kind of [...DRAWN, "hero:clown"] as UnitKind[])
      for (const up of [true, false]) {
        const at = (t: number) => crankAt(hand, { kind, x: 100, y: 100, up, px }, t);
        expect(at(0)).toEqual(hand);
        expect(at(WOKEN_MS)).toEqual(hand);
        // (A key is on a back: over the feet, and within half a square of the middle.)
        for (const t of [100, 200, 300, 400]) {
          expect(at(t).y, `${kind} ${t}`).toBeLessThan(100);
          expect(at(t).y, `${kind} ${t}`).toBeGreaterThan(100 - px);
          expect(Math.abs(at(t).x - 100), `${kind} ${t}`).toBeLessThan(px / 2);
        }
      }
  });

  it("the key turns: each of its frames is its own picture", () => {
    const seen = new Set(Array.from({ length: 8 }, (_, i) => buildKey((i / 8) * 180, false).draw(W, H, X, Y, 180).rows.join("")));
    expect(seen.size).toBe(8);
  });

  it("every look recolors only colors that are there", () => {
    for (const side of [0, 1] as const) for (const look of Object.values(LOOKS)) for (const [k, c] of Object.entries(look(side))) { expect(PALETTES[side][k]).toBeDefined(); expect(c).toMatch(/^#[0-9a-f]{6}$/); }
  });

  it("home's picture is whole in its 32 by 32", () => {
    for (const f of RUSH_CARD.anims.idle!.frames) expect(frameKeys(RUSH_CARD, f)[0]!.every((k) => k === null)).toBe(true);
  });
});

describe("Rush's pictures, made ahead", () => {
  it("shapes.txt is what the art draws (if not, run: npx tsx scripts/bake-rush.ts)", () => {
    const baked = readShapes(SHAPES);
    expect([...baked.keys()]).toEqual(SHAPE_IDS);
    // (Which shapes differ, not their rows: those are thousands of lines.)
    expect(SHAPE_IDS.filter((id) => shapeText(id, paintShape(id)) !== shapeText(id, baked.get(id)!()))).toEqual([]);
  }, 60_000);

  it("every key in it has a color on both sides", () => {
    const keys = new Set([...readShapes(SHAPES).values()].flatMap((s) => [...new Set(s().rows)]));
    for (const k of keys) if (k !== "." && k !== "\n" && k !== RIM_KEY) for (const p of PALETTES) expect(p[k], k).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("Rush's sounds", () => {
  it("each is finite and heard, under a piece's move in peak and loudness, and quick to make", () => {
    for (const name of RUSH_SOUNDS) {
      const s = rushSound(name, 44100);
      let [peak, sum] = [0, 0];
      for (const v of s) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      expect(Number.isFinite(sum), name).toBe(true);
      expect(peak, `${name} is heard`).toBeGreaterThan(0.06);
      expect(peak, `${name} peak`).toBeLessThan(MOVE_PEAK / 2);
      expect(10 * Math.log10(sum / s.length), `${name} loudness`).toBeLessThan(MOVE_MEAN_DB - 2);
      expect(s.length / 44100, name).toBeLessThan(1.5);
    }
  });

  it("a sound made a piece at a time is whole, and kept", () => {
    let some: Float32Array | null = null;
    let steps = 0;
    while (!some) (some = makeSome("burst", 22050, 1000)), steps++;
    expect(steps).toBe(Math.ceil(some.length / 1000));
    expect(rushSound("burst", 22050)).toBe(some);
    for (let i = 1000; i < some.length; i += 1000) expect(some.subarray(i, i + 20).some((v) => v !== 0)).toBe(true);
  });
});
