/**
 * The board keeper's boards (the town shop, Dec 12; Eric, Nov 28: "keep it just the color"): each a board's two square colors, its own
 * last-move color and its dots' color, and a frame just outside the squares, a soft blend of its own two colors (Eric, Dec 12; boardFrame), no motif. Seven rank boards (Gold … Transcendent: bought for coins once
 * you have ever reached that rank) and five basics. Shared by the app (the keeper's list, Settings' Board colors, the stylesheet's
 * colors, the room's swatches) and the server (selling them: accounts.ts `buyItem`). Each is a shop item in the "board" slot
 * (shop.ts `SHOP_ITEMS`, id `board-<id>`): owned in the inventory, the one on your board in `equipped`. Hex values: the mockup's
 * NOTE (stills/town-shop-mockup), checked there for contrast.
 */
import { CHRISTMAS_BOARD, RANKED_1V1, SHOP } from "./settings.ts";

export interface BoardSkin {
  /** Its id ("walnut"); its shop item is `board-<id>`. */
  id: string;
  name: string;
  /** A rank board: the rank tier you must have reached ("Gold"); null: a basic board. */
  rank: string | null;
  light: string;
  dark: string;
  /** The last move's tint over a square. */
  last: string;
  /** The dots and the picked square, "r, g, b" at 0.5 (the capture ring at 0.38, the hover at 0.3). */
  ink: string;
}

export const BOARD_SKINS: readonly BoardSkin[] = [
  { id: "gold-board", name: "Gold Board", rank: "Gold", light: "#f8ebc8", dark: "#dcab45", last: "rgba(40, 150, 100, 0.46)", ink: "74, 38, 4" },
  { id: "paragon-board", name: "Paragon Board", rank: "Paragon", light: "#eaf5e6", dark: "#62ad80", last: "rgba(255, 221, 0, 0.46)", ink: "11, 42, 25" },
  { id: "illustrious-board", name: "Illustrious Board", rank: "Illustrious", light: "#e7eefb", dark: "#7398de", last: "rgba(255, 205, 60, 0.5)", ink: "7, 22, 62" },
  { id: "sublime-board", name: "Sublime Board", rank: "Sublime", light: "#f4eafc", dark: "#a57fd9", last: "rgba(255, 214, 70, 0.5)", ink: "27, 11, 56" },
  { id: "radiant-board", name: "Radiant Board", rank: "Radiant", light: "#ffedc7", dark: "#e58a6a", last: "rgba(30, 185, 165, 0.5)", ink: "44, 4, 12" },
  { id: "pearlescent-board", name: "Pearlescent Board", rank: "Pearlescent", light: "#fdf9fc", dark: "#bdb5d8", last: "rgba(226, 84, 152, 0.5)", ink: "44, 36, 64" },
  { id: "transcendent-board", name: "Transcendent Board", rank: "Transcendent", light: "#e3e8ff", dark: "#7f84e2", last: "rgba(60, 230, 255, 0.64)", ink: "15, 8, 41" },
  { id: "walnut", name: "Walnut", rank: null, light: "#f0d9b5", dark: "#b58863", last: "rgba(155, 199, 0, 0.45)", ink: "20, 85, 30" },
  { id: "slate", name: "Slate", rank: null, light: "#dee3e6", dark: "#8ca2ad", last: "rgba(255, 214, 70, 0.5)", ink: "28, 42, 51" },
  { id: "lagoon", name: "Lagoon", rank: null, light: "#e6f4f1", dark: "#63ada6", last: "rgba(255, 221, 0, 0.46)", ink: "12, 58, 54" },
  { id: "blossom", name: "Blossom", rank: null, light: "#fdeeee", dark: "#e7a3b0", last: "rgba(80, 190, 150, 0.5)", ink: "74, 24, 38" },
  { id: "graphite", name: "Graphite", rank: null, light: "#dcdcdc", dark: "#8f949c", last: "rgba(255, 205, 60, 0.5)", ink: "22, 24, 29" },
];

/**
 * A crate board (Dec 19): a board that comes from a crate as a locker copy (its item `def`, slot "board", crates.ts), not from the board keeper.
 * Its colors as a board keeper's board's, and its own frame (`edge`): a picture drawn round the squares in the frame's place (styles.css
 * .hb-board::after's border-image), cut `slice` from each side, its sides repeated whole ("round"). Picked in the locker's Boards tab; it
 * trades as its copy does (core trades.ts).
 */
export interface CrateBoard extends Omit<BoardSkin, "rank"> {
  /** Its item in ITEM_DEFS ("christmas-board"). */
  def: string;
  /** Its frame: the picture, how far in from each side it's cut, and its width against a bought board's frame's (1: the same). */
  edge: {
    image: string;
    slice: number;
    scale: number;
    /** Its twinkle (Dec 19): two pictures with the frame's cut, laid over it and faded in and out (styles.css), or none: still. */
    twinkle?: readonly [string, string];
  };
}

/**
 * The Christmas Board's lights (Dec 19): classic bulbs, red, green, yellow, blue and warm white in turn, on a thin wire (its frame here, its
 * drawing in the app's Items.tsx). The band behind them is the palette's (CHRISTMAS_PALETTES).
 */
export const CHRISTMAS_LIGHTS = {
  bulbs: ["#ff3b30", "#3ee060", "#ffd23a", "#3aa0ff", "#fff4d6"],
  band: "#0a1d10",
  wire: "#5a7a5c",
  socket: "#16261a",
} as const;

/**
 * The Christmas Board's color pairs (Eric, Dec 19: "make the board a little softer, like a little lighter with the colors, just to see what that
 * would look like ... maybe just try something else with the green and red"), to compare; CHRISTMAS_BOARD.palette (settings.ts) picks one.
 * Each pair's light and dark squares are at least 1.8:1 apart in contrast, so a color-blind player still sees light and dark squares:
 *   A: Christmas red over deep holly green (1.88:1; black pieces 2.75:1 on the green), warm white dots and coordinates. The current one.
 *   B: the same, softer and lighter (2.08:1).
 *   C: snow over a muted green (3.04:1), its frame's band and the last move in red.
 *   D: sage over a deep cranberry (4.67:1; black pieces 2.8:1 on the cranberry).
 */
export const CHRISTMAS_PALETTES = {
  A: { light: "#e0483f", dark: "#1f5f36", last: "rgba(255, 214, 70, 0.5)", ink: "255, 244, 222", band: "#0a1d10" },
  B: { light: "#f2988e", dark: "#45835a", last: "rgba(255, 221, 80, 0.5)", ink: "255, 246, 230", band: "#12301c" },
  C: { light: "#f7f2e6", dark: "#6f9478", last: "rgba(206, 48, 48, 0.4)", ink: "26, 58, 36", band: "#7d1820" },
  D: { light: "#c3d1b0", dark: "#9b2a40", last: "rgba(255, 214, 70, 0.55)", ink: "52, 12, 24", band: "#2a0a12" },
} as const satisfies Record<string, { light: string; dark: string; last: string; ink: string; band: string }>;
export type ChristmasPalette = keyof typeof CHRISTMAS_PALETTES;

/** The Christmas Board's frame and its twinkle as SVG pictures, cut into corners and sides (`band` of each side of `size`). */
const LIGHTS = { band: 20, perSide: 15 } as const;
/** (A bulb's spot along a side, `i` of LIGHTS.perSide, in the picture's units.) */
const spot = (i: number) => LIGHTS.band + 12 + i * 24;
const lightsSize = LIGHTS.band * 2 + LIGHTS.perSide * 24;
/** (The wire, 4 in from the squares' side of the band.) */
const WIRE = LIGHTS.band - 4;
/** Every bulb: on which side ("t", "r", "b", "l", or a corner "tl" …), where, which way it points out of the board, and its color. */
function bulbSpots(): { side: string; x: number; y: number; turn: number; c: string }[] {
  const n = CHRISTMAS_LIGHTS.bulbs.length;
  const c = (i: number) => CHRISTMAS_LIGHTS.bulbs[((i % n) + n) % n]!;
  const size = lightsSize;
  const along = Array.from({ length: LIGHTS.perSide }, (_, i) => i);
  return [
    ...along.map((i) => ({ side: `t${i}`, x: spot(i), y: WIRE, turn: 0, c: c(i) })),
    ...along.map((i) => ({ side: `r${i}`, x: size - WIRE, y: spot(i), turn: 90, c: c(i + 1) })),
    ...along.map((i) => ({ side: `b${i}`, x: spot(i), y: size - WIRE, turn: 180, c: c(i + 2) })),
    ...along.map((i) => ({ side: `l${i}`, x: WIRE, y: spot(i), turn: -90, c: c(i + 3) })),
    { side: "tl", x: WIRE, y: WIRE, turn: -45, c: c(4) },
    { side: "tr", x: size - WIRE, y: WIRE, turn: 45, c: c(0) },
    { side: "br", x: size - WIRE, y: size - WIRE, turn: 135, c: c(1) },
    { side: "bl", x: WIRE, y: size - WIRE, turn: -135, c: c(2) },
  ];
}
const svgUrl = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${lightsSize}' height='${lightsSize}' viewBox='0 0 ${lightsSize} ${lightsSize}'>${body}</svg>`)}")`;
const socket = `<rect x='-2.2' y='-3.4' width='4.4' height='3.6' rx='.8' fill='${CHRISTMAS_LIGHTS.socket}'/>`;

/**
 * The Christmas Board's frame (Eric, Dec 19: "red and green, with possibly even tiny lights, like your typical tiny Christmas tree lights,
 * sort of like around it as like an edged border"; "if we can make it right, it'll be really cool"): a string of bulbs on a dark band, as an
 * SVG cut into corners and sides (`slice` 20). A side holds fifteen bulbs, the five colors in turn, and repeats whole round the board; a
 * corner holds one bulb turned outward. Each bulb stands from its socket on the wire near the squares and fills most of the band, so it reads
 * on a phone; on a small board the frame's sides are 1.4 times the usual width (`scale`; never past the usual 10 px), while its top and
 * bottom keep the usual room, where a line of text sits just above the board. All of it is outside the squares.
 */
function christmasLights(band: string): CrateBoard["edge"] {
  const size = lightsSize;
  const b = LIGHTS.band;
  // (A bulb pointing up from its socket on the wire, turned to point out of the board: its glow, its glass, a glint and the socket.)
  const bulb = ({ x, y, turn, c }: { x: number; y: number; turn: number; c: string }) =>
    `<g transform='translate(${x} ${y}) rotate(${turn})'><circle cy='-8' r='7' fill='${c}' opacity='.22'/>` +
    `<ellipse cy='-8.2' rx='4' ry='5.4' fill='${c}' stroke='#000' stroke-opacity='.35' stroke-width='.6'/>` +
    `<ellipse cx='-1.4' cy='-9.8' rx='1' ry='2' fill='#fff' opacity='.7'/>${socket}</g>`;
  const body =
    `<path fill='${band}' fill-rule='evenodd' d='M0 0H${size}V${size}H0Z M${b} ${b}V${size - b}H${size - b}V${b}Z'/>` +
    `<rect x='${WIRE}' y='${WIRE}' width='${size - 2 * WIRE}' height='${size - 2 * WIRE}' rx='2' fill='none' stroke='${CHRISTMAS_LIGHTS.wire}' stroke-width='1'/>` +
    bulbSpots().map(bulb).join("");
  return { image: svgUrl(body), slice: b, scale: 1.4, twinkle: [christmasTwinkle(band, ["l4", "t11"]), christmasTwinkle(band, ["r9", "b2"])] };
}

/**
 * The Christmas Board's twinkle (Eric, Dec 19: "occasionally turn on and off, or like ... how Christmas tree lights flicker randomly"): a
 * picture with the frame's exact cut, holding only a few of its bulbs drawn off (dark glass over the band, the glow covered). Two of them lie
 * over the frame (styles.css .hb-container::after and .hb::after), each fading in and out on its own uneven cycle, so a few bulbs dim
 * softly and come back at moments that never line up into a pattern. Only their opacity changes, on the compositor.
 */
function christmasTwinkle(band: string, off: readonly string[]): string {
  // (An off bulb's glass: its color, mostly dark.)
  const dim = (c: string) => mix(c, "#000000", 0.78);
  const body = bulbSpots()
    .filter((s) => off.includes(s.side))
    .map(
      ({ x, y, turn, c }) =>
        `<g transform='translate(${x} ${y}) rotate(${turn})'><circle cy='-8' r='7.4' fill='${band}'/>` +
        `<ellipse cy='-8.2' rx='4' ry='5.4' fill='${dim(c)}' stroke='#000' stroke-opacity='.35' stroke-width='.6'/>${socket}</g>`,
    )
    .join("");
  return svgUrl(body);
}

/** The Christmas Board as CHRISTMAS_BOARD.palette (settings.ts) picks it, or as `palette` (the stills comparing them). */
export function christmasBoard(palette: ChristmasPalette = CHRISTMAS_BOARD.palette): CrateBoard {
  const p = CHRISTMAS_PALETTES[palette];
  return { id: "christmas", def: "christmas-board", name: "Christmas Board", light: p.light, dark: p.dark, last: p.last, ink: p.ink, edge: christmasLights(p.band) };
}

/**
 * The crate boards (Dec 19): the Christmas Board, the Claus Crate's (CLAUS_CRATE_ODDS.board). Never sold by the board keeper (not in
 * BOARD_SKINS). Its colors are CHRISTMAS_PALETTES' pick.
 */
export const CRATE_BOARDS: readonly CrateBoard[] = [christmasBoard()];
/** The crate board an item is ("christmas-board" → the Christmas Board), or undefined. */
export const crateBoardOf = (def: string | null | undefined): CrateBoard | undefined => (def ? CRATE_BOARDS.find((b) => b.def === def) : undefined);

/** A board's shop item id ("board-walnut"). */
export const boardItemId = (id: string): string => `board-${id}`;
/** The board a shop item id is ("board-walnut" → Walnut), or undefined. */
export const boardOfItem = (itemId: string): BoardSkin | undefined => (itemId.startsWith("board-") ? BOARD_SKINS.find((b) => boardItemId(b.id) === itemId) : undefined);
export const boardSkin = (id: string): BoardSkin | undefined => BOARD_SKINS.find((b) => b.id === id);

/** A board's price in coins (`SHOP.boards`; `SHOP_FREE` never makes it free). */
export const boardPrice = (b: BoardSkin): number => (b.rank ? SHOP.boards.rank : SHOP.boards.basic);

/** Every rank tier from the lowest up, as the ladder has them (Wood … Radiant, then Pearlescent, Transcendent). */
const TIER_ORDER: readonly string[] = [...RANKED_1V1.tiers.map((t) => t.name), ...RANKED_1V1.topTiers.map((t) => t.name)];
/**
 * Whether a player whose best rank ever is the tier `peak` ("Sublime"; null: never ranked) may buy board `b`: a basic board always; a
 * rank board once that best is its rank or higher (Eric, Nov 28: once you have ever reached it, still for coins).
 */
export function canBuyBoard(b: BoardSkin, peak: string | null): boolean {
  if (!b.rank) return true;
  const need = TIER_ORDER.indexOf(b.rank);
  const have = peak ? TIER_ORDER.indexOf(peak) : -1;
  return need >= 0 && have >= need;
}
/** The line under a rank board not reached yet: "Reach Illustrious to buy". */
export const reachLine = (b: BoardSkin): string => `Reach ${b.rank} to buy`;

/** "#rrggbb" → its relative luminance (WCAG). */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
/** "#rrggbb" a share `t` of the way from `a` to `b`. */
function mix(a: string, b: string, t: number): string {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  const ch = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}
/**
 * A board's frame (Eric, Dec 12, his option C): a soft blend of its two colors going around it, its dark color at the corners and a
 * mix of 70% light, 30% dark at the middle of each side. Drawn just outside the squares (styles.css .hb-board::after) and round the
 * keeper's list's swatches.
 */
export const boardFrame = (b: Pick<BoardSkin, "light" | "dark">): string => {
  const m = mix(b.light, b.dark, 0.3);
  return `conic-gradient(from 45deg, ${b.dark}, ${m}, ${b.dark}, ${m}, ${b.dark})`;
};

/**
 * The stylesheet's variables for a board (styles.css "Board colors": what every board colors itself from). The coordinates on a dark
 * square are white where white reads on it (2:1 or more), its ink where it doesn't (a pale dark square: Gold, Pearlescent, Blossom). Its
 * frame: a crate board's own picture (`edge`), else the blend of its two colors (boardFrame); set with its cut and repeat every time, so a
 * board's frame never takes another's from the page around it.
 */
export function boardVars(b: Omit<BoardSkin, "rank"> & { edge?: CrateBoard["edge"] }): Readonly<Record<string, string>> {
  const white = (1.05 / (luminance(b.dark) + 0.05)) >= 2;
  return {
    "--sq-light": b.light,
    "--sq-dark": b.dark,
    "--sq-last": b.last,
    "--sq-select": `rgba(${b.ink}, 0.5)`,
    "--sq-dot": `rgba(${b.ink}, 0.5)`,
    "--sq-ring": `rgba(${b.ink}, 0.38)`,
    "--sq-hover": `rgba(${b.ink}, 0.3)`,
    "--sq-coord-on-dark": white ? "rgba(255, 255, 255, 0.92)" : `rgba(${b.ink}, 0.9)`,
    "--sq-coord-on-light": `rgba(${b.ink}, 0.8)`,
    "--sq-edge": b.edge ? b.edge.image : boardFrame(b),
    "--sq-edge-slice": String(b.edge ? b.edge.slice : 1),
    "--sq-edge-repeat": b.edge ? "round" : "stretch",
    "--sq-edge-scale": String(b.edge ? b.edge.scale : 1),
    // (The twinkle's two pictures and whether they show: CHRISTMAS_BOARD.twinkle, settings.ts.)
    "--sq-twinkle": b.edge?.twinkle && CHRISTMAS_BOARD.twinkle ? "block" : "none",
    "--sq-twinkle-a": b.edge?.twinkle?.[0] ?? "none",
    "--sq-twinkle-b": b.edge?.twinkle?.[1] ?? "none",
  };
}
