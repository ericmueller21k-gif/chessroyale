/**
 * The board keeper's boards (the town shop, Dec 12; Eric, Nov 28: "keep it just the color"): each a board's two square colors, its own
 * last-move color and its dots' color, and a frame just outside the squares, a soft blend of its own two colors (Eric, Dec 12; boardFrame), no motif. Seven rank boards (Gold … Transcendent: bought for coins once
 * you have ever reached that rank) and five basics. Shared by the app (the keeper's list, Settings' Board colors, the stylesheet's
 * colors, the room's swatches) and the server (selling them: accounts.ts `buyItem`). Each is a shop item in the "board" slot
 * (shop.ts `SHOP_ITEMS`, id `board-<id>`): owned in the inventory, the one on your board in `equipped`. Hex values: the mockup's
 * NOTE (stills/town-shop-mockup), checked there for contrast.
 */
import { RANKED_1V1, SHOP } from "./settings.ts";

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
export const boardFrame = (b: BoardSkin): string => {
  const m = mix(b.light, b.dark, 0.3);
  return `conic-gradient(from 45deg, ${b.dark}, ${m}, ${b.dark}, ${m}, ${b.dark})`;
};

/**
 * The stylesheet's variables for a board (styles.css "Board colors": what every board colors itself from). The coordinates on a dark
 * square are white where white reads on it (2:1 or more), its ink where it doesn't (a pale dark square: Gold, Pearlescent, Blossom).
 */
export function boardVars(b: BoardSkin): Readonly<Record<string, string>> {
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
    "--sq-edge": boardFrame(b),
  };
}
