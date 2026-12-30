/**
 * MOCK-UP (Dec 30): the five Mythic boards Eric picks from. Not on sale and not owned by anyone: the board keeper's list shows them as
 * the mock, and the scene `mythic-board` puts one on a 1 v 1's board. The server knows none of them.
 *
 * Each has a frame like Santa's Board's (boards.ts BoardEdge: one picture, cut 20 from each side), and at most three moving layers over it
 * that change only opacity or transform: `a` and `b`, two pictures with the frame's cut, faded in and out on their own cycles, and `glint`,
 * one small round light carried round the frame.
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

function fireAndIce() {
  const L = 360;
  // (Fire on the top and the left, where it rises, and on his sword hand's side; ice on the right and the bottom, where it hangs.)
  const hot = (s: Side) => s === "t" || s === "l";
  const base = frame(
    L,
    "",
    (s) => {
      const r = seeded(hot(s) ? 11 : 23);
      let out = "";
      if (hot(s)) {
        out += `<rect y='-7' width='${L}' height='7' fill='${FIRE.dark}'/>`;
        for (let x = 6; x < L; x += 12) out += flame(x, 16, 14 + r() * 6, r() * 5 - 2.5, FIRE.red);
        for (let x = 10; x < L - 3; x += 15) out += flame(x, 12, 10 + r() * 5, r() * 4 - 2, FIRE.orange);
        for (let x = 8; x < L - 3; x += 18) out += flame(x, 8, 6 + r() * 4, r() * 2 - 1, FIRE.gold);
      } else {
        out += `<rect y='-7' width='${L}' height='7' fill='${ICE.deep}'/>`;
        for (let x = 9; x < L; x += 18) out += shard(x - 7, 11, 8 + r() * 4, r() * 3 - 1.5) + shard(x + r() * 3 - 1.5, 15, 13 + r() * 7, r() * 4 - 2);
        out += `<rect y='-2.4' width='${L}' height='2.4' fill='${ICE.cyan}'/>`;
      }
      return out;
    },
    (c) => {
      const fire = `<path fill='${FIRE.dark}' d='M20 20V11H11V20Z'/><g transform='translate(20 20) rotate(-45)'>${flame(-4, 12, 17, -2, FIRE.red)}${flame(4, 12, 19, 2, FIRE.red)}${flame(0, 9, 14, 0, FIRE.orange)}${flame(0, 5, 8, 0, FIRE.gold)}</g>`;
      const ice = `<path fill='${ICE.deep}' d='M20 20V11H11V20Z'/><g transform='translate(20 20) rotate(-45)'>${shard(-6, 9, 13, -4)}${shard(6, 9, 13, 4)}${shard(0, 10, 21, 0)}</g>`;
      // (Where they meet: his crown's jewel, half ruby and half sapphire, in its gold.)
      const meet = `<circle cx='11.5' cy='11.5' r='8.2' fill='#7a5418'/><circle cx='11.5' cy='11.5' r='7' fill='#f2c14e'/><path fill='${c === "tr" ? "#d8203a" : "#2f9bff"}' d='M11.5 6L6 11.5L11.5 17Z' transform='rotate(45 11.5 11.5)'/><path fill='${c === "tr" ? "#2f9bff" : "#d8203a"}' d='M11.5 6L17 11.5L11.5 17Z' transform='rotate(45 11.5 11.5)'/>`;
      return c === "tl" ? fire : c === "br" ? ice : meet;
    },
  );
  const over = (seed: number, step: number, from: number) =>
    frame(
      L,
      "",
      (s) => {
        const r = seeded(seed + (s === "t" || s === "r" ? 1 : 2));
        let out = "";
        if (hot(s))
          for (let x = from; x < L - 6; x += step) {
            const [h, lean] = [15 + r() * 4, r() * 6 - 3];
            out += flame(x, 12, h, lean, FIRE.orange) + flame(x, 8, h * 0.72, lean * 0.6, FIRE.gold) + flame(x, 4, h * 0.42, 0, FIRE.white);
          }
        else for (let x = from; x < L - 6; x += step * 1.7) out += spark(x + r() * 8, -8 - r() * 4, 7, ICE.white);
        return out;
      },
      () => "",
    );
  return { image: base, a: over(5, 27, 12), b: over(9, 33, 24) };
}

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
  const k = (i: number, s: Side) => (i * 5 + SIDES.indexOf(s) * 4) % 9;
  return { image: base, a: torches((i, s) => k(i, s) < 3), b: torches((i, s) => k(i, s) === 4 || k(i, s) === 6 || k(i, s) === 7) };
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
  const shine = (from: number) =>
    frame(L, "", (s) => spots.filter((_, i) => (i + SIDES.indexOf(s)) % 5 === from).map((x) => spark(x - 1.5, -12, 8.5, "#ffffff")).join(""), (c) => ((c === "tr" && from === 1) || (c === "bl" && from === 3) ? spark(9, 8, 9, "#ffffff") : ""));
  return { image: base, a: shine(1), b: shine(3) };
}

// ---------------- The five ----------------

const edge = (f: { image: string; a: string; b: string }, a: string, b: string, glint?: string): BoardEdge => ({ image: f.image, slice: B, scale: 1.4, twinkle: [f.a, f.b], cycles: [a, b], glint });

export const MYTHIC_BOARDS: readonly MythicBoard[] = [
  {
    id: "fire-and-ice", name: "Fire and Ice", rank: null, blurb: "Beat the Stranger on floor 30 of the Battle Tower",
    light: "#dcebf4", dark: "#7b7fb8", last: "rgba(255, 138, 50, 0.5)", ink: "21, 19, 48",
    edge: edge(fireAndIce(), "mb-flicker-a 2.9s ease-in-out infinite", "mb-flicker-b 3.7s ease-in-out -1.3s infinite"),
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
    edge: edge(colosseum(), "mb-torch-a 4.3s ease-in-out infinite", "mb-torch-b 5.9s ease-in-out -2.1s infinite"),
  },
  {
    id: "crown-jewels", name: "Crown Jewels", rank: null, blurb: "Gold set with rubies, sapphires and emeralds",
    light: "#f2ead6", dark: "#82868f", last: "rgba(240, 184, 40, 0.5)", ink: "30, 26, 40",
    edge: edge(crownJewels(), "mb-star-a 8.3s ease-in-out -1.4s infinite", "mb-star-b 6.7s ease-in-out -4.1s infinite", "#fffbe0"),
  },
];
