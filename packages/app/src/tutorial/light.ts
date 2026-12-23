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

/**
 * The room the light leaves round what it lights (px each side), so it never ends right at a word. None for what has its own edge: a button, a
 * board and anything on one, a card with padding of its own. `data-tut-room="4 6"` on it says otherwise: px in the order CSS has a padding's (top,
 * right, bottom, left; or fewer), 0 for none, less than 0 to stop short of its edge.
 */
export function roomOf(el: HTMLElement, css: CSSStyleDeclaration): readonly [top: number, right: number, bottom: number, left: number] {
  const [NONE, ROOM] = [[0, 0, 0, 0], [4, 6, 4, 6]] as const;
  const said = el.dataset.tutRoom?.split(" ").map(Number);
  if (said) return [said[0]!, said[1] ?? said[0]!, said[2] ?? said[0]!, said[3] ?? said[1] ?? said[0]!];
  if (el.matches('button, [role="button"]') || el.closest(".board.hb") || el.querySelector(".board.hb")) return NONE;
  const edged = css.backgroundColor !== "rgba(0, 0, 0, 0)" || css.backgroundImage !== "none" || css.boxShadow !== "none" || parseFloat(css.borderTopWidth) > 0;
  const padded = Math.min(parseFloat(css.paddingLeft), parseFloat(css.paddingRight)) >= 6;
  return edged && padded ? NONE : ROOM;
}

/**
 * What's measured for `el`: a board's own squares, not the row or the wrap they're in. A small phone's or an upright tablet's row is wider than its
 * board, and the wrap a few px (the squares are a whole number of the screen's own pixels): lit, that showed beside the board (Dec 23).
 */
const shape = (el: HTMLElement): Element => (el.matches(".board-row, .board-wrap, .board.hb") && el.querySelector(".hb-container")) || el;

/**
 * An element's box as it's drawn now, whatever zooms or scales it (a match's side column is zoomed on a big window), with its own corners. (Home's
 * walkthrough measures the unlifted size instead, SpotLight.tsx `boxOf`: it lifts what it lights.)
 */
function drawnBox(el: HTMLElement, root: HTMLElement): SpotBox {
  const r = shape(el).getBoundingClientRect();
  const o = root.getBoundingClientRect();
  const css = getComputedStyle(el);
  const corner = css.borderTopLeftRadius;
  const least = Math.min(r.width, r.height);
  const own = Math.min(least / 2, corner.endsWith("%") ? (parseFloat(corner) / 100) * least : (parseFloat(corner) || 0) * (el.offsetWidth ? r.width / el.offsetWidth : 1));
  const [top, right, bottom, left] = roomOf(el, css);
  return { top: r.top - o.top - top, left: r.left - o.left - left, width: r.width + left + right, height: r.height + top + bottom, radius: left > 0 ? Math.max(8, own + top) : own, scale: 1 };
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

/** Brings what `name` lights to the middle of the page it's on (a phone's page is longer than its screen). */
export const bringUp = (name: string): void => (named(SQUARE.exec(name)?.[2] ?? name)[0] ?? document.querySelector(".tut-stage .board.hb"))?.scrollIntoView({ block: "center" });

/** Whether all of a box is on a screen of W x H (to the px). */
export const whole = (s: SpotBox, W: number, H: number): boolean => s.left > -1 && s.top > -1 && s.left + s.width < W + 1 && s.top + s.height < H + 1;

/** What of a box is on a screen of W x H, `edge` px in from its sides (the glow's line is drawn outside its box, so it needs a little). */
export function inside(s: SpotBox, W: number, H: number, edge = 0): SpotBox {
  const [left, top] = [Math.max(edge, s.left), Math.max(edge, s.top)];
  const [right, bottom] = [Math.min(W - edge, s.left + s.width), Math.min(H - edge, s.top + s.height)];
  return right <= left || bottom <= top ? s : { ...s, left, top, width: right - left, height: bottom - top };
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

/** The bubbles up now, the bosses', the God King's and the town's: his box on a computer keeps off their words. */
export const bubblesIn = (root: HTMLElement): SpotBox[] =>
  [...document.querySelectorAll<HTMLElement>(".tut-stage :is(.bc-bubble, .gk-bubble, .tut-town-bubble)")].filter(drawn).map((el) => drawnBox(el, root));

/** The big boards on the screen (a list's little ones aren't what he'd be in the way of). */
export const boardsIn = (root: HTMLElement): SpotBox[] =>
  [...document.querySelectorAll<HTMLElement>(".board.hb")].filter(drawn).map((el) => drawnBox(el, root)).filter((b) => b.width >= 200);

/**
 * The boards to dim less while something is lit, so the game can still be read: every big one that no sheet or pop-up covers (one a part
 * draws, or one on the page's body; the app under the tutorial and the kit's own layer don't count).
 */
export function openBoards(boards: readonly SpotBox[], root: HTMLElement): SpotBox[] {
  if (!boards.length) return [];
  const o = root.getBoundingClientRect();
  const over = [...document.querySelectorAll<HTMLElement>('.tut-stage :is([role="dialog"], [role="alertdialog"], [aria-modal="true"]), body > :not(#app, .tut-over)')]
    .filter(drawn)
    .map((el) => el.getBoundingClientRect())
    .map((r) => ({ left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top }));
  return boards.filter((b) => over.every((p) => overlap(p, areaOf(b)) < 0.05 * b.width * b.height));
}

/** The skip's strip at the top (tutorial.css). */
const STRIP_H = 28;
/**
 * The box's shapes on a computer, his own first: the narrower ones fit beside a board, the wide one under or over a sheet, the last beside a board
 * in a small window. Each is as low as it can be with every English line in it at the letters' full size: three rows in his own (Dec 23).
 */
const SHAPES = [[340, 122], [300, 136], [260, 158], [520, 96], [164, 250]] as const;
/** How far he stands from what he's talking about, and how far still counts as beside it. */
const GAP = 16;
const NEAR = 120;

const boxAt = (left: number, top: number, w: number, h: number): Area => ({ left, top, right: left + w, bottom: top + h });

/** Where the narrator's box may stand on a phone or an upright tablet, his own place first: its foot, its top, then right over or under what's lit. */
export function placesFor(W: number, H: number, lit: readonly SpotBox[], safe = { top: 0, bottom: 0 }): Area[] {
  const top = STRIP_H + 8 + safe.top;
  const w = Math.min(520, W - 24);
  const left = Math.round((W - w) / 2);
  const foot = H - 12 - safe.bottom;
  return [122, 96].flatMap((h) => {
    const near = lit.flatMap((s) => [s.top - h - 10, s.top + s.height + 10]).filter((y) => y >= top && y + h <= foot);
    return [foot - h, top, ...near].map((y) => boxAt(left, y, w, h));
  });
}

/** How far apart two boxes are (0: they touch). */
const apart = (a: Area, b: Area) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));

/** Whether his box there is too far from what the step is about to be beside it. */
export const farFrom = (p: Area, about: SpotBox | null): boolean => !!about && apart(p, areaOf(about)) > NEAR;

/** What a computer's step is about: its glow, else the last thing lit; nothing when that's a whole board or most of the screen. */
export function aboutOf(W: number, H: number, lit: readonly SpotBox[], glow: SpotBox | null, boards: readonly SpotBox[]): SpotBox | null {
  const s = glow ?? lit.at(-1);
  if (!s || s.width * s.height > 0.5 * W * H || boards.some((b) => overlap(areaOf(s), areaOf(b)) > 0.8 * b.width * b.height)) return null;
  return s;
}

/** The way the glow slides from one spot to the next, in 8 boxes: it never passes under his. */
export function wayOf(from: SpotBox, to: SpotBox): SpotBox[] {
  const at = (a: number, b: number, k: number) => a + ((b - a) * k) / 8;
  return Array.from({ length: 8 }, (_, k) => ({ ...to, left: at(from.left, to.left, k), top: at(from.top, to.top, k), width: at(from.width, to.width, k), height: at(from.height, to.height, k) }));
}

/**
 * Where the narrator's box stands on a computer (Eric, Dec 23): right beside what the step is about, off the board when that's close, else over
 * the dimmed board. About nothing, or all of a board: at the board's top right, else the first corner of the screen that's off the board, the top
 * right first. Never over what's lit, nor `clear` (a step's own, and the bubbles) where there's another place. `was`: his place on the step before,
 * kept while it's still beside what this one is about.
 */
export function standBy(W: number, H: number, at: { lit: readonly SpotBox[]; about: SpotBox | null; boards: readonly SpotBox[]; clear: readonly SpotBox[]; was: Area | null }): Area {
  const { lit, about, boards, clear, was } = at;
  const top = STRIP_H + 8;
  const ok = (p: Area, off: readonly SpotBox[]) => p.left >= 8 && p.right <= W - 8 && p.top >= top && p.bottom <= H - 8 && covered(p, lit, 4) < 1 && covered(p, off) < 1;
  const y = (s: SpotBox, h: number) => Math.round(Math.max(top, Math.min(H - h - 16, s.top + s.height / 2 - h / 2)));
  const x = (s: SpotBox, w: number) => Math.round(Math.max(16, Math.min(W - w - 16, s.left + s.width / 2 - w / 2)));
  const right = (s: SpotBox, at: number, w: number, h: number) => boxAt(s.left + s.width + GAP, at, w, h);
  const left = (s: SpotBox, at: number, w: number, h: number) => boxAt(s.left - w - GAP, at, w, h);
  const up = (s: SpotBox) => Math.max(top, Math.round(s.top));
  // (In every shape but the narrowest, which is only for where nothing else fits.)
  const all = (shapes: readonly (readonly [number, number])[]) => {
    const each = (f: (w: number, h: number) => Area[]) => shapes.flatMap(([w, h]) => f(w, h));
    const own = about ? each((w, h) => [right(about, y(about, h), w, h), left(about, y(about, h), w, h), boxAt(x(about, w), about.top + about.height + GAP, w, h), boxAt(x(about, w), about.top - h - GAP, w, h)]) : [];
    // (Beside a board: its right side in any shape before its left, where a team's list may be. The corners the same.)
    const beside = [right, left].flatMap((side) => [
      ...(about ? each((w, h) => boards.map((b) => side(b, y(about, h), w, h))) : []),
      ...each((w, h) => boards.map((b) => side(b, up(b), w, h))),
    ]);
    const corner = (right: boolean, low: boolean) => each((w, h) => [boxAt(right ? W - w - 16 : 16, low ? H - h - 16 : top, w, h)]);
    const corners = [...corner(true, false), ...corner(false, false), ...corner(true, true), ...corner(false, true)];
    return { near: [...own, ...beside.filter((p) => about && !farFrom(p, about))], beside, corners };
  };
  const usual = all(SHAPES.slice(0, -1));
  const narrow = all(SHAPES.slice(-1));
  for (const off of [clear, []]) {
    if (about && was && ok(was, off) && !farFrom(was, about)) return was;
    const [free, offBoard] = [(p: Area) => ok(p, off), (p: Area) => ok(p, [...off, ...boards])];
    const found =
      usual.near.find(offBoard) ??
      usual.near.find(free) ??
      [...usual.beside, ...usual.corners].find(offBoard) ??
      usual.corners.find(free) ??
      [...narrow.near, ...narrow.beside, ...narrow.corners].find(free);
    if (found) return found;
  }
  return [...usual.corners, ...narrow.corners].reduce((a, b) => (covered(b, lit) < covered(a, lit) - 1 ? b : a));
}

/** A phone's: the first place that covers nothing lit and none of `clear` (a step's own); else nothing lit; else the least of it. */
export function placeFor(places: readonly Area[], lit: readonly SpotBox[], clear: readonly SpotBox[] = []): Area {
  const free = places.filter((p) => covered(p, lit, 4) < 1);
  return free.find((p) => covered(p, clear) < 1) ?? free[0] ?? places.reduce((a, b) => (covered(b, lit) < covered(a, lit) - 1 ? b : a));
}
