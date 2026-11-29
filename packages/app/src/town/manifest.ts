/**
 * The baked town's manifest (Nov 28, the town's structure, phase 1: docs/decisions/2026-11-28-town-bake.md, 2026-11-28-town-load-baked.md):
 * what the build's bake writes beside its picture files (scripts/bake-town.ts) and the app reads to load them (town/baked.ts on the
 * town's loading screen, town/baked-files.ts from home). Types and plain checks only: no town code, so the main bundle can read it.
 */

/** Where the build serves the baked town from (under the app's public folder). */
export const TOWN_PICTURES_DIR = "town-pictures";
export const TOWNS = ["player", "admin"] as const;
/** The district of what stands or walks all over town (the props, the sidekicks, a picture more than one district draws): always in whole. */
export const COMMON = "common";
/** Whose town: a player's, or an admin's (the homes of the bosses in the game for admins first: admin-town.ts). */
export type TownKind = (typeof TOWNS)[number];

export interface TownFile {
  /** Its name under /town-pictures/: its group, its district (and the one town that draws it, if only one does; `far` for a half-size
   * copy), then its contents' hash. */
  name: string;
  /** `home:<id>`, `row:<street>:<facing>`, `park`, `colosseum`, `props`, `sidekick:<sheet>` (a sidekick's frames, each a picture), or
   * `shared` (what more than one district draws, of any of the others but a sidekick's: `COMMON`'s). */
  group: string;
  /** The piece of the plan its pictures stand in (street-plan.json `districts`, town/districts.ts), or `COMMON`. */
  district: string;
  /** A far copy only: the file (its index in `files`) this is the half-size copy of, picture for picture (same group, district and towns). */
  far?: number;
  /** The towns that draw something on it. */
  towns: TownKind[];
  w: number;
  h: number;
  bytes: number;
}
export interface TownManifest {
  /** 4 since phase 4 (Nov 29): files by district, each (but `COMMON`'s) with a half-size far copy. (3, phase 3: a roof is one painting a
   * box's art, a piece a face; no picture comes a step darker. 2, phase 1c: the sidekicks' frames are pictures,
   * `sidekick:<sheet>:<animation>#<frame>`, not sheets listed apart.) */
  v: 4;
  /** The district the plan's start square is in: a player's first frame is drawn from it and `COMMON`. */
  start: string;
  files: TownFile[];
  /**
   * Each picture by name: its file (an index in `files`, never a far copy), x, y, width and height there. Names with the same pixels
   * share a place. Then, where its file has a far copy, its x and y on that: half its width and height there, each rounded up
   * (`halfOf`), a far pixel the mean of the 2 x 2 of its pixels it covers.
   */
  pictures: Record<string, [file: number, x: number, y: number, w: number, h: number] | [file: number, x: number, y: number, w: number, h: number, farX: number, farY: number]>;
  /** Each roof (`roof:<box>`): seven numbers a face (its sheet, the roof's `/<n>` picture; sx, sy, w, h there; ox, oy: where its
   * texture's (0, 0) lies on the sheet). */
  roofs: Record<string, number[]>;
  /** Each glow (`glow:<art>`): seven numbers a piece (sx, sy, w, h on its sheet, the picture of its name; x, y in its art's pixels; 1 if
   * it flickers). None: no light, and no picture. */
  glows: Record<string, number[]>;
  /** Each animated art's frames' times (ms a frame), by the art's id: how many frames it has, with no animation built to count them. */
  anims: Record<string, number[]>;
  /** Each box's solid top (boxes.ts `solidTop`), by its art's id. */
  tops: Record<string, number>;
}

/** A baked file's name: letters, digits, dots and dashes, then its contents' hash (12 hex) and its kind. Nothing that leaves the folder. */
export const BAKED_NAME = /^[a-z0-9][a-z0-9.-]*\.[0-9a-f]{12}\.(png|json)$/;
/** A baked file's path on the site, by the same test: the service worker's (sw-template.js TOWN_FILE, filled in from this by the build). */
export const TOWN_FILE_PATH = new RegExp(`^/${TOWN_PICTURES_DIR}/${BAKED_NAME.source.slice(1)}`);

/** A picture's side on its far copy: half, rounded up (an odd side's last pixel is half clear there). */
export const halfOf = (n: number): number => (n + 1) >> 1;

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
const isRec = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const nums = (x: unknown): x is number[] => Array.isArray(x) && x.every((v) => typeof v === "number" && Number.isFinite(v));

/**
 * `x` as a manifest, every file named as the bake names one and every picture on its file; null for anything else (a page sent for a
 * file the server no longer has, a cut-off answer).
 */
export function manifestFrom(x: unknown): TownManifest | null {
  if (!isRec(x) || x.v !== 4 || typeof x.start !== "string" || !Array.isArray(x.files) || !isRec(x.pictures) || !isRec(x.roofs) || !isRec(x.glows) || !isRec(x.anims) || !isRec(x.tops)) return null;
  const files = x.files as Partial<TownFile>[];
  for (const f of files)
    if (!isRec(f) || typeof f.name !== "string" || !BAKED_NAME.test(f.name) || !isInt(f.w) || !isInt(f.h) || !f.w || !f.h || !isInt(f.bytes) || !Array.isArray(f.towns) || !f.towns.every((t) => (TOWNS as readonly string[]).includes(t)) || typeof f.district !== "string") return null;
  // Each far copy is of a file that is none itself, in its district, for its towns: one a file at most.
  const farOf = new Map<number, Partial<TownFile>>();
  for (const f of files) {
    if (f.far === undefined) continue;
    const of = isInt(f.far) ? files[f.far] : undefined;
    if (!of || of.far !== undefined || farOf.has(f.far) || of.district !== f.district || of.group !== f.group || String(of.towns) !== String(f.towns)) return null;
    farOf.set(f.far, f);
  }
  for (const p of Object.values(x.pictures)) {
    if (!Array.isArray(p) || !p.every(isInt)) return null;
    const [f, px, py, w, h, fx, fy] = p as number[] as [number, number, number, number, number, number?, number?];
    const on = files[f];
    if (!on || on.far !== undefined || !w || !h || px + w > on.w! || py + h > on.h!) return null;
    const far = farOf.get(f);
    if (p.length !== (far ? 7 : 5) || (far && (fx! + halfOf(w) > far.w! || fy! + halfOf(h) > far.h!))) return null;
  }
  for (const r of Object.values(x.roofs)) if (!nums(r) || r.length % 7) return null;
  for (const g of Object.values(x.glows)) if (!nums(g) || g.length % 7) return null;
  for (const a of Object.values(x.anims)) if (!nums(a) || !a.length) return null;
  for (const t of Object.values(x.tops)) if (typeof t !== "number" || !Number.isFinite(t)) return null;
  return x as unknown as TownManifest;
}

/** The pages of pictures a town of this kind draws from (its sidekicks' frames among them; no far copy): their indexes in the manifest's `files`. */
export function filesOf(m: TownManifest, kind: TownKind): number[] {
  return m.files.flatMap((f, i) => (f.towns.includes(kind) && f.far === undefined ? [i] : []));
}
/**
 * What a town of this kind shows its first frame from, and every other district from afar (phase 4: what its loading card will wait
 * for, and home fetch ahead, once the app loads by district): the start district's and `COMMON`'s pages, and the far copy of every
 * other district's. Until then the app fetches `filesOf`.
 */
export function aheadOf(m: TownManifest, kind: TownKind): number[] {
  return m.files.flatMap((f, i) => (f.towns.includes(kind) && (f.far === undefined) === (f.district === m.start || f.district === COMMON) ? [i] : []));
}
