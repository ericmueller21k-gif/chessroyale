/**
 * Your own pawn, drawn from its shapes at the size it shows (Eric, Dec 22: "render the fucking thing"; docs/rules/eric.md). A picture made
 * at one size and stretched to another is ragged (nearest) or soft (filtered), and no filter mends that. So whoever draws you (the
 * street, a room, the token maze) says how many device pixels your pawn's box takes (`want`), your pawn, its items and every frame of your
 * ride are made at that size, and put down one pixel for one on whole pixels.
 *
 * They're made off to the side, a frame an animation frame, what's on the screen first. Until the new size's set is whole the last one is
 * shown stretched, so you're never missing; the first is made under a loading card.
 */
import { sideOfPawn, type ItemLook } from "@chessroyale/core";
import { newView, setView, stepCams } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { svgImage } from "../components/rides/draw.tsx";
import { upName } from "./frame-report.ts";
import { art2d } from "./paint.ts";
import { PAWN_FOOT, type PlainPawn, type YouArt } from "./render.ts";
import type { Rider, RiderView } from "./rides.ts";
import type { Pen } from "../world/pen.ts";
import { dressed, ownRider, yourLook } from "./you-figure.ts";
import { lookKey, plainPawn, wholePx } from "./you-look.ts";

/** What you look like: your pawn, what it wears (null: nothing) and your ride (null: on foot). */
export interface SharpLook {
  plain: PlainPawn;
  side: "w" | "b";
  wear: ItemLook | null;
  on: NonNullable<ItemLook["ride"]> | null;
}
/** The device pixels your pawn's box takes standing on the street at zoom step `zoom`, in a box of W x H CSS px. */
export function streetPx(W: number, H: number, DPR: number, zoom: number): number {
  setView(VIEW, W, H, 0, 1, 0, 0, stepCams(TOWN_FEEL.streetZoomSteps, zoom, CAMS), zoom);
  return TOWN_FEEL.youSquares * VIEW.kf * DPR;
}
const VIEW = newView();
const CAMS = { tall: { ...TOWN_FEEL.camStreetTall }, wide: { ...TOWN_FEEL.camStreetWide } };

/**
 * The size you're drawn at, on the street and in a room. Walking, the camera trails you by up to 1.6 squares (3.2 on Cheetah Shoes): at
 * the street's default zoom that drew you 0.71 times your size running up the screen and 1.7 times running down it, and no picture fits
 * that. So while the camera's on you, you're the size you are standing: one size a zoom step.
 */
export class HeldSize {
  /** How far your size is held to the zoom's own (1), or is where you stand's (0): it eases between, so it never jumps. */
  private hold = 1;
  private px = 0;
  private since = 0;
  private on = true;
  /** CSS px a square to draw you at, standing where the true size is `k` and the camera's own point's is `kf`; `on`: the camera's on you. */
  at(k: number, kf: number, on: boolean, DPR: number, now: number, dt: number): number {
    const to = on ? 1 : 0;
    this.on = on;
    if (!this.px) this.hold = to;
    this.hold += (to - this.hold) * (1 - Math.exp(-8 * dt));
    if (Math.abs(this.hold - to) < 0.002) this.hold = to;
    const shown = this.hold === 1 ? kf : k ** (1 - this.hold) * kf ** this.hold;
    const px = TOWN_FEEL.youSquares * shown * DPR;
    if (Math.abs(px - this.px) > 0.25) ((this.px = px), (this.since = now));
    return shown;
  }
  /** The camera's off you and your size has held still: the pixels of your pawn's box to make you at (0: not now). */
  steady(now: number): number {
    return !this.on && now - this.since > 250 ? this.px : 0;
  }
}

/** A picture made for a pawn's box of `px` device pixels shows at `shown`: near enough to go on the screen one pixel for one. */
export const fits = (px: number, shown: number): boolean => Math.abs(shown - px) <= 0.5;

/** (A 2D canvas or its pen, scaled by `DPR`) `img` put down one pixel for one with its corner nearest (x, y) CSS px, mirrored in its box with `flip`. */
export function putWhole(g: Pen, img: HTMLCanvasElement, DPR: number, x: number, y: number, flip = false): void {
  const w = img.width / DPR;
  const left = Math.round(x * DPR) / DPR;
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(flip ? left + w : left, Math.round(y * DPR) / DPR);
  if (flip) g.scale(-1, 1);
  g.drawImage(img, 0, 0, w, img.height / DPR);
  g.restore();
}

/** Another pawn's picture (or an item's) where one stands in a room: made for the pixels it takes there, again once that has held still. */
export class SharpPic<T extends { img: HTMLCanvasElement }> {
  private pic: { pic: T; px: number } | null = null;
  private px = 0;
  private since = 0;
  private asked = 0;
  /** `make`: it at `px` device pixels a pawn's box (null: its art didn't come). */
  constructor(private readonly make: (px: number) => Promise<T | null> | T) {}
  /** The picture to draw at `px` now, and the pixels a pawn's box it was made at. Null: none yet. */
  at(px: number, now: number): { pic: T; px: number } | null {
    if (Math.abs(px - this.px) > 0.5) ((this.px = px), (this.since = now));
    const to = wholePx(px);
    if (to !== this.asked && (!this.asked || now - this.since > 250)) {
      this.asked = to;
      void Promise.resolve(this.make(to)).then((pic) => pic && to === this.asked && (this.pic = { pic, px: to }), () => {});
    }
    return this.pic;
  }
}

type Anim = "idle" | "move";
type View = 0 | 1 | 2;

/** A size no longer shown is kept only while its pictures take no more than this. */
const KEEP_MB = 24;
const picturesOf = (f: Figure): HTMLCanvasElement[] => (f.art ? [f.art.img, ...(f.art.loop?.frames ?? []), ...(f.leans?.values() ?? []), ...(f.rider?.pictures() ?? [])] : []);
const bytesOf = (f: Figure): number => picturesOf(f).reduce((n, c) => n + c.width * c.height * 4, 0);

/** A walk's lean is drawn in this many steps to each side. */
const LEANS = 3;

/** Your pawn leaning `step` of `LEANS` round its foot, as an SVG `W` pixels wide. */
function leaning({ svg, pad }: YouArt, step: number, W: number): string {
  const box = 100 * (1 + 2 * pad);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-100 * pad} ${-100 * pad} ${box} ${box}" width="${W}" height="${W}"><g transform="rotate(${(step / LEANS) * TOWN_FEEL.hobbleTilt} 50 ${100 * PAWN_FOOT})">${svg}</g></svg>`;
}

/** Your figure at one size. */
class Figure {
  art: YouArt | null = null;
  rider: Rider | null = null;
  over = false;
  /** You on foot leaning (a room's walk), by the step of `LEANS`: your shapes turned round your foot. Made once asked for. */
  leans: Map<number, HTMLCanvasElement> | null = null;
  /** Done, or failed (your everyday figure is shown then). */
  readonly settled: Promise<void>;
  constructor(
    readonly look: SharpLook,
    readonly px: number,
    hurry: boolean,
  ) {
    const l = look;
    this.settled = dressed(l.wear, l.plain, !!l.on, l.side, !l.on, px).then(([art, back]) => {
      // (Something worn whose pictures didn't come: never you undressed.)
      if (this.over || (!art && lookKey(l.wear))) return;
      this.art = art ?? plainPawn(l.plain, px);
      const rd = (this.rider = l.on ? ownRider(l.on, this.art, back ?? this.art, l.side, px) : null);
      if (!rd) return;
      if (hurry) rd.hurry();
      return new Promise((go) => rd.settled(go));
    });
    void this.settled.then(() => (this.failed = !this.whole));
  }
  failed = false;
  /** (`SharpYou.lean`) Every lean's picture made, once. */
  lean(): void {
    if (this.leans || !this.art?.svg) return;
    const { art } = this;
    const { img } = art;
    const m = (this.leans = new Map<number, HTMLCanvasElement>());
    for (let i = -LEANS; i <= LEANS; i++) {
      if (!i) continue;
      void svgImage(leaning(art, i, img.width)).then((pic) => {
        if (this.over) return;
        const c = upName(document.createElement("canvas"), "dressed pawn");
        c.width = img.width;
        c.height = img.height;
        art2d(c).drawImage(pic, 0, 0);
        m.set(i, c);
      }, () => {});
    }
  }
  get whole(): boolean {
    return !!this.art && (!this.rider || this.rider.ready);
  }
  drop(): void {
    this.over = true;
    this.rider?.drop();
  }
}

export class SharpYou {
  private look: SharpLook | null = null;
  private cur: Figure | null = null;
  private next: Figure | null = null;
  /** The size shown before this one, whole, kept while it's small (`KEEP_MB`): back from a zoom, or out of a room, it's there at once. */
  private was: Figure | null = null;
  private asked = 0;
  /** `gone`: pictures of yours that are done with (the engine lets its copies go; a ride's frames say so themselves, `watchRiderDrops`). */
  constructor(private readonly gone: (imgs: HTMLCanvasElement[]) => void = () => {}) {}

  /** You wear something on your pawn. */
  get dressed(): boolean {
    return !!lookKey(this.look?.wear);
  }
  /** Your ride with every frame made, at whichever size is there: what you're drawn on. Null: on foot, or it's still being made. */
  get rider(): Rider | null {
    if (!this.look?.on) return null;
    return [this.cur, this.next].find((f) => f?.rider?.ready)?.rider ?? null;
  }
  /** (Tests) Your pawn's picture held now. */
  get art(): YouArt | null {
    return (this.cur ?? this.next)?.art ?? null;
  }
  /** Your ride, made or on its way. */
  get soon(): Rider | null {
    return this.look?.on ? (this.next?.rider ?? this.cur?.rider ?? null) : null;
  }
  /** You're dressed as `l` from now on (null: not shown). */
  wear(l: SharpLook | null): void {
    this.look = l;
    this.drop(this.next);
    this.drop(this.was);
    this.next = this.was = null;
    // (What you wore stays on the screen until the new look is made.)
    if (!l) this.cur = (this.drop(this.cur), null);
    this.make(false);
  }
  /**
   * Your pawn's box takes `px` device pixels on the screen, or will in a moment (a zoom on its way). `hurry`: made in one go, under a
   * loading card.
   */
  want(px: number, hurry = false): void {
    const at = wholePx(px);
    if (!(at > 0) || at === this.asked) return;
    this.asked = at;
    this.make(hurry);
  }
  private make(hurry: boolean): void {
    if (!this.look || !this.asked) return;
    this.drop(this.next);
    this.next = null;
    const { cur } = this;
    if (cur?.px === this.asked && cur.look === this.look) return;
    if (this.was?.px === this.asked) return void (([this.cur, this.was] = [this.was, this.cur?.whole ? this.cur : (this.drop(this.cur), null)]));
    this.next = new Figure(this.look, this.asked, hurry);
  }
  private drop(f: Figure | null): void {
    if (!f) return;
    const imgs = picturesOf(f);
    f.drop();
    this.gone(imgs);
  }
  /** Resolves once the size asked for is made (or can't be): a loading card waits for it. */
  async settled(): Promise<void> {
    for (let f = this.next; f; f = this.next !== f ? this.next : null) await f.settled;
  }
  /** The new size takes over from the old one. */
  private turn(): void {
    this.drop(this.was);
    this.was = this.cur;
    this.cur = this.next;
    this.next = null;
    if (this.was && (this.was.look !== this.look || bytesOf(this.was) > KEEP_MB * 1e6)) this.was = (this.drop(this.was), null);
  }
  /** The size asked for can be drawn now, standing (or never will be: its pictures didn't come). */
  shows(): boolean {
    const n = this.next;
    return !n || n.failed || (!!n.art && (!n.rider || ([0, 1, 2] as const).some((v) => n.rider!.has(v, "idle"))));
  }

  /** Every picture of a size of yours can be drawn now, all your ride's frames with it. */
  made(up: (imgs: readonly HTMLCanvasElement[]) => boolean): boolean {
    return !!this.cur || (!!this.next?.whole && up(picturesOf(this.next)));
  }
  /** You on foot: the picture, and the size it was made at. `up`: these pictures can be drawn now (on the GPU). */
  pawn(up: (imgs: readonly HTMLCanvasElement[]) => boolean = () => true): { art: YouArt; px: number } | null {
    for (const f of [this.next, this.cur]) {
      if (!f?.art || !up([f.art.img])) continue;
      // (On your ride but sitting: its frames may still be on their way.)
      if (f === this.next && f.whole && up(picturesOf(f))) this.turn();
      return { art: f.art, px: f.px };
    }
    return null;
  }
  /** You on foot leaning `share` (-1 to 1) of the walk's widest lean, or upright while that's being made. */
  lean(share: number): HTMLCanvasElement | null {
    const f = this.next?.art ? this.next : this.cur;
    f?.lean();
    const i = Math.round(share * LEANS);
    return (i ? f?.leans?.get(i) : null) ?? f?.art?.img ?? null;
  }
  /** You on your ride, from `view`: the view its frames are in, and the size they were made at. */
  ride(view: View, anim: Anim, up: (imgs: readonly HTMLCanvasElement[]) => boolean = () => true): { rd: Rider; rv: RiderView; px: number } | null {
    const n = this.next;
    if (n?.rider && !n.rider.ready) n.rider.first(view, anim);
    for (const f of [n, this.cur]) {
      const rd = f?.rider;
      if (!f || !rd?.has(view, anim) || !up(rd.views[view].frames[anim])) continue;
      // (Once all of it can be drawn: a first step never finds its move missing with the last size let go.)
      if (f === n && f.whole && up(picturesOf(f))) this.turn();
      return { rd, rv: rd.views[view], px: f.px };
    }
    return null;
  }
  /** Every picture held now, for the GPU to have before it's needed. */
  pictures(): HTMLCanvasElement[] {
    return [this.cur, this.next, this.was].flatMap((f) => (f ? picturesOf(f) : []));
  }
  /** (Tests) The picture `img` of yours as drawings `W` pixels wide, from the back to the front (`Rider.shapesOf`). */
  shapes(img: HTMLCanvasElement, W: number): string[] | null {
    for (const f of [this.cur, this.next, this.was]) {
      const lean = [...(f?.leans ?? [])].find(([, c]) => c === img)?.[0] ?? 0;
      if (f?.art?.svg && (f.art.img === img || lean)) return [leaning(f.art, lean, W)];
      const s = f?.rider?.shapesOf(img, W);
      if (s) return s;
    }
    return null;
  }
  /** (Tests) The size asked for, the one shown, and the bytes held. */
  state(): { asked: number; px: number; making: boolean; bytes: number; pictures: number } {
    const all = this.pictures();
    return { asked: this.asked, px: this.cur?.px ?? this.next?.px ?? 0, making: !!this.next && !this.next.whole, bytes: all.reduce((n, c) => n + c.width * c.height * 4, 0), pictures: all.length };
  }
  close(): void {
    this.wear(null);
  }
}

/** Your figure for a screen besides the town (the token maze), wearing your look: ask for its size (`want`) as the screen's box is known. */
export function yourFigure(gone: (imgs: HTMLCanvasElement[]) => void): SharpYou {
  const { on, color, side, wear } = yourLook();
  const you = new SharpYou(gone);
  you.wear({ plain: { side, tint: null }, side: sideOfPawn(color), wear, on: on ?? null });
  return you;
}
