/**
 * The token dungeon drawn by the town's 3D engine (world/engine.ts; docs/areas/world-engine.md): the map as a world (snow, the path, the
 * goal, trees and presents beside the path only), the town's camera numbers (town/camera.ts `setView`, the street's zoom steps), and
 * each frame your pawn, the minions, the glowing tiles and the sight lines. Only this file and the engine touch WebGL; the screen
 * (DungeonTokens.tsx) hands it what stands where.
 */
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { newView, setHeading, setView, stepCams, type CamPair } from "../town/camera.ts";
import { TOWN_FEEL } from "../town/feel.ts";
import { SKY_STOPS } from "../town/sky.ts";
import { setLens, type LensSet } from "../world/lens.ts";
import type { Engine, FigureDraw, LabelDraw } from "../world/engine.ts";
import type { Sprite, WorldData } from "../world/types.ts";
import { GINGERBREAD_MAN_SHEET, LITTLE_REINDEER_SHEET, LITTLE_SNOWMAN_SHEET } from "../dungeon/holiday/minions/sheets.ts";
import { ART, ART_H, ART_PX, ART_W, PAWN_FOOT, paintArt, paintBang, paintPawn } from "./art.ts";
import { Kind, isGoal, kindAt, type Place, type Tile } from "./rules.ts";

/** The world's margin round the map (tiles): snow and woods past the map's edge, so the camera never looks off the world. */
export const OX = 7;
export const OY = 6;

/**
 * A minion's sprite sheet: rows idle, walk and (a minion's own sheet) spot, a frame a column. The elf's is the town's layout
 * (town/sidekick-sheets.ts); a minion's own is baked from its sprite (scripts/bake-dungeon-minions.ts, the Abominable Snowman's
 * layout). The picture is loaded once as the maze opens; a frame only picks a column and a row of it.
 */
export interface MinionSheet {
  url: string;
  w: number;
  h: number;
  foot: readonly [number, number];
  /** Idle's first drawn row (its head): the sheet is drawn so foot to head is a sidekick's height. */
  top: number;
  /** The picture's size in frames (until it has loaded and says so itself). */
  cols: number;
  rows: number;
  /** Each row's frames' times (ms), and a loop's whole time. Idle and walk loop; spot plays once as it sees you and holds its last frame. */
  idle: readonly number[];
  walk: readonly number[];
  spot: readonly number[] | null;
  idleMs: number;
  walkMs: number;
  /** Drawn facing our right: mirrored when it looks or walks west (a front-on figure never is). */
  right: boolean;
}
/** A baked sheet's numbers (dungeon/holiday/minions/sheets.ts, abominable-snowman-sheet.ts) as the maze reads them. */
interface Baked {
  w: number;
  h: number;
  foot: readonly [number, number];
  top: number;
  ms: { readonly idle: readonly number[]; readonly walk: readonly number[]; readonly spot: readonly number[] };
}
const sum = (ms: readonly number[]) => ms.reduce((a, b) => a + b, 0);
/** A baked minion's sheet (rows idle, walk, spot), its picture at `url`. */
export const bakedSheet = (b: Baked, url: string, right: boolean): MinionSheet => ({
  url,
  w: b.w,
  h: b.h,
  foot: b.foot,
  top: b.top,
  cols: Math.max(b.ms.idle.length, b.ms.walk.length, b.ms.spot.length),
  rows: 3,
  idle: b.ms.idle,
  walk: b.ms.walk,
  spot: b.ms.spot,
  idleMs: sum(b.ms.idle),
  walkMs: sum(b.ms.walk),
  right,
});
/** The elf's sheet (town/sidekicks/elf.png, town/sidekick-sheets.ts `elf`): a minion's whose kind has no sheet of its own here. */
const ELF: MinionSheet = { url: new URL("../town/sidekicks/elf.png", import.meta.url).href, w: 36, h: 44, foot: [17, 41], top: 10, cols: 12, rows: 4, idle: Array<number>(12).fill(170), walk: Array<number>(6).fill(110), spot: null, idleMs: 12 * 170, walkMs: 6 * 110, right: false };
/**
 * Each minion's own sheet by its `sheet` name, its kind's roster id (rules.ts `MinionDef.sheet`). A name not here plays the elf's (the
 * Abominable Snowman's waits for his own work: `bakedSheet(ABOMINABLE_SNOWMAN_SHEET, …)` goes here).
 */
export const MINION_SHEETS: Readonly<Record<string, MinionSheet>> = {
  "gingerbread-man": bakedSheet(GINGERBREAD_MAN_SHEET, new URL("../dungeon/holiday/minions/gingerbread-man.png", import.meta.url).href, false),
  "little-snowman": bakedSheet(LITTLE_SNOWMAN_SHEET, new URL("../dungeon/holiday/minions/little-snowman.png", import.meta.url).href, true),
  "little-reindeer": bakedSheet(LITTLE_REINDEER_SHEET, new URL("../dungeon/holiday/minions/little-reindeer.png", import.meta.url).href, true),
};
/**
 * The frame showing `t` ms into a row of frame times: a loop goes round (`loopMs`, its whole time), anything else holds its last frame.
 * No more than a dozen numbers are read, and nothing is made.
 */
export function frameAt(ms: readonly number[], t: number, loopMs: number): number {
  if (loopMs > 0) t %= loopMs;
  for (let i = 0; i < ms.length; i++) if ((t -= ms[i]!) < 0) return i;
  return ms.length - 1;
}
/** The figures at the town's sizes (town/feel.ts): your pawn's box `youSquares`, a sidekick `sidekickSquares` from its idle's top to its feet. */
const PAWN_SQ = TOWN_FEEL.youSquares;
const heightOf = (s: MinionSheet) => (TOWN_FEEL.sidekickSquares * s.h) / (s.foot[1] - s.top);

/** A tile's own random number, 0 to 1, the same every time (where the trees stand). */
const hash = (c: number, r: number): number => (((Math.imul(c + 101, 73856093) ^ Math.imul(r + 37, 19349663)) >>> 0) % 1000) / 1000;

/** How far (in tiles, either way, diagonals one) the nearest path tile is from (c, r), up to `most`. */
function pathNear(p: Place, c: number, r: number, most: number): number {
  for (let k = 1; k <= most; k++)
    for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) if ((Math.abs(dc) === k || Math.abs(dr) === k) && kindAt(p, c + dc, r + dr) !== Kind.Wall) return k;
  return most + 1;
}

const sprite = (x: number, y: number, pic: (typeof ART)[keyof typeof ART], cut: boolean): Sprite => ({ x, y, w: pic.w / ART_PX, h: pic.h / ART_PX, ax: 0.5, ay: 1 - 0.5 / pic.h, pic, cut });

/**
 * The maze as a world: the ground's kinds (0 snow, 1 the path, 2 the goal, 3 ice), the snowbanks and fences standing on the path, and
 * the woods only within two tiles of a path (Eric on the first stills: no forest nobody sees). The presents are drawn as figures (`draw`),
 * so an opened one goes.
 */
export function worldOf(p: Place): WorldData {
  const w = p.w + 2 * OX;
  const d = p.d + 2 * OY;
  const kind = new Uint8Array(w * d);
  const sprites: Sprite[] = [];
  for (let r = -OY; r < p.d + OY; r++)
    for (let c = -OX; c < p.w + OX; c++) {
      const i = (r + OY) * w + (c + OX);
      const k = kindAt(p, c, r);
      const x = c + OX;
      const y = r + OY;
      if (k !== Kind.Wall) {
        kind[i] = isGoal(p, { c, r }) ? 2 : k === Kind.Ice ? 3 : 1;
        // (A snowbank fills its tile, so it reads as the wall it is.)
        if (k === Kind.Snowbank) sprites.push({ ...sprite(x, y + 0.3, ART.snowbank, false), w: 1.15, h: 0.5 });
        if (k === Kind.Fence) sprites.push(sprite(x, y, ART.fence, false));
        continue;
      }
      const near = pathNear(p, c, r, 2);
      if (near > 2) continue;
      const h = hash(c, r);
      const jx = x + (hash(r, c) - 0.5) * 0.25;
      const jy = y + (h - 0.5) * 0.2;
      if (near === 1) sprites.push(sprite(jx, jy, h < 0.55 ? ART.pine : h < 0.85 ? ART.smallPine : ART.cane, true));
      else if (h < 0.7) sprites.push(sprite(jx, jy, ART.pine, true));
    }
  // The big tree past the goal.
  const gx = p.goal.reduce((s, t) => s + t.c, 0) / Math.max(1, p.goal.length);
  const gy = Math.max(...p.goal.map((t) => t.r));
  sprites.push(sprite(gx + OX, gy + OY + 1.2, ART.bigTree, false));
  return {
    ground: {
      w,
      d,
      kind,
      colors: [
        { light: 0xf1f5fa, dark: 0xe4ebf3, seam: 0.97 },
        { light: 0xc9ad8a, dark: 0xb5976f, seam: 0.9 },
        { light: 0xf3d36b, dark: 0xe2bc4c, seam: 0.9 },
        { light: 0xd4ecf8, dark: 0xbfe0f2, seam: 0.95 },
      ],
      beyond: 0xe4ebf3,
      wrapX: false,
    },
    blocks: [],
    sprites,
    chunk: 8,
    fillColor: 0x808080,
  };
}

/** What stands where this frame (tile coordinates; fractions mid-move). */
export interface Scene {
  you: { x: number; y: number; z: number };
  /** The camera's focus (it follows you). */
  cam: { x: number; y: number };
  glow: readonly Tile[];
  sight: readonly Tile[];
  /** One slot a minion, in the maze's order (`show` false: beaten, not drawn). */
  /**
   * `spot`: ms since it saw you while it still stands there (-1: not now); `left`: it looks or walks west.
   */
  minions: readonly { x: number; y: number; walking: boolean; bang: boolean; show: boolean; spot: number; left: boolean }[];
  /** One slot a present, the golden one last (`show` false: opened). */
  presents: readonly { show: boolean }[];
}

export class TokenWorld {
  private W = 1;
  private H = 1;
  private DPR = 1;
  private readonly view = newView();
  private readonly cams: CamPair = { tall: { ...TOWN_FEEL.streetZoomSteps[0]!.tall }, wide: { ...TOWN_FEEL.streetZoomSteps[0]!.wide } };
  private readonly lensSet: LensSet = { W: 0, H: 0, F: 1, cx: 0, cy: 0, h: 1, back: 0, pitch: 0, heading: 0, x: 0, y: 0, near: 0.5, far: 200, curve: 0, curveX: 0, upright: true };
  private readonly fig: FigureDraw;
  private readonly bangLabel: LabelDraw;
  private bang: HTMLCanvasElement;
  private readonly pawn = paintPawn();
  private readonly pt = { x: 0, y: 0, depth: 0, k: 0 };
  private readonly gp = { x: 0, y: 0 };
  private last = 0;

  private constructor(
    readonly engine: Engine,
    readonly canvas: HTMLCanvasElement,
    private readonly place: Place,
    /** Each minion's sheet and its picture, in the maze's order. */
    private readonly sheets: readonly { s: MinionSheet; img: HTMLImageElement }[],
    private readonly art: HTMLCanvasElement,
    mod: typeof import("../world/engine.ts"),
  ) {
    this.fig = mod.newFigure();
    this.bang = paintBang(1);
    this.bangLabel = Object.assign(mod.newLabel(this.bang), { w: 30, h: 30, ax: 0.5, ay: 1 });
    stepCams(TOWN_FEEL.streetZoomSteps, DUNGEON_TOKENS.zoom, this.cams);
    const day = TOWN_FEEL.skyLooks.day;
    const hex = (c: readonly number[]) => (c[0]! << 16) | (c[1]! << 8) | c[2]!;
    // (The view ends in fog a few tiles from you, whatever the box: the camera is locked close.)
    engine.setLight({ sky: day.sky.map(hex), stops: SKY_STOPS, tint: 0xffffff, tintA: 0, glow: 0, fogNear: DUNGEON_TOKENS.fogNear, fogFar: DUNGEON_TOKENS.fogFar, fogWide: 1, haze: TOWN_FEEL.hazeNear });
    engine.setSnow(500, 0xf4f8fc, 0);
  }

  /** The engine on `canvas` with the map's world, its page on the GPU and each minion's sheet loaded (once: a kind's picture is shared). Throws if WebGL won't start. */
  static async start(canvas: HTMLCanvasElement, p: Place): Promise<TokenWorld> {
    const mod = await import("../world/engine.ts");
    const byUrl = new Map<string, HTMLImageElement>();
    const sheets = p.minions.map((m) => {
      const s = (m.sheet && MINION_SHEETS[m.sheet]) || ELF;
      let img = byUrl.get(s.url);
      if (!img) byUrl.set(s.url, (img = Object.assign(new Image(), { src: s.url })));
      return { s, img };
    });
    const art = paintArt();
    const pages = [{ img: art, w: ART_W, h: ART_H }];
    const engine = new mod.Engine(canvas, worldOf(p), pages);
    await Promise.all([engine.load(pages), ...[...byUrl.values()].map((i) => i.decode().catch(() => undefined))]);
    return new TokenWorld(engine, canvas, p, sheets, art, mod);
  }

  resize(W: number, H: number, DPR: number): void {
    if (DPR !== this.DPR) {
      this.engine.forget(this.bang);
      this.bang = paintBang(DPR);
      this.bangLabel.img = this.bang;
    }
    this.W = W;
    this.H = H;
    this.DPR = DPR;
    this.engine.resize(W, H, DPR);
  }

  /** The camera on (x, y) in tiles: the town's camera numbers at the dungeon's zoom step, facing north. */
  private aim(x: number, y: number): void {
    const v = this.view;
    setView(v, this.W, this.H, 0, 1, 0, 0, this.cams, DUNGEON_TOKENS.zoom);
    setHeading(v, 0);
    const s = this.lensSet;
    s.W = this.W;
    s.H = this.H;
    s.F = v.F;
    s.cx = this.W / 2 + v.ox;
    s.cy = v.cy + v.oy;
    s.h = v.h;
    s.back = v.back;
    s.pitch = v.P.th;
    s.x = x + OX;
    s.y = y + OY;
    s.curve = v.c;
    s.curveX = v.kx;
    setLens(this.engine.lens, s);

    this.engine.skyline = v.hy;
  }

  /** Draws the frame. */
  draw(now: number, sc: Scene): void {
    const e = this.engine;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    this.aim(sc.cam.x, sc.cam.y);
    // (A tree between the camera and you is left out.)
    e.cutSprites = 0.6;
    e.begin();
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    for (const t of sc.sight) e.mark("press", t.c + OX, t.r + OY, 0.47, 0.08, 0xe0483c, 0.3);
    for (const t of sc.glow) e.mark("press", t.c + OX, t.r + OY, 0.45, 0.16, 0xffc93a, 0.6 + 0.3 * pulse);
    // The minions (each its own sheet's frames: idle, seeing you, or walking up to you), each with its shadow, and the "!" over one
    // that spotted you.
    const f = this.fig;
    sc.minions.forEach((m, i) => {
      if (!m.show) return;
      const { s, img } = this.sheets[i]!;
      const walk = m.walking;
      // (Its row and frame: walking, the moment it sees you (a sheet of its own), or idle.)
      const spot = !walk && m.spot >= 0 ? s.spot : null;
      const row = walk ? 1 : spot ? 2 : 0;
      const k = walk ? frameAt(s.walk, now, s.walkMs) : spot ? frameAt(spot, m.spot, 0) : frameAt(s.idle, now, s.idleMs);
      const H = heightOf(s);
      f.x = m.x + OX;
      f.y = m.y + OY;
      f.z = 0;
      f.w = (H * s.w) / s.h;
      f.h = H;
      f.flip = s.right && m.left;
      f.ax = (f.flip ? s.w - s.foot[0] : s.foot[0]) / s.w;
      f.ay = s.foot[1] / s.h;
      f.img = img;
      const sw = img.naturalWidth || s.w * s.cols;
      const sh = img.naturalHeight || s.h * s.rows;
      f.u0 = (k * s.w) / sw;
      f.u1 = ((k + 1) * s.w) / sw;
      f.v0 = (row * s.h) / sh;
      f.v1 = ((row + 1) * s.h) / sh;
      e.shadow(f.x, f.y, 0.32, 0.12, 0.25);
      e.figure(f);
      if (m.bang) {
        const l = this.bangLabel;
        l.x = f.x;
        l.y = f.y;
        l.z = H * 0.92 + 0.06 * Math.sin(now / 90);
        e.label(l);
      }
    });
    f.flip = false;
    // The presents not yet opened (from the art's page, as figures).
    const pr = this.place.presents;
    sc.presents.forEach((q, i) => {
      if (!q.show) return;
      const t = i < pr.length ? pr[i]! : this.place.golden;
      if (!t) return;
      const pic = i < pr.length ? (i % 2 ? ART.presentGreen : ART.presentRed) : ART.presentGold;
      f.x = t.c + OX;
      f.y = t.r + OY;
      f.z = 0;
      f.w = pic.w / ART_PX;
      f.h = pic.h / ART_PX;
      f.ax = 0.5;
      f.ay = 1 - 0.5 / pic.h;
      f.img = this.art;
      f.u0 = pic.x / ART_W;
      f.u1 = (pic.x + pic.w) / ART_W;
      f.v0 = pic.y / ART_H;
      f.v1 = (pic.y + pic.h) / ART_H;
      e.figure(f);
    });
    // Your pawn.
    f.x = sc.you.x + OX;
    f.y = sc.you.y + OY;
    f.z = sc.you.z;
    f.w = f.h = PAWN_SQ;
    f.ax = 0.5;
    f.ay = PAWN_FOOT;
    f.img = this.pawn;
    f.u0 = f.v0 = 0;
    f.u1 = f.v1 = 1;
    e.shadow(f.x, f.y, 0.3, 0.11, 0.3 * (1 - Math.min(0.6, sc.you.z)));
    e.figure(f);
    e.draw(dt);
  }

  /** The tile under a point on the screen (CSS px in the canvas), or null: off the ground. */
  tileAt(sx: number, sy: number): Tile | null {
    if (!this.engine.ground(sx, sy, this.gp)) return null;
    return { c: Math.round(this.gp.x) - OX, r: Math.round(this.gp.y) - OY };
  }
  /** Where tile (c, r)'s middle is on the screen (CSS px), or null: behind the camera. */
  screenOf(c: number, r: number): { x: number; y: number } | null {
    return this.engine.project(c + OX, r + OY, 0, this.pt) ? { x: this.pt.x, y: this.pt.y } : null;
  }

  dispose(): void {
    this.engine.dispose();
  }
}
