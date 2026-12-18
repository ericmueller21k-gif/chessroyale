/**
 * Moo & Moon's challenge's props (Eric, Dec 17: "briefly the star escapes from below and smacks the cowbell and it starts ringing, and
 * then that makes the board spawn down, UFO style"): the little star from his home's moon post (houses/moo.ts), with the Moon's happy
 * face, and the beam out of the cowbell's mouth that brings the board down. The cowbell itself is the room's (moo-art.ts
 * SHOP_MOO_COWBELL: its `ring`). At the room's pixels (37 a square), each foot at the battle spot's middle.
 */
import type { Character, Frame, Layer, Part } from "../../characters/sprite.ts";
import { grain, paint, type Pt } from "../houses/kit.ts";
import { SHOP_MOO_BELL_MOUTH } from "./moo-art.ts";

const PALETTE: Record<string, string> = {
  k: "#5a3a10", // the star's outline: a warm brown, as the Moon's
  A: "#c98a1c", // the star: shade, mid, light, shine
  B: "#f8c744",
  C: "#ffe680",
  D: "#fff8d0",
  K: "#4a2a08", // its face: eyes and smile; cheeks
  P: "#f19c96",
  W: "#ffffff", // sparkles, the smack's burst
  V: "#cfe0ff38", // the beam: its edge, its body, its core, a bright band going down it
  U: "#e6eeff5c",
  T: "#fffbe080",
  S: "#ffffffa8",
};

type Bit = { part: Part; at: Pt };
/** A prop from its animations (each frame its bits and ms, a cue on a frame). */
function prop(id: string, w: number, h: number, foot: Pt, anims: Readonly<Record<string, { loop: boolean; frames: { bits: Bit[]; ms: number; cue?: string }[] }>>): Character {
  const parts: Record<string, Part> = {};
  const out: Record<string, { loop: boolean; frames: Frame[] }> = {};
  for (const [name, a] of Object.entries(anims))
    out[name] = {
      loop: a.loop,
      frames: a.frames.map((f, i) => ({
        ms: f.ms,
        ...(f.cue ? { cue: f.cue } : {}),
        layers: f.bits.map((b, j): Layer => {
          const n = `${name}${i}p${j}`;
          parts[n] = b.part;
          return { part: n, x: b.at[0], y: b.at[1] };
        }),
      })),
    };
  return { id, name: id, w, h, foot, palette: PALETTE, parts, anims: out };
}

// ==== The star: five points, lit from the top left, the Moon's closed happy eyes, smile and pink cheeks. `fly` (a little trail of
//      sparkles under it, two frames), `smack` (squashed against the bell, a burst at its east side; its "smack" cue on the first).

const SW = 52;
const SH = 44;
const SC: Pt = [22, 18]; // its middle
const SF: Pt = [22, 30]; // its foot: under its middle, so lifted from the battle spot it starts hidden behind the hay stack
const R = 13;
const STAR: readonly Pt[] = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 ? R * 0.45 : R;
  return [Math.cos(a) * r, Math.sin(a) * r] as const;
});
/** Is (x, y) inside a polygon? */
const inside = (x: number, y: number, pts: readonly Pt[]) => {
  let n = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n = !n;
  }
  return n;
};
/** The star squashed `sq` across (1: as drawn), its face on it. */
function starBit(sq: number): Bit {
  return paint(SC[0] - 15, SC[1] - 15, 31, 31, (x, y) => {
    const u = (x + 0.5 - SC[0]) / sq;
    const v = y + 0.5 - SC[1];
    if (!inside(u, v, STAR)) return null;
    // The face (drawn for a star of 9.5 and scaled up): closed happy eyes (little arches), a smile, pink cheeks.
    const fx = Math.round((u * 9.5) / R);
    const fy = Math.round((v * 9.5) / R);
    if ((fx === -3 || fx === 2) && fy === -1) return "K";
    if ((fx === -4 || fx === -2 || fx === 1 || fx === 3) && fy === 0) return "K";
    if (fy === 3 && fx >= -1 && fx <= 1) return "K";
    if (fy === 2 && (fx === -2 || fx === 2)) return "K";
    if (fy === 2 && (fx === -4 || fx === 4)) return "P";
    const l = -u * 0.6 - v * 0.8; // lit from the top left
    return l > 4.5 ? "D" : l > 1.5 ? "C" : l < -4.5 ? "A" : "B";
  });
}
/** Its trail: a few sparkles under it, moving down a step a frame. */
const trail = (f: number): Bit =>
  paint(SC[0] - 6, SC[1] + 12, 13, 16, (x, y) => {
    const j = y - SC[1] - 12 - 3 * f;
    const i = x - SC[0];
    const on = (j === 1 && i === -2) || (j === 5 && i === 2) || (j === 9 && i === -1) || (j === 12 && i === 3);
    return on ? (j < 6 ? "W" : "C") : null;
  }, false);
/** The smack's burst on its east side: short white and gold rays. */
const burst = (big: boolean): Bit =>
  paint(SC[0] + 9, SC[1] - 10, 18, 21, (x, y) => {
    const dx = x - (SC[0] + 13);
    const dy = y - SC[1];
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const ray = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) > 0.38;
    if (!ray || d < (big ? 3 : 2) || d > (big ? 9 : 6)) return null;
    return d < 5 ? "W" : "B";
  }, false);
export const INTRO_MOO_STAR: Character = prop("intro-moo-star", SW, SH, SF, {
  fly: { loop: true, frames: [0, 1].map((f) => ({ bits: [trail(f), starBit(1)], ms: 70 })) },
  smack: {
    loop: false,
    frames: [
      { bits: [starBit(0.7), burst(true)], ms: 90, cue: "smack" },
      { bits: [starBit(0.85), burst(false)], ms: 90 },
      { bits: [starBit(1)], ms: 120 },
    ],
  },
});

// ==== The beam: out of the cowbell's mouth down onto the hay stack, a cone of pale moonlight, a bright band running down it, a few
//      sparkles in it. `on`, four frames, looping.

const BMW = 96;
const BMF = SHOP_MOO_BELL_MOUTH + 6;
const BMH = BMF + 4;
const TOP = BMF - SHOP_MOO_BELL_MOUTH; // the bell's mouth
const BOT = BMF - 22; // a little under the slab's top, so it ends on the board
const beamBit = (f: number): Bit =>
  paint(0, TOP, BMW, BOT - TOP + 1, (x, y) => {
    const v = (y - TOP) / (BOT - TOP);
    const half = 7 + v * 34;
    const d = Math.abs(x + 0.5 - BMW / 2) / half;
    if (d > 1) return null;
    const band = (y - TOP - f * 9) % 36;
    if (grain(x, y + 40 * f, 91) > 0.985) return "S"; // a sparkle
    if (d > 0.82) return "V";
    if (band >= 0 && band < 5) return "S";
    return d < 0.35 ? "T" : "U";
  }, false);
export const INTRO_MOO_BEAM: Character = prop("intro-moo-beam", BMW, BMH, [BMW / 2, BMF], {
  on: { loop: true, frames: [0, 1, 2, 3].map((f) => ({ bits: [beamBit(f)], ms: 90 })) },
});
