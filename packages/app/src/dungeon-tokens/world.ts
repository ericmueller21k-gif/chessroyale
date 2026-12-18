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
import { ART, ART_H, ART_PX, ART_W, PAWN_FOOT, paintArt, paintBang, paintPawn } from "./art.ts";
import { isGoal, onPath, type Place, type Tile } from "./rules.ts";

/** The world's margin round the map (tiles): snow and woods past the map's edge, so the camera never looks off the world. */
export const OX = 7;
export const OY = 6;

/** The elf's sheet (town/sidekicks/elf.png, town/sidekick-sheets.ts `elf`): a minion's stand-in until the minions are drawn. */
const ELF = { url: new URL("../town/sidekicks/elf.png", import.meta.url).href, w: 36, h: 44, foot: [17, 41] as const, top: 10, idle: 12, walk: 6, idleMs: 170, walkMs: 110 };
/** The figures at the town's sizes (town/feel.ts): your pawn's box `youSquares`, a sidekick `sidekickSquares` from its idle's top to its feet. */
const PAWN_SQ = TOWN_FEEL.youSquares;
const ELF_H = (TOWN_FEEL.sidekickSquares * ELF.h) / (ELF.foot[1] - ELF.top);

/** A tile's own random number, 0 to 1, the same every time (where the trees stand). */
const hash = (c: number, r: number): number => (((Math.imul(c + 101, 73856093) ^ Math.imul(r + 37, 19349663)) >>> 0) % 1000) / 1000;

/** How far (in tiles, either way, diagonals one) the nearest path tile is from (c, r), up to `most`. */
function pathNear(p: Place, c: number, r: number, most: number): number {
  for (let k = 1; k <= most; k++)
    for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) if ((Math.abs(dc) === k || Math.abs(dr) === k) && onPath(p, c + dc, r + dr)) return k;
  return most + 1;
}

const sprite = (x: number, y: number, pic: (typeof ART)[keyof typeof ART], cut: boolean): Sprite => ({ x, y, w: pic.w / ART_PX, h: pic.h / ART_PX, ax: 0.5, ay: 1 - 0.5 / pic.h, pic, cut });

/** The map as a world: the ground's kinds (0 snow, 1 the path, 2 the goal) and what stands near the path (nothing farther than 4 tiles). */
export function worldOf(p: Place): WorldData {
  const { map } = p;
  const w = map.w + 2 * OX;
  const d = map.d + 2 * OY;
  const kind = new Uint8Array(w * d);
  const sprites: Sprite[] = [];
  for (let r = -OY; r < map.d + OY; r++)
    for (let c = -OX; c < map.w + OX; c++) {
      const i = (r + OY) * w + (c + OX);
      if (onPath(p, c, r)) {
        kind[i] = isGoal(p, { c, r }) ? 2 : 1;
        continue;
      }
      const near = pathNear(p, c, r, 4);
      if (near > 4) continue;
      const h = hash(c, r);
      const x = c + OX + (hash(r, c) - 0.5) * 0.3;
      const y = r + OY + (h - 0.5) * 0.2;
      // (Beside the path: small things you see over; behind them, the woods.)
      if (near === 1) {
        if (h < 0.3) sprites.push(sprite(x, y, ART.smallPine, true));
        else if (h < 0.38) sprites.push(sprite(x, y, ART.presentRed, false));
        else if (h < 0.46) sprites.push(sprite(x, y, ART.presentGreen, false));
        else if (h < 0.52) sprites.push(sprite(x, y, ART.cane, false));
        else if (h < 0.62) sprites.push(sprite(x, y, ART.snowbank, false));
      } else if (h < (near === 2 ? 0.75 : 0.5)) sprites.push(sprite(x, y, h < 0.15 ? ART.smallPine : ART.pine, true));
    }
  // The big tree past the goal.
  const gx = map.goal.reduce((s, t) => s + t.c, 0) / map.goal.length;
  const gy = Math.max(...map.goal.map((t) => t.r));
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
  /** One slot a minion, in the map's order (`show` false: beaten, not drawn). */
  minions: readonly { x: number; y: number; walking: boolean; bang: boolean; show: boolean }[];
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
  private rim = -1;

  private constructor(
    readonly engine: Engine,
    readonly canvas: HTMLCanvasElement,
    private readonly elf: HTMLImageElement,
    mod: typeof import("../world/engine.ts"),
  ) {
    this.fig = mod.newFigure();
    this.bang = paintBang(1);
    this.bangLabel = Object.assign(mod.newLabel(this.bang), { w: 30, h: 30, ax: 0.5, ay: 1 });
    stepCams(TOWN_FEEL.streetZoomSteps, DUNGEON_TOKENS.zoom, this.cams);
    const day = TOWN_FEEL.skyLooks.day;
    const hex = (c: readonly number[]) => (c[0]! << 16) | (c[1]! << 8) | c[2]!;
    engine.setLight({ sky: day.sky.map(hex), stops: SKY_STOPS, tint: 0xffffff, tintA: 0, glow: 0, fogNear: 12, fogFar: 18, fogWide: 1.2, haze: TOWN_FEEL.hazeNear });
    engine.setSnow(500, 0xf4f8fc, 0);
  }

  /** The engine on `canvas` with the map's world, its page on the GPU and the elf's sheet loaded. Throws if WebGL won't start. */
  static async start(canvas: HTMLCanvasElement, p: Place): Promise<TokenWorld> {
    const mod = await import("../world/engine.ts");
    const elf = new Image();
    elf.src = ELF.url;
    const art = paintArt();
    const pages = [{ img: art, w: ART_W, h: ART_H }];
    const engine = new mod.Engine(canvas, worldOf(p), pages);
    await Promise.all([engine.load(pages), elf.decode().catch(() => undefined)]);
    return new TokenWorld(engine, canvas, elf, mod);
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
    // (The fog at the view's rim, set again only when the rim moves: a new box.)
    if (v.rim !== this.rim) {
      this.rim = v.rim;
      this.engine.setFog((v.rim || 16) * TOWN_FEEL.bandStart, v.rim || 16, v.rimX || 1);
    }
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
    // The minions (the elf's frames: idle, or walking up to you), each with its shadow, and the "!" over one that spotted you.
    const f = this.fig;
    for (const m of sc.minions) {
      if (!m.show) continue;
      const walk = m.walking;
      const n = walk ? ELF.walk : ELF.idle;
      const k = Math.floor(now / (walk ? ELF.walkMs : ELF.idleMs)) % n;
      f.x = m.x + OX;
      f.y = m.y + OY;
      f.z = 0;
      f.w = (ELF_H * ELF.w) / ELF.h;
      f.h = ELF_H;
      f.ax = ELF.foot[0] / ELF.w;
      f.ay = ELF.foot[1] / ELF.h;
      f.img = this.elf;
      const sw = this.elf.naturalWidth || ELF.w * 12;
      const sh = this.elf.naturalHeight || ELF.h * 4;
      f.u0 = (k * ELF.w) / sw;
      f.u1 = ((k + 1) * ELF.w) / sw;
      f.v0 = ((walk ? 1 : 0) * ELF.h) / sh;
      f.v1 = ((walk ? 2 : 1) * ELF.h) / sh;
      e.shadow(f.x, f.y, 0.32, 0.12, 0.25);
      e.figure(f);
      if (m.bang) {
        const l = this.bangLabel;
        l.x = f.x;
        l.y = f.y;
        l.z = ELF_H * 0.92 + 0.06 * Math.sin(now / 90);
        e.label(l);
      }
    }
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
