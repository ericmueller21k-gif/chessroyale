import { describe, expect, it } from "vitest";
import { KING_ATTACK, kingAttackHits } from "@chessroyale/chess";
import { BRAMBLE, BRAMBLE_ANIMS, BRAMBLE_ATTACK, BRAMBLE_PORTRAIT } from "../src/characters/bramble.ts";
import { HONEY_PIECES } from "../src/characters/bramble-honey.ts";
import { BRAMBLE_CUES, BRAMBLE_FX_CUES, BRAMBLE_SOUNDS, brambleSound } from "../src/characters/bramble-sounds.ts";
import { HONEY_BORN, HONEY_FLY, HONEY_HIT, HONEY_LAND, HONEY_POP } from "../src/characters/effects/bramble.ts";
import { frameKeys, type Character } from "../src/characters/sprite.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";

/** Bramble, the honey bear: his art and his sounds (drafts, Dec 27, wired to nothing; docs/decisions/2026-12-27-bramble-art.md). */
const FIGURES = [BRAMBLE, BRAMBLE_ATTACK];
const HONEY = [HONEY_BORN, HONEY_FLY, HONEY_POP, HONEY_LAND];
const cuesOf = (ch: Character) => [...new Set(Object.values(ch.anims).flatMap((a) => a.frames.flatMap((f) => f.cue ?? [])))];

describe("Bramble's art", () => {
  it("has the usual set and his own dip and blow, idling in a loop", () => {
    expect(Object.keys(BRAMBLE.anims)).toEqual([...BRAMBLE_ANIMS]);
    expect(BRAMBLE.anims.idle!.loop).toBe(true);
    const p = BRAMBLE_PORTRAIT;
    expect(p.x + p.w).toBeLessThanOrEqual(BRAMBLE.w);
    expect(p.y + p.h).toBeLessThanOrEqual(BRAMBLE.h);
  });

  it("touches no edge of its frame, in colors its palette holds", () => {
    for (const ch of [...FIGURES, ...HONEY, HONEY_HIT]) {
      for (const [name, a] of Object.entries(ch.anims))
        a.frames.forEach((f, i) => {
          const keys = frameKeys({ ...ch, boss: undefined } as Character, f);
          const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.flatMap((r) => [r[0], r[ch.w - 1]])];
          expect(edge.filter(Boolean), `${ch.id} ${name} ${i}`).toEqual([]);
        });
      for (const [name, part] of Object.entries(ch.parts))
        for (const row of part.grid) for (const k of row) if (k !== "." && k !== " " && !(k in ch.palette)) throw new Error(`${ch.id} ${name}: no color "${k}"`);
    }
  });

  it("draws his honey as the four pieces that may land, each born, flying, popping and landing; a pop and a landing end on nothing", () => {
    for (const [ch, name] of [[HONEY_BORN, "born"], [HONEY_FLY, "fly"], [HONEY_POP, "pop"], [HONEY_LAND, "land"]] as const) {
      expect(Object.keys(ch.anims)).toEqual(HONEY_PIECES.map((p) => name + p[0]!.toUpperCase() + p.slice(1)));
      for (const a of Object.values(ch.anims)) {
        expect(a.loop).toBe(name === "fly");
        if (name === "pop" || name === "land") expect(frameKeys(ch, a.frames.at(-1)!).flat().filter(Boolean)).toEqual([]);
      }
    }
  });

  it("strikes a king on the attack's own hits", () => {
    const frames = BRAMBLE_ATTACK.anims.kingAttack!.frames;
    const at: number[] = [];
    let t = 0;
    for (const f of frames) {
      if (f.cue === "splat") at.push(t);
      t += f.ms;
    }
    expect(at).toEqual(kingAttackHits());
    expect(t).toBe(KING_ATTACK.ms);
  });
});

describe("Bramble's sounds", () => {
  it("each stay under a piece's move, in peak and in loudness", () => {
    for (const n of BRAMBLE_SOUNDS) {
      const s = brambleSound(n, 44100);
      let [peak, sum] = [0, 0];
      for (const v of s) {
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
      }
      expect(peak, n).toBeLessThan(MOVE_PEAK / 2);
      expect(10 * Math.log10(sum / s.length), n).toBeLessThan(MOVE_MEAN_DB - 2);
    }
  });

  it("answer every cue of his figure and his board art", () => {
    for (const ch of FIGURES) for (const c of cuesOf(ch)) expect(BRAMBLE_SOUNDS, `${ch.id} ${c}`).toContain(BRAMBLE_CUES[c]);
    for (const ch of [...HONEY, HONEY_HIT]) for (const c of cuesOf(ch)) expect(BRAMBLE_SOUNDS, `${ch.id} ${c}`).toContain(BRAMBLE_FX_CUES[c]);
  });
});
