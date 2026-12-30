/**
 * The honey bear's honey: the film he blows, from a round bubble to a chess piece (Dec 27, 2026; Eric: "it turns into like a piece of like a
 * golden looking like honey piece of a bubble of like a chess piece"). Thick honey at its rim, honeycomb in a see-through film, a white
 * shine at its top left, drips under it: never a real piece's flat black or white, nor Babur's round shiny balloons.
 * A look is numbers (`HoneyLook`), so the bubble swells, wobbles, stretches and turns into a piece without a redraw.
 */
import { paintBox, round, scan, smooth, type Painter, type Pt } from "./bramble-paint.ts";
import { onUse, type Part } from "./sprite.ts";

/** What his honey turns into (never a king; only a pawn ever lands: bosses/bramble.ts). */
export const HONEY_PIECES = ["pawn", "knight", "bishop", "rook", "queen"] as const;
export type HoneyPiece = (typeof HONEY_PIECES)[number];

/** Honey, dark amber to a white shine (1 to 6; its darkest rim is the figure's own `k`), and its see-through film: `%` pooled low, `&` its body, `~` its thin middle, `=` the comb. */
export const HONEY_KEYS = {
  "1": "#8a4306", "2": "#c4690a", "3": "#ea9a12", "4": "#ffc832", "5": "#ffe98f", "6": "#fffdf0",
  "%": "#dc8609dc", "&": "#f7ad1ac8", "~": "#ffc840b0", "=": "#ae5e08cc",
} as const;

/** A piece's square of the drawing: the shapes are in it, 32 by 32, their base at its foot. */
export const HONEY_BOX = 32;
const MID: Pt = [16, 16];
/** The bubble's radius before it has a shape. */
export const BUBBLE_R = 11;

const BASE = (): Pt[] => smooth([[8, 23.5], [16, 22.5], [24, 23.5], [25.5, 26.5], [16, 28], [6.5, 26.5]]);
const COLLAR = (y: number, r: number): Pt[] => smooth([[16 - r, y], [16, y - 2], [16 + r, y], [16, y + 2.2]]);

/** The pieces' own shapes, plumper, as if full of air. */
const SHAPES: Readonly<Record<HoneyPiece, () => readonly (readonly Pt[])[]>> = {
  pawn: () => [smooth(round(16, 8.6, 5.4, 5.4)), COLLAR(15, 6.2), smooth([[13, 14.5], [19, 14.5], [20.6, 19.5], [23.5, 25], [8.5, 25], [11.4, 19.5]]), BASE()],
  knight: () => [
    smooth([[13, 5], [15.5, 2.5], [17.5, 5], [23, 8.5], [25.5, 15], [24, 21], [23.5, 25], [10, 25], [11, 20.5], [14.5, 16.5], [11, 17], [7.5, 18.5], [5.5, 16], [8, 11.5], [10.5, 8]]),
    smooth([[9, 23.5], [16.5, 22.5], [24.5, 23.5], [26, 26.5], [16.5, 28], [7.5, 26.5]]),
  ],
  bishop: () => [
    smooth(round(16, 3.6, 2.2, 2.2)),
    smooth([[16, 4], [20.6, 8.2], [22.2, 12.6], [19.4, 17], [12.6, 17], [9.8, 12.6], [11.4, 8.2]]),
    COLLAR(18, 6.4),
    smooth([[12.8, 17.5], [19.2, 17.5], [20.6, 21], [23.5, 25], [8.5, 25], [11.4, 21]]),
    BASE(),
  ],
  rook: () => [
    [[6, 3.5], [11.6, 3.5], [11.6, 6.6], [13.6, 6.6], [13.6, 3.5], [18.4, 3.5], [18.4, 6.6], [20.4, 6.6], [20.4, 3.5], [26, 3.5], [26, 10.5], [21.8, 13.5], [10.2, 13.5], [6, 10.5]],
    smooth([[10.6, 11.5], [21.4, 11.5], [21.4, 18], [23.6, 25], [8.4, 25], [10.6, 18]]),
    BASE(),
  ],
  // (No taller than the rook: any higher, her crown touches his honey meter on a phone, where the bubble waits.)
  queen: () => [
    ...([[3.5, 9.8], [9.5, 7.4], [16.5, 6.2], [23.5, 7.4], [29.5, 9.8]] as const).map(([x, y]) => round(x, y, 2.6, 2.6)),
    // (Its points are wide at their foot and thin at their tip: thick ones read as fingers.)
    [[2.6, 10.3], [4.6, 9.9], [9.2, 14.8], [8.6, 8], [10.6, 8], [13.2, 14.2], [15.4, 7], [17.6, 7], [19.8, 14.2], [22.4, 8], [24.4, 8], [23.8, 14.8], [28.4, 9.9], [30.4, 10.3], [25.4, 19], [7.6, 19]],
    COLLAR(19, 9.6),
    smooth([[10, 18], [23, 18], [21.6, 21.5], [24, 25], [8.4, 25], [11.4, 21.5]]),
    BASE(),
  ],
};

/** Its shine and marks, typed: a white sweep at its top left, a small gold one low on its right. */
const SHINE: Readonly<Record<HoneyPiece, readonly (readonly [rows: readonly string[], x: number, y: number])[]>> = {
  pawn: [[["..6", ".6.", "6.."], 13, 5], [["6"], 12, 9], [["6", "6"], 13, 18], [["..5", ".55", "55."], 18, 18]],
  knight: [[["..66", ".66.", "66..", "6..."], 12, 7], [["6"], 10, 13], [["..5", ".55", "55."], 20, 18], [["11", "1."], 12, 10]],
  bishop: [[["6"], 15, 3], [[".6", "6.", "6."], 12, 8], [["..1", ".1.", "1.."], 17, 8], [["6", "6"], 13, 20], [["..5", ".55"], 18, 20]],
  rook: [[["66", "6."], 8, 4], [["6"], 15, 4], [["6", "6", "6"], 12, 14], [["..5", ".55", "55."], 18, 17]],
  queen: [[["6"], 3, 9], [["6"], 9, 7], [["6"], 16, 5], [["6"], 23, 7], [["6"], 29, 9], [["6..", "66.", ".66"], 8, 14], [["6"], 13, 21], [["..5", ".55", "55."], 18, 21]],
};

/** Honeycomb, one repeat of it. */
const COMB = ["s.....", "s.....", "s.....", ".s...s", "..s.s.", "...s..", "...s..", "...s..", "..s.s.", ".s...s"];

/** How deep inside a piece's shape each spot of its square is, px (under 0: outside it), worked out once a piece. */
const DEEP = Object.fromEntries(HONEY_PIECES.map((p) => [p, onUse(() => depths(p))])) as Record<HoneyPiece, () => Float32Array>;
const REACH = 8;
const FIELD = HONEY_BOX + 2 * REACH;
function depths(piece: HoneyPiece): Float32Array {
  const inside = new Uint8Array(FIELD * FIELD);
  for (const o of SHAPES[piece]()) scan(o, -REACH, -REACH, FIELD, FIELD).forEach((v, i) => v && (inside[i] = 1));
  // (The nearest spot on the other side is always one at the edge: only those are looked at.)
  const edge: [number, number][][] = [[], []];
  for (let y = 0; y < FIELD; y++)
    for (let x = 0; x < FIELD; x++) {
      const me = inside[y * FIELD + x]!;
      if ((x > 0 && inside[y * FIELD + x - 1] !== me) || (x < FIELD - 1 && inside[y * FIELD + x + 1] !== me) || (y > 0 && inside[(y - 1) * FIELD + x] !== me) || (y < FIELD - 1 && inside[(y + 1) * FIELD + x] !== me)) edge[me]!.push([x, y]);
    }
  const out = new Float32Array(FIELD * FIELD);
  for (let y = 0; y < FIELD; y++)
    for (let x = 0; x < FIELD; x++) {
      const me = inside[y * FIELD + x]!;
      let near = REACH * REACH;
      for (const [i, j] of edge[1 - me]!) near = Math.min(near, (i - x) ** 2 + (j - y) ** 2);
      const d = Math.sqrt(near);
      out[y * FIELD + x] = me ? d - 0.5 : 0.5 - d;
    }
  return out;
}

export interface HoneyLook {
  /** What it's turning into; left out: a round bubble. */
  piece?: HoneyPiece;
  /** 0 a round bubble to 1 the piece (default 1 with a piece). */
  shaped?: number;
  /** Stretched: wider and taller by this much (0.1 a tenth), leaning this many px at its top. */
  wide?: number;
  tall?: number;
  lean?: number;
  /** The whole of it bigger or smaller (default 1). */
  size?: number;
  /** Honey hanging from its foot: where (px from its middle) and how long. */
  drips?: readonly (readonly [x: number, len: number])[];
  /** Burst from here (px in its square) out: the film is gone within `gone` px, its torn edge thick. */
  burst?: readonly [x: number, y: number, gone: number];
  /** Run down off the piece under it: nothing left above this row of its square, uneven. */
  melted?: number;
}

/** Honey `l` painted with its square's top left at (0, 0) of the painter's own coordinates, moved by (`dx`, `dy`). */
export function paintHoney({ dot, stamp }: Painter, l: HoneyLook, dx = 0, dy = 0): void {
  const { piece, shaped = piece ? 1 : 0, wide = 0, tall = 0, lean = 0, size = 1, drips = [], burst, melted } = l;
  const deep = piece && shaped > 0 ? DEEP[piece]() : null;
  // (It stretches about its foot as a piece, about its middle as a bubble.)
  const footY = MID[1] + (27.5 - MID[1]) * shaped;
  const [kx, ky] = [(1 + wide) * size, (1 + tall) * size];
  /** Honey runs down and pools under this row. */
  const pool = 22.5 + 0.5 * shaped;
  /** Where a pixel is on the drawing at rest. */
  const back = (x: number, y: number): Pt => {
    const v = footY + (y + 0.5 - footY) / ky;
    return [MID[0] + (x + 0.5 - MID[0] - (lean * (footY - y)) / 24) / kx, v];
  };
  const fwd = (x: number, y: number): Pt => {
    const Y = footY + (y - footY) * ky;
    return [Math.round(MID[0] + (x - MID[0]) * kx + (lean * (footY - Y)) / 24), Math.round(Y)];
  };
  const M = 12;
  const S = HONEY_BOX + 2 * M;
  const on = new Uint8Array(S * S);
  const at = (x: number, y: number) => on[(y + M) * S + x + M] === 1;
  for (let y = -M; y < HONEY_BOX + M; y++)
    for (let x = -M; x < HONEY_BOX + M; x++) {
      const [u, v] = back(x, y);
      const ball = BUBBLE_R - Math.hypot(u - MID[0], v - MID[1]);
      const [i, j] = [Math.floor(u) + REACH, Math.floor(v) + REACH];
      const own = deep ? (i >= 0 && j >= 0 && i < FIELD && j < FIELD ? deep[j * FIELD + i]! : -REACH) : 0;
      let d = deep ? own * shaped + ball * (1 - shaped) : ball;
      if (burst) d = Math.min(d, Math.hypot(u - burst[0], v - burst[1]) - burst[2] - 1.3 * Math.sin(Math.atan2(v - burst[1], u - burst[0]) * 5));
      if (melted !== undefined) d = Math.min(d, v - melted - 1.6 * Math.sin(u * 0.75) - 1.1 * Math.sin(u * 1.9 + 1));
      if (d > 0) on[(y + M) * S + x + M] = 1;
    }
  for (let y = -M; y < HONEY_BOX + M; y++)
    for (let x = -M; x < HONEY_BOX + M; x++) {
      if (!at(x, y)) continue;
      let d = 9;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (!at(x + i, y + j)) d = Math.min(d, Math.hypot(i, j));
      const lit = !at(x - 1, y) || !at(x, y - 1);
      const dark = !at(x + 1, y) || !at(x, y + 1);
      const [u, v] = back(x, y);
      const [cx, cy] = [Math.floor(u), Math.floor(v)];
      // (A dark rim all round, so it reads on a light square as on a dark one.)
      if (d < 1.2) dot(x + dx, y + dy, dark ? "k" : lit ? "2" : "1");
      else if (d < 2.3) dot(x + dx, y + dy, at(x - 2, y) && at(x, y - 2) ? "%" : "4");
      else if (COMB[((cy % 10) + 10) % 10]![((cx % 6) + 6) % 6] === "s") dot(x + dx, y + dy, "=");
      else dot(x + dx, y + dy, v > pool ? "%" : d > 3.4 ? "~" : "&");
    }
  const shine = (rows: readonly string[], x: number, y: number) =>
    rows.forEach((row, j) => [...row].forEach((k, i) => {
      if (k === ".") return;
      const [X, Y] = fwd(x + i, y + j);
      if (at(X, Y)) dot(X + dx, Y + dy, k);
    }));
  if (piece && shaped > 0.6) {
    for (const [rows, x, y] of SHINE[piece]) shine(rows, x, y);
    shine(["66"], 10, 24);
  } else {
    shine(["..666", ".66..", "66...", "6...."], 9, 8);
    shine(["6"], 8, 14);
    shine(["...5", "..55", "555."], 20, 20);
  }
  for (const [x, n] of drips) {
    const [X, Y] = fwd(MID[0] + x, 28);
    for (let i = 0; i < n; i++) stamp(["432"], X + dx, Y + i + dy);
    stamp(["532", ".2."], X + dx, Y + n + dy);
  }
}

/** Honey as a part, `m` pixels of room round its square on every side. */
export const honeyPart = (l: HoneyLook, m = 10): Part => paintBox([-m, -m, HONEY_BOX + 2 * m, HONEY_BOX + 2 * m], (p) => paintHoney(p, l), false);
/** A look's name, for a part kept by it. */
export const honeyName = (l: HoneyLook): string => `honey:${JSON.stringify(l)}`;
