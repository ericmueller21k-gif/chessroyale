/**
 * Rides in the town square (Oct 31; Nov 1, rides v2: docs/decisions/2026-11-01-rides-v2.md): a pawn wearing a ride (crates.ts,
 * the `ride` slot) sits on it, the ride's `idle` standing and its `move` walking, one cycle a square at the walk's own pace;
 * seen from the side walking left or right, from behind walking up the screen and from the front walking down (a ride without
 * those views keeps its side). While you run on a ride with a trail, each square you leave gets its mark instead of the droplets.
 *
 * Nothing about a ride is drawn in the town's frame loop beyond one picture a rider, as a pawn is. Each rider's frames are
 * composed once, as the rider is first needed: every frame of every view, from the ride's own drawing (components/rides/, its
 * own chunk, loaded first if it hasn't: load.ts; as SVG made into an image: draw.tsx) in the ride's colors, at the rider's size, with the rider's pawn on its seat (the ride's
 * back, the pawn, the ride's front), a few ms an animation frame for all the riders together, never all at once (`takeTurns`); then its trail marks the same way. Nothing
 * is fetched (until Nov 1 each ride came as WebP sheets baked in every color: two rides were 2 MB, fifteen with three views
 * would have been about 40 MB). Riders on the same ride, in the same colors and size, with the same pawn share one set of frames,
 * and every set is freed when the town closes (`dropRiders`). Until its frames are ready a person walks on foot as before, in the
 * box and under the tag the rider will have (its numbers are all measured ahead: ride-cells.ts, so nothing moves as it appears). A ride
 * shows its colors, not its copy's blotches or its shine (the frames are shared by color).
 *
 * Its size (Nov 1; components/rides/scale.ts): the ride is drawn at its scale (RIDES.scale, or an admin's `?rideScale=`) about
 * its saddle as its frames are composed, the pawn at its own size on the scaled saddle; nothing of it is worked out per frame.
 */
import { h } from "preact";
import { hunchessBase } from "@chessroyale/core";
import { RIDE_PX, type RideCell, type RideCells } from "./ride-cells.ts";
import { TOWN_FEEL } from "./feel.ts";
import type { SplitPawn } from "./render.ts";
import { rideScale, scaledAt, scaledSeat, seatAnchor } from "../components/rides/scale.ts";
import { FACINGS, HIDE_ALL, viewOf, type RiderDraft, type RiderFacing } from "../components/rides/kit.ts";
import { loadRide, rideCells } from "../components/rides/load.ts";
import { RideLayer, RideMark, svgImage, svgText, type RideColors } from "../components/rides/draw.tsx";
import { art2d } from "./paint.ts";
import { noteRideFrame, upName } from "./frame-report.ts";

/** The pawn a rider carries: its picture (the square's, dressed or plain), the margin round the pawn's box in it, and its top (a share of the picture, down). */
export interface RiderPawn {
  /** The pixels a pawn's box its picture was made at, and its frames are (yours: you-figure.ts `yourPx`); none: PAWN_PX, everyone's. */
  px?: number;
  img: CanvasImageSource & { width: number; height: number };
  pad: number;
  top: number;
  /** The part of its picture anything is drawn in (shares of it: left, top, right, bottom); none: all of it. */
  box?: readonly [number, number, number, number];
  /** Its shapes (YouArt's `svg`): drawn turned in a frame that tilts it. */
  svg?: string;
  /** Holding something: the picture in two (YouArt's `split`), so the seat hides the pawn and never what it holds (Dec 29). */
  split?: SplitPawn;
}

/** A ride (its item id) and its measured views (ride-cells.ts: all a rider's numbers; its drawing loads as its frames are composed). */
export interface RideArt {
  id: string;
  cells: RideCells;
}

/**
 * One view of a rider (side, back or front): every frame of its idle and move with the pawn on its seat, composed once into a
 * canvas each, and the numbers that place them (all from the view's measured numbers, `m`: none wait for the drawing). All its frames share one box (`x0`, `y0`, `w`, `h`, in the pawn's square's
 * units) round the ride's cell and the raised pawn. The ride is drawn at `k` about its saddle (`seatAnchor`, this view's own),
 * the pawn at its own size on the scaled saddle (`scaledSeat`).
 */
export class RiderView {
  frames: { idle: HTMLCanvasElement[]; move: HTMLCanvasElement[] } = { idle: [], move: [] };
  readonly x0: number;
  readonly y0: number;
  readonly w: number;
  readonly h: number;
  /** Where the ride stands (on the square's middle) and the top of what's drawn standing (its name tag), as shares of the box. */
  readonly footX: number;
  readonly footY: number;
  readonly top: number;
  /** When each idle frame ends (ms from the loop's start), and the loop; where each move frame ends (a share of a step). */
  readonly idleEnds: number[];
  readonly idleLoop: number;
  readonly moveEnds: number[];
  /** The point the ride is drawn at its scale about (its saddle: `seatAnchor`), and that scale. */
  readonly anchor: readonly [number, number];
  readonly k: number;
  /** The ride's cell on the pawn's square at its scale (x, y, w, h, in units). */
  readonly cell: readonly [number, number, number, number];
  /** Where the pawn sits on each frame at its scale (x, y, tilt, cut: `scaledSeat`). */
  readonly seats: { readonly idle: readonly (readonly number[])[]; readonly move: readonly (readonly number[])[] };
  /** The move's lift on each frame at its scale (units up: the hop). */
  readonly lift: readonly number[];
  constructor(
    readonly facing: RiderFacing,
    m: RideCell,
    readonly pawn: RiderPawn,
    k: number,
    foot: number,
    /** Pixels a unit its frames are made at: the box is whole pixels, its foot on one. */
    s = RIDE_PX,
  ) {
    // (A frame's row: [ms, x, y, tilt, cut], a move's then its dy.)
    const seat = (row: readonly number[]) => row.slice(1, 5);
    const a = (this.anchor = seatAnchor(seat(m.idle[0]!)));
    this.k = k;
    const [cx, cy, cw, ch] = (this.cell = [scaledAt(m.cell[0], a[0], k), scaledAt(m.cell[1], a[1], k), m.cell[2] * k, m.cell[3] * k]);
    this.seats = { idle: m.idle.map((r) => scaledSeat(seat(r), a, k)), move: m.move.map((r) => scaledSeat(seat(r), a, k)) };
    this.lift = m.move.map((r) => -r[5]! * k);
    const p = 100 * pawn.pad;
    // Room for what's drawn of the pawn, raised onto its seat and tilted round its base (50, 88) on each frame, and a unit round it. (Its
    // whole picture until Dec 22: two thirds of a frame was empty, and frames made at a phone's or a laptop's pixels are big.)
    const at = (share: number) => share * (100 + 2 * p) - p;
    const [l, top, r, b] = (pawn.box ?? [0, 0, 1, 1]).map(at) as [number, number, number, number];
    let left = cx;
    let right = cx + cw;
    let high = cy;
    for (const [sx, sy, tilt] of [...this.seats.idle, ...this.seats.move] as (readonly [number, number, number, number])[]) {
      const [cos, sin] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
      for (const [x, y] of [[l, top], [r, top], [l, b], [r, b]] as const) {
        const X = sx + 50 + (x - 50) * cos - (y - 88) * sin;
        left = Math.min(left, X - 1);
        right = Math.max(right, X + 1);
        high = Math.min(high, sy + 88 + (x - 50) * sin + (y - 88) * cos - 1);
      }
    }
    const fx = scaledAt(50, a[0], k);
    const fy = scaledAt(foot, a[1], k);
    const out = (units: number) => Math.ceil(units * s - 1e-6) / s;
    this.x0 = fx - out(fx - left);
    this.y0 = fy - out(fy - high);
    this.w = out(right - this.x0);
    // Its foot: the ride's, or the lowest corner of what's held where that reaches lower (it's never cut: Dec 29).
    let low = cy + ch;
    if (pawn.split) {
      const [hl, , hr, hb] = pawn.split.held.box.map(at) as [number, number, number, number];
      for (const [, sy, tilt] of [...this.seats.idle, ...this.seats.move] as (readonly [number, number, number, number])[])
        for (const x of [hl, hr]) low = Math.max(low, sy + 88 + (x - 50) * Math.sin((tilt * Math.PI) / 180) + (hb - 88) * Math.cos((tilt * Math.PI) / 180) + 1);
    }
    this.h = out(low - this.y0);
    this.footX = (fx - this.x0) / this.w;
    this.footY = (fy - this.y0) / this.h;
    // Its top standing: the ride's highest drawn row, or its pawn's top raised onto the seat, whichever is higher.
    const rideTop = cy + k * m.top;
    const pawnTop = -p + pawn.top * (100 + 2 * p) + Math.min(...this.seats.idle.map((s) => s[1]!));
    this.top = (Math.min(rideTop, pawnTop) - this.y0) / this.h;
    let t = 0;
    this.idleEnds = m.idle.map((r) => (t += Math.max(16, r[0]!)));
    this.idleLoop = t;
    const total = m.move.reduce((x, r) => x + r[0]!, 0);
    t = 0;
    this.moveEnds = m.move.map((r) => (t += r[0]!) / total);
  }
  /** Its idle's frame `t` ms into the loop. */
  idleIndex(t: number): number {
    const u = ((t % this.idleLoop) + this.idleLoop) % this.idleLoop;
    let i = 0;
    while (i < this.idleEnds.length - 1 && u >= this.idleEnds[i]!) i++;
    return i;
  }
  /** Its move's frame index `t` (0 to 1) through a step. */
  moveIndex(t: number): number {
    let i = 0;
    while (i < this.moveEnds.length - 1 && t >= this.moveEnds[i]!) i++;
    return i;
  }
}

/**
 * A rider's trail mark (the ride's `trail`), composed once: `frames[view][n % 2][f]`, view 0 side (going right: mirrored for
 * left), 1 back (up), 2 front (down); each frame's end (ms after it lands) and its life; its box (units on the pawn's square, at
 * the ride's size); one every `every` squares.
 */
export interface RiderTrail {
  readonly frames: HTMLCanvasElement[][][];
  readonly ends: readonly number[];
  readonly life: number;
  readonly w: number;
  readonly h: number;
  readonly every: number;
}

/** A step of composing: the SVGs it draws from (made in an animation frame), then what it does with them (in the next). */
interface Job {
  make: () => string[];
  done: (imgs: HTMLImageElement[]) => void;
}

/**
 * One line for every rider's jobs (Dec 30): each animation frame does what fits in `rideMs`, and at least one. Each rider did a job of its
 * own in every frame until then, so the cost grew with how many came together: about 4 ms a job, 33 riders were 125 ms of every frame.
 * The rider who came first goes first, so rides appear one after another, each as soon as it can. No limit under a loading card
 * (`rideBudget`): nothing is seen there.
 */
const RIDE_MS = 4;
let rideMs = RIDE_MS;
/** The loading card is up (no limit a frame), or it's gone (`RIDE_MS`). */
export const rideBudget = (loading: boolean): void => void (rideMs = loading ? Infinity : RIDE_MS);
interface Turn {
  /** Its rider's place in the line. */
  n: number;
  go: () => void;
}
const turns: Turn[] = [];
let lineNo = 0;
/** One frame's turns taken from the line (`turns`), the first rider's first: at least one, then as many as fit in `ms`. */
export function takeTurns(line: Turn[], ms: number, now: () => number = () => performance.now()): void {
  const t0 = now();
  // (Only those waiting as the frame starts: a turn's own next job waits for its pictures, so for a later frame.)
  line.sort((a, b) => a.n - b.n);
  for (let left = line.length; left > 0; left--) {
    line.shift()!.go();
    if (now() - t0 >= ms) return;
  }
}
const frameOfTurns = () => {
  takeTurns(turns, rideMs);
  if (turns.length) requestAnimationFrame(frameOfTurns);
};
/** `f` run when rider `n`'s turn comes, and what it gives. */
const turn = <T>(n: number, f: () => T): Promise<Awaited<T>> =>
  new Promise((done, fail) => {
    const go = () => {
      try {
        Promise.resolve(f()).then(done as (x: unknown) => void, fail);
      } catch (e) {
        fail(e);
      }
    };
    if (turns.push({ n, go }) === 1) requestAnimationFrame(frameOfTurns);
  });

/**
 * One rider: a pawn on its ride, in its three views (`views[0]` side, `[1]` back, `[2]` front: the side's own when the ride has
 * no such view), and its trail mark if the ride leaves one.
 */
export class Rider {
  readonly views: readonly [RiderView, RiderView, RiderView];
  readonly trail: RiderTrail | null;
  /** Every frame composed: drawn from now on (before, the person walks on foot). */
  ready = false;
  /** Its shadows' size (TOWN_FEEL.rides, at its scale). */
  readonly shadow: number;
  /** How far off the screen's sides it's drawn from (squares): its ride reaches about 1.46 squares from its foot at scale 1. */
  readonly margin: number;
  /** How many people ride on these frames (`shareRider`). */
  users = 0;
  /** Pixels a unit its frames are made at. */
  readonly s: number;
  private dead = false;
  private readonly waiting: ((r: Rider) => void)[] = [];
  constructor(
    readonly art: RideArt,
    readonly colors: RideColors,
    readonly pawn: RiderPawn,
    /** Its pawn seen from behind (its face items left off): the back view's. */
    readonly pawnBack: RiderPawn = pawn,
    /** Compose its frames (false: only work its numbers out, for tests). */
    compose = true,
    /** The ride's size under its pawn (RIDES.scale; 1: as drawn). */
    readonly scale = 1,
  ) {
    const s = (this.s = pawn.px ? pawn.px / 100 : RIDE_PX);
    const { id, cells } = art;
    const k = scale;
    // (A HunChess colorway, Nov 6: its ride's feel.)
    const feel = TOWN_FEEL.rides[hunchessBase(id) ?? id] ?? { foot: 96, shadow: 1 };
    const side = new RiderView("side", cells.side, pawn, k, feel.foot, s);
    const back = cells.back ? new RiderView("back", cells.back, pawnBack, k, feel.foot, s) : side;
    const front = cells.front ? new RiderView("front", cells.front, pawn, k, feel.foot, s) : side;
    this.views = [side, back, front];
    this.shadow = feel.shadow * k;
    this.margin = 1.5 * Math.max(1, k);
    const t = cells.trail;
    let at = 0;
    this.trail = t ? { frames: FACINGS.map(() => [[], []]), ends: t.ms.map((ms) => (at += ms)), life: at, w: t.w * k, h: t.h * k, every: t.every } : null;
    if (compose) this.start();
  }
  /** The ride's item id and color (the test hook). */
  get id(): string {
    return this.art.id;
  }
  /** Its frames are on their way (its drawing loading, or being composed): its person walks on foot meanwhile, in its box. */
  get coming(): boolean {
    return !this.ready && !this.dead;
  }
  get color(): string {
    return this.colors.color;
  }
  /** Calls `f` once its frames are ready (in a moment if they are: never before the caller has its rider in hand). */
  then(f: (r: Rider) => void): void {
    if (this.ready) queueMicrotask(() => f(this));
    else if (!this.dead) this.waiting.push(f);
  }
  /**
   * Calls `f` once its frames are ready or have failed (in a moment if either is so already): the town's loading screen waits for
   * each ride with no time cap (Nov 28), so one whose drawing didn't come must still end the wait.
   */
  settled(f: () => void): void {
    if (this.ready || this.dead) queueMicrotask(f);
    else this.ending.push(f);
  }
  private readonly ending: (() => void)[] = [];
  /** Loads the ride's drawing (its own chunk, once for everyone: load.ts), then composes its frames from it, on its turns; then it's ready. */
  private start(): void {
    void loadRide(this.id)
      .then((d) => {
        // (Its chunk didn't come: as a picture that fails, below.)
        if (!d) throw new Error(`The ride ${this.id}'s drawing didn't load.`);
        this.draft = d;
        return this.compose(this.jobs(d));
      })
      .then(
        () => {
          if (this.dead) return;
          this.ready = true;
          for (const f of this.waiting.splice(0)) f(this);
        },
        () => {
          // (A picture or the drawing didn't come: these frames are forgotten, so a later rider tries again; this one stays on foot.)
          this.drop();
          for (const [key, x] of riders) if (x === this) riders.delete(key);
        },
      )
      .then(() => {
        for (const f of this.ending.splice(0)) f();
      });
  }
  /** Its frames' jobs: every frame of every view, then its trail marks, from the ride's drawing `d`. */
  private jobs(d: RiderDraft): Job[] {
    const k = this.scale;
    const s = this.s;
    const jobs: Job[] = [];
    for (const rv of new Set(this.views)) {
      // (Each layer on the frame's whole box, about the saddle at the ride's size: made at the frame's pixels, put down one for one.)
      const [ax, ay] = rv.anchor;
      const box = [scaledAt(rv.x0, ax, 1 / k), scaledAt(rv.y0, ay, 1 / k), rv.w / k, rv.h / k] as const;
      for (const anim of ["idle", "move"] as const)
        for (let i = 0; i < rv.seats[anim].length; i++) {
          const layer = (part: "Back" | "Front") => svgText(h(RideLayer, { d, view: rv.facing, c: this.colors, anim, f: i, part }), box, s * k);
          // (A ride that hides its rider by a shape of its own, behind its seat's lip: the pose's `hide`, in place of the straight cut.)
          const hide = viewOf(d, rv.facing).pose(anim, i).hide;
          // (A tilted pawn: its shapes drawn turned, never its picture.)
          const { split, svg } = rv.pawn;
          const tilted = !!rv.seats[anim][i]![2] && !!svg;
          jobs.push({
            make: () => [layer("Back"), layer("Front"), ...(tilted ? (split ? [split.body.svg, split.held.svg] : [svg]).map((x) => this.turned(rv, anim, i, x)) : [])],
            done: ([b, f, body, held]) => (noteRideFrame(), (rv.frames[anim][i] = this.frame(rv, anim, i, b!, f!, body, held, hide))),
          });
        }
    }
    const tr = this.trail;
    const mark = d.trail;
    if (tr && mark) {
      const box = [-mark.w / 2, -mark.h / 2, mark.w, mark.h] as const;
      for (let v = 0; v < FACINGS.length; v++)
        for (let n = 0; n < 2; n++)
          for (let f = 0; f < mark.ms.length; f++)
            jobs.push({
              make: () => [svgText(h(RideMark, { d, view: FACINGS[v]!, c: this.colors, f, n }), box, s * k)],
              // (As a canvas: an SVG image would be drawn again from its shapes every time it's drawn.)
              done: ([img]) => {
                const c = upName(document.createElement("canvas"), "ride trail");
                c.width = img!.width;
                c.height = img!.height;
                art2d(c).drawImage(img!, 0, 0);
                tr.frames[v]![n]![f] = c;
              },
            });
    }
    return jobs;
  }
  /**
   * Composes its frames all at once, not one an animation frame: your own rider as the town opens, before its first frame (Eric, Nov
   * 10: "your rider doesnt appear for a few seconds"; Town.tsx `readyYou`). Asked for as it's made, before its drawing has loaded.
   */
  hurry(): void {
    this.fast = true;
  }
  private fast = false;
  /**
   * The jobs, each on its turn in everyone's line (`turn`): each puts down what the one before made, then makes the next's (its images
   * decode in between).
   * Hurried (`hurry`): every job's pictures made and decoded together, then all put down in one go (Nov 10, headless: about 0.25 s for a
   * ride's 78 jobs on a computer, 1 s on a phone slowed four times; one an animation frame they took 1.5 to 2 s).
   */
  private async compose(jobs: Job[]): Promise<void> {
    if (this.fast) {
      const all = await Promise.all(jobs.map((j) => Promise.all(j.make().map(svgImage))));
      if (!this.dead) jobs.forEach((j, i) => j.done(all[i]!));
      return;
    }
    if (this.dead || !jobs.length) return;
    const n = ++lineNo;
    const make = (j: number) => (this.dead || j >= jobs.length ? [] : Promise.all(jobs[j]!.make().map(svgImage)));
    let imgs = await turn(n, () => make(0));
    for (let j = 0; j < jobs.length && !this.dead; j++)
      imgs = await turn(n, () => {
        if (!this.dead) jobs[j]!.done(imgs);
        return make(j + 1);
      });
  }
  /**
   * Every picture it draws, once ready: each view's frames and its trail marks (Nov 28: the town's loading screen keeps them on the GPU, so
   * walking uploads none; Eric's report showed 35 ride frames and 19 trail marks uploaded in his first 6 s).
   */
  pictures(): HTMLCanvasElement[] {
    if (!this.ready) return [];
    const out: HTMLCanvasElement[] = [];
    for (const rv of new Set(this.views)) for (const c of [...rv.frames.idle, ...rv.frames.move]) if (c) out.push(c);
    if (this.trail) for (const v of this.trail.frames) for (const n of v) for (const c of n) if (c) out.push(c);
    return out;
  }
  private draft: RiderDraft | null = null;
  /**
   * (Tests) The frame `img` as drawings `W` pixels wide, from the back to the front: what it should look like on the screen, whatever way
   * its picture was made. Null: not a frame of this rider's.
   */
  shapesOf(img: HTMLCanvasElement, W: number): string[] | null {
    const d = this.draft;
    if (!d) return null;
    for (const rv of this.views)
      for (const anim of ["idle", "move"] as const) {
        const i = rv.frames[anim].indexOf(img);
        if (i < 0) continue;
        const [ax, ay] = rv.anchor;
        const k = rv.k;
        const s = W / rv.w;
        const H = Math.round(rv.h * s);
        const layer = (part: "Back" | "Front") => svgText(h(RideLayer, { d, view: rv.facing, c: this.colors, anim, f: i, part }), [scaledAt(rv.x0, ax, 1 / k), scaledAt(rv.y0, ay, 1 / k), rv.w / k, rv.h / k], s * k);
        const [px, py, tilt, cut] = rv.seats[anim][i]! as [number, number, number, number];
        const hide = viewOf(d, rv.facing).pose(anim, i).hide;
        const seat = `translate(${px} ${py}) rotate(${tilt} 50 88)`;
        const clip = hide
          ? `<path clip-rule="evenodd" transform="translate(${ax} ${ay}) scale(${k}) translate(${-ax} ${-ay})" d="${HIDE_ALL} ${hide}"/>`
          : `<rect transform="${seat}" x="-60" y="-60" width="220" height="${60 + cut}"/>`;
        // (Upright, the pawn's own margin starts on a whole pixel of the frame, as its picture is put down.)
        const p = 100 * rv.pawn.pad;
        const on = (u: number, at0: number) => (tilt ? 0 : Math.round((u - at0 - p) * this.s) / this.s - (u - at0 - p));
        const { split } = rv.pawn;
        const seated = (svg: string) => `<g transform="translate(${on(px, rv.x0)} ${on(py, rv.y0)}) ${seat}">${svg}</g>`;
        const whole = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${rv.x0} ${rv.y0} ${rv.w} ${rv.h}" width="${W}" height="${H}">${inside}</svg>`;
        const pawn = whole(`<clipPath id="seat">${clip}</clipPath><g clip-path="url(#seat)">${seated(split?.body.svg ?? rv.pawn.svg ?? "")}</g>`);
        return [layer("Back"), pawn, ...(split ? [whole(seated(split.held.svg))] : []), layer("Front")];
      }
    return null;
  }
  /** Stops composing and frees its frames (no one rides on them any more, or the town closed). */
  drop(): void {
    // (Whoever drew its frames lets them go first: the world engine's textures, `watchRiderDrops`.)
    if (!this.dead) for (const f of dropWatch) f(this);
    this.dead = true;
    this.waiting.length = 0;
    for (const rv of new Set(this.views)) {
      for (const c of [...rv.frames.idle, ...rv.frames.move]) if (c) c.width = c.height = 0;
      rv.frames = { idle: [], move: [] };
    }
    if (this.trail) for (const v of this.trail.frames) for (const n of v) for (const c of n.splice(0)) if (c) c.width = c.height = 0;
  }
  /** (`jobs`) A tilted pawn on its seat as SVG, the frame's whole box: its shapes turned round its base (50, 88). */
  private turned(rv: RiderView, anim: "idle" | "move", i: number, svg: string): string {
    const [px, py, tilt] = rv.seats[anim][i]! as [number, number, number];
    const W = Math.round(rv.w * this.s);
    const H = Math.round(rv.h * this.s);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${rv.x0} ${rv.y0} ${rv.w} ${rv.h}" width="${W}" height="${H}"><g transform="translate(${px} ${py}) rotate(${tilt} 50 88)">${svg}</g></svg>`;
  }
  /**
   * One frame of a view: the ride's back, the pawn raised onto its seat, tilted and hidden below the seat (its straight cut, or the
   * ride's own `hide`: a shape on the ride's square, at the ride's size), what it holds, whole (Dec 29), the ride's front. Every picture in it was made at the frame's
   * own pixels and is put down one for one: nothing is stretched (Dec 22).
   */
  private frame(rv: RiderView, anim: "idle" | "move", i: number, back: HTMLImageElement, front: HTMLImageElement, turned?: HTMLImageElement, turnedHeld?: HTMLImageElement, hide?: string): HTMLCanvasElement {
    const s = this.s;
    const pawn = rv.pawn;
    const c = upName(document.createElement("canvas"), "ride frame");
    c.width = Math.round(rv.w * s);
    c.height = Math.round(rv.h * s);
    const g = art2d(c);
    g.drawImage(back, 0, 0);
    const [px, py, tilt, seatCut] = rv.seats[anim][i]! as [number, number, number, number];
    g.save();
    if (hide) {
      // Hidden inside the ride's shape, on the ride's square at its size (as its layers were drawn: about its saddle).
      const [ax, ay] = rv.anchor;
      g.translate((ax - rv.x0) * s, (ay - rv.y0) * s);
      g.scale(rv.k * s, rv.k * s);
      g.translate(-ax, -ay);
      g.clip(new Path2D(`${HIDE_ALL} ${hide}`), "evenodd");
      g.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      // Hidden below the seat's cut, which tilts with the pawn round its base (50, 88).
      g.translate((px - rv.x0 + 50) * s, (py - rv.y0 + 88) * s);
      g.rotate((tilt * Math.PI) / 180);
      g.beginPath();
      g.rect(-110 * s, -148 * s, 220 * s, (60 + seatCut) * s);
      g.clip();
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    const p = 100 * pawn.pad;
    const { split } = pawn;
    // (Upright, its own picture, made at the same size, on whole pixels: a seat's fraction of a pixel would blur it, Dec 17.)
    const put = (t: HTMLImageElement | undefined, img: CanvasImageSource) => (t ? g.drawImage(t, 0, 0) : g.drawImage(img, Math.round((px - rv.x0 - p) * s), Math.round((py - rv.y0 - p) * s)));
    put(turned, split?.body.img ?? pawn.img);
    g.restore();
    if (split) put(turnedHeld, split.held.img);
    g.drawImage(front, 0, 0);
    return c;
  }
}

/** The riders in the town, by ride, colors, side, scale and pawn (`pawnKey`: the pawn's look), shared by everyone who looks the same. */
const riders = new Map<string, Rider>();

/**
 * A rider for one more person on `art` in `colors` with this pawn (`pawnKey` names its look: the same key, the same
 * pictures): the one already made for that look, or a new one; `done` once its frames are ready. Give it back with
 * `leaveRider` when the person's look changes.
 */
export function shareRider(art: RideArt, colors: RideColors, pawnKey: string, pawn: RiderPawn, pawnBack: RiderPawn, done: (r: Rider) => void): Rider {
  // (Its size as it's made: RIDES.scale, or an admin's `?rideScale=` once it counts.)
  const scale = rideScale(art.id);
  const key = `${art.id}|${colors.color}|${colors.color2}|${colors.side}|${scale}|${pawn.px ?? ""}|${pawnKey}`;
  let r = riders.get(key);
  if (!r) riders.set(key, (r = new Rider(art, colors, pawn, pawnBack, true, scale)));
  r.users++;
  r.then(done);
  return r;
}

/** What's told as a rider's frames are freed (the world engine, to let its textures of them go). */
const dropWatch = new Set<(r: Rider) => void>();
/** Tells `f` of every rider whose frames are freed from now on; the function returned stops it. */
export function watchRiderDrops(f: (r: Rider) => void): () => void {
  dropWatch.add(f);
  return () => void dropWatch.delete(f);
}

/** One person fewer rides on `r`: freed once no one does. */
export function leaveRider(r: Rider): void {
  if (--r.users > 0) return;
  for (const [k, x] of riders) if (x === r) riders.delete(k);
  r.drop();
}

/** The town closes: every rider's frames freed. */
export function dropRiders(): void {
  for (const r of riders.values()) r.drop();
  riders.clear();
  // (Those still in the line go now: dropped, their turns do nothing.)
  for (const t of turns.splice(0)) t.go();
  rideBudget(false);
}

/** (Tests) How many sets of rider frames are held now. */
export const ridersHeld = () => ({ riders: riders.size });

/** A ride's measured views by its item id (undefined: not a ride). */
export function rideArt(def: string | undefined): RideArt | undefined {
  const cells = rideCells(def);
  return def && cells ? { id: def, cells } : undefined;
}
