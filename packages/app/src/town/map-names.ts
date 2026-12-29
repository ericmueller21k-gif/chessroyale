/**
 * The names on the large map (Eric, Dec 29, his approved picture): each face or door's name on a small dark plate under it. A name of
 * several words takes two lines where one would touch something; a plate that still touches moves sideways, a pixel at a time, until it
 * doesn't. The shop's is over its bag, as in his picture: Boingo's name is under it. Pure: TownMap.tsx measures the words and draws.
 */

/** A face or icon on the map: its name, its middle and its radius (px on the map). `over`: its plate goes over it. */
export interface NameSpot {
  id: string;
  name: string;
  x: number;
  y: number;
  r: number;
  over?: boolean;
}
/** A plate: its lines, its left top corner and its size (px on the map). */
export interface NamePlate {
  id: string;
  lines: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The plates' letters' size on a map at `s` px a square: 8 px on a phone, 12 on the largest map. */
export const nameFont = (s: number): number => Math.round(Math.max(8, Math.min(12, s * 1.05)));
/** A line's height at that size. */
export const nameLine = (font: number): number => Math.floor(font * 1.2);
/** Clear at a plate's sides: inside it, and between it and the map's edge. */
const PAD = 3;
const EDGE = 2;

/** The plates of `spots` on a map `mapW` px wide, its letters `font` px; `measure`: how wide a text is drawn. */
export function namePlates(spots: readonly NameSpot[], mapW: number, font: number, measure: (text: string) => number): NamePlate[] {
  const plate = (m: NameSpot, lines: string[]): NamePlate => {
    const w = Math.ceil(Math.max(...lines.map(measure))) + 2 * PAD;
    const h = lines.length * nameLine(font);
    const x = Math.max(EDGE, Math.min(mapW - EDGE - w, m.x - w / 2));
    return { id: m.id, lines, x, y: m.over ? m.y - m.r - h : m.y + m.r, w, h };
  };
  const meets = (a: NamePlate, b: NamePlate) => a.id !== b.id && a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
  const covers = (p: NamePlate) => spots.some((m) => m.id !== p.id && Math.hypot(m.x - Math.max(p.x, Math.min(p.x + p.w, m.x)), m.y - Math.max(p.y, Math.min(p.y + p.h, m.y))) < m.r);
  const whole = spots.map((m) => plate(m, [m.name]));
  const first = spots.map((m, i) => (m.name.includes(" ") && (covers(whole[i]!) || whole.some((o) => meets(whole[i]!, o))) ? plate(m, twoLines(m.name, measure)) : whole[i]!));
  const placed: NamePlate[] = [];
  for (const i of spots.map((_, i) => i).sort((a, b) => spots[a]!.x - spots[b]!.x)) {
    const p = first[i]!;
    const free = (q: NamePlate) => !covers(q) && !placed.some((o) => meets(q, o));
    let at = p;
    // (Over the shop's bag a longer word reaches Boingo's face: up on the map's top edge then, right of its round corner.)
    if (spots[i]!.over && !free(p)) at = { ...p, x: 2 * EDGE, y: 0 };
    else
      for (let d = 1; d <= 3 * spots[i]!.r && !free(at); d++)
        for (const x of [p.x + d, p.x - d]) if (x >= EDGE && x + p.w <= mapW - EDGE && free({ ...p, x })) at = { ...p, x };
    placed.push(at);
  }
  return placed;
}

/** `name` on two lines, broken at the space that leaves the narrower plate. */
function twoLines(name: string, measure: (text: string) => number): string[] {
  const words = name.split(" ");
  const ways = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const wide = (l: string[]) => Math.max(...l.map(measure));
  return ways.reduce((a, b) => (wide(b) < wide(a) ? b : a));
}
