import { cellOf } from "../board/logic.ts";
import type { SpotBox } from "../components/SpotLight.tsx";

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

/** Bare words: no box of their own (no background, border or shadow, in them either), so the light needs a little room round them. */
const PLAIN = "rgba(0, 0, 0, 0)";
function bareWords(el: HTMLElement): boolean {
  if (!el.textContent?.trim()) return false;
  const inside = el.querySelectorAll("*");
  if (inside.length > 6) return false;
  return [el, ...inside].every((e) => {
    if (!(e instanceof HTMLElement) || e instanceof HTMLImageElement || e instanceof HTMLCanvasElement) return false;
    const c = getComputedStyle(e);
    return c.backgroundColor === PLAIN && c.backgroundImage === "none" && c.boxShadow === "none" && !(parseFloat(c.borderTopWidth) || parseFloat(c.borderBottomWidth));
  });
}

/**
 * An element's box as it's drawn now, whatever zooms or scales it (a match's side column is zoomed on a big window), with its own corners. (Home's
 * walkthrough measures the unlifted size instead, SpotLight.tsx `boxOf`: it lifts what it lights.)
 */
function drawnBox(el: HTMLElement, root: HTMLElement): SpotBox {
  const r = el.getBoundingClientRect();
  const o = root.getBoundingClientRect();
  const corner = getComputedStyle(el).borderTopLeftRadius;
  const least = Math.min(r.width, r.height);
  const own = corner.endsWith("%") ? (parseFloat(corner) / 100) * least : (parseFloat(corner) || 0) * (el.offsetWidth ? r.width / el.offsetWidth : 1);
  const [x, y] = bareWords(el) ? [6, 4] : [0, 0];
  return { top: r.top - o.top - y, left: r.left - o.left - x, width: r.width + 2 * x, height: r.height + 2 * y, radius: x ? 8 : Math.min(own, least / 2), scale: 1 };
}

/** The boxes of `name`, measured from `root`'s corner and in its px. None: it isn't on the screen. */
export function boxesOf(name: string, root: HTMLElement): SpotBox[] {
  const sq = SQUARE.exec(name);
  if (!sq) return named(name).map((el) => drawnBox(el, root));
  const within: ParentNode[] = sq[2] ? named(sq[2]) : [document];
  const board = within.flatMap((p) => [...p.querySelectorAll<HTMLElement>(".board.hb")]).find(drawn);
  if (!board) return [];
  const b = drawnBox(board, root);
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
const areaOf = (s: SpotBox, room = 0): Area => ({ left: s.left - room, top: s.top - room, right: s.left + s.width + room, bottom: s.top + s.height + room });
const overlap = (a: Area, b: Area) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const covered = (p: Area, boxes: readonly SpotBox[], room = 0) => boxes.reduce((n, s) => n + overlap(p, areaOf(s, room)), 0);
/** Whether the narrator's box there covers any of what's lit. */
export const covers = (p: Area, lit: readonly SpotBox[]): boolean => covered(p, lit) >= 1;

/** The big boards on the screen (a list's little ones aren't what he'd be in the way of). */
export const boardsIn = (root: HTMLElement): SpotBox[] =>
  [...document.querySelectorAll<HTMLElement>(".board.hb")].filter(drawn).map((el) => drawnBox(el, root)).filter((b) => b.width >= 200);

/** The board something smaller is lit on (a square, a piece, a vote zone): it stays lighter than the page around it, so it can still be read. */
export const boardUnder = (boards: readonly SpotBox[], lit: readonly SpotBox[]): SpotBox | null =>
  boards.find((b) => lit.some((s) => s.width * s.height < 0.6 * b.width * b.height && overlap(areaOf(s), areaOf(b)) > 0.9 * s.width * s.height)) ?? null;

/** The skip's strip at the top (tutorial.css). */
const STRIP_H = 28;
/** The box's shapes on a computer, his own first: the narrower ones fit beside a board, the wide one under or over a sheet, the last beside a board in a small window. */
const SHAPES = [[340, 168], [300, 186], [260, 216], [520, 122], [164, 300]] as const;

/**
 * Where the narrator's box may stand on a screen of W x H, his own place first. A phone: its foot, its top, then right over or under what's lit.
 * A computer: the corners, lower right first, in each of the box's shapes, then beside what's lit.
 */
export function placesFor(W: number, H: number, lit: readonly SpotBox[], safe = { top: 0, bottom: 0 }): Area[] {
  const top = STRIP_H + 8 + safe.top;
  const box = (left: number, y: number, w: number, h: number): Area => ({ left, top: y, right: left + w, bottom: y + h });
  if (W < 900) {
    const w = Math.min(520, W - 24);
    const left = Math.round((W - w) / 2);
    const foot = H - 12 - safe.bottom;
    return [122, 96].flatMap((h) => {
      const near = lit.flatMap((s) => [s.top - h - 10, s.top + s.height + 10]).filter((y) => y >= top && y + h <= foot);
      return [foot - h, top, ...near].map((y) => box(left, y, w, h));
    });
  }
  const corners = SHAPES.flatMap(([w, h]) => [box(W - w - 16, H - h - 16, w, h), box(16, H - h - 16, w, h), box(W - w - 16, top, w, h), box(16, top, w, h)]);
  const beside = SHAPES.flatMap(([w, h]) =>
    lit.flatMap((s) => {
      const y = Math.round(Math.max(top, Math.min(H - h - 16, s.top + s.height / 2 - h / 2)));
      const x = Math.round(Math.max(16, Math.min(W - w - 16, s.left + s.width / 2 - w / 2)));
      return [box(s.left + s.width + 12, y, w, h), box(s.left - w - 12, y, w, h), box(x, s.top + s.height + 12, w, h), box(x, s.top - h - 12, w, h)];
    }),
  ).filter((p) => p.left >= 8 && p.right <= W - 8 && p.top >= top && p.bottom <= H - 8);
  return [...corners, ...beside];
}

/** The first place that covers nothing lit and none of `clear` (a computer's boards), else nothing lit, else the least of it. */
export function placeFor(places: readonly Area[], lit: readonly SpotBox[], clear: readonly SpotBox[] = []): Area {
  const free = places.filter((p) => covered(p, lit, 4) < 1);
  if (free.length) return free.find((p) => covered(p, clear) < 1) ?? free[0]!;
  return places.reduce((a, b) => (covered(b, lit) < covered(a, lit) - 1 ? b : a));
}
