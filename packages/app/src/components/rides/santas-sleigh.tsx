// Santa's Sleigh (Dec 17; Eric: "take the current sleigh ride we have, and we'll just make a secret one ... a variation"): the Candy Cane
// Sled's rig (ginger-sled.tsx: its motion tables, poses, frames and views, copied as they are, so it moves exactly as the sled does), drawn
// as Santa's sleigh: a body with a scrolled backrest and a swan-neck dash, runners, struts and trim, and his sack of toys peeking over the
// back. Only from the Claus Crate (core crates.ts `only`). Notes: docs/decisions/2026-12-17-claus-crate.md.
// Colors (Eric, Dec 18: "Keep it always red but the ski thing at the bottom can change color and the gold accent."): the body is always
// Santa's red; the runners, struts and trim take the rolled color (`sleighColors`), and a Red or Yellow roll keeps them gold.
import { itemColor } from "@chessroyale/core";
import type { RiderDraft, RiderProps, RiderViewDraft, TrailProps } from "./kit.ts";
import { Region, LINE, darken, lighten, lw, type Paint } from "../item-paint.tsx";

const INK = "#1d1d1f";
const GOLD = "#f2c14e";
const GOLD_HI = "#fff0b8";
const GOLD_DK = "#a87a14";
/** Santa's red: the Red roll's own color, the body's whatever the roll. */
const RED = itemColor("red").hex;
const SACK = "#9a6a3a";
const SACK_DK = "#6f4a26";

/* ---------- motion tables (the Candy Cane Sled's) ---------- */
const IDLE_MS = [220, 220, 220, 220, 220, 220, 220, 220, 220, 220, 220, 220];
const IDLE_DY = [0, 0, 0.3, 0.6, 0.6, 0.3, 0, 0, 0, 0, 0, 0];
const IDLE_PY = [0, 0, 0.2, 0.6, 0.9, 0.7, 0.3, 0, 0, 0, 0, 0];

const MOVE_MS = [70, 70, 70, 70, 70, 70, 70, 80, 90, 100, 110, 110];
const MOVE_DX = [0, 4, 12, 24, 38, 54, 69, 82, 92, 98, 101, 100];
const MOVE_TILT = [0, -4, -7, -6, -4, -3, -2, 0, 3, 8, 9, 3];
const MOVE_PY = [0, 0.4, 0.2, 0, 0.3, 0, 0.3, 0, 0, -0.4, -0.6, 0];

/* ---------- shapes ---------- */
// The body from the side: a scrolled backrest at the rear (left), the seat's rail at y 58, and at the front (right) a swan-neck dash
// that curls back over itself.
const BODY =
  "M7 47 C5 37 12 31 18 33 C24 35 24 42 22 47 L22 58 L74 58 C80 58 83 53 85 47 C87 40 95 37 99 42 C102 46 99 51 95 51 L93 67 C92 77 88 82 80 82 L16 82 C10 82 7 78 7 72 Z";
const STRUTS = ["M25 80 L31 80 L31 90 L25 90 Z", "M66 80 L72 80 L72 90 L66 90 Z"];
// The runner: a gold rail, its front curling up and back, as the sled's.
const RUNNER = "M7 92 L82 92 C96 92 102 82 100 74 C98 66 88 66 88 73";
// Gold trim: the rail's edge up the dash, the bottom edge, the two scrolls and a filigree in the middle of the side.
const TRIM = [
  "M22 60.5 L74 60.5 C80 60.5 84.5 56 86.5 50",
  "M12 78.5 L86 78.5",
  "M9.5 47 C8 39 13 35 17.5 36.5 C21 38 21 42 19.5 45",
  "M88.5 46 C90.5 41 95 40.5 97 43.5 C98.5 46.5 96 48.5 94 47.5",
  "M38 72 C38 66 46 65 48 69 C49 72 45 73.5 44 71.5",
  "M62 72 C62 66 54 65 52 69 C51 72 55 73.5 56 71.5",
];
// Santa's sack over the backrest, tied at the top.
const SACK_BAG = "M4 38 C2 30 5 24 10 23 L12 20 L18 20 L19 23 C25 24 27 30 25 38 Z";

/** The trim's colors: its own (`c`), a light shade for the runners' glint and the sparkles (`hi`), a dark one for the far side (`dk`). */
export interface Trim {
  c: string;
  hi: string;
  dk: string;
}

/** The runners' and trim's colors for a roll: gold for Red (the standard roll, on the red body) and Yellow (the gold's own color); else the roll's, with its shades. */
export function sleighColors(color: string): Trim {
  const c = itemColor(color);
  if (c.id === "red" || c.id === "yellow") return { c: GOLD, hi: GOLD_HI, dk: GOLD_DK };
  // (A very dark roll, Midnight, is lifted a shade, so its thin trim still shows against the ink edge; the roll itself shades the far side.)
  if (luma(c.hex) < 0.2) return { c: lighten(c.hex, 0.24), hi: lighten(c.hex, 0.6), dk: c.hex };
  return { c: c.hex, hi: lighten(c.hex, 0.6), dk: darken(c.hex, 0.32) };
}

/** A color's brightness, 0 (black) to 1 (white). */
function luma(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const trimOf = (p: Paint) => sleighColors(p.finish.color);

/** The body's paint: the item's paint (its purity's blotches, shade and shine) in Santa's red, whatever the roll. */
const redPaint = (p: Paint): Paint => ({ ...p, fill: RED, hex: RED, blotch: darken(RED, 0.42) });

/** A trim line with its ink edge (trim, a scroll, a runner): `w` the trim's width. */
function Gold({ d, t, w = 2.4, dim }: { d: string; t: Trim; w?: number; dim?: boolean }) {
  return (
    <g>
      <path d={d} fill="none" stroke={INK} stroke-linecap="round" stroke-linejoin="round" {...lw(w + 2.6)} />
      <path d={d} fill="none" stroke={dim ? t.dk : t.c} stroke-linecap="round" stroke-linejoin="round" {...lw(w)} />
    </g>
  );
}

/** A runner: a thick rail with a pale glint along its top. */
function Rail({ d, t, dim }: { d: string; t: Trim; dim?: boolean }) {
  return (
    <g>
      <path d={d} fill="none" stroke={INK} stroke-linecap="round" stroke-linejoin="round" style="stroke-width: calc(5.5px + var(--sw, 1) * 3px)" />
      <path d={d} fill="none" stroke={dim ? t.dk : t.c} stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
      {!dim && <path d={d} fill="none" stroke={t.hi} stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -1.4)" opacity="0.8" />}
    </g>
  );
}

function Sack({ t }: { t: Trim }) {
  return (
    <g>
      <path d={SACK_BAG} fill={SACK} {...LINE} {...lw(2.2)} />
      <path d="M8 33 C12 35 18 35 22 32" fill="none" stroke={SACK_DK} stroke-linecap="round" {...lw(1.4)} />
      <path d="M10.5 23.5 L20 23.5" fill="none" stroke={INK} stroke-linecap="round" {...lw(4.2)} />
      <path d="M10.5 23.5 L20 23.5" fill="none" stroke={t.c} stroke-linecap="round" {...lw(2)} />
    </g>
  );
}

const star = (x: number, y: number, s: number) => {
  const k = s * 0.28;
  return `M${x} ${y - s} L${x + k} ${y - k} L${x + s} ${y} L${x + k} ${y + k} L${x} ${y + s} L${x - k} ${y + k} L${x - s} ${y} L${x - k} ${y - k} Z`;
};

/** A glint on the trim (its idle's), as the sled's sparkle, in the trim's light shade. */
function Glint({ x, y, s, t }: { x: number; y: number; s: number; t: Trim }) {
  return (
    <g>
      <circle cx={x} cy={y} r={s * 0.9} fill={t.hi} opacity="0.45" />
      <path d={star(x, y, s)} fill="#ffffff" stroke={INK} stroke-linejoin="round" {...lw(1.3)} />
    </g>
  );
}

function Snowflake({ x, y, r, rot }: { x: number; y: number; r: number; rot: number }) {
  let d = "";
  for (let i = 0; i < 3; i++) {
    const a = ((rot + i * 60) * Math.PI) / 180;
    const cx = Math.cos(a) * r, cy = Math.sin(a) * r;
    d += `M${(x - cx).toFixed(2)} ${(y - cy).toFixed(2)} L${(x + cx).toFixed(2)} ${(y + cy).toFixed(2)} `;
  }
  return (
    <g>
      <path d={d} fill="none" stroke={INK} stroke-linecap="round" {...lw(3)} />
      <path d={d} fill="none" stroke="#f4fbff" stroke-linecap="round" {...lw(1.3)} />
    </g>
  );
}

/** The body's light on its upper side and shade at its foot, as the sled's. */
const BODY_LIGHT = (
  <g>
    <path d="M6 60 L100 60 L100 66 L6 66 Z" fill="#fff" opacity="0.14" />
    <path d="M6 76 L100 76 L100 84 L6 84 Z" fill="#000" opacity="0.12" />
  </g>
);

/* ---------- the side view ---------- */
function Back({ p }: RiderProps) {
  const t = trimOf(p);
  return (
    <g>
      {/* the far runner and its struts, a step up and back */}
      <g transform="translate(-3 -3)">
        <path d={STRUTS[0]!} fill={t.dk} {...LINE} {...lw(2)} />
        <path d={STRUTS[1]!} fill={t.dk} {...LINE} {...lw(2)} />
        <Rail d={RUNNER} t={t} dim />
      </g>
      {/* his sack, behind the backrest */}
      <Sack t={t} />
    </g>
  );
}

function Front({ p, anim, f }: RiderProps) {
  const t = trimOf(p);
  const glint =
    anim === "idle"
      ? f === 3
        ? { x: 42, y: 60.5, s: 6 }
        : f === 4
          ? { x: 42, y: 60.5, s: 2.8 }
          : f === 7
            ? { x: 15, y: 36, s: 5.4 }
            : f === 8
              ? { x: 15, y: 36, s: 2.4 }
              : null
      : null;
  const flake = anim === "idle" ? { x: 90 + Math.sin(f * 0.8) * 4 - f * 0.3, y: -4 + f * 5.5, r: f >= 11 ? 2.2 : 3.2, rot: f * 15 } : null;
  const spray = anim === "move" && (f === 9 || f === 10);
  return (
    <g>
      {STRUTS.map((d) => (
        <path key={d} d={d} fill={t.c} {...LINE} {...lw(2)} />
      ))}
      <Region p={redPaint(p)} name="body" d={[BODY]} over={BODY_LIGHT} />
      {TRIM.map((d) => (
        <Gold key={d} d={d} t={t} />
      ))}
      <Rail d={RUNNER} t={t} />
      {glint && <Glint {...glint} t={t} />}
      {flake && <Snowflake {...flake} />}
      {spray && (
        <g opacity={f === 9 ? 1 : 0.7}>
          <circle cx={f === 9 ? 101 : 103} cy={f === 9 ? 90 : 87} r={f === 9 ? 2.6 : 3.4} fill="#fff" stroke={INK} {...lw(1.4)} />
          <circle cx={f === 9 ? 97 : 99} cy={f === 9 ? 86 : 83} r={f === 9 ? 1.8 : 2.4} fill="#fff" stroke={INK} {...lw(1.4)} />
        </g>
      )}
    </g>
  );
}

/* ---------- front and back views (end-on) ---------- */
// the runners seen end-on: a gold post with its curl outward at the top
const END_RUNNERS = ["M25 93 L25 74 C25 64 15 63 14 70", "M75 93 L75 74 C75 64 85 63 86 70"];
const END_STRUTS = ["M30 80 L37 80 L37 90 L30 90 Z", "M63 80 L70 80 L70 90 L63 90 Z"];
const END_ROLL = [0, 0, 0.8, 0, -0.8, 0, 0.8, 0, -0.5, 0, 0, 0];
const END_DY = [0, 0.4, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.5, 0.2];

// front view: the dash's face, its two scrolls at the top corners, and the seat's tub running away behind the pawn to the backrest
const FN_PANEL = "M18 62 Q18 57 24 57 L76 57 Q82 57 82 62 L82 74 Q82 82 74 82 L26 82 Q18 82 18 74 Z";
const FN_SCROLLS = ["M21 60 C16 53 19 46 25 47 C29.5 48 29 53.5 25.5 53.5", "M79 60 C84 53 81 46 75 47 C70.5 48 71 53.5 74.5 53.5"];
const FN_TUB = "M20 62 L23 46 Q24 37 34 37 L66 37 Q76 37 77 46 L80 62 Z";
const FN_TUB_IN = "M25.5 62 L27.5 49 Q28.5 43 36 43 L64 43 Q71.5 43 72.5 49 L74.5 62 Z";
const FN_RIM = "M23.5 54 L25 46.5 Q26 40 34 40 L66 40 Q74 40 75 46.5 L76.5 54";
// back view: the backrest wall (near), and the tub running away to the dash (far), its curl showing over the far end
const BK_PANEL = "M20 57 Q20 50 27 50 L73 50 Q80 50 80 57 L80 74 Q80 82 72 82 L28 82 Q20 82 20 74 Z";
const BK_TUB = "M20 60 L23 44 Q24 36 32 36 L68 36 Q76 36 77 44 L80 60 Z";
const BK_TUB_IN = "M25.5 60 L27.5 46 Q28.5 41 34 41 L66 41 Q71.5 41 72.5 46 L74.5 60 Z";
const BK_RIM = "M23 54 L24.5 45 Q26 39 33 39 L67 39 Q74 39 75.5 45 L77 54";
const BK_SCROLLS = ["M22 56 C18 50 20 44 26 45 C30 46 29.5 51 26 51", "M78 56 C82 50 80 44 74 45 C70 46 70.5 51 74 51"];

function endGlint(anim: string, f: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  if (anim !== "idle") return null;
  if (f === 3) return { ...a, s: 6 };
  if (f === 4) return { ...a, s: 2.8 };
  if (f === 7) return { ...b, s: 5.4 };
  if (f === 8) return { ...b, s: 2.4 };
  return null;
}

function endFlake(anim: string, f: number, step: number) {
  return anim === "idle" ? { x: 78 + Math.sin(f * 0.8) * 4 - f * 0.3, y: -4 + f * step, r: f >= 11 ? 2.2 : 3.2, rot: f * 15 } : null;
}

// at the stop, a little spray flies off the two curls
function CurlSpray({ f }: { f: number }) {
  if (f !== 9 && f !== 10) return null;
  const a = f === 9;
  return (
    <g opacity={a ? 1 : 0.7}>
      {[-1, 1].map((s) => (
        <g key={s}>
          <circle cx={50 + s * (a ? 39 : 42)} cy={a ? 64 : 61} r={a ? 2.6 : 3.4} fill="#fff" stroke={INK} {...lw(1.4)} />
          <circle cx={50 + s * (a ? 35 : 37)} cy={a ? 60 : 56.5} r={a ? 1.8 : 2.4} fill="#fff" stroke={INK} {...lw(1.4)} />
        </g>
      ))}
    </g>
  );
}

const END_LIGHT = (top: number) => (
  <g>
    <path d={`M10 ${top} L92 ${top} L92 ${top + 7} L10 ${top + 7} Z`} fill="#fff" opacity="0.14" />
    <path d="M10 76 L92 76 L92 84 L10 84 Z" fill="#000" opacity="0.12" />
  </g>
);

function FrontViewBack({ p }: RiderProps) {
  return (
    <g>
      <Region p={redPaint(p)} name="backrest" d={[FN_TUB]} over={<path d={FN_TUB_IN} fill="#000" opacity="0.24" />} />
      <path d={FN_TUB_IN} fill="none" stroke={INK} stroke-linejoin="round" {...lw(1.6)} />
      <Gold d={FN_RIM} t={trimOf(p)} w={2} />
    </g>
  );
}

function FrontViewFront({ p, anim, f }: RiderProps) {
  const t = trimOf(p);
  const glint = endGlint(anim, f, { x: 40, y: 60 }, { x: 25, y: 47 });
  const flake = endFlake(anim, f, 5.5);
  return (
    <g>
      {END_STRUTS.map((d) => (
        <path key={d} d={d} fill={t.c} {...LINE} {...lw(2)} />
      ))}
      <Region p={redPaint(p)} name="dash" d={[FN_PANEL]} over={END_LIGHT(58)} />
      {FN_SCROLLS.map((d) => (
        <Gold key={d} d={d} t={t} />
      ))}
      <Gold d="M22 60.5 L78 60.5" t={t} />
      <Gold d="M22 78 L78 78" t={t} />
      <Gold d="M38 72 C38 66 46 65 48 69 C49 72 45 73.5 44 71.5" t={t} w={2} />
      <Gold d="M62 72 C62 66 54 65 52 69 C51 72 55 73.5 56 71.5" t={t} w={2} />
      {END_RUNNERS.map((d) => (
        <Rail key={d} d={d} t={t} />
      ))}
      {glint && <Glint {...glint} t={t} />}
      {flake && <Snowflake {...flake} />}
      {anim === "move" && <CurlSpray f={f} />}
    </g>
  );
}

function BackViewBack({ p }: RiderProps) {
  return (
    <g>
      <Region p={redPaint(p)} name="nose" d={[BK_TUB]} over={<path d={BK_TUB_IN} fill="#000" opacity="0.24" />} />
      <path d={BK_TUB_IN} fill="none" stroke={INK} stroke-linejoin="round" {...lw(1.6)} />
      <Gold d={BK_RIM} t={trimOf(p)} w={2} />
    </g>
  );
}

function BackViewFront({ p, anim, f }: RiderProps) {
  const t = trimOf(p);
  const glint = endGlint(anim, f, { x: 62, y: 53 }, { x: 26, y: 46 });
  const flake = endFlake(anim, f, 4.8);
  return (
    <g>
      {END_STRUTS.map((d) => (
        <path key={d} d={d} fill={t.c} {...LINE} {...lw(2)} />
      ))}
      {END_RUNNERS.map((d) => (
        <Rail key={d} d={d} t={t} />
      ))}
      <Region p={redPaint(p)} name="backrest" d={[BK_PANEL]} over={END_LIGHT(51)} />
      {BK_SCROLLS.map((d) => (
        <Gold key={d} d={d} t={t} />
      ))}
      <Gold d="M24 53.5 L76 53.5" t={t} />
      <Gold d="M23 78 L77 78" t={t} />
      <Gold d="M38 70 C38 64 46 63 48 67 C49 70 45 71.5 44 69.5" t={t} w={2} />
      <Gold d="M62 70 C62 64 54 63 52 67 C51 70 55 71.5 56 69.5" t={t} w={2} />
      {glint && <Glint {...glint} t={t} />}
      {flake && <Snowflake {...flake} />}
      {anim === "move" && <CurlSpray f={f} />}
    </g>
  );
}

const endPose = (lean: (tilt: number) => number) => (anim: "idle" | "move", f: number) =>
  anim === "idle"
    ? { dx: 0, dy: IDLE_DY[f]! ?? 0, pawnX: 0, pawnY: -4 + (IDLE_PY[f]! ?? 0), cut: 66 }
    : {
        dx: 0,
        dy: END_DY[f]! ?? 0,
        pawnX: 0,
        pawnY: -4 + (MOVE_PY[f]! ?? 0) + lean(MOVE_TILT[f]! ?? 0),
        pawnTilt: END_ROLL[f]! ?? 0,
        cut: 66,
      };

const frontView: RiderViewDraft = {
  frame: [4, 10, 92, 90],
  idle: { ms: IDLE_MS },
  move: { ms: MOVE_MS },
  // leaning back tips the head away (a little lower); the lurch at the stop tips it toward us (lower still)
  pose: endPose((t) => (t < 0 ? -t * 0.1 : t * 0.22)),
  Back: FrontViewBack,
  Front: FrontViewFront,
};

const backView: RiderViewDraft = {
  frame: [4, 10, 92, 90],
  idle: { ms: IDLE_MS },
  move: { ms: MOVE_MS },
  // from behind, leaning back tips the head toward us (lower); the lurch tips it away
  pose: endPose((t) => (t < 0 ? -t * 0.2 : t * 0.05)),
  Back: BackViewBack,
  Front: BackViewFront,
};

export const santasSleigh: RiderDraft = {
  id: "santas-sleigh",
  name: "Santa's Sleigh",
  tier: "mythic",
  description: "Santa's own red sleigh. The reindeer stayed home, so it runs on holiday cheer.",
  frame: [0, 10, 106, 90],
  idle: { ms: IDLE_MS },
  move: { ms: MOVE_MS },
  pose: (anim, f) =>
    anim === "idle"
      ? { dx: 0, dy: IDLE_DY[f]! ?? 0, pawnX: 3, pawnY: -4 + (IDLE_PY[f]! ?? 0), cut: 66 }
      : { dx: MOVE_DX[f]! ?? 0, dy: 0, pawnX: 3, pawnY: -4 + (MOVE_PY[f]! ?? 0), pawnTilt: MOVE_TILT[f]! ?? 0, cut: 66 },
  Back,
  Front,
  views: { front: frontView, back: backView },
  trail: { ms: [160, 160, 160, 170], w: 34, h: 28, Mark: SleighTrack },
};

/* ---------- trail: two runner tracks with glints in the runners' color ---------- */
const TRACK_EDGE = "#8f9aa6";
const TRACK_SNOW = "#eef2f6";
function SleighTrack({ p, f, view, n }: TrailProps) {
  const t = trimOf(p);
  const glints = [t.c, "#ffffff", t.hi, t.c];
  const side = view === "side";
  const trackO = [1, 0.72, 0.45, 0.2][f]! ?? 0;
  const glintO = [1, 0.9, 0.4, 0][f]! ?? 0;
  const lines = side ? ["M-16 -4.5 L16 -4.5", "M-16 4.5 L16 4.5"] : ["M-7 -12 L-7 12", "M7 -12 L7 12"];
  const flip = n % 2 ? -1 : 1;
  const pts: [number, number][] = side
    ? [[-11, 0], [-2, flip * 9], [6, -flip * 0.5], [13, -flip * 9]]
    : [[0, -9], [flip * 12, -1], [-flip * 0.5, 4], [-flip * 12, 10]];
  return (
    <g>
      <g opacity={trackO}>
        {lines.map((d) => (
          <path key={d} d={d} fill="none" stroke={TRACK_EDGE} stroke-linecap="round" {...lw(4.4)} />
        ))}
        {lines.map((d) => (
          <path key={d + "i"} d={d} fill="none" stroke={TRACK_SNOW} stroke-linecap="round" {...lw(2.2)} />
        ))}
      </g>
      {glintO > 0 && (
        <g opacity={glintO}>
          {pts.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={f === 2 ? 1.2 : 1.6} fill={glints[i]!} stroke={INK} {...lw(0.9)} />
          ))}
        </g>
      )}
    </g>
  );
}
