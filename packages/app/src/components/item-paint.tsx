import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";
import { itemColor, mulberry32, purityLook, type PurityFinish } from "@chessroyale/core";
import { blotchPath, dotsPath, glintPath, type Box } from "./blotches.ts";

export type { Box } from "./blotches.ts";

/**
 * The paint every drawn crate item uses (moved out of Items.tsx on Oct 31, word for word, so the rides' drawings in
 * `rides/` can use it too): an item's color (a gradient for the sheen colors), what its purity draws (core's `purityLook`: the shine,
 * the sparkle, the blemish's blotches, the dark shade or the dots; blotches.ts), the outlines (`LINE`, `lw`) and `Region`, a painted
 * part, which lays them on. Items.tsx (the items, the
 * avatar) and the rides import it; nothing here knows any item. The rides' measured cells for the town (town/ride-cells.ts) are
 * read with this file's lines, so a change here asks for `npx tsx scripts/measure-rides.ts` (a test says so).
 */

export interface Finish {
  color: string;
  /** Two-color items (a present's ribbon). */
  color2?: string | null;
  blemish: number;
  seed: number;
  /** Dev only (the purity sheet): the blemishes switch for this item, in place of PURITY_LOOK's. */
  blemishes?: boolean;
}

let uid = 0;
const useUid = () => {
  const r = useRef<string>("");
  if (!r.current) r.current = `it${++uid}`;
  return r.current;
};

/** A color mixed toward black (amount 0-1). */
export function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * (1 - amount));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
/** A color mixed toward white (amount 0-1). */
export function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * amount);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** Whether a color is light (so lines on it should be darker, not lighter). */
export const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6;
};

/** The paint for one item: its fill (a gradient for the sheen colors), blotch color and the clip id. */
export interface Paint {
  id: string;
  fill: string;
  blotch: string;
  hex: string;
  defs: ComponentChildren;
  finish: Finish;
  /** Fills that go from the color to a bright tip (the crown's flames). */
  flameFill: string;
  /** The item's own box (where it's drawn), so the shine rolls across the item itself. */
  box: [number, number, number, number];
  /** What its purity draws (core's `purityLook`), and the share its blotches cover. */
  look: { finish: PurityFinish; cover: number };
}

/** An item's paint, its shine rolling across `box` (where it's drawn, in the pawn's square's units). */
export function usePaint(finish: Finish, box: Box): Paint {
  const id = useUid();
  const c = itemColor(finish.color);
  const look = purityLook(finish.blemish, finish.blemishes);
  const sheen = c.hex2;
  // (A boss ride's exclusive banded color (Dec 5 mockup: Rainbow and the third's candidates): one gradient laid across the item's whole
  // box, so the bands run on across its parts; drawn once, nothing moves.)
  const bands = c.stops;
  const defs = (
    <>
      {bands && (
        <linearGradient id={`${id}-${c.stars ? "b" : "g"}`} gradientUnits="userSpaceOnUse" x1={box[0]} y1={box[1]} x2={box[0] + box[2]} y2={box[1] + box[3]}>
          {bands.map((s, i) => (
            <stop key={i} offset={i / (bands.length - 1)} stop-color={s} />
          ))}
        </linearGradient>
      )}
      {bands && c.stars && (
        // (Galaxy: the bands with a few fixed stars over them, one tile the size of the item's box, so nothing repeats or moves.)
        <pattern id={`${id}-g`} patternUnits="userSpaceOnUse" x={box[0]} y={box[1]} width={box[2]} height={box[3]}>
          <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill={`url(#${id}-b)`} transform={`translate(${-box[0]} ${-box[1]})`} />
          {stars(finish.seed, box[2], box[3]).map(([sx, sy, r], i) => (
            <circle key={i} cx={sx} cy={sy} r={r} fill="#fff" opacity={r > 0.9 ? 0.95 : 0.7} />
          ))}
        </pattern>
      )}
      {!bands && sheen && (
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color={c.hex} />
          <stop offset="0.5" stop-color={sheen} />
          <stop offset="1" stop-color={c.hex} />
        </linearGradient>
      )}
      <linearGradient id={`${id}-f`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color={c.hex} />
        <stop offset="0.65" stop-color={lighten(c.hex, 0.35)} />
        <stop offset="1" stop-color={lighten(c.hex, 0.85)} />
      </linearGradient>
      {look.finish === "shine" && (
        <linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="0.5">
          <stop offset="0.12" stop-color="#fff" stop-opacity="0" />
          <stop offset="0.35" stop-color="#fff" stop-opacity="0.3" />
          <stop offset="0.5" stop-color="#fff" stop-opacity="0.75" />
          <stop offset="0.65" stop-color="#fff" stop-opacity="0.3" />
          <stop offset="0.88" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
      )}
    </>
  );
  return {
    id,
    fill: bands || sheen ? `url(#${id}-g)` : c.hex,
    blotch: c.id === "pearl" ? "#9b8fb0" : darken(c.hex, c.id === "midnight" ? 0.5 : 0.42),
    hex: c.hex,
    defs,
    finish,
    flameFill: `url(#${id}-f)`,
    box,
    look,
  };
}

/** Galaxy's stars (Dec 5 mockup): a few points in a `w` × `h` tile, fixed by the item's seed. */
function stars(seed: number, w: number, h: number): [number, number, number][] {
  const rng = mulberry32((seed || 1) * 7 + 31);
  const n = Math.round((w * h) / 140);
  return Array.from({ length: n }, () => [rng() * w, rng() * h, 0.4 + rng() * 0.8]);
}

/** A path mirrored across the pawn's square (x to 100 - x): a part drawn once for both sides. */
export const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, x, y) => `${100 - Number(x)} ${y}`);

/** Line widths scale with how closely the item is framed (--sw), so outlines stay crisp on a card and in a grid. */
export const lw = (n: number) => ({ style: `stroke-width: calc(var(--sw, 1) * ${n}px)` });
export const LINE = { stroke: "#1d1d1f", "stroke-linejoin": "round" as const, "stroke-linecap": "round" as const, ...lw(3) };

/**
 * The id of a Region's clip (its own shapes). Region clips have their own `-clip-` namespace, so a region's name can never
 * give an id that another id made from the paint's own id already has (its gradients `-g`, `-f`, `-s`, a ride's rider cut `-seat`,
 * a drawing's own clips and gradients). With `${p.id}-${name}`, Boingo's Pogo's "seat" region got the rider cut's id, and its
 * shine slid across the locker preview as a whole rectangle (Eric, Nov 15).
 */
export const regionClip = (p: Paint, name: string) => `${p.id}-clip-${name}`;

/**
 * A painted region: its paths filled with the item's color, then (clipped to the region) an optional overlay (stripes), what its
 * purity draws (the blotches, the dark shade or the dots) and the shine when shiny, then the outline (`line` wide: thinner for
 * small parts). (The sparkle is the item's, not a region's: `Sparkle`.)
 */
export function Region({ p, d, name, fill, over, outline = true, line = 3 }: { p: Paint; d: string[]; name: string; fill?: string; over?: ComponentChildren; outline?: boolean; line?: number }) {
  const clip = regionClip(p, name);
  const seed = p.finish.seed + name.length * 7919;
  const { finish, cover } = p.look;
  const blotches = cover > 0 ? blotchPath(seed, cover, d, p.box) : finish === "dots" ? dotsPath(seed, d, p.box) : "";
  return (
    <g>
      <clipPath id={clip}>
        {d.map((x) => (
          <path key={x} d={x} />
        ))}
      </clipPath>
      {d.map((x) => (
        <path key={x} d={x} fill={fill ?? p.fill} />
      ))}
      <g clip-path={`url(#${clip})`}>
        {over}
        {blotches && <path d={blotches} fill={p.blotch} opacity="0.85" />}
        {finish === "shine" && (
          // The shine: a soft band of light that rolls slowly across the item (a CSS animation slides it).
          <g class="item-shine" style={{ "--shine-d": `${(p.box[2] * 1.2).toFixed(1)}px` }}>
            <rect x={p.box[0]} y={p.box[1]} width={p.box[2]} height={p.box[3]} fill={`url(#${p.id}-s)`} />
          </g>
        )}
      </g>
      {outline &&
        d.map((x) => (
          <path key={x} d={x} fill="none" {...LINE} {...lw(line)} />
        ))}
    </g>
  );
}


/**
 * The sparkle (80% to 89.9% purity: core's `purityLook`): two glints over the item, drawn once after all its parts, so no part covers
 * them. A big one in the upper left of the item's box (`frame`, on the pawn's square) and a small one lower right, nudged by its seed.
 * A ride's box holds its rider too, so a ride (`ride`) keeps its glints in the box's lower half, on the ride.
 * Still (it twinkles only where the item is the focus, `.ia-live`, as the items' animations do); nothing for any other purity.
 */
export function Sparkle({ p, frame, ride = false }: { p: Paint; frame: Box; ride?: boolean }) {
  if (p.look.finish !== "sparkle") return null;
  const [x, y, w, h] = frame;
  const rng = mulberry32((p.finish.seed || 1) + 4271);
  const r = Math.max(3, Math.min(12, Math.max(w, h) * 0.13));
  const [top, low] = ride ? [0.52, 0.74] : [0.18, 0.55];
  const d =
    glintPath(x + w * (0.2 + rng() * 0.14), y + h * (top + rng() * 0.1), r) +
    glintPath(x + w * (0.66 + rng() * 0.12), y + h * (low + rng() * 0.1), r * 0.55);
  return <path class="item-sparkle" d={d} fill="#fff" stroke={p.blotch} stroke-linejoin="round" {...lw(1.2)} />;
}
