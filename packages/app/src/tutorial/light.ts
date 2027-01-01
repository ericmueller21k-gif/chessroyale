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
export const named = (name: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-tut~="${CSS.escape(name)}"]`)].filter(drawn);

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
  const [over, right, bottom, left] = roomOf(el, css);
  // (Just under the strip at the top, the room stops at it: the buttons' words are up there.)
  const strip = document.querySelector(".tut-stage")?.getBoundingClientRect().top ?? 0;
  const top = r.top > strip - 1 ? Math.min(over, Math.max(0, r.top - strip)) : over;
  return { top: r.top - o.top - top, left: r.left - o.left - left, width: r.width + left + right, height: r.height + top + bottom, radius: left > 0 ? Math.max(8, own + over) : own, scale: 1 };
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

/** What's on its way in or out on a part's screens now: a sheet slides up, a menu opens, a card grows. Not a board's pieces, nor what goes on for ever. */
export const coming = (): Animation[] =>
  document.getAnimations().filter((a) => {
    const on = a.effect instanceof KeyframeEffect ? a.effect.target : null;
    return a.playState === "running" && a.effect!.getComputedTiming().endTime !== Infinity && !!on && !on.closest(".tut-over, .board.hb") && !!(on.closest(".tut-stage") || !on.closest("#app"));
  });
/** Whether what a step lights is in one of those: it's just opening. */
export const opensWith = (moving: readonly Animation[], names: readonly string[]): boolean =>
  names.some((n) => named(n).some((el) => moving.some((a) => (a.effect as KeyframeEffect).target!.contains(el))));
/** What `read` finds with those where they come to rest. They're put back at once, before anything is drawn. */
export function atRest<T>(moving: readonly Animation[], read: () => T): T {
  const was = moving.map((a) => a.currentTime);
  for (const a of moving) a.currentTime = a.effect!.getComputedTiming().endTime!;
  try {
    return read();
  } finally {
    moving.forEach((a, i) => (a.currentTime = was[i]!));
  }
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
export const areaOf = (s: SpotBox, room = 0): Area => ({ left: s.left - room, top: s.top - room, right: s.left + s.width + room, bottom: s.top + s.height + room });
const overlap = (a: Area, b: Area) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const covered = (p: Area, boxes: readonly SpotBox[], room = 0) => boxes.reduce((n, s) => n + overlap(p, areaOf(s, room)), 0);
/** Whether the narrator's box there covers any of what's lit. */
export const covers = (p: Area, lit: readonly SpotBox[]): boolean => covered(p, lit) >= 1;

/** The big boards on the screen (a list's little ones aren't what he'd be in the way of). */
export const boardsIn = (root: HTMLElement): SpotBox[] =>
  [...document.querySelectorAll<HTMLElement>(".board.hb")].filter(drawn).map((el) => drawnBox(el, root)).filter((b) => b.width >= 200);

/** The sheets and pop-ups up now, those a part draws and those on the page's body (not the app under the tutorial, nor the kit's own layer). */
const sheets = () => [...document.querySelectorAll<HTMLElement>('.tut-stage :is([role="dialog"], [role="alertdialog"], [aria-modal="true"]), body > :not(#app, .tut-over)')].filter(drawn);
/** An element's box measured from `o`, the root's own. */
const from = (r: DOMRect, o: DOMRect): Area => ({ left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top });

/** The boards to dim less while something is lit, so the game can still be read: every big one that no sheet or pop-up covers. */
export function openBoards(boards: readonly SpotBox[], root: HTMLElement): SpotBox[] {
  if (!boards.length) return [];
  const o = root.getBoundingClientRect();
  const over = sheets().map((el) => from(el.getBoundingClientRect(), o));
  return boards.filter((b) => over.every((p) => overlap(p, areaOf(b)) < 0.05 * b.width * b.height));
}

/** Something his box on a computer would rather not cover: what covering any of it costs, and each px of it. */
export interface Thing extends Area {
  cost: number;
  px: number;
}
/** What it costs to cover each kind: a button, a clock, a bubble or a small thing a step may name; a count or score; a figure; words; a piece. */
const COST = { key: [1000, 0.05], count: [120, 0.02], figure: [30, 0], words: [12, 0.004], piece: [2, 0] } as const;
/** The room he leaves round a button or a clock (px). */
const KEY_ROOM = 4;
/** Whether his box there covers a button, a clock or the like. */
export const onKey = (p: Area, things: readonly Thing[]): boolean => things.some((t) => t.cost >= COST.key[0] && overlap(p, t) >= 1);
const MODAL = '[aria-modal="true"]';
const CLOCK = /\d:\d\d/;
const COUNT = /^[^\p{L}]*\d[^\p{L}]*$/u;

/**
 * Everything on the screen now that his box should keep off, found by the page itself: buttons, clocks, bubbles and the small things steps name
 * (`data-tut`), then counts, figures, words and the boards' pieces. Not what a sheet hides or a list has scrolled away; and what a pop-up keeps you
 * from tapping counts for less.
 */
export function thingsIn(root: HTMLElement): Thing[] {
  const o = root.getBoundingClientRect();
  const screen: Area = { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight };
  const most = screen.right * screen.bottom;
  const over = sheets().map((el) => ({ el, at: from(el.getBoundingClientRect(), o) }));
  const cut = (a: Area, b: Area): Area => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
  const seen = new Map<Element, Area>();
  /** The part of the screen an element's own content shows in: its lists and pages cut it. */
  const within = (el: Element | null): Area => {
    if (!el || el === document.body) return screen;
    let a = seen.get(el);
    if (!a) {
      a = within(el.parentElement);
      if (getComputedStyle(el).overflow !== "visible") a = cut(a, from(el.getBoundingClientRect(), o));
      seen.set(el, a);
    }
    return a;
  };
  const found: Thing[] = [];
  const popUp = over.filter((s) => s.el.matches(MODAL) || s.el.querySelector(MODAL)).at(-1)?.el;
  const add = (el: Element, r: DOMRect, [cost, px]: readonly [number, number]) => {
    const a = cut(from(r, o), within(el.parentElement));
    if (a.right - a.left < 3 || a.bottom - a.top < 3) return;
    const [x, y] = [(a.left + a.right) / 2, (a.top + a.bottom) / 2];
    if (over.some((s) => !s.el.contains(el) && !el.contains(s.el) && x > s.at.left && x < s.at.right && y > s.at.top && y < s.at.bottom && s.el.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)) return;
    const [least, each] = cost === COST.key[0] && popUp && !popUp.contains(el) && !el.contains(popUp) ? COST.count : [cost, px];
    const room = cost === COST.key[0] ? KEY_ROOM : 0;
    found.push({ left: a.left - room, top: a.top - room, right: a.right + room, bottom: a.bottom + room, cost: least, px: each });
  };
  const shows = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  for (const top of [document.querySelector(".tut-stage"), ...document.querySelectorAll("body > :not(#app, .tut-over)")]) {
    if (!top) continue;
    for (const el of top.querySelectorAll('button, [role="button"], a[href], input, [role="timer"], .bc-bubble, .gk-bubble, .tut-town-bubble, [data-tut]')) {
      const r = el.getBoundingClientRect();
      const button = !el.matches("[data-tut]") || el.matches('button, [role="button"], [role="timer"]');
      if (el.closest(".board.hb") || el.querySelector(".board.hb") || r.width * r.height > most * (button ? 0.2 : 0.03)) continue;
      // (A thing steps name counts while it's still fading in.)
      if (!(el.matches("[data-tut]") ? el.checkVisibility({ visibilityProperty: true }) : shows(el))) continue;
      add(el, r, COST.key);
    }
    for (const el of top.querySelectorAll('canvas, [data-tut~="you-pawn"]')) {
      const r = el.getBoundingClientRect();
      if (!el.closest(".board.hb") && r.width * r.height < most * 0.2 && shows(el)) add(el, r, COST.figure);
    }
    for (const el of top.querySelectorAll(".board.hb piece")) add(el, el.getBoundingClientRect(), COST.piece);
    const words = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n; (n = words.nextNode()); ) {
      const [text, el] = [n.nodeValue!.trim(), n.parentElement!];
      if (!text || el.closest("style, script, .board.hb") || !shows(el)) continue;
      range.selectNodeContents(n);
      add(el, range.getBoundingClientRect(), CLOCK.test(text) ? COST.key : COUNT.test(text) && !text.endsWith(".") ? COST.count : COST.words);
    }
  }
  return found;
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
/** How finely a computer's screen is searched for a place (px). */
const STEP = 20;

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

/** What each px between his box and what he talks about costs, and a place of its own (the board's top, the screen's corners) on top of half that. */
const FAR = 0.12;
const SPOT = 20;
/** What each of `SHAPES` costs, and each square under him: more when he talks about nothing on it, for then the board is bright. */
const SHAPE_COST = [0, 1, 3, 3, 16];
const SQUARE_COST = [1, 4] as const;

/**
 * Where the narrator's box stands on a computer (Eric, Dec 23): the cheapest place on the screen. Never over what's lit; clear of buttons and
 * clocks, then counts, words, pieces and squares (`things`, `boards`); and as near what the step is about as that leaves, beside it best of all.
 * With nothing near free: the board's top right, the screen's, or the top of the board. About nothing, or all of a board: there from the start.
 * `was`: his place on the step before, kept while it's still beside what this one is about and about as good.
 */
export function standBy(W: number, H: number, at: { lit: readonly SpotBox[]; about: SpotBox | null; boards: readonly SpotBox[]; things: readonly Thing[]; was: Area | null }): Area {
  const { lit, about, boards, things, was } = at;
  const top = STRIP_H + 8;
  let best: Area | null = null;
  let least = Infinity;
  const price = (p: Area, base: number, most = Infinity): number => {
    if (base >= most || p.left < 8 || p.right > W - 8 || p.top < top || p.bottom > H - 8 || covered(p, lit, 4) >= 1) return Infinity;
    let n = base;
    for (const t of things) {
      const o = overlap(p, t);
      if (o < 1) continue;
      n += t.cost + o * t.px;
      if (n >= most) return Infinity;
    }
    for (const b of boards) n += (SQUARE_COST[about ? 0 : 1] * covered(p, [b])) / (b.width / 8) ** 2;
    return n;
  };
  const look = (p: Area, base: number) => {
    const n = price(p, base, least);
    if (n < least) [best, least] = [p, n];
  };
  const between = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, v)));
  SHAPES.forEach(([w, h], i) => {
    const c = SHAPE_COST[i]!;
    if (about) {
      const [x, y] = [between(about.left + about.width / 2 - w / 2, 16, W - w - 16), between(about.top + about.height / 2 - h / 2, top, H - h - 16)];
      look(boxAt(about.left + about.width + GAP, y, w, h), c);
      look(boxAt(about.left - w - GAP, y, w, h), c + 0.5);
      look(boxAt(x, about.top + about.height + GAP, w, h), c + 1);
      look(boxAt(x, about.top - h - GAP, w, h), c + 1.5);
    }
    // (A place of its own costs half its way too: across the screen from what he talks about he's easy to miss.)
    const own = (x: number, y: number, more: number) => {
      const p = boxAt(Math.round(x), Math.max(top, Math.round(y)), w, h);
      look(p, c + more + (about ? SPOT + (FAR / 2) * apart(p, areaOf(about)) : 0));
    };
    for (const b of boards) {
      own(b.left + b.width + GAP, b.top, 0);
      own(b.left - w - GAP, b.top, 6);
      own(b.left + b.width / 2 - w / 2, b.top, 3);
    }
    own(W - w - 16, top, 2);
    own(16, top, 8);
    own(W - w - 16, H - h - 16, 9);
    own(16, H - h - 16, 10);
  });
  // (Anywhere else, the nearer the better: beside what he talks about, or the board's top right.)
  const b = boards[0];
  const by = about ? areaOf(about) : b ? { left: b.left + b.width, right: b.left + b.width, top: b.top, bottom: b.top } : { left: W, right: W, top, bottom: top };
  SHAPES.forEach(([w, h], i) => {
    for (let y = top; y <= H - h - 8; y += STEP)
      for (let x = 8; x <= W - w - 8; x += STEP) {
        const p = boxAt(x, y, w, h);
        const far = apart(p, by);
        look(p, SHAPE_COST[i]! + 2 + FAR * Math.max(far, GAP + 2 * (GAP - far)));
      }
  });
  if (about && was && !farFrom(was, about) && price(was, 0) <= least + SPOT) return was;
  return best ?? SHAPES.flatMap(([w, h]) => [boxAt(W - w - 16, top, w, h), boxAt(16, top, w, h), boxAt(W - w - 16, H - h - 16, w, h), boxAt(16, H - h - 16, w, h)]).reduce((a, p) => (covered(p, lit) < covered(a, lit) - 1 ? p : a));
}

/** Right under a thing, its left edge and his in one line (a step's `under`); null where he'd come over any of `keep` or off the screen. */
export function placeUnder(W: number, H: number, s: SpotBox, keep: readonly SpotBox[]): Area | null {
  const places = SHAPES.slice(0, 3).map(([w, h]) => boxAt(Math.round(s.left), Math.round(s.top + s.height + GAP), w, h));
  return places.find((p) => p.right <= W - 8 && p.bottom <= H - 8 && covered(p, keep, 8) < 1) ?? null;
}

/** A phone's: the first place that covers nothing lit and none of `clear` (a step's own); else nothing lit; else the least of it. */
export function placeFor(places: readonly Area[], lit: readonly SpotBox[], clear: readonly SpotBox[] = []): Area {
  const free = places.filter((p) => covered(p, lit, 4) < 1);
  return free.find((p) => covered(p, clear) < 1) ?? free[0] ?? places.reduce((a, b) => (covered(b, lit) < covered(a, lit) - 1 ? b : a));
}
