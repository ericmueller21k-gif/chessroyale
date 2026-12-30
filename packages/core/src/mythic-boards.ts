/**
 * MOCK-UP (Dec 30): the five Mythic boards Eric picks from. Not on sale and not owned by anyone: the board keeper's list shows them as
 * the mock, and the scene `mythic-board` puts one on a 1 v 1's board. The server knows none of them.
 *
 * Each has a frame like Santa's Board's (boards.ts BoardEdge: one picture, cut 20 from each side), and moving layers over it that change
 * only opacity or transform: two pictures with the frame's cut, faded in and out on their own cycles, and the moving border's own
 * (packages/app/src/board/MythicBorder.tsx, whose pictures are MYTHIC_ART).
 */
import type { BoardEdge, BoardSkin } from "./boards.ts";

export interface MythicBoard extends BoardSkin {
  /** Its one line in the keeper's list. */
  blurb: string;
}

const B = 20;
type Side = "t" | "r" | "b" | "l";
const SIDES: readonly Side[] = ["t", "r", "b", "l"];

/** The same numbers every time (a small seeded generator). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n = (v: number) => String(Math.round(v * 10) / 10);

/**
 * A frame's picture: `L` long inside its band. `side(s)` draws one side lying along x from 0 to L with the squares below it (y 0) and the
 * outside above it (y -20); `corner(c)` draws in a 20 x 20 box whose bottom right is the board's corner, turned into place.
 */
function frame(L: number, defs: string, side: (s: Side) => string, corner: (c: "tl" | "tr" | "br" | "bl") => string): string {
  const S = L + 2 * B;
  const at: Record<Side, string> = {
    t: `translate(${B} ${B})`,
    r: `translate(${S - B} ${B}) rotate(90)`,
    b: `translate(${S - B} ${S - B}) rotate(180)`,
    l: `translate(${B} ${S - B}) rotate(-90)`,
  };
  const c = { tl: "", tr: `translate(${S} 0) rotate(90)`, br: `translate(${S} ${S}) rotate(180)`, bl: `translate(0 ${S}) rotate(-90)` } as const;
  const body =
    SIDES.map((s) => `<g transform='${at[s]}'>${side(s)}</g>`).join("") +
    (["tl", "tr", "br", "bl"] as const).map((k) => `<g transform='${c[k]}'>${corner(k)}</g>`).join("");
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${S}' height='${S}' viewBox='0 0 ${S} ${S}'><defs>${defs}</defs>${body}</svg>`)}")`;
}

// ---------------- Fire and Ice ----------------

/** The Stranger's own colors (the app's characters/stranger.ts STRANGER_PALETTE and his storm's art). */
const FIRE = { dark: "#5e1208", red: "#bf3216", orange: "#ff7a2a", gold: "#ffc45a", white: "#fff3b8" };
const ICE = { deep: "#18426b", blue: "#3a8cc4", cyan: "#7fd6ff", pale: "#cdf5ff", white: "#ffffff" };

/** A flame standing at `x`, `w` wide and `h` tall, its tip leaning `lean`. */
const flame = (x: number, w: number, h: number, lean: number, fill: string) =>
  `<path fill='${fill}' d='M${n(x - w / 2)} 0C${n(x - w * 0.62)} ${n(-h * 0.45)} ${n(x + lean - w * 0.2)} ${n(-h * 0.55)} ${n(x + lean)} ${n(-h)}C${n(x + lean + w * 0.12)} ${n(-h * 0.6)} ${n(x + w * 0.66)} ${n(-h * 0.42)} ${n(x + w / 2)} 0Z'/>`;
/** An ice crystal at `x`: its left face lit, its right in shade, an edge between. */
const shard = (x: number, w: number, h: number, lean: number) => {
  const tip = `${n(x + lean)} ${n(-h)}`;
  return (
    `<path fill='${ICE.pale}' d='M${n(x - w / 2)} 0L${n(x - w * 0.42)} ${n(-h * 0.62)}L${tip}L${n(x + w * 0.05)} 0Z'/>` +
    `<path fill='${ICE.blue}' d='M${n(x + w * 0.05)} 0L${tip}L${n(x + w * 0.42)} ${n(-h * 0.5)}L${n(x + w / 2)} 0Z'/>`
  );
};
const spark = (x: number, y: number, r: number, fill: string) =>
  `<path fill='${fill}' d='M${n(x)} ${n(y - r)}L${n(x + r * 0.22)} ${n(y - r * 0.22)}L${n(x + r)} ${n(y)}L${n(x + r * 0.22)} ${n(y + r * 0.22)}L${n(x)} ${n(y + r)}L${n(x - r * 0.22)} ${n(y + r * 0.22)}L${n(x - r)} ${n(y)}L${n(x - r * 0.22)} ${n(y - r * 0.22)}Z'/>`;

/** One side's strip, `L` long and 20 deep, as a picture that repeats along the side (drawn as `frame` draws a side: x along, up and out of the board). */
const strip = (L: number, body: string, defs = "") => svg(L, B, `<g transform='translate(0 ${B})'>${body}</g>`, defs);
const svg = (w: number, h: number, body: string, defs = "") =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><defs>${defs}</defs>${body}</svg>`)}")`;

const fireStrip = (() => {
  const L = 360;
  const r = seeded(11);
  let out = `<rect y='-7' width='${L}' height='7' fill='${FIRE.dark}'/>`;
  for (let x = 6; x < L; x += 12) out += flame(x, 16, 14 + r() * 6, r() * 5 - 2.5, FIRE.red);
  for (let x = 10; x < L - 3; x += 15) out += flame(x, 12, 10 + r() * 5, r() * 4 - 2, FIRE.orange);
  for (let x = 8; x < L - 3; x += 18) out += flame(x, 8, 6 + r() * 4, r() * 2 - 1, FIRE.gold);
  return strip(L, out);
})();
const flickerStrip = (() => {
  const L = 360;
  const r = seeded(6);
  let out = "";
  for (let x = 12; x < L - 6; x += 24) {
    const [h, lean] = [15 + r() * 4, r() * 6 - 3];
    out += flame(x, 12, h, lean, FIRE.orange) + flame(x, 8, h * 0.72, lean * 0.6, FIRE.gold) + flame(x, 4, h * 0.42, 0, FIRE.white);
  }
  return strip(L, out);
})();
const iceStrip = (() => {
  const L = 360;
  const r = seeded(23);
  let out = `<rect y='-7' width='${L}' height='7' fill='${ICE.deep}'/>`;
  for (let x = 9; x < L; x += 18) out += shard(x - 7, 11, 8 + r() * 4, r() * 3 - 1.5) + shard(x + r() * 3 - 1.5, 15, 13 + r() * 7, r() * 4 - 2);
  return strip(L, out + `<rect y='-2.4' width='${L}' height='2.4' fill='${ICE.cyan}'/>`);
})();
/** His crown's jewel, half ruby and half sapphire, in its gold: every corner. */
const jewel = (flip: boolean) =>
  `<circle cx='10.8' cy='10.8' r='9' fill='#7a5418'/><circle cx='10.8' cy='10.8' r='7.8' fill='#f2c14e'/><g transform='rotate(45 10.8 10.8)'><path fill='${flip ? "#2f9bff" : "#d8203a"}' d='M10.8 4.6L4.6 10.8L10.8 17Z'/><path fill='${flip ? "#d8203a" : "#2f9bff"}' d='M10.8 4.6L17 10.8L10.8 17Z'/></g><path d='M7.6 7.4L10 6.2' stroke='#fff' stroke-width='1.2' opacity='.8'/>`;
/** Way 1's fronts, 60 x 28, the squares' edge along the bottom, moving to the right: fire licking forward over the ice; ice growing back over the fire. */
const fireFront = svg(60, 28, `<g transform='translate(30 28)'><circle cx='6' cy='-9' r='17' fill='url(#h)'/>${flame(-16, 14, 19, 5, FIRE.red)}${flame(-6, 15, 23, 9, FIRE.red)}${flame(3, 15, 21, 13, FIRE.orange)}${flame(-10, 10, 14, 5, FIRE.orange)}${flame(4, 10, 14, 10, FIRE.gold)}${flame(-3, 7, 10, 5, FIRE.gold)}${flame(6, 6, 9, 6, FIRE.white)}</g>`, `<radialGradient id='h'><stop offset='0' stop-color='#ffc45a' stop-opacity='.8'/><stop offset='1' stop-color='#ff7a2a' stop-opacity='0'/></radialGradient>`);
const iceFront = svg(60, 28, `<g transform='translate(30 28)'><circle cx='4' cy='-9' r='17' fill='url(#h)'/>${shard(-15, 12, 17, 2)}${shard(9, 11, 13, 8)}${shard(-6, 13, 23, 5)}${shard(3, 13, 19, 9)}${spark(3, -17, 7, ICE.white)}${spark(-12, -10, 4.5, ICE.white)}</g>`, `<radialGradient id='h'><stop offset='0' stop-color='#cdf5ff' stop-opacity='.85'/><stop offset='1' stop-color='#7fd6ff' stop-opacity='0'/></radialGradient>`);
const puff = svg(20, 20, `<circle cx='10' cy='10' r='10' fill='url(#p)'/>`, `<radialGradient id='p'><stop offset='0' stop-color='#eef4fa' stop-opacity='.6'/><stop offset='.5' stop-color='#d3dee9' stop-opacity='.28'/><stop offset='1' stop-color='#c3d0de' stop-opacity='0'/></radialGradient>`);

/** Way 2: ice all the way round, cracked, and the same cracks with the fire that runs inside it. */
const cracks = (() => {
  const r = seeded(31);
  let d = "M0 -7";
  for (let x = 0; x < 360; x += 12) d += `L${n(x + 6)} ${n(-4 - r() * 6)}L${x + 12} ${x + 12 === 360 ? -7 : n(-5 - r() * 5)}`;
  for (let x = 14; x < 350; x += 22) d += `M${x} ${n(-6 - r() * 2)}L${n(x + r() * 8 - 4)} ${n(-13 - r() * 2)}L${n(x + r() * 12 - 6)} -18M${x + 9} -6L${n(x + 9 + r() * 6 - 3)} -1`;
  return d;
})();
const slab = (() => {
  const L = 360;
  const r = seeded(47);
  let out = `<rect y='-13' width='${L}' height='13' fill='url(#i)'/>`;
  for (let x = 9; x < L; x += 18) out += `<path fill='#9fdcf7' d='M${x - 9} -12L${n(x - 5)} ${n(-15 - r() * 3)}L${n(x - 1 + r() * 3)} ${n(-17 - r() * 3)}L${n(x + 5)} ${n(-14 - r() * 3)}L${x + 9} -12Z'/><path fill='#e9fbff' opacity='.7' d='M${x - 7} -12L${n(x - 3)} -5L${n(x - 1)} -5L${x - 4} -12Z'/>`;
  return strip(L, out + `<path d='${cracks}' fill='none' stroke='#1d4f7c' stroke-width='1.3'/><rect y='-1.6' width='${L}' height='1.6' fill='#e9fbff'/>`, `<linearGradient id='i' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#7cc9ee'/><stop offset='1' stop-color='#2f79b2'/></linearGradient>`);
})();
const veins = (() => {
  const L = 360;
  const r = seeded(53);
  let out = `<path d='${cracks}' fill='none' stroke='#e2491a' stroke-width='6' opacity='.8'/><path d='${cracks}' fill='none' stroke='${FIRE.orange}' stroke-width='4'/><path d='${cracks}' fill='none' stroke='${FIRE.gold}' stroke-width='2.6'/><path d='${cracks}' fill='none' stroke='${FIRE.white}' stroke-width='1'/>`;
  for (let x = 14; x < L - 8; x += 44) {
    const y = -10;
    const h = 8 + r() * 2;
    out += `<g transform='translate(0 ${y})'>${flame(x, 10, h, 2, FIRE.orange)}${flame(x, 6, h * 0.65, 1, FIRE.gold)}</g>`;
  }
  return strip(L, out);
})();

/** Fire & Ice's frame at rest: the corners' jewels (way 1: its fire and ice are the moving strips), and way 2's cracked ice. */
const jewels = () => frame(360, "", () => "", (c) => jewel(c === "tl" || c === "br"));

// ---------------- Starlight ----------------

function starlight() {
  // (A side twice as long as the lights', so a phone's side holds it once and no star blinks beside its own copy.)
  const L = 720;
  const TINT = ["#ffffff", "#ffe9b8", "#bcd6ff", "#e3ccff"];
  type Star = { x: number; y: number; r: number; c: string; layer: 0 | 1 | 2 };
  const stars = (s: Side): Star[] => {
    const r = seeded(40 + SIDES.indexOf(s) * 7);
    return Array.from({ length: 18 }, (_, i) => ({ x: 18 + i * 40 + r() * 14 - 7, y: -6 - r() * 8, r: 4.6 + r() * 3.6, c: TINT[Math.floor(r() * 4)]!, layer: ([0, 1, 2, 0, 2, 1] as const)[(i + SIDES.indexOf(s)) % 6]! }));
  };
  const defs = `<linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#070b22'/><stop offset='1' stop-color='#26235c'/></linearGradient>`;
  const base = frame(
    L,
    defs,
    (s) => {
      const r = seeded(90 + SIDES.indexOf(s));
      let out = `<rect y='-20' width='${L}' height='20' fill='url(#g)'/>`;
      for (let i = 0; i < 90; i++) out += `<circle cx='${n(r() * L)}' cy='${n(-2 - r() * 16)}' r='${n(0.5 + r() * 0.6)}' fill='#cfd8ff' opacity='${n(0.4 + r() * 0.5)}'/>`;
      // (Every star is always there, small; its twinkle is the layer's.)
      for (const st of stars(s)) out += spark(st.x, st.y, st.layer === 2 ? st.r : st.r * 0.55, st.c);
      return out + `<rect y='-1.2' width='${L}' height='1.2' fill='#8f8cd8'/>`;
    },
    (c) =>
      `<rect width='20' height='20' fill='#0a0e2b'/><path d='M20 18.8H18.8V20' stroke='#8f8cd8' stroke-width='1.2' fill='none'/>` +
      (c === "tr" ? `<path fill='#ffeec2' d='M4.5 5.5A7.2 7.2 0 1 0 15 14.6A6.2 6.2 0 0 1 4.5 5.5Z'/>` : spark(10, 10, 7, "#ffffff")),
  );
  const layer = (k: 0 | 1) =>
    frame(L, `<radialGradient id='h'><stop offset='0' stop-color='#cfe0ff' stop-opacity='.75'/><stop offset='1' stop-color='#cfe0ff' stop-opacity='0'/></radialGradient>`, (s) =>
      stars(s)
        .filter((st) => st.layer === k)
        .map((st) => `<circle cx='${n(st.x)}' cy='${n(st.y)}' r='9' fill='url(#h)'/>` + spark(st.x, st.y, st.r + 3, st.c))
        .join(""),
    (c) => ((c === "tl" || c === "br") === (k === 0) && c !== "tr" ? `<circle cx='10' cy='10' r='10' fill='url(#h)'/>${spark(10, 10, 9.5, "#ffffff")}` : ""));
  return { image: base, a: layer(0), b: layer(1) };
}

// ---------------- Firefly Garden ----------------

function garden() {
  const L = 480;
  const LEAF = ["#2f6b3a", "#3f8a47", "#57a552", "#245a35"];
  const leaf = (x: number, y: number, len: number, turn: number, c: string) =>
    `<g transform='translate(${n(x)} ${n(y)}) rotate(${n(turn)})'><path fill='${c}' d='M0 0C${n(-len * 0.45)} ${n(-len * 0.3)} ${n(-len * 0.36)} ${n(-len * 0.8)} 0 ${n(-len)}C${n(len * 0.36)} ${n(-len * 0.8)} ${n(len * 0.45)} ${n(-len * 0.3)} 0 0Z'/><path d='M0 -1V${n(-len * 0.75)}' stroke='#a9d98a' stroke-width='.7' opacity='.7'/></g>`;
  const bloom = (x: number, y: number, c: string) =>
    [0, 72, 144, 216, 288].map((a) => `<circle cx='${n(x + 2.7 * Math.sin((a * Math.PI) / 180))}' cy='${n(y - 2.7 * Math.cos((a * Math.PI) / 180))}' r='2.3' fill='${c}'/>`).join("") + `<circle cx='${n(x)}' cy='${n(y)}' r='1.7' fill='#ffd45e'/>`;
  const base = frame(
    L,
    "",
    (s) => {
      const r = seeded(60 + SIDES.indexOf(s) * 3);
      let out = `<rect y='-9' width='${L}' height='9' fill='#15301f'/>`;
      for (let x = 4; x < L; x += 8) out += leaf(x, -3, 11 + r() * 5, r() * 90 - 45, LEAF[Math.floor(r() * 4)]!);
      let vine = "M0 -5";
      for (let x = 0; x < L; x += 40) vine += `Q${x + 10} -10 ${x + 20} -5T${x + 40} -5`;
      out += `<path d='${vine}' fill='none' stroke='#6b4a2c' stroke-width='1.8'/>`;
      for (let x = 22; x < L; x += 60) out += bloom(x + r() * 16, -8 - r() * 3, r() < 0.5 ? "#fff3f6" : "#f7a8c4");
      return out;
    },
    (c) => `<path fill='#15301f' d='M20 20V11H11V20Z'/><g transform='translate(18 18)'>${leaf(0, 0, 17, -75, LEAF[0]!)}${leaf(0, 0, 18, -15, LEAF[3]!)}${leaf(0, 0, 18, -45, LEAF[2]!)}</g>${c === "tl" || c === "br" ? bloom(12.5, 12.5, "#f7a8c4") : ""}`,
  );
  const flies = (seed: number, from: number) =>
    frame(L, `<radialGradient id='f'><stop offset='0' stop-color='#fbffb0'/><stop offset='.3' stop-color='#e9ff62' stop-opacity='.85'/><stop offset='1' stop-color='#c8f03c' stop-opacity='0'/></radialGradient>`, (s) => {
      const r = seeded(seed + SIDES.indexOf(s));
      let out = "";
      for (let x = from; x < L - 10; x += 96) out += `<g transform='translate(${n(x + r() * 40)} ${n(-9 - r() * 3)})'><circle r='9' fill='url(#f)'/><circle r='2' fill='#ffffe6'/></g>`;
      return out;
    }, () => "");
  return { image: base, a: flies(71, 16), b: flies(83, 58) };
}

// ---------------- Colosseum ----------------

function colosseum() {
  const L = 360;
  const STEP = 30;
  const arch = (x: number, fill: string, grow = 0) => `<path fill='${fill}' d='M${n(x - 7 - grow)} -2.6V-8.4A${7 + grow} ${7 + grow} 0 0 1 ${n(x + 7 + grow)} -8.4V-2.6Z'/>`;
  const base = frame(
    L,
    "",
    () => {
      let out = `<rect y='-20' width='${L}' height='20' fill='#d9bd8f'/><rect y='-20' width='${L}' height='2.6' fill='#f6e6c4'/><rect y='-17.4' width='${L}' height='1' fill='#8d6b42'/>`;
      for (let x = STEP / 2; x < L; x += STEP) out += arch(x, "#f1ddb4", 1.4) + arch(x, "#3a2233") + `<rect x='${n(x + 12.6)}' y='-16.4' width='4.8' height='13.8' fill='#b8935f'/><rect x='${n(x + 13.4)}' y='-16.4' width='1.6' height='13.8' fill='#f1ddb4'/>`;
      return out + `<rect y='-2.6' width='${L}' height='2.6' fill='#f1ddb4'/><rect y='-1' width='${L}' height='1' fill='#8d6b42'/>`;
    },
    // (A corner: a tower's top, a gold pawn on red.)
    () => `<rect width='20' height='20' fill='#8d6b42'/><rect x='1' y='1' width='18' height='18' fill='#f1ddb4'/><rect x='3.4' y='3.4' width='13.2' height='13.2' fill='#9c2f35'/><circle cx='10' cy='10' r='3.6' fill='#ffd26a'/>`,
  );
  const torches = (pick: (i: number, s: Side) => boolean) =>
    frame(L, `<radialGradient id='t' cy='.8'><stop offset='0' stop-color='#fff2b0'/><stop offset='.5' stop-color='#ffb23c'/><stop offset='1' stop-color='#d9581c'/></radialGradient>`, (s) => {
      let out = "";
      for (let i = 0; i < L / STEP; i++) if (pick(i, s)) out += arch(STEP / 2 + i * STEP, "url(#t)");
      return out;
    }, () => "");
  let lit = `<rect y='-20' width='${L}' height='20' fill='#ffb23c' opacity='.28'/>`;
  for (let x = STEP / 2; x < L; x += STEP) lit += arch(x, "#ffe9a8", 1.4) + arch(x, "url(#t)");
  const all = strip(L, lit, `<radialGradient id='t' cy='.8'><stop offset='0' stop-color='#fffbe0'/><stop offset='.5' stop-color='#ffd25e'/><stop offset='1' stop-color='#f58a22'/></radialGradient>`);
  const k = (i: number, s: Side) => (i * 5 + SIDES.indexOf(s) * 4) % 9;
  return { image: base, a: torches((i, s) => k(i, s) < 3), b: torches((i, s) => k(i, s) === 4 || k(i, s) === 6 || k(i, s) === 7), all };
}

// ---------------- Crown Jewels ----------------

function crownJewels() {
  const L = 360;
  const GEMS = [
    ["#e0263f", "#ff8d95", "#8a0f22"],
    ["#2b6fe0", "#9cc4ff", "#123a86"],
    ["#1ea35c", "#93eab6", "#0b5a30"],
  ] as const;
  const gem = (x: number, y: number, g: (typeof GEMS)[number], r = 6.6) =>
    `<g transform='translate(${x} ${y})'><circle r='${n(r + 1.8)}' fill='#7a5418'/><circle r='${n(r + 1)}' fill='#ffe58a'/><path fill='${g[0]}' d='M${-r} 0L${n(-r * 0.6)} ${n(-r * 0.8)}H${n(r * 0.6)}L${r} 0L${n(r * 0.6)} ${n(r * 0.8)}H${n(-r * 0.6)}Z'/><path fill='${g[1]}' d='M${n(-r * 0.6)} ${n(-r * 0.8)}H${n(r * 0.6)}L${n(r * 0.3)} ${n(-r * 0.2)}H${n(-r * 0.5)}Z'/><path fill='${g[2]}' d='M${n(-r * 0.4)} ${n(r * 0.8)}H${n(r * 0.6)}L${r} 0L${n(r * 0.3)} ${n(r * 0.2)}Z'/></g>`;
  const defs = `<linearGradient id='o' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8a5f1a'/><stop offset='.2' stop-color='#ffe58a'/><stop offset='.55' stop-color='#d79f34'/><stop offset='1' stop-color='#7a5418'/></linearGradient>`;
  const spots = Array.from({ length: L / 40 }, (_, i) => 10 + i * 40);
  const base = frame(
    L,
    defs,
    (s) => {
      let out = `<rect y='-19' width='${L}' height='19' fill='url(#o)'/>`;
      for (const [i, x] of spots.entries()) {
        out += gem(x, -10, GEMS[(i + SIDES.indexOf(s)) % 3]!);
        // (Between two gems, a pearl with a leaf of worked gold each side.)
        out += `<path fill='#a87420' d='M${x + 10} -10Q${x + 13} -14 ${x + 16} -10Q${x + 13} -6 ${x + 10} -10ZM${x + 30} -10Q${x + 27} -14 ${x + 24} -10Q${x + 27} -6 ${x + 30} -10Z'/>`;
        out += `<circle cx='${x + 20}' cy='-10' r='3.6' fill='#fffaf0' stroke='#7a5418' stroke-width='.8'/>`;
      }
      return out;
    },
    (c) => `<rect x='1' y='1' width='19' height='19' rx='4' fill='#d79f34'/><rect x='1' y='1' width='19' height='19' rx='4' fill='none' stroke='#ffe58a' stroke-width='1.4'/>${gem(10.5, 10.5, GEMS[c === "tl" || c === "br" ? 0 : 1]!, 6)}`,
  );
  // (The gleam's: the gold bright and every stone alight, side by side with the frame's own.)
  const bright = SIDES.map((_, k) => {
    let out = `<rect y='-19' width='${L}' height='19' fill='#ffdf70' opacity='.6'/>`;
    for (const [i, x] of spots.entries()) {
      const g = GEMS[(i + k) % 3]!;
      out += `<circle cx='${x}' cy='-10' r='9.6' fill='${g[1]}' opacity='.9'/>` + gem(x, -10, [g[0], "#ffffff", g[1]] as unknown as (typeof GEMS)[number], 7.2) + spark(x - 1.5, -12, 7, "#ffffff") + `<circle cx='${x + 20}' cy='-10' r='4.2' fill='#ffffff'/>`;
    }
    return strip(L, out);
  });
  const shine = (from: number) =>
    frame(L, "", (s) => spots.filter((_, i) => (i + SIDES.indexOf(s)) % 5 === from).map((x) => spark(x - 1.5, -12, 8.5, "#ffffff")).join(""), (c) => ((c === "tr" && from === 1) || (c === "bl" && from === 3) ? spark(9, 8, 9, "#ffffff") : ""));
  return { image: base, a: shine(1), b: shine(3), bright };
}

// ---------------- The five ----------------

const COLOSSEUM = colosseum();
const JEWELS = crownJewels();
const petals = (count: number, len: number, wide: number, fill: string) => Array.from({ length: count }, (_, i) => `<path fill='${fill}' transform='rotate(${n((360 / count) * i)})' d='M0 0C${-wide} ${n(-len * 0.4)} ${n(-wide * 0.8)} ${n(-len * 0.85)} 0 ${-len}C${n(wide * 0.8)} ${n(-len * 0.85)} ${wide} ${n(-len * 0.4)} 0 0Z'/>`).join("");
const glow = (id: string, a: string, b: string) => `<radialGradient id='${id}'><stop offset='0' stop-color='${a}'/><stop offset='.35' stop-color='${b}' stop-opacity='.8'/><stop offset='1' stop-color='${b}' stop-opacity='0'/></radialGradient>`;

/** MOCK-UP: the moving parts' pictures (the app's board/MythicBorder.tsx lays them round the board). */
export const MYTHIC_ART = {
  fire: fireStrip, flicker: flickerStrip, ice: iceStrip, fireFront, iceFront, puff, slab, veins,
  frost: svg(40, 28, `<g transform='translate(20 28)'><circle cy='-10' r='14' fill='url(#g)'/>${spark(-8, -10, 6, "#ffffff")}${spark(4, -15, 8, "#ffffff")}${spark(10, -6, 5, "#ffffff")}</g>`, glow("g", "#ffffff", "#bfeeff")),
  star: svg(160, 20, `<path d='M0 10L148 7.6V12.4Z' fill='url(#t)'/><circle cx='148' cy='10' r='10' fill='url(#g)'/>${spark(148, 10, 9.5, "#ffffff")}`, `<linearGradient id='t'><stop offset='0' stop-color='#9fc0ff' stop-opacity='0'/><stop offset='.7' stop-color='#cfe0ff' stop-opacity='.6'/><stop offset='1' stop-color='#ffffff'/></linearGradient>${glow("g", "#ffffff", "#bcd6ff")}`),
  fly: svg(40, 40, `<circle cx='20' cy='20' r='20' fill='url(#f)'/><circle cx='20' cy='20' r='3.4' fill='#ffffe6'/>`, glow("f", "#fbffb0", "#e2ff50")),
  bud: svg(40, 40, `<path d='M20 38C14 32 12 24 20 10C28 24 26 32 20 38Z' fill='#c5a3f2'/><path d='M20 38C15 33 14 27 17 20L20 38L23 20C26 27 25 33 20 38Z' fill='#4c8f45'/>`),
  bloom: svg(40, 40, `<circle cx='20' cy='20' r='20' fill='url(#w)' opacity='.45'/><g transform='translate(20 20)'>${petals(8, 19, 7, "#a97fe8")}<g transform='rotate(22)'>${petals(8, 14, 5, "#dcc7ff")}</g><circle r='4.6' fill='#ffd45e'/><circle r='2.2' fill='#fff7c8'/></g>`, glow("w", "#fff7c8", "#f3ff9a")),
  torches: COLOSSEUM.all,
  torch: svg(40, 28, `<g transform='translate(20 28)'><circle cy='-11' r='17' fill='url(#g)'/>${flame(0, 13, 23, -5, "#ff8a2a")}${flame(0.5, 8, 16, -3, "#ffd25e")}${flame(1, 4, 9, -1, "#fffbe0")}</g>`, glow("g", "#fff2b0", "#ffb23c")),
  bright: JEWELS.bright,
} as const;

const edge = (f: { image: string; a: string; b: string }, a: string, b: string): BoardEdge => ({ image: f.image, slice: B, scale: 1.4, twinkle: [f.a, f.b], cycles: [a, b] });

export const MYTHIC_BOARDS: readonly MythicBoard[] = [
  {
    id: "fire-and-ice", name: "Fire & Ice", rank: null, blurb: "Beat the Stranger on floor 30 of the Battle Tower",
    light: "#dcebf4", dark: "#7b7fb8", last: "rgba(255, 138, 50, 0.5)", ink: "21, 19, 48",
    edge: { image: jewels(), slice: B, scale: 1.4 },
  },
  // (MOCK-UP: Fire & Ice's second way, beside the first; only one of them would be built.)
  {
    id: "fire-in-ice", name: "Fire & Ice, way 2", rank: null, blurb: "Beat the Stranger on floor 30 of the Battle Tower",
    light: "#dcebf4", dark: "#7b7fb8", last: "rgba(255, 138, 50, 0.5)", ink: "21, 19, 48",
    edge: { image: jewels(), slice: B, scale: 1.4 },
  },
  {
    id: "starlight", name: "Starlight", rank: null, blurb: "A night sky whose stars twinkle",
    light: "#ebe6d6", dark: "#5f7396", last: "rgba(255, 208, 70, 0.5)", ink: "13, 20, 48",
    edge: edge(starlight(), "mb-star-a 9.7s ease-in-out -2.4s infinite", "mb-star-b 7.3s ease-in-out -5.1s infinite"),
  },
  {
    id: "firefly-garden", name: "Firefly Garden", rank: null, blurb: "Ivy and flowers, with fireflies at dusk",
    light: "#e8ecd0", dark: "#7b9468", last: "rgba(255, 214, 60, 0.5)", ink: "20, 44, 24",
    edge: edge(garden(), "mb-firefly 5.3s ease-in-out infinite", "mb-firefly 7.1s ease-in-out -3.2s infinite"),
  },
  {
    id: "colosseum", name: "Colosseum", rank: null, blurb: "Stone arches lit by torches",
    light: "#f3e4c8", dark: "#b07f6c", last: "rgba(64, 134, 214, 0.5)", ink: "52, 20, 28",
    edge: edge(COLOSSEUM, "mb-torch-a 4.3s ease-in-out infinite", "mb-torch-b 5.9s ease-in-out -2.1s infinite"),
  },
  {
    id: "crown-jewels", name: "Crown Jewels", rank: null, blurb: "Gold set with rubies, sapphires and emeralds",
    light: "#f2ead6", dark: "#82868f", last: "rgba(240, 184, 40, 0.5)", ink: "30, 26, 40",
    edge: edge(JEWELS, "mb-star-a 8.3s ease-in-out -1.4s infinite", "mb-star-b 6.7s ease-in-out -4.1s infinite"),
  },
];
