/**
 * Chess Town as a world for the world engine (Dec 6, docs/decisions/2026-12-06-world-engine.md): the same map, the same buildings
 * and the same art as the build bakes, as the engine's data (`world/types.ts`). Pure but for `loadPages`: no Three.js here.
 *
 * - The ground: the plan's squares (world.ts `groundAt`), in the art's colors.
 * - The blocks: every box of the street town (boxes.ts: the homes, the rows' buildings, the towers, the walls, the Colosseum's
 *   ring, the sheds, the hedges), closed. Its front, sides and back are its baked pictures; its roof's faces are its baked roof.
 * - The sprites: the props that aren't boxes (trees, lamps, benches, tables, the fountain, bushes, beds, the plaza's statues and
 *   pieces).
 * - The pictures: the build's baked pages (manifest.ts). A picture is found by its name.
 */
import { boxPoint, pxOf, type BoxInst } from "./boxes.ts";
import { TRAIL_LINES, TRAIL_POLE, TRAIL_SWAG } from "./candy-trail.ts";
import { faceLight, flatFace, geomOf, wallShade, worldNormal } from "./box-geom.ts";
import { TOWN_D, TOWN_W, WRAP } from "./camera.ts";
import { TOWN_FEEL } from "./feel.ts";
import { STATUE_W, statueH } from "./houses/statues.ts";
import { type TownKind, type TownManifest } from "./manifest.ts";
import { SHEET_ANIMS, makeTownArt, sheetName, sidekickFrame, townWants, type TownArt } from "./pictures.ts";
import type { SidekickSheet } from "./sidekick-sheets.ts";
import { ROW_GROUND } from "./street.ts";
import type { SideArt } from "./town-kit.ts";
import { ARENA, GARDEN, GRASS, LOT, PAVING, PROPS, STATUES, WALL, groundAt, plotAt } from "./world.ts";
import { POOL_UNDER, glowOnWall } from "../world/lightmap.ts";
import type { Block, Color, Frames, Glow, Ground, P2, Page, Pic, RoofFace, Sprite, WallArt, WorldData } from "../world/types.ts";

/** The town's pictures for the engine: the pages loaded, and each picture's place by its name. */
export interface TownPics {
  manifest: TownManifest;
  /** The manifest's files that are pages here (their indexes there), in the pages' order. */
  files: number[];
  /** Picture `name`'s place, or null: not one of this town's. */
  pic(name: string): Pic | null;
  /** Each page's size (texels). */
  sizes: { w: number; h: number }[];
}

/**
 * This town's pictures by name: every full page a town of `kind` draws from (the far copies are left out: the engine holds each picture
 * once). `only`: just these of the manifest's files (the tutorial's small town, tutorial/boss/town/place.ts).
 */
export function townPics(manifest: TownManifest, kind: TownKind, only?: ReadonlySet<number>): TownPics {
  const files: number[] = [];
  const pageOf = new Map<number, number>();
  manifest.files.forEach((f, i) => {
    if (f.far || !f.towns.includes(kind) || (only && !only.has(i))) return;
    pageOf.set(i, files.length);
    files.push(i);
  });
  return {
    manifest,
    files,
    sizes: files.map((i) => ({ w: manifest.files[i]!.w, h: manifest.files[i]!.h })),
    pic(name) {
      const p = manifest.pictures[name];
      const page = p ? pageOf.get(p[0]) : undefined;
      return p && page !== undefined ? { page, x: p[1], y: p[2], w: p[3], h: p[4] } : null;
    },
  };
}

/**
 * Whether the bake has everything this town draws: every picture, roof and glow on its list, each box's top, and every frame of the
 * sidekicks here (`sheets`). If not, the loading card says the town didn't load (Town.tsx `loadTown`): never a town with a picture short.
 */
export function listed(pics: TownPics, art: TownArt, sheets: Iterable<SidekickSheet>): boolean {
  const m = pics.manifest;
  const has = (name: string) => !!pics.pic(name);
  for (const w of townWants(art, (ch) => m.anims[ch.id]?.length ?? ch.anims.idle!.frames.length)) {
    if (w.kind === "roof") {
      const r = m.roofs[w.name];
      if (!r || r.length !== geomOf(w.b.box).faces.length * 7 || !r.every((v, j) => j % 7 !== 0 || has(`${w.name}/${v}`))) return false;
    } else if (w.kind === "glow") {
      const g = m.glows[w.name];
      if (!g || (g.length > 0 && !has(w.name))) return false;
    } else if (!has(w.name)) return false;
  }
  if (!art.boxes.every((bx) => typeof m.tops[bx.box.id] === "number")) return false;
  for (const sheet of sheets) if (!SHEET_ANIMS.every((a) => sheet.ms[a].every((_, k) => has(sidekickFrame(sheetName(sheet), a, k))))) return false;
  return true;
}

// ---- The ground.

type RGB = readonly [number, number, number];
const SQ_LIGHT: RGB = [238, 197, 139];
const SQ_DARK: RGB = [173, 128, 88];
const PAVE_LIGHT: RGB = [222, 214, 198];
const PAVE_DARK: RGB = [203, 194, 177];
const GRASS_LIGHT: RGB = [128, 184, 84];
const GRASS_DARK: RGB = [113, 170, 74];
const GARDEN_LIGHT: RGB = [118, 168, 80];
const GARDEN_DARK: RGB = [108, 158, 72];
const hex = (c: readonly number[]): Color => ((c[0]! & 255) << 16) | ((c[1]! & 255) << 8) | (c[2]! & 255);
const mix = (a: readonly number[], b: readonly number[], t: number): number[] => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t));

/** A square's kind of ground: 0 the board, 1 the board under a home or the Colosseum, 2 paving, 3 grass, 4 garden. */
export function groundKind(k: number): number {
  const gk = groundAt[k]!;
  return gk === PAVING || gk === WALL || ROW_GROUND[k] ? 2 : gk === GRASS ? 3 : gk === GARDEN || gk === LOT ? 4 : gk === ARENA || plotAt[k] ? 1 : 0;
}

/** The ground's colors, a kind each; with snow lying, each toward the snow's color (feel.ts `snow.ground`). */
export function groundColors(snow: boolean): Ground["colors"] {
  const g = TOWN_FEEL.snow.ground;
  const lie = snow ? [g.board, g.home, g.paving, g.grass, g.garden] : [0, 0, 0, 0, 0];
  const base: [RGB, RGB, number][] = [
    [SQ_LIGHT, SQ_DARK, 0.86],
    [SQ_LIGHT.map((x) => x * 0.9) as unknown as RGB, SQ_DARK.map((x) => x * 0.9) as unknown as RGB, 0.86],
    [PAVE_LIGHT, PAVE_DARK, 0.84],
    [GRASS_LIGHT, GRASS_DARK, 0.95],
    [GARDEN_LIGHT, GARDEN_DARK, 0.95],
  ];
  return base.map(([light, dark, seam], i) => {
    const L = lie[i] ? mix(light, TOWN_FEEL.snow.groundColor, lie[i]!) : [...light];
    const D = lie[i] ? mix(dark, TOWN_FEEL.snow.groundColor, lie[i]!).map((x, j) => x - 10 * (j === 2 ? 0.6 : 1)) : [...dark];
    return { light: hex(L), dark: hex(D), seam };
  });
}
/** Past the town's north and south edges: the meadow. */
export const beyondColor = (snow: boolean): Color => hex(snow ? mix(GARDEN_LIGHT, TOWN_FEEL.snow.groundColor, TOWN_FEEL.snow.ground.garden) : GARDEN_LIGHT);

function townGround(): Ground {
  const kind = new Uint8Array(TOWN_W * TOWN_D);
  for (let k = 0; k < kind.length; k++) kind[k] = groundKind(k);
  return { w: TOWN_W, d: TOWN_D, kind, colors: groundColors(false), beyond: beyondColor(false), wrapX: WRAP.ew };
}

// ---- The blocks.

/** What couldn't be made (a picture the bake doesn't have): said once, for the PR's list. */
export interface TownWorldGaps {
  pictures: string[];
  roofs: string[];
}

/** A block's inside, where the camera cuts it: a dark slate, the art's ink a little lifted. */
const FILL: Color = 0x2a2f3a;
/** A hedge's own green, for its plain sides. */
const HEDGE_GREEN: Color = 0x4a8a3e;

/**
 * A box's pictures' glows (its windows' light at dusk and night: the bake's `glow:<art>` pieces), as the engine's.
 * Each piece: sx, sy, w, h on its sheet, x, y in its art's pixels, 1 if it flickers.
 */
export function glowsOf(pics: TownPics, id: string): Glow[] {
  const row = pics.manifest.glows[`glow:${id}`];
  const sheet = row ? pics.pic(`glow:${id}`) : null;
  if (!row || !sheet) return [];
  const out: Glow[] = [];
  // (Its flags, bake.ts: 1 it flickers, 2 a light of its own. A flame, a lamp or a lantern is a light; anything else lit is a window.)
  for (let i = 0; i + 6 < row.length; i += 7) out.push({ pic: { page: sheet.page, x: sheet.x + row[i]!, y: sheet.y + row[i + 1]!, w: row[i + 2]!, h: row[i + 3]! }, x: row[i + 4]!, y: row[i + 5]!, w: row[i + 2]!, h: row[i + 3]!, flicker: (row[i + 6]! & 1) === 1, light: (row[i + 6]! & 3) !== 0 });
  return out;
}

/** (`litWindows`) A string's fixed number, 0 to 1 (FNV-1a): the same on every device, every visit. */
const seeded = (key: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  return (h >>> 0) / 2 ** 32;
};
/** A window: a glow lit from inside, up its wall (not a light of its own, not a pool drawn at its foot). */
const isWindow = (g: Glow, art: WallArt): boolean => !g.light && glowOnWall(g, art.h, art.px ?? 37).z > POOL_UNDER;

/**
 * Which windows are lit at dusk and night (Eric, Dec 7: "just the street lights is probably enough, and a couple windows in a couple
 * of the buildings lit is plenty ... like how the Battle Tower just has a few lights on"): `share` of the town's windows, two to a
 * building (on its front, where it has windows: the street's side), the buildings and their windows picked by a fixed seed. Every other window is a dark pane: it's left out of its wall's
 * glows, so it has no light, no pool on the ground and no glow in the air. The lights of their own (lamps, lanterns, flames) and the
 * pools drawn at a wall's foot all stay. `own`: a block whose every light stays (a boss's home: its art's few lights, its doorway's
 * lamplight, its lantern, its counter, are its own, as the Battle Tower's few lights are; Dec 8), its windows not counted.
 */
export function litWindows(blocks: readonly Block[], share: number, own: (b: Block) => boolean = () => false): Block[] {
  let all = 0;
  for (const b of blocks) if (!own(b)) for (const art of [...b.walls, ...(b.extras ?? [])]) for (const g of art?.glows ?? []) if (art && isWindow(g, art)) all++;
  let left = Math.round(all * share);
  const lit = new Set<Glow>();
  for (const b of [...blocks].sort((p, q) => seeded(p.id) - seeded(q.id))) {
    if (left <= 0) break;
    if (own(b)) continue;
    // (Its front's windows, where it has any: the ones the street sees. A side or a back may be covered or face no street.)
    const ws: { g: Glow; k: number }[] = [];
    const front = b.walls[0];
    for (const art of front?.glows?.some((g) => isWindow(g, front)) ? [front] : [...b.walls, ...(b.extras ?? [])])
      for (const g of art?.glows ?? []) if (art && isWindow(g, art)) ws.push({ g, k: seeded(`${b.id}|${ws.length}`) });
    for (const { g } of ws.sort((p, q) => p.k - q.k).slice(0, Math.min(2, left))) (lit.add(g), left--);
  }
  const keep = (art: WallArt | null): WallArt | null => (art?.glows?.length ? { ...art, glows: art.glows.filter((g) => !isWindow(g, art) || lit.has(g)) } : art);
  return blocks.map((b) => (own(b) ? b : { ...b, walls: b.walls.map(keep), extras: b.extras?.map((a) => keep(a)!) }));
}

/**
 * Every glow's own tone (the light it casts on the ground and its soft glow in the air: the world engine's look pass, Dec 7): the mean
 * color of its piece, read from the decoded pages as the fronts' tones are (`pictureTones`): each piece drawn down to one pixel of
 * one small canvas, read back once as the town loads. Ginger's ice-blue windows cast blue, the funhouse's pink.
 */
export function glowTones(world: WorldData, pages: readonly Page[]): void {
  const glows = [...world.sprites.flatMap((s) => s.glows ?? []), ...world.blocks.flatMap((b) => [...b.walls, ...(b.extras ?? [])].flatMap((w) => w?.glows ?? []))];
  // (One reading a piece of the bake, however many walls wear it.)
  const key = (g: Glow) => `${g.pic.page}|${g.pic.x}|${g.pic.y}`;
  const first = new Map<string, number>();
  const once: Glow[] = [];
  for (const g of glows) if (!first.has(key(g))) (first.set(key(g), first.size), once.push(g));
  if (!first.size || typeof document === "undefined") return;
  const cv = document.createElement("canvas");
  cv.width = first.size;
  cv.height = 1;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  once.forEach((g, i) => ctx.drawImage(pages[g.pic.page]!.img as CanvasImageSource, g.pic.x, g.pic.y, g.pic.w, g.pic.h, i, 0, 1, 1));
  const d = ctx.getImageData(0, 0, first.size, 1).data;
  for (const g of glows) {
    const i = first.get(key(g))! * 4;
    // (Its color over its own alpha, brought up to full brightness: a light's tone is its hue; how strong it is, the settings say.)
    const m = Math.max(d[i]!, d[i + 1]!, d[i + 2]!, 1);
    if (d[i + 3]! > 2) (g as { tone?: Color }).tone = hex([0, 1, 2].map((k) => (d[i + k]! * 255) / m));
  }
}

/** An art's frames, if its picture moves: the bake's frames' times (`anims`) and each frame's picture. Undefined: it stands still. */
export function framesOf(pics: TownPics, id: string): Frames | undefined {
  const ms = pics.manifest.anims[id];
  if (!ms || ms.length < 2) return undefined;
  const all = ms.map((_, k) => pics.pic(`${id}#${k}`));
  return all.every((p): p is Pic => !!p) ? { pics: all, ms } : undefined;
}

/** A picture's own tone, by its name (`pictureTones`); null: not known. */
export type Tone = (name: string) => Color | null;

/**
 * Box `b` as a block. `art`: the town's art (a hedge's fronts are its props' pictures). `tone`: its front's own tone, for its inside
 * (where it's cut, it shows its own color in shade).
 */
export function boxBlock(b: BoxInst, pics: TownPics, gaps: TownWorldGaps, art: Pick<TownArt, "props">, tone: Tone = () => null): Block {
  const B = b.box;
  const px = pxOf(B);
  const p = { x: 0, y: 0 };
  const n = { x: 0, y: 0 };
  const at = (u: number, t: number): P2 => (boxPoint(b, B, u, t, p), [p.x, p.y]);
  const { x0, x1 } = B.body;
  const hedge = b.kind === "hedge";
  const foot: P2[] = [at(x0, 0), at(x1, 0), at(x1, 1), at(x0, 1)];
  const need = (name: string): Pic | null => {
    const pic = pics.pic(name);
    if (!pic && !gaps.pictures.includes(name)) gaps.pictures.push(name);
    return pic;
  };
  /** A wall's picture from (u0, t0) to (u1, t1), its outward normal (the box's own frame) for its shade. */
  const wall = (id: string, hpx: number, u0: number, t0: number, u1: number, t1: number, nx: number, ny: number, extra: number, plain = false): WallArt | null => {
    const pic = plain ? null : need(`${id}#0`);
    worldNormal(b, nx, ny, n);
    return { pic, from: at(u0, t0), to: at(u1, t1), h: hpx / px, px, shade: 1 - Math.min(0.6, wallShade(n.x, n.y, 1, 0) + extra), glows: pic ? glowsOf(pics, id) : [], frames: pic ? framesOf(pics, id) : undefined };
  };
  /**
   * A side wall. `covered`: a neighbor at least as tall stands against it (boxes.ts `coverSides`), and the bake makes no picture of
   * a covered side for this box alone. It still shows when that neighbor is left out on the near side, so it wears the best
   * picture there is: its own if the bake has it (another of this box stands with that side free), else its opposite side's
   * mirrored (`other`), else its own front's (its body's part across the side, as much of its height as the side has: the same
   * bricks and windows, a little narrower), else a plain wall in the block's own tone.
   */
  const side = (s: SideArt | null | undefined, u0: number, t0: number, u1: number, t1: number, nx: number, ny: number, extra = 0, covered = false, other: SideArt | null | undefined = null): WallArt | null => {
    if (!s) return null;
    if (!covered || pics.pic(`${s.ch.id}#0`)) return wall(s.ch.id, s.ch.h, u0, t0, u1, t1, nx, ny, extra);
    if (!other || !pics.pic(`${other.ch.id}#0`)) {
      const w = wall(s.ch.id, s.ch.h, u0, t0, u1, t1, nx, ny, extra, true);
      const front = hedge ? null : pics.pic(`${B.front.id}#0`);
      if (!w || !front) return w;
      const up = Math.min(1, s.ch.h / B.front.h);
      return { ...w, pic: { page: front.page, x: front.x + (front.w * x0) / B.front.w, y: front.y + front.h * (1 - up), w: (front.w * (x1 - x0)) / B.front.w, h: front.h * up } };
    }
    const w = wall(other.ch.id, other.ch.h, u0, t0, u1, t1, nx, ny, extra);
    // (Mirrored, its lights and moving frames would be on the wrong side of it: the picture alone.)
    return w && { ...w, flip: true, glows: [], frames: undefined };
  };
  const lead = b.kind === "home" ? -0.04 / Math.max(0.1, B.depth) : 0;
  // The front (its whole picture: fences and signs too), the right side, the rear, the left side: the footprint's edges in order.
  const walls: (WallArt | null)[] = [
    // (A home's picture is wider than its body: its fence, its sign board, Ginger's lollipops reach over its neighbors' fronts, which
    // stand on the same line. It stands a hair before that line, so its own picture is the one in front.)
    hedge ? null : wall(B.front.id, B.front.h, 0, lead, B.front.w, lead, 0, -1, 0),
    side(B.right, x1, 0, x1, 1, 1, 0, 0, b.hideR, B.left),
    B.back ? null : side(B.rear, x1, 1, x0, 1, 0, 1, 0.1),
    side(B.left, x0, 1, x0, 0, -1, 0, 0, b.hideL, B.right),
  ];
  const extras: WallArt[] = [];
  // (A wall standing at its back, seen over a low or open box: a crib's, a paddock's. It faces the front.)
  const back = B.back ? side(B.back, x0, 1, x1, 1, 0, -1, 0.18) : null;
  if (back) extras.push(back);
  // (A run of hedge: each square's own front, side by side along its front line.)
  if (hedge) {
    b.props.forEach((pi, k) => {
      const ch = art.props[pi]!.ch;
      const pic = need(`${ch.id}#0`);
      if (pic) extras.push({ pic, from: at((k * B.front.w) / b.props.length, -0.002), to: at(((k + 1) * B.front.w) / b.props.length, -0.002), h: ch.h / px, px });
    });
  }
  // The roof: each face's corners in the world, and its texels on its sheet (the bake's `roof:<box>`: seven numbers a face).
  const roof: RoofFace[] = [];
  const row = pics.manifest.roofs[`roof:${B.id}`];
  const g = geomOf(B);
  if (!row || row.length < g.faces.length * 7) {
    if (g.faces.length && !gaps.roofs.includes(B.id)) gaps.roofs.push(B.id);
  } else
    g.faces.forEach((fg, i) => {
      const sheet = pics.pic(`roof:${B.id}/${row[i * 7]!}`);
      if (!sheet) {
        if (!gaps.roofs.includes(B.id)) gaps.roofs.push(B.id);
        return;
      }
      const ox = sheet.x + row[i * 7 + 5]!;
      const oy = sheet.y + row[i * 7 + 6]!;
      worldNormal(b, fg.nx, fg.ny, n);
      const pts = Array.from({ length: fg.n }, (_, k) => {
        const q = at(fg.u[k]!, fg.t[k]!);
        return [q[0], q[1], fg.h[k]! / px] as const;
      });
      roof.push({ pts, page: sheet.page, uv: Array.from({ length: fg.n }, (_, k) => [ox + fg.tx[k]!, oy + fg.ty[k]!] as const), shade: flatFace(fg) ? 1 : Math.min(1, faceLight(n.x, n.y, fg.nz, 1, 0)), up: Math.max(0, fg.nz) });
    });
  // Its body's height: just under its lower eave (a lid there never pokes through a slope, nor lies in a flat roof's own plane); a
  // hedge's, just under its top.
  const eaves = [B.left, B.right].filter((s): s is SideArt => !!s).map((s) => (s.ch.h - 1) / px);
  const height = Math.max(0, (hedge ? (g.faces[0]?.h[0] ?? 0) / px : eaves.length ? Math.min(...eaves) : 0) - 0.04);
  // Its plain faces (its lid, a side with no picture): its front's own tone, in shade, so they read as that building; the slate where unknown.
  const own = hedge ? null : tone(`${B.front.id}#0`);
  const fillColor = own === null ? FILL : hex([(own >> 16) & 255, (own >> 8) & 255, own & 255].map((v) => v * 0.62));
  // (A hedge is low: drawn between the camera and you too. The Colosseum is left out there as any building: the camera turns, so it can be behind you.)
  const stays = hedge;
  // (Snow on the tops of a town wall and the Colosseum's ring and portal, whose tops are their walls' own: render.ts `capsOf`.)
  const caps = b.kind === "wall" || b.kind === "ring" || b.kind === "portal";
  return { id: `${b.i}:${B.id}`, foot, height, walls, roof, extras, fill: !B.back, fillColor, plain: hedge ? HEDGE_GREEN : fillColor, stays, caps };
}

// ---- The sprites.

/** The props that aren't boxes, as sprites: each its picture's first frame, standing on its foot. */
function propSprites(art: TownArt, pics: TownPics, gaps: TownWorldGaps): Sprite[] {
  const px = TOWN_FEEL.housePxPerSquare;
  const out: Sprite[] = [];
  PROPS.forEach((pr, i) => {
    if (art.propBox[i]) return;
    if (pr.kind === "statue") {
      const id = STATUES[pr.v]!.id;
      const pic = pics.pic(`statue:${id}`);
      if (!pic) return void gaps.pictures.push(`statue:${id}`);
      out.push({ x: pr.x, y: pr.y, w: STATUE_W / px, h: statueH(id) / px, ax: 0.5, ay: 1, pic, cut: true, px });
      return;
    }
    const ch = art.props[i]!.ch;
    const pic = pics.pic(`${ch.id}#0`);
    if (!pic) {
      if (!gaps.pictures.includes(`${ch.id}#0`)) gaps.pictures.push(`${ch.id}#0`);
      return;
    }
    out.push({ x: pr.x, y: pr.y, w: ch.w / px, h: ch.h / px, ax: ch.foot[0] / ch.w, ay: ch.foot[1] / ch.h, pic, cut: pr.kind === "tree" || pr.kind === "piece", px, glows: pr.kind === "lamp" ? glowsOf(pics, ch.id) : [], frames: framesOf(pics, ch.id) });
  });
  return out;
}

/**
 * (Dec 20) The candy-cane trail to the west gate while the Holiday Dungeon is open (candy-trail.ts): a pole at each point of each line,
 * as a sprite on its foot, and between each two a string of lights, a picture standing upright from one pole's foot to the next's (an
 * open block of one extra, seen from both sides and with no walls: never solid, never tapped, left out on the near side as a wall is).
 */
export function trailWorld(pics: TownPics, gaps: TownWorldGaps): { sprites: Sprite[]; blocks: Block[] } {
  const px = TOWN_FEEL.housePxPerSquare;
  const pole = pics.pic(`${TRAIL_POLE.id}#0`);
  const swag = pics.pic(`${TRAIL_SWAG.id}#0`);
  for (const [name, pic] of [[`${TRAIL_POLE.id}#0`, pole], [`${TRAIL_SWAG.id}#0`, swag]] as const) if (!pic) gaps.pictures.push(name);
  if (!pole || !swag) return { sprites: [], blocks: [] };
  const ch = TRAIL_POLE;
  const frames = framesOf(pics, TRAIL_SWAG.id);
  const sprites: Sprite[] = [];
  const blocks: Block[] = [];
  TRAIL_LINES.forEach((line, li) =>
    line.forEach((p, k) => {
      sprites.push({ x: p[0], y: p[1], w: ch.w / px, h: ch.h / px, ax: ch.foot[0] / ch.w, ay: ch.foot[1] / ch.h, pic: pole, cut: true, px });
      const q = line[k + 1];
      if (q) blocks.push({ id: `trail:${li}:${k}`, foot: [p, q], height: 0, walls: [null, null], roof: [], extras: [{ pic: swag, from: p, to: q, h: TRAIL_SWAG.h / px, px, ...(frames ? { frames } : {}) }], fill: false });
    }),
  );
  return { sprites, blocks };
}

export interface TownWorld {
  world: WorldData;
  art: TownArt;
  gaps: TownWorldGaps;
  /** (Dec 20) The candy trail as the world has it (`trailWorld`): where each pole stands, and how many strings hang between them. */
  trail: { poles: P2[]; strings: number };
}

/** The town as a world: its ground, its boxes as blocks, its props as sprites. */
export function townWorld(pics: TownPics, art: TownArt = makeTownArt(), tone: Tone = () => null): TownWorld {
  const gaps: TownWorldGaps = { pictures: [], roofs: [] };
  const made = art.boxes.map((b) => boxBlock(b, pics, gaps, art, tone));
  // (A boss's home keeps all its own lights: `litWindows`.)
  const homes = new Set(made.filter((_, i) => art.boxes[i]!.kind === "home").map((b) => b.id));
  const blocks = litWindows(made, TOWN_FEEL.litWindows, (b) => homes.has(b.id));
  const sprites = propSprites(art, pics, gaps);
  // (The trail's strings after every box's block, so a box's block keeps its box's index: engine3d.ts reads them side by side.)
  const trail = art.dress ? trailWorld(pics, gaps) : { sprites: [], blocks: [] };
  blocks.push(...trail.blocks);
  sprites.push(...trail.sprites);
  return { world: { ground: townGround(), blocks, sprites, chunk: TOWN_FEEL.gridCell * 2, fillColor: FILL }, art, gaps, trail: { poles: trail.sprites.map((t) => [t.x, t.y] as const), strings: trail.blocks.length } };
}

// ---- Loading the pages.

/** The town's pages, fetched and decoded (`file`: baked-files.ts `bakedFile`; the service worker keeps them). `onShare`: 0 to 1 as they land. */
export async function loadPages(pics: TownPics, file: (name: string) => Promise<Blob>, onShare?: (share: number) => void): Promise<Page[]> {
  let done = 0;
  return Promise.all(
    pics.files.map(async (i) => {
      const f = pics.manifest.files[i]!;
      const img = await createImageBitmap(await file(f.name), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      onShare?.(++done / pics.files.length);
      return { img, w: f.w, h: f.h };
    }),
  );
}

/**
 * Each box's front's own tone: the mean color of its picture's drawn pixels, read from the decoded pages (every front drawn down to
 * one pixel of one small canvas, read back once: a few milliseconds as the town loads).
 */
export function pictureTones(pics: TownPics, pages: readonly Page[], art: Pick<TownArt, "boxes">): Tone {
  const names = [...new Set(art.boxes.map((b) => `${b.box.front.id}#0`))].filter((n) => pics.pic(n));
  const tones = new Map<string, Color>();
  if (!names.length || typeof document === "undefined") return () => null;
  const cv = document.createElement("canvas");
  cv.width = names.length;
  cv.height = 1;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (!g) return () => null;
  names.forEach((n, i) => {
    const p = pics.pic(n)!;
    g.drawImage(pages[p.page]!.img as CanvasImageSource, p.x, p.y, p.w, p.h, i, 0, 1, 1);
  });
  const d = g.getImageData(0, 0, names.length, 1).data;
  // (A pixel is the mean of its picture, the clear ones too: its color over its own alpha is the drawn pixels' mean.)
  names.forEach((n, i) => d[i * 4 + 3]! > 8 && tones.set(n, hex([0, 1, 2].map((k) => Math.min(255, (d[i * 4 + k]! * 255) / d[i * 4 + 3]!)))));
  return (name) => tones.get(name) ?? null;
}
