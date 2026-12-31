/**
 * What the town screen and the world engine share of the town's looks (`TownLooks`, last), and the few pictures of its people drawn in
 * more than one place: the pawn and its dressed pictures, a boss's face box, a statue's quote. The town itself is drawn by the world
 * engine (engine3d.ts); until Dec 31 this file was the old 2D renderer.
 */
import { renderFrame, type Character } from "../characters/sprite.ts";
import { YOUNG_DX, YOUNG_DY } from "../characters/birdie-figure.ts";
import { TIMBER_ROOM } from "../characters/timber-figure.ts";
import { portraitOf } from "../characters/portraits.ts";
import { BOSS_ROSTER } from "@chessroyale/core";
import { newView, type View } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { COLISEUM_CHIP } from "./houses/index.ts";
import { HOUSE_ZEBRA_CHIP } from "./houses/zebra.ts";
import { HOUSE_RECLUSE_CHIP } from "./houses/recluse.ts";
import { HOUSE_TOWER_CHIP } from "./houses/tower.ts";
import { CLOSE, QUOTE_INK, STATUE_W, statueFrame, statueH, statueSteps } from "./houses/statues.ts";
import { CAP, lineWidth, renderLines } from "./sign-font.ts";
import { art2d } from "./paint.ts";
import type { SidekickSheet } from "./sidekick-sheets.ts";
import type { Rider } from "./rides.ts";
import { upName } from "./frame-report.ts";
import type { Baked } from "./baked.ts";
import { BOSS_ART, faceArt, sheetName, sidekickFrame, type TownArt } from "./pictures.ts";
import { ALL_HOMES, STATUES, hasTownBoss, isSprite, type Boss, type Home, type HomeId, type Person, type Place, type Statue, type StatueId, type Table, type TownBossId } from "./world.ts";

/** Each boss's sprite (its real one: its `idle` frames). */
export { BOSS_ART };
/**
 * Each town figure's face box (x, y and a side, in its own pixels): what its edge chip and its large-map portrait show. Taken from its
 * boss's portrait window (portraits.gen.ts, made from the drawing and kept in step with it by portraits.test.ts), so a redrawn boss
 * moves its box with it (Nov 27: Chandy's, Folio's and Birdie's hand-set boxes had drifted off their heads). A square round the window's
 * middle, its longer side, inside the figure's frame. `PORTRAIT_AT`: where the town figure sits in the portrait's frame, where the board
 * figure keeps room round it (on the right only: none).
 */
const PORTRAIT_AT: Partial<Record<TownBossId, readonly [dx: number, dy: number]>> = { timber: [TIMBER_ROOM.left, TIMBER_ROOM.top], birdie: [YOUNG_DX, YOUNG_DY] };
/** Room round a portrait whose corner matters in the round chip (px of its art): Bramble's pom-pom, never cut (Eric, Dec 28). */
const FACE_ROOM: Partial<Record<TownBossId, number>> = { bramble: 4 };
function portraitFace(h: Home & { id: TownBossId }): readonly [x: number, y: number, size: number] {
  const p = portraitOf(BOSS_ROSTER.find((b) => b.id === h.id)!.kit)!;
  const ch = BOSS_ART[h.id];
  const [dx, dy] = PORTRAIT_AT[h.id] ?? [0, 0];
  const [fx, fy, fw, fh] = p.face;
  const size = Math.min(ch.w, ch.h, Math.max(fw, fh) + (FACE_ROOM[h.id] ?? 0));
  const at = (mid: number, len: number) => Math.max(0, Math.min(len - size, Math.round(mid - size / 2)));
  return [at(fx + fw / 2 - dx, ch.w), at(fy + fh / 2 - dy, ch.h), size];
}
export const BOSS_FACE: Record<HomeId, readonly [x: number, y: number, size: number]> = {
  ...(Object.fromEntries(ALL_HOMES.filter(hasTownBoss).map((h) => [h.id, portraitFace(h)])) as Record<TownBossId, readonly [number, number, number]>),
  // The homes with nobody out front: a box in the home's own picture (chipFace), kept with its drawing.
  zebra: HOUSE_ZEBRA_CHIP,
  recluse: HOUSE_RECLUSE_CHIP,
  tower: HOUSE_TOWER_CHIP,
};

/** (Tests) How far round a test hook's tap point must still be on its target: a tap's whole pixel, and then some (`clearAt`). */
export const TAP_ROOM_PX = 2;
/** A tag's font, a home's name's and a speech bubble's (engine3d.ts draws them): `labelFonts`. */
const LABEL_FONTS = ["600 11px Archivo, system-ui, sans-serif", '400 16px "Archivo Black", Archivo, system-ui, sans-serif', "500 12px Archivo, system-ui, sans-serif"];

// ---- The pawn (the boards' own, HunChess's: scripts/pieces/build.mjs `PAWN`), drawn once per look at a good size.
export const PAWN_PATH =
  "M 22.5,9 A 4,4 0 0 1 25.7,15.4 C 27.8,16.4 29.1,18.4 29.1,20.6 C 29.1,22.8 28,24.6 26.5,25.7 C 29.6,27.2 32.6,31 33,36 L 33.8,36.5 C 34.3,36.8 34.4,37.2 34.4,37.7 L 34.4,38.9 C 34.4,39.3 34.1,39.5 33.7,39.5 L 22.5,39.5 L 11.3,39.5 C 10.9,39.5 10.6,39.3 10.6,38.9 L 10.6,37.7 C 10.6,37.2 10.7,36.8 11.2,36.5 L 12,36 C 12.4,31 15.4,27.2 18.5,25.7 C 17,24.6 15.9,22.8 15.9,20.6 C 15.9,18.4 17.2,16.4 19.3,15.4 A 4,4 0 0 1 22.5,9 Z";
/** The pawn's base, its left and right edges at its widest (x of its 45): where it stands. */
export const PAWN_BASE: readonly [number, number] = [10.6, 34.4];
export const PAWN_PX = 160;
/** The pawn's head is this far down its box (its top at y 9 of the piece's 45): name tags sit on it. */
export const PAWN_HEAD = 9 / 45;
/**
 * And its base's foot (the path's bottom at y 39.5, and half its outline): this point stands on the square's middle, so
 * the base sits on the square. (Slices 1 to 4 stood it at 0.96, about a tenth of a square lower: it seemed to float.)
 */
export const PAWN_FOOT = (39.5 + 0.75) / 45;

/** Your own pawn's picture: the plain pawn, or your dressed pawn (`pad`: the margin round the pawn's box for its items). */
export interface YouArt {
  img: HTMLCanvasElement;
  pad: number;
  /** The top of what's drawn (a hat over the head), down its box: your name tag sits on it. */
  top: number;
  /** The pixels a pawn's box it was made at, if not PAWN_PX (yours: you-figure.ts `yourPx`). */
  px?: number;
  /** The part of `img` anything is drawn in (shares of it: left, top, right, bottom): a ride's frame is made no bigger than it needs. */
  box?: readonly [number, number, number, number];
  /** The same shapes as SVG, on the pawn's 100 x 100 square: a ride's frame that tilts the pawn draws them turned (rides.ts). */
  svg?: string;
  /** (Dec 29) On a ride, holding something: the same picture in two, for its frames (rides.ts): what the seat hides, and what's held. */
  split?: SplitPawn;
  /**
   * (Nov 27) An item that plays in the town: its loop's frames, painted once as it was dressed (you-look.ts), each the size of `img`; they
   * cover `fromMs` to `toMs` of every `loopMs`, the still `img` the rest (TOWN_ITEM_FRAMES).
   */
  loop?: ItemLoop;
}
/** A dressed pawn's picture in two, each the size of the whole one and with its shapes: the pawn and what it wears, and what it holds (`box`: the part drawn in). */
export interface SplitPawn {
  body: { img: HTMLCanvasElement; svg: string };
  held: { img: HTMLCanvasElement; svg: string; box: readonly [number, number, number, number] };
}
/**
 * (Nov 27) An item's loop as patches over the still picture (you-look.ts `patches`): each frame only the box of pixels the loop changes, at
 * (`x`, `y`) px of `img`, the rest cleared; they cover `fromMs` to `toMs` of every `loopMs`, the still alone the rest (TOWN_ITEM_FRAMES).
 */
export interface ItemLoop {
  frames: HTMLCanvasElement[];
  x: number;
  y: number;
  loopMs: number;
  fromMs: number;
  toMs: number;
}
/** The patch to draw over a dressed pawn's still at `now` (one clock for everyone), or null: the still alone. Nothing made. */
export function loopAt(l: ItemLoop | undefined, now: number): HTMLCanvasElement | null {
  if (!l?.frames.length) return null;
  const u = ((now % l.loopMs) + l.loopMs) % l.loopMs;
  if (u < l.fromMs || u >= l.toMs) return null;
  return l.frames[Math.min(l.frames.length - 1, Math.floor(((u - l.fromMs) / (l.toMs - l.fromMs)) * l.frames.length))]!;
}
/** A plain pawn: its side's color, or a tint of its own. */
export interface PlainPawn {
  side: "light" | "dark";
  tint: string | null;
}
const PAWN_LINE = 1.5;
const pawnFill = (p: PlainPawn) => p.tint ?? (p.side === "light" ? "#ffffff" : "#000000");
/** The plain pawn drawn from its shape, its box `size` px a side with its corner at (x, y). Every picture of it is made here, at its own size. */
export function paintPawn(g: CanvasRenderingContext2D, p: PlainPawn, x: number, y: number, size: number): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 45, size / 45);
  const path = new Path2D(PAWN_PATH);
  g.fillStyle = pawnFill(p);
  g.fill(path);
  g.lineWidth = PAWN_LINE;
  g.lineCap = "round";
  g.strokeStyle = "#000000";
  g.stroke(path);
  g.restore();
}
/** The same shape as SVG on the pawn's 100 x 100 square, for a picture that turns it (rides.ts). */
export const pawnSvg = (p: PlainPawn): string => `<svg width="100" height="100" viewBox="0 0 45 45"><path d="${PAWN_PATH}" fill="${pawnFill(p)}" stroke="#000000" stroke-width="${PAWN_LINE}" stroke-linecap="round"/></svg>`;
const pawnCache = new Map<string, HTMLCanvasElement>();
/** A plain pawn's picture, `px` pixels a side (PAWN_PX: everyone's; yours: you-figure.ts `yourPx`). */
export function pawnImage(side: "light" | "dark", tint: string | null, px = PAWN_PX): HTMLCanvasElement {
  const key = `${side}${tint ?? ""}${px}`;
  let c = pawnCache.get(key);
  if (c) return c;
  c = upName(document.createElement("canvas"), "pawn");
  c.width = c.height = Math.round(px);
  paintPawn(art2d(c), { side, tint }, 0, 0, c.width);
  pawnCache.set(key, c);
  return c;
}

/** An edge chip this frame: which place (a home, or the Colosseum), where on the box's edge, which way its arrow points (degrees). */
export interface Chip {
  place: Place | null;
  x: number;
  y: number;
  angle: number;
}

/** What a tap landed on. */
export type Hit =
  | { kind: "square"; c: number; r: number }
  | { kind: "house"; home: Home }
  | { kind: "coliseum" }
  | { kind: "shop" }
  /** (Dec 18) The west gate while the Holiday Dungeon is open (dungeon-gate.ts): its card. */
  | { kind: "dungeon" }
  | { kind: "statue"; statue: Statue }
  | { kind: "table"; table: Table }
  | { kind: "boss"; boss: Boss }
  | { kind: "person"; person: Person };

/** A character's first idle frame on a canvas. */
function canvasOf(ch: Character): HTMLCanvasElement {
  const { w, h, data } = renderFrame(ch, ch.anims.idle!.frames[0]!);
  const c = upName(document.createElement("canvas"), "figure");
  c.width = w;
  c.height = h;
  art2d(c).putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
  return c;
}

/** A quote's lettering at one size: its canvas, `s` device pixels a font pixel, its lines, their pitch and height. */
export interface QuoteArt {
  cv: HTMLCanvasElement;
  s: number;
  n: number;
  pitch: number;
  lineH: number;
}

/** A quote wrapped into lines no wider than `maxW` font pixels (null: a word alone is wider). */
export function wrapQuote(text: string, maxW: number): string[] | null {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (lineWidth(word) > maxW) return null;
    const t = line ? `${line} ${word}` : word;
    if (line && lineWidth(t) > maxW) {
      lines.push(line);
      line = word;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** A quote's lettering: its lines in `s` device pixels a font pixel, `lead` font pixels apart, over their edge (e pixels down and right). */
export function quoteArt(id: StatueId, lines: string[], s: number, e: number, lead: number): QuoteArt {
  const lh = lines.length * CAP + (lines.length - 1) * lead;
  const lw = Math.max(...lines.map(lineWidth));
  const ink = QUOTE_INK[id];
  const cv = upName(document.createElement("canvas"), "quote");
  cv.width = lw * s + e;
  cv.height = lh * s + e;
  const g = art2d(cv);
  g.drawImage(renderLines(lines, lw, lh, s, ink.edge, lead), e, e);
  g.drawImage(renderLines(lines, lw, lh, s, ink.ink, lead), 0, 0);
  return { cv, s, n: lines.length, pitch: (CAP + lead) * s, lineH: CAP * s + e };
}

/** The Colosseum's chip shows all of its icon. */
const CHIP_ICON_BOX = [0, 0, COLISEUM_CHIP.w] as const;

/**
 * What the town screen (Town.tsx) and the world engine share: the view, the edge chips, everyone's dressed pawns and rides (engine3d.ts
 * `Looks`), and the few pictures read outside the 3D town: the places' faces, the sidekicks', and the statues' close-ups.
 */
export class TownLooks {
  readonly view: View = newView();
  W = 1;
  H = 1;
  DPR = 1;
  readonly chips: Chip[] = Array.from({ length: TOWN_FEEL.maxChips }, () => ({ place: null, x: 0, y: 0, angle: 0 }));
  /** The buttons' box over the world (set by Town.tsx): no chip covers it. */
  readonly keepClear = { x: 0, y: 0, w: 0, h: 0 };
  /**
   * The close-up on a statue (Town.tsx sets it every frame): which (its index in STATUES; -1: none), how far the camera's
   * glide in has come (0 to 1, eased), and its quote: ms since it began to render in (-1: not yet) and how much of it is
   * left as you leave (1 to 0).
   */
  readonly close = { i: -1, e: 0, quoteMs: -1, quoteLeft: 1 };
  /** Your dressed pawn (null: the plain pawn): set by Town.tsx when your look changes. */
  youArt: YouArt | null = null;
  /** Each bot's dressed pawn (its crate items, drawn once when the page opens: Town.tsx), by person id; none: plain. */
  readonly botArt = new Map<string, YouArt>();
  /**
   * Your ride with you on it, and anyone else's by person id (Oct 31: rides.ts; set by Town.tsx once every frame is
   * composed, so nothing is made here): drawn in place of the pawn while not seated at a table.
   */
  youRider: Rider | null = null;
  readonly riders = new Map<string, Rider>();
  /**
   * The riders asked for, yours and anyone else's (Nov 1, rides lazy: set by Town.tsx as a look is put on): while one's frames are
   * on their way (its drawing's chunk loading, then its frames composed) its person walks on foot, but in the box and under the tag
   * the rider will have (measured ahead: ride-cells.ts), so nothing moves when the ride appears.
   */
  youSoon: Rider | null = null;
  readonly ridersSoon = new Map<string, Rider>();
  /** The places' faces by id, and the sidekicks' standing frames: cut from the baked pages as the town loads (`takeFaces`). */
  private readonly faces = new Map<string, HTMLCanvasElement>();
  private readonly standing = new Map<SidekickSheet, HTMLCanvasElement>();
  private readonly closeArt: (HTMLCanvasElement | null)[] = STATUES.map(() => null);

  /** (The loading screen) The pictures a 2D context reads later, cut from the baked pages while they're in memory. */
  takeFaces({ pics, pages }: Baked, art: TownArt, people: readonly Person[]): void {
    const cut = (name: string): HTMLCanvasElement => {
      const p = pics.pic(name)!;
      const c = upName(document.createElement("canvas"), "face");
      c.width = p.w;
      c.height = p.h;
      art2d(c).drawImage(pages[p.page]!.img as CanvasImageSource, p.x, p.y, p.w, p.h, 0, 0, p.w, p.h);
      return c;
    };
    art.places.forEach((pl, i) => {
      const face = faceArt(art, i);
      this.faces.set(pl.id, face ? cut(`${face.ch.id}#0`) : canvasOf(COLISEUM_CHIP));
    });
    for (const p of people) if (isSprite(p.look) && !this.standing.has(p.look.sprite)) this.standing.set(p.look.sprite, cut(sidekickFrame(sheetName(p.look.sprite), "idle", 0)));
  }

  /** What a place's chip shows: its boss's first idle frame and the box round the boss's head, or the Colosseum's crown (nothing until the town has loaded). */
  chipFace(place: Place): { img: HTMLCanvasElement; box: readonly [x: number, y: number, size: number] } {
    return { img: this.faces.get(place.id) ?? document.createElement("canvas"), box: place.id === "coliseum" ? CHIP_ICON_BOX : BOSS_FACE[place.id] };
  }

  /** A sidekick's face for the game's strip (its idle's first frame cut to what's drawn, as an image's address), or null for a pawn. */
  spriteFace(p: Person): string | null {
    const c = isSprite(p.look) ? this.standing.get(p.look.sprite) : undefined;
    if (!c) return null;
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width;
    let y0 = c.height;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3]! > 0) ((x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y)));
    // Square, the figure standing on its bottom in the middle, so it sits in the strip's round spot like a pawn.
    const size = Math.max(x1 - x0, y1 - y0) + 1;
    const out = upName(document.createElement("canvas"), "face");
    out.width = out.height = size;
    out.getContext("2d")!.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, Math.floor((size - (x1 - x0 + 1)) / 2), size - (y1 - y0 + 1), x1 - x0 + 1, y1 - y0 + 1);
    return out.toDataURL();
  }

  /**
   * (The loading screen) Statue `i`'s close-up drawing made, a step a turn: a step of its sculpting, or one layer drawn (outlined and
   * colored) on its canvas. About 66 steps for the two, six of them 16 to 30 ms on a slowed phone.
   */
  *makeClose(i: number): Generator<void, void> {
    const id = STATUES[i]!.id;
    const steps = statueSteps(id, CLOSE);
    let r = steps.next();
    for (; !r.done; r = steps.next()) yield;
    const cv = upName(document.createElement("canvas"), "statue");
    cv.width = STATUE_W * CLOSE;
    cv.height = statueH(id) * CLOSE;
    for (const layer of r.value) {
      yield;
      art2d(cv).drawImage(canvasOf(statueFrame(id, CLOSE, [layer])), 0, 0);
    }
    this.closeArt[i] = cv;
  }
  /** Statue `i`'s finer close-up drawing, once made, else null. */
  closeDrawing(i: number): HTMLCanvasElement | null {
    return this.closeArt[i]!;
  }

  /**
   * (The loading screen) The labels' fonts, asked for now: a promise a font, settled once it's in or has failed (Town.tsx waits for
   * them before the engine makes its labels).
   */
  labelFonts(): Promise<unknown>[] {
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    if (!fonts?.load) return [];
    // (One that fails has settled too; caught here, as nothing may be waiting on it yet.)
    return LABEL_FONTS.map((f) => fonts.load(f).catch(() => undefined));
  }
}
