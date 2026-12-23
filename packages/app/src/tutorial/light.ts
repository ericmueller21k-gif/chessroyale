import { cellOf } from "../board/logic.ts";
import { boxOf, type SpotBox } from "../components/SpotLight.tsx";

/**
 * Finds what a step names, on the screen as it's drawn now: a `data-tut` name (an element may carry several, separated by spaces; every one
 * drawn is lit), or `square:e4`, a square of the board (`square:e4@name`: of the board inside the `data-tut` element of that name).
 */
const SQUARE = /^square:([a-h][1-8])(?:@(.+))?$/;

const drawn = (el: Element): boolean => {
  const r = el.getBoundingClientRect();
  // (The app under the tutorial is hidden, not gone: its own copy of a screen never counts.)
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
const named = (name: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-tut~="${CSS.escape(name)}"]`)].filter(drawn);

/** The boxes of `name`, measured from `root`'s corner and in its px. None: it isn't on the screen. */
export function boxesOf(name: string, root: HTMLElement): SpotBox[] {
  const sq = SQUARE.exec(name);
  if (!sq) return named(name).map((el) => boxOf(el, false, root));
  const within: ParentNode[] = sq[2] ? named(sq[2]) : [document];
  const board = within.flatMap((p) => [...p.querySelectorAll<HTMLElement>(".board.hb")]).find(drawn);
  if (!board) return [];
  const b = boxOf(board, false, root);
  const { col, row } = cellOf(sq[1]!, board.classList.contains("orientation-black") ? "black" : "white");
  const s = b.width / 8;
  return [{ top: b.top + row * s, left: b.left + col * s, width: s, height: s, radius: 0, scale: 1 }];
}

export const sameBoxes = (a: readonly SpotBox[], b: readonly SpotBox[]): boolean =>
  a.length === b.length && a.every((x, i) => (["top", "left", "width", "height", "radius"] as const).every((k) => Math.abs(x[k] - b[i]![k]) < 0.25));

export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const overlap = (a: Area, b: Area) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** The first of the box's places that covers none of what's lit, else the one that covers the least. */
export function placeFor(places: readonly Area[], lit: readonly SpotBox[]): number {
  const covers = places.map((p) => lit.reduce((n, s) => n + overlap(p, { left: s.left, top: s.top, right: s.left + s.width, bottom: s.top + s.height }), 0));
  const free = covers.findIndex((c) => c < 1);
  return free >= 0 ? free : covers.indexOf(Math.min(...covers));
}
