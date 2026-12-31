/**
 * The street town's minimap (Nov 5, brief-street-controls-map.md; Eric: "on by default … an overlay on the top right, partially
 * see-through, not super big … shows where your guy is … the Colosseum basically outside the map, on the edge … a thin line … so players
 * can see when they run to the top that they're at the top"; "It should be an actual representation of the overhead … no labels").
 *
 * The plan from above, north up, built from the plan's own data (street.ts: `street-plan.json`'s ground, lots, park and Colosseum), so
 * it follows any change to the plan: the streets, the paving, the park's lawns, the gardens, the rows' lots, the homes as soft blocks,
 * the walls as lines (the Colosseum's own and the plaza's walls, ground `W`, dark), and the Colosseum as a band on the top edge over its columns. Its body runs from the south edge to the last row with
 * anything on it but the grove and the Colosseum; the walls past it (the back wall) are drawn on its top edge.
 *
 * The cost (Eric's frame-rate rule): the static layer is drawn once to a canvas (`drawMap`) when the map's size changes; each frame only
 * your dot moves (`MapDot.place`: a CSS transform, set only when it moves by a quarter pixel or turns by half a degree). Nothing is
 * allocated on a frame. On or off is remembered per device (`mapOn`, on by default).
 */
import { TOWN_D, TOWN_W } from "./camera.ts";
import { STREET_BUILDINGS, STREET_COLISEUM, STREET_GROUND, STREET_GROUND_KEY, STREET_HOMES, STREET_LOTS, STREET_PARK } from "./street.ts";
import { DUNGEON_GATE } from "./dungeon-gate.ts";

/** A box in the town's box's pixels (the chips and the test hooks' tap points keep off it). */
export interface MapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The small map's box, in the town's box (zero while it's off or hidden). engine3d.ts keeps the chips and `pick` off it. */
export const MAP_BOX: MapRect = { x: 0, y: 0, w: 0, h: 0 };

const K = STREET_GROUND_KEY;
/** The map's body: rows 0 .. `top` - 1 (the last row with anything on it but the grove and the Colosseum, and one more). */
export const MAP_TOP: number = (() => {
  let top = 0;
  for (let r = 0; r < TOWN_D; r++)
    for (let c = 0; c < TOWN_W; c++) {
      const g = STREET_GROUND[r * TOWN_W + c];
      if (g !== K.g && g !== K.A) top = r + 1;
    }
  return top;
})();
/** The Colosseum's band on the top edge (a thin line, Eric: "the Colosseum basically outside the map, on the edge"): its columns, and its height in squares. */
export const MAP_BAND = { c0: STREET_COLISEUM.c0, w: STREET_COLISEUM.size, sq: 1 } as const;

/**
 * The town's shop's lot (Dec 17, Eric: "The shop does not appear on the mini map"): the storefront on Colosseum Row (rows.ts `store`),
 * drawn as a home's block and marked on the large map with the bar's shop bag. Null in a town without it.
 */
export const MAP_SHOP = STREET_BUILDINGS.find((l) => l.look?.store && !l.copy) ?? null;

/**
 * The Holiday Dungeon's gate's lot (Dec 18; dungeon-gate.ts): the west gate, marked on the large map with a wreath while the dungeon is
 * open (TownMap's `dungeon`). Null in a plan without it. The map's picture itself is the same every day: the mark is an icon over it.
 */
export const MAP_DUNGEON = STREET_BUILDINGS.find((l) => l.name === DUNGEON_GATE && !l.copy) ?? null;

/** The map's size in squares: the town's width, and its body's rows with the band over them. */
export const MAP_W = TOWN_W;
export const MAP_H = MAP_TOP + MAP_BAND.sq;

/** The scale (px a square) a map `width` px wide draws at. */
export const mapScale = (width: number): number => width / MAP_W;
/** A map `width` px wide is this high (px). */
export const mapHeight = (width: number): number => Math.round(mapScale(width) * MAP_H);

/**
 * Where a position (x, y) in squares (a square's middle at whole numbers, y north) is on a map drawn at scale `s` (px a square): x across
 * from its left, y down from its top. East-west wraps, so x is brought into the town; north-south doesn't: past the body's top, it's held
 * on the top edge. Writes into `out`.
 */
export function mapPoint(x: number, y: number, s: number, out: { x: number; y: number }): void {
  const xx = ((((x + 0.5) % TOWN_W) + TOWN_W) % TOWN_W) * s;
  const yy = (MAP_BAND.sq + MAP_TOP - 0.5 - y) * s;
  out.x = xx;
  out.y = Math.max(MAP_BAND.sq * s, Math.min(MAP_H * s, yy));
}

/** The map's colors: the plan's grounds, the homes' blocks, the walls and the Colosseum's band. */
export const MAP_COLORS = {
  ground: { [K["#"]]: "#5c6370", [K["="]]: "#cfc8ba", [K[","]]: "#8fc46c", [K.g]: "#6b9f52", [K.L]: "#d9c7a6", [K.A]: "#c9b48a", [K.W]: "#4a3f36" } as Record<number, string>,
  home: "#e59a52",
  homeEdge: "#8a4f1c",
  wall: "#4a3f36",
  band: "#b8935a",
  bandEdge: "#6f5530",
} as const;

/**
 * Draws the map onto `g` at scale `s` (px a square; `g` already scaled for the device's pixels): the ground square by square, the homes
 * as soft blocks, the walls as lines, the Colosseum's band. Once a size (never per frame).
 */
export function drawMap(g: CanvasRenderingContext2D, s: number): void {
  const top = MAP_BAND.sq * s;
  g.clearRect(0, 0, MAP_W * s, MAP_H * s + 1);
  // The ground: runs of one ground along a row, one rectangle each (a little over, so no seams show between them).
  for (let r = 0; r < MAP_TOP; r++) {
    const y = top + (MAP_TOP - 1 - r) * s;
    let c = 0;
    while (c < TOWN_W) {
      const k = STREET_GROUND[r * TOWN_W + c]!;
      let e = c + 1;
      while (e < TOWN_W && STREET_GROUND[r * TOWN_W + e] === k) e++;
      g.fillStyle = MAP_COLORS.ground[k] ?? MAP_COLORS.ground[K.g]!;
      g.fillRect(c * s, y, (e - c) * s + 0.5, s + 0.5);
      c = e;
    }
  }
  // The homes: soft blocks over their lots.
  const rad = Math.max(1, s * 0.6);
  g.lineWidth = Math.max(0.75, s * 0.25);
  for (const l of MAP_SHOP ? [...STREET_HOMES, MAP_SHOP] : STREET_HOMES) {
    const across = l.facing === "S" || l.facing === "N";
    const w = (across ? l.w : l.d) * s;
    const h = (across ? l.d : l.w) * s;
    const x = l.c0 * s;
    const y = top + (MAP_TOP - l.r0) * s - h;
    const inset = Math.max(0.5, s * 0.2);
    // (A lot across the town's east edge, the shop's, Dec 17: drawn again at the west edge, as the town wraps.)
    for (const dx of x + w > MAP_W * s ? [0, -MAP_W * s] : [0]) {
      roundRect(g, x + dx + inset, y + inset, w - 2 * inset, h - 2 * inset, rad);
      g.fillStyle = MAP_COLORS.home;
      g.fill();
      g.strokeStyle = MAP_COLORS.homeEdge;
      g.stroke();
    }
  }
  // The walls: a line along each one's front line (held on the top edge past the body's top: the back wall).
  g.strokeStyle = MAP_COLORS.wall;
  g.lineWidth = Math.max(1, s * 0.5);
  g.lineCap = "butt";
  const p = { x: 0, y: 0 };
  for (const l of STREET_LOTS) {
    if (l.kind !== "wall") continue;
    mapPoint(l.c0 - 0.5, l.r0 - 0.5 + l.inset, s, p);
    const y = Math.max(top + g.lineWidth / 2, p.y);
    g.beginPath();
    g.moveTo(l.c0 * s, y);
    g.lineTo((l.c0 + l.w) * s, y);
    g.stroke();
  }
  // The Colosseum: a band on the top edge, over its columns.
  g.fillStyle = MAP_COLORS.band;
  g.fillRect(MAP_BAND.c0 * s, 0, MAP_BAND.w * s, top);
  g.strokeStyle = MAP_COLORS.bandEdge;
  g.lineWidth = Math.max(0.75, s * 0.25);
  g.strokeRect(MAP_BAND.c0 * s + g.lineWidth / 2, g.lineWidth / 2, MAP_BAND.w * s - g.lineWidth, top - g.lineWidth / 2);
}

/** Where the park's middle and the Colosseum's band's middle are on a map at scale `s` (the large map's icons). */
export function parkPoint(s: number, out: { x: number; y: number }): void {
  const P = STREET_PARK;
  mapPoint(P.c0 + (P.w - 1) / 2, P.r1 - (P.d - 1) / 2, s, out);
}
/** Where the shop's front's middle is (its lot's middle row), on a map at scale `s`. */
export function shopPoint(s: number, out: { x: number; y: number }): void {
  if (!MAP_SHOP) return void ((out.x = -1), (out.y = -1));
  mapPoint(MAP_SHOP.at!.x, MAP_SHOP.r0 + (MAP_SHOP.d - 1) / 2, s, out);
}
/** Where the dungeon's gate's middle is, on a map at scale `s` (north of the body's top row: held on the body's top edge, `mapPoint`). */
export function dungeonPoint(s: number, out: { x: number; y: number }): void {
  if (!MAP_DUNGEON) return void ((out.x = -1), (out.y = -1));
  mapPoint(MAP_DUNGEON.at?.x ?? MAP_DUNGEON.c0 + (MAP_DUNGEON.w - 1) / 2, MAP_DUNGEON.r0, s, out);
}
export function colosseumPoint(s: number, out: { x: number; y: number }): void {
  out.x = (MAP_BAND.c0 + MAP_BAND.w / 2) * s;
  out.y = (MAP_BAND.sq * s) / 2;
}

/** Your dot's look, in css px (Nov 5; town.css's `.tm-you` until Dec 6): a red dot in a white ring, its arrow ahead of it. The large
 * map's is bigger, with a soft shadow under its dot. (The small one's ring and arrow as Chromium drew the element's 1.5, 3.5 and 5.5 px
 * borders: each cut to a whole px, at every pixel ratio; measured Dec 6.) */
export const DOT_LOOK = {
  small: { r: 3.5, ring: 1, tip: 10, base: 5, half: 3, shadow: 0 },
  big: { r: 6, ring: 2, tip: 17, base: 8, half: 6, shadow: 1 },
} as const;
const DOT_RED = "#ff3b30";

/**
 * You on a map: a dot with a small arrow the way the camera faces (degrees from north, clockwise: north is up the map), drawn on the
 * map's own canvas (`cv`, sized in device pixels) over its picture (`base`, drawn once a size: `drawMap`), or, with no picture, on a
 * see-through canvas over the large map's portraits. Drawn again only when it moves a quarter pixel or turns half a degree.
 * (Dec 6, the town's stutter, round 3: until then the dot was an element moved by a transform, and every frame it moved made Chromium
 * rework the page's composited layers, its Layerize; a canvas drawn again doesn't.)
 */
export class MapDot {
  /** Where it was last drawn (css px on the map) and its heading (0 to 360): NaN until then. */
  x = NaN;
  y = NaN;
  h = NaN;
  private readonly p = { x: 0, y: 0 };
  constructor(
    readonly cv: HTMLCanvasElement,
    public s: number,
    readonly big: boolean,
    readonly base: HTMLCanvasElement | null,
    /** Device pixels a css px. */
    readonly dpr: number,
  ) {
    this.paint();
  }
  /** You at (x, y) in squares, the camera facing `heading`. */
  place(x: number, y: number, heading: number): void {
    mapPoint(x, y, this.s, this.p);
    const h = ((heading % 360) + 360) % 360;
    if (Math.abs(this.p.x - this.x) < 0.25 && Math.abs(this.p.y - this.y) < 0.25 && Math.abs(h - this.h) < 0.5) return;
    this.x = this.p.x;
    this.y = this.p.y;
    this.h = h;
    this.paint();
  }
  /** Placed again on the next `place` (a new scale). */
  forget(): void {
    this.x = this.y = this.h = NaN;
  }
  /** The picture (or nothing), and the dot where it was last placed (none before then). */
  private paint(): void {
    const g = this.cv.getContext("2d");
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    if (this.base) g.drawImage(this.base, 0, 0);
    if (Number.isNaN(this.x)) return;
    const k = this.dpr;
    const L = this.big ? DOT_LOOK.big : DOT_LOOK.small;
    const a = (Math.round(this.h) * Math.PI) / 180;
    g.setTransform(k * Math.cos(a), k * Math.sin(a), -k * Math.sin(a), k * Math.cos(a), Math.round(this.x * 10) / 10 * k, Math.round(this.y * 10) / 10 * k);
    // The dot, then its arrow over it (as the element's ::before and ::after were); the large map's dot's shadow turns with it.
    if (L.shadow) {
      g.shadowColor = "rgba(0,0,0,0.4)";
      g.shadowBlur = 3 * k;
      g.shadowOffsetX = -Math.sin(a) * L.shadow * k;
      g.shadowOffsetY = Math.cos(a) * L.shadow * k;
    }
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(0, 0, L.r, 0, Math.PI * 2);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = DOT_RED;
    g.beginPath();
    g.arc(0, 0, L.r - L.ring, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(0, -L.tip);
    g.lineTo(L.half, -L.base);
    g.lineTo(-L.half, -L.base);
    g.closePath();
    g.fill();
  }
}

/** The dots showing now (the small map's, and the large one's while it's open): the town's frame places them all. */
export const MAP_DOTS = new Set<MapDot>();
/** The town's frame: you at (x, y), the camera facing `heading`. */
export function mapFrame(x: number, y: number, heading: number): void {
  for (const d of MAP_DOTS) d.place(x, y, heading);
}

// ---- On or off: per device (localStorage), on by default; the map button turns it.
export const MAP_KEY = "brc.townMap";
let on: boolean | null = null;
const seen = new Set<() => void>();
/** Whether the map shows: the choice remembered on this device (the first time it's asked), else on. */
export function mapOn(): boolean {
  return (on ??= loadMapOn());
}
/** Sets it, remembers it on this device and tells everyone showing it. */
export function setMapOn(v: boolean): void {
  if (v === on) return;
  on = v;
  try {
    localStorage.setItem(MAP_KEY, v ? "1" : "0");
  } catch {
    // (A storage that won't answer: the choice lasts this page.)
  }
  for (const f of seen) f();
}
export function onMapOn(f: () => void): () => void {
  seen.add(f);
  return () => void seen.delete(f);
}
/** The choice remembered on this device: off only when "0" is stored (nothing stored, or a storage that won't answer: on). */
export function loadMapOn(): boolean {
  try {
    return localStorage.getItem(MAP_KEY) !== "0";
  } catch {
    return true;
  }
}
/** (Tests) Forget the choice read, so the next `mapOn` reads the device again. */
export function resetMapOn(): void {
  on = null;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
