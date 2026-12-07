/**
 * The street town's buildings as boxes (Nov 5, code round 3; the art's format: town-kit.ts `TownBox`, town-art-nov5.md "The format
 * the code draws"). Eric (Nov 5, the corner screenshot): "you can clearly see the houses are flat, any way to fix?": every building
 * (the 16 homes, the everyday ones on the rows and behind them, the gardens' sheds and hedges) is a box: its front, its two side
 * walls, a back wall on three homes, its roof faces.
 *
 * This file is the geometry and the frame's plan, no canvas: where each box stands (`STREET_BOXES`), which sides a neighbour at least
 * as tall covers (skipped), each roof face's points, normal and texture frame (`geomOf`), how a face and a wall are lit (the art's
 * formula), and each frame what of a box shows and how (`planBox`: the parts' depths for the drawing order, the faces turned away
 * and the tiny ones left out, far to near, each in one piece or two triangles, the walls' strips). box-draw.ts draws the plan.
 *
 * Squares (c, r) and positions (x, y) as world.ts: x east, y north, a square's middle at whole numbers. A box's own space (the art's):
 * `u` a column of its front picture (px), `t` 0 at the front line to 1 at the back, `h` px up; 37 px a square.
 */
import { TOWN_W, newPt, proj, toCam, wrapF, wrapFX, wrapFY, type View } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { building } from "./buildings.ts";
import { HEDGE, hedgeFront, hedgeTop, shed } from "./dressing.ts";
import { homeBox, type HomeId as ArtHomeId } from "./home-boxes.ts";
import { STREET_LOTS, type StreetLot } from "./street.ts";
import { lookalike } from "./lookalike.ts";
import { wallArt } from "./wall.ts";
import { PORTAL_BOX, ringBox } from "./houses/coliseum-ring.ts";
import { homePx, type Facing } from "./rows.ts";
import { RING_PX, WALL_H } from "./houses/coliseum-shape.ts";
import type { Face, RoofTex, SideArt, TownBox } from "./town-kit.ts";
import { frameKeys, type Character } from "../characters/sprite.ts";
import type { HomeId } from "./world.ts";
import { affine, DARK_SIDE, lightStep, type Step } from "./kit/prims.ts";
import { DARK_SHADE, faceLight, faceStep, geomOf, pxOf, SQ, wallShade, worldNormal, type BoxGeom, type FaceGeom } from "./box-geom.ts";

export { affine };


/** What a box is: a boss's home, an everyday building on a row, a bigger one behind the rows, a garden's shed or a square of hedge. */
/** (The north edge round: a stretch of the Colosseum's ring, and its portal, the Colosseum's own box.) */
export type BoxKind = "home" | "house" | "tall" | "wall" | "ring" | "portal" | "shed" | "hedge";

/** A box standing in the town. */
export interface BoxInst {
  i: number;
  kind: BoxKind;
  /** Its art. */
  box: TownBox;
  /** Which way its front faces: south or north (onto an east-west street), west or east (onto Seam Avenue). */
  facing: Facing;
  /** Its front picture's left edge on its front line (world squares), the way along its front (left to right) and the way back. */
  ox: number;
  oy: number;
  ux: number;
  uy: number;
  bx: number;
  by: number;
  /** Its front line's middle (world): where its front sorts, a home's item stands, and every point is measured from. */
  fx: number;
  fy: number;
  /** A home's id (the game's; the Colosseum's portal: "coliseum"), an everyday building's lot (its index in STREET_LOTS), a prop's index in PROPS (a shed, a hedge). */
  home: HomeId | "coliseum" | null;
  lot: number;
  prop: number;
  /** Its left and right sides, covered by a neighbour at least as tall: drawn only while that neighbour isn't (`fill`, `bareL`). */
  hideL: boolean;
  hideR: boolean;
  /**
   * (Dec 7, closed blocks; Eric: "make the building object something that has like a switch for fillable") A row's touching buildings
   * are one closed block: its outer end walls and its backs always drawn, the walls its buildings share left out while both stand, as
   * no one can see them. With `fill` on (every built structure), a shared wall whose neighbour isn't drawn this frame (left out between
   * the camera and you, hidden by the rows, out of reach) is drawn, so the block stays closed, never a hole into it. Off (a hedge's
   * run, the Colosseum's ring): its sides as the art and `coverSides` have them.
   */
  fill: boolean;
  /** The box covering its left or right side (`coverSides`), or -1. */
  coverL: number;
  coverR: number;
  /** (Each frame, render.ts `planBoxes`) Its covered left or right side drawn this frame: the neighbour covering it isn't. */
  bareL: boolean;
  bareR: boolean;
  /** A tile for every roof face in place of the face's own (a hedge's top: dressing.ts hedgeTop, a run's side by side). */
  tile: Character | null;
  /** A run of hedge: every prop it stands for (the first, `prop`, draws it). */
  props: number[];
  /**
   * (Nov 6) Drawn even where the rows hide it (render.ts's culling): a front of the row back to back behind a home with no side walls (a
   * dome or a slope to the ground: Ginger's igloo, Hollow's peak). Seen past the home's curve from along its street, it fills what would
   * otherwise show sky.
   */
  open?: boolean;
  /** (Dec 6, the render pass) What of its plan never changes, worked out the first time it's planned (`preOf`). */
  pre?: BoxPre;
}

/**
 * (Dec 6, the render pass) A box's points and normals in the world, the same every frame: worked out once (they were worked out again
 * for every box planned, every frame the camera moved: `boxPoint` about 4,000 times a frame), the same numbers as before.
 */
interface BoxPre {
  box: TownBox;
  g: BoxGeom;
  /** Each roof face's corners (x, y, x, y…), its middle, and its normal (east, north). */
  pts: Float64Array[];
  mx: Float64Array;
  my: Float64Array;
  nx: Float64Array;
  ny: Float64Array;
  /** The walls (front, left, right, back), each's foot's two ends (x0, y0, x1, y1) and its normal (x, y), 6 numbers a wall; the roof's middle. */
  walls: Float64Array;
  roofX: number;
  roofY: number;
  /** (Dec 7) The farthest its footprint's corners stand from its front line's middle (squares): a quick test before the exact one. */
  reach: number;
}
/** The walls' feet in a box's own space (u0, t0, u1, t1) and their normals (own frame), as planBox plans them: front, left, right, back. */
function wallFeet(B: TownBox): number[][] {
  const x0 = B.body.x0;
  const x1 = B.body.x1;
  return [
    [0, 0, B.front.w, 0, 0, -1],
    [x0, 1, x0, 0, -1, 0],
    [x1, 0, x1, 1, 1, 0],
    B.back ? [x0, 1, x1, 1, 0, -1] : [x1, 1, x0, 1, 0, 1],
  ];
}
function preOf(b: BoxInst, box: TownBox): BoxPre {
  if (b.pre?.box === box) return b.pre;
  const g = geomOf(box);
  const p = { x: 0, y: 0 };
  const n = { x: 0, y: 0 };
  const F = g.faces.length;
  const pre: BoxPre = { box, g, pts: [], mx: new Float64Array(F), my: new Float64Array(F), nx: new Float64Array(F), ny: new Float64Array(F), walls: new Float64Array(24), roofX: 0, roofY: 0, reach: 0 };
  g.faces.forEach((fg, i) => {
    const a = new Float64Array(fg.n * 2);
    for (let k = 0; k < fg.n; k++) {
      boxPoint(b, box, fg.u[k]!, fg.t[k]!, p);
      a[2 * k] = p.x;
      a[2 * k + 1] = p.y;
    }
    pre.pts.push(a);
    boxPoint(b, box, fg.cu, fg.ct, p);
    pre.mx[i] = p.x;
    pre.my[i] = p.y;
    worldNormal(b, fg.nx, fg.ny, n);
    pre.nx[i] = n.x;
    pre.ny[i] = n.y;
  });
  wallFeet(box).forEach(([u0, t0, u1, t1, nbx, nby], j) => {
    const w = pre.walls;
    boxPoint(b, box, u0!, t0!, p);
    w[j * 6] = p.x;
    w[j * 6 + 1] = p.y;
    boxPoint(b, box, u1!, t1!, p);
    w[j * 6 + 2] = p.x;
    w[j * 6 + 3] = p.y;
    worldNormal(b, nbx!, nby!, n);
    w[j * 6 + 4] = n.x;
    w[j * 6 + 5] = n.y;
  });
  boxPoint(b, box, (box.body.x0 + box.body.x1) / 2, 0.5, p);
  pre.roofX = p.x;
  pre.roofY = p.y;
  for (const k of [0, 2, 18, 20]) pre.reach = Math.max(pre.reach, Math.hypot(pre.walls[k]! - b.fx, pre.walls[k + 1]! - b.fy));
  return (b.pre = pre);
}

/**
 * (Dec 6, the see-through buildings; closed blocks, Dec 7) Whether box `b` is left out whole this frame: it stands between the camera `v`
 * (focused on camX, camY) and you (its footprint, its front's ends and its back's, reaching nearer the camera than `cut`, camera-frame
 * squares ahead of the focus as planBox's, across the line from the camera to you within `half` squares of it either side). Every other
 * box is drawn whole: what of it reaches past the camera's near plane is cut off there, its walls and its roof faces alike (`planBox`).
 */
export function betweenCamAndYou(b: BoxInst, v: View, camX: number, camY: number, cut: number, half: number): boolean {
  const pre = preOf(b, b.box);
  const W = pre.walls;
  const ox = wrapFX(b.fx - camX) - b.fx;
  const oy = wrapFY(b.fy - camY) - b.fy;
  // (Most boxes stand well away from the corridor: its front line's middle and how far its footprint reaches from it tell at once.)
  toCam(v, b.fx + ox, b.fy + oy, cq);
  if (cq.dz - pre.reach >= cut || Math.abs(cq.dx) - pre.reach >= half) return false;
  // (Its footprint's corners in the camera's frame, in order round it: front left, front right, back right, back left.)
  let z0 = Infinity;
  let z1 = -Infinity;
  let x0 = Infinity;
  let x1 = -Infinity;
  const back = b.box.back ? 1 : 0;
  for (let c = 0; c < 4; c++) {
    const k = c < 2 ? 2 * c : c === 2 ? (back ? 20 : 18) : back ? 18 : 20;
    toCam(v, W[k]! + ox, W[k + 1]! + oy, cq);
    FX[c] = cq.dx;
    FZ[c] = cq.dz;
    z0 = Math.min(z0, cq.dz);
    z1 = Math.max(z1, cq.dz);
    x0 = Math.min(x0, cq.dx);
    x1 = Math.max(x1, cq.dx);
  }
  // (Dec 7: the footprint overlaps the corridor from the camera to the cut, `half` either side of the line, as two convex shapes do: no
  // edge of either parts them. Until then any box with its nearest corner past the cut and its width across the line was left out, though
  // the corner past the cut stood well off to the side and the part across the line behind you: a whole building beside you gone.)
  if (z1 <= -v.back || z0 >= cut || x0 >= half || x1 <= -half) return false;
  for (let c = 0; c < 4; c++) {
    const d = c === 3 ? 0 : c + 1;
    const nx = FZ[d]! - FZ[c]!;
    const nz = FX[c]! - FX[d]!;
    // (The footprint's side of this edge, and the corridor's nearest reach across it.)
    let lo = Infinity;
    let hi = -Infinity;
    for (let e = 0; e < 4; e++) {
      const t = nx * FX[e]! + nz * FZ[e]!;
      if (t < lo) lo = t;
      if (t > hi) hi = t;
    }
    let clo = Infinity;
    let chi = -Infinity;
    for (let e = 0; e < 4; e++) {
      const t = nx * (e & 1 ? half : -half) + nz * (e & 2 ? cut : -v.back);
      if (t < clo) clo = t;
      if (t > chi) chi = t;
    }
    if (chi <= lo || clo >= hi) return false;
  }
  return true;
}
const FX = new Float64Array(4);
const FZ = new Float64Array(4);

/**
 * Where a picture `w` px wide stands, centred on (cx, cy) along its front line facing `facing`: its left edge, the way along it (left to
 * right as you face it) and the way back.
 */
function place(facing: Facing, cx: number, cy: number, w: number, px: number) {
  const h = w / px / 2;
  if (facing === "S") return { ox: cx - h, oy: cy, ux: 1, uy: 0, bx: 0, by: 1 };
  if (facing === "N") return { ox: cx + h, oy: cy, ux: -1, uy: 0, bx: 0, by: -1 };
  if (facing === "W") return { ox: cx, oy: cy + h, ux: 0, uy: -1, bx: 1, by: 0 };
  return { ox: cx, oy: cy - h, ux: 0, uy: 1, bx: -1, by: 0 };
}

export { pxOf };
/** The street town's buildings' pixels a square (drawn TOWN_FEEL.streetBuildScale bigger than the art's 37). */
export const BUILD_PX = SQ / TOWN_FEEL.streetBuildScale;
/** An art drawn bigger (its own copy, so the art's caches stay the art's). */
const bigger = new WeakMap<TownBox, TownBox>();
function big(box: TownBox, px = BUILD_PX): TownBox {
  if (box.px === px) return box;
  let b = bigger.get(box);
  if (!b || b.px !== px) bigger.set(box, (b = { ...box, px }));
  return b;
}
/** A home's back seen from behind (round 4): its own side wall's picture across its body (a home with a `back` keeps that). */
const rears = new WeakMap<TownBox, TownBox>();
function withRear(box: TownBox): TownBox {
  if (box.back || box.rear || !(box.left ?? box.right)) return box;
  let b = rears.get(box);
  if (!b) rears.set(box, (b = { ...box, rear: box.left ?? box.right! }));
  return b;
}
/**
 * (The test plan, phase 4's job D: plan.ts `doublePlan`.) A picture, and a box, of copy `copy` of the plan: the same art under that
 * copy's own name (`<id>@<copy + 1>`), so its pictures are its own (their names, their caches, their place in the build's files), one
 * object a copy. Copy 0, the plan's own, is the art itself.
 */
const twinChs = new WeakMap<Character, Character[]>();
export function twinCh(ch: Character, copy = 0): Character {
  if (!copy) return ch;
  let all = twinChs.get(ch);
  if (!all) twinChs.set(ch, (all = []));
  return (all[copy] ??= { ...ch, id: `${ch.id}@${copy + 1}` });
}
const twinSides = new WeakMap<SideArt, SideArt[]>();
const twinSide = <S extends SideArt | null | undefined>(s: S, copy: number): S => {
  if (!s) return s;
  let all = twinSides.get(s);
  if (!all) twinSides.set(s, (all = []));
  return (all[copy] ??= { ...s, ch: twinCh(s.ch, copy) }) as S;
};
const twinBoxes = new WeakMap<TownBox, TownBox[]>();
export function twinBox(box: TownBox, copy = 0): TownBox {
  if (!copy) return box;
  let all = twinBoxes.get(box);
  if (!all) twinBoxes.set(box, (all = []));
  return (all[copy] ??= { ...box, id: `${box.id}@${copy + 1}`, front: twinCh(box.front, copy), left: twinSide(box.left, copy), right: twinSide(box.right, copy), ...(box.back ? { back: twinSide(box.back, copy) } : {}), ...(box.rear ? { rear: twinSide(box.rear, copy) } : {}) });
}
/** A lot's building as a box: a home's, an everyday design's, or a row's look-alike (round 4), drawn the street town's bigger size. */
export function lotArt(l: StreetLot): TownBox {
  return twinBox(lotBox(l), l.copy);
}
function lotBox(l: StreetLot): TownBox {
  // (A home: drawn bigger again where the street town asks, round 6: rows.ts homePx.)
  if (l.kind === "home" || l.twin) return big(withRear(homeBox(l.id as ArtHomeId)), homePx(l.id as ArtHomeId));
  if (l.look) return big(lookalike(l.look));
  if (l.wall) return wallArt(l.wall);
  if (l.ring !== undefined) return ringBox(l.ring);
  if (l.kind === "portal") return PORTAL_BOX;
  return big(building(l.id as never, l.w, l.v));
}

/** Pictures side by side, in one picture (a run of hedge's squares): each one's parts, moved along. */
function sideBySide(id: string, chs: Character[]): Character {
  const parts: Record<string, Character["parts"][string]> = {};
  const layers: { part: string; x: number; y: number }[] = [];
  chs.forEach((ch, k) => {
    for (const l of ch.anims.idle!.frames[0]!.layers) {
      parts[`s${k}${l.part}`] = ch.parts[l.part]!;
      layers.push({ part: `s${k}${l.part}`, x: l.x + k * SQ, y: l.y });
    }
  });
  const h = chs[0]!;
  return { ...h, id, name: id, w: SQ * chs.length, parts, anims: { idle: { frames: [{ layers, ms: 1000 }], loop: true } } };
}
/**
 * A run of hedge (its squares' flowers `vs`, in order along its front) as one box: its front (a plane facing the street) and its top
 * (one face, its squares' own tiles side by side). A run is drawn in two pieces, not two a square (Nov 5, round 3: a frame's cost).
 */
const hedgeBoxes = new Map<string, { box: TownBox; tile: Character }>();
function hedgeRun(vs: number[]): { box: TownBox; tile: Character } {
  const key = vs.join("");
  let r = hedgeBoxes.get(key);
  if (!r) {
    const W = SQ * vs.length;
    const front = sideBySide(`hedge-${key}`, vs.map((v) => hedgeFront(v)));
    const tile = sideBySide(`hedge-top-${key}`, vs.map((v) => hedgeTop(v)));
    const box: TownBox = {
      id: `hedge-${key}`, front, lights: [], lot: { w: vs.length, d: 1 }, inset: 0, depth: HEDGE.deep, body: { x0: 0, x1: W }, left: null, right: null,
      roof: [{ pts: [[0, 0, HEDGE.tall], [W, 0, HEDGE.tall], [W, 1, HEDGE.tall], [0, 1, HEDGE.tall]], tex: "hedge", rows: "u", soft: true }],
      roofPal: tile.palette, taper: 1,
    };
    hedgeBoxes.set(key, (r = { box, tile }));
  }
  return r;
}
/** The longest run of hedge drawn as one (squares): longer ones split, so each sorts near its own depth. */
const HEDGE_RUN = 5;

/** A box's sides before `coverSides`: none covered. */
const SIDES = { hideL: false, hideR: false, coverL: -1, coverR: -1, bareL: false, bareR: false } as const;

/** The game's id for the art's home id ("blitz" is Dash's). */
const gameHome = (id: string): HomeId => (id === "blitz" ? "dash" : id) as HomeId;

/**
 * Every box in the street town: the lots (homes and everyday buildings, as the plan has them), then the sheds and the hedges among
 * `props` (world.ts PROPS, by index). Their sides a neighbour covers are marked.
 */
export function streetBoxes(props: readonly { kind: string; x: number; y: number; v: number; copy?: number }[]): BoxInst[] {
  const out: BoxInst[] = [];
  const add = (kind: BoxKind, box: TownBox, facing: Facing, cx: number, cy: number, extra: Partial<BoxInst>) => {
    const p = place(facing, cx, cy, box.front.w, pxOf(box));
    out.push({ i: out.length, kind, box, facing, ...p, fx: 0, fy: 0, home: null, lot: -1, prop: -1, ...SIDES, fill: kind !== "hedge" && kind !== "ring", tile: null, props: [], ...extra });
  };
  STREET_LOTS.forEach((l, lot) => {
    const box = lotArt(l);
    // (Its front line: the lot's front edge plus the box's inset; its picture centered on the lot. A row's look-alike: where the row put it.
    // A stretch of the Colosseum's ring: facing out from the oval, its front's middle where the ring has it.)
    if (l.dir && l.at) {
      const h = box.front.w / pxOf(box) / 2;
      out.push({ i: out.length, kind: l.kind, box, facing: l.facing, ox: l.at.x - l.dir.ux * h, oy: l.at.y - l.dir.uy * h, ux: l.dir.ux, uy: l.dir.uy, bx: -l.dir.uy, by: l.dir.ux, fx: 0, fy: 0, home: null, lot, prop: -1, ...SIDES, fill: l.kind !== "ring", tile: null, props: [] });
    } else if (l.kind === "portal" && l.at) add(l.kind, box, "S", l.at.x, l.at.y, { lot, home: l.copy ? null : "coliseum" });
    else if (l.at) add(l.kind, box, l.facing, l.at.x, l.at.y, { lot, home: null });
    else if (l.facing === "S") add(l.kind, box, "S", l.c0 + l.w / 2 - 0.5 + (l.shift ?? 0), l.r0 - 0.5 + box.inset, { lot, home: l.kind === "home" ? gameHome(l.id) : null });
    else add(l.kind, box, "W", l.c0 - 0.5 + box.inset, l.r0 + l.w / 2 - 0.5, { lot, home: null });
  });
  props.forEach((pr, prop) => {
    if (pr.kind === "shed") {
      const b = twinBox(shed(pr.v), pr.copy);
      add("shed", b, "S", pr.x, pr.y - 0.4, { prop });
    }
  });
  // The hedges, in runs along their lines (a hedge's x, y is the back of its top; one running east to west faces the street south of
  // it, one along Seam Avenue, north to south (a half square's x), faces west): squares side by side, up to HEDGE_RUN a run.
  const hedges = props.map((pr, i) => ({ pr, i })).filter((h) => h.pr.kind === "hedge");
  const ew = hedges.filter((h) => h.pr.x === Math.round(h.pr.x)).sort((a, b) => a.pr.y - b.pr.y || a.pr.x - b.pr.x);
  const ns = hedges.filter((h) => h.pr.x !== Math.round(h.pr.x)).sort((a, b) => a.pr.x - b.pr.x || b.pr.y - a.pr.y);
  const runs = (list: typeof hedges, next: (a: (typeof hedges)[number]["pr"], b: (typeof hedges)[number]["pr"]) => boolean) => {
    const out2: (typeof hedges)[] = [];
    for (const h of list) {
      const last = out2[out2.length - 1];
      if (last && last.length < HEDGE_RUN && (last[0]!.pr.copy ?? 0) === (h.pr.copy ?? 0) && next(last[last.length - 1]!.pr, h.pr)) last.push(h);
      else out2.push([h]);
    }
    return out2;
  };
  for (const run of runs(ew, (a, b) => a.y === b.y && b.x === a.x + 1)) {
    const { box, tile } = hedgeRun(run.map((h) => h.pr.v));
    const a = run[0]!.pr;
    const z = run[run.length - 1]!.pr;
    add("hedge", twinBox(box, a.copy), "S", (a.x + z.x) / 2, a.y - HEDGE.deep, { prop: run[0]!.i, props: run.map((h) => h.i), tile: twinCh(tile, a.copy) });
  }
  for (const run of runs(ns, (a, b) => a.x === b.x && b.y === a.y - 1)) {
    const { box, tile } = hedgeRun(run.map((h) => h.pr.v));
    const a = run[0]!.pr;
    const z = run[run.length - 1]!.pr;
    add("hedge", twinBox(box, a.copy), "W", a.x - HEDGE.deep, (a.y + z.y) / 2, { prop: run[0]!.i, props: run.map((h) => h.i), tile: twinCh(tile, a.copy) });
  }
  for (const b of out) {
    // (W-facing: the front's middle is the line's middle too.)
    b.fx = b.ox + (b.ux * b.box.front.w) / pxOf(b.box) / 2;
    b.fy = b.oy + (b.uy * b.box.front.w) / pxOf(b.box) / 2;
  }
  coverSides(out);
  openBehind(out);
  return out;
}

/** Marks the fronts standing back to back behind a home with no side walls (BoxInst.open). */
function openBehind(boxes: BoxInst[]): void {
  const a = { x: 0, y: 0 };
  // (Its front's span east-west, measured from the home's front's middle the short way round the wrap.)
  const span = (o: BoxInst, from: number): [number, number] => {
    boxPoint(o, o.box, 0, 0, a);
    const s0 = wrapF(a.x - from);
    boxPoint(o, o.box, o.box.front.w, 0, a);
    const s1 = wrapF(a.x - from);
    return [Math.min(s0, s1), Math.max(s0, s1)];
  };
  for (const h of boxes) {
    if (h.kind !== "home" || h.box.left || h.box.right || h.facing !== "S") continue;
    const [h0, h1] = span(h, h.fx);
    for (const b of boxes) {
      // (Facing the other way, its front line within the home's block behind it, along the same stretch.)
      if (b.kind !== "house" || b.facing !== "N" || b.fy <= h.fy || b.fy - h.fy > 3.5 || Math.abs(wrapF(b.fx - h.fx)) > 8) continue;
      const [b0, b1] = span(b, h.fx);
      if (Math.min(b1, h1 + 1) > Math.max(b0, h0 - 1)) b.open = true;
    }
  }
}

/** World point of a box's own (u, t): into `out` (squares, not wrapped). */
export function boxPoint(b: BoxInst, box: TownBox, u: number, t: number, out: { x: number; y: number }): void {
  const cxp = (box.body.x0 + box.body.x1) / 2;
  const lx = cxp + (u - cxp) * (1 - t * (1 - box.taper));
  const px = pxOf(box);
  const ly = t * box.depth * px;
  out.x = b.ox + (b.ux * lx + b.bx * ly) / px;
  out.y = b.oy + (b.uy * lx + b.by * ly) / px;
}

/** A side's eave (px): its picture's height less the ink row. */
const eaveOf = (s: SideArt | null): number => (s ? s.ch.h - 1 : 0);

/**
 * Skips each side a neighbour at least as tall covers (the art: "a side tucked against a neighbour at least as tall is covered by that
 * neighbour's front. Better still, skip it: the plan knows the neighbours"): a box facing the same way, whose facing wall stands within
 * a third of a square of it, runs from no further back at the front to no nearer at the back, and is at least as tall.
 */
export function coverSides(boxes: BoxInst[]): void {
  const a = { x: 0, y: 0 };
  const b = { x: 0, y: 0 };
  // A side's line: where along the front (squares, along u) it stands, and its front and back (squares, along the way back).
  const line = (o: BoxInst, right: boolean) => {
    const B = o.box;
    const u = right ? B.body.x1 : B.body.x0;
    boxPoint(o, B, u, 0, a);
    boxPoint(o, B, u, 1, b);
    // Along the front and back, measured on the world's axes for its facing.
    const along = (p: { x: number; y: number }) => p.x * o.ux + p.y * o.uy;
    const back = (p: { x: number; y: number }) => p.x * o.bx + p.y * o.by;
    return { at: along(a), front: back(a), back: back(b), tall: eaveOf(right ? B.right : B.left) };
  };
  for (const o of boxes) {
    if (o.kind === "hedge") continue;
    for (const right of [false, true]) {
      const side = right ? o.box.right : o.box.left;
      if (!side) continue;
      const me = line(o, right);
      for (const n of boxes) {
        if (n === o || n.kind === "hedge" || n.facing !== o.facing) continue;
        const theirs = right ? n.box.left : n.box.right;
        if (!theirs) continue;
        const them = line(n, !right);
        // (The same street line: their backs' axes agree; the neighbour on the side this wall faces, within a third of a square.)
        const gap = right ? wrapF(them.at - me.at) : wrapF(me.at - them.at);
        // (Round 4's rows overlap a neighbour by a pixel or two each (rows.ts ROW_OVERLAP_PX): up to a tenth of a square under it.)
        if (gap < -0.1 || gap > 0.34) continue;
        if (Math.abs(wrapF(them.front - me.front)) > 1.5) continue;
        if (wrapF(them.front - me.front) > 0.05 || wrapF(them.back - me.back) < -0.05 || them.tall < me.tall) continue;
        if (right) {
          o.hideR = true;
          o.coverR = n.i;
        } else {
          o.hideL = true;
          o.coverL = n.i;
        }
      }
    }
  }
}

// ---- The roof faces' geometry and the light: box-geom.ts (Nov 23: on their own, so the paint workers load them without the town's art).
export { DARK_SHADE, faceLight, faceStep, geomOf, wallShade, worldNormal, type BoxGeom, type FaceGeom } from "./box-geom.ts";

// ---- The frame's plan.

/** A wall this frame: its foot's two ends on screen (x, y, k at its picture's left and right edges), its depth, strips, shade. */
export interface WallPlan {
  on: boolean;
  x0: number;
  y0: number;
  k0: number;
  x1: number;
  y1: number;
  k1: number;
  /** The camera-frame offset of its middle (across, ahead): its place in the drawing order, its fade. */
  dx: number;
  dz: number;
  strips: number;
  shade: number;
  /** Its light: the base, or one ramp step darker (a side turned right, `DARK_SHADE`). */
  step: Step;
  /** The part of its picture drawn (0..1 along it): all of it, or (a wall running past the camera, the chase camera's rows) only what's in front of it. */
  s0: number;
  s1: number;
}
/** A roof face this frame: on screen (its corners' x, y), its depth, in one piece or in triangles. */
export interface FacePlan {
  on: boolean;
  x: Float64Array;
  y: Float64Array;
  dz: number;
  whole: boolean;
  /**
   * (Dec 7, closed blocks) A face reaching past the camera's near plane: its part in front of it, `cn` corners (0: none, the face is
   * whole), each on screen (`cx`, `cy`) and in its texture (`cu`, `cv`), drawn as a fan of triangles from its first. Until then the face
   * was left out whole, a building beside the camera losing its roof.
   */
  cn: number;
  cx: Float64Array;
  cy: Float64Array;
  cu: Float64Array;
  cv: Float64Array;
}
export interface BoxPlan {
  /** Anything of it drawn this frame. */
  on: boolean;
  front: WallPlan;
  left: WallPlan;
  right: WallPlan;
  back: WallPlan;
  faces: FacePlan[];
  /** The faces drawn, far to near (indices into faces), and how many. */
  order: Int16Array;
  nOrder: number;
  /** The roof's place in the drawing order (its middle, a hair nearer than the sides so it's drawn over them), its middle's offset. */
  roofDx: number;
  roofDz: number;
  /** How the roof's faces are lit (the camera's heading turns the light), and each wall's shade, this frame. */
  light: Float64Array;
  /** The box's highest point on screen (its roof's, or its front's top) and its eave's (where a home's name may drop to); its box. */
  topY: number;
  eaveY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
const newWall = (): WallPlan => ({ on: false, x0: 0, y0: 0, k0: 0, x1: 0, y1: 0, k1: 0, dx: 0, dz: 0, strips: 1, shade: 0, step: 0, s0: 0, s1: 1 });
/** A wall is cut this far (squares) in front of the camera: what's nearer (or behind it) isn't drawn. */
const NEAR = 0.6;
export function newPlan(box: TownBox): BoxPlan {
  const n = Math.max(geomOf(box).faces.length, 1);
  return {
    on: false, front: newWall(), left: newWall(), right: newWall(), back: newWall(),
    faces: Array.from({ length: n }, () => ({ on: false, x: new Float64Array(4), y: new Float64Array(4), dz: 0, whole: false, cn: 0, cx: new Float64Array(6), cy: new Float64Array(6), cu: new Float64Array(6), cv: new Float64Array(6) })),
    order: new Int16Array(n), nOrder: 0, roofDx: 0, roofDz: 0, light: new Float64Array(n),
    topY: 0, eaveY: 0, minX: 0, maxX: 0, minY: 0, maxY: 0,
  };
}

// (Points made by `newPt`, not literals: camera.ts `Pt`, Dec 6.)
const pa = newPt();
const pb = newPt();
const cq = { dx: 0, dz: 0 };
const fdz = new Float64Array(64);
// (The box being planned: module state, so planning a frame allocates nothing.)
let P: BoxPlan;
let BI: BoxInst;
let BX: TownBox;
let PRE: BoxPre;
let V: View;
// (The box being planned's offsets and near cut: 0, 1 and 2. In a typed array, not module `let`s, Nov 27: a module variable holding a
// fraction is a new boxed number each time it's set, three a box a frame, a few hundred boxes: much of walking's garbage.)
const OFF = new Float64Array(3);
/** A world point of the box being planned into the camera's frame (`cq`). */
const atCam = (x: number, y: number) => toCam(V, x + OFF[0]!, y + OFF[1]!, cq);
function grow(x: number, y: number): void {
  if (x < P.minX) P.minX = x;
  if (x > P.maxX) P.maxX = x;
  if (y < P.minY) P.minY = y;
  if (y > P.maxY) P.maxY = y;
}
/** A wall of the box being planned: wall `j` of its `BoxPre` (its foot's ends in the world and its normal), its picture `ch`. */
function planWall(w: WallPlan, ch: Character | null, j: number, extraShade: number): void {
  w.on = false;
  if (!ch) return;
  const v = V;
  const W = PRE.walls;
  atCam(W[j * 6]!, W[j * 6 + 1]!);
  const ax = cq.dx;
  const az = cq.dz;
  atCam(W[j * 6 + 2]!, W[j * 6 + 3]!);
  w.dx = (ax + cq.dx) / 2;
  w.dz = (az + cq.dz) / 2;
  if (Math.max(az, cq.dz) < OFF[2]!) return;
  // (A wall running past the camera, a row's beside you: only its part in front of the camera, cut where it passes the near plane.)
  let bx = cq.dx;
  let bz = cq.dz;
  let ax2 = ax;
  let az2 = az;
  // (Cut at the near plane: `nearOf`, the Colosseum's nearer.)
  const zn = nearOf(v);
  w.s0 = 0;
  w.s1 = 1;
  if (az2 < zn && bz < zn) return;
  if (az2 < zn) {
    const s = (zn - az) / (bz - az);
    w.s0 = s;
    ax2 = ax + (bx - ax) * s;
    az2 = zn;
  } else if (bz < zn) {
    const s = (zn - az) / (bz - az);
    w.s1 = s;
    bx = ax + (bx - ax) * s;
    bz = zn;
  }
  if (!proj(v, ax2, az2, 0, pa) || !proj(v, bx, bz, 0, pb)) return;
  // Seen from the front only: its picture runs left to right on screen.
  if (pb.x - pa.x < 0.5) return;
  // (A bigger box's picture: its k scaled, so a picture pixel is k / 37 screen pixels wherever a wall is drawn.)
  const kk = SQ / pxOf(BX);
  pa.k *= kk;
  pb.k *= kk;
  const h0 = (ch.h * pa.k) / SQ;
  const h1 = (ch.h * pb.k) / SQ;
  if (pa.x > v.W + 2 || pb.x < -2 || Math.min(pa.y - h0, pb.y - h1) > v.H || Math.max(pa.y, pb.y) < 0) return;
  w.x0 = pa.x;
  w.y0 = pa.y;
  w.k0 = pa.k;
  w.x1 = pb.x;
  w.y1 = pb.y;
  w.k1 = pb.k;
  // Strips: each a step in its top of about `boxStripFine` px at most, and at least 2 px wide.
  const f = TOWN_FEEL;
  const dh = Math.abs(h1 - h0);
  w.strips = dh < 0.75 ? 1 : Math.max(1, Math.min(f.boxStripsFine, Math.ceil(dh / f.boxStripFine), Math.ceil((pb.x - pa.x) / 2)));
  w.shade = Math.min(0.6, wallShade(W[j * 6 + 4]!, W[j * 6 + 5]!, v.hc, v.hs) + extraShade);
  w.step = w.shade >= DARK_SHADE ? -1 : 0;
  w.on = true;
  P.on = true;
  grow(pa.x, pa.y);
  grow(pb.x, pb.y);
  grow(pa.x, pa.y - h0);
  grow(pb.x, pb.y - h1);
}

/**
 * The near plane (camera-frame squares ahead of the focus) the box being planned is cut at: `NEAR` in front of the camera; the
 * Colosseum's ring and portal (the north edge round) nearer, as near as the projection holds (a hair over 0.5 deep at the ground), so a
 * stretch you stand beside on the plaza, looking along it, runs on to the box's edge: no gap into the ring.
 */
function nearOf(v: View): number {
  const solid = BI.kind === "ring" || BI.kind === "portal";
  return (solid ? Math.max(0.05, (0.56 - v.h * v.sn) / v.cs) : NEAR) - v.back;
}
// (A face's corners in the camera's frame, and its part in front of the near plane: across, ahead, up (px), its texture's point.)
const CDX = new Float64Array(8);
const CDZ = new Float64Array(8);
const QDX = new Float64Array(8);
const QDZ = new Float64Array(8);
const QH = new Float64Array(8);
/**
 * (Dec 7, closed blocks) Face `fg`'s part in front of the near plane `zn` (its corners' camera-frame offsets in CDX, CDZ): its corners
 * into QDX, QDZ, QH and the plan's face's `cu`, `cv` (texture), in order round it; how many (0, or 3 to n + 1). Every quantity is linear
 * along an edge (the face is flat in the world, its texture laid flat on it), so a corner where an edge meets the plane is the edge's
 * ends mixed by the same share. Allocates nothing.
 */
function clipFace(fg: FaceGeom, zn: number): number {
  const fp = P.faces[CLIP_I]!;
  let m = 0;
  const n = fg.n;
  for (let k = 0; k < n; k++) {
    const j = k + 1 === n ? 0 : k + 1;
    const ak = CDZ[k]! >= zn;
    const aj = CDZ[j]! >= zn;
    if (ak) {
      QDX[m] = CDX[k]!;
      QDZ[m] = CDZ[k]!;
      QH[m] = fg.h[k]!;
      fp.cu[m] = fg.tx[k]!;
      fp.cv[m] = fg.ty[k]!;
      m++;
    }
    if (ak !== aj) {
      const s = (zn - CDZ[k]!) / (CDZ[j]! - CDZ[k]!);
      QDX[m] = CDX[k]! + (CDX[j]! - CDX[k]!) * s;
      QDZ[m] = zn;
      QH[m] = fg.h[k]! + (fg.h[j]! - fg.h[k]!) * s;
      fp.cu[m] = fg.tx[k]! + (fg.tx[j]! - fg.tx[k]!) * s;
      fp.cv[m] = fg.ty[k]! + (fg.ty[j]! - fg.ty[k]!) * s;
      m++;
    }
  }
  return m;
}
let CLIP_I = 0;

/**
 * What of box `b` (its art `box`) shows this frame from the camera `v` focused on (camX, camY), and how, into `p`: walls in fine strips
 * (WebGL, where a strip costs a few vertices). `cut`: nothing nearer than this (camera-frame squares ahead) is drawn (the near side:
 * nothing between the camera and you). Allocates nothing.
 */
export function planBox(p: BoxPlan, b: BoxInst, box: TownBox, v: View, camX: number, camY: number, cut: number): void {
  const pre = preOf(b, box);
  const g = pre.g;
  P = p;
  BI = b;
  BX = box;
  PRE = pre;
  V = v;
  OFF[2] = cut;
  // Every point from the camera, the nearest way round the wrap from the box's front line's middle.
  OFF[0] = wrapFX(b.fx - camX) - b.fx;
  OFF[1] = wrapFY(b.fy - camY) - b.fy;
  p.on = false;
  p.minX = p.minY = Infinity;
  p.maxX = p.maxY = -Infinity;
  p.topY = Infinity;
  p.eaveY = Infinity;
  const B = box;
  // The front (its whole picture, fences and signs too), the sides from the body's edges, the back (`wallFeet`).
  planWall(p.front, B.front, 0, 0);
  planWall(p.left, b.hideL && !b.bareL ? null : (B.left?.ch ?? null), 1, 0);
  planWall(p.right, b.hideR && !b.bareR ? null : (B.right?.ch ?? null), 2, 0);
  if (B.back) planWall(p.back, B.back.ch, 3, 0.18);
  else planWall(p.back, B.rear?.ch ?? null, 3, 0.1);
  // The roof's place in the order: its middle, a hair nearer than the sides' (drawn over them).
  atCam(pre.roofX, pre.roofY);
  p.roofDx = cq.dx;
  p.roofDz = cq.dz - 0.001;
  let nOrd = 0;
  const faces = g.faces;
  const f = TOWN_FEEL;
  // (A stretch of the Colosseum's ring with the camera lower than its rim: its rim, seats and podium are hidden behind its outer wall, so
  // they're left out rather than drawn and covered.)
  const bowl = BI.kind !== "ring" || v.h > WALL_H / RING_PX;
  const bpx = pxOf(box);
  const zn = nearOf(v);
  for (let i = 0; i < faces.length; i++) {
    const fg = faces[i]!;
    const fp = p.faces[i]!;
    fp.on = false;
    if (!bowl) continue;
    // Turned away from the camera (its outward normal; the camera stands `back` behind its focus, `h` up)?
    const nwx = pre.nx[i]!;
    const nwy = pre.ny[i]!;
    const ncx = nwx * v.hc - nwy * v.hs;
    const ncz = nwx * v.hs + nwy * v.hc;
    const pts = pre.pts[i]!;
    atCam(pts[0]!, pts[1]!);
    if (-cq.dx * ncx + (-v.back - cq.dz) * ncz + (v.h - fg.h[0]! / bpx) * fg.nz <= 0) continue;
    // Its corners on screen (a point h px up drawn h k / 37 over its foot), its nearest depth.
    let ok = true;
    let x0s = Infinity;
    let x1s = -Infinity;
    let y0s = Infinity;
    let y1s = -Infinity;
    let dzMin = Infinity;
    // (Dec 7, closed blocks: a face reaching past the near plane, `zn` as the walls', is cut there and its part in front drawn.)
    let behind = 0;
    for (let k = 0; k < fg.n; k++) {
      atCam(pts[2 * k]!, pts[2 * k + 1]!);
      CDX[k] = cq.dx;
      CDZ[k] = cq.dz;
      if (cq.dz < zn) behind++;
    }
    fp.cn = 0;
    if (behind === fg.n) continue;
    if (behind) {
      CLIP_I = i;
      const m = clipFace(fg, zn);
      for (let k = 0; k < m; k++) {
        if (!proj(v, QDX[k]!, QDZ[k]!, 0, pa)) {
          ok = false;
          break;
        }
        if (QDZ[k]! < dzMin) dzMin = QDZ[k]!;
        const x = pa.x;
        const y = pa.y - (QH[k]! * pa.k) / bpx;
        fp.cx[k] = x;
        fp.cy[k] = y;
        if (x < x0s) x0s = x;
        if (x > x1s) x1s = x;
        if (y < y0s) y0s = y;
        if (y > y1s) y1s = y;
      }
      fp.cn = ok ? m : 0;
    } else {
      for (let k = 0; k < fg.n; k++) {
        if (!proj(v, CDX[k]!, CDZ[k]!, 0, pa)) {
          ok = false;
          break;
        }
        if (CDZ[k]! < dzMin) dzMin = CDZ[k]!;
        const x = pa.x;
        const y = pa.y - (fg.h[k]! * pa.k) / bpx;
        fp.x[k] = x;
        fp.y[k] = y;
        if (x < x0s) x0s = x;
        if (x > x1s) x1s = x;
        if (y < y0s) y0s = y;
        if (y > y1s) y1s = y;
      }
    }
    if (!ok || fp.cn === 2 || dzMin < cut) {
      fp.cn = 0;
      continue;
    }
    if (x1s < 0 || x0s > v.W || y1s < 0 || y0s > v.H) continue;
    // Tiny on screen (a tank's leg from afar): left out.
    if (Math.min(x1s - x0s, y1s - y0s) < f.boxTinyPx && Math.max(x1s - x0s, y1s - y0s) < 4 * f.boxTinyPx) continue;
    atCam(pre.mx[i]!, pre.my[i]!);
    fp.dz = cq.dz;
    // In one piece when the affine through its first, second and last corners puts a quad's third within a pixel of where it is.
    // (A hedge's top is thin: always one piece. So is any face that isn't four-cornered: the two halves, box-draw.ts `halves`, are a
    // quad's, and a fifth corner's part would be drawn through the wrong half's affine.)
    fp.whole = fp.cn === 0 && (fg.n !== 4 || b.kind === "hedge" || wholeFits(fg, fp) < f.boxWholePxFine);
    fp.on = true;
    p.light[i] = faceLight(nwx, nwy, fg.nz, v.hc, v.hs);
    fdz[nOrd] = fp.dz;
    p.order[nOrd++] = i;
    grow(x0s, y0s);
    grow(x1s, y1s);
    if (y0s < p.topY) p.topY = y0s;
  }
  // Far to near (a few faces: insertion).
  for (let a = 1; a < nOrd; a++) {
    const o = p.order[a]!;
    const d = fdz[a]!;
    let j = a - 1;
    while (j >= 0 && fdz[j]! < d) {
      p.order[j + 1] = p.order[j]!;
      fdz[j + 1] = fdz[j]!;
      j--;
    }
    p.order[j + 1] = o;
    fdz[j + 1] = d;
  }
  p.nOrder = nOrd;
  if (nOrd) p.on = true;
  // Its top and its eave on screen, over its front line's middle: the front's solid top (or the roof's, higher), its eave.
  if (p.front.on) {
    const k = (p.front.k0 + p.front.k1) / 2 / SQ;
    const fy = (p.front.y0 + p.front.y1) / 2;
    p.topY = Math.min(p.topY, fy - solidTop(B) * k);
    const eave = Math.max(eaveOf(B.left), eaveOf(B.right)) || minFrontRoof(g);
    p.eaveY = fy - Math.min(eave, solidTop(B)) * k;
  }
}

/**
 * How tall a box's front stands (px over its foot), not counting thin things over it (a chimney's smoke, a flag): its first row from the
 * top whose drawn pixels span a fifth of its body (first frame). Worked out once a picture.
 */
const solidTops = new WeakMap<TownBox, number>();
/** (Nov 27) Each front's first frame's drawn pixels (1 a pixel, row by row), shared by every box with that front. */
const frontPixels = new WeakMap<object, Uint8Array>();
/** (Nov 28) A box's solid top as a visit on this build and layout worked it out (Town.tsx keeps them for the next visit). */
export function setSolidTop(box: TownBox, t: number): void {
  solidTops.set(box, t);
}
export function solidTop(box: TownBox): number {
  let t = solidTops.get(box);
  if (t === undefined) {
    const ch = box.front;
    let px = frontPixels.get(ch);
    if (!px) {
      const rows = frameKeys(ch, ch.anims.idle!.frames[0]!);
      px = new Uint8Array(ch.w * ch.h);
      for (let y = 0; y < ch.h; y++) for (let x = 0; x < ch.w; x++) if (rows[y]?.[x]) px[y * ch.w + x] = 1;
      frontPixels.set(ch, px);
    }
    const need = Math.max(4, 0.2 * (box.body.x1 - box.body.x0));
    t = 0;
    for (let y = 0; y < ch.h; y++) {
      let n = 0;
      for (let x = box.body.x0; x <= box.body.x1; x++) if (x >= 0 && x < ch.w && px[y * ch.w + x]) n++;
      if (n >= need) {
        t = ch.foot[1] - y;
        break;
      }
    }
    solidTops.set(box, t);
  }
  return t;
}

/** The lowest height (px) a roof face reaches on the front line (the eave of a box with no side walls). */
function minFrontRoof(g: BoxGeom): number {
  let m = Infinity;
  for (const fg of g.faces) for (let k = 0; k < fg.n; k++) if (fg.t[k]! < 0.05) m = Math.min(m, fg.h[k]!);
  return m === Infinity ? 0 : m;
}

/** How far (px) a quad's third corner lands from where the affine through its other three puts it. */
export function wholeFits(fg: FaceGeom, fp: FacePlan): number {
  if (fg.n !== 4) return 0;
  const m = affine(fg.tx[0]!, fg.ty[0]!, fp.x[0]!, fp.y[0]!, fg.tx[1]!, fg.ty[1]!, fp.x[1]!, fp.y[1]!, fg.tx[3]!, fg.ty[3]!, fp.x[3]!, fp.y[3]!, AF);
  if (!m) return Infinity;
  const X = AF[0]! * fg.tx[2]! + AF[2]! * fg.ty[2]! + AF[4]!;
  const Y = AF[1]! * fg.tx[2]! + AF[3]! * fg.ty[2]! + AF[5]!;
  return Math.sqrt((X - fp.x[2]!) ** 2 + (Y - fp.y[2]!) ** 2);
}
const AF = new Float64Array(6);

/** (Tests) Squares in the world: N. */
export const WORLD = TOWN_W;
