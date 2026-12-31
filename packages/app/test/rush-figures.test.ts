import { describe, expect, it } from "vitest";
import { FOOT, H, W } from "../src/rush/figures/figure.ts";
import { build, buildKey, DRAWN } from "../src/rush/figures/pieces.ts";
import { LOOKS, PALETTES } from "../src/rush/figures/palette.ts";
import { poseOf, TIMES, type PoseName } from "../src/rush/figures/pose.ts";
import { RUSH_CARD } from "../src/rush/figures/home-card.ts";
import { frameKeys } from "../src/characters/sprite.ts";
import { RUSH_SOUNDS, rushSound } from "../src/rush/sounds.ts";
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
            expect(key, at).not.toBeNull();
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
});
