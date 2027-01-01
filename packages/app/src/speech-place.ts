/**
 * Where a speech bubble stands by its speaker (Eric, Dec 2: "we should be measuring the space and using the space we have above these
 * guys when they talk"): one rule for every figure's words, measured from the page as laid out now.
 *
 * - **His head** is read from his drawing as shown now (`drawnHead`): the top of the drawn pixels, and the columns drawn in the top part
 *   of him. A figure that grows, crouches or turns is measured as he is, never by one number per character.
 * - **Above him** when the room is there: the bubble's bottom a tail's length over his head, its tail pointing down at him, slid
 *   sideways only as far as its tail still reaches his head; never over a panel, the chat, your pawn or your team's, the board, the bars
 *   or off the screen. Where something beside his head stands taller (a party's teammates by the God King), a little higher (ABOVE_RISE).
 * - **Its pop-in** (`gk-bubble-in`) starts BUBBLE_DIP lower: kept clear of what's below the box too.
 * - **Else beside him**, on the side with more room, level with his head, its tail pointing at him; never over his face, the board's
 *   squares, the bars, the panel's switch or off the screen (a soft panel, the moves list, may be covered then). Where a figure stands
 *   right beside his head (your pawn by the God King in a phone's strip), past it, its tail still level with his head.
 * - **Never over a figure** (FIGURE_SEL: your pawn), above or beside (Eric's rule, nothing touches; Dec 5: the God King's opening
 *   line covered your pawn at 360 × 640).
 * - **Clear of the other bosses' heads** on a tower floor of several beside the board (`liftOver`): a box above its speaker that would
 *   cover another boss is lifted straight up past his top, its tail still pointing down at its speaker.
 * - Neither fits: null, and the box keeps its own place (SpeechBox then only keeps it on the screen).
 * - **Never over your own row** of the players' list in a phone's strip, nor Chat's field or newest line (Dec 24, `offYourRow`): under it, else over it; no
 *   room, he's quiet.
 *
 * `choosePlace` is pure (unit-tested); `placeBubble` reads the page and calls it.
 */

import { ACROSS_CLASS } from "./tablet-across.ts";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** (`up`: the box under him. `none`: not shown at all, no room for it: styles.css.) */
export type Tail = "down" | "left" | "right" | "up" | "none";
/** Where the bubble goes (page px, its top-left), which way its tail points and where along that edge it sits (px from its left or top). */
export interface Place {
  left: number;
  top: number;
  tail: Tail;
  at: number;
  /** Narrower than its own width (px, its border box), its words wrapped to fit the room there is: a tablet's figure between the menu and the board. */
  width?: number;
  /** In the speech font's smaller size (`fit1`, 8 px) as well: the narrowest rooms. */
  small?: boolean;
  /** Lifted this far (px) clear of another boss (`liftOver`). */
  lift?: number;
  /** Found only with a figure whose room his head reaches into left out of it: his words may cover that one. */
  loose?: boolean;
  /** Placed by your row in the players' list (`offYourRow`), not by his head. */
  row?: boolean;
  /** Its rows closer together, its letters the same size: three where two stood (`offYourRow`, a long tip on a short phone). */
  snug?: boolean;
  /** How far below its place its pop-in may start (px), less than BUBBLE_DIP: nearer a teammate than that. Without it, the whole dip. */
  dip?: number;
  /** No place clears a party's teammates: it lies over one, so a silly champion's noise goes first (SpeechBox). */
  onMates?: boolean;
}

/** What a place sets of its box's own style besides where it stands: its width, whatever the stylesheet's most, and a snug one's rows. */
export function placeSize(p: Pick<Place, "width" | "snug">): Record<string, string> {
  return { ...(p.width ? { width: `${p.width}px`, maxWidth: "none" } : {}), ...(p.snug ? { padding: "2px 9px 1px", lineHeight: "1.2" } : {}) };
}

/** The gap between the bubble's edge and the head it points at: the tail's length and a little air. */
export const BUBBLE_GAP = 14;
/** The tail keeps this far from a corner of the box (its square is 12 px and the frame 3), or at its middle on a smaller box. */
const TAIL_INSET = 18;
/** The share of his drawn height counted as his head (the face a bubble must never cover). */
export const HEAD_SHARE = 0.3;

/** Things a bubble never covers (the board's squares, the bars, your clock's row, the top tools, the panel's Players / Moves switch). */
export const HARD_SEL = ".hb-board, .boss-bar, .boss-dock-main, .boss-dock-main > .cap, .tb-pane .cap-line, .hud-row, .gm-tools, .bp-tabs";
/** The same while its speaker stands on the board (`awayFigure`): over the squares by him is where his words go then. */
export const HARD_AWAY_SEL = ".boss-bar, .boss-dock-main, .boss-dock-main > .cap, .tb-pane .cap-line, .hud-row, .gm-tools, .bp-tabs";
/** The figures a bubble never covers, above or beside (Eric's rule, nothing touches): your pawn. */
export const FIGURE_SEL = ".you-pawn";
/** What stands on his head, never covered either: a fallen champion's ⚡ and its count, your power-ups. Above him is above it (Dec 22). */
export const CAP_SEL = ".gk-power-pill";
const hardSel = (away: boolean) => (away ? HARD_AWAY_SEL : HARD_SEL);

/**
 * Where a speaker stands while a moment draws him away from his spot (Eric, Dec 4: the Stranger struck at e4 and his words stayed by his
 * empty place: "it ... needs to follow him"): his figure at home hidden (a computer's `.boss-char-sprite` while `.boss-moment` draws him
 * elsewhere, styles.css) and his drawing shown by a moment (`.boss-moment`, BossEffect.tsx `BossMoment`: any boss's, any move onto the
 * board), by his drawing's id (`data-fx`, his box's `data-ch`). Null at home. One rule for every boss: his words are placed by this
 * figure's head as by his own (placeBubble), and where that can't be done they're at his own spot (SpeechBox; hidden until Dec 23).
 */
export function awayFigure(home: HTMLCanvasElement): HTMLCanvasElement | null {
  if (getComputedStyle(home).visibility !== "hidden") return null;
  const id = home.closest<HTMLElement>("[data-ch]")?.dataset.ch;
  if (!id) return null;
  for (const c of document.querySelectorAll<HTMLCanvasElement>(`canvas.boss-moment[data-fx="${CSS.escape(id)}"]`))
    if (c.getClientRects().length && getComputedStyle(c).visibility !== "hidden") return c;
  return null;
}
/**
 * Things a bubble keeps off when it stands above a head, but may cover beside one: the side panels and the chat, and a party's
 * teammates and their checks (Dec 3: on a computer they stand taller than the God King beside them, and his words sat on their heads,
 * over their checks). Your pawn is never covered (FIGURE_SEL).
 */
export const SOFT_SEL = ".dk-panel, .under-board, .bp, .dk-mate-art, .dk-mate-state";
/** How far below its place a bubble's pop-in starts (`gk-bubble-in`, styles.css: 6 px down, rising in 3 steps). */
export const BUBBLE_DIP = 6;
/**
 * How much higher than a tail's length over his head a bubble may stand above him when that spot is taken (well inside TAIL_REACH, so a
 * kept line still fits as he breathes).
 */
export const ABOVE_RISE = 24;
/**
 * With a party's teammates there (the ninja, Dec 30): how much higher, over them and their checks from a short champion's head too, and
 * last, how much nearer his head (still clear of TAIL_TIP): at 1366 x 768 two rows are 1 px too tall between the chat and his head.
 */
export const MATES_ROOM = { up: 32, down: 3 } as const;
/**
 * The gap kept over a teammate: his idle's lower pixel and the step of his pop-in that's seen, 2 px lower (Dec 30, by the Hidden Boss: words
 * right on a teammate's check dipped into it).
 */
export const MATE_GAP = 3;
/** A party's teammates and their checks. */
const MATE_SEL = ".dk-mate-art, .dk-mate-state";

const hits = (a: Box, b: Box) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The values from `from` toward both ends of [lo, hi], nearest first, `step` apart (and the ends). */
function around(from: number, lo: number, hi: number, step = 4): number[] {
  if (hi < lo) return [];
  const c = clamp(from, lo, hi);
  const out = [c];
  for (let d = step; c - d >= lo || c + d <= hi; d += step) {
    if (c - d >= lo) out.push(c - d);
    if (c + d <= hi) out.push(c + d);
  }
  if (!out.includes(lo)) out.push(lo);
  if (!out.includes(hi)) out.push(hi);
  return out;
}

/** The figures (`figs`) level with his head and right beside it on one side (`left`: his left), the nearest first: a bubble goes past them. */
function besideHead(head: Box, figs: readonly Box[], side: "left" | "right", gap: number): Box[] {
  return figs
    .filter((f) => f.top < head.bottom && f.bottom > head.top && (side === "left" ? f.left < head.left && f.right > head.left - gap : f.right > head.right && f.left < head.right + gap))
    .sort((a, b) => (side === "left" ? b.right - a.right : a.left - b.left));
}

/**
 * Where a `w` × `h` bubble goes for a speaker whose head is `head`, inside `bounds`, never over `hard` or `figs` (the figures), and above
 * him never over `soft` either; see the top of this file. `cap`: what stands on his head (CAP_SEL). Null when it fits neither above nor beside.
 */
export function choosePlace(w: number, h: number, head: Box, bounds: Box, hard: readonly Box[], soft: readonly Box[], figs: readonly Box[] = [], gap = BUBBLE_GAP, cap: Box | null = null, room?: { up: number; down: number }): Place | null {
  const cx = (head.left + head.right) / 2;
  // (Clear of his head where it stands, and of everything else down to where its pop-in starts: BUBBLE_DIP lower.)
  const clear = (b: Box, list: readonly Box[]) => !hits(b, head) && list.every((o) => !hits({ ...b, bottom: b.bottom + BUBBLE_DIP }, o));
  // Above: its bottom `gap` over his head, slid sideways no further than its tail is still over his head; then a step higher at a time,
  // up to ABOVE_RISE (`room.up`), when something beside his head stands taller (whole pixels, as it's drawn); last, up to `room.down` nearer it.
  const all = [...hard, ...figs, ...soft];
  const over = cap ? Math.min(cap.top, head.top) : head.top;
  const inX = Math.min(TAIL_INSET, w / 2);
  const lefts = around(cx - w / 2, Math.max(bounds.left, head.left - w + inX), Math.min(bounds.right - w, head.right - inX));
  const { up, down } = room ?? { up: ABOVE_RISE, down: 0 };
  const rises = [...Array.from({ length: up / 2 + 1 }, (_, i) => i * 2), ...Array.from({ length: down }, (_, i) => -1 - i)];
  for (const rise of rises) {
    const top = Math.round(over - gap - h) - rise;
    if (top < bounds.top) continue;
    for (const left of lefts) {
      const b = { left: Math.round(left), top, right: Math.round(left) + w, bottom: top + h };
      // (Its tail at his head's middle, or as near it as the box's corner allows: over his head either way.)
      if (clear(b, all)) return { left: b.left, top, tail: "down", at: Math.round(clamp(cx - b.left, inX, w - inX)) };
    }
  }
  // Beside: on the side with more room, its tail at his head's middle height, slid up or down no further than the tail still reaches it.
  const cy = (head.top + head.bottom) / 2;
  const rightRoom = bounds.right - head.right;
  const leftRoom = head.left - bounds.left;
  const sides: ("right" | "left")[] = rightRoom >= leftRoom ? ["right", "left"] : ["left", "right"];
  // (A short box, one row: its tail as near its middle as its corners allow.)
  const inY = Math.min(TAIL_INSET, h / 2);
  const never = [...hard, ...figs, ...(cap ? [cap] : [])];
  for (const list of [[...never, ...soft], never]) {
    for (const side of sides) {
      // (Right by his head; else past a figure standing right beside it (your pawn by the God King in a phone's strip), its tail
      // anywhere level with his head, so it can sit under what's over him there (your clock's row).)
      const spots = [
        { left: side === "right" ? head.right + gap : head.left - gap - w, lo: cy - h + inY, hi: cy - inY },
        // (With teammates by him: right by his head too, anywhere level with it, so it fits in over theirs.)
        ...(room ? [{ left: side === "right" ? head.right + gap : head.left - gap - w, lo: head.top - h + inY, hi: head.bottom - inY }] : []),
        ...besideHead(head, figs, side, gap).map((f) => ({ left: side === "right" ? f.right + gap : f.left - gap - w, lo: head.top - h + inY, hi: head.bottom - inY })),
      ];
      for (const { left, lo, hi } of spots) {
        if (left < bounds.left || left + w > bounds.right) continue;
        for (const t of around(cy - h / 2, Math.max(bounds.top, lo), Math.min(bounds.bottom - h, hi))) {
          const b = { left, top: t, right: left + w, bottom: t + h };
          // (The tail points back at him: on its left edge when it stands right of him.)
          if (clear(b, list)) return { left: Math.round(left), top: Math.round(t), tail: side === "right" ? "left" : "right", at: Math.round(clamp(cy - t, inY, h - inY)) };
        }
      }
    }
  }
  return null;
}

/** His head in his canvas's pixels: the columns `x0` to `x1` drawn in the rows `y0` (his top) up to `y1`. */
export interface HeadRows {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** The head in a picture of a figure: the top HEAD_SHARE of what's drawn. Null when nothing is. */
export function headRows({ data, width: W, height: H }: ImageData): HeadRows | null {
  const solid = (x: number, y: number) => data[(y * W + x) * 4 + 3]! > 40;
  let y0 = -1;
  let y1 = -1;
  for (let y = 0; y < H && y0 < 0; y++) for (let x = 0; x < W; x++) if (solid(x, y)) (y0 = y), (x = W);
  if (y0 < 0) return null;
  for (let y = H - 1; y >= y0 && y1 < 0; y--) for (let x = 0; x < W; x++) if (solid(x, y)) (y1 = y), (x = W);
  const yHead = y0 + Math.max(6, Math.round((y1 - y0 + 1) * HEAD_SHARE));
  let x0 = W;
  let x1 = -1;
  for (let y = y0; y < Math.min(H, yHead); y++)
    for (let x = 0; x < W; x++)
      if (solid(x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  return { x0, x1, y0, y1: yHead };
}

/**
 * A figure whose words are placed by all his head reaches, whatever he's drawn as now (GodKing.tsx: a silly champion's idle. He throws his
 * head about, and his words jumped after it mid-line. Dec 22).
 */
export const headReach = new WeakMap<HTMLCanvasElement, HeadRows>();

/**
 * His head as drawn now (or its `headReach`), on the page: the top of his drawn pixels and the columns drawn in his top HEAD_SHARE, read from his canvas
 * (mirrored or not, at its size). Null when it isn't laid out; his canvas's box when its pixels can't be read.
 */
export function drawnHead(cv: HTMLCanvasElement): Box | null {
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height || !cv.width || !cv.height) return null;
  let at = headReach.get(cv) ?? null;
  if (!at) {
    const all = { left: r.left, top: r.top, right: r.right, bottom: r.top + r.height * HEAD_SHARE };
    try {
      const g = cv.getContext("2d", { willReadFrequently: true });
      if (!g) return all;
      at = headRows(g.getImageData(0, 0, cv.width, cv.height));
    } catch {
      return all;
    }
  }
  if (!at) return null;
  const { x0, x1, y0, y1: yHead } = at;
  const W = cv.width;
  const H = cv.height;
  const kx = r.width / W;
  const ky = r.height / H;
  // (Drawn mirrored about his feet: his own transform turns him, as BossCharacter's drawnMirrored reads it.)
  const mirrored = new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0;
  const left = mirrored ? r.right - (x1 + 1) * kx : r.left + x0 * kx;
  const right = mirrored ? r.right - x0 * kx : r.left + (x1 + 1) * kx;
  return { left, top: r.top + y0 * ky, right, bottom: r.top + yHead * ky };
}

/** His head as he last stood, from his figure's corner, and that figure's size then (one champion by the board at a time). */
let stood: { w: number; h: number; head: Box } | null = null;
/**
 * The champion's head for his words (Dec 22): while he acts (his sword, wand or egg raised: `.gk-unit.acting`), as he last stood, so his
 * words stay where they are and what he raises passes behind them. Measured from the raised frame they hopped with every frame, up to
 * 110 px, over the Moves list. `held`: he's acting. Everyone else's: as drawn now.
 */
export function wordsHead(cv: HTMLCanvasElement): { head: Box | null; held: boolean } {
  const unit = cv.closest(".boss-dock .gk-unit:not(.fallen)");
  if (!unit) return { head: drawnHead(cv), held: false };
  const r = unit.getBoundingClientRect();
  const move = (b: Box, x: number, y: number): Box => ({ left: b.left + x, top: b.top + y, right: b.right + x, bottom: b.bottom + y });
  if (unit.classList.contains("acting")) {
    const same = stood && Math.abs(stood.w - r.width) < 1 && Math.abs(stood.h - r.height) < 1;
    return { head: same ? move(stood!.head, r.left, r.top) : drawnHead(cv), held: true };
  }
  const head = drawnHead(cv);
  if (head) stood = { w: r.width, h: r.height, head: move(head, -r.left, -r.top) };
  return { head, held: false };
}

/** What stands on his own head now, if anything (CAP_SEL). */
const capOver = (e: Element): Box | null => (e.parentElement && visibleBoxes(CAP_SEL, e).find((b) => hits(b, e.parentElement!.getBoundingClientRect()))) || null;

const visibleBoxes = (sel: string, not: Element): Box[] =>
  [...document.querySelectorAll(sel)]
    .filter((e) => !e.contains(not) && !not.contains(e))
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }));

/**
 * The page's top and bottom edges in the window (px): the window's own, or a sideways tablet's frame inside its black bars, less the strip
 * across its top when there is one (`--banner-h`, the body's padding: the maintenance banner, the 1 v 1 search bar, a tutorial's Skip bar).
 */
export function pageEdges(): { top: number; bottom: number } {
  const root = document.documentElement;
  const page = root.classList.contains(ACROSS_CLASS) ? root.getBoundingClientRect() : { top: 0, bottom: innerHeight };
  return { top: page.top + (parseFloat(getComputedStyle(document.body).paddingTop) || 0), bottom: page.bottom };
}

/** The room a bubble may use: the page (a sideways tablet's black bars are off it), less a computer's side menu at its left and past the game screen's right edge. */
export function bubbleBounds(e: Element, margin = 4): Box {
  const nav = document.querySelector(".gm-frame > .fd-side")?.getBoundingClientRect();
  const minX = nav && nav.width > 0 && nav.right < innerWidth / 2 ? Math.ceil(nav.right) : 0;
  const clip = e.closest(".screen")?.getBoundingClientRect();
  const maxX = clip && clip.width > 0 ? Math.min(innerWidth, Math.floor(clip.right)) : innerWidth;
  const page = pageEdges();
  return { left: minX + margin, top: page.top + margin, right: maxX - margin, bottom: page.bottom - margin };
}

/** How much further than BUBBLE_GAP a kept bubble may end up from his head (he crouched, knelt) before it's placed again by it. */
export const TAIL_REACH = 40;
/**
 * How near his head a kept bubble's edge may come (px) before it's placed again: its tail's tip hangs about 10.5 px out from it (a 12 px
 * square turned, styles.css `.bc-bubble::after`), so nearer than this the tail is in his head. Dec 11: a line placed on his breath's low
 * frame (the 100 ms check lands on any frame) sat 7.6 px over Moo's head at its high one (his idle's 2 px bob, 6.4 px at his size), its
 * tail in his ears, kept because only its box was kept 8 px off his head. Placed again then, by that higher frame: once, as he breathes.
 */
export const TAIL_TIP = 10;

/**
 * Whether a bubble `e` standing at `box` (page px), its tail pointing `tail`, still fits by a speaker whose head is `head`: its tail still
 * reaches his head (over it, or level with it beside him, no more than TAIL_REACH further off than it was placed), it's clear of his head
 * and a tail's length around it, inside its room, and over none of the things it never covers (nor, above him, those it keeps off
 * there). A line keeps its place while it does (SpeechBox). `lift`: how far it was lifted over another boss, added to its tail's reach.
 */
export function stillFits(e: HTMLElement, box: Box, head: Box, { tail, lift = 0, loose = false, row = false }: Place, away = false): boolean {
  const you = yourRow(e);
  // (Over the chat's newest line for want of room: looked at again each time, so it's off it as soon as there is some.)
  if (you && hits(box, you)) return false;
  // (By your row: kept while it's clear of it and on the page. Not shown: looked at again each time, for room.)
  if (row) return tail !== "none" && box.right <= innerWidth && box.bottom <= pageEdges().bottom;
  const far = BUBBLE_GAP + TAIL_REACH;
  const figs = visibleBoxes(FIGURE_SEL, e).filter((o) => !loose || !hits(o, head));
  const cap = capOver(e);
  // (Beside him, past a figure standing right beside his head (choosePlace): its tail reaches over that figure.)
  const side = tail === "left" ? "right" : "left";
  const past = tail !== "down" && besideHead(head, figs, side, BUBBLE_GAP).some((f) => (side === "left" ? f.left - box.right : box.left - f.right) <= far);
  // (Above him means above his head: a line placed while his head was low (his entrance drawing him in from the feet up, a crouch)
  // stood at his feet once he'd risen, kept there because "how far above" was never asked to be above at all. Eric, Dec 7: Smudgy's
  // words at his feet on floor 13. docs/decisions/2026-12-08-tower-side-panel.md.)
  // (Its tail's tip clear of his head (TAIL_TIP): his head come up into it, his breath's high frame over a place taken on its low one.)
  const off = tail === "down" ? Math.min(head.top, cap?.top ?? head.top) - box.bottom : tail === "left" ? box.left - head.right : head.left - box.right;
  const reaches =
    tail === "down"
      ? box.left < head.right && box.right > head.left && off <= far + lift && off >= TAIL_TIP
      : box.top < head.bottom && box.bottom > head.top && (past || (off <= far && off >= TAIL_TIP));
  if (!reaches) return false;
  const b = bubbleBounds(e);
  const reach = 8;
  const near = { left: head.left - reach, top: head.top - reach, right: head.right + reach, bottom: head.bottom + reach };
  const inside = box.left >= b.left - 0.5 && box.top >= b.top - 0.5 && box.right <= b.right + 0.5 && box.bottom <= b.bottom + 0.5;
  if (!inside || hits(box, near) || visibleBoxes(hardSel(away), e).some((o) => hits(box, o)) || figs.some((o) => hits(box, o)) || (cap && hits(box, cap))) return false;
  // (Above him, clear of what it keeps off there too, as placed (placeBubble: what stands on his head aside): a teammate or the chat
  // come in under a line carried from a screen without them.)
  return tail !== "down" || visibleBoxes(SOFT_SEL, e).every((o) => !hits(box, o) || hits(o, head));
}

/** A box whose CSS gives it one place (two-boards.css) lies over a board or its row there: its pop-in's move aside. */
export function overHard(e: HTMLElement): boolean {
  const r = e.getBoundingClientRect();
  const up = new DOMMatrixReadOnly(getComputedStyle(e).transform).m42;
  return visibleBoxes(HARD_SEL, e).some((o) => hits({ left: r.left, right: r.right, top: r.top - up, bottom: r.bottom - up }, o));
}

/**
 * What a noise over a subtitle never covers more of than his longest line does (SpeechBox): anything to tap but the speaker himself, the
 * chat, and your pawn as drawn (the middle of its picture), which FIGURE_SEL lets go where his head reaches into its box (the Goose's beak).
 */
export const CONTROL_SEL = "button:not(.gk-unit-btn), a[href], input, select, textarea, .under-board, .qchat";
const pawnIn = (b: Box): Box => ({ left: b.left + 0.2 * (b.right - b.left), top: b.top + 0.18 * (b.bottom - b.top), right: b.right - 0.2 * (b.right - b.left), bottom: b.bottom });
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
export const coversMore = (e: Element, box: Box, { left, top, right, bottom }: Box): boolean =>
  // (Within a pixel: two boxes laid out at different widths can end a fraction of one apart.)
  [...visibleBoxes(CONTROL_SEL, e), ...visibleBoxes(".you-pawn-bob", e).map(pawnIn)].some((o) => shared(box, o) > shared({ left: left - 1, top: top - 1, right: right + 1, bottom: bottom + 1 }, o) + 1);

/**
 * How far up a box goes to clear everyone in `others` it would lie over, with room for its pop-in's dip, its top no higher than `top`; 0
 * with nobody under it. (The lowest first: lifted past one, it may meet a taller one.)
 */
export function liftOver(box: Box, others: readonly Box[], top: number): number {
  let lift = 0;
  for (const o of [...others].sort((a, b) => b.top - a.top))
    if (hits({ ...box, top: box.top - lift, bottom: box.bottom - lift + BUBBLE_DIP }, o)) lift = Math.ceil(box.bottom + BUBBLE_DIP - o.top);
  return clamp(lift, 0, Math.max(0, Math.floor(box.top - top)));
}
/**
 * The other bosses beside the board (TowerBar.tsx TowerSide), none elsewhere: each one's head's columns as drawn now, from the top of his
 * idle's highest frame (his `.tw-fig-box`: so his breath or his hop never reaches a box lifted over him) to his feet.
 */
function otherBosses(e: Element): Box[] {
  return [...(e.closest(".tw-side")?.querySelectorAll(".tw-side-fig") ?? [])].flatMap((f) => {
    const cv = f.contains(e) ? null : f.querySelector<HTMLCanvasElement>(".tw-fig");
    const head = cv && getComputedStyle(cv).visibility !== "hidden" && drawnHead(cv);
    const r = cv?.closest(".tw-fig-box")?.getBoundingClientRect();
    return head && r ? [{ left: head.left, right: head.right, top: r.top, bottom: r.bottom }] : [];
  });
}

/** A box above him reaches up over a computer's move list. */
const overList = (e: Element, p: Place, w: number, h: number) => visibleBoxes(".mv-side", e).some((o) => hits({ left: p.left, top: p.top, right: p.left + w, bottom: p.top + h }, o));

/** Your row, or with Chat open what's kept clear there: from its newest line down. `ends`: how far down his words may come, best first. */
type Kept = Box & { ends?: number[] };
/**
 * What his words keep off in the panel left of the champion (a phone's strip): your own row in the players' list, where it comes to rest (a
 * row slides to a new place, and a box moves off it once, not after it); with Chat open, its newest line, where the feed has room to show
 * it, and everything under the feed (the field you type in, its buttons, Send, an open picker): `ends` are the line's top, the feed's foot
 * and the field's own top. On Moves the panel's foot, so on every tab his words are off your pawn alike. Null outside a battle with others
 * (no tabs).
 */
function yourRow(e: Element): Kept | null {
  if (!e.closest(".boss-dock.dk-strip")) return null;
  const row = document.querySelector<HTMLElement>(".dk-panel .tower-row.you");
  const r = row?.getBoundingClientRect();
  if (r?.height) {
    const top = row!.parentElement!.getBoundingClientRect().top + new DOMMatrixReadOnly(row!.style.transform).m42;
    return { left: r.left, right: r.right, top, bottom: top + r.height };
  }
  const panel = document.querySelector(".dk-panel:has(.bp-tabs)")?.getBoundingClientRect();
  if (!panel) return null;
  const feed = document.querySelector(".dk-panel .qfeed")?.getBoundingClientRect();
  if (!feed) return { left: panel.left, right: panel.right, top: panel.bottom, bottom: panel.bottom, ends: [panel.bottom] };
  const line = [...document.querySelectorAll(".dk-panel .qfeed.scroll > .qline")].at(-1)?.getBoundingClientRect();
  // (Its letters whole: 3 px of its row are clear above and below them.)
  const seen = line?.height && line.top >= feed.top - 3 && line.bottom <= feed.bottom + 3;
  const field = document.querySelector(".dk-panel .qtype-row")?.getBoundingClientRect().top ?? feed.bottom;
  const ends = [...(seen ? [line.top] : []), feed.bottom, Math.max(feed.bottom, field)];
  return { left: panel.left, right: panel.right, top: ends[0]!, bottom: panel.bottom, ends };
}

/** With Chat open, a box over its newest line or anything under it: never kept there, even while he acts (SpeechBox). */
export function overChat(e: Element, box: Box): boolean {
  const you = yourRow(e);
  return !!you?.ends && hits(box, you);
}

/** The room between your row and a box by it, and the least between a box and the page's bottom edge (px). */
const ROW_GAP = 2;
/** The figures by him his words keep off there. */
const ROW_FIGURES = `${FIGURE_SEL}, .dk-mate-art, .dk-mate-state`;
/**
 * Where a champion's words go in a phone's strip when his own place there (the stylesheet's, over the list's first rows) would cover your
 * row (Dec 24: his opening line hid your name and points for 6 s) or your pawn. Null: his own place is clear, or as good as there is.
 * Else under your row: beside him while he still stands level with the box, else under him, as wide as the strip, so the line takes the
 * fewest rows. Else over your row, then snug under him or beside him, then over the panel's switch too. No room: `none`, he's quiet. The
 * words' size is measured, so a longer language finds its own place. With Chat open (`you.ends`): over its newest line, snug, over the
 * switch; with no room at all there, over that line, but never over the field you type in.
 * docs/decisions/2026-12-24-words-off-your-row.md.
 */
function offYourRow(e: HTMLElement, you: Kept): Place | null {
  const unit = e.closest(".gk-unit")?.getBoundingClientRect();
  const panel = document.querySelector(".dk-panel")?.getBoundingClientRect();
  if (!unit || !panel) return null;
  const others = visibleBoxes(ROW_FIGURES, e);
  const was = e.style.cssText;
  e.style.cssText = "animation:none";
  const own = e.getBoundingClientRect();
  const at = { left: own.left, top: own.top, right: own.right, bottom: own.bottom + BUBBLE_DIP };
  const clear = !hits(at, you);
  if (clear && !others.some((o) => hits(at, o))) {
    e.style.cssText = was;
    return null;
  }
  e.style.cssText = "animation:none;max-width:none;width:max-content";
  const line = Math.ceil(e.getBoundingClientRect().width) + 1;
  const page = bubbleBounds(e);
  const foot = pageEdges().bottom - ROW_GAP;
  /** The line in a box between `from` and `to`, at `top`, if it fits over `end`; `below`: under him, not beside him. */
  const box = (from: number, to: number, top: number, end: number, below: boolean, snug = false): Place | null => {
    const width = Math.min(line, Math.floor(to - from));
    if (width < BUBBLE_MIN_W) return null;
    e.style.cssText = "animation:none";
    Object.assign(e.style, placeSize({ width, snug }));
    const h = e.getBoundingClientRect().height;
    if (top + h > end || [...e.querySelectorAll(".speech-clip, .speech-sub")].some((s) => s.scrollWidth > s.clientWidth + 1)) return null;
    const left = Math.round(to - width);
    const spot = { left, top: Math.round(top), width, row: true, ...(snug ? { snug } : {}) };
    return below ? { ...spot, tail: "up", at: Math.round(clamp((unit.left + unit.right) / 2 - left, TAIL_INSET, width - TAIL_INSET)) } : { ...spot, tail: "right", at: Math.round(Math.min(TAIL_INSET, h / 2)) };
  };
  // (As wide as the strip, then into the page's margins.)
  const side = Math.min(unit.left, ...others.map((o) => o.left)) - BUBBLE_GAP;
  const beside = (top: number, end: number, snug = false) => box(panel.left, side, top, end, false, snug) ?? box(page.left, side, top, end, false, snug);
  const under = you.bottom + ROW_GAP;
  const feet = Math.max(under, unit.bottom + TAIL_TIP, ...others.map((o) => o.bottom + ROW_GAP));
  const switched = document.querySelector(".dk-panel .bp-tabs")?.getBoundingClientRect().bottom ?? panel.top;
  // (A noise's subtitle keeps its own rows.)
  const plain = !e.querySelector(".speech-sub");
  /** Over `end`, under the switch, then over the switch too, whose tabs still take a tap through it. */
  const above = (end: number, snugFirst: boolean) =>
    beside(switched + ROW_GAP, end) ??
    (plain && snugFirst ? beside(switched + ROW_GAP, end, true) : null) ??
    beside(panel.top, end) ??
    (plain ? beside(panel.top, end, true) : null);
  let place: Place | null = null;
  if (you.ends) {
    for (const end of you.ends) place ??= above(end - BUBBLE_DIP, true);
    // (320 px wide with teammates: his long tips clear the field as they stand; their pop-in's dip alone is 3 px over it, for 160 ms.)
    place ??= above(you.ends.at(-1)! - ROW_GAP, true);
  } else
    place =
      (under + TAIL_INSET <= unit.bottom ? beside(under, foot) : null) ??
      box(panel.left, unit.right, feet, foot, true) ??
      box(page.left, page.right, feet, foot, true) ??
      beside(under, foot) ??
      beside(switched + ROW_GAP, you.top - BUBBLE_DIP) ??
      // (The longest tips on a short phone: snug, under him or beside him.)
      (plain ? (box(page.left, page.right, feet, foot, true, true) ?? beside(under, foot, true)) : null) ??
      above(you.top - BUBBLE_DIP, false);
  e.style.cssText = was;
  return place ?? (clear ? null : { left: 0, top: 0, tail: "none", at: 0, row: true });
}

/** What `offYourRow` reads from the page besides your row and the page's edges. */
const rowReads = (e: Element) => [
  ...[e.closest(".gk-unit"), document.querySelector(".dk-panel"), document.querySelector(".dk-panel .bp-tabs")].map((o) => o?.getBoundingClientRect() ?? null),
  visibleBoxes(ROW_FIGURES, e),
];

/** The narrowest a bubble is made to fit a room (px, its border box): a word or two a row in the speech font. */
export const BUBBLE_MIN_W = 96;

/** What a search found, and the box's own size then (`w`, `h`). */
export interface Search {
  place: Place | null;
  w: number;
  h: number;
}
/** No place found: null, or `none` (no room by your row, so he's quiet). */
export const nowhere = (p: Place | null): boolean => !p || p.tail === "none";
/**
 * The answer of `search`, asked again only when what it reads (`reads`) isn't as it was at a search of this line's that found no place
 * (`known`). Looking for one lays the page out dozens of times, and a line with no place was looked for again every 100 ms while it was up:
 * the ninja's words made a slowed phone's frames up to 267 ms long (Dec 24). A place found is never remembered: a line keeps it (stillFits).
 */
export function searchOnce(known: Map<string, Search>, reads: unknown, search: () => Search): Search {
  const key = JSON.stringify(reads);
  const was = known.get(key);
  if (was) return was;
  const found = search();
  if (nowhere(found.place)) known.set(key, found);
  return found;
}

/** A box's own size. */
interface Size {
  w: number;
  h: number;
}
/** The box's size in the smaller font or not (`fit`), at `width` (none: its own), its rows snug or not: laid out once each in a search (`lay`). */
export function sizesOf(lay: (fit: boolean, width?: number, snug?: boolean) => Size): (fit: boolean, width?: number, snug?: boolean) => Size {
  const known = new Map<string, Size>();
  return (fit, width, snug = false) => {
    const key = `${fit}|${width}|${snug}`;
    const size = known.get(key) ?? lay(fit, width, snug);
    known.set(key, size);
    return size;
  };
}
/**
 * The first of `widths` whose box has a place (`choose`). `low`: the height at the widest, so none is shorter; a width with no place even for
 * a box that low isn't laid out (`sizeAt`). Most of a phone's lines with teammates have no place at any: main's e2e run took twice as long (Dec 30).
 */
export function firstFit(widths: readonly number[], low: number, sizeAt: (width: number) => Size, choose: (w: number, h: number) => Place | null): { place: Place; width: number } | null {
  for (const width of widths) {
    if (!choose(width, low)) continue;
    const { w, h } = sizeAt(width);
    const place = choose(w, h);
    if (place) return { place, width };
  }
  return null;
}

/**
 * Where a bubble `e` goes for a speaker whose head is `head` (drawnHead), from the page as laid out now (choosePlace); at its own
 * width first, then narrower a step at a time (its words wrapped, down to BUBBLE_MIN_W) when the room there is is narrower. With its
 * own size (`w`, `h`: its width set by its CSS, not by a placement), so a caller can tell when its words or font changed. Undefined when
 * it isn't laid out. `known`: this line's searches that found no place (searchOnce). Whatever the search reads from the page must be in
 * `reads` below, or a room that opens there is never seen.
 */
export function placeBubble(e: HTMLElement, head: Box, ownSmall = false, away = false, known: Map<string, Search> = new Map()): Search | undefined {
  if (!e.getClientRects().length) return undefined;
  // (Its own size, a placement's width and font taken off for the measure (`ownSmall`: its own fit step made it small): offsetWidth and
  // offsetHeight, not its box, which its entrance moves.)
  const was = e.style.width;
  const wasSmall = e.classList.contains("fit1");
  const across = !ownSmall && document.documentElement.classList.contains(ACROSS_CLASS) && !e.querySelector(".speech-sub");
  // (A placement may have made its rows snug too.)
  const { padding, lineHeight, maxWidth } = e.style;
  Object.assign(e.style, { padding: "", lineHeight: "", maxWidth: "" });
  e.style.width = "";
  e.classList.toggle("fit1", ownSmall);
  const w = e.offsetWidth;
  const h = e.offsetHeight;
  const back = () => {
    e.style.width = was;
    Object.assign(e.style, { padding, lineHeight, maxWidth });
  };
  if (!w || !h) {
    back();
    e.classList.toggle("fit1", wasSmall);
    return undefined;
  }
  const you = yourRow(e);
  const hard = [...visibleBoxes(hardSel(away), e), ...(you ? [you] : [])];
  const soft = visibleBoxes(SOFT_SEL, e).filter((b) => !hits(b, head));
  const figures = visibleBoxes(FIGURE_SEL, e);
  let figs = figures;
  let off = soft;
  let room: { up: number; down: number } | undefined;
  const cap = capOver(e);
  const bounds = bubbleBounds(e);
  const others = otherBosses(e);
  const choose = (w: number, h: number): Place | null => {
    const p = choosePlace(w, h, head, bounds, hard, off, figs, BUBBLE_GAP, cap, room);
    if (p?.tail !== "down") return p;
    const b = { left: p.left, top: p.top, right: p.left + w, bottom: p.top + h };
    // (Up to the screen's top, or the lowest thing over him that it never covers.)
    const lift = liftOver(b, others, Math.max(bounds.top, ...hard.filter((o) => o.left < b.right && o.right > b.left && o.bottom <= b.top).map((o) => o.bottom)));
    return lift ? { ...p, top: p.top - lift, lift } : p;
  };
  const at = sizesOf((fit, width, snug) => {
    e.classList.toggle("fit1", fit);
    Object.assign(e.style, { width: "", maxWidth: "", padding: "", lineHeight: "" }, placeSize({ width, snug }));
    return { w: e.offsetWidth, h: e.offsetHeight };
  });
  // (Narrower a step at a time; then in the smaller font, from its own width down.)
  const small = ownSmall;
  const fitted = (): Place | null => {
    const own = choose(w, h);
    if (own && !(across && overList(e, own, w, h))) return own;
    // (A sideways tablet: the pixel font is bigger there, so a tip that would lie over the move list is in the plain one, no taller than before. Dec 22.)
    if (own) {
      const size = at(true);
      const plain = choose(size.w, size.h);
      return plain ? { ...plain, small: true } : own;
    }
    for (const fit of small ? [true] : [false, true]) {
      const full = at(fit);
      const widths = [];
      for (let tw = full.w - (fit ? 0 : 16); tw >= BUBBLE_MIN_W * (fit ? 8 / 9 : 1); tw -= 8) widths.push(tw);
      const got = firstFit(widths, full.h, (tw) => at(fit, tw), choose);
      if (got) return { ...got.place, width: got.width, ...(fit && !small ? { small: true } : {}) };
    }
    return null;
  };
  const search = (): Search => {
    // (With a party's teammates there, first a place over none of them, a little higher, narrower or in the smaller font: Dec 30, the ninja's
    // words lay over two of them and their checks for the whole line.)
    const mates = visibleBoxes(MATE_SEL, e);
    let place: Place | null = null;
    if (mates.length) {
      off = soft.filter((b) => !mates.some((m) => m.left === b.left && m.top === b.top));
      room = MATES_ROOM;
      const over = (gap: number) => (figs = [...figures, ...mates.map((m) => ({ ...m, top: m.top + BUBBLE_DIP - gap }))]);
      // (In the smaller font wider, so it takes fewer rows (over a Kick too, on a sideways tablet), or narrower, then its rows snug too.)
      const squeezed = (): Place | null => {
        if (e.querySelector(".speech-sub")) return null;
        const most = Math.min(w * 2, bounds.right - bounds.left);
        const widths = [];
        for (let x = w; x <= most; x += 16) widths.push(x);
        for (let x = w - 16; x >= BUBBLE_MIN_W; x -= 16) widths.push(x);
        for (const snug of [false, true]) {
          const got = firstFit(widths, at(true, Math.max(w, most), snug).h, (x) => at(true, x, snug), choose);
          if (got) return { ...got.place, width: got.width, ...(small ? {} : { small: true }), ...(snug ? { snug } : {}) };
        }
        return null;
      };
      // (Right on their edge first: what finds no place there finds none with a gap either, so it isn't tried again. Then clear of them all
      // through its pop-in, else by MATE_GAP; the first place is the last resort, before his words lie over anyone.)
      over(0);
      const plain = fitted();
      const edge = plain ?? squeezed();
      if (plain) {
        over(BUBBLE_DIP);
        place = fitted();
      }
      if (edge && !place) {
        over(MATE_GAP);
        // (Its pop-in starts no lower than the gap it has: Jan 1, its last step lay 1 px over a teammate at 900 x 700.)
        const near = (plain && fitted()) ?? squeezed();
        place = near ? { ...near, dip: MATE_GAP } : { ...edge, dip: 0 };
      }
      (figs = figures), (off = soft), (room = undefined);
    }
    const clear = !mates.length || !!place;
    place ??= fitted();
    // (No room anywhere: a figure his head reaches into may be covered then, as the last way before the box's own place.)
    if (!place && figures.some((b) => hits(b, head))) {
      figs = figures.filter((b) => !hits(b, head));
      place = fitted();
      if (place) place = { ...place, loose: true };
    }
    if (place && !clear) place = { ...place, onMates: true };
    if (!place && you) {
      e.classList.toggle("fit1", ownSmall);
      place = offYourRow(e, you);
    }
    return { place, w, h };
  };
  const reads = [w, h, innerWidth, innerHeight, document.fonts?.status, head, hard, soft, visibleBoxes(MATE_SEL, e), figures, cap, bounds, others, across, ownSmall, away, you && [you, ...rowReads(e)]];
  const found = searchOnce(known, reads, search);
  e.classList.toggle("fit1", wasSmall);
  back();
  return found;
}
