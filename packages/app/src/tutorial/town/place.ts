/**
 * The tutorial's small town (docs/areas/tutorial-town.md): a paved square round a fountain and one short street of the town's own buildings,
 * with Moo & Moon Meadow on the way and Hollow Peak at its end. It's data for the world engine (world/types.ts), made from the street
 * town's boxes and the build's baked pictures, so nothing here is drawn anew: only the pages that hold its pictures are fetched.
 * Nobody lives in it: no players, bots, chat or server.
 */
import type { TownKind, TownManifest } from "../../town/manifest.ts";
import { coverSides, lotArt, pxOf, type BoxInst } from "../../town/boxes.ts";
import { districtAt } from "../../town/districts.ts";
import { TOWN_FEEL } from "../../town/feel.ts";
import { PARK_BENCH, PARK_FOUNTAIN, PARK_LAMP, PARK_TREES } from "../../town/houses/park.ts";
import { STREET_LOTS, type StreetLot } from "../../town/street.ts";
import { HOMES, type Home } from "../../town/world.ts";
import { beyondColor, boxBlock, glowsOf, groundColors, framesOf, litWindows, townPics, type Tone, type TownPics, type TownWorldGaps } from "../../town/world-town.ts";
import type { Character } from "../../characters/sprite.ts";
import type { Sprite, WorldData } from "../../world/types.ts";

/** The town's squares, west to east and south to north. */
export const W = 76;
export const D = 34;
/** The street's middle row (you walk along it), the sidewalk before the fronts, and the fronts' own line. */
export const STREET_ROW = 12;
const WALK_ROW = 14;
const FRONT_Y = 14.95;
/** The square: its paving's corners, and its fountain's foot. */
const SQUARE = { c0: 10, c1: 21, r0: 10, r1: 19 } as const;
const FOUNTAIN = { x: 15.5, y: 15.6 } as const;

export interface Spot {
  x: number;
  y: number;
}
/** Where everyone stands: you as the town opens, the shadow's hiding place and its first stop, then each stop's two places. */
export interface Stops {
  you: Spot;
  hide: Spot;
  meet: Spot;
  /** Outside Moo & Moon Meadow, then outside Hollow Peak: where it waits, and the square beside it you walk to. */
  moo: { shadow: Spot; you: Spot };
  hollow: { shadow: Spot; you: Spot; boss: Spot };
}
export interface Place {
  world: WorldData;
  boxes: BoxInst[];
  /** Its two bosses' homes (their signs are written as the town's are), and each one's box. */
  homes: Home[];
  homeBox: (BoxInst | null)[];
  stops: Stops;
  gaps: TownWorldGaps;
}

const homeOf = (id: "moo" | "hollow"): Home => HOMES.find((h) => h.id === id)!;
const lotOf = (id: "moo" | "hollow"): StreetLot => STREET_LOTS.find((l) => l.kind === "home" && l.id === id)!;
/** The ordinary fronts of the street the two homes stand on in the real town, so their pictures are on the same page as the homes'. */
function fronts(): StreetLot[] {
  const at = districtAt(lotOf("hollow").c0, lotOf("hollow").r0);
  return STREET_LOTS.filter((l) => l.kind === "house" && l.look && !l.look.store && !l.copy && l.at && districtAt(l.at.x, l.at.y) === at);
}

/** A lot's building with its front's middle at (x, y), facing south onto the street. */
function boxAt(lot: StreetLot, x: number, y: number, i: number): BoxInst {
  const box = lotArt(lot);
  const half = box.front.w / pxOf(box) / 2;
  const home = lot.kind === "home" ? (lot.id as "moo" | "hollow") : null;
  return { i, kind: home ? "home" : "house", box, facing: "S", ox: x - half, oy: y, ux: 1, uy: 0, bx: 0, by: 1, fx: x, fy: y, home, lot: -1, prop: -1, hideL: false, hideR: false, tile: null, props: [] };
}
/** How wide a building's body is (squares), and how far its body's middle is from its front picture's. */
const bodyOf = (lot: StreetLot) => {
  const b = lotArt(lot);
  return { w: (b.body.x1 - b.body.x0) / pxOf(b), off: ((b.body.x0 + b.body.x1 - b.front.w) / 2) / pxOf(b) };
};

/** The street's buildings, side by side from the square's edge east, and a row behind the square. */
function buildings(): BoxInst[] {
  const row = fronts();
  const out: BoxInst[] = [];
  let k = 0;
  const next = () => row[k++ % row.length]!;
  /** Lays `lots` side by side from `x`, their fronts on row line `y`; where the row ends. */
  const lay = (lots: readonly StreetLot[], x: number, y: number): number => {
    for (const lot of lots) {
      const b = bodyOf(lot);
      // (A home's fence and its things reach past its body: a little room each side.)
      const room = lot.kind === "home" ? 0.5 : 0;
      out.push(boxAt(lot, x + room + b.w / 2 - b.off, y, out.length));
      x += b.w + 2 * room;
    }
    return x;
  };
  lay([next(), next(), lotOf("moo"), next(), next(), lotOf("hollow"), next(), next(), next(), next(), next()], SQUARE.c1 + 1.5, FRONT_Y);
  // (West of the square, laid from its edge outward so the last one ends there; and across its back.)
  const west = [next(), next(), next()];
  lay(west, SQUARE.c0 - 1.5 - west.reduce((s, l) => s + bodyOf(l).w, 0), FRONT_Y);
  lay([next(), next(), next(), next(), next()], SQUARE.c0 - 1, SQUARE.r1 + 2.45);
  coverSides(out);
  return out;
}

function sprites(pics: TownPics, gaps: TownWorldGaps, lamps: readonly Spot[]): Sprite[] {
  const px = TOWN_FEEL.housePxPerSquare;
  const out: Sprite[] = [];
  const put = (ch: Character, x: number, y: number, more: Partial<Sprite> = {}) => {
    const pic = pics.pic(`${ch.id}#0`);
    if (!pic) return void gaps.pictures.push(`${ch.id}#0`);
    out.push({ x, y, w: ch.w / px, h: ch.h / px, ax: ch.foot[0] / ch.w, ay: ch.foot[1] / ch.h, pic, px, frames: framesOf(pics, ch.id), ...more });
  };
  const tree = (x: number, y: number, v: number) => put(PARK_TREES[v % PARK_TREES.length]!, x, y, { cut: true });
  put(PARK_FOUNTAIN, FOUNTAIN.x, FOUNTAIN.y);
  for (const [x, y] of [[11, 18], [20, 18], [11, 13.6], [20, 13.6]] as const) tree(x, y, x + Math.round(y));
  for (const x of [13, 18]) put(PARK_BENCH, x, 18);
  // (The meadow across the street: trees well back from it, so none stands between the camera and you.)
  for (let x = 1; x < W; x += 4) tree(x + ((x * 7) % 3) * 0.5, 5 + ((x * 5) % 3), x);
  for (const l of lamps) put(PARK_LAMP, l.x, l.y, { glows: glowsOf(pics, PARK_LAMP.id) });
  return out;
}

/** The small town, its pictures found in `pics`. */
export function makePlace(pics: TownPics, tone: Tone = () => null): Place {
  const gaps: TownWorldGaps = { pictures: [], roofs: [] };
  const boxes = buildings();
  // (A side the bake has no picture of, as its neighbor hides it in the real town: drawn as a covered side is, in its front's own walls.)
  const baked = (ch: Character | undefined) => !ch || !!pics.pic(`${ch.id}#0`);
  for (const b of boxes) ((b.hideL ||= !baked(b.box.left?.ch)), (b.hideR ||= !baked(b.box.right?.ch)));
  const at = (id: "moo" | "hollow") => boxes.find((b) => b.home === id)!.fx;
  const [mx, hx] = [Math.round(at("moo")), Math.round(at("hollow"))];
  const kind = new Uint8Array(W * D);
  for (let r = 0; r < D; r++)
    for (let c = 0; c < W; c++) {
      const square = c >= SQUARE.c0 && c <= SQUARE.c1 && r >= SQUARE.r0 && r <= SQUARE.r1 + 1;
      // 0 the board (the street), 2 paving, 3 grass, 4 the gardens behind the fronts (world-town.ts `groundKind`).
      kind[r * W + c] = r >= STREET_ROW - 1 && r <= STREET_ROW + 1 && !(square && r > STREET_ROW + 1) ? 0 : square || r === WALK_ROW || r === WALK_ROW + 1 || r === STREET_ROW - 2 ? 2 : r < STREET_ROW ? 3 : 4;
    }
  const lamps: Spot[] = [{ x: 13, y: 14 }, { x: 18, y: 14 }, { x: mx - 4, y: WALK_ROW }, { x: mx + 4, y: WALK_ROW }, { x: hx - 4, y: WALK_ROW }, { x: hx + 4, y: WALK_ROW }];
  const made = boxes.map((b) => boxBlock(b, pics, gaps, { props: [] }, tone));
  // (Hollow Peak stands alone here, not between two rows: its rock is its front's picture, without the slope behind it.)
  boxes.forEach((b, i) => b.home === "hollow" && (made[i] = { ...made[i]!, roof: [] }));
  const own = new Set(made.filter((_, i) => boxes[i]!.kind === "home").map((b) => b.id));
  const homes = [homeOf("moo"), homeOf("hollow")];
  return {
    world: {
      ground: { w: W, d: D, kind, colors: groundColors(false), beyond: beyondColor(false), wrapX: false },
      blocks: litWindows(made, 0.12, (b) => own.has(b.id)),
      sprites: sprites(pics, gaps, lamps),
      chunk: 12,
      fillColor: 0x2a2f3a,
    },
    boxes,
    homes,
    homeBox: homes.map((h) => boxes.find((b) => b.home === h.id) ?? null),
    stops: {
      you: { x: 15, y: STREET_ROW },
      hide: { x: 20.6, y: 14.4 },
      meet: { x: 17, y: STREET_ROW },
      moo: { shadow: { x: mx + 1, y: STREET_ROW }, you: { x: mx - 1, y: STREET_ROW } },
      // (The shadow stands clear of Hollow Peak's sign: his bubble is over his head, and a bubble never covers words.)
      hollow: { shadow: { x: hx - 1, y: STREET_ROW }, you: { x: hx - 3, y: STREET_ROW }, boss: { x: hx + 2, y: STREET_ROW + 1 } },
    },
    gaps,
  };
}

/** The pictures of the small town's pages alone: the files of the manifest that hold what it draws (`also`: figures' pictures). */
export function placePics(manifest: TownManifest, kind: TownKind, also: readonly string[]): TownPics {
  const all = townPics(manifest, kind);
  const used = new Set<number>();
  const pic = (name: string) => {
    const p = all.pic(name);
    if (p) used.add(all.files[p.page]!);
    return p;
  };
  makePlace({ ...all, pic });
  also.forEach(pic);
  return townPics(manifest, kind, used);
}
