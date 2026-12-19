/**
 * Chess Town's pictures painted from the list (pictures.ts), for the build's bake (scripts/bake-town.ts; Nov 28, the town's structure,
 * phase 1a: docs/decisions/2026-11-28-town-bake.md). Pure, no browser: the device's own painting code (paint-jobs.ts `paintSpec`, the
 * kit's `packCuts` for a roof's sheets), so a baked picture is the device's, pixel for pixel. The script runs this once a town (a
 * player's, an admin's: admin-town.ts), packs the pictures into each district's pages and writes the files and their manifest.
 */
import { solidTop } from "./boxes.ts";
import type { Cut } from "./kit/bake.ts";
import { packCuts } from "./kit/draw.ts";
import { paintSpec, type GlowPixels, type Pixels } from "./paint-jobs.ts";
import { makeTownArt, townSheets, townWants, type Want } from "./pictures.ts";

export { SHEET_ANIMS, sidekickFrame } from "./pictures.ts";
export { packPictures } from "./keep-pictures.ts";
export { ATLAS } from "./paint.ts";
export { DISTRICTS, START_DISTRICT } from "./districts.ts";

/** One town's pictures and what the renderer needs beside them. */
export interface TownBake {
  /** Every picture the loading screen keeps, by name (pictures.ts `Want.name`; a roof's sheets `<roof>/<n>`), in the order it first keeps
   * them: every district this town draws it in (pictures.ts `Want.at`) and its pixels. */
  pictures: Map<string, { at: ReadonlySet<string>; px: Pixels }>;
  /** The loading screen's pictures in its own order (render.ts `pics.list`, the device's canvases), by name. A name comes twice where
   * the device paints one picture twice (two boxes of one art, each with a roof of its own). */
  order: string[];
  /** Each roof (`roof:<box>`): seven numbers a face (its sheet, the roof's `/<n>` picture; sx, sy, w, h there; ox, oy: where its
   * texture's (0, 0) lies on the sheet). As manifest.ts `TownManifest.roofs`. */
  roofs: Record<string, number[]>;
  /** Each glow (`glow:<art>`): seven numbers a piece (sx, sy, w, h on its sheet, the picture of its name; x, y in its art's pixels; its flags:
   * 1 if it flickers, 2 if it's a light of its own, not a window: paint-jobs.ts `GlowPixels`). None: no light, and no picture. As `Manifest.glows`. */
  glows: Record<string, number[]>;
  /** Each animated art's frames' times (ms a frame, as drawn: render.ts FrameCache holds each at least 16), by the art's id. */
  anims: Record<string, number[]>;
  /** Each box's solid top (boxes.ts `solidTop`), by its art's id. */
  tops: Record<string, number>;
  /** Each place's picture's first row with anything drawn in it (its first frame's), by its art's id. As `Manifest.rows`. */
  rows: Record<string, number>;
  /** The sidekicks' sheets this town shows, by name (pictures.ts `townSheets`): the script cuts each into its frames' pictures. */
  sheets: string[];
}

const samePixels = (a: Pixels, b: Pixels): boolean => a.w === b.w && a.h === b.h && a.data.length === b.data.length && a.data.every((v, i) => v === b.data[i]);

/** Paints this town's list. Throws if one name comes with two different pictures or numbers (a name must mean one thing, in every town). */
export function bakeList(): TownBake {
  const art = makeTownArt();
  const pictures: TownBake["pictures"] = new Map();
  const order: string[] = [];
  const roofs: TownBake["roofs"] = {};
  const glows: TownBake["glows"] = {};
  const anims: TownBake["anims"] = {};
  const tops: TownBake["tops"] = {};
  const rows: TownBake["rows"] = {};
  // (`listed`: one of the loading screen's pictures, in its order. The west gate's holiday dress isn't: `dressed`, below.)
  let listed = true;
  const put = (name: string, w: Want, px: Pixels) => {
    const had = pictures.get(name);
    if (!had) pictures.set(name, { at: w.at, px });
    else if (!samePixels(had.px, px)) throw new Error(`town bake: two different pictures named "${name}"`);
    if (listed) order.push(name);
  };
  const note = <T>(rec: Record<string, T>, what: string, key: string, v: T) => {
    if (key in rec && JSON.stringify(rec[key]) !== JSON.stringify(v)) throw new Error(`town bake: two different ${what} named "${key}"`);
    rec[key] = v;
  };
  const keep = (w: Want) => {
    const out = paintSpec(w.spec);
    if (w.kind === "roof") {
      const { sheets, at } = packCuts(out as Cut[]);
      note(roofs, "roofs", w.name, at.flatMap((p) => [p.sheet, p.sx, p.sy, p.w, p.h, p.ox, p.oy]));
      // (Its sheets in the order the device keeps them: as its faces come to them.)
      const seen = new Set<number>();
      for (const p of at)
        if (!seen.has(p.sheet)) {
          seen.add(p.sheet);
          put(`${w.name}/${p.sheet}`, w, sheets[p.sheet]!);
        }
    } else if (w.kind === "glow") {
      const g = out as GlowPixels;
      note(glows, "glows", w.name, g.pieces);
      if (g.sheet) put(w.name, w, g.sheet);
    } else {
      put(w.name, w, out as Pixels);
      if (w.kind === "frame") note(anims, "animations", w.cache.ch.id, w.cache.ch.anims.idle!.frames.map((f) => f.ms));
    }
  };
  for (const w of townWants(art)) {
    // (A frame or a roof the device has already: nothing painted, nothing new kept.)
    if ((w.kind === "frame" || w.kind === "roof") && !w.fresh) continue;
    keep(w);
  }
  for (const b of art.boxes) note(tops, "box tops", b.box.id, solidTop(b.box));
  // (Dec 18, the Holiday Dungeon's way in: dungeon-gate.ts.) The west gate's holiday dress, beside its plain pictures: the town as it is
  // while the dungeon is open, and from it only what the plain town doesn't have already (the dressed gate's two frames, its roof under
  // its own name, its top). A town loads one gate or the other, decided once as it loads: both are here, so no date needs a new build.
  listed = false;
  const dressed = makeTownArt(undefined, undefined, "holiday");
  for (const w of townWants(dressed)) {
    if ((w.kind === "frame" || w.kind === "roof") && !w.fresh) continue;
    if (pictures.has(w.name) || w.name in roofs || w.name in glows) continue;
    keep(w);
  }
  for (const b of dressed.boxes) note(tops, "box tops", b.box.id, solidTop(b.box));
  // (Each place's picture's top row, phase 4: the device read it from the picture, which a district in from afar doesn't have in whole.)
  for (const c of art.houses) {
    const { w, data } = pictures.get(`${c.ch.id}#0`)!.px;
    let first = 3;
    while (first < data.length && !data[first]) first += 4;
    note(rows, "top rows", c.ch.id, Math.floor(first / 4 / w));
  }
  return { pictures, order, roofs, glows, anims, tops, rows, sheets: townSheets() };
}
