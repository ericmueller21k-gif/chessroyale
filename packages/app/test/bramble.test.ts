import { describe, expect, it } from "vitest";
import { KING_ATTACK, kingAttackHits } from "@chessroyale/chess";
import { BRAMBLE_ANIMS } from "../src/characters/bramble.ts";
import { BRAMBLE, BRAMBLE_ATTACK, BRAMBLE_PORTRAIT } from "../src/characters/bramble-circus.ts";
import { BRAMBLE_THINGS, BRAMBLE_WILD } from "../src/characters/bramble-circus-wild.ts";
import { HONEY_PIECES } from "../src/characters/bramble-honey.ts";
import { BRAMBLE_CUES, BRAMBLE_FX_CUES, BRAMBLE_SOUNDS, BRAMBLE_TRAP_CUES, BRAMBLE_WILD_CUES, brambleSound } from "../src/characters/bramble-sounds.ts";
import { BRAMBLE_JAWS, BRAMBLE_WILD_ANIMS, WILD_LEAP, WILD_REACH, wildLanding, wildStand } from "../src/characters/bramble-wild.ts";
import { ALL_CORNERS, combAnim, combCells, HONEY_COMB, HONEY_LUMP, HONEY_NET, netAnim } from "../src/characters/effects/bramble-trap.ts";
import { HONEY_BORN, HONEY_FLY, HONEY_HIT, HONEY_LAND, HONEY_POP } from "../src/characters/effects/bramble.ts";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { SELECT_FRAMING } from "../src/characters/boss-select.ts";
import { frameKeys, type Character } from "../src/characters/sprite.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";

/** Bramble, the honey bear: his art and his sounds (Dec 27; docs/decisions/2026-12-27-bramble-art.md). */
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

  it("shows his whole hat in his portrait and in his select tile, his nose and his collar too (Eric, Dec 28: never cut off)", () => {
    // (The picture's foot is his chest: only its top and its sides hold him whole.)
    const { x, y, w, h, anim, frame } = BOSS_KITS.Bramble!.portrait;
    const f = BRAMBLE.anims[anim]!.frames[frame]!;
    const box = (names: RegExp) => {
      const [xs, ys]: [number[], number[]] = [[], []];
      frameKeys(BRAMBLE, { ...f, layers: f.layers.filter((l) => names.test(l.part)) }).forEach((row, j) => row.forEach((k, i) => k && (xs.push(i), ys.push(j))));
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1] as const;
    };
    const head = box(/^(hat|pom|head|ear)/);
    expect([head[0] >= x, head[1] >= y, head[2] <= x + w]).toEqual([true, true, true]);
    // (The rows of him in the picture: none reaches past its sides.)
    frameKeys(BRAMBLE, f).slice(y, y + h).forEach((row, j) => row.forEach((k, i) => k && expect(i >= x && i < x + w, `${i}, ${y + j}`).toBe(true)));
    // The tile's shape: `span` across, as tall as wide, 2 px of line round it at its smallest (56 px), its left edge slanted by a fifth.
    const { neck, span, at } = SELECT_FRAMING.bramble!;
    const [left, top, line] = [neck[0] - span / 2, neck[1] - at * span, (2 / 56) * span];
    const hat = box(/^(hat|pom)/);
    expect(hat[1]).toBeGreaterThanOrEqual(top + line);
    expect(hat[0]).toBeGreaterThanOrEqual(left + line + 0.2 * span);
    expect(hat[2]).toBeLessThanOrEqual(left + span - line - 0.2 * span * ((hat[3] - top) / span));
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
    // The name is 114 px in and ends (with his level's bar) 87 px down; his foot is at (53, 141) and a pixel of his is 1.02 (measured at 360 and 390 wide).
    const [far, down] = [(114 - 53) / 1.02, BRAMBLE.foot[1] - (141 - 87) / 1.02];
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

  /** How far a frame's figure goes from his foot: left, right, up, down. */
  const span = (f: Parameters<typeof frameKeys>[1]) => {
    const { foot } = BRAMBLE_WILD;
    let [l, r, u, d] = [0, 0, 0, 0];
    frameKeys(BRAMBLE_WILD, { ...f, specks: [] }).forEach((row, y) => row.forEach((key, x) => { if (key) [l, r, u, d] = [Math.max(l, foot[0] - x), Math.max(r, x + 1 - foot[0]), Math.max(u, foot[1] - y), Math.max(d, y + 1 - foot[1])]; }));
    return { l, r, u, d };
  };

  it("takes him wild and back: he has dropped from beside his name as he goes down on all fours, and his jaws are known on every frame of the bite", () => {
    expect(Object.keys(BRAMBLE_WILD.anims)).toEqual([...BRAMBLE_WILD_ANIMS]);
    // (On his wheel he's 36 px behind his foot; on all fours far more.)
    const frames = BRAMBLE_WILD.anims.turn!.frames;
    const down = frames.findIndex((f) => span(f).r > 40);
    expect(frames.slice(0, down).reduce((t, f) => t + f.ms, 0)).toBe(WILD_LEAP.to);
    for (const n of ["grab", "reach", "thrash", "devour"]) expect(BRAMBLE_JAWS[n]).toHaveLength(BRAMBLE_WILD.anims[n]!.frames.length);
  });

  /** Each page as measured: his foot beside his name, his size, the board's left edge, top and width, and what he may cover. */
  const PAGES = [
    { home: { x: 47, y: 141 }, k: 1.12, board: [41, 153, 232], page: { left: 6, right: 314, top: 88, bottom: 399 } },
    { home: { x: 47, y: 141 }, k: 1.12, board: [25, 153, 304], page: { left: 6, right: 354, top: 88, bottom: 471 } },
    { home: { x: 47, y: 141 }, k: 1.12, board: [14, 153, 360], page: { left: 6, right: 384, top: 88, bottom: 527 } },
    { home: { x: 378, y: 662 }, k: 3, board: [532, 63, 600], page: { left: 190, right: 1536, top: 46, bottom: 677 } },
  ] as const;

  it("is never cut by the page's edge nor over its words, coming down beside his name, going back, and biting on any of the 64 squares", () => {
    const wild = ["charge", "grab", "reach", "thrash", "devour", "calm", "lope"].flatMap((n) => BRAMBLE_WILD.anims[n]!.frames.map(span));
    for (const s of wild) {
      expect(s.l).toBeLessThanOrEqual(WILD_REACH.nose);
      expect(s.r).toBeLessThanOrEqual(WILD_REACH.rump);
      expect(s.u).toBeLessThanOrEqual(WILD_REACH.up);
      expect(s.d).toBeLessThanOrEqual(WILD_REACH.down);
    }
    for (const { home, k, board: [bx, by, w], page } of PAGES) {
      const land = wildLanding(home, k, page);
      const q = w / 8;
      for (let c = 0; c < 8; c++)
        for (let r = 0; r < 8; r++) {
          const at = { x: bx + (c + 0.5) * q, y: by + (r + 0.5) * q };
          const s = wildStand(at, k, page);
          const [left, right] = s.turned ? [WILD_REACH.nose, WILD_REACH.rump] : [WILD_REACH.rump, WILD_REACH.nose];
          const why = `${page.right}: ${"abcdefgh"[c]}${8 - r}`;
          expect(s.x - left * k, why).toBeGreaterThanOrEqual(page.left - 0.01);
          expect(s.x + right * k, why).toBeLessThanOrEqual(page.right + 0.01);
          expect(s.y - WILD_REACH.up * k, why).toBeGreaterThanOrEqual(page.top - 0.01);
          expect(s.y + WILD_REACH.down * k, why).toBeLessThanOrEqual(page.bottom + 0.01);
          // His jaws are on the piece, or within half a square of its middle.
          const [jx, jy] = BRAMBLE_JAWS[s.bite]![2]!;
          const side = s.turned ? 1 : -1;
          expect(Math.hypot(s.x + side * jx * k - at.x, s.y + jy * k - at.y), why).toBeLessThan(q / 2);
        }
      // Down from beside his name in `turn`, and back up in `settle`, moved as `WILD_LEAP` says: never past the left edge, nor over his name (on a phone: 104 px in, 88 down).
      const go = (name: string, x: (t: number) => number, y: (t: number) => number) => {
        let t = 0;
        for (const f of BRAMBLE_WILD.anims[name]!.frames) {
          const keys = page.right < 400 ? frameKeys(BRAMBLE_WILD, { ...f, specks: [] }) : [];
          for (const u of [t, t + f.ms - 1]) {
            expect(x(u) - span(f).r * k, `${page.right}: ${name} at ${u}`).toBeGreaterThanOrEqual(page.left - 1);
            keys.forEach((row, py) => { const px = row.findIndex(Boolean); if (px >= 0 && y(u) + (py + 1 - BRAMBLE_WILD.foot[1]) * k < 88) expect(x(u) + (BRAMBLE_WILD.foot[0] - px) * k, `${page.right}: ${name} over his name at ${u}`).toBeLessThanOrEqual(104); });
          }
          t += f.ms;
        }
      };
      const part = (a: number, b: number, u: number) => a + (b - a) * Math.max(0, Math.min(1, u));
      const ease = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
      const leap = (t: number) => (t - WILD_LEAP.from) / (WILD_LEAP.to - WILD_LEAP.from);
      go("turn", (t) => part(home.x, land.x, leap(t)), (t) => part(home.y, land.y, ease(leap(t))));
      go("settle", (t) => part(land.x, home.x, t / WILD_LEAP.back), (t) => part(land.y, home.y, ease(t / WILD_LEAP.back)));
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
    for (const ch of [BRAMBLE_WILD, BRAMBLE_THINGS]) for (const c of cuesOf(ch)) expect(BRAMBLE_SOUNDS, `${ch.id} ${c}`).toContain(BRAMBLE_WILD_CUES[c]);
    for (const c of [...cuesOf(HONEY_COMB), ...cuesOf(HONEY_LUMP), HONEY_NET.anims[netAnim(3, 3)]!.frames[0]!.cue!]) expect(BRAMBLE_SOUNDS, c).toContain(BRAMBLE_TRAP_CUES[c]);
    for (const ch of [...HONEY, HONEY_HIT]) for (const c of cuesOf(ch)) expect(BRAMBLE_SOUNDS, `${ch.id} ${c}`).toContain(BRAMBLE_FX_CUES[c]);
  });
});
