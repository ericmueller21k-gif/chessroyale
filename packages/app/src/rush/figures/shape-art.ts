/**
 * Every fixed picture of Rush's as a shape: rows of palette keys with the outline and rim already in, before any side's colors. Painting one
 * takes a few ms and a battle needs hundreds, so they're painted once by `npx tsx scripts/bake-rush.ts` into shapes.txt, which figure.ts
 * reads; what isn't in the file ("+3") is painted here as it's asked for.
 */
import { frameKeys } from "../../characters/sprite.ts";
import { DRAWINGS, pointsRows, wallRows, type EffectId } from "./effect-art.ts";
import { build, buildKey, DRAWN, type Drawn } from "./pieces.ts";
import { poseOf, TIMES, type PoseName } from "./pose.ts";

/** A piece's frame, in the drawing's pixels, and where the feet are in it: room for the king falling over (test/rush-figures.test.ts). */
export const W = 86;
export const H = 84;
export const FOOT = [43, 61] as const;
export const KEY_FRAMES = 8;

/** The picture for a sideways step is turned this far from straight. */
const ASIDE = 32;
export const viewOf = (up: boolean, dx: number) => (up ? 180 + dx * ASIDE : (360 - dx * ASIDE) % 360);
export const ASIDES: ReadonlySet<PoseName> = new Set<PoseName>(["walk", "act"]);
const VIEWS = [0, 180, ...[true, false].flatMap((up) => [-1, 1].map((dx) => viewOf(up, dx)))];

export interface Shape {
  w: number;
  h: number;
  /** Its top left from the feet. */
  left: number;
  top: number;
  /** Where its key goes in, from the feet. */
  key: readonly [number, number] | null;
  /** Its rows of keys, a line each, without the empties at their ends. */
  rows: string;
}

export const bodyId = (kind: Drawn, name: PoseName, i: number, view: number) => `${kind}|${name}|${i}|${view}`;
export const keyId = (small: boolean, i: number, view: number) => `key|${small ? "small" : "big"}|${i}|${view}`;
/** Which ways a piece is ever turned in a pose: only a bishop and a jester go sideways. */
export const asidesOf = (kind: Drawn, name: PoseName): readonly number[] => ((kind === "bishop" || kind === "jester") && ASIDES.has(name) ? [0, -1, 1] : [0]);

/** Every shape in the file. */
export const SHAPE_IDS: readonly string[] = [
  ...DRAWN.flatMap((kind) =>
    [true, false].flatMap((up) => (Object.keys(TIMES) as PoseName[]).flatMap((name) => asidesOf(kind, name).flatMap((dx) => Array.from({ length: TIMES[name].frames }, (_, i) => bodyId(kind, name, i, viewOf(up, dx)))))),
  ),
  ...[true, false].flatMap((small) => (small ? [0, 180] : VIEWS).flatMap((view) => Array.from({ length: KEY_FRAMES }, (_, i) => keyId(small, i, view)))),
  ...(Object.keys(DRAWINGS) as EffectId[]).flatMap((id) => Array.from({ length: DRAWINGS[id].frames }, (_, i) => `fx|${id}|${i}`)),
  ...[0, 1, 2].map((worn) => `wall|${worn}`),
];

/** Paints a shape by its id. */
export function paintShape(id: string): Shape {
  const [what, a, b, c] = id.split("|") as [string, string, string, string];
  if (what === "fx") {
    const d = DRAWINGS[a as EffectId];
    const [w, h] = [d.w * 2 + 2, d.h * 2 + 2];
    const rows = Array.from({ length: h }, () => new Array<string>(w).fill("."));
    d.paint((x, y, k) => { const [X, Y] = [Math.floor(x + d.w + 1), Math.floor(y + d.h + 1)]; if (X >= 0 && Y >= 0 && X < w && Y < h) rows[Y]![X] = k; }, +b / d.frames, +b);
    return shape(rows.map((r) => r.join("")), [d.w + 1, d.h + 1 + d.up], { outline: d.outline });
  }
  if (what === "wall") return shape(wallRows(+a), [20, 40], { outline: false });
  if (what === "points") return shape(pointsRows(a), [Math.floor((a.length * 6 + 1) / 2), 5]);
  if (what === "key") return shape(buildKey((+b / KEY_FRAMES) * 180, a === "small").draw(W, H, FOOT[0], FOOT[1], +c).rows, FOOT);
  const { rows, key } = build(what as Drawn, poseOf(a as PoseName, +b)).draw(W, H, FOOT[0], FOOT[1], +c);
  return { ...shape(rows, FOOT, { rim: true }), key: key && [key[0] - FOOT[0], key[1] - FOOT[1]] };
}

/** The key of the rim round a piece, one pixel outside its outline: sprite.ts's own for a halo. */
export const RIM_KEY = "@";
function shape(grid: readonly string[], foot: readonly [number, number], { outline = true, rim = false } = {}): Shape {
  const [w, h] = [Math.max(...grid.map((r) => r.length)) + 4, grid.length + 4];
  const keys = frameKeys({ id: "rush", name: "", w, h, foot, palette: {}, halo: rim ? RIM_KEY : undefined, parts: { it: { grid, outline } }, anims: {} }, { ms: 0, layers: [{ part: "it", x: 2, y: 2 }] });
  return trimmed(keys.map((r) => r.map((k) => k ?? ".").join("")), [foot[0] + 2, foot[1] + 2]);
}
/** The part of a picture that's drawn. */
export function trimmed(grid: readonly string[], foot: readonly [number, number]): Shape {
  const rows = grid.map((r) => r.replace(/\.+$/, ""));
  const drawn = rows.flatMap((r, y) => (r ? [y] : []));
  if (!drawn.length) return { w: 1, h: 1, left: 0, top: 0, key: null, rows: "" };
  const left = Math.min(...drawn.map((y) => rows[y]!.search(/[^.]/)));
  const all = rows.slice(drawn[0], drawn[drawn.length - 1]! + 1).map((r) => r.slice(left));
  return { w: Math.max(...all.map((r) => r.length)), h: all.length, left: left - foot[0], top: drawn[0]! - foot[1], key: null, rows: all.join("\n") };
}

/** The key of a hero's nth color: a letter past the ones shapes use for something else. */
export const inkKey = (n: number): string => String.fromCharCode(n < 26 ? 97 + n : n < 52 ? 39 + n : 161 + n);

/** The file: each shape is its id and numbers on a line, then its rows (no key is ">" or a space). */
export const shapeText = (id: string, s: Shape): string => `>${[id, s.w, s.h, s.left, s.top, ...(s.key ?? [])].join(" ")}\n${s.rows}\n`;
export function readShapes(text: string): Map<string, () => Shape> {
  return new Map(
    text.slice(1, -1).split("\n>").map((t) => {
      const line = t.indexOf("\n");
      const [id, w, h, left, top, x, y] = t.slice(0, line).split(" ") as string[];
      return [id!, () => ({ w: +w!, h: +h!, left: +left!, top: +top!, key: x ? ([+x, +y!] as const) : null, rows: t.slice(line + 1) })] as const;
    }),
  );
}
