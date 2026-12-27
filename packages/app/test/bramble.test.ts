import { describe, expect, it } from "vitest";
import { KING_ATTACK, kingAttackHits } from "@chessroyale/chess";
import { BRAMBLE, BRAMBLE_ANIMS, BRAMBLE_ATTACK, BRAMBLE_PORTRAIT } from "../src/characters/bramble.ts";
import { HONEY_PIECES } from "../src/characters/bramble-honey.ts";
import { BRAMBLE_CUES, BRAMBLE_FX_CUES, BRAMBLE_SOUNDS, BRAMBLE_TRAP_CUES, BRAMBLE_WILD_CUES, brambleSound } from "../src/characters/bramble-sounds.ts";
import { BRAMBLE_JAWS, BRAMBLE_THINGS, BRAMBLE_WILD, BRAMBLE_WILD_ANIMS, WILD_LEAP } from "../src/characters/bramble-wild.ts";
import { ALL_CORNERS, combAnim, combCells, HONEY_COMB, HONEY_LUMP, HONEY_NET, netAnim } from "../src/characters/effects/bramble-trap.ts";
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
    for (const ch of [...FIGURES, BRAMBLE_WILD, BRAMBLE_THINGS, ...HONEY, HONEY_HIT, HONEY_LUMP]) {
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

  it("keeps clear of his name in a phone's bar: beside it nothing reaches farther out than he does standing still", () => {
    // The name is 104 px in and ends (with his level's bar) 87 px down; his foot is at (47, 141) and a pixel of his is 1.12 (measured at 360 and 390 wide).
    const [far, down] = [(104 - 47) / 1.12, BRAMBLE.foot[1] - (141 - 87) / 1.12];
    for (const [name, a] of Object.entries(BRAMBLE.anims))
      a.frames.forEach((f, i) => {
        const reach = Math.max(0, ...frameKeys(BRAMBLE, f).slice(0, Math.floor(down)).map((r) => { const x = r.findIndex(Boolean); return x < 0 ? 0 : BRAMBLE.foot[0] - x; }));
        expect(reach, `${name} ${i}`).toBeLessThanOrEqual(far);
      });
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

  it("lays the trap on 18 squares, each strand meeting another cell's, and springs it from any of them to a clean board", () => {
    for (const [col, row] of [[1, 1], [4, 2], [6, 6], [2, 1]] as const) {
      const cells = combCells(col, row);
      expect(cells).toHaveLength(18);
      const at = new Map(cells.map((c) => [`${c.col},${c.row}`, c.corners]));
      expect(at.has(`${col},${row}`)).toBe(true);
      for (const c of cells) [[-1, -1, 8], [1, -1, 4], [-1, 1, 2], [1, 1, 1]].forEach(([x, y, back], i) => expect(!!(c.corners & (1 << i))).toBe(!!((at.get(`${c.col + x!},${c.row + y!}`) ?? 0) & back!)));
      expect(frameKeys(HONEY_NET, HONEY_NET.anims[netAnim(col, row)]!.frames.at(-1)!).flat().filter(Boolean)).toEqual([]);
    }
    for (const n of ["dry", "wipe"] as const) expect(frameKeys(HONEY_COMB, HONEY_COMB.anims[combAnim(n, ALL_CORNERS)]!.frames.at(-1)!).flat().filter(Boolean)).toEqual([]);
    expect(HONEY_LUMP.anims.held!.loop).toBe(true);
  });

  it("takes him wild and back: he comes down as his front feet land, and his jaws are known on every frame of the bite", () => {
    expect(Object.keys(BRAMBLE_WILD.anims)).toEqual([...BRAMBLE_WILD_ANIMS]);
    let t = 0;
    for (const f of BRAMBLE_WILD.anims.turn!.frames) {
      if (f.cue === "slam") break;
      t += f.ms;
    }
    expect(t).toBe(WILD_LEAP.to);
    for (const n of ["grab", "thrash", "devour"]) expect(BRAMBLE_JAWS[n]).toHaveLength(BRAMBLE_WILD.anims[n]!.frames.length);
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
    for (const ch of [BRAMBLE_WILD, BRAMBLE_THINGS]) for (const c of cuesOf(ch)) expect(BRAMBLE_SOUNDS, `${ch.id} ${c}`).toContain(BRAMBLE_WILD_CUES[c]);
    for (const c of [...cuesOf(HONEY_COMB), ...cuesOf(HONEY_LUMP), HONEY_NET.anims[netAnim(3, 3)]!.frames[0]!.cue!]) expect(BRAMBLE_SOUNDS, c).toContain(BRAMBLE_TRAP_CUES[c]);
    for (const ch of [...HONEY, HONEY_HIT]) for (const c of cuesOf(ch)) expect(BRAMBLE_SOUNDS, `${ch.id} ${c}`).toContain(BRAMBLE_FX_CUES[c]);
  });
});
