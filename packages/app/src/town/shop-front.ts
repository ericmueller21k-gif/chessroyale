/**
 * The shop on Colosseum Row (Dec 2; Eric: "I don't even see the shop in the town ... You can literally just put it right here"): a
 * storefront in the row between the Battle Tower and Boingo's Funhouse. Its doors open the board keeper's room.
 *
 * Since Dec 12 (Eric: "make it the size of both of them combined ... something a little flashy ... something that sits outside the
 * door"): it takes two look-alikes' place in the row (rows.ts) and stands a little forward of it (street.ts, TOWN_FEEL.shopStep). A
 * look-alike's box in every other way the row cares about (its width closes the same gap, a flat roof), drawn as a shop: a sign board on
 * a false front over the eave ("SHOP" in the signs' own pixel capitals), a pilaster at each end, a string of bunting under the cornice
 * (pennants of four colors in turn), two floors of windows, a striped awning over two lit display windows (crates, a boss crate, a hat on
 * a pawn, coins) and the open double doors between them (a chessboard floor and the counter inside, a small "OPEN" card), and a
 * sidewalk sign ("NEW") by the door.
 *
 * Pixel scale and palette as the town's (37 px a square, town-kit.ts's keys, a few of its own below).
 */
import { crate, lantern, LANTERN_LIGHT, type LightSpot } from "./houses/kit.ts";
import type { LookSpec } from "./lookalike.ts";
import { glyphRows } from "./sign-font.ts";
import {
  awning, box, character, cornice, flatRoof, flowerBox, MAT, paletteOf, sideArt, SQ, WARM, windowAt, type Colourway, type Mat, type Piece, type TownBox,
} from "./town-kit.ts";

/** Its colors: an emerald body, gold trim, a red-and-cream awning, a slate roof. Its own keys:
 *  h H the inside's back wall (warm, its shade) · z Z the sign board (deep green, its edge) · 1 2 3 a boss crate (purple dark, mid,
 *  light) · 4 5 a hat (red, its band) · 6 the inside's dark (the floor's black squares, the counter's shadow). */
const SHOP_COLORS: Colourway = {
  name: "shop",
  wall: ["#1d5a45", "#2b7a5d", "#4b9a7a"],
  roof: ["#38465f", "#52637f", "#7488a6"],
  door: "#1a4636",
  awning: ["#d84545", "#fbf3e6"],
  extra: {
    g: "#f2c75a", G: "#b98a2e",
    h: "#f3d9a4", H: "#c99a5c",
    z: "#173f31", Z: "#0f2a20",
    1: "#4a2a6e", 2: "#7a4ab0", 3: "#a67ad8",
    4: "#c8343a", 5: "#2a2118",
    6: "#3a2a20",
  },
};
const MAT_SHOP: Mat = "siding";

/** The floors' heights (px): a tall shop floor, then two floors as the look-alikes' (lookalike.ts FLOOR). */
const GROUND = 52;
const FLOOR = 29;
const UPPER = 2;
/** The band under the cornice the bunting hangs in (Dec 12). */
const BUNT = 9;
/** The false front over the eave, the sign board on it. */
const CAP = 40;
/** The pilaster at each end (px), so its edges read as its own against its neighbors (Dec 12). */
const PIL = 5;
/** The bunting's pennants' colors, in turn: red, gold, white, sky blue. */
const PENNANTS = ["q", "y", "w", "j"] as const;

/** Letters of the signs' font painted `s` pixels a font pixel from (x, y), in `ink`, a `shade` one pixel down and right. */
function letters(text: string, x: number, y: number, s: number, ink: string, shade: string | null, out: Piece[]): void {
  let at = x;
  for (const ch of text) {
    const rows = glyphRows(ch);
    if (!rows) continue;
    const gw = rows[0]!.length;
    const lit = (i: number, j: number) => {
      const c = Math.floor(i / s), r = Math.floor(j / s);
      return r >= 0 && r < rows.length && c >= 0 && c < gw && rows[r]![c] === "#";
    };
    out.push(box(at, y, gw * s + 1, rows.length * s + 1, (i, j) => (lit(i, j) ? ink : shade && lit(i - 1, j - 1) ? shade : null), false));
    at += (gw + 1) * s;
  }
}
/** A word's width in the signs' font at `s` pixels a font pixel. */
const wordW = (text: string, s: number) => [...text].reduce((w, ch) => w + ((glyphRows(ch)?.[0]!.length ?? 3) + 1) * s, -s);

/** A gold coin, `r` its radius, its middle at (cx, cy). */
const coin = (cx: number, cy: number, r: number): Piece =>
  box(cx - r, cy - r, 2 * r + 1, 2 * r + 1, (i, j) => {
    const d = Math.hypot(i - r, j - r);
    if (d > r + 0.4) return null;
    if (d > r - 0.8) return "Y";
    return i + j < r * 1.4 ? "w" : Math.abs(i - r) < 1 && Math.abs(j - r) < r - 1.5 ? "Y" : "y";
  }, false);

/** A boss crate: purple, banded in gold, a gold clasp. */
const bossCrate = (x: number, y: number, w: number, h: number): Piece =>
  box(x, y, w, h, (i, j) => {
    if (i === 0 || j === 0 || i === w - 1 || j === h - 1) return "1";
    if (j === 3 || i === 2 || i === w - 3) return "y";
    if (Math.abs(i - (w - 1) / 2) <= 1 && j >= 3 && j <= 6) return j === 4 ? "Y" : "y";
    return j < 3 ? "3" : i < w / 2 ? "2" : "1";
  });

/** A white pawn wearing a red top hat: the cosmetics, shown on a piece. Its rows ('#' the pawn), lit from the left. */
const PAWN = [
  "....###....", "...#####...", "...#####...", "...#####...", "....###....", "..#######..", "....###....", "....###....",
  "...#####...", "...#####...", "..#######..", "..#######..", ".#########.", "###########", "###########",
] as const;
function pawnWithHat(cx: number, foot: number, out: Piece[]): void {
  const x0 = cx - 5, y0 = foot - PAWN.length;
  out.push(box(x0, y0, 11, PAWN.length, (i, j) => {
    const row = PAWN[j]!;
    if (row[i] !== "#") return null;
    const first = row.indexOf("#"), last = row.lastIndexOf("#");
    return i === last || (i === last - 1 && j > 11) ? "G" : i === first + 1 && j < 4 ? "I" : "w";
  }));
  // The hat over its head: a brim and a crown with a band.
  out.push(box(x0 + 1, y0 - 2, 9, 2, "5"));
  out.push(box(x0 + 3, y0 - 9, 5, 7, (i, j) => (j === 5 ? "5" : i === 0 ? "4" : i === 4 ? "Q" : "4")));
}

/** A sidewalk sign (an A-frame board on two legs) standing with its feet on `foot`, its middle at `cx`: "NEW" in gold on deep green. */
function sidewalkSign(cx: number, foot: number, out: Piece[]): void {
  const w = 18, bh = 13, legs = 4;
  const x0 = Math.round(cx - w / 2), y0 = foot - bh - legs;
  // The legs, splayed a pixel, under the board.
  out.push(box(x0 + 1, y0 + bh - 1, w - 2, legs + 1, (i, j) => (i === Math.floor(j / 3) || i === w - 3 - Math.floor(j / 3) ? "V" : null)));
  // The board: narrower at its top (an A-frame seen from the front), a gold frame, the word, a red stripe under it.
  out.push(box(x0, y0, w, bh, (i, j) => {
    const inset = j < 4 ? 1 : 0;
    if (i < inset || i >= w - inset) return null;
    if (i === inset || i === w - 1 - inset || j === 0 || j === bh - 1) return "Y";
    return j === bh - 3 ? "q" : "z";
  }));
  letters("NEW", Math.round(cx - wordW("NEW", 1) / 2), y0 + 3, 1, "y", null, out);
}

/** The shop's box for a row's slot `spec` (its width, depth and scale; its seed and height class aren't used: one design). */
export function shopFront(spec: LookSpec): TownBox {
  const W = Math.max(110, Math.round(spec.w));
  const key = `shop-${W}-${spec.depth}-${spec.px ?? ""}`;
  const pal = paletteOf(SHOP_COLORS);
  const eave = GROUND + FLOOR * UPPER + 6 + BUNT;
  const H = eave + CAP + 7;
  const F = H - 3;
  const top = F - eave;
  const P: Piece[] = [];
  const L: LightSpot[] = [];
  const wallFn = (_i: number, _j: number, x: number, y: number) => MAT[MAT_SHOP](x, y);
  const mid = W / 2;

  // The false front: shoulders a step lower than its middle, which holds the sign board.
  const SB = Math.min(W - 44, 96);
  const sh = Math.round(CAP * 0.45);
  P.push(box(0, top - CAP, W, CAP + 1, (i, j) => {
    const inMid = Math.abs(i + 0.5 - mid) <= SB / 2 + 4;
    if (!inMid && j < CAP - sh) return null;
    const edge = inMid ? j === 0 : j === CAP - sh;
    return edge ? "g" : MAT[MAT_SHOP](i, j + 200);
  }));
  // A cornice along each shoulder's top, a gold coin on each.
  const shoulder = (W - SB) / 2 - 4;
  P.push(box(0, top - sh, shoulder, 3, (_i, j) => (j < 2 ? "g" : "G"), false));
  P.push(box(W - shoulder, top - sh, shoulder, 3, (_i, j) => (j < 2 ? "g" : "G"), false));
  P.push(coin(Math.round(shoulder / 2), top - sh - 7, 4), coin(Math.round(W - shoulder / 2) - 1, top - sh - 7, 4));
  // The sign board: deep green in a gold frame, "SHOP" in gold capitals four pixels a font pixel.
  const bx = Math.round(mid - SB / 2), by = top - CAP + 5, bh = 31;
  P.push(box(bx, by, SB, bh, (i, j) => (i === 0 || j === 0 || i === SB - 1 || j === bh - 1 ? "Y" : i === 1 || j === 1 || i === SB - 2 || j === bh - 2 ? "y" : j > bh - 5 ? "Z" : "z")));
  const s = 4;
  letters("SHOP", Math.round(mid - wordW("SHOP", s) / 2), by + 5, s, "y", "Y", P);
  L.push({ x: bx + 2, y: by + 2, w: SB - 4, h: bh - 4, keys: "y", color: "#ffd77a", strength: 0.75 });

  // The body: every column of the picture.
  P.push(box(0, top, W, eave, wallFn));
  // A pilaster at each end, deep green with a gold capital and foot: its edges are its own.
  const gTop = F - GROUND;
  for (const px of [0, W - PIL]) {
    P.push(box(px, top + 5, PIL, F - 4 - top - 5, (i, j) => {
      if (j < 3 || j >= F - 4 - top - 5 - 2) return j === 0 ? "G" : "g";
      return i === 0 || i === PIL - 1 ? "Z" : i === 1 ? "b" : "a";
    }));
  }
  P.push(cornice(0, top, W));
  // The bunting under the cornice: a string sagging in swags from pilaster to pilaster, pennants of four colors in turn along it.
  const swags = W >= 130 ? 4 : 3;
  const span = (W - 2 * PIL) / swags;
  const by0 = top + 5;
  const sag = (i: number) => {
    const u = ((i - PIL) % span) / span;
    return Math.round(1 + 3 * Math.sin(Math.PI * u));
  };
  P.push(box(PIL, by0, W - 2 * PIL, BUNT, (i, j) => {
    const x = i + PIL;
    if (j === sag(x)) return "k";
    const n = Math.floor(i / 6), q = i % 6;
    if (q > 4) return null;
    const cy = sag(PIL + n * 6 + 2);
    const d = j - cy - 1;
    if (d < 0 || d > 4) return null;
    return Math.abs(q - 2) <= (4 - d) / 2 ? PENNANTS[n % PENNANTS.length]! : null;
  }, false));
  // A string course over the shop floor, and a plinth.
  P.push(box(0, gTop - 3, W, 3, (_i, j) => (j < 2 ? "g" : "G"), false));
  P.push(box(0, F - 4, W, 4, (i, j) => (j === 0 ? "X" : i % 11 === 0 ? "X" : "x"), false));

  // Upper floors: five windows a floor (three on a narrow one), flower boxes on the first.
  const ww = 14, wh = 17, cols = W >= 120 ? 5 : 3;
  const colX = (k: number) => Math.round(PIL + ((k + 0.5) * (W - 2 * PIL)) / cols - ww / 2);
  for (let f = 1; f <= UPPER; f++) {
    const fy = gTop - 3 - f * FLOOR + Math.round((FLOOR - wh) / 2) + 1;
    for (let k = 0; k < cols; k++) {
      windowAt(colX(k), fy, ww, wh, P, L, { arch: f === UPPER, cross: true });
      if (f === 1) flowerBox(colX(k) - 1, fy + wh + 4, ww + 2, P);
    }
  }

  // The shop floor: the awning between the pilasters, two display windows and the open doors between them.
  P.push(awning(PIL, gTop + 1, W - 2 * PIL, 8, true));
  const dw = 26, gap = 9;
  const wy = gTop + 14;
  const winH = F - 4 - wy;
  const winW = Math.floor((W - 2 * PIL - 6 - dw - 2 * gap) / 2);
  const dx = Math.round(mid - dw / 2);
  const winL = dx - gap - winW, winR = dx + dw + gap;
  // A display window: a gold frame, the warm room behind the glass, a shelf, a glint; a mullion down the middle of a wide one.
  const shelfY = Math.round(winH * 0.42);
  const mull = winW >= 34 ? Math.floor(winW / 2) - 1 : -9;
  const display = (x: number) => {
    P.push(box(x, wy, winW, winH, (i, j) => {
      if (i <= 1 || j <= 1 || i >= winW - 2 || j >= winH - 2) return i === 0 || j === 0 || i === winW - 1 || j === winH - 1 ? "G" : "g";
      if (i === mull || i === mull + 1) return i === mull ? "g" : "G";
      if (j === shelfY) return "v";
      if (j === shelfY + 1) return "V";
      if ((i - j === 4 || i - j === 5 || i - j === mull + 4) && j < shelfY) return "w";
      return j > winH - 6 ? "H" : "h";
    }));
    L.push({ x: x + 2, y: wy + 2, w: winW - 4, h: winH - 4, keys: "hH", color: WARM, strength: 0.95 });
  };
  display(winL);
  display(winR);
  // Each window's two panes' middles.
  const paneA = (x: number) => x + Math.round(mull > 0 ? mull / 2 + 1 : winW * 0.3);
  const paneB = (x: number) => x + Math.round(mull > 0 ? mull + 1 + (winW - mull - 2) / 2 : winW * 0.7);
  const fl = wy + winH - 3;
  const shelf = wy + shelfY;
  // Left window: a crate on the floor, coins on the shelf over it; a boss crate on the shelf (the sidewalk sign stands before its floor).
  P.push(crate(paneA(winL) - 5, fl - 10, 11, 10, "VvvG"));
  P.push(coin(paneA(winL) - 4, shelf - 4, 3), coin(paneA(winL) + 3, shelf - 4, 3), coin(paneA(winL), shelf - 8, 3));
  P.push(bossCrate(paneB(winL) - 5, shelf - 10, 11, 10));
  // Right window: a pawn in a top hat on its stand; a boss crate, a small crate on the shelf over it, coins beside.
  P.push(box(paneA(winR) - 6, fl - 2, 13, 2, (_i, j) => (j ? "V" : "v")));
  pawnWithHat(paneA(winR), fl - 2, P);
  P.push(bossCrate(paneB(winR) - 4, fl - 9, 9, 9));
  P.push(crate(paneB(winR) - 4, shelf - 7, 8, 7, "VvvG"));

  // The doorway: open double doors (their leaves folded back against the jambs), the lit room inside: its back wall, the counter, a
  // chessboard floor; a gold frame round it, an "OPEN" card hanging in it.
  const dTop = wy - 4, dH = F - 4 - dTop;
  P.push(box(dx, dTop, dw, dH, (i, j) => {
    if (i <= 1 || i >= dw - 2 || j <= 1) return i === 0 || i === dw - 1 || j === 0 ? "G" : "g";
    if (i <= 4 || i >= dw - 5) return i === 4 || i === dw - 5 ? "m" : "l";
    const floorTop = dH - 6;
    if (j >= floorTop) {
      const row = j - floorTop;
      return (Math.floor((i - 5) / 2) + Math.floor(row / 2)) % 2 ? "6" : "G";
    }
    if (j >= floorTop - 7) return j === floorTop - 7 ? "v" : j === floorTop - 1 ? "6" : "V";
    return j < 6 ? "H" : "h";
  }));
  L.push({ x: dx + 5, y: dTop + 2, w: dw - 10, h: dH - 2, keys: "hHG", color: WARM, strength: 1 });
  const cw = wordW("OPEN", 1) + 4;
  P.push(box(Math.round(mid - cw / 2), dTop + 5, cw, 9, (i, j) => (i === 0 || j === 0 || i === cw - 1 || j === 8 ? "G" : "w")));
  letters("OPEN", Math.round(mid - cw / 2) + 2, dTop + 7, 1, "q", null, P);
  // A brass lamp either side of the doors, lit at night.
  for (const lx of [dx - 8, dx + dw]) {
    P.push(lantern(lx, wy - 2, "k", "wy"));
    L.push({ x: lx + 2, y: wy, w: 4, h: 9, color: LANTERN_LIGHT, strength: 1, halo: 10 });
  }
  // A sidewalk sign by the door, as a shop puts out (Dec 12, Eric: "something that sits outside the door that's like what a shop would have").
  sidewalkSign(dx - 11, F, P);

  const front = character(key, W, H, pal, P);
  const D = Math.round(spec.depth * (spec.px ?? SQ));
  const rows = Array.from({ length: UPPER }, (_, f) => ({ y: eave - GROUND - 3 - (f + 1) * FLOOR + Math.round((FLOOR - wh) / 2) + 1, h: wh }));
  const plain = { mat: MAT_SHOP, rows: [], trim: [eave - GROUND - 3] };
  const left = sideArt(`${key}-L`, pal, plain, D, eave, true);
  const right = sideArt(`${key}-R`, pal, plain, D, eave, false);
  const rear = sideArt(`${key}-B`, pal, { mat: MAT_SHOP, rows, every: 30, trim: [eave - GROUND - 3] }, W, eave, false);
  return {
    id: key, front, lights: L, lot: { w: W / SQ, d: 3 }, inset: 0, depth: spec.depth, body: { x0: 0, x1: W }, left, right,
    roof: flatRoof(0, W, eave + 1), roofPal: pal, taper: 1, px: spec.px, rear,
  };
}
