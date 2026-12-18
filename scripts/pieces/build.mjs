// HunChess's own chess pieces: one source for every piece file the game draws (Dec 1, 2026; docs/decisions/2026-12-01-own-pieces.md).
//
//   node scripts/pieces/build.mjs          writes packages/app/src/board/pieces/{hunchess,alfil,zebra}/*.svg
//                                          and packages/app/src/autochess/pieceShapes.ts
//
// Every piece is drawn here, for HunChess, on the 45 x 45 box the board has always used (the same box, weight and footing
// as the set it replaced, so nothing on any board moves): Staunton shapes, our own lines. A piece is a list of parts, each
// a path (or a circle) and a role; the role picks its paint per color:
//   body   the piece's fill, its outline              (white: #fff / #000; black: #000 / #000)
//   line   a detail line in the detail color          (white: #000; black: #ececec, the light gray the game draws)
//   dot    a filled detail, no outline               (an eye, a nostril)
//   inner  the piece's fill, outlined in the detail color
//   ivory  a light fill (white's fill; black's detail color), the outline (a tusk)
// A part marked `darkOnly` is drawn on the black (and dark gold) pieces only.
// Symmetric outlines are written as their right half (top center down to bottom center) and mirrored about x 22.5.

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

// ---- Mirroring a right half into a whole outline.
const fmt = (n) => String(Math.round(n * 100) / 100);
const mx = (x) => 45 - x;
/** `segs`: the right half as [["M", x, y], ["L", x, y] | ["C", x1, y1, x2, y2, x, y] | ["A", rx, ry, rot, large, sweep, x, y], ...]. */
function sym(segs) {
  const [m, ...rest] = segs;
  const pts = [[m[1], m[2]]];
  for (const s of rest) pts.push([s[s.length - 2], s[s.length - 1]]);
  let d = `M ${fmt(m[1])},${fmt(m[2])}`;
  for (const s of rest) d += seg(s);
  // The left half: the same segments backwards, mirrored.
  for (let i = rest.length - 1; i >= 0; i--) {
    const s = rest[i];
    const [px, py] = pts[i];
    if (s[0] === "L") d += ` L ${fmt(mx(px))},${fmt(py)}`;
    else if (s[0] === "C") d += ` C ${fmt(mx(s[3]))},${fmt(s[4])} ${fmt(mx(s[1]))},${fmt(s[2])} ${fmt(mx(px))},${fmt(py)}`;
    else if (s[0] === "A") d += ` A ${fmt(s[1])},${fmt(s[2])} ${fmt(-s[3])} ${s[4]} ${s[5]} ${fmt(mx(px))},${fmt(py)}`;
  }
  return d + " Z";
}
function seg(s) {
  if (s[0] === "L") return ` L ${fmt(s[1])},${fmt(s[2])}`;
  if (s[0] === "C") return ` C ${fmt(s[1])},${fmt(s[2])} ${fmt(s[3])},${fmt(s[4])} ${fmt(s[5])},${fmt(s[6])}`;
  if (s[0] === "A") return ` A ${fmt(s[1])},${fmt(s[2])} ${fmt(s[3])} ${s[4]} ${s[5]} ${fmt(s[6])},${fmt(s[7])}`;
  throw new Error(`segment ${s[0]}`);
}
const body = (d) => ({ role: "body", d });
const line = (d, sw = 1.2) => ({ role: "line", d, sw });
const dot = (d) => ({ role: "dot", d });
const circle = (cx, cy, r, role = "body") => ({ role, cx, cy, r });

// ---- The shared footing: a two-step round plinth (a foot and a ring above it), the same on every piece but the pawn.
const FOOT = sym([["M", 22.5, 35.6], ["L", 33.6, 35.6], ["C", 34.5, 35.6, 35.1, 36.0, 35.4, 36.7], ["L", 36.1, 38.3], ["C", 36.4, 39.1, 36.0, 39.6, 35.1, 39.6], ["L", 22.5, 39.6]]);
const RING = sym([["M", 22.5, 32.8], ["L", 31.0, 32.8], ["C", 31.8, 32.8, 32.3, 33.2, 32.5, 33.9], ["L", 33.0, 35.6], ["L", 22.5, 35.6]]);
const FOOTING = [body(FOOT), body(RING)];
/** The footing's steps as lines, drawn last (over what stands on it), so a black piece's steps read. */
const STEPS = [line("M 11.6,35.6 L 33.4,35.6", 1), line("M 14.6,32.8 L 30.4,32.8", 1)];
/** A collar: a flat round disc, `w` half wide, from y `top` to `bot`. */
const collar = (w, top, bot) => sym([["M", 22.5, top], ["L", 22.5 + w - 1, top], ["C", 22.5 + w + 0.4, top, 22.5 + w + 0.4, bot, 22.5 + w - 1, bot], ["L", 22.5, bot]]);

// ---- The pawn. Its head (center 22.5, 13, radius 4), neck, collar and foot are where every hat, scarf and ride expects them
// (Items.tsx's anchors: head top y 20, center 29, radius 9, neck 34.2 on the 100 square; the town's tags at y 9 and its foot at 39.5).
// Items.tsx and town/render.ts carry this outline as PAWN_PATH: change them with it.
export const PAWN = sym([
  ["M", 22.5, 9],
  ["A", 4, 4, 0, 0, 1, 25.7, 15.4],
  ["C", 27.8, 16.4, 29.1, 18.4, 29.1, 20.6],
  ["C", 29.1, 22.8, 28.0, 24.6, 26.5, 25.7],
  ["C", 29.6, 27.2, 32.6, 31.0, 33.0, 36.0],
  ["L", 33.8, 36.5],
  ["C", 34.3, 36.8, 34.4, 37.2, 34.4, 37.7],
  ["L", 34.4, 38.9],
  ["C", 34.4, 39.3, 34.1, 39.5, 33.7, 39.5],
  ["L", 22.5, 39.5],
]);
const pawn = [body(PAWN), line("M 11.8,36.4 L 33.2,36.4", 1)];

// ---- The bishop: a slim mitre with its slanted cut, a ball on top, on a collar and a waisted stem.
const BISHOP_BASE = [
  ...FOOTING,
  body(sym([["M", 22.5, 26.6], ["L", 26.2, 26.6], ["C", 26.3, 29.0, 27.8, 31.4, 30.0, 32.8], ["L", 22.5, 32.8]])),
  body(collar(6.6, 24.4, 26.8)),
];
const MITRE = sym([["M", 22.5, 9.6], ["C", 28.2, 11.8, 32.0, 16.4, 31.0, 20.6], ["C", 30.6, 22.6, 29.2, 24.0, 27.6, 24.4], ["L", 22.5, 24.4]]);
const bishop = [...BISHOP_BASE, body(MITRE), circle(22.5, 7.5, 2.3), line("M 28.2,14.2 L 22.9,18.7", 1.5)];

// ---- The rook: a waisted tower under a flared parapet with three merlons.
const PARAPET = sym([
  ["M", 22.5, 8.4],
  ["L", 25.3, 8.4],
  ["L", 25.3, 11.6],
  ["L", 28.6, 11.6],
  ["L", 28.6, 8.4],
  ["L", 33.6, 8.4],
  ["L", 33.6, 14.4],
  ["C", 33.6, 15.4, 32.6, 16.4, 31.2, 16.6],
  ["L", 22.5, 16.6],
]);
const TOWER = sym([["M", 22.5, 16.6], ["L", 31.0, 16.6], ["C", 29.8, 21.0, 29.6, 27.0, 31.4, 32.8], ["L", 22.5, 32.8]]);
const rook = [...FOOTING, body(TOWER), body(PARAPET), line("M 12.2,14.0 L 32.8,14.0"), line("M 15.2,19.4 L 29.8,19.4")];

// ---- The queen and king: the standard Staunton crowns over a broad banded skirt (the queen's crown and skirt one outline,
// so its points run straight into its body; the king's lobes one outline, no rim inside: Eric, Dec 1, on sheet 2) (Eric, Dec 1: "it should be more like the
// other queen ... and the king, same thing"), in our own lines: our bands' spacing, the balls' sizes, the king's solid cross.
const QUEEN = sym([
  ["M", 22.5, 10.4],
  ["L", 25.6, 22.6],
  ["L", 30.4, 11.6],
  ["L", 31.4, 23.0],
  ["L", 37.9, 14.4],
  ["L", 35.6, 25.6],
  ["C", 35.8, 27.6, 34.2, 28.6, 33.2, 30.0],
  ["C", 32.5, 31.2, 32.7, 32.4, 33.5, 33.4],
  ["C", 34.5, 34.6, 34.4, 36.0, 33.6, 36.6],
  ["C", 34.6, 37.5, 34.2, 38.6, 33.2, 38.9],
  ["C", 30.2, 39.4, 26.4, 39.6, 22.5, 39.6],
]);
const queen = [
  body(QUEEN),
  circle(6.4, 12.4, 2.1),
  circle(14.1, 9.4, 2.1),
  circle(22.5, 8.3, 2.3),
  circle(30.9, 9.4, 2.1),
  circle(38.6, 12.4, 2.1),
  line("M 12.0,28.6 C 18.0,27.4 27.0,27.4 33.0,28.6"),
  line("M 12.4,32.4 L 32.6,32.4"),
  line("M 11.8,36.4 C 18.4,37.4 26.6,37.4 33.2,36.4"),
];

const CROSS = sym([["M", 22.5, 5.6], ["L", 23.7, 5.6], ["L", 24.0, 7.5], ["L", 26.0, 7.3], ["L", 26.0, 9.5], ["L", 24.0, 9.3], ["L", 23.7, 12.6], ["L", 22.5, 12.6]]);
const KING_BULB = sym([["M", 22.5, 12.4], ["C", 24.6, 12.4, 26.0, 14.2, 25.6, 16.4], ["C", 25.2, 18.8, 23.7, 21.8, 22.5, 24.6]]);
const KING_BODY = sym([
  ["M", 22.5, 24.2],
  ["C", 24.6, 17.8, 30.4, 15.2, 34.6, 17.0],
  ["C", 38.8, 19.0, 39.0, 24.6, 35.6, 27.6],
  ["C", 34.6, 28.6, 33.4, 29.4, 32.7, 29.8],
  ["L", 32.7, 36.4],
  ["C", 33.6, 37.1, 33.4, 38.3, 32.4, 38.7],
  ["C", 29.2, 39.5, 25.8, 39.7, 22.5, 39.7],
]);
const king = [
  body(KING_BODY),
  body(KING_BULB),
  body(CROSS),
  line("M 22.5,24.4 L 22.5,28.2"),
  // (The black king only: a light rim inside the top of each lobe, so its lobes read on black. The white king's top is one
  // outline: Eric, Dec 1, "I just wanted you to get rid of it on the white king".)
  { ...line("M 24.2,23.2 C 26.2,19.2 30.4,17.6 33.8,18.8 C 36.8,20.0 37.2,23.8 35.0,26.4 M 20.8,23.2 C 18.8,19.2 14.6,17.6 11.2,18.8 C 8.2,20.0 7.8,23.8 10.0,26.4", 1), darkOnly: true },
  line("M 12.4,30.0 C 18.0,28.4 27.0,28.4 32.6,30.0"),
  line("M 12.4,33.2 C 18.0,32.2 27.0,32.2 32.6,33.2"),
  line("M 12.4,36.2 C 18.0,37.4 27.0,37.4 32.6,36.2"),
];

// ---- The knight: a horse's head and neck, facing left, on the footing (its own lines: ears, brow, muzzle, mane).
const HORSE =
  "M 31.8,32.8 C 34.4,27.0 34.6,19.6 31.2,13.4 C 30.2,11.6 29.2,10.4 28.6,9.8 L 29.0,6.2 L 26.6,8.4 L 25.0,5.6 L 22.8,8.6 " +
  "C 18.2,8.8 13.4,11.0 10.9,15.4 C 9.3,18.2 7.4,20.8 6.3,23.4 C 5.3,25.8 6.8,28.2 9.4,28.0 C 11.0,27.9 11.9,27.0 13.2,26.5 " +
  "C 15.0,25.8 16.6,24.8 18.0,23.4 C 18.8,26.8 16.6,30.0 13.8,32.8 Z";
const knight = [
  ...FOOTING,
  body(HORSE),
  dot("M 17.4,13.0 C 16.2,13.0 15.2,14.0 15.0,15.1 C 16.3,15.4 17.7,14.7 18.1,13.5 Z"),
  dot("M 9.6,23.4 C 8.9,23.4 8.5,24.1 8.7,24.8 C 9.4,24.9 10.1,24.4 10.1,23.8 Z"),
  line("M 28.8,12.6 C 31.4,17.0 32.0,23.4 30.2,30.8"),
  line("M 13.2,26.5 C 11.8,25.6 10.4,25.5 8.8,26.1", 0.9),
];

// ---- Alfil's elephant (a bishop that's an elephant: piece.bishop.elephant): the bishop's footing, stem and collar, and the
// elephant's (a mammoth's) head in profile, drawn for HunChess (Oct 17; design A, Eric's pick).
const elephant = [
  ...BISHOP_BASE,
  body(
    "M 30.5,27 C 33.5,23 34.5,17 33,12 C 31.5,7 27.5,4.4 23,4.4 C 18,4.4 14.2,7.5 12.6,12.4 C 11.4,16 9.6,19.6 8,23.2 C 6.6,26.4 5.6,28.6 5.8,31 " +
      "C 6,33.4 8,34.6 10.2,34.2 C 12.4,33.8 13.6,32 13.2,30.2 C 13,29.2 12,29 11.6,29.8 C 11.3,30.6 10.8,31 10.2,30.8 C 9.4,30.4 9.4,29.4 9.8,28.4 " +
      "C 10.4,26.4 11.6,24.6 13.2,23 C 14,21.6 14.8,20.6 15.6,19.8 C 16.6,20.6 17.4,21.6 17.6,23 C 17.8,24.4 17.6,25.6 17.8,27 z",
  ),
  { role: "inner", d: "M 21,10 C 25,7.8 30.4,9.6 30.8,14.6 C 31.2,19.4 28.2,22.6 25,22.4 C 23.6,22.3 22.8,23.2 22.6,24.6 C 21.2,23.6 20.4,21.6 20.8,19.4 C 21.2,17.6 22.6,16.4 22.4,14.6 C 22.2,12.8 20.8,11.6 21,10 z" },
  dot("M 17.2 14.9 A 0.75 1.05 0 1 1 15.7,14.9 A 0.75 1.05 0 1 1 17.2 14.9 z"),
  line("M 8.4,25.7 C 9.2,26.1 10.1,26.2 10.9,25.9 M 7.3,28.5 C 7.8,28.85 8.4,28.95 8.9,28.8", 0.8),
  { role: "ivory", d: "M 16.2,20.6 C 15,24.6 10.2,26.4 4.2,22 C 9.6,23.8 13.2,22.2 14.6,19.4 z" },
];

// ---- Paints.
const WHITE = { fill: "#ffffff", outline: "#000000", detail: "#000000", ivory: "#ffffff", light: true };
const BLACK = { fill: "#000000", outline: "#000000", detail: "#ececec", ivory: "#ececec" };
// Don Dough's gold pieces (Gold Plate): the same drawings in gold. White's bright gold with a dark brown outline, black's antique gold.
const GOLD_STOPS = {
  l: ["#fff6c4", "#f6cf55", "#d99a1c", "#a8700e"],
  d: ["#f2c14e", "#b8801a", "#7a4c08", "#4a2c02"],
};
const GOLD_WHITE = { fill: "url(#gold)", outline: "#4a2e06", detail: "#4a2e06", ivory: "#fff6c4", light: true };
const GOLD_BLACK = { fill: "url(#gold)", outline: "#000000", detail: "#fff2b0", ivory: "#fff2b0" };

function paint(part, p) {
  switch (part.role) {
    case "body":
      return { fill: p.fill, stroke: p.outline, sw: 1.5 };
    case "line":
      return { fill: "none", stroke: p.detail, sw: part.sw ?? 1.2 };
    case "dot":
      return { fill: p.detail, stroke: "none", sw: 1 };
    case "inner":
      return { fill: p.fill, stroke: p.detail, sw: 1.5 };
    case "ivory":
      return { fill: p.ivory, stroke: p.outline, sw: 1.5 };
  }
  throw new Error(part.role);
}

function svg(parts, p, stops) {
  const defs = stops
    ? `<defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">${stops.map((c, i) => `<stop offset="${[0, 0.35, 0.7, 1][i]}" stop-color="${c}"/>`).join("")}</linearGradient></defs>\n`
    : "";
  const els = parts.filter((part) => !(part.darkOnly && p.light)).map((part) => {
    const { fill, stroke, sw } = paint(part, p);
    const st = stroke === "none" ? `stroke="none"` : `stroke="${stroke}" stroke-width="${sw}"`;
    return part.d ? `  <path d="${part.d}" fill="${fill}" ${st}/>` : `  <circle cx="${part.cx}" cy="${part.cy}" r="${part.r}" fill="${fill}" ${st}/>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="45" height="45" viewBox="0 0 45 45">\n${defs}` +
    `<g stroke-linecap="round" stroke-linejoin="round">\n${els.join("\n")}\n</g>\n</svg>\n`
  );
}

export const SET = { p: pawn, n: [...knight, ...STEPS], b: [...bishop, ...STEPS], r: [...rook, ...STEPS], q: queen, k: king };

const PIECES = "packages/app/src/board/pieces";

/** Every file this writes, by its path from the repo's root, with its text (packages/app/test/pieces.test.ts holds the files to it). */
export function pieceFiles() {
  const files = {};
  const write = (rel, text) => (files[`${PIECES}/${rel}`] = text);
  for (const [k, parts] of Object.entries(SET)) {
    write(`hunchess/w${k}.svg`, svg(parts, WHITE));
    write(`hunchess/b${k}.svg`, svg(parts, BLACK));
  }
  write("alfil/elephant-white.svg", svg([...elephant, ...STEPS], WHITE));
  write("alfil/elephant-black.svg", svg([...elephant, ...STEPS], BLACK));
  for (const k of ["q", "r", "b", "n"]) {
    write(`zebra/gold-${k}l.svg`, svg(SET[k], GOLD_WHITE, GOLD_STOPS.l));
    write(`zebra/gold-${k}d.svg`, svg(SET[k], GOLD_BLACK, GOLD_STOPS.d));
  }
  // The autochess stars' outline: the pieces a star can be on (rook, knight, bishop, queen), their shapes with the paint resolved.
  const rows = [];
  for (const k of ["r", "b", "n", "q"])
    for (const [c, p] of [
      ["w", WHITE],
      ["b", BLACK],
    ]) {
      const shapes = SET[k].filter((part) => !(part.darkOnly && p.light)).map((part) => {
        const { fill, stroke, sw } = paint(part, p);
        const geo = part.d ? { d: part.d } : { cx: part.cx, cy: part.cy, r: part.r };
        return `    ${JSON.stringify({ ...geo, fill, stroke, sw, cap: "round", join: "round" })},`;
      });
      rows.push(`  ${k}${c}: [\n${shapes.join("\n")}\n  ],`);
    }
  files["packages/app/src/autochess/pieceShapes.ts"] = `/**
 * The board's own piece art (HunChess's set, board/pieces/hunchess/*.svg), as its shapes with the paint resolved: the screen draws a starred piece's outline from them (a
 * copy of the piece's shape, stroked wider). Written by scripts/pieces/build.mjs with the SVG files; the pieces a star can be on only (rook, knight, bishop, queen). The pawn
 * and king are not starred.
 */
export interface PieceShape {
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
  tf?: string;
  fill: string;
  stroke: string;
  sw: number;
  cap: string;
  join: string;
  /** fill-rule: evenodd */
  eo?: 1;
}

export const PIECE_SHAPES: Record<string, PieceShape[]> = {
${rows.join("\n")}
};
`;
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [rel, text] of Object.entries(pieceFiles())) {
    const f = join(ROOT, rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
  console.log("pieces written");
}
