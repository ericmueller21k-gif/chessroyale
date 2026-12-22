/**
 * How a chroma (core `CHROMAS`) dresses a champion: his cloth takes its color and his trim a partner's, so they all read apart and a red
 * sash never vanishes on red cloth. A palette change only (sprite.ts `looks`), in two colorings the player swaps between, whichever
 * side they play: primary, and secondary (darker). Skin, eyes, beards, weapons' sparks and the board's effects stay the champion's own.
 *
 * Nothing is shaded as a champion's file loads: a look is worked out when it's first drawn, once (test/lazy-art-paint.test.ts).
 *
 * Stained Glass alone has a cloth of several colors, in panes: stained-glass.ts lays them.
 *
 * Each color is shaded from one hex in OKLab (even steps of lightness to the eye); a color that turns muddy that way is hand-picked.
 */
import { CHROMAS, type ChampionColors, type ChromaId } from "@chessroyale/core";
import { lazyTable } from "./sprite.ts";

type Rgb = readonly [number, number, number];
/** A color in OKLab: lightness (0 to 1), green to red, blue to yellow. Distances in it match how different two colors look. */
export function oklab(hex: string): Rgb {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function toHex([L, A, B]: Rgb): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${rgb
    .map((v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Light to dark: the second is the color itself. */
export type Ramp = readonly [string, string, string, string];
/** A color shaded: lit, itself, and two shadows. `lit` and `deep` pull the light and the shadows toward another color. */
function ramp(hex: string, { lit = hex, deep = hex }: { lit?: string; deep?: string } = {}): Ramp {
  const at = (step: number, toward: string, k: number): string => {
    const [c, t] = [oklab(hex), oklab(toward)];
    const [L, A, B] = c.map((v, i) => v + (t[i]! - v) * k) as unknown as Rgb;
    const light = Math.max(0.1, Math.min(1, step < 0 ? L + step * (0.45 + 0.75 * L) : L + step));
    // (There's no room for much color near white, nor in a deep shadow: more than fits would turn harsh.)
    const room = light > 0.9 ? Math.max(0, (1 - light) / 0.1) : Math.min(1, light / c[0]!);
    return toHex([light, A * room, B * room]);
  };
  return [at(0.12, lit, 0.55), hex, at(-0.12, deep, 0.4), at(-0.24, deep, 0.4)];
}
/** The same color for the secondary coloring: darker, as colorful as it can stay. */
const darker = (hex: string, k = 0.62): string => {
  const [L, A, B] = oklab(hex);
  return toHex([L * k, A * Math.sqrt(k), B * Math.sqrt(k)]);
};

export interface ChromaPaint {
  cloth: Ramp;
  /** Bands, sashes, hems. */
  trim: Ramp;
  /** A cloak or a lining behind the cloth. */
  cloak: Ramp;
  /** Bandages and other pale cloth, where the usual gray would vanish on the color; null: the champion's own. */
  wraps: Ramp | null;
  /** Stained Glass: the cloth's panes again, for what only it cuts from glass (the God Queen's white panel); null in every other chroma. */
  glass: Ramp | null;
}
type Dress = (paint: ChromaPaint) => Readonly<Record<string, string>>;

/** What each chroma's trim is, and its cloth in each coloring. `[primary, secondary]`. */
interface Mix {
  trim: string | readonly [string, string];
  cloak?: string;
  cloth: readonly [Ramp, Ramp];
  wraps?: string;
  /** Stained Glass: the cloth in panes of these five, and the lines between them. `[primary, secondary]`. (`cloth` is for what has no panes.) */
  glass?: readonly [Glass, Glass];
}
interface Glass {
  panes: readonly Ramp[];
  lead: Ramp;
}
/** Emerald, amber (toward orange, or it's lost in the gold), amethyst, ruby, sapphire; and the same at night. */
const JEWELS = ["#0f9f5c", "#f2741a", "#8a3fd0", "#d01c3c", "#2158dc"] as const;
const NIGHT = ["#0a5637", "#a0430f", "#4a2180", "#7a1128", "#17338a"] as const;
const hexOf = Object.fromEntries(CHROMAS.map((c) => [c.id, c])) as Record<ChromaId, (typeof CHROMAS)[number]>;
const two = (id: ChromaId): string => hexOf[id].hex2!;
const MIXES: Readonly<Record<ChromaId, () => Mix>> = {
  red: () => ({ trim: "#f6e3b8", cloth: [ramp(hexOf.red.hex), ramp("#7e2028")] }),
  yellow: () => ({ trim: "#7a43c4", cloth: [["#ffe9a8", hexOf.yellow.hex, "#d8932c", "#a5611c"], ramp("#a8701a", { lit: "#f2c14e", deep: "#6b3410" })] }),
  sage: () => ({ trim: "#d2693c", cloth: [ramp(hexOf.sage.hex), ramp("#59623f")] }),
  opal: () => ({ trim: ["#ec9cc2", "#e58ab6"], cloak: two("opal"), cloth: [ramp(hexOf.opal.hex), ramp("#2f7f86")], wraps: "#fbeaf2" }),
  cobalt: () => ({ trim: "#ff9a2e", cloth: [ramp(hexOf.cobalt.hex), ramp("#1b3182")] }),
  midnight: () => ({ trim: "#bcd2ff", cloth: [["#5767a6", "#323f74", hexOf.midnight.hex, "#131a35"], ["#333c62", "#1c2340", "#12172b", "#0a0d1b"]] }),
  emerald: () => ({ trim: "#f7cf4d", cloth: [ramp(hexOf.emerald.hex), ramp("#0a5c36")] }),
  oceanic: () => ({ trim: two("oceanic"), cloth: [ramp(hexOf.oceanic.hex, { lit: two("oceanic") }), ramp("#0a5263", { lit: two("oceanic") })] }),
  pearl: () => ({ trim: ["#a583dc", two("pearl")], cloak: two("pearl"), cloth: [["#ffffff", hexOf.pearl.hex, two("pearl"), "#a898c8"], ["#a08799", "#6d5468", "#50394c", "#352533"]], wraps: "#c9b2ee" }),
  inferno: () => ({ trim: ["#ff8420", "#c22a14"], cloth: [["#ff8a2c", "#3d2325", hexOf.inferno.hex, "#140b0d"], ["#a62c14", "#231416", "#170c0e", "#0c0607"]] }),
  royal: () => ({ trim: ["#f5bd3e", "#a9812e"], cloak: "#b3162f", cloth: [["#8b4bd6", hexOf.royal.hex, "#42147a", "#2a0b54"], ["#472668", "#26123f", "#190b2b", "#0f061c"]], wraps: "#c2243c" }),
  "stained-glass": () => ({
    trim: ["#f6c548", "#b9c3d6"],
    cloak: "#4a1a5c",
    cloth: [ramp(JEWELS[4]), ramp(NIGHT[4])],
    glass: [
      { panes: JEWELS.map((c) => ramp(c)), lead: ["#fff0b8", "#ffd766", "#e6b13c", "#b98427"] },
      { panes: NIGHT.map((c) => ramp(c)), lead: ["#e6ecf6", "#b9c3d6", "#8f9ab0", "#69748a"] },
    ],
  }),
};

function paintOf(id: ChromaId, colors: ChampionColors): ChromaPaint {
  const mix = MIXES[id]();
  const second = colors === "secondary";
  const trim = typeof mix.trim === "string" ? (second ? darker(mix.trim, 0.86) : mix.trim) : mix.trim[second ? 1 : 0];
  const cloth = mix.cloth[second ? 1 : 0];
  const cloak = mix.cloak ? ramp(second ? darker(mix.cloak) : mix.cloak) : ramp(cloth[2]);
  const wraps = mix.wraps ? ramp(second ? darker(mix.wraps) : mix.wraps) : null;
  return { cloth, trim: ramp(trim), cloak, wraps, glass: mix.glass ? cloth : null };
}

/** A chroma's look's name in a champion's `looks`. */
export const chromaLook = (id: ChromaId, colors: ChampionColors): string => `${id}-${colors}`;

/**
 * One look. Stained Glass dresses him once more for each pane and for the lines, and keeps his cloth's keys from each under the pane's
 * number (stained-glass.ts).
 */
function lookOf(dress: Dress, id: ChromaId, colors: ChampionColors): Readonly<Record<string, string>> {
  const paint = paintOf(id, colors);
  const look = { ...dress(paint) };
  const glass = MIXES[id]().glass?.[colors === "secondary" ? 1 : 0];
  if (!glass) return look;
  const bare = dress({ ...paint, cloth: ["", "", "", ""], glass: ["", "", "", ""] });
  const cloth = Object.keys(bare).filter((k) => bare[k] === "");
  [...glass.panes, glass.lead].forEach((ramp, pane) => {
    const dressed = dress({ ...paint, cloth: ramp, glass: ramp });
    for (const k of cloth) look[`${k}${pane}`] = dressed[k]!;
  });
  return look;
}

/** Every chroma's two looks for a champion: `dress` says which of his palette's keys take which color (each worked out when first drawn). */
export const chromaLooks = (dress: Dress): Record<string, Readonly<Record<string, string>>> =>
  Object.fromEntries(CHROMAS.flatMap(({ id }) => (["primary", "secondary"] as const).map((colors) => [chromaLook(id, colors), lazyTable(() => lookOf(dress, id, colors))])));
