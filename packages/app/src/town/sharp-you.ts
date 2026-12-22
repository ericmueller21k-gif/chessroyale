/**
 * Your own pawn, drawn from its shapes at the size it shows (Eric, Dec 22: "render the fucking thing"; docs/rules/eric.md). A picture made
 * at one size and stretched to another is ragged (nearest) or soft (filtered), and no filter mends that. So whoever draws you (the
 * street, a room, the token maze) says how many device pixels your pawn's box takes (`want`), your pawn, its items and every frame of your
 * ride are made at that size, and put down one pixel for one on whole pixels.
 *
 * They're made off to the side, a frame an animation frame, what's on the screen first. Until the new size's set is whole the last one is
 * shown stretched (or, with none, your figure everyone's size is made at: rides.ts RIDE_PX), so you're never missing.
 */
import type { ItemLook } from "@chessroyale/core";
import { newView, setView, stepCams } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import type { PlainPawn, YouArt } from "./render.ts";
import type { Rider, RiderView } from "./rides.ts";
import { dressed, ownRider } from "./you-figure.ts";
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

type Anim = "idle" | "move";
type View = 0 | 1 | 2;

/** Your figure at one size. */
class Figure {
  art: YouArt | null = null;
  rider: Rider | null = null;
  over = false;
  /** Done, or failed (your everyday figure is shown then). */
  readonly settled: Promise<void>;
  constructor(
    l: SharpLook,
    readonly px: number,
    hurry: boolean,
  ) {
    this.settled = dressed(l.wear, l.plain, !!l.on, l.side, !l.on, px).then(([art, back]) => {
      // (Something worn whose pictures didn't come: never you undressed.)
      if (this.over || (!art && lookKey(l.wear))) return;
      this.art = art ?? plainPawn(l.plain, px);
      const rd = (this.rider = l.on ? ownRider(l.on, this.art, back ?? this.art, l.side, px) : null);
      if (!rd) return;
      if (hurry) rd.hurry();
      return new Promise((go) => rd.settled(go));
    });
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
  private asked = 0;
  /** `gone`: pictures of yours that are done with (the engine lets its copies go; a ride's frames say so themselves, `watchRiderDrops`). */
  constructor(private readonly gone: (imgs: HTMLCanvasElement[]) => void = () => {}) {}

  /** You're dressed as `l` from now on (null: not shown). */
  wear(l: SharpLook | null): void {
    this.look = l;
    this.drop(this.cur);
    this.drop(this.next);
    this.cur = this.next = null;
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
    if (this.cur?.px === this.asked) return;
    this.next = new Figure(this.look, this.asked, hurry);
  }
  private drop(f: Figure | null): void {
    if (!f) return;
    f.drop();
    if (f.art) this.gone([f.art.img, ...(f.art.loop?.frames ?? [])]);
  }
  /** Resolves once the size asked for is made (or can't be): a loading card waits for it. */
  async settled(): Promise<void> {
    for (let f = this.next; f; f = this.next !== f ? this.next : null) await f.settled;
  }
  /** The new size takes over from the old one. */
  private turn(): void {
    this.drop(this.cur);
    this.cur = this.next;
    this.next = null;
  }

  /** You on foot: the picture, and the size it was made at. `up`: these pictures can be drawn now (on the GPU). */
  pawn(up: (imgs: readonly HTMLCanvasElement[]) => boolean = () => true): { art: YouArt; px: number } | null {
    for (const f of [this.next, this.cur]) {
      if (!f?.art || !up([f.art.img])) continue;
      // (On your ride but sitting: its frames may still be on their way.)
      if (f === this.next && f.whole) this.turn();
      return { art: f.art, px: f.px };
    }
    return null;
  }
  /** You on your ride, from `view`: the view its frames are in, and the size they were made at. */
  ride(view: View, anim: Anim, up: (imgs: readonly HTMLCanvasElement[]) => boolean = () => true): { rv: RiderView; px: number } | null {
    const n = this.next;
    if (n?.rider && !n.rider.ready) n.rider.first(view, anim);
    for (const f of [n, this.cur]) {
      const rd = f?.rider;
      if (!f || !rd?.has(view, anim) || !up(rd.views[view].frames[anim])) continue;
      if (f === n && f.whole) this.turn();
      return { rv: rd.views[view], px: f.px };
    }
    return null;
  }
  /** Every picture held now, for the GPU to have before it's needed. */
  pictures(): HTMLCanvasElement[] {
    const out: HTMLCanvasElement[] = [];
    for (const f of [this.cur, this.next]) if (f?.art) out.push(f.art.img, ...(f.art.loop?.frames ?? []), ...(f.rider?.pictures() ?? []));
    return out;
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
