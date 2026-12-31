/**
 * A champion on the board, moved by code: his drawing (figures/heroes) has him breathing, struck, striking and beaten, and everything
 * between is here: his steps, turning round, the blow that knocks him back, gathering himself for his ult and going down.
 */
import type { ChampionId, Side } from "@chessroyale/chess/rush";
import { copy } from "../figures/figure.ts";
import { heroFaces, heroMs, heroPic, heroStrike, type HeroAnim, type HeroLook } from "../figures/index.ts";
import { EDGE, along, easeIn, easeOut, mix } from "./ease.ts";
import { FEET } from "./types.ts";

/** How he gets about: `stride` squares a step, `high` how far he comes off the ground, `tilt` radians to each side. `floats`: he never touches it. */
interface Gait { stride: number; high: number; tilt: number; floats?: true }
const WADDLE: Gait = { stride: 0.32, high: 0.1, tilt: 0.09 };
const HEAVY: Gait = { stride: 0.36, high: 0.06, tilt: 0.065 };
const HOPS: Gait = { stride: 0.5, high: 0.22, tilt: 0.03 };
const FLOATS: Gait = { stride: 0.9, high: 0.05, tilt: 0.03, floats: true };
const GAITS: Partial<Record<ChampionId, Gait>> = { alfil: HEAVY, bigboy: HEAVY, zebra: HEAVY, santa: HEAVY, hopper: HOPS, stranger: FLOATS };
export const DROP_MS = 600;
const LANDS = 360;
export const DOWN_MS = 1100;
const TURN_MS = 170;
const HURT_MS = 320;
export const JAB_AFTER = 210;
const JAB_MS = 200;
/** The rules do a passive the moment it goes off: his move for it is already this near its strike, ms. */
const NEAR = 70;

const NEVER = -1e9;
/** What he did lately (ms), and how he's moving. */
export class Body {
  /** Where he is, in thousandths of a square, and how far he has walked, in squares. */
  went = 0;
  /** 0 standing, 1 walking, eased. */
  moving = 0;
  face: 1 | -1 = 1;
  turned = NEVER;
  hurt = NEVER;
  /** How hard, 0 to 1. */
  blow = 0;
  /** Whom he hits back at, once the blow is past: which way, a square long at most. */
  jab = { at: NEVER, x: 0, y: 0 };
  /** His ult began, and when its last part so far came: more than one for its shots and beams. */
  ult = NEVER;
  ultLands = NEVER;
  /** Some of it is still to come. */
  busy = false;
  /** His passive last landed. */
  passive = NEVER;
  landed = false;
  /** His leap onto a piece and back: when, how long each way, and how far, in the rules' places. */
  hop: { at: number; out: number; back: number; dx: number; dy: number } | null = null;
  constructor(readonly id: number, readonly champ: ChampionId, readonly side: Side, readonly born: number) {
    this.face = 1;
  }
  /** Turns round to this side. `now` left out: he's there at once (he's about to strike). */
  look(way: number, now?: number): void {
    const to = way > 0 ? 1 : -1;
    if (!way || to === this.face || (now !== undefined && now - this.turned < TURN_MS)) return;
    this.face = to;
    this.turned = now ?? NEVER;
  }
}

export interface Pose { x: number; y: number; sq: number; now: number; windup: number; frozen: boolean; weak: boolean; down?: number }

/** Draws him, feet under (x, y), the middle of his square. Returns how high his head is, in the canvas's pixels. */
export function drawChampion(g: CanvasRenderingContext2D, body: Body, p: Pose): number {
  const { sq, now } = p;
  const t = now - body.born;
  const feet = p.y + sq * FEET;
  const gait = GAITS[body.champ] ?? WADDLE;
  let [dx, dy, wide, tall, tilt, alpha] = [0, 0, 1, 1, 0, 1];
  let anim: HeroAnim = "walk";
  let at = t;
  let loop = true;
  let look: HeroLook | undefined;
  const back = body.side === 0 ? 1 : -1;

  if (p.down !== undefined) {
    // Beaten: a white blink where he stands, up off his feet, and over.
    const u = p.down / DOWN_MS;
    if (p.down < 70) look = "flash";
    [anim, loop, at] = ["going", false, along(u, 0.07, 0.72) * heroMs(body.champ, "going") * 0.999];
    const hop = along(u, 0.04, 0.4);
    dy = -Math.sin(hop * Math.PI) * 0.32 * sq;
    dx = -body.face * easeOut(hop) * 0.22 * sq;
    const lands = along(u, 0.4, 0.55);
    tall = 1 - Math.sin(lands * Math.PI) * 0.16;
    wide = 2 - tall;
    alpha = 1 - along(u, 0.82, 1);
  } else if (p.frozen) {
    look = "frozen";
  } else if (t < DROP_MS) {
    const fall = Math.min(1, t / LANDS);
    dy = -(1 - easeIn(fall) ** 0.7) * 5.5 * sq;
    if (fall < 1) [wide, tall] = [0.9, 1.12];
    else {
      const give = Math.sin(along(t, LANDS, DROP_MS) * Math.PI) * 0.22;
      [wide, tall] = [1 + give, 1 - give];
    }
  } else {
    // His steps: off one foot and onto the other, a little give as each comes down.
    const step = (body.went / gait.stride) % 2;
    const air = Math.sin((step % 1) * Math.PI);
    const m = body.moving;
    if (gait.floats) dy = -(0.07 + 0.05 * Math.sin(now / 380)) * sq;
    else dy = -air * gait.high * m * sq;
    tilt = (step < 1 ? 1 : -1) * (gait.floats ? 0.5 : air) * gait.tilt * m;
    const give = gait.floats ? 0 : (1 - air) ** 2 * 0.09 * m;
    [wide, tall] = [1 + give, 1 - give];
    if (p.weak) (tall -= 0.05 + 0.02 * Math.sin(now / 140)), (wide += 0.03);

    // His own moves for his ult and his passive. The ult's strike is held back till its first part comes, and struck again with each one after.
    const [ult, passive] = [now - body.ult, now - body.passive];
    const lands = heroStrike(body.champ, "ult");
    // (Slowed, he gathers himself for longer than the usual time.)
    const gathers = body.ultLands < body.ult && (body.busy || ult < p.windup);
    const ulting = gathers || now - body.ultLands < heroMs(body.champ, "ult") - lands;
    const casting = !ulting && passive < heroMs(body.champ, "cast") - heroStrike(body.champ, "cast") + NEAR;
    if (ulting) {
      const since = now - body.ultLands;
      [anim, loop] = ["ult", false];
      if (gathers) {
        // Gathering himself: down, and shaking harder and harder.
        const u = Math.min(1, ult / p.windup);
        at = u * lands;
        const down = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5) * 0.13;
        [wide, tall] = [1 + down, 1 - down];
        dx = Math.sin(now / 11) * u * 0.035 * sq;
      } else {
        at = lands + since;
        const s = Math.sin(easeOut(along(since, 0, 90)) * Math.PI * 0.5) * (1 - easeOut(along(since, 90, 480)));
        [wide, tall] = [wide - 0.1 * s, tall + 0.14 * s];
        dy -= s * 0.2 * sq;
      }
    } else if (casting) {
      [anim, loop, at] = ["cast", false, heroStrike(body.champ, "cast") - NEAR + passive];
      const s = Math.sin(along(passive, 0, 260) * Math.PI);
      [wide, tall] = [wide - 0.05 * s, tall + 0.07 * s];
      dy -= s * 0.06 * sq;
    }

    const jab = Math.sin(along(now - body.jab.at, 0, JAB_MS) * Math.PI) * 0.17 * sq;
    if (jab && !ulting) (dx += body.jab.x * jab), (dy += body.jab.y * jab), (tilt += (body.jab.x * jab) / sq / 2);

    const hurt = now - body.hurt;
    if (hurt < HURT_MS) {
      // Struck: white for a blink, pushed back toward his edge and up again.
      if (hurt < 60) look = "flash";
      if (!ulting && !casting) [anim, loop, at] = ["hurt", false, hurt];
      const s = Math.sin(easeOut(hurt / HURT_MS) * Math.PI) * mix(0.5, 1, body.blow);
      dy += s * 0.12 * sq * back;
      dx += Math.sin(now / 14) * (1 - hurt / HURT_MS) * 0.04 * sq;
      [wide, tall] = [wide + s * 0.08, tall - s * 0.1];
    }
  }

  const pic = heroPic(body.champ, body.side, anim, Math.max(0, at), loop, look);
  if (!pic) {
    // (His drawing isn't in: a plain figure in his side's color.)
    g.fillStyle = EDGE[body.side];
    g.fillRect(Math.round(p.x + dx - sq * 0.3), Math.round(feet + dy - sq * 1.5), Math.round(sq * 0.6), Math.round(sq * 1.5));
    return feet - sq * 1.75;
  }
  const spun = Math.min(1, (now - body.turned) / TURN_MS);
  // (One who looks straight at us only swings round: Big Boy's shirt has writing on it.)
  const faces = heroFaces(body.champ);
  const front = faces === "front";
  const face = front ? 1 : body.face * (faces === "left" ? -1 : 1);
  const sx = spun < 1 ? face * Math.max(front ? 0.7 : 0.12, Math.abs(Math.cos(spun * Math.PI))) * (spun < 0.5 && !front ? -1 : 1) : face;
  const smooth = g.imageSmoothingEnabled;
  g.save();
  g.imageSmoothingEnabled = false;
  if (alpha < 1) g.globalAlpha *= alpha;
  g.translate(Math.round(p.x + dx), Math.round(feet + dy));
  if (tilt) g.rotate(tilt);
  g.scale(sx * wide, tall);
  copy(g, pic.cell, 0, 0, pic.scale * sq);
  g.restore();
  g.imageSmoothingEnabled = smooth;
  return feet + dy - sq * 1.75 * tall;
}
export const LANDS_MS = LANDS;
