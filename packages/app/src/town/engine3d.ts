/**
 * The town screen's side of the world engine (Dec 6, docs/decisions/2026-12-06-world-engine.md): `/town?engine=3d`.
 *
 * The town's logic stays as it is (world.ts: who walks where; turn.ts, zoom-steps.ts, feel.ts: the chase camera's numbers; taps and
 * keys in Town.tsx). Each frame this hands the engine the camera and where every figure stands, and it answers taps from the
 * engine's projection. The engine draws on a canvas of its own under the town's; the old renderer draws nothing meanwhile.
 *
 * Three.js comes in with `world/engine.ts`, by a dynamic `import()` here: only a town opened with the switch loads it.
 */
import { artFacing } from "../characters/sprites.ts";
import { TOWN_ASKED } from "../test-switches.ts";
import { TEST_MANIFEST, TOWN_DOUBLED } from "./test-plan.ts";
import { mirrorFor } from "../characters/sprite-kit.ts";
import { bakedFile, bakedManifest } from "./baked-files.ts";
import { boxPoint, pxOf, type BoxInst } from "./boxes.ts";
import { yourPx } from "./you-figure.ts";
import { artOf } from "./houses/index.ts";
import { PARK_LAMP, PARK_LAMP_HEAD } from "./houses/park.ts";
import { frameKeys } from "../characters/sprite.ts";
import { layout, renderLines } from "./sign-font.ts";
import { Tables, tableArt } from "./tables3d.ts";
import { geomOf } from "./box-geom.ts";
import { TOWN_D, TOWN_W, colI, newView, rowI, setHeading, setView, stepCams, wrapFX, wrapFY, type View } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { P, REC } from "./frame-report.ts";
import { MAP_BOX } from "./minimap.ts";
import { BOSS_BODY, covered, seeStep, type BossOnScreen } from "./boss-body.ts";
import { figureArt, makeTownArt, sheetName, sidekickFrame } from "./pictures.ts";
import type { GateDress } from "./dungeon-gate.ts";
import { PAWN_FOOT, PAWN_HEAD, TAP_ROOM_PX, loopAt, pawnImage, type Chip, type Hit, type ItemLoop, type YouArt } from "./render.ts";
import { ZZZ_ZS, zAt, zzzGlyph, type ZAt } from "./zzz.ts";
import { BANG_COLS, BANG_ROWS, bangGlyph, bangLift } from "./gate-bang.ts";
import { SkyPainter } from "./sky-draw.ts";
import { CHAT_BOX } from "./chat.ts";
import { ShopPenguin, newPenguinPose, PENGUIN_BODY_PX } from "./shop-penguin.ts";
import { SIDEKICK_SHEETS, type SidekickSheet } from "./sidekick-sheets.ts";
import { LOOKS, SKY_STOPS, mixLights, mixMist, mixRGB, mixTint, type Look as Look4, type SkyWeights } from "./sky.ts";
import { beyondColor, glowTones, groundColors, loadPages, pictureTones, townPics, townWorld, type TownPics, type TownWorld } from "./world-town.ts";
import { DUNGEON_PLACE, HOMES, LAMPS, PROPS, SHOP_PLACE, STATUES, TABLES, figureName, isSprite, lineBubble, seated, spriteAnim, type Person, type Pose, type SpriteAnim, type Town, type Walker } from "./world.ts";
import { TAG_STYLE, coverTags, easeTag, namesMode, tagAlpha, type TagBox, type TagKind } from "./tags.ts";
import type { Engine, FigureDraw, LabelDraw } from "../world/engine.ts";
import type { GlPen } from "../world/pen.ts";
import { boundsOf, nearSide } from "../world/blocks.ts";
import { WorldIndex, blockTop, type Near } from "../world/index.ts";
import { setLens, type LensSet } from "../world/lens.ts";
import { Close3D } from "./close3d.ts";
import type { Rider, RiderTrail } from "./rides.ts";
import type { Block, Look, Pic } from "../world/types.ts";
import type { TownKind } from "./manifest.ts";
import type { LoadPiece } from "./load-steps.ts";
import { placeName } from "./place-name.ts";

/**
 * The way kept clear between the camera and you (`Engine.way`; Eric, Dec 7: "it should just be going up all the way ... really
 * close to the edge ... you shouldn't see those empty gaps"): only a building the line of sight crosses or comes this near
 * (squares) is left out. A row you walk along, a square from your pawn's middle, is farther than this: it stands whole, down to
 * the screen's edge.
 */
const NEAR_WAY = 0.4;
/** A boss this many rows from you or more is never over you (the camera stands 9.7 squares back at most: feel.ts). */
const SEE_REACH = 10;
/** How far past the world's end a block melts into the sky (squares): the engine's `PAST`. */
const BLOCK_PAST = 4;
/** (Tests, `tapPoint`) A tap point and its four neighbors, in TAP_ROOM_PX: each must land on the thing (render.ts `clearAt`). */
const ROOM: readonly (readonly [number, number])[] = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];

/**
 * Whether this page asked for the 3D engine (`?engine=3d`, anyone's): read once as the page opens (test-switches.ts `TOWN_ASKED`), so
 * the town opened from home's button, its address `/town` by then, still has it.
 */
export const ENGINE_3D: boolean = TOWN_ASKED.engine3d;

/** The look pass's switches (feel.ts `look3d`; Dec 7), or the ones `?look=` asks for on this page: `none`, or the names to keep on. */
export type LookName = keyof typeof TOWN_FEEL.look3d;
export function lookOn(asked: string | null = TOWN_ASKED.look): Record<LookName, boolean> {
  const on: Record<LookName, boolean> = { ...TOWN_FEEL.look3d };
  if (asked !== null) for (const k of Object.keys(on) as LookName[]) on[k] = asked.split(/[+, ]/).includes(k);
  return on;
}
/** The way to the sun on the town's ground (east, north): west and a little south, the side its walls' own shade is lightest on (box-geom.ts `wallShade`). */
const SUN = [-0.8, -0.6] as const;
/** The switches as the engine takes them (world/types.ts `Look`), with the town's numbers. */
export function townLook(on: Record<LookName, boolean> = lookOn()): Look {
  const f = TOWN_FEEL;
  return {
    pools: on.pools ? f.look3dPools : null,
    halo: on.glow ? f.look3dGlow : null,
    flicker: on.glow ? { depth: f.lightFlicker, ms: f.lightFlickerMs } : null,
    easeS: on.skyEase ? f.skyCheckMs / 1000 : 0,
    sun: on.sunSide ? SUN : null,
  };
}

const hex = (c: readonly number[]): number => ((Math.round(c[0]!) & 255) << 16) | ((Math.round(c[1]!) & 255) << 8) | (Math.round(c[2]!) & 255);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** A point within `r` of a box on the screen (a box of no width: none). */
const within = (box: { x: number; y: number; w: number; h: number }, x: number, y: number, r: number): boolean => box.w > 0 && x + r > box.x && x - r < box.x + box.w && y + r > box.y && y - r < box.y + box.h;
/** Three numbers of every look of the sky, mixed by the looks' weights. */
const mix3 = (w: SkyWeights, pick: (l: Look4) => readonly [number, number, number]): [number, number, number] => {
  const out: [number, number, number] = [0, 0, 0];
  for (const l of LOOKS) for (let i = 0; i < 3; i++) out[i]! += pick(l)[i]! * w[l];
  return out;
};
/** A "#rrggbb" color as a number (anything else: the press's gold). */
const cssHex = (c: string): number => (/^#[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(1), 16) : 0xffd76a);

/** The signs' lettering's ink (render.ts `SIGN_INK`). */
const SIGN_INK = "#2a2118";

/**
 * The homes' signs' lettering (render.ts `writeSign`): each place's name in the sign font, laid out for its sign's face (sign-font.ts)
 * and set on its front as a decal, a whole number of the art's pixels a font pixel where it fits so it reads as part of the art. All
 * the signs are on one picture: one texture, one draw.
 */
export function signDecals(tw: Pick<TownWorld, "world"> & { art: Pick<TownWorld["art"], "places" | "homeBox"> }): { img: HTMLCanvasElement; quads: { pts: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; u0: number; v0: number; u1: number; v1: number; box: readonly number[] }[] } | null {
  const made: { b: BoxInst; face: { x: number; y: number; w: number; h: number }; cv: HTMLCanvasElement; w: number; h: number; top: number }[] = [];
  let W = 1;
  let H = 0;
  tw.art.places.forEach((h, i) => {
    const b = tw.art.homeBox[i];
    const face = artOf(h).sign;
    if (!b || !face) return;
    const sg = layout(h.name, face.w, face.h);
    if (!sg.lines.length || sg.w < 1 || sg.h < 1) return;
    made.push({ b, face, cv: renderLines(sg.lines, sg.w, sg.h, 1, SIGN_INK), w: sg.w, h: sg.h, top: H });
    W = Math.max(W, sg.w);
    H += sg.h + 2;
  });
  if (!made.length) return null;
  const img = document.createElement("canvas");
  img.width = W;
  img.height = H;
  const g = img.getContext("2d")!;
  const p = { x: 0, y: 0 };
  const quads = made.map((m) => {
    g.drawImage(m.cv, 0, m.top);
    const B = m.b.box;
    const px = pxOf(B);
    // (The art's pixels a font pixel: a whole number where the lettering fits at one or more, else what fits.)
    const fit = Math.min(m.face.w / m.w, m.face.h / m.h) * 0.94;
    const k = fit >= 1 ? Math.floor(fit) : fit;
    const w = m.w * k;
    const hh = m.h * k;
    const lx = m.face.x + (m.face.w - w) / 2;
    const ly = m.face.y + (m.face.h - hh) / 2;
    // (A hair in front of the front's own plane.)
    const out = -0.05 / Math.max(0.1, B.depth);
    const at = (u: number, v: number): [number, number, number] => (boxPoint(m.b, B, u, out, p), [p.x, p.y, (B.front.h - v) / px]);
    return { pts: [at(lx, ly + hh), at(lx + w, ly + hh), at(lx + w, ly), at(lx, ly)] as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]], u0: 0, v0: m.top / H, u1: m.w / W, v1: (m.top + m.h) / H, box: boundsOf(tw.world.blocks[m.b.i]!) };
  });
  return { img, quads };
}

/** A figure's drawn box on the screen in the last frame (CSS px): its picture's, its foot, its head's top. */
interface Drawn {
  on: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  fx: number;
  fy: number;
  hy: number;
  depth: number;
  /** Where it stands in the world, its head's top's height there, and the screen's pixels a square at its foot. */
  wx: number;
  wy: number;
  hz: number;
  k: number;
  /** How strongly it showed (an edge's fade, a bot's coming or going). */
  alpha: number;
  /** Drawn mirrored. */
  flip: boolean;
}
/** (`labels`) A person's tag this frame: its box, what's drawn, and how much of it shows of being covered (1: all of it), eased. */
interface TagNow extends TagBox {
  i: number;
  text: string;
  kind: TagKind;
  art: LabelArt;
  scale: number;
  shown: number;
  /** When it was last drawn (one that wasn't in the last frame starts where it belongs, with no fade). */
  at: number;
}
const newDrawn = (): Drawn => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, fx: 0, fy: 0, hy: 0, depth: 0, wx: 0, wy: 0, hz: 0, k: 0, alpha: 0, flip: false });

// ---- The labels: name tags, the homes' names, a boss's speech bubble. Each a picture made once (the old renderer's looks: render.ts
// `paintTag`, `paintName`, `paintBubble`), drawn by the engine at its own size on the screen, over the world.

const FONT = "Archivo, system-ui, sans-serif";
const FONT_BLACK = '"Archivo Black", Archivo, system-ui, sans-serif';
const INK = "#1f2530";
/** A tag is made at its biggest size and drawn at 8 to 12 px; a home's name at 20, drawn at 12 to 20. */
const TAG_PX = 12;
const TAG_MIN = 8;
const NAME_PX = 20;
const NAME_MIN = 12;
/** Clear pixels round a label's picture (CSS px): its shadow's room. */
const LABEL_PAD = 8;
/** A label's picture: its canvas, its size (CSS px) and its body's box in it (what the anchor and the size are measured on). */
interface LabelArt {
  cv: HTMLCanvasElement;
  w: number;
  h: number;
  bw: number;
  bh: number;
}
function labelCanvas(bw: number, bh: number, dpr: number): { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; art: LabelArt } {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((bw + 2 * LABEL_PAD) * dpr);
  cv.height = Math.ceil((bh + 2 * LABEL_PAD) * dpr);
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, LABEL_PAD * dpr, LABEL_PAD * dpr);
  return { cv, g, art: { cv, w: cv.width / dpr, h: cv.height / dpr, bw, bh } };
}
const measure = (font: string, text: string): TextMetrics => {
  const g = (MEASURE ??= document.createElement("canvas").getContext("2d")!);
  g.font = font;
  return g.measureText(text);
};
let MEASURE: CanvasRenderingContext2D | null = null;
function pill(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
/** A name tag: a pill in its kind's colors (yours gold, a bot's white, a sidekick's blue), the name on it. */
function paintTag(text: string, kind: TagKind, dpr: number): LabelArt {
  const font = `600 ${TAG_PX}px ${FONT}`;
  const bw = measure(font, text).width + TAG_PX * 1.25;
  const bh = TAG_PX + (8 * TAG_PX) / 11;
  const { g, art } = labelCanvas(bw, bh, dpr);
  const st = TAG_STYLE[kind];
  g.shadowColor = "rgba(0,0,0,.25)";
  g.shadowBlur = 4 * dpr;
  g.fillStyle = st.pill;
  pill(g, 0, 0, bw, bh, bh / 2);
  g.fill();
  g.shadowColor = "transparent";
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = st.ink;
  g.fillText(text, bw / 2, bh / 2);
  return art;
}
/** A home's floating name: white, a dark line round it. */
function paintName(text: string, dpr: number): LabelArt {
  const font = `400 ${NAME_PX}px ${FONT_BLACK}`;
  const bw = measure(font, text).width;
  const { g, art } = labelCanvas(bw, NAME_PX, dpr);
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "bottom";
  g.lineJoin = "round";
  g.lineWidth = 3.5;
  g.strokeStyle = INK;
  g.strokeText(text, bw / 2, NAME_PX);
  g.fillStyle = "#ffffff";
  g.fillText(text, bw / 2, NAME_PX);
  return art;
}
/** A speech bubble's body: white, rounded, its words in lines of 176 px at most. */
function paintBubble(text: string, dpr: number): LabelArt {
  const font = `500 12px ${FONT}`;
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (measure(font, t).width > 176 && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  const lh = 16;
  const bw = Math.max(...lines.map((l) => measure(font, l).width)) + 20;
  const bh = lines.length * lh + 10;
  const { g, art } = labelCanvas(bw, bh, dpr);
  g.shadowColor = "rgba(0,0,0,.25)";
  g.shadowBlur = 8 * dpr;
  g.shadowOffsetY = 2 * dpr;
  g.fillStyle = "#fff";
  pill(g, 0, 0, bw, bh, 12);
  g.fill();
  g.shadowColor = "transparent";
  g.font = font;
  g.fillStyle = "#1d1b19";
  g.textAlign = "center";
  g.textBaseline = "middle";
  lines.forEach((l, i) => g.fillText(l, bw / 2, 5 + lh / 2 + i * lh));
  return art;
}
/** The bubble's tail: a small white triangle pointing down at the speaker. */
function paintTail(dpr: number): LabelArt {
  const { g, art } = labelCanvas(12, 8, dpr);
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(12, 0);
  g.lineTo(6, 8);
  g.closePath();
  g.fill();
  return art;
}

/** An animation's frames as pictures, and when each ends. */
interface Frames {
  pics: (Pic | null)[];
  ends: number[];
  loop: number;
}
function framesOf(pics: TownPics, name: (k: number) => string, ms: readonly number[]): Frames {
  let t = 0;
  const ends = ms.map((m) => (t += Math.max(16, m)));
  return { pics: ms.map((_, k) => pics.pic(name(k))), ends, loop: t || 1 };
}
function frameAt(f: Frames, t: number, hold = false): Pic | null {
  const u = hold ? Math.min(t, f.loop - 1) : ((t % f.loop) + f.loop) % f.loop;
  let i = 0;
  while (i < f.ends.length - 1 && u >= f.ends[i]!) i++;
  return f.pics[i] ?? null;
}

const SPRITE_ANIMS: readonly SpriteAnim[] = ["idle", "walk", "sit", "wave"];

/**
 * What the town screen shares with the old renderer that the engine reads or fills: your dressed pawn and the bots' (made by its
 * picture service), the edge chips (Town.tsx places them in the page from this list) and the buttons' box the chips keep off.
 */
export interface Looks {
  youArt: YouArt | null;
  botArt: ReadonlyMap<string, YouArt>;
  readonly chips: Chip[];
  /** Your ride, if you're on one, and the others' by their person's id (rides.ts: every frame a picture, composed once). */
  youRider: Rider | null;
  readonly riders: ReadonlyMap<string, Rider>;
  /** A ride whose frames are on their way (its drawing loading, its frames being composed): yours, and the others' by id. */
  youSoon: Rider | null;
  readonly ridersSoon: ReadonlyMap<string, Rider>;
  readonly keepClear: { x: number; y: number; w: number; h: number };
  /** Statue `i`'s finer close-up drawing, once made (on the loading screen: render.ts `askAhead`), or null. */
  closeDrawing(i: number): HTMLCanvasElement | null;
}

/** A person's name tag as the engine keys it and `forgetTags` names it: `kind|name`. */
export const tagWho = (p: Person): string => `${p.you ? "you" : isSprite(p.look) ? "sidekick" : "bot"}|${p.name}`;

export class Town3D {
  readonly canvas: HTMLCanvasElement;
  W = 1;
  H = 1;
  private readonly cams = { tall: { ...TOWN_FEEL.camStreetTall }, wide: { ...TOWN_FEEL.camStreetWide } };
  private camsAt = NaN;
  private readonly fig: FigureDraw;
  private readonly pose: Pose = { x: 0, y: 0, hop: 0, tilt: 0, step: false, t: 0 } as Pose;
  private readonly bossFrames: Frames[];
  private readonly sidekicks = new Map<SidekickSheet, { frames: Record<SpriteAnim, Frames>; squares: number; top: Record<SpriteAnim, number> }>();
  private readonly pawns = new Map<string, HTMLCanvasElement>();
  private readonly bossDrawn: Drawn[];
  /** The shop's sign pawn pacing out front (shop-penguin.ts; null: no shop in this town), and where he was last drawn (tests). */
  private readonly penguin: ShopPenguin | null;
  readonly penguinPose = newPenguinPose();
  penguinDrawn = false;
  private personDrawn: Drawn[] = [];
  private sky: SkyWeights = { dawn: 0, day: 1, dusk: 0, night: 0 };
  private snowOn = false;
  private readonly pt = { x: 0, y: 0, depth: 0, k: 0 };
  private readonly g2 = { x: 0, y: 0 };
  private readonly q2 = { x: 0, y: 0, depth: 0, k: 0 };
  /**
   * The town's blocks by where they stand (world/index.ts; a box's index is its block's): taps, what hides a tag, the near side's rule.
   * Each box's top as drawn (squares) and its block's bounds are the index's (`tops`, `bounds`).
   */
  private readonly index: WorldIndex;
  private readonly boxTops: Float64Array;
  private readonly boxBounds: (readonly number[])[];
  /** The near side as the engine leaves it out: a block left out isn't tapped, and hides no label. */
  private readonly nearCut: Near = { cut: TOWN_FEEL.streetNearCut, way: NEAR_WAY };
  /** The close-up on a statue (close3d.ts; Town.tsx shares its state with the old renderer's). */
  readonly closeUp: Close3D;
  private readonly footBounds: (readonly number[])[] = [];
  private DPR = 1;
  /** The labels' pictures, by what they say (made again at a new pixel ratio); the bubbles, the latest few. */
  private labelArt = new Map<string, LabelArt>();
  /** The labels' pictures at the last pixel ratio, each drawn until it's made at the new one (`between` lets it go then). */
  private stale = new Map<string, LabelArt>();
  private readonly bubbles: string[] = [];
  private readonly lab: LabelDraw;
  /** (Tests) The labels the last frame drew: each one's text and kind. */
  /** (`w`, `h`: its body's size on screen, CSS px; its body's bottom middle at x, y.) */
  /** (Its records are kept and written again each frame: the first `nLabels` are this frame's.) */
  private readonly labelsDrawn: { text: string; kind: string; x: number; y: number; alpha: number; w: number; h: number; size: number; who: number }[] = [];
  private nLabels = 0;
  /** (`labels`) Each person's tag's picture's key as last made (made again only when their name, kind or size changes), each place's name's, the bubble's. */
  private readonly tagKeys = new WeakMap<Person, { name: string; kind: TagKind; one: number; key: string; last: LabelArt | null }>();
  /** (`labels`) Each person's tag as it was last drawn (kept, so a covered one fades: tags.ts `coverTags`), and this frame's, in the people's order. */
  private readonly tagBoxes = new WeakMap<Person, TagNow>();
  private readonly tagsNow: TagNow[] = [];
  private readonly tagOrder: number[] = [];
  private tagsAt = 0;
  private readonly nameKeys: string[] = [];
  private readonly placeNames: string[] = [];
  private bubbleText = "";
  private bubbleKey = "";
  private camX = 0;
  private camY = 0;
  /** The pressed square (render.ts `pressSquare`): lit while the finger is down, one pulse of its border as it lifts. */
  private readonly press = { on: false, c: 0, r: 0, upAt: -1, pulse: false };
  /** (`draw`) This frame's looks, and statue `i`'s finer close-up drawing from them (made once: close3d.ts `fine`). */
  private looksNow: Looks | null = null;
  private readonly closeDrawing = (i: number): HTMLCanvasElement | null => this.looksNow?.closeDrawing(i) ?? null;
  /** (Tests, `__townRide`) Your ride as the last frame drew it (render.ts `youRide`): "idle" or "move" ("" on foot), its frame, facing, view. */
  readonly youRide = { anim: "" as "" | "idle" | "move", frame: -1, facing: 1, view: 0 };
  /** (Tests, `__townYou`) Your item's loop frame the last frame drew over your pawn, or null: its still alone. */
  youDrawn: HTMLCanvasElement | null = null;
  /** (Tests, `__townYouPic`) The picture your figure was drawn from in the last frame (your ride's frame, or your pawn), and how many
   *  device pixels a pixel of it took, and where its corner is in them; null: not drawn. */
  youPic: { img: HTMLCanvasElement; px: number; x: number; y: number } | null = null;
  /** Your destination's ring was drawn in the last frame (the test hook's `ring`). */
  ringShown = false;
  /**
   * The sky's sun or moon, clouds and stars (sky-draw.ts, the old renderer's own: the same pictures, places and drift), handed to the
   * engine: the pictures made once (each look's, as the town loads) and kept by their key; the stars made once a box size.
   */
  private readonly skyArt = new SkyPainter();
  private readonly skyKept = new Map<string, { stamp: number; v: { cv: HTMLCanvasElement } }>();
  private readonly putSky = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number): void => this.engine.skyPic(img, x, y, w, h, a);
  /** Whose pawns had a "zzz" in the last frame (indices in the people), and how many. */
  private readonly zzzWho = new Int32Array(64);
  private nZzz = 0;
  private readonly zq: ZAt = { x: 0, y: 0, size: 0, a: 0 };
  /**
   * Your trail (render.ts `drawMarks`): the droplets you leave running (their squares, when each fell; t0 -1e9: none), and on a ride
   * with a trail its marks instead (each one's square, when it landed, the way you went: `view` 0 side, 1 back, 2 front, `flip` -1
   * going left; which mark of the run, `n`; whose trail).
   */
  private readonly drops = Array.from({ length: 8 }, () => ({ c: 0, r: 0, t0: -1e9 }));
  private dropNext = 0;
  private dropAt = -1e9;
  private readonly trail = Array.from({ length: 24 }, () => ({ c: 0, r: 0, t0: -1e9, view: 0, flip: 1, n: 0, tr: null as RiderTrail | null }));
  private trailNext = 0;
  private trailRun = 0;
  private lastC = -1;
  private lastR = -1;

  constructor(
    private readonly engine: Engine,
    private readonly tw: TownWorld,
    private readonly pics: TownPics,
    private readonly town: Town,
    private readonly tables: Tables,
    /**
     * The camera's numbers, the town screen's own (the old renderer's `view`): set here each frame, read there for whatever the
     * screen works out from the camera itself (a finger's run steering by where your pawn is on the screen).
     */
    private readonly view: View,
    newFigure: () => FigureDraw,
    newLabel: (img: TexImageSource) => LabelDraw,
  ) {
    this.canvas = engine.renderer.domElement;
    this.fig = newFigure();
    // (A box's top as drawn: its block's tallest wall, extra or roof, where that's over the box's own (the Colosseum's ring and portal).
    // A hedge or a shed takes no tap and hides nothing: you see over it. Nor does a block past the boxes': the candy trail's strings.)
    const tops = tw.art.boxes.map((b, bi) => Math.max(geomOf(b.box).top / pxOf(b.box), (b.box.front.h * 0.8) / pxOf(b.box), blockTop(tw.world.blocks[bi]!)));
    this.index = new WorldIndex(tw.world, { top: (i) => tops[i]!, solid: (i) => !!tw.art.boxes[i] && tw.art.boxes[i].kind !== "hedge" && tw.art.boxes[i].kind !== "shed" });
    this.boxTops = this.index.tops;
    this.boxBounds = this.index.bounds;
    for (const blk of tw.world.blocks) {
      // (Its footprint's own bounds, also for a block that always stands, whose `boundsOf` no camera gets past: `boxDraws`.)
      const xs = blk.foot.map((p) => p[0]);
      const ys = blk.foot.map((p) => p[1]);
      const [fx0, fx1, fy0, fy1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      this.footBounds.push([(fx0 + fx1) / 2, (fy0 + fy1) / 2, (fx1 - fx0) / 2, (fy1 - fy0) / 2]);
    }
    this.skyArt.ask = <T extends { cv: HTMLCanvasElement }>(key: string, stamp: number, make: () => T): T => {
      const k = this.skyKept.get(key);
      if (k?.stamp === stamp) return k.v as T;
      // (A new size of the sun at a new box: the old one let go.)
      if (k) this.engine.forget(k.v.cv);
      const v = make();
      this.skyKept.set(key, { stamp, v });
      this.engine.warm(v.cv);
      return v;
    };
    this.lab = newLabel(this.canvas);
    this.closeUp = new Close3D(engine, view, newLabel(this.canvas));
    const times = (id: string, n: number) => pics.manifest.anims[id] ?? Array.from({ length: n }, () => 200);
    this.bossFrames = town.bosses.map((b) => {
      const ch = figureArt(b.home.id);
      return framesOf(pics, (k) => `${ch.id}#${k}`, times(ch.id, 1));
    });
    this.bossDrawn = town.bosses.map(newDrawn);
    this.bossSee = town.bosses.map(() => 1);
    const ps = SHOP_PLACE;
    const pf = TOWN_FEEL;
    this.penguin = ps ? new ShopPenguin(ps.x - ps.half + pf.penguinIn, ps.x + ps.half - pf.penguinIn, ps.door.r - pf.penguinOut, SIDEKICK_SHEETS.shoppenguin.ms.wave.reduce((a, b) => a + b, 0)) : null;
    for (const sheet of Object.values(SIDEKICK_SHEETS) as SidekickSheet[]) {
      const id = sheetName(sheet);
      const frames = {} as Record<SpriteAnim, Frames>;
      for (const a of SPRITE_ANIMS) frames[a] = framesOf(pics, (k) => sidekickFrame(id, a, k), sheet.ms[a]);
      const idle = sheet.top.idle / sheet.h;
      this.sidekicks.set(sheet, { frames, squares: TOWN_FEEL.sidekickSquares / (sheet.foot[1] / sheet.h - idle), top: { idle, walk: idle, wave: idle, sit: sheet.top.sit / sheet.h } });
    }
  }

  resize(W: number, H: number, DPR: number): void {
    this.W = W;
    this.H = H;
    if (DPR !== this.DPR) {
      // (The labels are made for the screen's pixels: again at the new ratio.)
      // (Each kept, drawn until its picture at the new ratio is made between frames: `stale`.)
      for (const a of this.stale.values()) this.engine.forget(a.cv);
      this.stale = this.labelArt;
      this.labelArt = new Map();
      this.bubbles.length = 0;
      // (So are the statue's quote's lines: Dec 8, neon's second audit, #3.)
      this.closeUp.clear();
      this.DPR = DPR;
    }
    this.engine.resize(W, H, DPR);
    this.canvas.style.width = `${this.engine.cssW}px`;
    this.canvas.style.height = `${this.engine.cssH}px`;
    // (The sky's clouds laid out again and its stars placed again for the box; every look's sun and clouds made now, not as they show.)
    this.skyArt.resize(W, H, DPR);
    this.skyArt.warm();
    this.engine.setStars(this.skyArt.starList());
  }

  /** The hour's look: the sky, the tint, the fog toward the horizon, the lights. */
  setSky(w: SkyWeights): void {
    this.sky = w;
    this.skyArt.setWeights(w);
    this.engine.starShine(w.night > 0.01 ? w.night : 0);
    this.light();
  }
  private light(): void {
    const w = this.sky;
    const t = mixTint(w);
    const rim = this.view.rim || 16;
    this.engine.setLight({
      sky: [0, 1, 2, 3, 4].map((i) => hex(mixRGB(w, (c) => c.sky[i]!))),
      stops: SKY_STOPS,
      tint: hex(t),
      tintA: t[3],
      glow: mixLights(w),
      // (The old camera's rim: clear to its far band, the world's end at the rim, reaching farther to the sides; a light haze before
      // it, more in dawn's mist.)
      fogNear: rim * TOWN_FEEL.bandStart,
      fogFar: rim,
      fogWide: this.view.rimX || 1,
      haze: TOWN_FEEL.hazeNear + mixMist(w),
      lit: mix3(w, (l) => TOWN_FEEL.look3dSun[l].lit),
      shade: mix3(w, (l) => TOWN_FEEL.look3dSun[l].shade),
    });
  }

  /** Snow lying and falling (snow.ts's dates, or `?snow=`); `fall`: off with reduced motion. */
  setSnow(on: boolean, fall: boolean): void {
    this.snowOn = on;
    const s = TOWN_FEEL.snow;
    this.engine.setGround(groundColors(on), beyondColor(on));
    this.engine.setSnow(on && fall ? 900 : 0, hex(s.color), on ? s.cover : 0);
  }
  /** (Tests, `__townPaint().snow`) As render.ts `snowState`: whether the snow is on, the ground's and the roofs' snow color, the flakes falling. */
  snowState(): { on: boolean; color: readonly number[] | null; flakes: number } {
    return { on: this.snowOn, color: this.snowOn ? TOWN_FEEL.snow.color : null, flakes: this.engine.flakes };
  }

  /** A finger went down on square (c, r), the one you'd walk to: it lights up until `release`. */
  pressSquare(c: number, r: number): void {
    Object.assign(this.press, { on: true, c, r, upAt: -1, pulse: false });
  }
  /** The finger lifted: one pulse of the square's border (`pulse`: you set off), or none. */
  release(now: number, pulse: boolean): void {
    const ps = this.press;
    if (!ps.on) return;
    ps.upAt = now;
    ps.pulse = pulse;
    if (!pulse) ps.on = false;
  }
  /**
   * The marks on the ground (render.ts `drawMarks`): your trail (a droplet on each square you leave as you run, one at most every
   * `trailEveryMs`; on a ride with a trail, its mark instead, every `every` squares, pointing the way you went), where you're headed
   * on foot (a small gold ring; never on a ride or while its frames are on their way: Eric, Nov 27, "only when we're not on
   * anything"), and the pressed square. `rd`: your ride as drawn (null on foot), `soon`: one on its way.
   */
  private marks(now: number, rd: Rider | null, soon: Rider | null): void {
    const f = TOWN_FEEL;
    const e = this.engine;
    const you = this.town.you;
    const w = you.walker;
    const ps = this.press;
    const hc = w.hereC();
    const hr = w.hereR();
    const tr = rd && !seated(you) ? rd.trail : null;
    if (!w.moving()) this.trailRun = 0;
    if (hc !== this.lastC || hr !== this.lastR) {
      if (this.lastC >= 0 && tr) {
        if (this.trailRun++ % tr.every === 0) {
          const m = this.trail[this.trailNext++ % this.trail.length]!;
          const dc = wrapFX(hc - this.lastC);
          const dr = wrapFY(hr - this.lastR);
          m.c = this.lastC;
          m.r = this.lastR;
          m.t0 = now;
          m.view = dc ? 0 : dr > 0 ? 1 : 2;
          m.flip = dc < 0 ? -1 : 1;
          m.n = this.trailRun - 1;
          m.tr = tr;
        }
      } else if (this.lastC >= 0 && now - this.dropAt >= f.trailEveryMs) {
        const d = this.drops[this.dropNext++ % this.drops.length]!;
        d.c = this.lastC;
        d.r = this.lastR;
        d.t0 = now;
        this.dropAt = now;
      }
      this.lastC = hc;
      this.lastR = hr;
    }
    // (A ride's marks: its pictures lying where they landed, the size of your pawn's box's units, mirrored going left.)
    const fig = this.fig;
    for (const m of this.trail) {
      const mt = m.tr;
      const age = now - m.t0;
      if (!mt || age < 0 || age >= mt.life) continue;
      let fi = 0;
      while (fi < mt.ends.length - 1 && age >= mt.ends[fi]!) fi++;
      const img = mt.frames[m.view]?.[m.n & 1]?.[fi];
      if (!img || !img.width || !this.ready(img)) continue;
      fig.pic = null;
      fig.img = img;
      fig.u0 = fig.v0 = 0;
      fig.u1 = fig.v1 = 1;
      fig.x = m.c;
      fig.y = m.r;
      fig.z = 0;
      fig.w = (mt.w * f.youSquares) / 100;
      fig.h = (mt.h * f.youSquares) / 100;
      fig.ax = fig.ay = 0.5;
      fig.flip = m.flip < 0;
      fig.alpha = 1;
      fig.over = 0;
      fig.shrunk = true;
      e.figure(fig);
      fig.shrunk = false;
    }
    for (const d of this.drops) {
      const a = (now - d.t0) / f.trailLifeMs;
      if (a < 0 || a >= 1) continue;
      e.mark("drop", d.c, d.r, f.trailSize * 0.75 * (1 - 0.6 * a), 0.5, 0xffffff, f.trailAlpha * (1 - a) * (1 - a));
    }
    this.ringShown = false;
    if (w.moving() && !rd && !soon && !(ps.on && ps.c === w.goalC() && ps.r === w.goalR())) {
      e.mark("ring", w.goalC(), w.goalR(), f.targetSize * 0.5, 0.14, cssHex(f.pressEdge), 1);
      this.ringShown = true;
    }
    const a = ps.upAt < 0 ? 0 : (now - ps.upAt) / f.pulseMs;
    if (ps.on && a >= 1) ps.on = false;
    if (!ps.on) return;
    // (Its border lies on the square's edge, half inside it and half out; as the finger lifts it brightens, widens a little and fades.)
    const half = 0.5 + (f.pressBorder * (1 + f.pulseWiden * a)) / 2;
    e.mark(ps.upAt < 0 ? "press" : "edge", ps.c, ps.r, half, (f.pressBorder * (1 + f.pulseWiden * a)) / half, cssHex(ps.upAt < 0 ? f.pressColor : f.pulseColor), 1 - a);
  }

  private pawn(side: "light" | "dark", tint: string | null, px?: number): HTMLCanvasElement {
    const k = `${side}|${tint ?? ""}|${px ?? ""}`;
    let c = this.pawns.get(k);
    if (!c) this.pawns.set(k, (c = pawnImage(side, tint, px)));
    return c;
  }
  /** The way a walker last went, as the camera sees it (render.ts `viewOf`): 0 across (its side), 1 away (its back), 2 toward (its front). */
  private viewOf(w: Walker): 0 | 1 | 2 {
    const v = this.view;
    const across = w.wdc * v.hc - w.wdr * v.hs;
    const ahead = w.wdc * v.hs + w.wdr * v.hc;
    return Math.abs(across) > Math.abs(ahead) + 1e-6 ? 0 : ahead > 0 ? 1 : 2;
  }
  /** The riders whose frames have been put on the GPU, and those still going up (a few pictures a frame, so no frame waits on them). */
  private readonly warmed = new WeakSet<Rider>();
  private warming: TexImageSource[] = [];
  /**
   * (Dec 8) A picture of the game's own drawn only once it's on the GPU: else it's queued to go up between frames (`warming`, `between`)
   * and false, and the frame draws without it (a pawn plain, on foot, its item still), so no frame puts anything on the GPU, as the old
   * renderer's picture service had it. Under the loading card (`warmUp`'s frame), everything goes up at once.
   */
  private ready(img: TexImageSource): boolean {
    if (this.ahead || this.engine.has(img)) return true;
    if (!this.queued.has(img as object)) {
      this.queued.add(img as object);
      this.warming.push(img);
    }
    return false;
  }
  private readonly queued = new WeakSet<object>();
  /** All of these are on the GPU; those that aren't are on their way. */
  up(imgs: readonly HTMLCanvasElement[]): boolean {
    let all = true;
    for (const c of imgs) if (!this.ready(c)) all = false;
    return all;
  }
  /**
   * (Dec 17) An item's loop goes up whole, with its wearer's still: every frame queued at once, so under the loading card (`warmUp`) all
   * of them are on the GPU before the town shows, and later each frame is there when the clock first picks it. One at a time, as the
   * clock reached it, each frame's first turn drew the still alone (e2e town-looks, "an item that plays in the town", on a slow runner).
   */
  private readonly warmedLoops = new WeakSet<ItemLoop>();
  private warmLoop(lp: ItemLoop): void {
    if (this.warmedLoops.has(lp)) return;
    this.warmedLoops.add(lp);
    for (const fr of lp.frames) {
      if (this.engine.has(fr) || this.queued.has(fr)) continue;
      this.queued.add(fr);
      this.warming.push(fr);
    }
  }
  /** (Tests) The pictures of looks and rides put on the GPU between frames since the town opened (`ready`, `between`). */
  looksUp = 0;
  private warmRider(rd: Rider): void {
    if (this.warmed.has(rd)) return;
    this.warmed.add(rd);
    for (const rv of new Set(rd.views)) this.warming.push(...rv.frames.idle, ...rv.frames.move);
    if (rd.trail) for (const v of rd.trail.frames) for (const n of v) this.warming.push(...n);
  }
  /**
   * The game is done with pictures of its own (someone's outfit gone or changed): the engine lets their textures go. One drawn again
   * later is simply made again.
   */
  forget(imgs: Iterable<TexImageSource>): void {
    const gone = new Set<TexImageSource>(imgs);
    if (this.warming.some((c) => gone.has(c))) this.warming = this.warming.filter((c) => !gone.has(c));
    for (const img of gone) (this.queued.delete(img as object), this.engine.forget(img));
  }
  /** A ride no one here rides any more, or freed (rides.ts `watchRiderDrops`): its frames let go, and warmed again if it comes back. */
  forgetRider(rd: Rider): void {
    const pics = new Set<TexImageSource>(rd.pictures());
    this.warmed.delete(rd);
    this.forget(pics);
  }
  /**
   * The name tags of everyone who isn't here any more let go (`here`: `kind|name` of everyone in the town now, `tagWho`). By kind and name
   * (Dec 21): a player who leaves with the same name as you ("Player") has a tag of another kind, let go all the same.
   */
  forgetTags(here: ReadonlySet<string>): void {
    for (const [k, a] of this.labelArt) {
      // (Its key: `tag|kind|name`, and `|size` for one made at its size (a screen of under 1.5 device pixels a CSS pixel). Dec 8: the size
      // was read as part of the name, so those were let go every time, and made again.)
      if (!k.startsWith("tag|") || here.has(k.slice(4).replace(/\|\d+$/, ""))) continue;
      this.engine.forget(a.cv);
      this.labelArt.delete(k);
    }
  }
  /** (Tests, `__townHere`'s `pics`) How many name tag pictures the engine holds for `p` (at any size). */
  tagsOf(p: Person): number {
    const key = `tag|${tagWho(p)}`;
    let n = 0;
    for (const k of this.labelArt.keys()) if (k === key || (k.startsWith(`${key}|`) && /^\d+$/.test(k.slice(key.length + 1)))) n++;
    return n;
  }
  /** (Tests) What the engine holds on the GPU: geometries, textures, shader programs, and what it keeps to let go. */
  held(): { geometries: number; textures: number; programs: number; kept: number } {
    return this.engine.held();
  }

  /** Which way a walker faces on the screen: 1 right, -1 left (render.ts `faceOf`). */
  private faceOf(w: Walker): 1 | -1 {
    const v = this.view;
    const across = w.wdc * v.hc - w.wdr * v.hs;
    return Math.abs(across) < 1e-6 ? w.facing : across < 0 ? -1 : 1;
  }

  /**
   * Every figure whole on screen, never cut off by the page's edge (Eric, Nov 4; render.ts `edgeFade`): how much of a figure standing
   * at (x, y) shows, fading out over the last half square before its drawing would reach the box's foot or either side (1: all).
   * `halfW`: half its drawing's width, in squares.
   */
  private edgeFade(x: number, y: number, halfW: number): number {
    const p = this.pt;
    if (!this.engine.project(x, y, 0, p)) return 0;
    return clamp(Math.min(this.H - (p.y + 0.15 * p.k), p.x - halfW * p.k, this.W - (p.x + halfW * p.k)) / (0.5 * p.k), 0, 1);
  }

  /** (`draw`) How opaque each boss is drawn, where you stand on the screen this frame (and whether you're before the camera). */
  private readonly bossSee: number[];
  private readonly youAt = { x: 0, y: 0, depth: 0, k: 0 };
  private youOn = false;
  private youY = 0;
  private readonly bossAt: BossOnScreen = { x: 0, y: 0, foot: [0, 0], s: 0, flip: false };
  /** (`draw`) How much of your pawn the boss in `fig` is over, nearer the camera than you (boss-body.ts); `sq`: squares to a pixel of his art. */
  private coverOf(id: keyof typeof BOSS_BODY, foot: readonly [number, number], sq: number): number {
    const body = BOSS_BODY[id];
    const p = this.pt;
    if (!this.youOn || !this.engine.project(this.fig.x, this.fig.y, 0, p) || p.depth >= this.youAt.depth) return 0;
    const b = this.bossAt;
    b.x = p.x;
    b.y = p.y;
    b.foot = foot;
    b.s = sq * p.k;
    b.flip = this.fig.flip;
    return covered(body, b, this.youAt.x, this.youAt.y, this.youAt.k);
  }

  /**
   * The camera for this frame, exactly the old renderer's (Eric, Dec 7: "the viewing angles should have not changed"): the zoom
   * step's numbers blended by the box's shape, its curved ground and its rim.
   */
  /** (`aim`) The lens's settings, written again from the view (made once), and setting them (the close-up sets them again with its own view). */
  private readonly lensSet: LensSet = { W: 0, H: 0, F: 1, cx: 0, cy: 0, h: 1, back: 0, pitch: 0, heading: 0, x: 0, y: 0, near: 0.5, far: 200, curve: 0, curveX: 0, upright: true };
  private readonly applyLens = (): void => {
    const v = this.view;
    const s = this.lensSet;
    s.W = this.W;
    s.H = this.H;
    s.F = v.F;
    s.cx = this.W / 2 + v.ox;
    s.cy = v.cy + v.oy;
    s.h = v.h;
    s.back = v.back;
    s.pitch = v.P.th;
    s.x = this.camX;
    s.y = this.camY;
    s.curve = v.c;
    s.curveX = v.kx;
    setLens(this.engine.lens, s);
  };
  private aim(camX: number, camY: number, zoom: number, heading: number): void {
    const v = this.view;
    if (zoom !== this.camsAt) stepCams(TOWN_FEEL.streetZoomSteps, (this.camsAt = zoom), this.cams);
    const rim = v.rim;
    setView(v, this.W, this.H, 0, 1, 0, 0, this.cams, zoom);
    setHeading(v, heading);
    // (A zoom moves the rim: the fog alone follows it, the hour's colors untouched.)
    if (v.rim !== rim) this.engine.setFog((v.rim || 16) * TOWN_FEEL.bandStart, v.rim || 16, v.rimX || 1);
    this.camX = camX;
    this.camY = camY;
    // (The old camera, number for number: its curved ground, and heights standing parallel to the screen. camera.ts `proj`. Up close on
    // a statue, its longer lens and its shift: close3d.ts `lens`.)
    this.lensSet.heading = heading;
    this.applyLens();
    this.closeUp.lens(this.W, this.H, 0, zoom, this.cams, this.applyLens);
    this.engine.skyline = v.hy;
  }

  /** Draws the frame: the camera on (camX, camY) at zoom step `zoom`, facing `heading`; everyone where the town has them now. */
  draw(now: number, camX: number, camY: number, zoom: number, dt: number, heading: number, looks: Looks): void {
    const f = TOWN_FEEL;
    const e = this.engine;
    this.aim(camX, camY, zoom, heading);
    const v = this.view;
    // The near side (feel.ts `streetNearCut`: "nothing between the camera and you"): the blocks are cut by one upright plane just
    // behind your pawn, and show their fill on the cut; a tree there is left out.
    e.cut = e.cutSprites = f.streetNearCut;
    e.way = NEAR_WAY;
    // (`?report`: the frame's parts, as the old renderer names them. The engine's own draw is "Submit".)
    REC?.mark(P.camera);

    e.begin();
    // The sun or the moon and the clouds (the stars are the engine's own): the clouds slide across as the camera turns; the sun stays put.
    this.skyArt.place(v, camX, camY, dt, (heading / 90) * this.W * f.streetTurnClouds, this.putSky);
    const youTable = seated(this.town.you);
    this.marks(now, youTable ? null : looks.youRider, youTable ? null : looks.youSoon);
    this.tables.step(now, e);
    const town = this.town;
    const fig = this.fig;
    const pose = this.pose;
    fig.over = 0;
    // (Where you stand on the screen: a boss over you is drawn see-through.)
    town.you.walker.pose(now, pose);
    this.youY = pose.y;
    this.youOn = e.project(pose.x, pose.y, 0, this.youAt);
    // The bosses out front: each its animation's frame, turned to the way it walks.
    for (let i = 0; i < town.bosses.length; i++) {
      const b = town.bosses[i]!;
      const d = this.bossDrawn[i]!;
      d.on = false;
      const ch = figureArt(b.home.id);
      const pic = frameAt(this.bossFrames[i]!, now + i * 977);
      if (!pic) continue;
      b.walker.pose(now, pose);
      if (this.pastFog(pose.x, pose.y)) {
        b.onScreen = false;
        continue;
      }
      const h = f.bossSquares * (f.bossScale[b.home.id] ?? 1);
      this.figPage(pic);
      fig.x = pose.x;
      fig.y = pose.y;
      fig.z = 0;
      fig.h = h;
      fig.w = (h * ch.w) / ch.h;
      fig.ax = ch.foot[0] / ch.w;
      fig.ay = ch.foot[1] / ch.h;
      fig.flip = mirrorFor(artFacing(ch.id) ?? "right", this.faceOf(b.walker) < 0 ? "left" : "right");
      // (A boss whose drawing would reach past the box's foot or side fades out first, so none is ever cut off; faded, it doesn't talk.)
      fig.alpha = this.edgeFade(pose.x, pose.y, fig.w / 2) * this.closeUp.nearFade(pose.x, pose.y);
      this.shade(1.6, fig.w, 0);
      // (Over you, see-through; his shadow, his words and his card stay as they are: they read `whole`.)
      const whole = fig.alpha;
      // (Rows farther off than the camera ever stands back: he can't be between it and you, so nothing's worked out.)
      if (this.bossSee[i]! < 1 || Math.abs(pose.y - this.youY) < SEE_REACH) fig.alpha *= this.bossSee[i] = seeStep(this.bossSee[i]!, this.coverOf(b.home.id as keyof typeof BOSS_BODY, ch.foot, h / ch.h), dt * 1000);
      this.putFig(d, 0);
      d.alpha = fig.alpha = whole;
      b.onScreen = d.on && fig.alpha >= 0.5 && d.fx > -40 && d.fx < this.W + 40 && d.fy > 0 && d.hy < this.H;
    }

    REC?.mark(P.bosses);
    // Everyone else: you, the bots, the sidekicks, other players.
    const people = town.people;
    if (this.personDrawn.length !== people.length) this.personDrawn = people.map(newDrawn);
    this.youRide.anim = "";
    this.youDrawn = null;
    this.youPic = null;
    this.youI = -1;
    for (let i = 0; i < people.length; i++) {
      const p = people[i]!;
      const d = this.personDrawn[i]!;
      d.on = false;
      if (p.you) this.youI = i;
      // (At home: not in the town.)
      if (p.home) continue;
      const w = p.walker;
      w.pose(now, pose);
      // (Past the fog's end: the sky's color whole, so nothing of it is worked out or handed over. Dec 8, neon's second audit, #4.)
      if (!p.you && this.pastFog(pose.x, pose.y)) continue;
      const table = seated(p);
      const facing = table ? (w.c < table.c ? 1 : -1) : this.faceOf(w);
      // (A bot coming out from home fades in, one going home fades out.)
      fig.alpha = clamp(Math.min(now - p.came, p.leaves - now) / f.botFadeMs, 0, 1) * (p.you ? 1 : this.edgeFade(pose.x, pose.y, 0.5)) * this.closeUp.nearFade(pose.x, pose.y);
      fig.x = pose.x;
      fig.y = pose.y;
      fig.flip = facing < 0;
      const lk = p.look;
      if (!p.you && isSprite(lk)) {
        const sheet = lk.sprite;
        const sp = this.sidekicks.get(sheet);
        if (!sp) continue;
        const anim = spriteAnim(p, now);
        const pic = frameAt(sp.frames[anim], anim === "wave" ? now - p.waved : now + i * 613, anim === "wave");
        if (!pic) continue;
        this.figPage(pic);
        fig.z = 0;
        fig.h = sp.squares;
        fig.w = (sp.squares * sheet.w) / sheet.h;
        fig.ax = sheet.foot[0] / sheet.w;
        fig.ay = sheet.foot[1] / sheet.h;
        this.shade(table ? 0 : f.sidekickShadow, fig.w, 0);
        this.putFig(d, sp.top[anim]);
        continue;
      }
      const sq = p.you ? f.youSquares : f.botSquares;
      fig.shrunk = p.you;
      // On its ride (rides.ts; not at a table): one picture, the pawn on its seat. Standing, the ride's idle; stepping, its move,
      // one cycle a step, lifted by the move's hop. Seen the way it last walked: its side (mirrored to face its walk), its back or front.
      const rd = table ? null : p.you ? looks.youRider : (looks.riders.get(p.id) ?? null);
      if (rd?.ready) {
        this.warmRider(rd);
        const view = this.viewOf(w);
        const rv = rd.views[view];
        const step = pose.step ? rv.moveIndex(pose.t) : -1;
        const frame = step >= 0 ? step : rv.idleIndex(p.you ? now : now + i * 577);
        const img = step >= 0 ? rv.frames.move[step] : rv.frames.idle[frame];
        if (img?.width && this.ready(img)) {
          if (p.you) {
            const yr = this.youRide;
            yr.anim = step >= 0 ? "move" : "idle";
            yr.frame = frame;
            yr.facing = rv.facing === "side" ? facing : 1;
            yr.view = rv === rd.views[0] ? 0 : view;
          }
          this.figOwn(img);
          fig.h = (sq * rv.h) / 100;
          fig.w = (fig.h * rv.w) / rv.h;
          fig.ax = rv.footX;
          fig.ay = rv.footY;
          fig.z = step >= 0 ? (rv.lift[step]! * sq) / 100 : 0;
          fig.flip = rv.facing === "side" && facing < 0;
          this.shade(rd.shadow, rd.shadow, fig.z);
          this.putFig(d, rv.top);
          if (p.you && d.on) this.youPic = { img, ...this.shownAt(fig.h * d.k, img.height, d) };
          // (Taps: only the pawn's own box across (its picture's, as on foot), not the ride's reach: render.ts `drawRider`.)
          if (d.on) {
            const half = (sq * (1 + 2 * rd.pawn.pad) * d.k) / 2;
            d.x0 = d.fx - half;
            d.x1 = d.fx + half;
          }
          continue;
        }
      }
      // A pawn: dressed (its crate items, made once by the old renderer's picture service) or plain.
      const dressed = p.you ? looks.youArt : (looks.botArt.get(p.id) ?? null);
      // (Dressed once its picture is on the GPU; plain until then, a frame or two.)
      const art = dressed && this.ready(dressed.img) ? dressed : null;
      const pad = art?.pad ?? 0;
      const k = 1 + 2 * pad;
      // (You in nothing: your big plain pawn, once it's on the GPU.)
      const big = p.you && !art && !isSprite(lk) ? this.pawn(lk.side, lk.tint, yourPx()) : null;
      const img = art?.img ?? (big && this.ready(big) ? big : isSprite(lk) ? this.pawn("light", null) : this.pawn(lk.side, lk.tint));
      // (A pawn's picture new to the GPU: drawn from the frame it's there; it's fading in as it comes meanwhile.)
      if (!this.ready(img)) continue;
      this.figOwn(img);
      // (Sitting at a chess table: lower, on its stool.)
      fig.z = table ? f.sitSeat - f.sitCut * sq : pose.hop * (p.you ? f.youHop : f.botHop);
      fig.h = sq * k;
      fig.w = sq * k;
      fig.ax = 0.5;
      fig.ay = (pad + PAWN_FOOT) / k;
      this.shade(table ? 0 : 1, sq, fig.z, true);
      this.putFig(d, Math.min(art?.top ?? 1, (pad + PAWN_HEAD) / k));
      if (p.you && d.on) this.youPic = { img, ...this.shownAt(fig.h * d.k, img.height, d) };
      // An item that plays in the town (Nov 27): its loop's frame, a patch over the still in the same place (render.ts `drawSprite`).
      if (art?.loop) this.warmLoop(art.loop);
      const loop = art ? loopAt(art.loop, now) : null;
      const patch = loop && this.ready(loop) ? loop : null;
      if (p.you) this.youDrawn = patch;
      if (patch && art && d.on) {
        const iw = art.img.width;
        const ih = art.img.height;
        const lp = art.loop!;
        const ax = (0.5 * iw - lp.x) / patch.width;
        this.figOwn(patch);
        fig.w = (fig.w * patch.width) / iw;
        fig.h = (fig.h * patch.height) / ih;
        fig.ax = fig.flip ? 1 - ax : ax;
        fig.ay = (fig.ay * ih - lp.y) / patch.height;
        fig.over = 0.001;
        e.figure(fig);
        fig.over = 0;
      }
      // (A ride on its way: your pawn on foot stands in its box and under its tag, so nothing moves as it comes: render.ts `soonBox`.)
      const soon = table ? null : p.you ? looks.youSoon : (looks.ridersSoon.get(p.id) ?? null);
      if (soon?.coming && !rd?.ready && d.on) {
        const sv = soon.views[this.viewOf(w)];
        const h = ((sq * sv.h) / 100) * d.k;
        d.y0 = d.fy - sv.footY * h;
        d.y1 = d.y0 + h;
        d.hy = d.y0 + sv.top * h;
        d.hz = (sv.footY - sv.top) * ((sq * sv.h) / 100);
      }
    }
    fig.shrunk = false;
    this.drawPenguin(now);
    REC?.mark(P.people);
    this.labels(now);
    this.looksNow = looks;
    this.closeUp.fine(now, this.closeDrawing);
    this.closeUp.quote(this.DPR);
    REC?.mark(P.labels);
    this.placeChips(looks);
    REC?.mark(P.chips);
    e.draw(dt);
    REC?.mark(P.submit);
  }

  /**
   * (`draw`) The shop's sign pawn (Dec 17; shop-penguin.ts): his sheet's frame for where his pacing has him, at a pawn's size (his body,
   * foot to head, as tall as a sidekick's: `sidekickSquares`), from his right- or left-facing sheet, with a pawn's shadows. Scenery: no
   * tag, no card, no taps.
   */
  private drawPenguin(now: number): void {
    this.penguinDrawn = false;
    const pg = this.penguin;
    if (!pg) return;
    const p = pg.at(now, this.penguinPose);
    // (Facing left, his own sheet, never his picture mirrored: his sign would read backward.)
    const sheet = p.facing < 0 ? SIDEKICK_SHEETS.shoppenguinleft : SIDEKICK_SHEETS.shoppenguin;
    const sp = this.sidekicks.get(sheet);
    if (!sp) return;
    if (this.pastFog(p.x, p.y)) return;
    const pic = frameAt(sp.frames[p.anim], p.t, p.anim === "wave");
    if (!pic) return;
    const f = TOWN_FEEL;
    const fig = this.fig;
    this.figPage(pic);
    fig.x = p.x;
    fig.y = p.y;
    fig.z = 0;
    fig.h = (f.sidekickSquares * sheet.h) / PENGUIN_BODY_PX;
    fig.w = (fig.h * sheet.w) / sheet.h;
    fig.ax = sheet.foot[0] / sheet.w;
    fig.ay = sheet.foot[1] / sheet.h;
    fig.flip = false;
    fig.alpha = this.edgeFade(p.x, p.y, 0.5) * this.closeUp.nearFade(p.x, p.y);
    if (fig.alpha <= 0.004) return;
    this.shade(f.sidekickShadow, (f.sidekickSquares * 33) / PENGUIN_BODY_PX, 0);
    this.engine.figure(fig);
    this.penguinDrawn = true;
  }

  /**
   * (`draw`) A figure standing at (x, y) is past the fog's end: the engine draws it wholly in the sky's color there, so not at all (its
   * shader's `gone`, measured the same way: from the focus, across by the fog's sideways stretch, and ahead).
   */
  private pastFog(x: number, y: number): boolean {
    return this.fogDist(x, y) >= (this.view.rim || 16);
  }
  /** (`pastFog`) How far (x, y) stands from the focus as the fog counts it (squares; the fog's end is the view's `rim`). */
  private fogDist(x: number, y: number): number {
    const l = this.engine.lens;
    const ex = wrapFX(x - this.camX);
    const ey = y - this.camY;
    const ahead = ex * l.ahead[0]! + ey * l.ahead[1]!;
    const across = (ex * l.right[0]! + ey * l.right[1]!) / (this.view.rimX || 1);
    return Math.sqrt(across * across + ahead * ahead);
  }
  /** (`draw`) The figure's picture: one of the atlas's. */
  private figPage(pic: Pic): void {
    this.fig.pic = pic;
    this.fig.img = null;
  }
  /** (`youPic`) In the canvas's own pixels: it's a part of a pixel bigger than its box at a ratio like 1.25 (world/engine.ts `cssW`). */
  private shownAt(h: number, pixels: number, d: Drawn): { px: number; x: number; y: number } {
    const kx = (this.DPR * this.engine.cssW) / this.W;
    const ky = (this.DPR * this.engine.cssH) / this.H;
    return { px: (h * ky) / pixels, x: d.x0 * kx, y: d.y0 * ky };
  }
  /** (`draw`) The figure's picture: one of the game's own (a pawn, a ride's frame), all of it. */
  private figOwn(img: TexImageSource): void {
    const fig = this.fig;
    fig.pic = null;
    fig.img = img;
    fig.u0 = fig.v0 = 0;
    fig.u1 = fig.v1 = 1;
  }
  /**
   * The figure's shadows under its foot (render.ts `drawSprite`'s two): a soft one, `soft` its size (0: none) and no wider than
   * the figure's base (`base` squares), and a darker contact shadow right under the base (`pawn`: a share of its base across).
   * Both smaller and lighter the higher the figure is off the ground (`lift`).
   */
  private shade(soft: number, base: number, lift: number, pawn = false): void {
    if (soft <= 0) return;
    const f = TOWN_FEEL;
    const e = this.engine;
    const fig = this.fig;
    const up = Math.max(0, lift);
    const grow = 1 / (1 + up * f.shadowLiftShrink);
    const fade = Math.max(0, 1 - up * f.shadowLiftFade);
    e.shadow(fig.x, fig.y, Math.min(base * 0.42, 0.42 * soft) * grow, 0.12 * soft * grow, fig.alpha * f.shadowAlpha * (0.5 + 0.5 * fade));
    e.shadow(fig.x, fig.y, (pawn ? base * f.contactShadowW : f.contactShadowW * 1.45 * Math.min(soft, 1.2)) * grow, f.contactShadowDepth * grow, fig.alpha * f.contactShadowAlpha * fade);
  }
  /** The figure as set, drawn; its box on the screen kept for taps and cards (`d`). `head`: its head's top, 0 to 1 down its picture. */
  private putFig(d: Drawn, head: number): void {
    const fig = this.fig;
    const e = this.engine;
    d.on = false;
    // (Mirrored about its foot: the engine mirrors a picture where it stands, so the foot's place in it turns round too. Dec 24: a boss
    // whose feet aren't in his picture's middle stood beside his own shadow.)
    if (fig.flip) fig.ax = 1 - fig.ax;
    if (fig.alpha <= 0.004) return;
    e.figure(fig);
    if (!e.project(fig.x, fig.y, fig.z, this.pt)) return;
    // (Heights stand parallel to the screen: its height there is its height at its foot's size.)
    const k = this.pt.k;
    d.on = true;
    d.alpha = fig.alpha;
    d.flip = fig.flip;
    d.fx = this.pt.x;
    d.fy = this.pt.y;
    d.depth = this.pt.depth;
    d.x0 = this.pt.x - fig.ax * fig.w * k;
    d.x1 = d.x0 + fig.w * k;
    d.y0 = this.pt.y - fig.ay * fig.h * k;
    d.y1 = d.y0 + fig.h * k;
    d.hy = d.y0 + head * fig.h * k;
    d.wx = fig.x;
    d.wy = fig.y;
    d.hz = fig.z + (fig.ay - head) * fig.h;
    d.k = k;
  }

  /**
   * A label's picture by its key, or null: not made yet. A frame never makes one (Dec 8): it's asked for, made and put on the GPU
   * between frames (`between`), and drawn from the next frame on, as the old renderer's picture service did. Under the loading card
   * (`warmUp`'s frame) it's made at once.
   */
  private art(key: string, paint: (dpr: number) => LabelArt, had: LabelArt | null = null): LabelArt | null {
    let a = this.labelArt.get(key);
    if (a) return a;
    if (this.ahead) {
      this.labelArt.set(key, (a = paint(this.DPR)));
      return a;
    }
    this.waiting++;
    if (!this.asked.has(key)) {
      this.asked.add(key);
      this.toMake.push({ key, paint });
    }
    // (Meanwhile the picture it had, if still on the GPU: at the last pixel ratio, or (a name tag) at its last size. Never nothing.)
    const old = this.stale.get(key) ?? had;
    return old && this.engine.has(old.cv) ? old : null;
  }
  /** (`art`) The labels asked for, to make between frames; the frame's count of those it wanted and lacked. */
  private readonly toMake: { key: string; paint: (dpr: number) => LabelArt }[] = [];
  private readonly asked = new Set<string>();
  private waiting = 0;
  /** (Tests, `__townPaint().tagsQueued`) Labels the last frame wanted that weren't made yet. */
  labelsWaiting = 0;
  /** Pictures wait to be made or put on the GPU between frames (`between`). */
  get busy(): boolean {
    return this.toMake.length > 0 || this.warming.length > 0;
  }
  /**
   * The engine's slice between frames (Town.tsx `pumpSoon`, after a frame that left it work; Dec 8): for up to `ms`, the labels the
   * frames asked for made, and the pictures they wanted (a dressed pawn, an item's frame, a ride's) put on their pages; what was handed
   * over copied onto the GPU. The frame after draws them. How many it put up, and whether more wait.
   */
  between(ms: number): { n: number; more: boolean } {
    const t0 = performance.now();
    let n = 0;
    while (this.toMake.length && performance.now() - t0 < ms) {
      const j = this.toMake.shift()!;
      this.asked.delete(j.key);
      if (this.labelArt.has(j.key)) continue;
      const a = j.paint(this.DPR);
      this.labelArt.set(j.key, a);
      if (this.engine.warm(a.cv)) n++;
      const old = this.stale.get(j.key);
      if (old) (this.engine.forget(old.cv), this.stale.delete(j.key));
    }
    // (All asked for is made: what's left at the last pixel ratio no frame wanted, and goes.)
    if (!this.toMake.length && this.stale.size) {
      for (const a of this.stale.values()) this.engine.forget(a.cv);
      this.stale.clear();
    }
    while (this.warming.length && performance.now() - t0 < ms) {
      const img = this.warming.pop()!;
      this.queued.delete(img as object);
      if (this.engine.warm(img)) (n++, this.looksUp++);
    }
    this.engine.copyPictures();
    return { n, more: this.busy };
  }
  /** A label's picture at world point (x, y, z): its body `size` px tall of its made `made`, its body's bottom middle `dy` px from the point. */
  private put(key: string, kind: string, a: LabelArt, x: number, y: number, z: number, scale: number, dx: number, dy: number, alpha: number, who = -1, depth = 0): void {
    const l = this.lab;
    l.img = a.cv;
    l.x = x;
    l.y = y;
    l.z = z;
    l.w = a.w * scale;
    l.h = a.h * scale;
    l.ax = 0.5;
    l.ay = (LABEL_PAD + a.bh) / a.h;
    l.dx = dx;
    l.dy = dy;
    l.alpha = alpha;
    l.depth = depth;
    this.engine.label(l);
    l.depth = 0;
    if (!this.engine.project(x, y, z, this.pt)) return;
    const r = (this.labelsDrawn[this.nLabels++] ??= { text: "", kind: "", x: 0, y: 0, alpha: 0, w: 0, h: 0, size: 0, who: -1 });
    r.who = who;
    r.text = key;
    r.kind = kind;
    r.x = this.pt.x + dx;
    r.y = this.pt.y + dy;
    r.alpha = alpha;
    r.w = a.bw * scale;
    r.h = a.bh * scale;
    r.size = scale;
  }

  /** The frame's labels: the name tags (yours always, over the rest; the others' near you, tags.ts, a nearer one's over a farther one's), the homes' names as you come near, a boss's line. */
  private labels(now: number): void {
    const f = TOWN_FEEL;
    const v = this.view;
    const town = this.town;
    this.nLabels = 0;
    this.waiting = 0;
    // (The screen's pixels a square at the focus: a label's size follows its figure's against it, as the old renderer's.)
    const kf = this.engine.project(this.camX, this.camY, 0, this.pt) ? this.pt.k : 50;
    const mode = namesMode();
    const youAt = this.personDrawn[this.youI];
    const youTable = seated(town.you);
    this.nZzz = 0;
    let nTags = 0;
    for (let i = 0; i < town.people.length; i++) {
      const p = town.people[i]!;
      const d = this.personDrawn[i]!;
      if (d.on && p.zzz) this.zzz(i, d, kf, p.you, now);
      if (!d.on || !p.name) continue;
      // (Up close on a statue, a figure nearer than it fades, and its tag with it: close3d.ts `nearFade`.)
      let a = clamp(Math.min(now - p.came, p.leaves - now) / f.botFadeMs, 0, 1) * this.closeUp.nearFade(d.wx, d.wy);
      let keep = p.you || mode === "everyone";
      if (!p.you) {
        // Not far toward the horizon, and (by default) only near you; one whose card is open or who's at your table keeps theirs.
        const ex = wrapFX(d.wx - this.camX);
        const ey = d.wy - this.camY;
        const far = clamp((ex * v.hs + ey * v.hc) / Math.max(1, v.rim), 0, 1);
        if (far >= f.tagFar) continue;
        const table = seated(p);
        const always = p === town.hold || p === town.meet?.bot || p === town.leave?.bot || (!!table && table === youTable);
        const ux = youAt ? wrapFX(d.wx - youAt.wx) : 0;
        const uy = youAt ? d.wy - youAt.wy : 0;
        const dist = Math.max(Math.abs(ux * v.hc - uy * v.hs), Math.abs(ux * v.hs + uy * v.hc));
        keep ||= always;
        a *= tagAlpha(mode, dist, always, clamp((f.tagFar - far) / 0.12, 0, 1));
      }
      if (a <= 0.02) continue;
      // (Someone behind a building: no tag floating over its wall.)
      if (!p.you && this.engine.project(d.wx, d.wy, d.hz, this.pt) && this.hidden(d)) continue;
      const kind: TagKind = p.you ? "you" : isSprite(p.look) ? "sidekick" : "bot";
      const size = clamp((11 * d.k) / kf, TAG_MIN, TAG_PX);
      // (A screen of under 1.5 device pixels a CSS pixel: a picture at the size the tag shows at, as the old renderer's `picOneSizeFrom`;
      // its one 12 px picture scaled down there dims small white text. Dec 7, the name tags' guard on a computer.)
      const one = this.DPR < 1.5 ? Math.round(size) : 0;
      let tk = this.tagKeys.get(p);
      // (A new size keeps the last picture to draw until its own is made: the same name and kind only.)
      if (tk?.name !== p.name || tk.kind !== kind || tk.one !== one) this.tagKeys.set(p, (tk = { name: p.name, kind, one, key: `tag|${kind}|${p.name}${one ? `|${one}` : ""}`, last: tk?.name === p.name && tk.kind === kind ? tk.last : null }));
      const name = p.name;
      const art = this.art(tk.key, (dpr) => paintTag(name, kind, one ? (dpr * one) / TAG_PX : dpr), tk.last);
      // (Drawn at the size it was made at there, pixel for pixel. Until Dec 23 at `size` itself: made at 9 and shrunk to 8.5, its text went dim.)
      tk.last = art ?? tk.last;
      if (!art || !this.engine.project(d.wx, d.wy, d.hz, this.pt)) continue;
      const scale = (one || size) / TAG_PX;
      let t = this.tagBoxes.get(p);
      if (!t) this.tagBoxes.set(p, (t = { x: 0, y: 0, w: 0, h: 0, depth: 0, alpha: 0, keep, covered: false, i, text: name, kind, art, scale, shown: 1, at: -1 }));
      t.x = this.pt.x;
      t.y = this.pt.y - 2;
      t.w = art.bw * scale;
      t.h = art.bh * scale;
      t.depth = p.you ? 0 : d.depth;
      t.alpha = a;
      t.keep = keep;
      t.i = i;
      t.text = name;
      t.kind = kind;
      t.art = art;
      t.scale = scale;
      this.tagsNow[nTags++] = t;
    }
    // (A tag mostly covered by nearer ones fades: tags.ts `coverTags`.)
    coverTags(this.tagsNow, nTags, this.tagOrder);
    for (let k = 0; k < nTags; k++) {
      const t = this.tagsNow[k]!;
      const d = this.personDrawn[t.i]!;
      const to = t.covered ? 0 : 1;
      t.shown = t.at === this.tagsAt ? easeTag(t.shown, to, now - this.tagsAt) : to;
      t.at = now;
      if (t.alpha * t.shown > 0.02) this.put(t.text, t.kind, t.art, d.wx, d.wy, d.hz, t.scale, 0, -2, t.alpha * t.shown, t.i, t.depth);
    }
    this.tagsNow.length = nTags;
    this.tagsAt = now;
    // The homes' names: as you come within a few squares of a home's ground, over its roof.
    const me = youAt ?? null;
    const places = this.tw.art.places;
    for (let i = 0; f.floatingNames && me && i < places.length; i++) {
      const h = places[i]!;
      const b = this.tw.art.homeBox[i];
      if (!b) continue;
      // (A name shows only with its home: not while the home is left out on the near side.)
      const bb = this.boxBounds[b.i]!;
      if (nearSide(bb, bb[0]! - wrapFX(bb[0]! - this.camX), this.camY, this.engine.lens.ahead[0]!, this.engine.lens.ahead[1]!, f.streetNearCut, NEAR_WAY)) continue;
      const dd = Math.max(0, Math.abs(wrapFX(me.wx - h.cx)) - h.half, Math.abs(me.wy - h.cy) - h.half);
      const a = clamp((f.nameShowFrom - dd) / (f.nameShowFrom - f.nameFullAt), 0, 1);
      if (a <= 0.01) continue;
      const px = pxOf(b.box);
      const top = (this.pics.manifest.tops[b.box.id] ?? Math.max(geomOf(b.box).top, b.box.front.h * 0.8)) / px;
      if (!this.engine.project(b.fx, b.fy, top, this.pt)) continue;
      const name = (this.placeNames[i] ??= placeName(h.id));
      const key = (this.nameKeys[i] ??= `name|${name}`);
      const art = this.labelArt.get(key) ?? this.art(key, (dpr) => paintName(name, dpr));
      if (!art) continue;
      const size = clamp((15 * this.pt.k) / kf, NAME_MIN, NAME_PX);
      // (Never half off the side of the box.)
      const half = (art.bw * size) / NAME_PX / 2;
      if (this.pt.x - half < 2 || this.pt.x + half > this.W - 2) continue;
      this.put(name, "name", art, b.fx, b.fy, top, size / NAME_PX, 0, -f.nameOverRoof + (1 - a) * f.nameRise, a);
    }
    this.gateBang(now);
    // A boss's line, in a bubble over its head; and each boss on screen with a line coming is told its bubble is ready (world.ts).
    for (let i = 0; i < town.bosses.length; i++) {
      const b = town.bosses[i]!;
      const d = this.bossDrawn[i]!;
      if (b.onScreen && b.nextLine !== null && town.speech.next < Infinity) lineBubble(b, true, false);
      if (town.speech.boss !== b || !d.on || !town.speech.line) continue;
      const text = town.speech.line;
      if (text !== this.bubbleText) ((this.bubbleText = text), (this.bubbleKey = `bubble|${text}`));
      const key = this.bubbleKey;
      if (!this.labelArt.has(key)) {
        // (The latest few lines' bubbles are kept; an older one's picture is let go.)
        this.bubbles.push(key);
        if (this.bubbles.length > 6) {
          const old = this.bubbles.shift()!;
          const gone = this.labelArt.get(old);
          if (gone) this.engine.forget(gone.cv);
          this.labelArt.delete(old);
        }
      }
      // (Only over a speaker in the box: its head's own place on the screen, which isn't straight over its foot off the middle.)
      if (!this.engine.project(d.wx, d.wy, d.hz, this.pt)) continue;
      const hx = this.pt.x;
      if (hx < 0 || hx > this.W || this.pt.y < 0 || this.pt.y > this.H || this.hidden(d)) continue;
      const art = this.art(key, (dpr) => paintBubble(text, dpr));
      const tail = this.art("tail", paintTail);
      if (!art || !tail) continue;
      // (Kept inside the box's sides; its tail stays over the speaker.)
      const left = clamp(hx - art.bw / 2, 6, Math.max(6, this.W - art.bw - 6));
      this.put(text, "bubble", art, d.wx, d.wy, d.hz, 1, left + art.bw / 2 - hx, -9, 1);
      this.put("", "tail", tail, d.wx, d.wy, d.hz, 1, 0, -2, 1);
    }
    this.labelsWaiting = this.waiting;
  }

  /** (`gateBang`) The west gate's box, found once (undefined: not looked for yet; null: no gate in this plan). */
  private gateBox: TownWorld["art"]["boxes"][number] | null | undefined;
  /**
   * The "!" over the west gate while the Holiday Dungeon is open (gate-bang.ts; Eric, Dec 19): one crisp label over the middle of the
   * gate's top, bobbing slowly. Sized by the gate's own size on the screen (`TOWN_FEEL.gateBang`), drawn at a whole number of device
   * pixels a pixel of its art so it stays sharp. Not while the gate is left out on the near side or past the fog's end, and fading out
   * over the last squares before it. A shut gate costs one comparison a frame.
   */
  private gateBang(now: number): void {
    if (!this.tw.art.dress) return;
    if (this.gateBox === undefined) this.gateBox = this.tw.art.boxes.find((o) => DUNGEON_PLACE && o.lot === DUNGEON_PLACE.lot) ?? null;
    const b = this.gateBox;
    if (!b) return;
    const bb = this.boxBounds[b.i]!;
    if (nearSide(bb, bb[0]! - wrapFX(bb[0]! - this.camX), this.camY, this.engine.lens.ahead[0]!, this.engine.lens.ahead[1]!, TOWN_FEEL.streetNearCut, NEAR_WAY)) return;
    // (Whole up to the fog's end, so it reads from across the plaza; then gone over the squares the gate melts away over, `BLOCK_PAST`.)
    const a = clamp(((this.view.rim || 16) + BLOCK_PAST - this.fogDist(b.fx, b.fy)) / BLOCK_PAST, 0, 1);
    if (a <= 0.02) return;
    // (Over the gate's drawn top, as a home's name over its roof.)
    const top = (this.pics.manifest.tops[b.box.id] ?? Math.max(geomOf(b.box).top, b.box.front.h * 0.8)) / pxOf(b.box);
    if (!this.engine.project(b.fx, b.fy, top, this.pt)) return;
    const f = TOWN_FEEL.gateBang;
    // (Its height: a whole number of device pixels a pixel of its art.)
    const d = this.DPR;
    const n = Math.max(1, Math.round((clamp(f.squares * this.pt.k, f.min, f.max) * d) / BANG_ROWS));
    const h = (BANG_ROWS * n) / d;
    const l = this.lab;
    l.img = bangGlyph();
    l.crisp = true;
    l.x = b.fx;
    l.y = b.fy;
    l.z = top;
    l.w = (BANG_COLS * n) / d;
    l.h = h;
    l.ax = 0.5;
    l.ay = 1;
    l.dx = 0;
    l.dy = -f.over - bangLift(now, f.bob * h);
    l.alpha = a;
    this.engine.label(l);
    l.crisp = false;
    const r = (this.labelsDrawn[this.nLabels++] ??= { text: "", kind: "", x: 0, y: 0, alpha: 0, w: 0, h: 0, size: 0, who: -1 });
    r.who = -1;
    r.text = "!";
    r.kind = "gate-bang";
    r.x = this.pt.x;
    r.y = this.pt.y + l.dy;
    r.alpha = a;
    r.w = l.w;
    r.h = h;
    r.size = n / d;
  }

  /**
   * The "zzz" over an away player's pawn (zzz.ts; Eric, Nov 7): three pixel-art Zs drifting up and right from beside its head, at its
   * tag's size, for everyone. Near or far (not toward the horizon), whether or not its tag shows; not over a building it's behind.
   */
  private zzz(i: number, d: Drawn, kf: number, you: boolean, now: number): void {
    if (this.nZzz >= this.zzzWho.length || d.alpha <= 0.02) return;
    if (!you) {
      const v = this.view;
      const far = clamp((wrapFX(d.wx - this.camX) * v.hs + (d.wy - this.camY) * v.hc) / Math.max(1, v.rim), 0, 1);
      if (far >= TOWN_FEEL.tagFar) return;
    }
    if (!this.engine.project(d.wx, d.wy, d.hz, this.pt) || (!you && this.hidden(d))) return;
    this.zzzWho[this.nZzz++] = i;
    const s = clamp((11 * d.k) / kf, TAG_MIN, TAG_PX) / 11;
    const l = this.lab;
    l.img = zzzGlyph();
    l.crisp = true;
    l.x = d.wx;
    l.y = d.wy;
    l.z = d.hz;
    l.ax = 0.5;
    l.ay = 1;
    l.depth = you ? 0 : d.depth;
    for (let k = 0; k < ZZZ_ZS; k++) {
      const z = zAt(k, now, s, this.zq);
      l.w = l.h = Math.round(z.size);
      // (Beside the head, to its right, so it's this pawn's and no neighbor's: render.ts `zzz`.)
      l.dx = 9 * s + z.x;
      l.dy = 10 * s + z.y;
      l.alpha = d.alpha * z.a;
      this.engine.label(l);
    }
    l.depth = 0;
    l.crisp = false;
  }
  /** (Tests, `__townRide`) Your trail now (render.ts `marksShown`): the ride's marks showing (by view: side, back, front) and the droplets showing. */
  marksShown(): { side: number; back: number; front: number; drops: number } {
    const now = performance.now();
    const out = { side: 0, back: 0, front: 0, drops: 0 };
    for (const m of this.trail) if (m.tr && now - m.t0 < m.tr.life) out[(["side", "back", "front"] as const)[m.view]!]++;
    for (const d of this.drops) if (now - d.t0 < TOWN_FEEL.trailLifeMs) out.drops++;
    return out;
  }
  /** (Tests, `__townHere`) Whose pawns had a "zzz" in the last frame (indices in the people). Allocates: a test asks, never the frame. */
  zzzList(): number[] {
    return Array.from(this.zzzWho.subarray(0, this.nZzz));
  }

  /**
   * The edge chips (render.ts `placeChips`): for the nearest few places that aren't on screen, a chip on the box's edge the way to it.
   * A home is left out while its front or its boss is on screen; a chip never lies over the buttons, the chat's box, the minimap, a
   * label or a nearer place's chip: it slides along its edge to the nearest clear spot, or is left out.
   */
  private placeChips(looks: Looks): void {
    const f = TOWN_FEEL;
    const { W, H, view: v } = this;
    const chips = looks.chips;
    const places = this.tw.art.places;
    for (const c of chips) c.place = null;
    const you = this.personDrawn[this.youI];
    const yx = you?.on ? you.wx : this.camX;
    const yy = you?.on ? you.wy : this.camY;
    const pt = this.pt;
    const order = this.chipOrder;
    order.length = 0;
    this.chipX = yx;
    this.chipY = yy;
    const homes = places.length - 1;
    for (let i = 0; i < places.length; i++) {
      const b = this.tw.art.homeBox[i];
      // (On screen: its front line's middle, or (the Colosseum) any of its width; or its boss.)
      if (b && this.engine.project(b.fx, b.fy, 0.5, pt) && pt.x > (i >= homes ? -W * 0.25 : 0) && pt.x < (i >= homes ? W * 1.25 : W) && pt.y > 0 && pt.y < H && pt.depth < v.rim * 1.1 + v.back) continue;
      if (i < homes && this.town.bosses[i]?.onScreen) continue;
      order.push(i);
    }
    order.sort(this.nearerChip);
    // The Colosseum, when it's among the nearest few, is placed first.
    const col = order.indexOf(homes);
    if (col > 0 && col < chips.length) {
      order.splice(col, 1);
      order.unshift(homes);
    }
    const M = 44;
    const ox = W / 2;
    const focusY = this.engine.project(this.camX, this.camY, 0, pt) ? pt.y : H * 0.6;
    const oy = clamp(focusY, H * 0.4, H * 0.75);
    const kf = this.engine.project(this.camX, this.camY, 0, pt) ? pt.k : 50;
    const cu = this.closeUp.close;
    const sb = cu.i >= 0 && cu.e > 0.5 ? this.closeUp.statueBox[cu.i] : null;
    let n = 0;
    for (let o = 0; o < order.length && o < chips.length; o++) {
      const h = places[order[o]!]!;
      // The way to it on the screen: along the drawn ground when it's ahead, else by its direction on the map.
      const ex = wrapFX(h.cx - this.camX);
      const ey = h.cy - this.camY;
      const across = ex * v.hc - ey * v.hs;
      const ahead = ex * v.hs + ey * v.hc;
      let dx = across * kf;
      let dy = -ahead * kf * 0.6;
      if (ahead > -v.back + 1 && this.engine.project(h.cx, h.cy, 0, pt)) {
        dx = pt.x - ox;
        dy = pt.y - oy;
      }
      let t = Infinity;
      if (dx > 0) t = Math.min(t, (W - M - ox) / dx);
      else if (dx < 0) t = Math.min(t, (M - ox) / dx);
      if (dy > 0) t = Math.min(t, (H - M - oy) / dy);
      else if (dy < 0) t = Math.min(t, (M - oy) / dy);
      if (!isFinite(t)) t = 1;
      const x0 = ox + dx * t;
      const y0 = oy + dy * t;
      const side = x0 <= M + 1 || x0 >= W - M - 1;
      const end = side ? H - M : W - M;
      const at0 = side ? y0 : x0;
      let found = NaN;
      for (let s = 0; at0 - s * f.chipSlideStep >= M || at0 + s * f.chipSlideStep <= end; s++) {
        const up = at0 + s * f.chipSlideStep;
        const down = at0 - s * f.chipSlideStep;
        if (up <= end && !this.chipBlocked(side ? x0 : up, side ? up : y0, n, looks, sb)) {
          found = up;
          break;
        }
        if (s > 0 && down >= M && !this.chipBlocked(side ? x0 : down, side ? down : y0, n, looks, sb)) {
          found = down;
          break;
        }
      }
      if (Number.isNaN(found)) continue;
      const c = chips[n++]!;
      c.place = h;
      c.x = side ? x0 : found;
      c.y = side ? found : y0;
      c.angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    }
  }

  /** (`draw`) Your index in the people this frame (-1: not among them): `labels` and `placeChips` read it, no search a frame. */
  private youI = -1;
  /** (`placeChips`) The places in the order their chips are placed, and where you stand for it; nearer you first. */
  private readonly chipOrder: number[] = [];
  private chipX = 0;
  private chipY = 0;
  private readonly nearerChip = (a: number, b: number): number => {
    const p = this.tw.art.places;
    return wrapFX(p[a]!.cx - this.chipX) ** 2 + (p[a]!.cy - this.chipY) ** 2 - (wrapFX(p[b]!.cx - this.chipX) ** 2 + (p[b]!.cy - this.chipY) ** 2);
  };
  /** (`placeChips`) A chip at (x, y) would lie over the buttons, the chat's box, the minimap, the statue up close, a label or one of the first `n` chips. */
  private chipBlocked(x: number, y: number, n: number, looks: Looks, sb: { x0: number; y0: number; x1: number; y1: number } | null | undefined): boolean {
    const f = TOWN_FEEL;
    const r = f.chipClear;
    if (within(looks.keepClear, x, y, r) || within(CHAT_BOX, x, y, r) || within(MAP_BOX, x, y, r)) return true;
    // (No chip over the statue up close, render.ts `keepFree`.)
    if (sb && x + r > sb.x0 && x - r < sb.x1 && y + r > sb.y0 && y - r < sb.y1) return true;
    for (let j = 0; j < this.nLabels; j++) {
      const l = this.labelsDrawn[j]!;
      if (Math.abs(l.x - x) < r + 30 && Math.abs(l.y - 8 - y) < r + 10) return true;
    }
    const chips = looks.chips;
    for (let m = 0; m < n; m++) if (Math.abs(chips[m]!.x - x) < f.chipGap && Math.abs(chips[m]!.y - y) < f.chipGap) return true;
    return false;
  }

  /** A world point on the screen (CSS px). */
  project(x: number, y: number, z: number, out: { x: number; y: number }): boolean {
    if (!this.engine.project(x, y, z, this.pt)) return false;
    out.x = this.pt.x;
    out.y = this.pt.y;
    return true;
  }
  /** Square (c, r)'s middle on the screen. False: off the box. */
  squareAt(c: number, r: number, out: { x: number; y: number }): boolean {
    return this.project(c, r, 0, out) && out.x >= 0 && out.x <= this.W && out.y >= 0 && out.y <= this.H;
  }

  /** A point of square (c, r) on the screen where a tap lands on that square (nothing standing over it). False: none. */
  tapSquareAt(c: number, r: number, out: { x: number; y: number }): boolean {
    for (const [dx, dy] of [[0, 0], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]] as const) {
      if (!this.project(c + dx, r + dy, 0, out) || out.x < 0 || out.x > this.W || out.y < 0 || out.y > this.H) continue;
      const hit = this.pick(out.x, out.y);
      if (hit?.kind === "square" && hit.c === c && hit.r === r) return true;
    }
    return false;
  }

  /**
   * (Tests, `__townAt`) A point a tap on this thing lands on, as render.ts `tapPoint` gives the old renderer's: tried at a few places on
   * it, the middle first, each one this frame's `pick` confirms (nothing nearer in front). `i`: a boss's or a person's index, a table's,
   * a home's in HOMES (HOMES.length: the Colosseum), a statue's in STATUES. False: not drawn, or covered everywhere tried.
   */
  tapPoint(kind: "boss" | "home" | "statue" | "table" | "person" | "shop" | "dungeon", i: number, out: { x: number; y: number }): boolean {
    const town = this.town;
    const is = (h: Hit | null): boolean => {
      if (!h) return false;
      if (kind === "boss") return h.kind === "boss" && h.boss === town.bosses[i];
      if (kind === "person") return h.kind === "person" && h.person === town.people[i];
      if (kind === "table") return h.kind === "table" && h.table === TABLES[i];
      if (kind === "shop" || kind === "dungeon") return h.kind === kind;
      if (kind === "home") return i === HOMES.length ? h.kind === "coliseum" : h.kind === "house" && h.home === HOMES[i];
      if (kind === "statue") return h.kind === "statue" && h.statue === STATUES[i];
      return false;
    };
    // (With room round it, as the old renderer's `clearAt`: the point and the points TAP_ROOM_PX across and along from it, all on it. Dec 8,
    // #1333's full run: Hollow Peak's point lay 0.3 px right of Hollow's box, and the tap's whole pixel (CDP rounds) opened his card.)
    const tryAt = (x: number, y: number) => {
      for (const [u, v] of ROOM) {
        const px = x + u * TAP_ROOM_PX;
        const py = y + v * TAP_ROOM_PX;
        if (!(px > 0 && px < this.W && py > 0 && py < this.H) || !is(this.pick(px, py))) return false;
      }
      out.x = x;
      out.y = y;
      return true;
    };
    const grid = (x0: number, y0: number, x1: number, y1: number, us: readonly number[], vs: readonly number[]) => {
      for (const u of us) for (const v of vs) if (tryAt(x0 + u * (x1 - x0), y0 + v * (y1 - y0))) return true;
      return false;
    };
    const U = [0.5, 0.38, 0.62, 0.26, 0.74];
    if (kind === "boss" || kind === "person") {
      const d = kind === "boss" ? this.bossDrawn[i] : this.personDrawn[i];
      return !!d?.on && grid(d.x0, d.y0, d.x1, d.y1, U, [0.6, 0.45, 0.75, 0.3]);
    }
    if (kind === "table") {
      const pr = PROPS.find((p) => p.table === i);
      if (!pr) return false;
      const q = { x: 0, y: 0 };
      for (const [dx, z] of [[0, 0.9], [0, 0.5], [-0.33, 0.2], [0.33, 0.2]] as const) if (this.project(pr.x + dx, pr.y, z, q) && tryAt(q.x, q.y)) return true;
      return false;
    }
    if (kind === "statue") {
      const sb = this.closeUp.statueBox[i];
      return !!sb?.on && grid(sb.x0, sb.y0, sb.x1, sb.y1, U, [0.82, 0.6, 0.4, 0.25]);
    }
    // A building: the screen box of its footprint and its height, tried across it, its middle first.
    const boxes = this.tw.art.boxes;
    const which =
      kind === "shop"
        ? boxes.flatMap((b, bi) => (SHOP_PLACE && !b.home && b.lot === SHOP_PLACE.lot ? [bi] : []))
        : kind === "dungeon"
          ? boxes.flatMap((b, bi) => (DUNGEON_PLACE && b.lot === DUNGEON_PLACE.lot ? [bi] : []))
        : i === HOMES.length
          ? boxes.flatMap((b, bi) => (b.kind === "portal" ? [bi] : [])).concat(boxes.flatMap((b, bi) => (b.kind === "ring" ? [bi] : [])))
          : boxes.flatMap((b, bi) => (b.home === HOMES[i]?.id ? [bi] : []));
    const q = { x: 0, y: 0 };
    const U2 = [0.5, 0.35, 0.65, 0.2, 0.8];
    // (From its foot up, as a door is tapped: the engine's `pick` finds a building from the ground under the tap, so the low part of a
    // tall wall answers first.)
    const V = [0.85, 0.7, 0.92, 0.96, 0.55, 0.4];
    for (const bi of which) {
      const bb = this.footBounds[bi]!;
      const mx = this.camX + wrapFX(bb[0]! - this.camX);
      const hx = bb[2]!;
      const hy = bb[3]!;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const z of [0, this.boxTops[bi]!])
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
          if (!this.project(mx + sx * hx, bb[1]! + sy * hy, z, q)) continue;
          x0 = Math.min(x0, q.x);
          y0 = Math.min(y0, q.y);
          x1 = Math.max(x1, q.x);
          y1 = Math.max(y1, q.y);
        }
      if (x0 < x1 && grid(Math.max(0, x0), Math.max(0, y0), Math.min(this.W, x1), Math.min(this.H, y1), U2, V)) return true;
    }
    return false;
  }

  /**
   * (Tests, `__townAt("lamp", i)`; render.ts `lampAt`) A point on park lamp `i`'s glass (LAMPS) where it shows now: on the screen, in
   * the clear band, with no figure, building or label in front of it. False: none.
   */
  lampAt(i: number, out: { x: number; y: number }): boolean {
    const l = LAMPS[i];
    const k = l ? PROPS.findIndex((p) => p.kind === "lamp" && p.c === l.c && p.r === l.r) : -1;
    const pr = PROPS[k];
    const ch = this.tw.art.props[k]?.ch;
    if (!pr || !ch) return false;
    const px = TOWN_FEEL.housePxPerSquare;
    const pt = this.pt;
    // (Its glass: the lamp's head, in its own picture's pixels; heights stand parallel to the screen, at its foot's size.)
    const hx = (PARK_LAMP_HEAD[0] / PARK_LAMP.w) * ch.w;
    const hy = (PARK_LAMP_HEAD[1] / PARK_LAMP.h) * ch.h;
    if (!this.engine.project(pr.x, pr.y, (ch.foot[1] - hy) / px, pt) || pt.depth > this.view.rim + this.view.back) return false;
    const depth = pt.depth;
    out.x = pt.x + ((hx - ch.foot[0]) / px) * pt.k;
    out.y = pt.y;
    return this.clearAt(out.x, out.y, depth);
  }
  /**
   * (Tests, `__townAt("light", id)`; render.ts `lightAt`) A point on a place's first light (`i`: its index, the homes then the Colosseum)
   * where it shows now: a lit pixel of its art amid lit ones, of the light's body (its most common lit color: not a highlight on it, as
   * Folio's glint is, white-hot at night), on its front as the engine stands it, where this frame's `pick` finds the
   * place (nothing in front) and no label lies over it; the nearest such to the light's middle. False: none.
   */
  lightAt(i: number, out: { x: number; y: number }): boolean {
    const place = this.tw.art.places[i];
    const hb = this.tw.art.homeBox[i];
    const front = hb ? this.tw.world.blocks[hb.i]?.walls[0] : null;
    if (!place || !hb || !front) return false;
    const a = artOf(place);
    const s = a.lights[0];
    if (!s) return false;
    let lit = this.litMasks.get(i);
    if (!lit) {
      const keys = frameKeys(a.ch, a.ch.anims.idle!.frames[0]!);
      lit = new Uint8Array(a.ch.w * a.ch.h);
      for (const sp of a.lights)
        for (let y = 0; y < sp.h; y++)
          for (let x = 0; x < sp.w; x++) {
            const kk = keys[sp.y + y]?.[sp.x + x];
            if (kk && (sp.keys === undefined || sp.keys.includes(kk))) lit[(sp.y + y) * a.ch.w + sp.x + x] = 1;
          }
      // (The light's body: its most common lit color within its first spot, not a highlight on it, as Folio's glint is: 2.)
      const n = new Map<string, number>();
      for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (lit[y * a.ch.w + x]) n.set(keys[y]![x]!, (n.get(keys[y]![x]!) ?? 0) + 1);
      const body = [...n].sort((p, q) => q[1] - p[1])[0]?.[0];
      for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (lit[y * a.ch.w + x] && keys[y]![x] === body) lit[y * a.ch.w + x] = 2;
      this.litMasks.set(i, lit);
    }
    const cw = a.ch.w;
    const amid = (x: number, y: number) => {
      if (lit[y * cw + x] !== 2) return false;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (!lit[(y + v) * cw + x + u]) return false;
      return true;
    };
    const cands: [number, number][] = [];
    for (let y = s.y + 1; y < s.y + s.h - 1; y++) for (let x = s.x + 1; x < s.x + s.w - 1; x++) if (amid(x, y)) cands.push([x, y]);
    cands.sort((p, q) => Math.hypot(p[0] - s.x - s.w / 2, p[1] - s.y - s.h / 2) - Math.hypot(q[0] - s.x - s.w / 2, q[1] - s.y - s.h / 2));
    // (Where the engine stands a pixel of the front: `glowOnWall`'s place, along the wall from its start and down from its top. The front's
    // picture is the bake's, in its own pixels: the art's are found through the light's own glow piece, made round the spot's middle.)
    const px = front.px ?? TOWN_FEEL.housePxPerSquare;
    const g0 = front.glows?.[0];
    const ox = g0 ? g0.x + g0.w / 2 - (s.x + s.w / 2) : 0;
    const oy = g0 ? g0.y + g0.h / 2 - (s.y + s.h / 2) : 0;
    const len = Math.hypot(front.to[0] - front.from[0], front.to[1] - front.from[1]) || 1;
    const ux = (front.to[0] - front.from[0]) / len;
    const uy = (front.to[1] - front.from[1]) / len;
    const q = { x: 0, y: 0 };
    for (const [x, y] of cands) {
      const along = (x + ox + 0.5) / px;
      if (!this.project(front.from[0] + ux * along, front.from[1] + uy * along, front.h - (y + oy + 0.5) / px, q)) continue;
      if (!(q.x > 0 && q.x < this.W && q.y > 0 && q.y < this.H) || this.labelOver(q.x, q.y)) continue;
      const h = this.pick(q.x, q.y);
      if (i >= HOMES.length ? h?.kind === "coliseum" : h?.kind === "house" && h.home === HOMES[i]) return ((out.x = q.x), (out.y = q.y), true);
    }
    return false;
  }
  /** (`lightAt`) Each place's lit pixels (its art's lights' keys), made once a test asks. */
  private readonly litMasks = new Map<number, Uint8Array>();
  /** (`lampAt`) Nothing drawn over screen point (x, y) nearer than `depth`: no figure, no building, no label. */
  private clearAt(x: number, y: number, depth: number): boolean {
    if (!(x > 0 && x < this.W && y > 0 && y < this.H) || this.labelOver(x, y)) return false;
    for (const ds of [this.bossDrawn, this.personDrawn]) for (const d of ds) if (d.on && d.alpha > 0.02 && d.depth < depth && x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1) return false;
    return !(this.boxUnder(x, y) && this.index.depth < depth);
  }
  /** A label (a name tag, a home's name, a bubble) the last frame drew over screen point (x, y). */
  private labelOver(x: number, y: number): boolean {
    for (let j = 0; j < this.nLabels; j++) {
      const l = this.labelsDrawn[j]!;
      if (x >= l.x - l.w / 2 - 2 && x <= l.x + l.w / 2 + 2 && y >= l.y - l.h - 2 && y <= l.y + 2) return true;
    }
    return false;
  }

  /**
   * (Tests, `__townCam().boxes`) The buildings the last frame drew, as render.ts `boxDraws` gives the old renderer's: each one's art, which
   * way it faces, whether its front was drawn (turned to the camera) and faced you square on, how many of its sides were turned to the
   * camera, where its front line's middle stands, and its front's foot on screen. Drawn: not left out on the near side (`nearSide`),
   * some corner short of the world's end (the shader's fog, `BLOCK_PAST` squares past it) and its screen box on the screen.
   */
  boxDraws(): { id: string; kind: string; facing: "S" | "N" | "W" | "E"; front: boolean; facesYou: boolean; sides: number; x: number; y: number; foot: number[] | null }[] {
    const out: ReturnType<Town3D["boxDraws"]> = [];
    const [ax, ay] = [this.engine.lens.ahead[0]!, this.engine.lens.ahead[1]!];
    const v = this.view;
    const end = (v.rim || 16) + BLOCK_PAST;
    const wide = v.rimX || 1;
    const q = { x: 0, y: 0 };
    this.tw.art.boxes.forEach((b, bi) => {
      const bb0 = this.boxBounds[bi]!;
      if (nearSide(bb0, bb0[0]! - wrapFX(bb0[0]! - this.camX), this.camY, ax, ay, TOWN_FEEL.streetNearCut, NEAR_WAY)) return;
      const bb = this.footBounds[bi]!;
      const mx = this.camX + wrapFX(bb[0]! - this.camX);
      const hx = bb[2]!;
      const hy = bb[3]!;
      let near = Infinity;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const ex = mx + sx * hx - this.camX;
        const ey = bb[1]! + sy * hy - this.camY;
        const along = ex * ax + ey * ay;
        const across = ex * -ay + ey * ax;
        near = Math.min(near, Math.sqrt((across * across) / (wide * wide) + along * along));
        for (const z of [0, this.boxTops[bi]!]) {
          if (!this.project(mx + sx * hx, bb[1]! + sy * hy, z, q)) continue;
          x0 = Math.min(x0, q.x);
          y0 = Math.min(y0, q.y);
          x1 = Math.max(x1, q.x);
          y1 = Math.max(y1, q.y);
        }
      }
      if (near >= end || x1 < 0 || x0 > this.W || y1 < 0 || y0 > this.H) return;
      // (Its front's outward way is against its way back: turned to the camera when the camera looks along its way back.)
      const turned = ax * b.bx + ay * b.by;
      const front = b.kind !== "hedge" && turned > 0.05;
      const side = Math.abs(ax * b.ux + ay * b.uy) > 0.05 ? 1 : 0;
      // (Its front's foot as render.ts `footOf` gives it: its ends on screen, the share of it drawn (all of it: the engine never cuts a
      // front), and its ends in the world.)
      let foot: number[] | null = null;
      if (front) {
        const w0 = { x: 0, y: 0 };
        const w1 = { x: 0, y: 0 };
        boxPoint(b, b.box, 0, 0, w0);
        boxPoint(b, b.box, b.box.front.w, 0, w1);
        const a = { x: 0, y: 0 };
        const near = (wx: number) => this.camX + wrapFX(wx - this.camX);
        if (this.project(near(w0.x), w0.y, 0, a) && this.project(near(w1.x), w1.y, 0, q))
          foot = [a.x, a.y, q.x, q.y, 0, 1, ((w0.x % TOWN_W) + TOWN_W) % TOWN_W, w0.y, ((w1.x % TOWN_W) + TOWN_W) % TOWN_W, w1.y];
      }
      out.push({ id: b.box.id, kind: b.kind, facing: b.facing, front, facesYou: front && turned > 0.999, sides: side, x: ((b.fx % TOWN_W) + TOWN_W) % TOWN_W, y: b.fy, foot });
    });
    return out;
  }

  /**
   * (Tests, `__townTags()`) The name tags the last frame drew, as render.ts `tagList`: each one's text, kind, alpha, colors, box (its top
   * left and size, CSS px) and its size (px; `made`: the size its picture was made at, the label's own).
   */
  tagList(): { text: string; kind: TagKind; alpha: number; pill: string; ink: string; x: number; y: number; w: number; h: number; who: number; size: number; made: number }[] {
    const kinds: readonly string[] = ["you", "bot", "sidekick", "player"];
    return this.labelsDrawn
      .slice(0, this.nLabels)
      .filter((l) => kinds.includes(l.kind))
      .map((l) => {
        const kind = l.kind as TagKind;
        const size = Math.round(l.size * TAG_PX);
        return { text: l.text, kind, alpha: l.alpha, ...TAG_STYLE[kind], x: l.x - l.w / 2, y: l.y - l.h, w: l.w, h: l.h, who: l.who, size, made: TAG_PX };
      });
  }
  /** (Tests, `__townNames()`) The homes' names the last frame drew, as render.ts `namesList`. */
  namesList(): { text: string; size: number; alpha: number; x: number; y: number; w: number; h: number; drawn: boolean; made: number }[] {
    return this.labelsDrawn
      .slice(0, this.nLabels)
      .filter((l) => l.kind === "name")
      .map((l) => ({ text: l.text, size: Math.round(l.size * NAME_PX), alpha: l.alpha, x: l.x - l.w / 2, y: l.y, w: l.w, h: l.h, drawn: true, made: NAME_PX }));
  }

  /**
   * (`__townCall`) Whether a figure walking to square (c, r) would be seen whole there, on its own, as render.ts `figureSeenAt` asks:
   * drawn whole inside the box (no edge fade), and its box clear of everyone else's where they're headed.
   */
  figureSeenAt(c: number, r: number, coming: Person): boolean {
    const f = TOWN_FEEL;
    const p = this.pt;
    const box = (sc: number, sr: number, squares: number, out: { x0: number; x1: number; y0: number; y1: number }): boolean => {
      if (!this.engine.project(sc, sr, 0, p)) return false;
      const h = squares * p.k;
      out.x0 = p.x - 0.3 * h;
      out.x1 = p.x + 0.3 * h;
      out.y0 = p.y - h;
      out.y1 = p.y;
      return true;
    };
    const me = { x0: 0, x1: 0, y0: 0, y1: 0 };
    if (!box(c, r, f.botSquares, me)) return false;
    const { x, y, k } = p;
    if (Math.min(this.H - (y + 0.15 * k), x - 0.5 * k, this.W - (x + 0.5 * k)) < 0.5 * k || me.y0 - TAP_ROOM_PX < 0) return false;
    const o = { x0: 0, x1: 0, y0: 0, y1: 0 };
    for (const q of this.town.people) {
      if (q === coming || q.home) continue;
      const w = q.walker;
      if (!box(w.goalC(), w.goalR(), q.you ? f.youSquares : f.botSquares, o)) continue;
      if (o.x0 < me.x1 && me.x0 < o.x1 && o.y0 < me.y1 && me.y0 < o.y1) return false;
    }
    return true;
  }

  /** (Tests, `__townCam().figures`) Every figure the last frame drew, as render.ts `figureBoxes`: its name, its box and how strongly it showed;
   * `see`: how opaque a boss is drawn for standing over you (1: whole); `fx`: its foot; `flip`: mirrored. */
  figureBoxes(): { name: string; x0: number; y0: number; x1: number; y1: number; fy: number; alpha: number; see: number; fx: number; flip: boolean }[] {
    const out: { name: string; x0: number; y0: number; x1: number; y1: number; fy: number; alpha: number; see: number; fx: number; flip: boolean }[] = [];
    const add = (d: Drawn, name: string, see = 1) => d.on && out.push({ name, x0: d.x0, y0: d.y0, x1: d.x1, y1: d.y1, fy: d.fy, alpha: d.alpha, see, fx: d.fx, flip: d.flip });
    this.bossDrawn.forEach((d, i) => add(d, figureName(this.town.bosses[i]!.home), this.bossSee[i]));
    this.personDrawn.forEach((d, i) => add(d, this.town.people[i]?.name ?? ""));
    return out;
  }

  /** A figure's drawn box in the last frame (`i`: its index in the people), or null: not drawn. */
  drawnBox(i: number): Drawn | null {
    const d = this.personDrawn[i];
    return d?.on ? d : null;
  }
  headOf(i: number, out: { x: number; y: number }): boolean {
    const d = this.personDrawn[i];
    if (!d?.on) return false;
    out.x = d.fx;
    out.y = d.hy;
    return true;
  }

  /** The box of the town (boxes.ts) drawn at a screen point, the nearest, or null (world/index.ts `pick`; its depth: `index.depth`). */
  private boxUnder(x: number, y: number): BoxInst | null {
    const bi = this.index.pick(x, y, this.engine.lens, this.nearCut, (this.view.rim || 16) + BLOCK_PAST);
    return bi < 0 ? null : this.tw.art.boxes[bi]!;
  }
  /**
   * Whether a building of a row stands on square (c, r): the square's middle inside its footprint. (Not a hedge or a shed, which
   * you see over; not the town's wall or the Colosseum.)
   */
  buildingOn(c: number, r: number): boolean {
    for (const bi of this.index.cellAt(c, r) ?? []) {
      const b = this.tw.art.boxes[bi]!;
      if (b.kind === "wall" || b.kind === "ring" || b.kind === "portal") continue;
      const px = pxOf(b.box);
      const ex = wrapFX(c - b.ox);
      const ey = r - b.oy;
      const u = ex * b.ux + ey * b.uy;
      const t = ex * b.bx + ey * b.by;
      if (u >= b.box.body.x0 / px && u <= b.box.body.x1 / px && t >= 0 && t <= b.box.depth) return true;
    }
    return false;
  }
  /** A building stands in front of a figure's head (`d`; the head's place on the screen last projected into `pt`): world/index.ts `hides`. */
  private hidden(d: Drawn): boolean {
    return this.index.hides(d.wx, d.wy, this.pt.y, this.pt.depth, this.engine.lens, this.nearCut);
  }

  /** What a tap at (x, y) landed on (render.ts `pick`'s answers): a figure, a table, a home, the Colosseum, the shop, or the square under it. */
  pick(x: number, y: number, skipYou = false): Hit | null {
    const mb = MAP_BOX;
    if (mb.w > 0 && x >= mb.x && x <= mb.x + mb.w && y >= mb.y && y <= mb.y + mb.h) return null;
    const town = this.town;
    // The figures, the nearest first.
    let hit: Hit | null = null;
    let near = Infinity;
    const inBox = (d: Drawn) => d.on && x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1 && d.depth < near;
    this.bossDrawn.forEach((d, i) => {
      if (inBox(d)) ((near = d.depth), (hit = { kind: "boss", boss: town.bosses[i]! }));
    });
    this.personDrawn.forEach((d, i) => {
      const p = town.people[i];
      if (!p || (skipYou && p.you) || !inBox(d)) return;
      near = d.depth;
      hit = { kind: "person", person: p };
    });
    const b = this.boxUnder(x, y);
    const g = { x: 0, y: 0 };
    const onGround = this.engine.ground(x, y, g);
    // (A figure behind a building isn't tapped through it: the building is. One standing right against its front still is.)
    if (hit && (!b || near < this.index.depth + 0.35)) return hit;
    // (A statue on the plaza, in front of any building behind it: its close-up, close3d.ts.)
    const si = this.closeUp.statueAt(x, y, b ? this.index.depth : Infinity);
    if (si >= 0) return { kind: "statue", statue: STATUES[si]! };
    if (b) {
      if (b.kind === "ring" || b.kind === "portal") return { kind: "coliseum" };
      const home = b.home ? HOMES.find((o) => o.id === b.home) : null;
      if (home) return { kind: "house", home };
      if (SHOP_PLACE && b.lot === SHOP_PLACE.lot) return { kind: "shop" };
      // (The west gate while the Holiday Dungeon is open, Dec 18: its card. Any other day it's a wall: the ground under the tap.)
      if (this.tw.art.dress && DUNGEON_PLACE && b.lot === DUNGEON_PLACE.lot) return { kind: "dungeon" };
    }
    if (!onGround) return null;
    // A chess table (its stools too): the tap within a square of its middle.
    for (const pr of PROPS) {
      if (pr.kind !== "table") continue;
      if (Math.abs(wrapFX(pr.x - g.x)) < 1.2 && Math.abs(pr.y - g.y) < 0.8) return { kind: "table", table: TABLES[pr.table]! };
    }
    const c = colI(Math.round(g.x));
    const r = rowI(Math.round(g.y));
    return c < 0 || r < 0 ? null : { kind: "square", c: ((c % TOWN_W) + TOWN_W) % TOWN_W, r };
  }

  /** Where a card's tail points (render.ts `anchor`): over a boss's head, a home's roof, a table, someone's head, the shop. */
  anchor(kind: "boss" | "home" | "table" | "person" | "shop" | "dungeon", i: number, out: { x: number; y: number }): boolean {
    const inside = () => out.y > 0 && out.y < this.H && out.x > 0 && out.x < this.W;
    if (kind === "person" || kind === "boss") {
      const d = kind === "boss" ? this.bossDrawn[i] : this.personDrawn[i];
      if (!d?.on) return false;
      out.x = d.fx;
      out.y = (kind === "boss" ? d.y0 : d.hy) - (kind === "boss" ? 4 : 18);
      return inside();
    }
    if (kind === "table") {
      const pr = PROPS.find((p) => p.table === i);
      return !!pr && this.project(pr.x, pr.y, 0.9, out) && inside();
    }
    const b = kind === "shop" ? this.tw.art.boxes.find((o) => SHOP_PLACE && !o.home && o.lot === SHOP_PLACE.lot) : kind === "dungeon" ? this.tw.art.boxes.find((o) => DUNGEON_PLACE && o.lot === DUNGEON_PLACE.lot) : this.tw.art.homeBox[i];
    if (!b) return false;
    const top = Math.max(geomOf(b.box).top, b.box.front.h * 0.8) / pxOf(b.box);
    if (!this.project(b.fx, b.fy, top, out)) return false;
    out.y -= 4;
    if (out.y <= 0) out.y = 1;
    return inside();
  }

  /** (Tests, `?report`) The last frame's draw calls and triangles, what the bake didn't have, and the labels the frame drew. */
  stats(): {
    calls: number;
    triangles: number;
    meshes: number;
    drawn: Record<string, number>;
    lamps: number;
    gaps: TownWorld["gaps"];
    labels: { text: string; kind: string; x: number; y: number; alpha: number }[];
    tableWrites: number;
    held: { geometries: number; textures: number; programs: number; kept: number };
    own: { pages: number; pictures: number; copied: number; unplaced: number; peak: number; repacks: number; looksUp: number };
    atlasLayers: number;
    blocks: number;
    /** (Dec 20) The candy trail as the world has it (world-town.ts `trailWorld`): its poles, and its strings. */
    trail: TownWorld["trail"];
    waiting: { parts: number; most: number };
    skyline: number;
    roofs: ({ x: number; y: number } | null)[];
    people: ({ x0: number; y0: number; x1: number; y1: number; bot: boolean } | null)[];
    /** The shop's sign pawn as the last frame drew him (null: not drawn): his foot, his way, his animation and how far into it. */
    penguin: { x: number; y: number; facing: number; anim: string; t: number } | null;
  } {
    // (Each home's roof top over its front's middle, a little under its top, on the screen; each person's drawn box. Dec 7, the
    // audit's taps: a roof drawn up in the sky, a bot behind a building.)
    const roofs = this.tw.art.places.map((_, i) => {
      const b = this.tw.art.homeBox[i];
      if (!b) return null;
      const top = Math.max(geomOf(b.box).top, b.box.front.h * 0.8) / pxOf(b.box);
      const q = { x: 0, y: 0 };
      return this.project(b.fx, b.fy, top * 0.9, q) ? q : null;
    });
    const people = this.personDrawn.map((d, i) => (d.on ? { x0: d.x0, y0: d.y0, x1: d.x1, y1: d.y1, bot: !!this.town.people[i]?.bot } : null));
    return { ...this.engine.stats(), gaps: this.tw.gaps, labels: this.labelsDrawn.slice(0, this.nLabels).map((l) => ({ ...l })), tableWrites: this.tables.writes, held: this.engine.held(), own: { ...this.engine.ownPages(), looksUp: this.looksUp }, atlasLayers: this.engine.atlas.layers, blocks: this.tw.world.blocks.length, trail: this.tw.trail, waiting: this.engine.waiting(), skyline: this.engine.skyline ?? 0, roofs, people, penguin: this.penguinDrawn ? { ...this.penguinPose } : null };
  }
  /** (Tests) The frame's pixels as a 2D context would give them. */
  pixels(x: number, y: number, w: number, h: number): ImageData {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    return new ImageData(this.engine.pixels(x, y, w, h), w, h);
  }

  /**
   * The first frame readied under the loading card (`Engine.warmUp`: every shader compiled and used once, the pictures on their pages),
   * then `frame` (the town screen's own draw) drawn once there.
   */
  async warmUp(frame: () => void, step?: LoadStep): Promise<void> {
    await this.engine.warmUp(aFrame, step, TOWN_FEEL.loadSliceMs);
    if (this.disposed) return;
    // (The gate's "!", on its page before the frame that first shows it, wherever you stand as the town opens.)
    if (this.tw.art.dress) this.engine.warm(bangGlyph());
    step?.("frame", 0);
    // (Then one frame drawn, never shown, with every label it needs made in it: everyone here now has their tag before the town shows,
    // not a couple a frame after.)
    this.ahead = true;
    try {
      frame();
    } finally {
      this.ahead = false;
    }
    // (And every ride's frames that frame found, put on their pages now, not between frames once the town shows.)
    for (const img of this.warming.splice(0)) (this.queued.delete(img as object), this.engine.warm(img));
    this.engine.copyPictures();
    // (From here, the most copied in one frame is the town's own: `__town3d().own.peak`.)
    this.engine.peak = 0;
    await aFrame();
  }
  /** (`warmUp`) This frame makes every label it needs. */
  private ahead = false;
  /**
   * (Tests, `__townPictureSum`) The town's pictures as the engine holds them: how many (this town's, in its bake), and a hash of every
   * texel of its atlas read back from the GPU; a later visit's must be the first's.
   */
  pictureSum(): { n: number; hash: string; gpu: string } | null {
    const sum = this.engine.atlasSum();
    if (!sum) return null;
    const files = new Set(this.pics.files);
    const n = Object.values(this.pics.manifest.pictures).filter((p) => files.has(p[0])).length;
    return { n, hash: sum.hash, gpu: `${sum.layers}|${sum.hash}` };
  }
  /** The WebGL context is lost: nothing can be drawn until it's back and `refill` has put the pictures on it again. */
  get lost(): boolean {
    return this.engine.lost;
  }
  /** Called as the context is lost (true) and as it's back (false: then `refill`). */
  set onLost(f: ((lost: boolean) => void) | null) {
    this.engine.onLost = f;
  }
  /**
   * The context back after a loss: the town's pages fetched again (the service worker's copies; their decoded copies were let go once
   * on the GPU) and put on it. `onShare`: 0 to 1 as the pages land.
   */
  async refill(onShare?: (share: number) => void): Promise<void> {
    const again = await loadPages(this.pics, (name) => bakedFile(name), onShare);
    // (Lost again meanwhile, or the town closed: nothing put on the GPU, the pages let go.)
    if (this.engine.lost || this.disposed || this.engine.disposed) return letGo(again);
    this.engine.refill(again);
    letGo(again);
  }

  private disposed = false;
  /** Lets the engine's GPU things go. The canvas is the town screen's: it stays. */
  dispose(): void {
    this.disposed = true;
    this.engine.dispose();
  }
  /** The engine's ordered layer, for a room (world/pen.ts). */
  pen(): GlPen {
    return this.engine.pen();
  }
  /** A room is done with the canvas: the street's size again. */
  fit(): void {
    this.engine.fit();
  }
}

/**
 * The engine alone, with no world yet (Dec 9, Eric: "it's the same engine"): made for a room when the town opens straight into a
 * building, so the room is drawn by the engine's own renderer (`Engine.pen`); `startTown3D` gives it the street's world as you walk out.
 */
export async function startBare3D(cv: HTMLCanvasElement): Promise<Engine> {
  const mod = await engineModule();
  return new mod.Engine(cv, null, [], townLook());
}

/** The decoded pages let go once they're on the GPU. */
const letGo = (ps: readonly { img: unknown }[]) => ps.forEach((p) => (p.img as ImageBitmap).close?.());

/** The engine couldn't start on the canvas: no WebGL 2 context to be had (Town.tsx: the town's WebGL failing, gl-fail.ts). */
export class NoContext extends Error {}

/** The next animation frame: the loading card's bar moves between the load's steps (Town.tsx's own slices wait the same way). */
const aFrame = (): Promise<void> => new Promise((go) => requestAnimationFrame(() => go()));

/**
 * (The loading card, load-steps.ts) A piece of the engine's start beginning (`within` 0) or `within` of the way through, or a new line
 * of it (`line`: a shader's).
 */
export type LoadStep = (piece: LoadPiece, within: number, line?: string) => void;

let engineCode: Promise<typeof import("../world/engine.ts")> | null = null;
/**
 * The world engine's code (Three.js with it, about 500 KB): asked for once, as the town starts loading (Town.tsx `loadTown`, beside the
 * pictures; Dec 8: until then only as the engine started, the bar standing still while it came). Failed: asked for again next time.
 */
export const engineModule = (): Promise<typeof import("../world/engine.ts")> =>
  (engineCode ??= import("../world/engine.ts").catch((e: unknown) => {
    engineCode = null;
    throw e;
  }));

/**
 * Starts the 3D town on the town's own canvas `cv` (Dec 7: the town screen's canvas, so its taps, its door zooms and its WebGL rules
 * are the engine's): the baked manifest and this town's pages fetched (the service worker keeps them), the town made a world, the engine
 * loaded (Three.js with it) and its geometry built. `onShare`: 0 to 1 as the pages land. No WebGL 2 context: `NoContext`.
 * The build is a step at a time, `pause` between (Dec 8, neon's second audit, #5: one task of about 1.4 s on a slowed phone froze the
 * loading card): the town's art, its world, the engine and its pages on the GPU, its static world (`Engine.load`, a step at a time too),
 * the signs, the tables.
 */
export async function startTown3D(cv: HTMLCanvasElement, town: Town, kind: TownKind, view: View, step: LoadStep = () => {}, pause: () => Promise<void> = aFrame, bare: Engine | null = null, dress: GateDress = null): Promise<Town3D> {
  step("engine", 0);
  // (`?towndouble`, a test switch: the test plan's town, from its own bake, as the old renderer loads it: test-plan.ts.)
  const [manifest, mod] = await Promise.all([TOWN_DOUBLED ? bakedManifest({}, TEST_MANIFEST) : bakedManifest(), engineModule()]);
  if (!manifest) throw new Error("town 3d: no manifest");
  const pics = townPics(manifest, kind);
  step("pages", 0);
  const pages = await loadPages(pics, (name) => bakedFile(name), (share) => step("pages", share));
  // (From here to the engine made, anything that throws lets the decoded pages go first: a failing start leaks none, the audit's #4.)
  let tw: TownWorld;
  // (`bare`: the engine a room started with no world, the town opened straight into a building: the street's world goes into it.)
  let engine: Engine | null = bare;
  const look = townLook();
  try {
    step("world", 0);
    // (Dec 18: the west gate's dress, the holidays' while the Holiday Dungeon is open, decided once as the town page starts: dungeon-gate.ts.)
    const art = makeTownArt(undefined, undefined, dress);
    await pause();
    step("world", 0.5);
    tw = townWorld(pics, art, pictureTones(pics, pages, art));
    if (tw.gaps.pictures.length || tw.gaps.roofs.length) console.warn("town 3d: not in the bake:", tw.gaps);
    // (Each light's own color, for its pool on the ground and its soft glow: read from the pages while they're here.)
    if (look.pools || look.halo) glowTones(tw.world, pages);
    step("start", 0);
    await pause();
    if (engine) engine.setWorld(tw.world, pages);
    else engine = new mod.Engine(cv, tw.world, pages, look);
    await engine.load(pages, pause, step);
  } catch (e) {
    engine?.dispose();
    letGo(pages);
    throw new NoContext(String(e));
  }
  // (On the GPU: the decoded pages are let go. After a lost context they're fetched again, the service worker's copies, and put back:
  // `Town3D.refill`, under the loading card.)
  letGo(pages);
  // (`?report`: the GPU meter round the engine's frame, as round the old renderer's, paint-gl.ts.)
  engine.meter = REC?.gpu ?? null;
  step("signs", 0);
  await pause();
  const signs = signDecals(tw);
  if (signs) engine.decals(signs.img, signs.quads);
  step("tables", 0);
  await pause();
  const boards = tableArt();
  engine.decals(boards.img, boards.tops, true);
  const e = engine;
  const tables = new Tables(boards, town, (list) => e.sprites(boards.img, list));
  return new Town3D(engine, tw, pics, town, tables, view, mod.newFigure, mod.newLabel);
}
