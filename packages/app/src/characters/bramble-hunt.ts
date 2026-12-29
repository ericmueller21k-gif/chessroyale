/**
 * Bramble's hunt: where the wild bear is and what he does at each moment of the catch, from his place to the piece and back (`huntAt`; its
 * stretches: `HUNT` in bramble-show.ts). Here, out of bramble-show.ts, because it reads his drawing: that file is on the first load.
 */
import { BRAMBLE_BEATS } from "@chessroyale/chess";
import { HUNT, TORN_MS } from "../bramble-show.ts";
import { BRAMBLE_WILD } from "./bramble-circus-wild.ts";
import { BRAMBLE_JAWS, WILD_LEAP, wildLanding, wildStand, type WildPage } from "./bramble-wild.ts";

const B = BRAMBLE_BEATS;
const msOf = (anim: string) => BRAMBLE_WILD.anims[anim]!.frames.reduce((t, f) => t + f.ms, 0);
/** In the bite: the piece leaves its square for his jaws, they shut on it, and it's eaten (its honey torn). */
const TAKE_AT = 80;
const SHUT_AT = 140;
const EATEN_AT = 330 + 455 + 90;
/** When the board's own piece goes (its hunt's ms). */
export const PIECE_OFF_AT = HUNT.bite + TAKE_AT;
/** When he has his jar and wand again: the frame he takes them up. */
export const THINGS_BACK_AT = HUNT.settle + 860;

/** How long he takes to grow, once down on the board. */
const GROW_MS = 120;

type Point = { x: number; y: number };
export interface HuntShow {
  /** His foot, page px, and whether he faces our left (as he's drawn) or our right. */
  x: number;
  y: number;
  left: boolean;
  anim: string;
  /** Page px a pixel of his art. */
  k: number;
  /** When it began, ms into the hunt. */
  since: number;
  /** The caught piece in his jaws: its middle, its tilt (degrees), and whether its honey is coming off. */
  prey: (Point & { tilt: number; torn: number | null }) | null;
  /** His own figure again (a hunt told in stills). */
  himself?: true;
}
const part = (a: number, b: number, u: number) => a + (b - a) * Math.max(0, Math.min(1, u));
const ease = (u: number) => {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
};

/**
 * The hunt at `t` ms: from his foot beside his name (`home`) to the piece whose middle is at `at`, his art at `small` px a pixel, on `page`
 * (wildLanding, wildStand: whole on the page, never over his name). `still` (reduced motion): two stills, wild where he comes down and
 * with the piece in his jaws, then himself. `k`: his scale on the board, when it's bigger than the scale he stands at (`small`): he grows once he's
 * down, clear of the words, and shrinks before he's back up.
 */
export function huntAt(t: number, home: Point, at: Point, small: number, page: WildPage, still = false, k = small): HuntShow {
  const land = wildLanding(home, k, page);
  const stand = wildStand(at, k, page);
  const jaws = (anim: string, since: number): Point & { tilt: number } => {
    const frames = BRAMBLE_WILD.anims[anim]!.frames;
    let i = 0;
    for (let end = frames[0]!.ms; t - since >= end && i < frames.length - 1; ) end += frames[++i]!.ms;
    const [jx, jy, tilt] = BRAMBLE_JAWS[anim]![i]!;
    const way = stand.turned ? 1 : -1;
    return { x: stand.x + way * jx * k, y: stand.y + jy * k, tilt: way * tilt };
  };
  if (still) {
    if (t < HUNT.bite) return { ...land, left: false, anim: "stillChange", since: 0, prey: null, k };
    const [jx, jy, tilt] = BRAMBLE_JAWS.grab![2]!;
    const way = stand.turned ? 1 : -1;
    const prey = t >= PIECE_OFF_AT && t < HUNT.calm ? { x: stand.x + way * jx * k, y: stand.y + jy * k, tilt: way * tilt, torn: null } : null;
    return { x: stand.x, y: stand.y, left: stand.turned, anim: "stillBite", since: HUNT.bite, prey, k, ...(t >= HUNT.calm ? { himself: true as const } : {}) };
  }
  if (t < HUNT.run) {
    const u = (t - WILD_LEAP.from) / (WILD_LEAP.to - WILD_LEAP.from);
    return { x: part(home.x, land.x, u), y: part(home.y, land.y, ease(u)), left: false, anim: "turn", since: 0, prey: null, k: part(small, k, (t - WILD_LEAP.to) / GROW_MS) };
  }
  if (t < HUNT.bite) {
    const u = ease((t - HUNT.run) / B.run);
    return { x: part(land.x, stand.x, u), y: part(land.y, stand.y, u), left: stand.x < land.x - 1, anim: "charge", since: HUNT.run, prey: null, k };
  }
  const there = { x: stand.x, y: stand.y, left: stand.turned, k };
  if (t < HUNT.calm) {
    const into = t - HUNT.bite;
    const [anim, since] = into < 330 ? [stand.bite, 0] : into < 785 ? ["thrash", 330] : ["devour", 785];
    const torn = into >= EATEN_AT ? HUNT.bite + EATEN_AT : null;
    let prey: HuntShow["prey"] = null;
    if (into >= TAKE_AT && into < EATEN_AT + TORN_MS) {
      const j = jaws(anim, HUNT.bite + since);
      const u = (into - TAKE_AT) / (SHUT_AT - TAKE_AT);
      prey = { x: part(at.x, j.x, u), y: part(at.y, j.y, u), tilt: part(0, j.tilt, u), torn };
    }
    return { ...there, anim, since: HUNT.bite + since, prey };
  }
  if (t < HUNT.back) return { ...there, anim: "calm", since: HUNT.calm, prey: null };
  if (t < HUNT.settle) {
    const u = ease((t - HUNT.back) / B.back);
    return { x: part(stand.x, land.x, u), y: part(stand.y, land.y, u), left: stand.x > land.x + 1, anim: "lope", since: HUNT.back, prey: null, k };
  }
  // (Himself again in size before he's up beside his name, for the same reason.)
  const u = (t - HUNT.settle) / WILD_LEAP.back;
  return { x: part(land.x, home.x, u), y: part(land.y, home.y, ease((u - 0.35) / 0.65)), left: false, anim: "settle", since: HUNT.settle, prey: null, k: part(k, small, u / 0.4) };
}

/** The hunt's own lengths against his art's (a test keeps them the same). */
export const huntLengths = () => ({ turn: msOf("turn"), bite: msOf("grab") + msOf("thrash") + msOf("devour"), reach: msOf("reach") + msOf("thrash") + msOf("devour"), calm: msOf("calm") + msOf("settle") });
