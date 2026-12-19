/**
 * The Ultimate Sleigh Ride's drawings (Santa's ultimate; Eric's still, Dec 18: "it's got to have reindeer ... 2 reindeer next to each
 * other that pull it", and Santa "grabbing the reins of the reindeer ... as he's moving across the board"): his sleigh and the reins.
 * The two reindeer are santa-reindeer.ts; Santa at the reins is his own `drive` pose (characters/santa.ts). SantaSleigh.tsx puts them
 * together and moves them. (The Claus Crate's town ride "Santa's Sleigh", components/rides/santas-sleigh.tsx, is another thing.)
 *
 * The sleigh, side on, facing our right as Santa does. Two pictures, so Santa and his riders sit between them: `back` (the far wall's
 * rim and the seat) and `front` (the near wall, its gold trim and star, the runners); `spray` is the snow its runners throw up. Frame
 * 176 x 76; the ground under the runners at y = 73.
 *
 * The frame rate: every drawing here is still, made the first time it's read (lazyAnim) and drawn ahead with his other powers'
 * (SantaSleigh.tsx `prewarmSleigh`); nothing in this file runs while the sleigh moves.
 */
import type { Anim, Character } from "../../characters/sprite.ts";
import { lazyAnim } from "../../characters/sprite.ts";
import { REIN_POINTS, TEAM_GROUND } from "./santa-reindeer.ts";
import { kit, type Cv } from "./minions/kit.ts";

const W = 176;
const H = 76;
const GROUND = 73;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#2b1a24",
  // The sleigh's paint: lit, red, its shade, the deep shade (Santa's own suit reds).
  R: "#f4594c",
  r: "#d62b30",
  d: "#aa1b28",
  D: "#7d1322",
  // Gold: lit, gold, its shade.
  Y: "#ffe58a",
  g: "#f7c945",
  G: "#bf8a1f",
  // The seat's green cushion, lit and in shade.
  m: "#2f8f5b",
  M: "#58bb84",
  // Snow thrown up behind the runners.
  w: "#f0f4f9",
  s: "#ccd7e6",
};

/** The near wall's top edge (its rim) at x: a high curled back, a low middle to sit in, and a dash that sweeps up in front. */
function rim(x: number): number {
  if (x < 14) return 99;
  if (x <= 44) {
    const t = (x - 14) / 30; // the back: from its curl down to the seat
    return 12 + 26 * (1 - Math.pow(1 - t, 2.2));
  }
  if (x <= 124) return 38 + 2 * Math.sin(((x - 44) / 80) * Math.PI); // the middle, dipping a little
  if (x <= 158) {
    const t = (x - 124) / 34; // the dash
    return 38 - 16 * Math.pow(t, 1.7);
  }
  return 99;
}

/** Its bottom edge at x: flat, rounded up at both ends. */
function keel(x: number): number {
  if (x < 30) return 60 - Math.pow((30 - x) / 16, 2) * 22;
  if (x > 138) return 60 - Math.pow((x - 138) / 20, 2) * 24;
  return 60;
}

function wall(c: Cv, dx: number, dy: number, far: boolean): void {
  for (let x = 14; x <= 158; x++) {
    const top = Math.round(rim(x)) + dy;
    const bot = Math.round(keel(x)) + dy;
    if (bot < top) continue;
    for (let y = top; y <= bot; y++) {
      const t = (y - top) / Math.max(1, bot - top);
      let key = far ? (t < 0.5 ? "d" : "D") : t < 0.3 ? "R" : t < 0.78 ? "r" : "d";
      if (!far && y === bot) key = "D";
      K.put(c, x + dx, y, key);
    }
    if (!far) {
      // The gold trim along the rim, two pixels, lit on top.
      K.put(c, x + dx, top, "Y");
      K.put(c, x + dx, top + 1, "g");
      K.put(c, x + dx, top + 2, "G");
    }
  }
}

/** A small spiral: the curl at an end of the wall or of a runner. */
function curl(c: Cv, cx: number, cy: number, r: number, key: string, shade: string): void {
  K.oval(c, cx, cy, r, r, (u, v) => (u * u + v * v > 0.32 ? (v > 0.3 ? shade : key) : null));
  K.put(c, cx, cy, key);
}

function runners(c: Cv): void {
  // The long runner, two pixels thick, with a turned-up tail.
  for (let x = 12; x <= 148; x++) {
    K.put(c, x, GROUND - 1, "g");
    K.put(c, x, GROUND, "G");
  }
  K.line(c, 12, GROUND - 1, 7, GROUND - 5, "g");
  K.line(c, 12, GROUND, 6, GROUND - 5, "G");
  // Its front sweeps up and curls back over.
  let px = 148;
  let py = GROUND - 1;
  for (let i = 1; i <= 26; i++) {
    const a = (i / 26) * (Math.PI / 2);
    const x = 148 + Math.sin(a) * 18;
    const y = GROUND - 1 - (1 - Math.cos(a)) * 22;
    K.line(c, px, py, x, y, "g");
    K.line(c, px + 1, py + 1, x + 1, y + 1, "G");
    px = x;
    py = y;
  }
  curl(c, 162, GROUND - 27, 4.6, "g", "G");
  // Three struts from the keel down to the runner.
  for (const x of [34, 86, 134]) {
    const y0 = Math.round(keel(x)) + 1;
    K.box(c, x, y0, x + 1, GROUND - 2, "g");
    K.box(c, x + 2, y0, x + 2, GROUND - 2, "G");
    // A little brace toward the front.
    K.line(c, x + 3, y0 + 1, x + 9, GROUND - 2, "G");
  }
}

/** A five-point gold star on the near wall. */
function star(c: Cv, cx: number, cy: number): void {
  const rows = ["...Y...", "...g...", "YgggggY", ".ggggg.", "..ggg..", ".gg.gg.", ".G...G."];
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch !== "." && K.put(c, cx - 3 + i, cy - 3 + j, ch)));
}

function front(): Cv {
  const c = K.cv();
  runners(c);
  wall(c, 0, 0, false);
  // The curls: the back's rolls backward, the dash's rolls forward.
  curl(c, 13, 13, 5.2, "g", "G");
  curl(c, 160, 21, 5, "g", "G");
  // A gold line low along the wall, and the star.
  for (let x = 30; x <= 140; x++) K.put(c, x, 54, x % 9 === 3 ? "Y" : "G");
  star(c, 86, 47);
  return c;
}

function back(): Cv {
  const c = K.cv();
  wall(c, 3, -4, true);
  // The seat's cushion, seen over the near rim where nobody sits.
  K.box(c, 48, 36, 124, 39, "m");
  K.box(c, 48, 36, 124, 36, "M");
  return c;
}

/** Snow thrown up behind the runners as it rides. */
function spray(): Cv {
  const c = K.cv();
  const dots: [number, number, string][] = [[3, GROUND - 2, "w"], [1, GROUND - 6, "s"], [6, GROUND - 8, "w"], [0, GROUND - 1, "s"], [9, GROUND - 3, "w"], [4, GROUND - 11, "s"]];
  for (const [x, y, k] of dots) {
    K.put(c, x, y, k);
    K.put(c, x + 1, y, k);
    K.put(c, x, y + 1, k);
  }
  return c;
}

const one = (cvs: () => Parameters<typeof K.frame>[0]): Anim => lazyAnim(() => ({ loop: false, frames: [K.frame(cvs(), 200)] }));

export const SLEIGH: Character = {
  id: "santa-sleigh",
  name: "Santa's sleigh",
  w: W,
  h: H,
  foot: [88, GROUND],
  palette: PALETTE,
  halo: "#3a1c26",
  parts: K.parts,
  anims: { back: one(() => [back()]), front: one(() => [front()]), spray: one(() => [{ cv: spray(), outline: false }]) },
};

// ---- The rig: the sleigh, its team and whoever is aboard, in one box (SantaSleigh.tsx draws it; one pixel here is one of every
// drawing's). The sleigh's frame sits RIG.head under the box's top (room for Santa's hat); the team's frame starts RIG.teamX along,
// its ground on the sleigh's; Santa sits with his feet (his frame's foot) at RIG.santa, between the sleigh's two pictures; his riders
// in the back seat, shoulder to shoulder, each a square's size.

const HEAD = 40;
const TEAM_X = 172;
const TEAM_W = 96;
const PER_SQUARE = 41;
const RIM = HEAD + 37;
const seatY = (i: number): number => HEAD + 3 - (i % 2) * 2;
export const RIG = {
  w: TEAM_X + TEAM_W,
  h: HEAD + H,
  /** The ground under the runners and the hooves, from the box's top. */
  ground: HEAD + GROUND,
  /** The sleigh's frame's top left. */
  sleigh: [0, HEAD],
  /** The team's frame's top left. */
  team: [TEAM_X, HEAD + GROUND - TEAM_GROUND],
  /** Where Santa's feet go. */
  santa: [114, HEAD + 68],
  /** A rider's box's top left in the back seat (the i-th aboard), and its side: a square's, at RIG.perSquare. */
  seat: (i: number): readonly [number, number] => [11 + i * 19, seatY(i)],
  /** Sprite pixels to a square of the board: the still's size (a 41 px square on a small phone, the drawings one to one). */
  perSquare: PER_SQUARE,
  /** The near side's rim over the seats, from the box's top (its curl at the back aside): what's below it in a seat is hidden. */
  rim: RIM,
  /**
   * How much of a seated rider's box the near side hides (its foot, below the rim), in the rig's pixels. A rider in the air is drawn
   * over the rig, so its hop meets the seat that much higher, standing on the rim (SantaSleigh.tsx seatInAir).
   */
  sunk: (i: number): number => seatY(i) + PER_SQUARE - RIM,
} as const;

// ---- The reins and the traces, the rig's size, over everything (the traces under the team): from Santa's mittens to each reindeer's
// collar and on to its halter's ring; with nobody aboard, both looped on the dash, slack. The team gallops or stands; each has its own.

const KR = kit(RIG.w, RIG.h);
const LEATHER: Record<string, string> = { l: "#3a2616", L: "#60422a" };
type Gait = keyof typeof REIN_POINTS;

function reins(gait: Gait, held: boolean): Cv {
  const c = KR.cv();
  const pts = REIN_POINTS[gait];
  const hands: readonly (readonly [number, number])[] = held ? [[155, HEAD + 24], [153, HEAD + 19]] : [[161, HEAD + 17], [161, HEAD + 17]];
  const sag = held ? 2 : 7;
  // (The far rein first: the near one crosses over it.)
  for (const k of [1, 0] as const) {
    const [hx, hy] = hands[k]!;
    const [cx, cy] = [pts.collar[k][0] + RIG.team[0], pts.collar[k][1] + RIG.team[1]];
    const [rx, ry] = [pts.ring[k][0] + RIG.team[0], pts.ring[k][1] + RIG.team[1]];
    const key = k === 0 ? "l" : "L";
    let [px, py] = [hx, hy];
    for (let t = 1; t <= 8; t++) {
      const [x, y] = [hx + ((cx - hx) * t) / 8, hy + ((cy - hy) * t) / 8 + sag * 4 * (t / 8) * (1 - t / 8)];
      KR.line(c, px, py, x, y, key);
      [px, py] = [x, y];
    }
    KR.line(c, px, py, rx, ry, key);
  }
  return c;
}

/** The traces: one line from the sleigh's dash to the harness. */
function traces(): Cv {
  const c = KR.cv();
  KR.line(c, 164, HEAD + 50, RIG.team[0] + 44, RIG.team[1] + 70, "l");
  return c;
}

const line = (cv: () => Cv): Anim => lazyAnim(() => ({ loop: false, frames: [KR.frame([{ cv: cv(), outline: false }], 200)] }));

export const REINS: Character = {
  id: "santa-reins",
  name: "Santa's reins",
  w: RIG.w,
  h: RIG.h,
  foot: [RIG.santa[0], RIG.ground],
  palette: LEATHER,
  halo: "#3a1c26",
  parts: KR.parts,
  anims: { traces: line(traces), heldRun: line(() => reins("run", true)), heldStand: line(() => reins("stand", true)), looseRun: line(() => reins("run", false)), looseStand: line(() => reins("stand", false)) },
};
