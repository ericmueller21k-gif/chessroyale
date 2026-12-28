/**
 * Bramble's ultimate on the board: the honeycomb trap (Dec 27, 2026; played by components/Bramble.tsx; docs/decisions/2026-12-27-bramble-art.md).
 * A cell of comb on every other square of b2 to g7 (18 of them, on either color), joined corner to corner by thin strands, so it reads as
 * one net. All of it is an overlay: the board and its pieces stay as they are.
 *
 *   honeyComb  one square, under the pieces and the square marks: a thick rim round a clear middle, so the square's own color shows. Each
 *              animation comes for each set of corners its strands go to (`combAnim`): `spread` (once: a drop runs out, takes its six
 *              sides, throws its strands), `hold` (loop: now and then a slow shine), `dry` (it dulls, cracks and is gone) and `wipe`
 *              (one cell cleaned off alone).
 *   honeyNet   the whole board, over the pieces: every cell and strand lets go and rushes in to the square stepped on (`netAnim`), about
 *              half a second. Its first frame is the comb as it lies: take the comb away as it starts.
 *   honeyLump  a square and room round it, over the piece caught: `seal` (it closes on it), `held` (loop: its shine) and `torn` (bitten
 *              open; ends on nothing). Clear enough that any piece, white or black, still reads inside.
 */
import { paintBox, type Painter, type Pt } from "../bramble-paint.ts";
import { HONEY_KEYS } from "../bramble-honey.ts";
import { SQUARE } from "./common.ts";
import { lazyAnim, lazyParts, type Anim, type Character, type Frame, type Speck } from "../sprite.ts";

const S = SQUARE;
const MID = S / 2;
/** A cell's middle to its flat side, px. */
const R = 12.4;
const PALETTE = { k: "#5e2c04", ...HONEY_KEYS, "!": "#ffcf5a66", "+": "#ffe08a9c", "-": "#c97a1280" };
const { parts, add } = lazyParts();
const unit = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => unit(v) ** 2 * (3 - 2 * unit(v));
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** How deep (x, y) from its middle is in a six-sided cell `r` px from middle to side (under 0: outside it). */
const hexagon = (x: number, y: number, r: number) => r - Math.max(Math.abs(y), Math.abs(y) / 2 + Math.abs(x) * 0.866);
/** How near (x, y) is to the line a-b, and how far along it (0 to 1). */
function toLine(x: number, y: number, a: Pt, b: Pt): [d: number, t: number] {
  const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
  const t = unit(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1));
  return [Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t), t];
}

/** A cell's corners, a bit each: top left 1, top right 2, bottom left 4, bottom right 8. */
export const ALL_CORNERS = 15;
const CORNERS: readonly Pt[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

interface CellLook {
  corners: number;
  /** 0 a drop to 1 a whole cell. */
  grown?: number;
  /** How far its strands have got to their corners, 0 to 1. */
  strands?: number;
  /** Where a band of light crosses it (px along its diagonal). */
  shine?: number;
  /** 0 fresh to 1 dried away. */
  dry?: number;
  /** Cleaned off from its left up to here, px. */
  wiped?: number;
}
function paintCell(p: Painter, l: CellLook, ox = 0, oy = 0): void {
  const { corners, grown = 1, strands = 1, shine, dry = 0, wiped } = l;
  const r = R * (0.25 + 0.75 * grown);
  const inside = (x: number, y: number): number => {
    const flat = hexagon(x, y, r);
    const drop = r * 0.95 - Math.hypot(x, y * 1.05);
    let d = drop + (flat - drop) * ease(grown * 1.4 - 0.4);
    if (strands > 0)
      CORNERS.forEach(([cx, cy], i) => {
        if (!(corners & (1 << i))) return;
        const a: Pt = [cx * r * 0.56, cy * r * 0.94];
        const [far, t] = toLine(x, y, a, [a[0] + (cx * (MID + 1) - a[0]) * strands, a[1] + (cy * (MID + 1) - a[1]) * strands]);
        d = Math.max(d, 1.9 - 0.5 * Math.sin(Math.PI * t) - far);
      });
    if (wiped !== undefined) d = Math.min(d, x + y * 0.35 + MID - wiped - 1.2 * Math.sin(y * 1.3));
    return d;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const [u, v] = [x + 0.5 - MID, y + 0.5 - MID];
      const d = inside(u, v);
      if (d <= 0) continue;
      if (dry > 0 && hash(x >> 1, y >> 1) < dry * 1.25 - 0.25) continue;
      const lit = inside(u - 1, v - 1) < d;
      const heaped = wiped !== undefined && u + v * 0.35 + MID - wiped < 4;
      const band = shine !== undefined && Math.abs(u + v - shine) < 2.6;
      let key = d < 1 ? (lit ? "1" : "k") : d < 2 ? (lit ? "4" : "2") : d < 3 ? (lit ? "5" : "3") : d < 4 ? (lit ? "3" : "4") : d < 4.8 ? (lit ? "-" : "+") : "!";
      if (d >= 4.8 && u + v < -7 && u + v > -11 && v < 2) key = "+";
      if (band) key = d < 1 ? key : d < 4 ? "6" : "+";
      if (heaped) key = d < 1 ? "k" : lit ? "5" : "4";
      if (dry > 0 && d >= 1) key = key === "5" || key === "4" || key === "6" ? "3" : key === "3" ? "2" : key;
      p.dot(ox + x, oy + y, key);
    }
}
function cell(l: CellLook): string {
  const name = `cell:${JSON.stringify(l)}`;
  return add(name, () => paintBox([0, 0, S, S], (p) => paintCell(p, l), false));
}
const one = (l: CellLook, ms: number, more: Partial<Frame> = {}): Frame => ({ ms, layers: [{ part: cell(l), x: 0, y: 0 }], ...more });
const inSquare = (s: readonly Speck[]) => s.filter(([x, y]) => x >= 0 && y >= 0 && x < S && y < S);

const spread = (corners: number): Anim => ({
  loop: false,
  frames: [
    ...[0.1, 0.3, 0.55, 0.8].map((grown, i) => one({ corners, grown, strands: 0 }, 60, i ? {} : { cue: "spread" })),
    one({ corners, grown: 1, strands: 0.35 }, 60),
    one({ corners, grown: 1, strands: 0.75 }, 60),
    ...[-14, -4, 6, 16].map((shine) => one({ corners, shine }, 55)),
  ],
});
const hold = (corners: number): Anim => ({ loop: true, frames: [one({ corners }, 4200), ...[-18, -12, -6, 0, 6, 12, 18].map((shine) => one({ corners, shine }, 90))] });
const dry = (corners: number): Anim => ({
  loop: false,
  frames: [...[0.02, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92].map((d, i) => one({ corners, dry: d }, 90, i === 1 ? { cue: "dry" } : {})), { ms: 40, layers: [] }],
});
const wipe = (corners: number): Anim => ({
  loop: false,
  frames: [
    ...[2, 8, 15, 22, 29].map((wiped, i) => one({ corners, wiped }, 55, i ? {} : { cue: "wipe" })),
    { ms: 80, layers: [], specks: inSquare([[29, 14, "4"], [30, 14, "3"], [28, 20, "4"], [28, 21, "2"]]) },
    { ms: 40, layers: [] },
  ],
});
export type CombAnim = "spread" | "hold" | "dry" | "wipe";
/** A cell's animation with strands to these corners. */
export const combAnim = (name: CombAnim, corners: number): string => `${name}${corners}`;

export const HONEY_COMB: Character = {
  id: "honeyComb",
  name: "honeyComb",
  w: S,
  h: S,
  foot: [MID, S],
  palette: PALETTE,
  parts,
  anims: Object.fromEntries(([["spread", spread], ["hold", hold], ["dry", dry], ["wipe", wipe]] as const).flatMap(([name, make]) => Array.from({ length: 16 }, (_, c) => [combAnim(name, c), lazyAnim(() => make(c))]))),
};

// ---- The net. Squares are counted as the board is seen: column and row from its top left, 0 to 7; the comb lies on 1 to 6.

export interface CombCell {
  col: number;
  row: number;
  corners: number;
}
/** The comb's 18 cells that hold (`col`, `row`)'s color, each with the corners another cell meets it at. */
export function combCells(col: number, row: number): CombCell[] {
  const on = (c: number, r: number) => c > 0 && c < 7 && r > 0 && r < 7 && (c + r + col + row) % 2 === 0;
  const out: CombCell[] = [];
  for (let r = 1; r < 7; r++) for (let c = 1; c < 7; c++) if (on(c, r)) out.push({ col: c, row: r, corners: CORNERS.reduce((m, [x, y], i) => m | (on(c + x, r + y) ? 1 << i : 0), 0) });
  return out;
}
export const netAnim = (col: number, row: number): string => `net${col}${row}`;

const NET_STEPS = 9;
function net(col: number, row: number): Anim {
  const cells = combCells(col, row);
  const middle = (c: { col: number; row: number }): Pt => [(c.col + 0.5) * S, (c.row + 0.5) * S];
  const goal = middle({ col, row });
  const far = Math.max(...cells.map((c) => Math.hypot(c.col - col, c.row - row)));
  /** Where a cell is at `t` (0 to 1): it lets go, hangs back a moment, then flies in; the far ones start first. */
  const place = (c: CombCell, t: number): Pt => {
    const wait = 0.16 * (1 - Math.hypot(c.col - col, c.row - row) / (far || 1));
    const u = unit((t - wait) / (1 - wait)) ** 2.1;
    const m = middle(c);
    return [m[0] + (goal[0] - m[0]) * u, m[1] + (goal[1] - m[1]) * u];
  };
  const frame = (i: number): Frame => {
    const t = i / NET_STEPS;
    const name = `net:${col},${row},${i}`;
    if (i === 0) return { ms: 60, layers: cells.map((c) => ({ part: cell({ corners: c.corners, shine: 0 }), x: c.col * S, y: c.row * S })), cue: "net" };
    add(name, () => paintBox([0, 0, 8 * S, 8 * S], (p) => {
      // Each piece of honey is a line from where it is back to where it was, thick at its head; each strand a thin line between two of them.
      const lines: { a: Pt; b: Pt; ra: number; rb: number }[] = [];
      for (const c of cells) {
        const a = place(c, t);
        lines.push({ a, b: place(c, t - 0.13), ra: 11.5 - 6 * t, rb: 7 * (1 - t) + 0.6 });
        for (const n of cells) if (n.row === c.row + 1 && Math.abs(n.col - c.col) === 1) lines.push({ a, b: place(n, t), ra: 2 - 0.6 * t, rb: 2 - 0.6 * t });
      }
      lines.push({ a: goal, b: goal, ra: 6 + 8 * t, rb: 6 + 8 * t });
      const deep = new Float32Array(64 * S * S);
      for (const { a, b, ra, rb } of lines) {
        const r = Math.max(ra, rb);
        for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); y <= Math.min(8 * S - 1, Math.max(a[1], b[1]) + r); y++)
          for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)); x <= Math.min(8 * S - 1, Math.max(a[0], b[0]) + r); x++) {
            const [d, u] = toLine(x + 0.5, y + 0.5, a, b);
            const v = ra + (rb - ra) * u - d;
            if (v > deep[y * 8 * S + x]!) deep[y * 8 * S + x] = v;
          }
      }
      const at = (x: number, y: number) => (x < 0 || y < 0 || x >= 8 * S || y >= 8 * S ? 0 : deep[y * 8 * S + x]!);
      for (let y = 0; y < 8 * S; y++)
        for (let x = 0; x < 8 * S; x++) {
          const d = at(x, y);
          if (d <= 0) continue;
          const lit = at(x - 1, y - 1) < d;
          p.dot(x, y, d < 1 ? (lit ? "1" : "k") : d < 2 ? (lit ? "5" : "2") : d < 3.4 ? (lit ? "4" : "3") : d < 6 ? "&" : "~");
        }
    }, false));
    return { ms: 50, layers: [{ part: name, x: 0, y: 0 }] };
  };
  return { loop: false, frames: [...Array.from({ length: NET_STEPS }, (_, i) => frame(i)), { ms: 40, layers: [] }] };
}

export const HONEY_NET: Character = {
  id: "honeyNet",
  name: "honeyNet",
  w: 8 * S,
  h: 8 * S,
  foot: [0, 0],
  palette: PALETTE,
  parts,
  anims: Object.fromEntries(Array.from({ length: 36 }, (_, i) => [1 + (i % 6), 1 + Math.floor(i / 6)] as const).map(([c, r]) => [netAnim(c, r), lazyAnim(() => net(c, r))])),
};

// ---- The lump round the piece caught.

const M = 8;
const L = S + 2 * M;
interface LumpLook {
  wide?: number;
  tall?: number;
  shine?: number;
  /** Bitten open: gone within this far of its top left, px. */
  bitten?: number;
}
function lump(l: LumpLook): string {
  const { wide = 0, tall = 0, shine, bitten } = l;
  return add(`lump:${JSON.stringify(l)}`, () => paintBox([0, 0, L, L], (p) => {
    const foot = M + S - 1.5;
    const inside = (x: number, y: number): number => {
      const u = (x - L / 2) / (1 + wide);
      const v = foot + (y - foot) / (1 + tall);
      // A soft drop: a round top a little off its middle, sides that bulge and sag, spread at its foot.
      const side = 13 + 1.1 * Math.sin(v * 0.5 + (u > 0 ? 1.6 : 0)) + 2 * unit((v - (foot - 6)) / 6) ** 2 - Math.abs(u);
      const top = 14 - Math.hypot((u + 0.8) * 0.98, Math.min(0, v - (M + 14.8)));
      let d = Math.min(side, top, foot - y);
      if (bitten) d = Math.min(d, Math.hypot(x - M - 3, y - M - 6) - bitten - 1.6 * Math.sin(x * 1.1 + y * 0.7));
      return d;
    };
    for (let y = 0; y < L; y++)
      for (let x = 0; x < L; x++) {
        const [u, v] = [x + 0.5, y + 0.5];
        const d = inside(u, v);
        if (d <= 0) continue;
        const lit = inside(u - 1, v - 1) < d;
        const [a, b] = [u - L / 2, v - M - 15];
        let key = d < 1 ? (lit ? "1" : "k") : d < 2 ? (lit ? "5" : "2") : d < 3 ? (lit ? "4" : "3") : foot - v < 5.5 ? "-" : "!";
        // Its shine: a long white sweep down its left shoulder, a small gold one low on its right.
        const arc = Math.hypot(a, b);
        if (d >= 2 && arc > 9 && arc < 11.6 && a < -2 && b < 2 && b > -10) key = "6";
        if (d >= 2 && a > 8 && a < 10.2 && b > 4 && b < 10) key = "5";
        if (shine !== undefined && d >= 1 && Math.abs(a + b - shine) < 2.4) key = d < 3 ? "6" : "+";
        p.dot(x, y, key);
      }
  }, false));
}
const drops = (i: number, n = 10, fast = 2.4): Speck[] =>
  Array.from({ length: n }, (_, j) => j).flatMap((j): Speck[] => {
    const a = -0.2 - (j / n) * 2.8;
    const v = fast * (0.45 + 0.9 * hash(j, 3));
    const [x, y] = [Math.round(L / 2 + Math.cos(a) * (8 + v * i)), Math.round(M + 16 + Math.sin(a) * (8 + v * i) + 0.5 * i * i)];
    return i > 5 + (j % 3) ? [] : j % 2 ? [[x, y, "4"], [x, y + 1, "2"]] : [[x, y, "5"], [x + 1, y, "4"], [x, y + 1, "3"], [x + 1, y + 1, "2"]];
  }).filter(([x, y]) => x > 0 && y > 0 && x < L - 1 && y < L - 1);
const lumpFrame = (l: LumpLook, ms: number, more: Partial<Frame> = {}): Frame => ({ ms, layers: [{ part: lump(l), x: 0, y: 0 }], ...more });

export const HONEY_LUMP: Character = {
  id: "honeyLump",
  name: "honeyLump",
  w: L,
  h: L,
  foot: [L / 2, M + S],
  palette: PALETTE,
  parts,
  anims: {
    seal: lazyAnim(() => ({
      loop: false,
      frames: [
        lumpFrame({ wide: 0.3, tall: -0.3 }, 60, { cue: "seal", specks: drops(0) }),
        lumpFrame({ wide: -0.12, tall: 0.14 }, 70, { specks: drops(1) }),
        lumpFrame({ wide: 0.1, tall: -0.1 }, 70, { specks: drops(2) }),
        lumpFrame({ wide: -0.04, tall: 0.05 }, 70, { specks: drops(3) }),
        ...[-14, -5, 4, 13, 22].map((shine) => lumpFrame({ shine }, 55)),
      ],
    })),
    held: lazyAnim(() => ({ loop: true, frames: [lumpFrame({}, 1400), ...[-20, -10, 0, 10, 20].map((shine) => lumpFrame({ shine }, 80))] })),
    torn: lazyAnim(() => ({
      loop: false,
      frames: [
        lumpFrame({ bitten: 9, wide: 0.06 }, 60, { cue: "torn", specks: drops(0, 14, 3) }),
        lumpFrame({ bitten: 18, tall: -0.1, wide: 0.08 }, 60, { specks: drops(1, 14, 3) }),
        lumpFrame({ bitten: 26, tall: -0.2, wide: 0.1 }, 60, { specks: drops(2, 14, 3) }),
        ...[3, 4, 5, 6, 7].map((i): Frame => ({ ms: 60, layers: [], specks: drops(i, 14, 3) })),
        { ms: 40, layers: [] },
      ],
    })),
  },
};
