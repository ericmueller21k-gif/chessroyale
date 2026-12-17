/**
 * Bakes Chess Town's pictures (Nov 28, the town's structure, phase 1a: DESIGN.md §2, docs/decisions/2026-11-28-town-bake.md): the build
 * paints every picture the town draws that is the same for every player, once, and writes them as picture files with a manifest, so a
 * device has only to fetch, upload and draw them (phase 1b; until then the town still paints on the device, and nothing reads these).
 *
 * What it runs is the app's own code: the picture list (packages/app/src/town/pictures.ts) painted by the device's painting code
 * (town/bake.ts, paint-jobs.ts), bundled by esbuild for Node once a town: a player's and an admin's (town/admin-town.ts decides the
 * town as its code loads, so each is a bundle of its own with that one module replaced). A picture is named by what it is, so the two
 * towns share most of theirs: a name with two different pictures stops the bake.
 *
 * Output (`out`, by default the app's public folder, so the build serves it at /town-pictures/; not committed: .gitignore):
 * - pages: PNGs named by their group, their district and their pixels' hash, packed as the WebGL atlas packs (town/paint.ts ATLAS), a
 *   file a page. Pictures only one town draws (an admins-first home; the fronts that fill its lot in a player's town) are files of
 *   their own (`.admin`, `.player`), so no device fetches what it never draws. Pictures with the same pixels are stored once.
 * - districts (phase 4, job B: docs/ideas/town-districts.md): a picture is filed under the one district of the plan it's drawn in
 *   (town/districts.ts), every picture of a district on one page (`full.<district>`: until Nov 29 a page a home, a street's row,
 *   the park…, 66 files a player's town; each file is a request and a decode under the loading card, about 10 ms on the slowed
 *   phone). So adding a building usually changes its district's file and no other. Under `common` if more than one district draws it (the
 *   lamps, most hedges, a building that stands in two: one page, `shared`) and for the sidekicks, who walk everywhere (a page each).
 *   A district's files and `common`'s are everything it draws.
 * - far copies: each district's pictures again at half size (`halve`), packed as the full ones are: one file a district and its
 *   towns (`far.<district>`). None for `common`, whose full pages a device always holds.
 * - the sidekicks' frames (phase 1c): each sheet (packages/app/src/town/sidekicks/<name>.png, made by scripts/bake-sidekicks.ts) cut
 *   into its frames, each a picture of its own with the atlas's clear pixels round it (`sidekick:<name>:<animation>#<frame>`), a
 *   file a sidekick. As a sheet a frame has 0 to 2 clear pixels at its edge, so a smoothed draw would read its neighbor.
 * - manifest.<hash>.json (`TownManifest`, town/manifest.ts): each file (its district; whether it's a far copy), each picture's place
 *   (and its place on its district's far copy), the start district, the roofs' and glows' pieces, the
 *   animations' frame times, the boxes' tops. Named by its contents too (phase 1b): the build hands the app its name
 *   (`__TOWN_PICTURES__`), so an app the service worker kept reads its own town, never a newer one's.
 * - order.json: each town's loading screen's pictures in its order, by their index in the manifest's `pictures`, and the manifest's
 *   name (a check's and a tool's way in: the app never reads it).
 *
 * `npm run build` runs it, and the dev server as it starts (packages/app/vite.config.ts). By hand: `npx tsx scripts/bake-town.ts [out]`
 * prints each file's pictures, pixels and bytes, each district's, and the totals.
 */
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import type * as Bake from "../packages/app/src/town/bake.ts";
import { COMMON, TOWNS, TOWN_PICTURES_DIR, aheadOf, halfOf, type TownFile, type TownKind, type TownManifest } from "../packages/app/src/town/manifest.ts";
import { SIDEKICK_SHEETS, type SidekickSheet } from "../packages/app/src/town/sidekick-sheets.ts";
import { png, unpng } from "./png.ts";

export { TOWNS, TOWN_PICTURES_DIR, type TownFile, type TownKind, type TownManifest };

const APP = fileURLToPath(new URL("../packages/app/", import.meta.url));

/** Each town's loading screen's pictures, in its order: indexes into the manifest's `pictures` (its keys, in order); and the manifest's name. */
export type TownOrder = Record<TownKind, number[]> & { manifest: string };

export interface BakeResult {
  manifest: TownManifest;
  /** The manifest's file's name under /town-pictures/, by its contents (`manifest.<hash>.json`): the app's `__TOWN_PICTURES__`. */
  manifestName: string;
  /** Every source file the pictures were painted from (the bake's bundles' inputs, absolute paths): the dev server bakes again when one changes. */
  inputs: string[];
  order: TownOrder;
  /** Each file's distinct pictures and their pixels (the printed table), far copies too (their own, smaller pixels). */
  rows: { file: number; pictures: number; pixels: number }[];
  /**
   * Pictures by name; pictures stored (the same pixels once); the full files' pixels, bytes and count, and the far copies' (`far`);
   * each district's (`COMMON` among them); a town's own counts and bytes (`ahead`: what its first frame and every far view need, manifest.ts `aheadOf`).
   */
  totals: Sum & {
    names: number;
    stored: number;
    far: Sum;
    districts: Record<string, Sum & { pictures: number; far: Sum }>;
    towns: Record<TownKind, Sum & { names: number; ahead: Sum }>;
  };
  ms: { load: number; paint: number; pack: number; write: number; total: number };
}

/** A file's group (`TownFile.group`). A district's full page: all its pictures. */
export const FULL = "full";
/** Every picture more than one district draws (`COMMON`'s, beside a page a sidekick). */
export const SHARED = "shared";
/** A far copy: its district's pictures at half size. */
export const FAR = "far";

/** Some files' count, their pictures' pixels and their bytes. */
export interface Sum {
  files: number;
  pixels: number;
  bytes: number;
}
interface Px {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

/**
 * A picture at half size, each side rounded up: a pixel is the mean of the 2 x 2 of the picture's it covers (clear past an odd edge),
 * the colors weighed by their alpha (the mean of the premultiplied pixels), so a clear pixel's color never shows in a half-clear one.
 */
export function halve(px: Px): Px {
  const w = halfOf(px.w);
  const h = halfOf(px.h);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let j = 2 * y; j < Math.min(px.h, 2 * y + 2); j++)
        for (let i = 2 * x; i < Math.min(px.w, 2 * x + 2); i++) {
          const o = (j * px.w + i) * 4;
          const al = px.data[o + 3]!;
          r += px.data[o]! * al;
          g += px.data[o + 1]! * al;
          b += px.data[o + 2]! * al;
          a += al;
        }
      const alpha = Math.round(a / 4);
      if (!alpha) continue;
      data.set([Math.round(r / a), Math.round(g / a), Math.round(b / a), alpha], (y * w + x) * 4);
    }
  return { w, h, data };
}

/** The app's bake code (town/bake.ts) for one town, bundled for Node and loaded; and the source files it was bundled from. */
async function loadTown(admin: boolean, dir: string, doubled = false): Promise<{ mod: typeof Bake; inputs: string[] }> {
  const out = await build({
    absWorkingDir: APP,
    entryPoints: ["src/town/bake.ts"],
    bundle: true,
    write: false,
    metafile: true,
    format: "esm",
    platform: "node",
    target: "node20",
    logLevel: "silent",
    // (Pictures and styles the town's modules import by name: none is read by the painting code.)
    loader: { ".png": "empty", ".webp": "empty", ".jpg": "empty", ".gif": "empty", ".svg": "empty", ".mp3": "empty", ".css": "empty" },
    plugins: [
      {
        name: "town-of",
        setup(b) {
          b.onLoad({ filter: /[\\/]town[\\/]admin-town\.ts$/ }, () => ({ contents: `export const ADMIN_TOWN = ${admin};`, loader: "ts" }));
          // (Which plan: the town's, or the test plan, the town twice. town/test-plan.ts reads the address on a device.)
          b.onLoad({ filter: /[\\/]town[\\/]test-plan\.ts$/ }, () => ({ contents: `export const TEST_MANIFEST = null; export const TOWN_DOUBLED = ${doubled};`, loader: "ts" }));
        },
      },
    ],
  });
  const file = join(dir, `bake-${admin ? "admin" : "player"}${doubled ? "-doubled" : ""}.mjs`);
  writeFileSync(file, out.outputFiles[0]!.contents);
  return { mod: (await import(pathToFileURL(file).href)) as typeof Bake, inputs: Object.keys(out.metafile.inputs).map((p) => join(APP, p)) };
}

const slug = (group: string) => group.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
const hashOf = (...parts: (string | Uint8Array | Uint8ClampedArray)[]) => {
  const h = createHash("sha256");
  for (const p of parts) h.update(p);
  return h.digest("hex");
};

/** A picture's copy of the plan, by its name (the test plan: boxes.ts `twinCh` names a later copy's art `<id>@<copy + 1>`); "" for the plan's own. */
const copyOf = (name: string): string => /@\d+/.exec(name)?.[0] ?? "";

/**
 * Bakes the town into `out` (emptied first). `level`: the PNGs' zlib level (9, the smallest; tests may take a quicker one: the pixels
 * are the same). `doubled` (phase 4, job D: docs/ideas/town-districts.md): the test plan's town instead, the town twice (town/plan.ts
 * `doublePlan`), each copy's pictures stored apart; written beside what `out` holds already (the town's own bake), with no order.json.
 */
export async function bakeTown(out: string = join(APP, "public", TOWN_PICTURES_DIR), level = 9, doubled = false): Promise<BakeResult> {
  const t0 = performance.now();
  const tmp = mkdtempSync(join(tmpdir(), "town-bake-"));
  let towns: Bake.TownBake[];
  let pack: typeof Bake.packPictures;
  let frameName: typeof Bake.sidekickFrame;
  let anims: typeof Bake.SHEET_ANIMS;
  let pad = 0;
  let start = "";
  let districts: string[] = [];
  let tLoad = 0;
  let inputs: string[];
  try {
    const loaded = await Promise.all(TOWNS.map((t) => loadTown(t === "admin", tmp, doubled)));
    const mods = loaded.map((l) => l.mod);
    inputs = [...new Set(loaded.flatMap((l) => l.inputs))].sort();
    tLoad = performance.now() - t0;
    pack = mods[0]!.packPictures;
    pad = mods[0]!.ATLAS.pad;
    start = mods[0]!.START_DISTRICT;
    districts = mods[0]!.DISTRICTS.map((d) => d.id);
    for (const d of districts) if (!/^[a-z0-9][a-z0-9-]*$/.test(d) || d === COMMON || (TOWNS as readonly string[]).includes(d)) throw new Error(`town bake: "${d}" can't name a district (it goes in its files' names)`);
    frameName = mods[0]!.sidekickFrame;
    anims = mods[0]!.SHEET_ANIMS;
    towns = mods.map((m) => m.bakeList());
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  const tPaint = performance.now() - t0 - tLoad;

  // Every picture by name, across the towns: a name means one picture (its pixels' hash), drawn in every district either town draws it in.
  interface Pic {
    /** A sidekick's frame: its sheet's name. */
    sheet?: string;
    at: Set<string>;
    px: Px;
    /** Its pixels' hash, then its copy of the plan (`copyOf`): a later copy's picture is stored apart from the art it copies. */
    hash: string;
    towns: Set<TownKind>;
  }
  const byName = new Map<string, Pic>();
  towns.forEach((tb, ti) => {
    for (const [name, p] of tb.pictures) {
      const hash = hashOf(`${p.px.w}x${p.px.h}:`, p.px.data) + copyOf(name);
      const had = byName.get(name);
      if (!had) byName.set(name, { at: new Set(p.at), px: p.px, hash, towns: new Set([TOWNS[ti]!]) });
      else if (had.hash !== hash) throw new Error(`town bake: "${name}" is one picture in a ${[...had.towns][0]}'s town and another in an ${TOWNS[ti]}'s`);
      else {
        had.towns.add(TOWNS[ti]!);
        for (const d of p.at) had.at.add(d);
      }
    }
  });
  // The sidekicks' frames (phase 1c): each sheet this town shows, cut into its frames (rows its animations, a frame a column).
  const cutSheets = new Map<string, Map<string, Pic>>();
  const framesOf = (id: string) => {
    let frames = cutSheets.get(id);
    if (frames) return frames;
    cutSheets.set(id, (frames = new Map()));
    const sheet = (SIDEKICK_SHEETS as Record<string, SidekickSheet>)[id];
    if (!sheet) throw new Error(`town bake: no sidekick sheet named "${id}"`);
    const img = unpng(readFileSync(join(APP, "src/town/sidekicks", `${id}.png`)));
    const cols = Math.max(...anims.map((a) => sheet.ms[a].length));
    if (img.w !== cols * sheet.w || img.h !== anims.length * sheet.h) throw new Error(`town bake: sidekicks/${id}.png isn't its sheet's size (npx tsx scripts/bake-sidekicks.ts)`);
    anims.forEach((a, row) =>
      sheet.ms[a].forEach((_, col) => {
        const data = new Uint8ClampedArray(sheet.w * sheet.h * 4);
        for (let y = 0; y < sheet.h; y++) data.set(img.data.subarray(((row * sheet.h + y) * img.w + col * sheet.w) * 4, ((row * sheet.h + y) * img.w + (col + 1) * sheet.w) * 4), y * sheet.w * 4);
        const px = { w: sheet.w, h: sheet.h, data };
        frames!.set(frameName(id, a, col), { sheet: id, at: new Set([COMMON]), px, hash: hashOf(`${px.w}x${px.h}:`, px.data), towns: new Set() });
      }),
    );
    return frames;
  };
  const sidekicks: Record<TownKind, number> = { player: 0, admin: 0 };
  TOWNS.forEach((t, ti) => {
    for (const id of towns[ti]!.sheets)
      for (const [name, p] of framesOf(id)) {
        p.towns.add(t);
        byName.set(name, p);
        sidekicks[t]++;
      }
  });
  const merge = <K extends "roofs" | "glows" | "anims" | "tops" | "rows">(k: K): Bake.TownBake[K] => {
    const all: Record<string, unknown> = {};
    for (const tb of towns)
      for (const [key, v] of Object.entries(tb[k])) {
        if (key in all && JSON.stringify(all[key]) !== JSON.stringify(v)) throw new Error(`town bake: ${k} "${key}" differs between the towns`);
        all[key] = v;
      }
    return all as Bake.TownBake[K];
  };

  // Pictures with the same pixels are stored once (a third of the roofs' sheets and a row's sides are another's): for every town that
  // draws any of them, in the one district that draws them (`COMMON` if more than one does). Then a file a page: each (district,
  // group, its towns)'s pictures packed as the atlas packs. A district's are one group, `FULL`.
  interface Stored {
    px: Px;
    sheet?: string;
    at: Set<string>;
    towns: Set<TownKind>;
    place: [file: number, x: number, y: number];
    /** Its place on its district's far copy (none: `COMMON`'s). */
    far: [file: number, x: number, y: number] | null;
  }
  const stored = new Map<string, Stored>();
  for (const p of byName.values()) {
    const s = stored.get(p.hash);
    if (!s) stored.set(p.hash, { px: p.px, sheet: p.sheet, at: new Set(p.at), towns: new Set(p.towns), place: [0, 0, 0], far: null });
    else {
      for (const t of p.towns) s.towns.add(t);
      for (const d of p.at) s.at.add(d);
    }
  }
  const districtOf = (s: Stored) => (s.at.size === 1 ? [...s.at][0]! : COMMON);
  const groupOf = (s: Stored) => (s.sheet ? `sidekick:${s.sheet}` : districtOf(s) === COMMON ? SHARED : FULL);
  const sets = new Map<string, Stored[]>();
  for (const s of stored.values()) {
    const key = `${districtOf(s)}|${groupOf(s)}|${TOWNS.filter((t) => s.towns.has(t)).join(",")}`;
    sets.set(key, [...(sets.get(key) ?? []), s]);
  }
  const files: TownFile[] = [];
  const rows: BakeResult["rows"] = [];
  const pngs: Buffer[] = [];
  let tWrite = 0;
  /**
   * One page of a packing (`pack`'s `at` and its page `pg`, `pw` x `ph`) as a file: as wide as its pictures reach with the atlas's
   * clear pixels round them, not the atlas's whole page (a small group is a small picture; one bigger than the atlas packs is a page
   * of its own, at its top left). Tells `placed` each picture on it and its top left; returns the file's index.
   */
  const writePage = (pics: Px[], at: [number, number, number][], pg: number, [pw, ph]: [number, number], file: Omit<TownFile, "name" | "w" | "h" | "bytes">, tag: string, placed: (i: number, x: number, y: number) => void): number => {
    let w = 1;
    pics.forEach((px, i) => {
      if (at[i]![0] === pg) w = Math.max(w, at[i]![1] + px.w + (at[i]![1] > 0 ? pad : 0));
    });
    w = Math.min(pw, w);
    const data = new Uint8Array(w * ph * 4);
    let n = 0;
    let pixels = 0;
    pics.forEach((px, i) => {
      const [p, x, y] = at[i]!;
      if (p !== pg) return;
      for (let j = 0; j < px.h; j++) data.set(px.data.subarray(j * px.w * 4, (j + 1) * px.w * 4), ((y + j) * w + x) * 4);
      placed(i, x, y);
      n++;
      pixels += px.w * px.h;
    });
    const tw = performance.now();
    const body = png(w, ph, data, level);
    tWrite += performance.now() - tw;
    rows.push({ file: files.length, pictures: n, pixels });
    files.push({ name: `${slug(file.group)}.${file.district}${tag}.${hashOf(`${w}x${ph}:`, data).slice(0, 12)}.png`, ...file, w, h: ph, bytes: body.length });
    pngs.push(body);
    return files.length - 1;
  };
  for (const key of [...sets.keys()].sort()) {
    const list = sets.get(key)!;
    const [district, group, ts] = key.split("|") as [string, string, string];
    const fileTowns = ts.split(",") as TownKind[];
    const only = fileTowns.length < TOWNS.length ? `.${fileTowns.join("-")}` : "";
    const { at, pages } = pack(list.map((s) => [s.px.w, s.px.h] as const));
    pages.forEach((size, pg) => writePage(list.map((s) => s.px), at, pg, size, { group, district, towns: fileTowns }, only, (i, x, y) => (list[i]!.place = [files.length, x, y])));
  }
  // The far copies, after every full file (so the full ones' indexes are the first): each district's full page's pictures, halved.
  const fullFiles = files.length;
  for (const key of [...sets.keys()].sort()) {
    const list = sets.get(key)!;
    const [district, , ts] = key.split("|") as [string, string, string];
    if (district === COMMON) continue;
    const fileTowns = ts.split(",") as TownKind[];
    const halves = list.map((s) => halve(s.px));
    const { at, pages } = pack(halves.map((h) => [h.w, h.h] as const));
    pages.forEach((size, pg) => writePage(halves, at, pg, size, { group: FAR, district, far: true, towns: fileTowns }, fileTowns.length < TOWNS.length ? `.${fileTowns.join("-")}` : "", (i, x, y) => (list[i]!.far = [files.length, x, y])));
  }
  const pictures: TownManifest["pictures"] = {};
  for (const [name, p] of byName) {
    const s = stored.get(p.hash)!;
    pictures[name] = s.far ? [...s.place, p.px.w, p.px.h, ...s.far] : [...s.place, p.px.w, p.px.h];
  }
  const manifest: TownManifest = { v: 5, start, files, pictures, roofs: merge("roofs"), glows: merge("glows"), anims: merge("anims"), tops: merge("tops"), rows: merge("rows") };
  const manifestText = JSON.stringify(manifest);
  const manifestName = `manifest.${hashOf(manifestText).slice(0, 12)}.json`;
  const index = new Map(Object.keys(pictures).map((n, i) => [n, i]));
  const order = { manifest: manifestName, ...Object.fromEntries(TOWNS.map((t, ti) => [t, towns[ti]!.order.map((n) => index.get(n)!)])) } as TownOrder;
  const tPack = performance.now() - t0 - tLoad - tPaint - tWrite;

  const tw = performance.now();
  if (!doubled) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  files.forEach((f, i) => writeFileSync(join(out, f.name), pngs[i]!));
  writeFileSync(join(out, manifestName), manifestText);
  if (!doubled) writeFileSync(join(out, "order.json"), JSON.stringify(order));
  tWrite += performance.now() - tw;

  /** The files that `keep`: how many, their pictures' pixels and their bytes. */
  const sum = (keep: (f: TownFile, i: number) => boolean): Sum => ({
    files: files.filter(keep).length,
    pixels: rows.reduce((n, r) => n + (keep(files[r.file]!, r.file) ? r.pixels : 0), 0),
    bytes: files.reduce((n, f, i) => n + (keep(f, i) ? f.bytes : 0), 0),
  });
  const full = (f: TownFile) => !f.far;
  const totals: BakeResult["totals"] = {
    names: byName.size,
    stored: stored.size,
    ...sum(full),
    far: sum((f) => !full(f)),
    districts: Object.fromEntries(
      [...districts, COMMON].map((d) => [d, { ...sum((f) => full(f) && f.district === d), pictures: rows.reduce((n, r) => n + (r.file < fullFiles && files[r.file]!.district === d ? r.pictures : 0), 0), far: sum((f) => !full(f) && f.district === d) }]),
    ),
    towns: Object.fromEntries(
      TOWNS.map((t, ti) => {
        const ahead = new Set(aheadOf(manifest, t));
        return [t, { names: towns[ti]!.pictures.size + sidekicks[t], ...sum((f) => full(f) && f.towns.includes(t)), ahead: sum((_, i) => ahead.has(i)) }];
      }),
    ) as BakeResult["totals"]["towns"],
  };
  return { manifest, manifestName, inputs, order, rows, totals, ms: { load: tLoad, paint: tPaint, pack: tPack, write: tWrite, total: performance.now() - t0 } };
}

/**
 * The bake's report: a line a file (its group, its district, who draws it, its pictures, pixels and bytes; the far copies last), a
 * line a district, then the totals and the time.
 */
export function report(r: BakeResult): string {
  const mp = (n: number) => (n / 1e6).toFixed(2).padStart(6);
  const kb = (n: number) => (n / 1024).toFixed(0).padStart(6);
  const mb = (n: number) => (n / 1e6).toFixed(2);
  const lines = [`${"file".padEnd(58)} towns          pictures  pixels (M)      KB`];
  for (const row of r.rows) {
    const f = r.manifest.files[row.file]!;
    lines.push(`${f.name.padEnd(58)} ${f.towns.join("+").padEnd(13)} ${String(row.pictures).padStart(9)}  ${mp(row.pixels).padStart(10)}  ${kb(f.bytes)}`);
  }
  const t = r.totals;
  lines.push(`${"district".padEnd(18)} files  pictures  pixels (M)      KB   far: files  pixels (M)      KB`);
  for (const [d, s] of Object.entries(t.districts))
    lines.push(`${`${d}${d === r.manifest.start ? " (start)" : ""}`.padEnd(18)} ${String(s.files).padStart(5)} ${String(s.pictures).padStart(9)}  ${mp(s.pixels).padStart(10)}  ${kb(s.bytes)}   ${String(s.far.files).padStart(10)}  ${mp(s.far.pixels).padStart(10)}  ${kb(s.far.bytes)}`);
  lines.push(`all: ${t.files} files, ${t.names} pictures by name (${t.stored} stored: the same pixels once), ${mp(t.pixels).trim()} M pixels, ${mb(t.bytes)} MB; and ${t.far.files} far copies, ${mp(t.far.pixels).trim()} M pixels, ${mb(t.far.bytes)} MB`);
  for (const k of TOWNS) {
    const s = t.towns[k];
    lines.push(`${k === "admin" ? "an admin" : "a player"}'s town: ${s.files} files, ${s.names} pictures, ${mp(s.pixels).trim()} M pixels, ${mb(s.bytes)} MB; its start, ${COMMON} and the rest from afar: ${s.ahead.files} files, ${mp(s.ahead.pixels).trim()} M pixels, ${mb(s.ahead.bytes)} MB`);
  }
  lines.push(`${r.manifestName} ${(JSON.stringify(r.manifest).length / 1024).toFixed(0)} KB; baked in ${(r.ms.total / 1000).toFixed(1)} s (bundling ${(r.ms.load / 1000).toFixed(1)}, painting ${(r.ms.paint / 1000).toFixed(1)}, packing ${(r.ms.pack / 1000).toFixed(1)}, PNGs and writing ${(r.ms.write / 1000).toFixed(1)})`);
  return lines.join("\n");
}

if (process.argv[1]?.endsWith("bake-town.ts")) console.log(report(await bakeTown(process.argv[2], 9, process.argv[3] === "doubled")));
