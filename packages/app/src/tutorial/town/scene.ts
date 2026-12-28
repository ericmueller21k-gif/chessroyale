/**
 * The tutorial's small town drawn by the world engine: the camera, the evening, your pawn, the shadow figure and Hollow outside his home
 * (place.ts is what stands where). The screen (TownWalk.tsx) says who walks where; nothing here knows the tutorial's steps.
 * No figure has a shadow drawn under it.
 */
import { artFacing } from "../../characters/sprites.ts";
import { mirrorFor } from "../../characters/sprite-kit.ts";
import { ADMIN_TOWN } from "../../town/admin-town.ts";
import { bakedFile, bakedManifest } from "../../town/baked-files.ts";
import { newView, setHeading, setView, stepCams, type View } from "../../town/camera.ts";
import { NoContext, engineModule, signDecals, townLook } from "../../town/engine3d.ts";
import { TOWN_FEEL } from "../../town/feel.ts";
import { pxOf } from "../../town/boxes.ts";
import type { TownKind } from "../../town/manifest.ts";
import { BOSS_ART } from "../../town/pictures.ts";
import { PAWN_FOOT, loopAt } from "../../town/render.ts";
import { SKY_STOPS, mixLights, mixMist, mixRGB, mixTint, type SkyWeights } from "../../town/sky.ts";
import { SkyPainter } from "../../town/sky-draw.ts";
import { glowTones, loadPages, pictureTones, type TownPics } from "../../town/world-town.ts";
import type { Rider } from "../../town/rides.ts";
import { riderReady, yourFigure, type YouFigure } from "../../town/you-figure.ts";
import type { Engine, FigureDraw } from "../../world/engine.ts";
import { setLens, type LensSet } from "../../world/lens.ts";
import type { Pic } from "../../world/types.ts";
import { makePlace, placePics, type Place, type Spot } from "./place.ts";
import { SHADOW_PX, STEP_MS, shadowFrames, type ShadowFrames, type ShadowView } from "./shadow-figure.ts";

/** The tutorial town's own numbers. */
export const WALK = {
  /**
   * The camera: the town's zoom step it stands at (feel.ts `streetZoomSteps`), its lens drawn so that at your pawn's row the box shows at
   * least `wide` squares across and `tall` squares down (the two bosses' homes and everyone before them, in any box), and where that row
   * stands down the box (0 to 1), with the narrator's box under it.
   */
  zoom: 1.75,
  wide: 7.4,
  tall: 8.6,
  youAt: 0.62,
  /** A square's walk: your pawn's hop and the shadow's stroll (ms). */
  youMs: 170,
  shadowMs: 230,
  /** The shadow stands this tall (squares): between a pawn and a boss. */
  shadowSquares: 1.5,
  /** The camera closes this share of the way to where it should be in a second: gliding to a place, and going along with you. */
  glide: 0.94,
  along: 0.998,
} as const;
const EVENING: SkyWeights = { dawn: 0, day: 0, dusk: 0.8, night: 0.2 };
const HOLLOW = BOSS_ART.hollow;
const hollowPics = (n: number) => Array.from({ length: n }, (_, k) => `${HOLLOW.id}#${k}`);
const hex = (c: readonly number[]): number => (Math.round(c[0]!) << 16) | (Math.round(c[1]!) << 8) | Math.round(c[2]!);

/** Somebody walking from one place to another in a straight line. */
class Mover {
  x: number;
  y: number;
  dx = 0;
  dy = -1;
  private from: Spot;
  private to: Spot;
  private t0 = 0;
  private ms = 0;
  constructor(at: Spot, private readonly squareMs: number) {
    this.x = at.x;
    this.y = at.y;
    this.from = this.to = at;
  }
  get walking(): boolean {
    return this.ms > 0;
  }
  put(at: Spot): void {
    this.x = at.x;
    this.y = at.y;
    this.ms = 0;
  }
  /** How long the walk to `to` takes at this figure's own pace (ms). */
  time(to: Spot): number {
    return Math.hypot(to.x - this.x, to.y - this.y) * this.squareMs;
  }
  walk(to: Spot, ms = this.time(to), now = performance.now()): void {
    this.from = { x: this.x, y: this.y };
    this.to = to;
    this.dx = to.x - this.x;
    this.dy = to.y - this.y;
    this.t0 = now;
    this.ms = this.dx || this.dy ? ms : 0;
  }
  /** Moves on to `now`; how far through its present square (0 to 1). */
  step(now: number): number {
    if (!this.ms) return 0;
    const t = Math.min(1, Math.max(0, (now - this.t0) / this.ms));
    this.x = this.from.x + this.dx * t;
    this.y = this.from.y + this.dy * t;
    if (t >= 1) return this.put(this.to), 0;
    return (t * Math.max(1, Math.round(Math.hypot(this.dx, this.dy)))) % 1;
  }
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
export type Named = "square" | "you" | "shadow" | "hollow" | "moo" | "peak";
const around = (pts: readonly ({ x: number; y: number } | null)[]): Box | null => {
  if (pts.some((p) => !p)) return null;
  const [xs, ys] = [pts.map((p) => p!.x), pts.map((p) => p!.y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
};

export class TownScene {
  gone = false;
  private W = 1;
  private H = 1;
  private readonly view: View = newView();
  private readonly cams = { tall: { ...TOWN_FEEL.camStreetTall }, wide: { ...TOWN_FEEL.camStreetWide } };
  private readonly lens: LensSet = { W: 0, H: 0, F: 1, cx: 0, cy: 0, h: 1, back: 0, pitch: 0, heading: 0, x: 0, y: 0, near: 0.5, far: 200, curve: 0, curveX: 0, upright: true };
  private readonly fig: FigureDraw;
  private readonly pt = { x: 0, y: 0, depth: 0, k: 0 };
  private readonly sky = new SkyPainter();
  private readonly skyKept = new Map<string, { stamp: number; v: { cv: HTMLCanvasElement } }>();
  private readonly putSky = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number): void => this.engine.skyPic(img, x, y, w, h, a);
  private last = 0;
  readonly you: Mover;
  readonly shadow: Mover;
  /** How much of the shadow shows (0 to 1), and what it's fading to. */
  private seen = 0;
  private seenTo = 0;
  /** Hollow, the same: he's left out until you head for him, so no screen's edge cuts through him while you stand at Moo and Moon's. */
  private out = 0;
  private outTo = 0;
  private shadowView: ShadowView = "front";
  private shadowLeft = true;
  private youLeft = false;
  /** Where the camera looks, and where it's going. */
  private readonly cam: Spot;
  private aimAt: Spot;
  /** Going along with you, this many squares ahead; null: looking at `aimAt`. */
  private ahead: number | null = null;
  /** The lit square, or null. */
  lit: Spot | null = null;
  /** Your pawn is drawn (not while the opening's own is still flying to its place). */
  youOn = true;

  private constructor(
    readonly engine: Engine,
    readonly canvas: HTMLCanvasElement,
    readonly place: Place,
    private readonly hollow: { pics: (Pic | null)[]; ms: readonly number[]; all: number },
    private readonly frames: Record<ShadowView, ShadowFrames>,
    readonly pawn: YouFigure,
    private readonly pawnDone: () => void,
    newFigure: () => FigureDraw,
  ) {
    this.fig = newFigure();
    this.you = new Mover(place.stops.you, WALK.youMs);
    this.shadow = new Mover(place.stops.hide, WALK.shadowMs);
    this.cam = { ...place.stops.you };
    this.aimAt = { ...place.stops.you };
    this.sky.ask = <T extends { cv: HTMLCanvasElement }>(key: string, stamp: number, make: () => T): T => {
      const had = this.skyKept.get(key);
      if (had?.stamp === stamp) return had.v as T;
      if (had) this.engine.forget(had.v.cv);
      const v = make();
      this.skyKept.set(key, { stamp, v });
      this.engine.warm(v.cv);
      return v;
    };
  }

  /** The town on `canvas`, everything it draws loaded and on the GPU. `share`: 0 to 1 as it loads. Throws if WebGL won't start. */
  static async start(canvas: HTMLCanvasElement, share: (n: number) => void = () => {}): Promise<TownScene> {
    const figure = yourFigure();
    const [manifest, mod, pawn] = await Promise.all([bakedManifest(), engineModule(), figure.ready]);
    await riderReady(pawn);
    if (!manifest) {
      figure.done();
      throw new Error("tutorial town: no pictures");
    }
    const kind: TownKind = ADMIN_TOWN ? "admin" : "player";
    const ms = manifest.anims[HOLLOW.id] ?? [1000];
    const names = hollowPics(ms.length);
    const pics: TownPics = placePics(manifest, kind, names);
    const pages = await loadPages(pics, (name) => bakedFile(name), (n) => share(n * 0.7));
    let engine: Engine | null = null;
    try {
      const place = makePlace(pics);
      const toned = makePlace(pics, pictureTones(pics, pages, place));
      if (toned.gaps.pictures.length || toned.gaps.roofs.length) console.warn("tutorial town: not in the bake:", toned.gaps.pictures.join(" "), toned.gaps.roofs.join(" "));
      glowTones(toned.world, pages);
      engine = new mod.Engine(canvas, toned.world, pages, townLook());
      await engine.load(pages);
      const signs = signDecals({ world: toned.world, art: { places: toned.homes, homeBox: toned.homeBox } });
      if (signs) engine.decals(signs.img, signs.quads);
      const frames = shadowFrames();
      for (const v of Object.values(frames)) for (const img of [v.stand, ...v.walk]) engine.warm(img);
      for (const img of pawn.rider?.pictures() ?? [pawn.plain, ...(pawn.art ? [pawn.art.img, ...(pawn.art.loop?.frames ?? [])] : [])]) engine.warm(img);
      share(1);
      return new TownScene(engine, canvas, toned, { pics: names.map((n) => pics.pic(n)), ms, all: ms.reduce((a, b) => a + b, 0) }, frames, pawn, figure.done, mod.newFigure);
    } catch (e) {
      engine?.dispose();
      figure.done();
      throw new NoContext(String(e));
    } finally {
      for (const p of pages) (p.img as ImageBitmap).close?.();
    }
  }

  resize(W: number, H: number, dpr: number): void {
    this.W = W;
    this.H = H;
    this.engine.resize(W, H, dpr);
    this.canvas.style.width = `${this.engine.cssW}px`;
    this.canvas.style.height = `${this.engine.cssH}px`;
    const v = this.view;
    stepCams(TOWN_FEEL.streetZoomSteps, WALK.zoom, this.cams);
    // (Set once to see how big a square is and where the focus falls, then with the lens and the shift that put them where WALK says.)
    setView(v, W, H, 0, 1, 0, 0, this.cams, W);
    const mag = Math.min(W / WALK.wide, H / WALK.tall) / v.kf;
    setView(v, W, H, 0, mag, 0, 0, this.cams, W);
    setView(v, W, H, 0, mag, WALK.youAt * H - v.fy, 0, this.cams, W);
    setHeading(v, 0);
    this.sky.resize(W, H, dpr);
    this.sky.setWeights(EVENING);
    this.sky.warm();
    this.engine.setStars(this.sky.starList());
    this.engine.starShine(EVENING.night);
    const t = mixTint(EVENING);
    const rim = v.rim || 16;
    this.engine.setLight({
      sky: [0, 1, 2, 3, 4].map((i) => hex(mixRGB(EVENING, (c) => c.sky[i]!))), stops: SKY_STOPS, tint: hex(t), tintA: t[3], glow: mixLights(EVENING),
      fogNear: rim * TOWN_FEEL.bandStart, fogFar: rim, fogWide: v.rimX || 1, haze: TOWN_FEEL.hazeNear + mixMist(EVENING),
      lit: TOWN_FEEL.look3dSun.dusk.lit, shade: TOWN_FEEL.look3dSun.dusk.shade,
    });
  }

  /** The camera goes along with your pawn, `ahead` squares in front of it. */
  along(ahead: number): void {
    this.ahead = ahead;
  }
  /** The camera glides to look at `to`; `now`: it's there at once. */
  look(to: Spot, now = false): void {
    this.ahead = null;
    this.aimAt = { ...to };
    if (now) Object.assign(this.cam, to);
  }
  /** The camera is where it's going, but for the last of its glide. */
  get still(): boolean {
    return this.ahead === null && Math.hypot(this.cam.x - this.aimAt.x, this.cam.y - this.aimAt.y) < 0.03;
  }
  /** The shadow fades in or out where it stands. */
  show(on: boolean, now = false): void {
    this.seenTo = on ? 1 : 0;
    if (now) this.seen = this.seenTo;
  }
  /** Hollow comes out in front of his home. */
  hollowOut(on: boolean, now = false): void {
    this.outTo = on ? 1 : 0;
    if (now) this.out = this.outTo;
  }
  /** The shadow turns to face you, away, or to a side. */
  turn(view: ShadowView, left = false): void {
    this.shadowView = view;
    this.shadowLeft = left;
  }

  draw(now: number): void {
    const e = this.engine;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    const youT = this.you.step(now);
    this.shadow.step(now);
    if (this.ahead !== null) this.aimAt = { x: this.you.x + this.ahead, y: this.you.y };
    const k = 1 - (1 - (this.ahead === null ? WALK.glide : WALK.along)) ** dt;
    this.cam.x += (this.aimAt.x - this.cam.x) * k;
    this.cam.y += (this.aimAt.y - this.cam.y) * k;
    this.seen += Math.max(-dt * 1.2, Math.min(dt * 2.5, this.seenTo - this.seen));
    this.out += Math.max(-dt * 2.5, Math.min(dt * 2.5, this.outTo - this.out));
    this.aim();
    e.cut = e.cutSprites = TOWN_FEEL.streetNearCut;
    e.way = 0.4;
    e.begin();
    this.sky.place(this.view, this.cam.x, this.cam.y, dt, 0, this.putSky);
    if (this.lit) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 260);
      e.mark("edge", this.lit.x, this.lit.y, 0.46, 0.99, 0xffb81c, 0.5 + 0.12 * pulse);
      e.mark("edge", this.lit.x, this.lit.y, 0.46, 0.16, 0xfff3b0, 0.95);
    }
    if (this.out > 0.01) this.drawHollow(now);
    if (this.seen > 0.01) this.drawShadow(now);
    if (this.youOn) this.drawYou(now, youT);
    e.draw(dt);
  }

  private aim(): void {
    const v = this.view;
    const s = this.lens;
    s.W = this.W;
    s.H = this.H;
    s.F = v.F;
    s.cx = this.W / 2 + v.ox;
    s.cy = v.cy + v.oy;
    s.h = v.h;
    s.back = v.back;
    s.pitch = v.P.th + TOWN_FEEL.zoomOutPitch * v.zoom;
    s.x = this.cam.x;
    s.y = this.cam.y;
    s.curve = v.c;
    s.curveX = v.kx;
    setLens(this.engine.lens, s);
    this.engine.skyline = v.hy;
  }

  private own(img: TexImageSource): void {
    const f = this.fig;
    f.pic = null;
    f.img = img;
    f.u0 = f.v0 = 0;
    f.u1 = f.v1 = 1;
  }
  private drawHollow(now: number): void {
    const f = this.fig;
    const { pics, ms, all } = this.hollow;
    let t = now % all;
    let i = 0;
    while (i < ms.length - 1 && t >= ms[i]!) t -= ms[i++]!;
    const pic = pics[i];
    if (!pic) return;
    f.pic = pic;
    f.img = null;
    f.x = this.place.stops.hollow.boss.x;
    f.y = this.place.stops.hollow.boss.y;
    f.z = 0;
    f.h = TOWN_FEEL.bossSquares;
    f.w = (f.h * HOLLOW.w) / HOLLOW.h;
    f.flip = mirrorFor(artFacing(HOLLOW.id) ?? "right", "left");
    f.ax = HOLLOW.foot[0] / HOLLOW.w;
    f.ay = HOLLOW.foot[1] / HOLLOW.h;
    f.alpha = this.out;
    f.shrunk = false;
    f.over = 0;
    this.engine.figure(f);
  }
  private drawShadow(now: number): void {
    const s = this.shadow;
    const f = this.fig;
    if (s.walking) {
      const across = Math.abs(s.dx) >= Math.abs(s.dy);
      this.turn(across ? "side" : s.dy > 0 ? "back" : "front", s.dx < 0);
    }
    const v = this.frames[this.shadowView];
    const img = s.walking ? v.walk[Math.floor(now / STEP_MS) % v.walk.length]! : v.stand;
    this.own(img);
    const sq = WALK.shadowSquares / SHADOW_PX;
    f.x = s.x;
    f.y = s.y;
    f.z = 0;
    f.w = img.width * sq;
    f.h = img.height * sq;
    f.flip = this.shadowView === "side" && this.shadowLeft;
    f.ax = v.ax;
    f.ay = v.ay;
    f.alpha = this.seen;
    f.shrunk = false;
    f.over = 0;
    this.engine.figure(f);
  }
  private drawYou(now: number, t: number): void {
    const y = this.you;
    const f = this.fig;
    const { plain, art } = this.pawn;
    const pad = art?.pad ?? 0;
    const k = 1 + 2 * pad;
    if (y.walking && y.dx) this.youLeft = y.dx < 0;
    if (this.pawn.rider?.ready) return this.drawRider(this.pawn.rider, now, t);
    this.own(art?.img ?? plain);
    f.x = y.x;
    f.y = y.y;
    f.z = y.walking ? Math.sin(Math.PI * t) * TOWN_FEEL.youHop : 0;
    f.w = f.h = TOWN_FEEL.youSquares * k;
    f.ax = 0.5;
    f.ay = (pad + PAWN_FOOT) / k;
    f.flip = this.youLeft;
    f.alpha = 1;
    f.shrunk = true;
    f.over = 0;
    this.engine.figure(f);
    // (An item that plays in the town: its loop's frame, a patch over the still in the same place, as the town draws it.)
    const patch = art?.loop ? loopAt(art.loop, now) : null;
    if (art && patch) {
      const [iw, ih, lp] = [art.img.width, art.img.height, art.loop!];
      const ax = (0.5 * iw - lp.x) / patch.width;
      f.img = patch;
      f.w = (f.w * patch.width) / iw;
      f.h = (f.h * patch.height) / ih;
      f.ax = f.flip ? 1 - ax : ax;
      f.ay = (f.ay * ih - lp.y) / patch.height;
      f.over = 0.001;
      this.engine.figure(f);
    }
    f.shrunk = false;
  }

  /** You on your ride or in your outfit, from the side, the way you walk here: as the town draws it (render.ts `drawRider`). */
  private drawRider(rd: Rider, now: number, t: number): void {
    const y = this.you;
    const f = this.fig;
    const rv = rd.views[0];
    const i = y.walking ? rv.moveIndex(t) : rv.idleIndex(now);
    const sq = TOWN_FEEL.youSquares / 100;
    this.own((y.walking ? rv.frames.move : rv.frames.idle)[i]!);
    f.x = y.x;
    f.y = y.y;
    f.z = y.walking ? rv.lift[i]! * sq : 0;
    f.w = rv.w * sq;
    f.h = rv.h * sq;
    f.flip = this.youLeft;
    f.ax = f.flip ? 1 - rv.footX : rv.footX;
    f.ay = rv.footY;
    f.alpha = 1;
    f.shrunk = true;
    f.over = 0;
    this.engine.figure(f);
    f.shrunk = false;
  }

  /** Where the point `z` squares over (x, y) is on the screen (CSS px in the box) and the pixels a square there; null: behind the camera. */
  screenOf(x: number, y: number, z = 0): { x: number; y: number; k: number } | null {
    return this.engine.project(x, y, z, this.pt) ? { x: this.pt.x, y: this.pt.y, k: this.pt.k } : null;
  }

  /** What a step can light, as a box on the screen: the lit square, a figure foot to head, Moo and Moon's home. Null: it isn't in view. */
  boxOf(what: Named): Box | null {
    const s = this.place.stops;
    if (what === "square") {
      const q = this.lit;
      return q && around([[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([dx, dy]) => this.screenOf(q.x + dx!, q.y + dy!)));
    }
    if (what === "moo" || what === "peak") {
      const b = this.place.homeBox[what === "moo" ? 0 : 1]!;
      const [w, h] = [b.box.front.w / pxOf(b.box) / 2, b.box.front.h / pxOf(b.box)];
      return around([[-w, 0], [w, 0], [-w, h], [w, h]].map(([dx, z]) => this.screenOf(b.fx + dx!, b.fy, z)));
    }
    const [at, w, h] = what === "you" ? [this.you, TOWN_FEEL.youSquares, TOWN_FEEL.youSquares] : what === "shadow" ? [this.shadow, 0.8, WALK.shadowSquares] : [s.hollow.boss, (TOWN_FEEL.bossSquares * HOLLOW.w) / HOLLOW.h, TOWN_FEEL.bossSquares];
    const foot = this.screenOf(at.x, at.y);
    // (Your pawn's picture has a little room under its foot: the opening's pawn lands on it to the pixel.)
    const up = what === "you" ? PAWN_FOOT : 1;
    return foot && { left: foot.x - (w * foot.k) / 2, top: foot.y - up * h * foot.k, width: w * foot.k, height: h * foot.k };
  }

  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    this.engine.dispose();
    this.pawnDone();
    this.canvas.width = this.canvas.height = 0;
  }
}
