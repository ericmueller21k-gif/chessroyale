/**
 * Rush's effects, drawn once like the pieces (figure.ts) and copied: `drawEffect(g, { id, t, px, x, y })`, with `t` from its start. The short
 * ones end by themselves (`EFFECTS[id].ms`); the ones that loop (a shield, flames, goo) play for as long as they're drawn.
 */
import type { Side } from "../../../../chess/src/rush/types.ts";
import { cellOf, colors, copy } from "./figure.ts";
import { ART } from "./pieces.ts";
import { Build, chain, move, size, spin, type Paint } from "./solid.ts";

export type EffectId = "burst" | "zap" | "stomp" | "turn" | "frost" | "puff" | "dust" | "wound" | "shield" | "flame" | "goo";

type Dot = (x: number, y: number, key: string) => void;
interface Drawing {
  frames: number;
  /** Each frame's time. */
  each: number;
  loop?: true;
  /** Half its picture's width and height, in the drawing's pixels. */
  w: number;
  h: number;
  /** Drawn this far above the feet. */
  up: number;
  outline: boolean;
  /** Paints frame `i`, `u` 0 to 1 through it, about the middle. */
  paint: (dot: Dot, u: number, i: number) => void;
}

const UNDER: ReadonlySet<string> = new Set<EffectId>(["stomp", "goo", "dust"]);
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const disc = (dot: Dot, cx: number, cy: number, r: number, key: (d: number, x: number, y: number) => string | null, flat = 1) => {
  for (let y = Math.floor(cy - r * flat); y <= cy + r * flat; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / flat) / Math.max(0.01, r);
      const k = d <= 1 ? key(d, x - cx, y - cy) : null;
      if (k) dot(x, y, k);
    }
};
const line = (dot: Dot, x0: number, y0: number, x1: number, y1: number, key: string, wide = 1) => {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
  for (let i = 0; i <= n; i++) for (let a = 0; a < wide; a++) for (let b = 0; b < wide; b++) dot(x0 + ((x1 - x0) * i) / n + a, y0 + ((y1 - y0) * i) / n + b, key);
};
/** A round puff lit from the top left. */
const ball = (dot: Dot, cx: number, cy: number, r: number, ramp: string) => disc(dot, cx, cy, r, (_, x, y) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((0.55 - (x + y) / (r * 2.6 || 1)) * ramp.length)))]!);
/** A jagged spark from the middle out. */
const jag = (dot: Dot, a: number, from: number, to: number, seed: number) => {
  let [x, y] = [Math.cos(a) * from, Math.sin(a) * from];
  for (let i = 1; i <= 4; i++) {
    const r = from + ((to - from) * i) / 4;
    const b = a + (i < 4 ? (hash(seed, i) - 0.5) * 0.9 : 0);
    const [nx, ny] = [Math.cos(b) * r, Math.sin(b) * r];
    line(dot, x, y, nx, ny, "q", 2);
    line(dot, x, y, nx, ny, "r");
    [x, y] = [nx, ny];
  }
};

const DRAWINGS: Record<EffectId, Drawing> = {
  burst: {
    frames: 9, each: 55, w: 58, h: 58, up: 12, outline: true,
    paint: (dot, u) => {
      const r = 54 * (1 - (1 - u) ** 3) * 0.72 + 14;
      const hole = u < 0.35 ? 0 : (u - 0.35) / 0.65;
      disc(dot, 0, 0, r * 1.2, (_, x, y) => {
        const a = Math.floor(((Math.atan2(y, x) / Math.PI + 1) / 2) * 13);
        const puff = 0.78 + 0.22 * Math.abs(Math.sin(((Math.atan2(y, x) / Math.PI + 1) / 2) * 13 * Math.PI)) + (hash(a, 3) - 0.5) * 0.16;
        const d = Math.hypot(x, y) / (r * puff);
        if (d > 1 || d < hole * 1.05) return null;
        if (hole > 0.35 && hash(Math.floor(x / 4) + 40, Math.floor(y / 4) + 40) < hole * 0.75) return null;
        const heat = d + u * 0.85;
        return heat < 0.32 ? "Y" : heat < 0.62 ? "0" : heat < 0.9 ? "9" : heat < 1.12 ? "8" : heat < 1.36 ? "T" : heat < 1.6 ? "S" : "R";
      });
    },
  },
  zap: {
    frames: 6, each: 45, w: 26, h: 26, up: 14, outline: true,
    paint: (dot, u, i) => {
      for (let n = 0; n < 5; n++) if (u < 0.6 || (n + i) % 2) jag(dot, (n / 5) * Math.PI * 2 + i * 0.7, 3 + u * 10, 13 + u * 11, n + i * 7);
      if (u < 0.5) disc(dot, 0, 0, 5 - u * 5, () => "r");
    },
  },
  stomp: {
    frames: 8, each: 45, w: 64, h: 34, up: 0, outline: false,
    paint: (dot, u, i) => {
      const r = 12 + 48 * (1 - (1 - u) ** 2);
      disc(dot, 0, 0, r, (d, x, y) => {
        const edge = 1 - 0.2 * (1 - u) - 0.05;
        // (It ends as even dashes that shrink together: broken up by chance, its last bits looked like sticks on the board.)
        const dash = ((((Math.atan2(y * 2, x) / Math.PI + 1) / 2) * 20) % 1) - 0.5;
        return d < edge || Math.abs(dash) > 0.5 - Math.max(0, u - 0.4) * 0.72 ? null : d > 0.96 && u < 0.6 ? "k" : d > edge + 0.05 ? "D" : "F";
      }, 0.5);
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * Math.PI * 2 + 0.3;
        const lift = Math.sin(Math.min(1, u * 1.15) * Math.PI) * (6 + 6 * hash(n, 2));
        if (i < 7) ball(dot, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.43 - lift, 2.2 * (1 - u * 0.6), "BCD");
      }
    },
  },
  turn: {
    frames: 8, each: 50, w: 24, h: 26, up: 14, outline: true,
    paint: (dot, u) => {
      for (const s of [0, Math.PI]) {
        const head = s + u * Math.PI * 2.4;
        const long = 1.9 * Math.sin(Math.min(1, u * 1.1 + 0.12) * Math.PI);
        for (let t = 0; t <= 1; t += 0.02) {
          const a = head - long * (1 - t);
          disc(dot, Math.cos(a) * 19, Math.sin(a) * 9 - (u - 0.5) * 10, 0.6 + 1.7 * t, () => (t > 0.75 ? "0" : t > 0.35 ? "9" : "8"));
        }
      }
    },
  },
  frost: {
    frames: 8, each: 60, w: 26, h: 30, up: 12, outline: true,
    paint: (dot, u) => {
      const grow = Math.min(1, u * 2.6);
      const gone = Math.max(0, (u - 0.6) / 0.4);
      for (let n = 0; n < 9; n++) {
        const a = (n / 9) * Math.PI * 2 - Math.PI / 2;
        const long = (n % 2 ? 14 : 21) * grow * (1 - gone);
        const at = 5 + gone * 14;
        for (let r = 0; r < long; r += 0.5) {
          const wide = 2.6 * (1 - r / long);
          for (let w = -wide; w <= wide; w += 0.5) dot(Math.cos(a) * (at + r) - Math.sin(a) * w, Math.sin(a) * (at + r) * 0.9 + Math.cos(a) * w, w < -0.6 ? "5" : w < 0.8 ? "r" : "q");
        }
      }
    },
  },
  puff: {
    frames: 7, each: 55, w: 24, h: 24, up: 8, outline: true,
    paint: (dot, u) => {
      for (let n = 0; n < 7; n++) {
        const a = (n / 7) * Math.PI * 2 + 0.4;
        const r = 4 + 14 * (1 - (1 - u) ** 2);
        ball(dot, Math.cos(a) * r, Math.sin(a) * r * 0.7 - u * 4, (6.4 - (n % 3)) * (1 - u * u * 0.95), "VWXY");
      }
    },
  },
  dust: {
    frames: 5, each: 60, w: 14, h: 10, up: 0, outline: false,
    paint: (dot, u) => { for (const s of [-1, 1]) for (let n = 0; n < 2; n++) ball(dot, s * (4 + 7 * u + n * 2), -u * 5 - n, (3 - n) * (1 - u * 0.8), "DFX"); },
  },
  wound: {
    frames: 6, each: 55, w: 18, h: 20, up: 14, outline: true,
    paint: (dot, u) => {
      for (let n = 0; n < 4; n++) {
        const a = (n / 4) * Math.PI * 2 + 0.5 + u;
        const [x, y, r] = [Math.cos(a) * (6 + 8 * u), Math.sin(a) * (6 + 8 * u) - u * 3, 3.4 * Math.sin(Math.min(1, u + 0.25) * Math.PI)];
        line(dot, x - r, y, x + r, y, "9"); line(dot, x, y - r, x, y + r, "9"); dot(x, y, "Y");
      }
    },
  },
  shield: {
    frames: 6, each: 110, loop: true, w: 22, h: 26, up: 16, outline: false,
    paint: (dot, u) => disc(dot, 0, 0, 20, (d, x, y) => (d > 0.9 ? (Math.floor((Math.atan2(y, x) / Math.PI + 1 + u) * 6) % 3 ? "o" : "Y") : d > 0.76 && x + y < -14 ? "Y" : d > 0.74 && (Math.floor(x) + Math.floor(y)) % 2 ? "o" : null), 1.18),
  },
  flame: {
    frames: 4, each: 90, loop: true, w: 16, h: 20, up: 6, outline: true,
    paint: (dot, _, i) => {
      for (let n = -2; n <= 2; n++) {
        const tall = (n ? 9 : 14) - Math.abs(n) * 1.5 + 5 * hash(i, n + 9);
        for (let y = 0; y < tall; y++) {
          // (Round at the foot, and the middle one nearest us, so together they ring its feet.)
          const [w, sway] = [3.6 * Math.min(1, 0.45 + y * 0.25) * (1 - y / tall), Math.sin(y * 0.6 + i * 1.6 + n) * 1.2];
          for (let x = -w; x <= w; x++) dot(n * 5.6 + x + sway, 9 - n * n * 1.3 - y, Math.abs(x) < w * 0.55 && y < tall * 0.45 ? "9" : y < tall * 0.68 ? "8" : "T");
        }
      }
    },
  },
  goo: {
    frames: 4, each: 160, loop: true, w: 25, h: 14, up: 0, outline: true,
    paint: (dot, _, i) => {
      disc(dot, 0, 0, 22, (d) => (d > 0.84 ? "G" : "H"), 0.48);
      for (let n = 0; n < 4; n++) ball(dot, -15 + n * 10, (n % 2 ? 6 : 3) - ((i + n) % 4) * 0.7, 1.2 + ((i + n) % 4) * 0.7, "HIJ");
    },
  },
};

/** How long each lasts, ms (the ones that loop go on), and whether it lies on the ground: drawn before the pieces, under their feet. */
export const EFFECTS = Object.fromEntries(Object.entries(DRAWINGS).map(([id, d]) => [id, { ms: d.frames * d.each, loop: !!d.loop, under: UNDER.has(id) }])) as Record<EffectId, { ms: number; loop: boolean; under: boolean }>;

const cell = (id: EffectId, i: number, side: Side) => {
  const d = DRAWINGS[id];
  return cellOf(`fx|${id}|${i}|${id === "shield" ? side : ""}`, () => {
    const [w, h] = [d.w * 2 + 2, d.h * 2 + 2];
    const rows = Array.from({ length: h }, () => new Array<string>(w).fill("."));
    d.paint((x, y, k) => { const [X, Y] = [Math.floor(x + d.w + 1), Math.floor(y + d.h + 1)]; if (X >= 0 && Y >= 0 && X < w && Y < h) rows[Y]![X] = k; }, i / d.frames, i);
    return rows.map((r) => r.join(""));
  }, colors(side), [d.w + 1, d.h + 1 + d.up], d.outline);
};

const crisp = (g: CanvasRenderingContext2D, draw: () => void, alpha = 1) => {
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.globalAlpha = was * alpha;
  g.imageSmoothingEnabled = false;
  draw();
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
};

/** Draws an effect at `t` ms, on a piece standing at (x, y); false once it's over. `big` makes it larger (a hero's landing, a Mega card's burst). */
export function drawEffect(g: CanvasRenderingContext2D, e: { id: EffectId; t: number; px: number; x: number; y: number; side?: Side; big?: number }): boolean {
  const d = DRAWINGS[e.id];
  const i = Math.floor(e.t / d.each);
  if (e.t < 0 || (i >= d.frames && !d.loop)) return e.t < 0;
  crisp(g, () => copy(g, cell(e.id, i % d.frames, e.side ?? 0), e.x, e.y, (e.px / ART) * (e.big ?? 1)));
  return true;
}

/** Lightning from one piece to another of its kind (the Fork's): a new shape every few frames, for `BOLT_MS`. */
export const BOLT_MS = 260;
export function drawBolt(g: CanvasRenderingContext2D, b: { x0: number; y0: number; x1: number; y1: number; t: number; px: number }): boolean {
  if (b.t < 0 || b.t >= BOLT_MS) return b.t < 0;
  const s = b.px / ART;
  const step = Math.floor(b.t / 45);
  const n = Math.max(3, Math.round(Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / (9 * s)));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const off = i === 0 || i === n ? 0 : (hash(i, step) - 0.5) * 12 * s;
    return [Math.round(b.x0 + ((b.x1 - b.x0) * i) / n + off), Math.round(b.y0 - 14 * s + ((b.y1 - b.y0) * i) / n + off * (i % 2 ? 1 : -1))] as const;
  });
  g.save();
  g.lineJoin = "miter";
  for (const [wide, color] of [[5, "#1a1214"], [3, "#4fd8ff"], [1.2, "#ffffff"]] as const) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.lineWidth = wide * s;
    g.strokeStyle = color;
    g.stroke();
  }
  g.restore();
  return true;
}

/** Our digits, 5 by 7. */
const DIGITS: Record<string, readonly string[]> = {
  "0": [".###.", "##.##", "##.##", "##.##", "##.##", "##.##", ".###."], "1": ["..##.", ".###.", "..##.", "..##.", "..##.", "..##.", ".####"],
  "2": [".###.", "##.##", "...##", "..##.", ".##..", "##...", "#####"], "3": ["####.", "...##", "...##", ".###.", "...##", "...##", "####."],
  "4": ["##.##", "##.##", "##.##", "#####", "...##", "...##", "...##"], "5": ["#####", "##...", "####.", "...##", "...##", "##.##", ".###."],
  "6": [".###.", "##...", "####.", "##.##", "##.##", "##.##", ".###."], "7": ["#####", "...##", "...##", "..##.", "..##.", ".##..", ".##.."],
  "8": [".###.", "##.##", "##.##", ".###.", "##.##", "##.##", ".###."], "9": [".###.", "##.##", "##.##", ".####", "...##", "...##", ".###."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."], "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
};
export const POINTS_MS = 900;
/** "+3" popping at the edge a piece crossed, in its side's metal: (x, y) is where it starts, and `down` sends it down the screen. */
export function drawPoints(g: CanvasRenderingContext2D, p: { points: number; side: Side; t: number; px: number; x: number; y: number; down?: boolean }): boolean {
  if (p.t < 0 || p.t >= POINTS_MS) return p.t < 0;
  const text = `${p.points < 0 ? "-" : "+"}${Math.abs(p.points)}`;
  const c = cellOf(`points|${text}|${p.side}`, () => {
    const rows = Array.from({ length: 9 }, () => ".");
    for (const ch of text) DIGITS[ch]!.forEach((r, y) => (rows[y + 1] += `${r.replaceAll("#", y < 2 ? "i" : y < 5 ? "h" : "g")}.`));
    return rows.map((r) => r.padEnd(text.length * 6 + 1, "."));
  }, colors(p.side), [Math.floor((text.length * 6 + 1) / 2), 5]);
  const u = p.t / POINTS_MS;
  const pop = u < 0.12 ? 0.6 + (u / 0.12) * 0.9 : u < 0.22 ? 1.5 - ((u - 0.12) / 0.1) * 0.5 : 1;
  const rise = (1 - (1 - u) ** 3) * 0.7 * p.px * (p.down ? 1 : -1);
  crisp(g, () => copy(g, c, p.x, p.y + rise, (p.px / ART) * 2 * pop), Math.min(1, (1 - u) * 3));
  return true;
}

/** One square of a card's wall, `worn` 0 (new) to 1 (about to fall), its foot in the middle at (x, y). */
export function drawWall(g: CanvasRenderingContext2D, w: { side: Side; px: number; x: number; y: number; worn?: number }): void {
  const worn = Math.max(0, Math.min(2, Math.floor((w.worn ?? 0) * 3)));
  crisp(g, () => copy(g, cellOf(`wall|${worn}|${w.side}`, () => wall(worn), colors(w.side), [20, 40], false), w.x, w.y, w.px / ART));
}
function wall(worn: number): string[] {
  const b = new Build();
  const stone: Paint = { ramp: "abcde", spots: (x, y, z) => {
    const [h, v] = [z * 11, (Math.abs(y) > 0.97 ? x : y) * 20];
    const row = Math.floor(h / 5.5);
    const off = (((v + (row % 2) * 6) % 12) + 12) % 12;
    return h - row * 5.5 < 0.9 || off < 0.9 ? "aab" : worn && Math.abs(v * 0.6 + Math.sin(h * 0.9) * 3 - (worn > 1 ? 4 : -7)) < 0.55 ? "k" : null;
  } };
  b.box("wall", [0, 0, 11], [20, 6, 11], stone);
  b.box("band", [0, 0, 20.5], [20, 6.6, 1.6], { ramp: "lmno" });
  for (const x of [-15, -5, 5, 15]) if (!(worn > 0 && x === 5) && !(worn > 1 && x === -15)) b.in(chain(move(x, 0, 25), spin(0), size(1)), () => b.box("wall", [0, 0, 0], [3.4, 6, 3], { ramp: "abcde" }));
  // Outlined over and under only, so squares of wall side by side are one wall.
  const rows = b.draw(40, 48, 20, 40, 0).rows;
  return rows.map((r, y) => [...r].map((c, x) => (c !== "." ? c : [rows[y - 1]?.[x], rows[y + 1]?.[x], r[x - 1], r[x + 1]].some((n) => n && n !== ".") ? "k" : ".")).join(""));
}

/** Makes every effect's pictures ahead, one a step. */
export const effectSteps = (): (() => void)[] => [
  ...(Object.keys(DRAWINGS) as EffectId[]).flatMap((id) => Array.from({ length: DRAWINGS[id].frames }, (_, i) => () => { cell(id, i, 0); if (id === "shield") cell(id, i, 1); })),
];
