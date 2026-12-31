/**
 * The street town's buildings as boxes (Nov 5, code round 3; the art's format: town-kit.ts `TownBox`, town-art-nov5.md "The format
 * the code draws"). Eric (Nov 5, the corner screenshot): "you can clearly see the houses are flat, any way to fix?": every building
 * (the 16 homes, the everyday ones on the rows and behind them, the gardens' sheds and hedges) is a box: its front, its two side
 * walls, a back wall on three homes, its roof faces.
 *
 * This file is the geometry, no canvas: where each box stands (`STREET_BOXES`), which sides a neighbour at least as tall covers
 * (skipped), each roof face's points, normal and texture frame (`geomOf`), and how a face and a wall are lit (the art's formula).
 *
 * Squares (c, r) and positions (x, y) as world.ts: x east, y north, a square's middle at whole numbers. A box's own space (the art's):
 * `u` a column of its front picture (px), `t` 0 at the front line to 1 at the back, `h` px up; 37 px a square.
 */
import { TOWN_W, wrapF } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { building } from "./buildings.ts";
import { HEDGE, hedgeFront, hedgeTop, shed } from "./dressing.ts";
import { homeBox, type HomeId as ArtHomeId } from "./home-boxes.ts";
import { STREET_LOTS, type StreetLot } from "./street.ts";
import { lookalike } from "./lookalike.ts";
import { wallArt } from "./wall.ts";
import { DUNGEON_GATE, type GateDress } from "./dungeon-gate.ts";
import { PORTAL_BOX, ringBox } from "./houses/coliseum-ring.ts";
import { homePx, type Facing } from "./rows.ts";
import type { SideArt, TownBox } from "./town-kit.ts";
import { frameKeys, type Character } from "../characters/sprite.ts";
import type { HomeId } from "./world.ts";
import { pxOf, SQ } from "./box-geom.ts";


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
  /** Its left and right sides, covered by a neighbour at least as tall: never drawn. */
  hideL: boolean;
  hideR: boolean;
  /** A tile for every roof face in place of the face's own (a hedge's top: dressing.ts hedgeTop, a run's side by side). */
  tile: Character | null;
  /** A run of hedge: every prop it stands for (the first, `prop`, draws it). */
  props: number[];
  /**
   * (Nov 6) Drawn even where the rows hide it: a front of the row back to back behind a home with no side walls (a
   * dome or a slope to the ground: Ginger's igloo, Hollow's peak). Seen past the home's curve from along its street, it fills what would
   * otherwise show sky.
   */
  open?: boolean;
}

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
/**
 * A lot's building as a box: a home's, an everyday design's, or a row's look-alike (round 4), drawn the street town's bigger size.
 * `dress` (Dec 18: dungeon-gate.ts): the west gate's holiday dress, while the Holiday Dungeon is open; every other lot is as it is.
 * (Asked by its name alone: a caller's `lots.map(lotArt)` hands it an index, which dresses nothing.)
 */
export function lotArt(l: StreetLot, dress: GateDress = null): TownBox {
  return twinBox(lotBox(l, dress === "holiday" ? dress : null), l.copy);
}
function lotBox(l: StreetLot, dress: GateDress): TownBox {
  // (A home: drawn bigger again where the street town asks, round 6: rows.ts homePx.)
  if (l.kind === "home" || l.twin) return big(withRear(homeBox(l.id as ArtHomeId)), homePx(l.id as ArtHomeId));
  if (l.look) return big(lookalike(l.look));
  if (l.wall) return wallArt(dress && l.name === DUNGEON_GATE && !l.copy ? { ...l.wall, dress } : l.wall);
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

/** The game's id for the art's home id ("blitz" is Dash's). */
const gameHome = (id: string): HomeId => (id === "blitz" ? "dash" : id) as HomeId;

/**
 * Every box in the street town: the lots (homes and everyday buildings, as the plan has them), then the sheds and the hedges among
 * `props` (world.ts PROPS, by index). Their sides a neighbour covers are marked.
 */
export function streetBoxes(props: readonly { kind: string; x: number; y: number; v: number; copy?: number }[], dress: GateDress = null): BoxInst[] {
  const out: BoxInst[] = [];
  const add = (kind: BoxKind, box: TownBox, facing: Facing, cx: number, cy: number, extra: Partial<BoxInst>) => {
    const p = place(facing, cx, cy, box.front.w, pxOf(box));
    out.push({ i: out.length, kind, box, facing, ...p, fx: 0, fy: 0, home: null, lot: -1, prop: -1, hideL: false, hideR: false, tile: null, props: [], ...extra });
  };
  STREET_LOTS.forEach((l, lot) => {
    const box = lotArt(l, dress);
    // (Its front line: the lot's front edge plus the box's inset; its picture centered on the lot. A row's look-alike: where the row put it.
    // A stretch of the Colosseum's ring: facing out from the oval, its front's middle where the ring has it.)
    if (l.dir && l.at) {
      const h = box.front.w / pxOf(box) / 2;
      out.push({ i: out.length, kind: l.kind, box, facing: l.facing, ox: l.at.x - l.dir.ux * h, oy: l.at.y - l.dir.uy * h, ux: l.dir.ux, uy: l.dir.uy, bx: -l.dir.uy, by: l.dir.ux, fx: 0, fy: 0, home: null, lot, prop: -1, hideL: false, hideR: false, tile: null, props: [] });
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
        if (right) o.hideR = true;
        else o.hideL = true;
      }
    }
  }
}

// ---- The roof faces' geometry and the light: box-geom.ts (Nov 23: on their own, so the paint workers load them without the town's art).
export { DARK_SHADE, faceLight, faceStep, geomOf, wallShade, worldNormal, type BoxGeom, type FaceGeom } from "./box-geom.ts";

/**
 * How tall a box's front stands (px over its foot), not counting thin things over it (a chimney's smoke, a flag): its first row from the
 * top whose drawn pixels span a fifth of its body (first frame). Worked out once a picture.
 */
const solidTops = new WeakMap<TownBox, number>();
/** (Nov 27) Each front's first frame's drawn pixels (1 a pixel, row by row), shared by every box with that front. */
const frontPixels = new WeakMap<object, Uint8Array>();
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

/** (Tests) Squares in the world: N. */
export const WORLD = TOWN_W;
