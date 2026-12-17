/**
 * Chub & Chirp's challenge in their burrow (Dec 17; the mockup helper's plan, claude/boss-rooms-mockups stills/PLAN.md, section 3). The
 * pieces, in the room's pixels (37 a square), each standing on its foot:
 *
 * - `INTRO_HOPPER_CARROT`: the carrot Chirp kicks. `lie` it lies on the clover at Chirp's feet; `spin` (loops) it tumbles end over end
 *   through the air; `stuck` it has landed point first in the lawn where the table comes up.
 * - `INTRO_HOPPER_STORM` and `_FRONT`: their wipe, a wave of shamrocks and grass rising over the screen from its foot (the storm's `rise`),
 *   its front a crest of tall blades with shamrocks riding it.
 */
import type { Character, Frame, Part } from "../../characters/sprite.ts";
import { grain, paint, type Pt } from "../houses/kit.ts";

const PAL: Record<string, string> = {
  k: "#1b150e", // outline (theirs)
  R: "#e8732a", // the carrot: orange, dark, light, its shine
  K: "#a8471a",
  J: "#f79a3d",
  P: "#ffc97e",
  a: "#2b5218", // greens (Chirp's), dark to light
  b: "#447a1f",
  c: "#62a02a",
  d: "#86c13a",
  e: "#b3de5f",
  p: "#e6939b", // a clover blossom: pink, its light
  q: "#ffc2cf",
  "+": "#0d0e1244", // ground shadow
};

type Key = string | null;
/** A carrot at (cx, cy), its tip toward `ang` (radians, 0 east, y down), `len` pixels of orange and its leaves behind its shoulder. */
export function carrotAt(X: number, Y: number, cx: number, cy: number, ang: number, len = 18): Key {
  const ux = Math.cos(ang), uy = Math.sin(ang);
  const along = (X - cx) * ux + (Y - cy) * uy; // from the shoulder toward the tip
  const across = -(X - cx) * uy + (Y - cy) * ux;
  if (along >= 0 && along <= len) {
    const half = 3.4 * (1 - along / len) ** 0.75 + 0.4;
    if (Math.abs(across) > half) return null;
    if (Math.round(along) % 5 === 3 && Math.abs(across) < half - 0.6) return "K"; // its rings
    // (Lit along its upper side.)
    return across < -half * 0.35 ? (along < len * 0.4 ? "P" : "J") : across > half * 0.45 ? "K" : "R";
  }
  // Its leaves: three fronds fanning back from the shoulder.
  for (const [spread, l, k] of [[-0.45, 7, "c"], [0, 9, "d"], [0.45, 7, "b"]] as const) {
    const fx = -Math.cos(spread) * ux + Math.sin(spread) * uy;
    const fy = -Math.cos(spread) * uy - Math.sin(spread) * ux;
    const t = (X - cx) * fx + (Y - cy) * fy;
    const off = Math.abs(-(X - cx) * fy + (Y - cy) * fx);
    if (t > 0 && t < l && off < 1 - t / (l * 2.2) + 0.25) return k;
  }
  return null;
}

type Bit = { part: Part; at: Pt };
const ch = (id: string, w: number, h: number, foot: Pt, anims: Record<string, { ms: number; bits: Bit[] }[]>, loop: Record<string, boolean> = {}): Character => {
  const parts: Record<string, Part> = {};
  const out: Record<string, Character["anims"][string]> = {};
  for (const [name, frames] of Object.entries(anims))
    out[name] = {
      loop: loop[name] ?? true,
      frames: frames.map((f, i): Frame => ({
        ms: f.ms,
        layers: f.bits.map((b, j) => {
          const n = `${name}${i}p${j}`;
          parts[n] = b.part;
          return { part: n, x: b.at[0], y: b.at[1] };
        }),
      })),
    };
  return { id, name: id, w, h, foot, palette: PAL, parts, anims: out };
};

// ==== The carrot: 36 x 36, its foot on the ground under its middle. Lying, its shoulder on the left and its tip to the right; tumbling,
// turned about its middle an eighth of a turn a frame; stuck, tip down in the clover to a third of its length.

const CW = 36;
const CF = 33;
/** The carrot turned `ang` about (cx, cy), its shoulder `back` pixels behind that middle. */
const carrotBits = (ang: number, cx: number, cy: number, len = 16, clip = Infinity): Bit[] => {
  const back = len / 2;
  const sx = cx - Math.cos(ang) * back;
  const sy = cy - Math.sin(ang) * back;
  return [paint(0, 0, CW, CF + 2, (x, y) => (y + 0.5 > clip ? null : carrotAt(x + 0.5, y + 0.5, sx, sy, ang, len)))];
};
const shadowBit = (rx: number): Bit => paint(18 - rx - 1, CF - 1, 2 * rx + 3, 4, (x, y) => (Math.hypot((x + 0.5 - 18) / rx, (y + 0.5 - CF - 0.5) / 1.4) < 1 ? "+" : null), false);
export const INTRO_HOPPER_CARROT: Character = ch(
  "intro-hopper-carrot",
  CW,
  CF + 4,
  [18, CF],
  {
    lie: [{ ms: 1000, bits: [shadowBit(10), ...carrotBits(0.12, 18, CF - 4)] }],
    spin: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ ms: 60, bits: carrotBits((i * Math.PI) / 4, 18, CF - 15) })),
    // (Tip down, a third of it in the ground: drawn only down to the lawn's line.)
    stuck: [{ ms: 1000, bits: [shadowBit(6), ...carrotBits(Math.PI / 2 + 0.18, 18, CF - 3, 16, CF - 1)] }],
  },
  { lie: false, spin: true, stuck: false },
);

// ==== The wipe: grass and shamrocks, 74 x 74 a tile (tiled, rising), and its front, 74 x 40, repeating across.

/** A shamrock's three round leaves round (cx, cy), `r` each, lit from the top left; null off it. */
const shamrock = (X: number, Y: number, cx: number, cy: number, r: number): string | null => {
  for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
    const lx = cx + Math.cos(a) * r * 0.95;
    const ly = cy + Math.sin(a) * r * 0.95;
    const d = Math.hypot(X - lx, Y - ly);
    if (d < r) return d > r - 1 ? "b" : X - lx + (Y - ly) < -r * 0.4 ? "e" : "d";
  }
  return Math.hypot(X - cx, Y - cy) < 1.2 ? "a" : null;
};
/** The meadow under the crest: dark grass in blades, shamrocks and a few blossoms scattered through it (frame `f` sways it a pixel). */
const meadow = (x: number, y: number, f: number): string => {
  for (const [cx, cy, r] of [[14, 16, 5], [50, 10, 4.5], [32, 44, 5.5], [64, 52, 4], [8, 62, 4.5]] as const) {
    const k = shamrock(x + 0.5, y + 0.5, cx + (f % 2), cy, r);
    if (k) return k;
  }
  for (const [cx, cy] of [[40, 24], [22, 34], [58, 30]] as const) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < 2.4) return (x + y) % 3 ? "p" : "q";
  const blade = (x + Math.floor(y / 6) * 3 + (f >> 1)) % 5;
  return blade === 0 ? "c" : blade === 2 && grain(x, y >> 2, 31) > 0.5 ? "a" : "b";
};
export const INTRO_HOPPER_STORM: Character = ch("intro-hopper-storm", 74, 74, [37, 73], {
  idle: [0, 1, 2, 3].map((f) => ({ ms: 110, bits: [paint(0, 0, 74, 74, (x, y) => meadow(x, y, f), false)] })),
});
/** The wipe's front: a crest of tall blades leaning as they rise, shamrocks riding it, the meadow under it, carrying on into the tile. */
export const INTRO_HOPPER_FRONT: Character = ch("intro-hopper-front", 74, 40, [37, 39], {
  idle: [0, 1, 2, 3].map((f) => ({
    ms: 110,
    bits: [
      paint(0, 0, 74, 40, (x, y) => {
        const crest = 20 + Math.round(3 * Math.sin((x + f * 4) * 0.19) + 2 * Math.sin((x - f * 3) * 0.37));
        if (y < crest) {
          // Blades standing up out of it, leaning with the wave.
          for (const bx of [3, 11, 17, 26, 35, 44, 52, 59, 68]) {
            const h = 8 + ((bx * 7) % 9);
            const j = crest - y;
            if (j < h && Math.abs(x + 0.5 - bx - j * 0.25 - (f % 2)) < 1.4 * (1 - j / h) + 0.4) return j > h * 0.6 ? "e" : "d";
          }
          // Two shamrocks riding the crest.
          for (const cx of [22, 56]) {
            const k = shamrock(x + 0.5, y + 0.5, cx + f, crest - 4, 4);
            if (k) return k;
          }
          return null;
        }
        if (y < crest + 2) return "e";
        if (y < crest + 4) return "d";
        return meadow(x, y + 34, f);
      }),
    ],
  })),
});
