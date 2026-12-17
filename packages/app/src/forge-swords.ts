/**
 * MOCKUP ONLY (branch claude/forge-mockup): the Forge's sword, three designs for Eric to pick from (notes/briefs/forge-sword-designs.md).
 * Each is a real sword: a blade, a crossguard, a wrapped grip a hand can hold, and a pommel. The chess look lives in the guard, the pommel
 * and the blade's markings, never as a piece's round base.
 * - A, Rook's Guard: a crossguard built as a rook's battlements (a tower collar in the middle, a turret at each end), a king's cross pommel.
 * - B, Knight's Hilt: one arm of the guard sweeps up into a knight's horse head (as a dragon-hilt sword's), the other curls down; a crown
 *   pommel.
 * - C, Checkered Blade: a plain, strong guard with a gem, the king's crown upside down for the pommel (its cross pointing down), and a
 *   blade whose fuller is a checkerboard that fades toward the point. Eric's favorite (Dec 17): the flow shows it.
 * Pixel art on a 32 × 96 grid (point up). Letters: k outline; b/l/d blade (base, lit edge, shade); f fuller; c/C the checker's dark and
 * faint squares; h/g/G the hilt's metal (light, base, shade); e/E gem (light, base); w/W/v the grip's wrap (base, light, dark).
 */
import type { EtchTier } from "./forge-mock.tsx";

export type SwordDesign = "rook" | "knight" | "queen";
export type SwordLook = "dull" | EtchTier;
export const SWORD_W = 32;
export const SWORD_H = 96;

// ---------- The hilts, drawn by hand. Each guard's first `up` rows overlap the blade ('.' leaves what's under it). ----------

interface Hilt {
  /** The guard (and anything rising beside the blade), from its top. */
  guard: string[];
  /** How many of the guard's rows lie over the blade's last rows. */
  up: number;
  /** The grip's rows (its wrap is drawn by code). */
  grip: number;
  /** The pommel, from just under the grip. */
  pommel: string[];
  /** The blade's markings ("rook": a small rook etched near its base; "checker": the checkered fuller). */
  mark?: "rook" | "checker";
}

/** A row with `s` in its middle (the rest empty). */
const mid = (s: string) => {
  const l = (SWORD_W - s.length) >> 1;
  return ".".repeat(l) + s + ".".repeat(SWORD_W - l - s.length);
};
/** A row with `s` starting at column `x`. */
const at = (x: number, s: string) => (".".repeat(x) + s).padEnd(SWORD_W, ".");
/** A symmetric run: its left half, mirrored. */
const sym = (half: string) => half + [...half].reverse().join("");

const HILTS: Record<SwordDesign, Hilt> = {
  // A. Rook's Guard: a turret at each tip and a merlon on each arm (the rook's battlements), a tower collar where the blade comes out
  // with a gem; a wheel pommel with the king's cross on its face.
  rook: {
    up: 4,
    guard: [
      sym("kkkk............"),
      sym("khhk.kkkk.......") ,
      sym("kghk.khhk.kkkkkk"),
      sym("kggk.kghk.khkkhh"),
      sym("kggkkkggkkkhkkhg"),
      sym("khhhhhhhhhhhhhhg"),
      sym("kgggggggggggggEe"),
      sym("kgggggggggggggEE"),
      sym("kGGGGGGGGGGGGGGG"),
      sym("kkkkkkkkkkkGGGGG"),
      sym("...........kkkkk"),
    ],
    grip: 13,
    pommel: [
      mid("kkkkkkkkkk"),
      mid("khhhhhhhhk"),
      mid("kGGGGGGGGk"),
      mid(sym("..kkkk")),
      mid(sym(".khhhh")),
      mid(sym("khhhhc")),
      mid(sym("khgggc")),
      mid(sym("khcccc")),
      mid(sym("kgcccc")),
      mid(sym("kggggc")),
      mid(sym("kGgggc")),
      mid(sym(".kGGGG")),
      mid(sym("..kkkk")),
    ],
    mark: "rook",
  },
  // B. Knight's Hilt: the right arm rises into a knight's head facing out (its mane toward the blade, as a dragon-hilt sword's head);
  // the left arm curls down to a knob; a king's crown for the pommel.
  knight: {
    up: 15,
    guard: [
      at(20, "...kk.kk...."),
      at(20, "..khkkhk...."),
      at(20, "..khgkhgk..."),
      at(20, ".khggggggk.."),
      at(20, ".khgggggggk."),
      at(20, "khGgkkggggk."),
      at(20, "kgggkkgggggk"),
      at(20, "khgggggggggk"),
      at(20, "kGggggggggGk"),
      at(20, "khgggGkkkkk."),
      at(20, "kGgggGk....."),
      at(20, "khggggGk...."),
      at(20, "kGgggggGk..."),
      at(20, "khggggggGk.."),
      at(20, "kGgggggggGk."),
      "kkkkkkkkkkkkkkkkkkkkkhgggggggGk.",
      "khhhhhhhhhhhhhhhhhhhhhhhhhhhhhhk",
      "kgggggggggggggEEgggggggggggggggk",
      "kGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGk",
      "khGkkkkkkkkkGGGGGGGGkkkkkkkkkkkk",
      "khGk........kkkkkkkk............",
      "kEEk............................",
      "kkkk............................",
    ],
    grip: 13,
    pommel: [
      mid(sym("kkkkkk")),
      mid(sym("khhhhh")),
      mid(sym("kgEggg")),
      mid(sym("kGGGGG")),
      mid(sym("khgkkh")),
      mid(sym("kgGkkg")),
      mid(sym(".kk.kG")),
      mid(sym("....kk")),
    ],
  },
  // C. Checkered Blade: a straight, heavy guard with flared tips and a gem; for the pommel the king piece's crown upside down, its cross
  // pointing down at the hilt's very end (Eric, Dec 17: "make it an upside down king piece instead... just the crown of the king").
  queen: {
    up: 1,
    guard: [
      sym("kkk........kkkkk"),
      sym("khhkkkkkkkkkhhhh"),
      sym("khhhhhhhhhhhhhhh"),
      sym("kgggggggggggggEe"),
      sym("kggggggggggggggE"),
      sym("kGGGGGGGGGGGGGGG"),
      sym("kGGkkkkkkkkkGGGG"),
      sym("kkk.........kkkk"),
    ],
    grip: 13,
    pommel: [
      mid(sym("kkkk")),
      mid(sym("khhh")),
      mid(sym("kGGG")),
      mid(sym("kkhhh")),
      mid(sym("khgggg")),
      mid(sym("kgEggE")),
      mid(sym("kggggg")),
      mid(sym("kGgggg")),
      mid(sym(".kGGGG")),
      mid("..kkkhgkkk.."),
      mid("khgk"),
      mid("kkkhgkkk"),
      mid("khhhgggk"),
      mid("kGGGgGGk"),
      mid("kkkhGkkk"),
      mid("khGk"),
      mid("kkkk"),
    ],
    mark: "checker",
  },
};

// ---------- The colors ----------

interface Colors {
  b: string;
  l: string;
  d: string;
  f: string;
  c: string;
  C: string;
  h: string;
  g: string;
  G: string;
  e: string;
  E: string;
  w: string;
  W: string;
  v: string;
}
const INK = "#14161b";
const LEATHER = { w: "#5a3a1e", W: "#7a5230", v: "#3a2412" };
export const SWORD_COLORS: Record<SwordLook, Colors> = {
  dull: { b: "#4a4d53", l: "#63666d", d: "#393b40", f: "#3c3e43", c: "#2e3034", C: "#3c3e43", h: "#45474d", g: "#34363b", G: "#26272b", e: "#3a3b40", E: "#2a2b2f", w: "#2a2b2f", W: "#3a3c41", v: "#1e1f22" },
  silver: { b: "#d4dbe3", l: "#ffffff", d: "#9ea8b3", f: "#b4bdc7", c: "#7d8793", C: "#b4bdc7", h: "#e8edf2", g: "#a7b0ba", G: "#6f7882", e: "#e0f2fe", E: "#7dd3fc", ...LEATHER },
  gold: { b: "#f3cf63", l: "#fff3c4", d: "#c99a2e", f: "#ddb44a", c: "#a8771c", C: "#ddb44a", h: "#ffe9a3", g: "#d9a53a", G: "#9a6c1c", e: "#fecaca", E: "#dc2626", ...LEATHER },
  platinum: { b: "#c6f3ee", l: "#ffffff", d: "#86cfc6", f: "#a6e3dc", c: "#4f9e95", C: "#a6e3dc", h: "#e3fffb", g: "#7fcbc2", G: "#3f8f86", e: "#ffffff", E: "#a5f3fc", ...LEATHER },
  transcendent: { b: "", l: "", d: "", f: "", c: "#6d28d9", C: "#a78bfa", h: "#c4b5fd", g: "#8b5cf6", G: "#5b21b6", e: "#cffafe", E: "#22d3ee", w: "#3b1f6b", W: "#5b3a9a", v: "#241145" },
};
/** Transcendent's blade: a prism down its length (point to base), each row its own color. */
const PRISM = ["#e9d5ff", "#a5f3fc", "#67e8f9", "#fde68a", "#fbcfe8", "#f9a8d4", "#c4b5fd"];
function mix(a: string, b: string, t: number): string {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, "0")).join("");
}
function prismAt(t: number): string {
  const x = Math.min(0.999, Math.max(0, t)) * (PRISM.length - 1);
  const i = Math.floor(x);
  return mix(PRISM[i]!, PRISM[i + 1]!, x - i);
}

// ---------- The whole sword, as rows of letters ----------

function blade(rows: number, mark: Hilt["mark"]): string[] {
  const out: string[] = [];
  for (let y = 0; y < rows; y++) {
    // (Its half-width inside the outline: the point tapers over the first rows, then 4 each side of the middle.)
    const hw = y === 0 ? 0 : Math.min(4, Math.ceil(y / 2));
    const row = Array<string>(SWORD_W).fill(".");
    if (hw === 0) {
      row[15] = row[16] = "k";
    } else {
      const L = 16 - hw;
      const R = 15 + hw;
      row[L - 1] = row[R + 1] = "k";
      for (let x = L; x <= R; x++) row[x] = x === L ? "l" : x === R ? "d" : "b";
      // (The fuller down its middle, from below the point to near the guard.)
      if (y >= 10 && y <= rows - 3) {
        if (mark === "checker") {
          // (A checkerboard four wide, its squares two by two: dark near the guard, faint up the blade, gone near the point.)
          const fromBase = rows - 3 - y;
          const band = fromBase < 18 ? "c" : fromBase < 30 ? "C" : "";
          for (let x = 14; x <= 17; x++) {
            const sq = (Math.floor((x - 14) / 2) + Math.floor((rows - y) / 2)) % 2 === 0;
            row[x] = band && sq ? band : band ? "l" : x === 15 || x === 16 ? "f" : row[x]!;
          }
        } else {
          row[15] = row[16] = "f";
        }
      }
    }
    out.push(row.join(""));
  }
  if (mark === "rook") {
    // (A small rook etched in the fuller near the base: its battlements, body and foot, in the fuller's dark.)
    const R = ["k.kk.k", "kkkkkk", ".kkkk.", ".kkkk.", ".kkkk.", "kkkkkk"];
    const top = rows - 10;
    R.forEach((s, i) => {
      const row = out[top + i]!.split("");
      [...s].forEach((ch, j) => {
        if (ch === "k") row[13 + j] = "c";
        else if (row[13 + j] === "f") row[13 + j] = "b";
      });
      out[top + i] = row.join("");
    });
  }
  return out;
}

function grip(rows: number): string[] {
  const out: string[] = [];
  for (let y = 0; y < rows; y++) {
    const row = Array<string>(SWORD_W).fill(".");
    row[12] = row[19] = "k";
    for (let x = 13; x <= 18; x++) row[x] = (x + y) % 4 === 0 ? "v" : x === 13 || x === 14 ? "W" : "w";
    out.push(row.join(""));
  }
  return out;
}

/** The sword's rows (SWORD_W wide, SWORD_H tall), point up. */
export function swordRows(design: SwordDesign): string[] {
  const h = HILTS[design];
  const rest = h.guard.length - h.up + h.grip + h.pommel.length;
  const bl = blade(SWORD_H - rest, h.mark);
  const rows = [...bl];
  // (The guard: its first `up` rows over the blade's last ones; '.' keeps what's under.)
  h.guard.forEach((s, i) => {
    if (s.length !== SWORD_W) throw new Error(`${design} guard row ${i}: ${s.length} wide`);
    const y = bl.length - h.up + i;
    const under = rows[y] ?? ".".repeat(SWORD_W);
    rows[y] = [...s].map((ch, x) => (ch === "." ? under[x]! : ch)).join("");
  });
  rows.push(...grip(h.grip));
  h.pommel.forEach((s, i) => {
    if (s.length !== SWORD_W) throw new Error(`${design} pommel row ${i}: ${s.length} wide`);
    rows.push(s);
  });
  return rows;
}

export interface Run {
  x: number;
  y: number;
  w: number;
  fill: string;
}
/** The sword as runs of one color (each a rect), for an SVG of viewBox 0 0 32 96. */
export function swordRuns(design: SwordDesign, look: SwordLook): Run[] {
  const rows = swordRows(design);
  const c = SWORD_COLORS[look];
  const runs: Run[] = [];
  rows.forEach((row, y) => {
    const t = y / rows.length;
    const color = (ch: string): string | null => {
      if (ch === ".") return null;
      if (ch === "k") return INK;
      if (look === "transcendent" && "bldf".includes(ch)) {
        const p = prismAt(t * 1.35);
        return ch === "l" ? mix(p, "#ffffff", 0.6) : ch === "d" ? mix(p, "#5b21b6", 0.35) : ch === "f" ? mix(p, "#7c3aed", 0.18) : p;
      }
      return (c as unknown as Record<string, string>)[ch] ?? INK;
    };
    let x = 0;
    while (x < row.length) {
      const fill = color(row[x]!);
      let w = 1;
      while (x + w < row.length && color(row[x + w]!) === fill) w++;
      if (fill) runs.push({ x, y, w, fill });
      x += w;
    }
  });
  return runs;
}

/** The sword's silhouette as an SVG path (the light's mask). */
export function swordSilhouette(design: SwordDesign): string {
  return swordRuns(design, "dull")
    .map((r) => `M${r.x} ${r.y}h${r.w}v1h-${r.w}z`)
    .join("");
}
