/**
 * What a champion's effect draws (characters/champion-fx.tsx), read from its SVG shapes without a browser: points along each one in the
 * page's pixels, half its line's width, and how strongly it shows. Anything it can't measure fails, so no shape escapes the contract.
 */
import { Fragment, isValidElement, type ComponentChild, type VNode } from "preact";

export interface Shape {
  what: string;
  points: readonly (readonly [number, number])[];
  half: number;
  opacity: number;
}
type M = readonly [number, number, number, number, number, number];
const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const nums = (s: string): number[] => {
  const all = (s.match(/[^\s,]+?(?=[\s,]|$|(?<![eE])[-+])/g) ?? []).map(Number);
  if (!all.every(Number.isFinite)) throw new Error(`not all numbers: "${s}"`);
  return all;
};
function matrix(transform: string | undefined): M {
  let m: M = [1, 0, 0, 1, 0, 0];
  const rest = (transform ?? "").replace(/(\w+)\(([^)]*)\)/g, (_, name: string, args: string) => {
    const [a = 0, b, c, ...more] = nums(args);
    const [cos, sin] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    if (name === "translate") m = mul(m, [1, 0, 0, 1, a, b ?? 0]);
    else if (name === "scale") m = mul(m, [a, 0, 0, b ?? a, 0, 0]);
    else if (name === "rotate") m = mul(mul(mul(m, [1, 0, 0, 1, b ?? 0, c ?? 0]), [cos, sin, -sin, cos, 0, 0]), [1, 0, 0, 1, -(b ?? 0), -(c ?? 0)]);
    else if (name === "matrix") m = mul(m, [a, b!, c!, ...more] as unknown as M);
    else throw new Error(`transform "${name}" isn't measured`);
    return "";
  });
  if (rest.trim()) throw new Error(`transform "${transform}" isn't measured`);
  return m;
}
/** Points along a path: its lines' and curves', 12 to a piece. */
function alongPath(d: string): [number, number][] {
  const out: [number, number][] = [];
  let [x, y, x0, y0] = [0, 0, 0, 0];
  let hold: [number, number] | null = null; // the last curve's second handle, for S and T
  const to = (ps: readonly [number, number][]) => {
    const all: (readonly [number, number])[] = [[x, y], ...ps];
    for (let k = 1; k <= 12; k++) {
      let row = all;
      while (row.length > 1) row = row.slice(1).map((p, i) => [row[i]![0] + (p[0] - row[i]![0]) * (k / 12), row[i]![1] + (p[1] - row[i]![1]) * (k / 12)] as const);
      out.push([row[0]![0], row[0]![1]]);
    }
    [x, y] = ps.at(-1)!;
  };
  for (const [, c, args] of d.matchAll(/([a-zA-Z])([^a-df-zA-DF-Z]*)/g)) {
    const [C, rel] = [c!.toUpperCase(), c !== c!.toUpperCase()];
    const n = nums(args!);
    const size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 }[C];
    if (size === undefined) throw new Error(`path command "${c}" isn't measured`);
    if (C === "Z") {
      to([[x0, y0]]);
      hold = null;
    }
    for (let i = 0; size && i < n.length; i += size) {
      const a = n.slice(i, i + size);
      if (a.length < size) throw new Error(`path "${d}" is cut short`);
      const [ox, oy] = rel ? [x, y] : [0, 0];
      const mirror: [number, number] = hold ? [2 * x - hold[0], 2 * y - hold[1]] : [x, y];
      if (C === "H") to([[ox + a[0]!, y]]);
      else if (C === "V") to([[x, oy + a[0]!]]);
      else {
        const ps = Array.from({ length: size / 2 }, (_, k): [number, number] => [ox + a[k * 2]!, oy + a[k * 2 + 1]!]);
        if (C === "M" && i === 0) {
          [x, y] = [x0, y0] = ps[0]!;
          out.push([x, y]);
        } else if (C === "S" || C === "T") {
          to([mirror, ...ps]);
          hold = C === "S" ? ps[0]! : mirror;
          continue;
        } else {
          to(ps);
          if (C === "C" || C === "Q") {
            hold = ps.at(-2)!;
            continue;
          }
        }
      }
      hold = null;
    }
  }
  return out;
}
const outline = (ps: readonly (readonly [number, number])[], close: boolean) => alongPath(`M${ps.map((p) => p.join(" ")).join(" L")}${close ? " Z" : ""}`);
const ring = (cx: number, cy: number, rx: number, ry: number): [number, number][] => Array.from({ length: 24 }, (_, i) => [cx + rx * Math.cos((i / 24) * 2 * Math.PI), cy + ry * Math.sin((i / 24) * 2 * Math.PI)]);

export function shapes(node: ComponentChild, m: M = [1, 0, 0, 1, 0, 0], opacity = 1, line = 0): Shape[] {
  if (node === null || node === undefined || typeof node === "boolean") return [];
  if (Array.isArray(node)) return node.flatMap((n) => shapes(n, m, opacity, line));
  if (!isValidElement(node)) throw new Error(`text isn't measured: "${String(node)}"`);
  const { type, props } = node as VNode<Record<string, any>>;
  if (type === Fragment) return shapes(props.children, m, opacity, line);
  if (typeof type !== "string") throw new Error("a component: an effect is plain shapes");
  if (type === "defs") return [];
  const style = props.style ?? {};
  if (typeof style !== "object") throw new Error("style as text isn't measured: give an object");
  for (const k of ["transform", "translate", "scale", "rotate", "animation"]) if (k in style) throw new Error(`style.${k} isn't measured: use the transform attribute`);
  const at = mul(m, matrix(props.transform));
  const show = opacity * Number(style.opacity ?? props.opacity ?? 1);
  const width = Number.parseFloat(style.strokeWidth ?? props["stroke-width"] ?? props.strokeWidth ?? line);
  if (type === "g") return shapes(props.children, at, show, width);
  const n = (k: string) => Number(props[k] ?? 0);
  const box = (): [number, number][] => [[n("x"), n("y")], [n("x") + n("width"), n("y")], [n("x") + n("width"), n("y") + n("height")], [n("x"), n("y") + n("height")]];
  const pairs = () => {
    const a = nums(props.points);
    return Array.from({ length: a.length / 2 }, (_, i): [number, number] => [a[i * 2]!, a[i * 2 + 1]!]);
  };
  const of: Record<string, () => [number, number][]> = {
    path: () => alongPath(props.d),
    circle: () => ring(n("cx"), n("cy"), n("r"), n("r")),
    ellipse: () => ring(n("cx"), n("cy"), n("rx"), n("ry")),
    line: () => outline([[n("x1"), n("y1")], [n("x2"), n("y2")]], false),
    rect: () => outline(box(), true),
    polygon: () => outline(pairs(), true),
    polyline: () => outline(pairs(), false),
  };
  if (!of[type]) throw new Error(`<${type}> isn't measured`);
  if (Number(props.r ?? 0) < 0 || Number(props.rx ?? 0) < 0 || Number(props.ry ?? 0) < 0) throw new Error(`<${type}> has a negative radius`);
  const points = of[type]!().map(([x, y]) => [at[0] * x + at[2] * y + at[4], at[1] * x + at[3] * y + at[5]] as const);
  if (!points.flat().every(Number.isFinite) || !Number.isFinite(show) || !Number.isFinite(width)) throw new Error(`<${type}> has a number missing`);
  const paint = style.stroke ?? props.stroke;
  // (A class may give a line's color, as the God King's do; no width given is SVG's own, 1.)
  const half = paint === "none" || (!paint && !props.class) ? 0 : ((width || 1) / 2) * Math.max(Math.hypot(at[0], at[1]), Math.hypot(at[2], at[3]));
  return [{ what: type, points, half, opacity: show }];
}
