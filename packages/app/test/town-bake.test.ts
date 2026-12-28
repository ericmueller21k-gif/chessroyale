import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { BOSS_ADMIN_FIRST } from "@chessroyale/core";
import { FAR, FULL, SHARED, TOWNS, bakeTown, type BakeResult, type TownKind, type TownManifest, type TownOrder } from "../../../scripts/bake-town.ts";
import { unpng } from "../../../scripts/png.ts";
import { DISTRICTS, START_DISTRICT, districtAt } from "../src/town/districts.ts";
import { BAKED_NAME, COMMON, aheadOf, filesOf, halfOf, manifestFrom } from "../src/town/manifest.ts";
import { ATLAS } from "../src/town/paint.ts";
import { BOSS_ART, SHEET_ANIMS, sidekickFrame } from "../src/town/pictures.ts";
import { hasTownBoss, type HomeId } from "../src/town/world.ts";
import { SIDEKICK_SHEETS, type SidekickSheet } from "../src/town/sidekick-sheets.ts";
import PLAN from "../src/town/street-plan.json" with { type: "json" };

/**
 * The build bakes Chess Town's pictures (Nov 28, the town's structure, phase 1a: scripts/bake-town.ts, docs/decisions/2026-11-28-town-bake.md).
 * Every picture the town's loading screen keeps (town/pictures.ts: the list render.ts `plan` reads), painted here by the device's
 * painting code, is in the baked files pixel for pixel, at the place the manifest gives it, in a player's town and an admin's; with it
 * the roofs' and glows' pieces, the animations' frame times and the boxes' tops. And each frame of each sidekick the town shows (phase
 * 1c), cut from its sheet. (That the device's canvases are this list's pictures, in this order: e2e/perf.spec.ts, by the town's own
 * picture hash.) Phase 4, job B (Nov 29, docs/ideas/town-districts.md): the files are by district, a full page each, each with a half-size far copy.
 */
let dir = "";
let baked: BakeResult;
let manifest: TownManifest;
let order: TownOrder;
const pages = new Map<number, { w: number; h: number; data: Uint8Array }>();

const page = (i: number) => {
  let p = pages.get(i);
  if (!p) pages.set(i, (p = unpng(readFileSync(join(dir, manifest.files[i]!.name)))));
  return p;
};

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "town-bake-test-"));
  baked = await bakeTown(dir);
  manifest = JSON.parse(readFileSync(join(dir, baked.manifestName), "utf8")) as TownManifest;
  order = JSON.parse(readFileSync(join(dir, "order.json"), "utf8")) as TownOrder;
}, 180_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("the build bakes Chess Town's pictures (Nov 28, phase 1a)", () => {
  for (const kind of TOWNS)
    it(`${kind === "admin" ? "an admin" : "a player"}'s town: every picture its loading screen keeps is in the baked files, pixel for pixel, with its roofs' and glows' pieces, its animations' times and its boxes' tops`, { timeout: 180_000 }, async () => {
      // This town's list, painted here (the device's own painting code, as this test's modules have it: not the bake's bundle).
      vi.resetModules();
      vi.doMock("../src/town/admin-town.ts", () => ({ ADMIN_TOWN: kind === "admin" }));
      const { bakeList } = await import("../src/town/bake.ts");
      const { GLOW_GAP } = await import("../src/town/paint-jobs.ts");
      const want = bakeList();
      // (Phase 3: 1,711 a player's, 1,874 an admin's. Until then, with every wall again a step darker and every roof once a camera
      // quarter, over 2,400.)
      expect(want.pictures.size, "pictures by name").toBeGreaterThan(1500);
      // Phase 3: no picture comes a step darker (the shader takes the step), and a roof is one painting a building: a name a box's
      // art, on one sheet (none of today's roofs needs a second).
      expect([...want.pictures.keys()].filter((n) => /#\d+d$/.test(n)), "pictures a step darker").toEqual([]);
      const roofSheets = [...want.pictures.keys()].filter((n) => n.startsWith("roof:"));
      expect(roofSheets.filter((n) => !/^roof:[^:/]+\/0$/.test(n)), "a roof's sheets: one a box's art").toEqual([]);
      expect(roofSheets.length).toBe(Object.values(want.roofs).filter((r) => r.length > 0).length);
      const names = Object.keys(manifest.pictures);
      let missing = 0;
      let differ = 0;
      let elsewhere = 0;
      const bad: string[] = [];
      const astray: string[] = [];
      for (const [name, { px }] of want.pictures) {
        const at = manifest.pictures[name];
        if (!at) {
          missing++;
          continue;
        }
        const [f, x, y, w, h] = at;
        // (On a file this town fetches.)
        if (!manifest.files[f]!.towns.includes(kind)) elsewhere++;
        // (Phase 4: on a file of the district this town draws it in, or of common's: a district's files and common's are all it draws.)
        if (!at.length || ![...want.pictures.get(name)!.at].every((d) => [d, COMMON].includes(manifest.files[f]!.district))) astray.push(name);
        const pg = page(f);
        let same = w === px.w && h === px.h && x + w <= pg.w && y + h <= pg.h;
        for (let j = 0; same && j < h; j++) {
          const a = Buffer.from(pg.data.buffer, pg.data.byteOffset + ((y + j) * pg.w + x) * 4, w * 4);
          const b = Buffer.from(px.data.buffer, px.data.byteOffset + j * w * 4, w * 4);
          same = a.equals(b);
        }
        if (!same && differ++ < 5) bad.push(name);
      }
      expect(missing, "pictures not in the manifest").toBe(0);
      expect(differ, `pictures whose baked pixels differ (${bad.join(", ")})`).toBe(0);
      expect(elsewhere, "pictures on a file this town doesn't fetch").toBe(0);
      expect(astray, "pictures on a file of a district that doesn't draw them").toEqual([]);
      // The loading screen's own order (the device's canvases, a name again where it paints one picture twice).
      expect(order[kind].map((i) => names[i])).toEqual(want.order);
      expect(want.order.length).toBeGreaterThanOrEqual(want.pictures.size);
      // What the renderer needs beside the pixels: each as this town works it out.
      for (const k of ["roofs", "glows", "anims", "tops", "rows"] as const) {
        expect(Object.keys(want[k]).length, k).toBeGreaterThan(k === "rows" ? 15 : 50);
        for (const [key, v] of Object.entries(want[k])) if (JSON.stringify(manifest[k][key]) !== JSON.stringify(v)) throw new Error(`${k} "${key}" differs`);
      }
      // A roof's pieces (one a face) lie on its sheet (its `/<n>` picture), a glow's on its own picture.
      for (const [roof, f] of Object.entries(want.roofs))
        for (let j = 0; j < f.length; j += 7) {
          const sheet = manifest.pictures[`${roof}/${f[j]}`]!;
          expect(f[j + 1]! + f[j + 3]! <= sheet[3] && f[j + 2]! + f[j + 4]! <= sheet[4], `${roof}: a piece on its sheet`).toBe(true);
        }
      let pieces = 0;
      let glowsOff = 0;
      for (const [glow, g] of Object.entries(want.glows)) {
        const sheet = manifest.pictures[glow];
        expect(!!sheet, `${glow}: a picture only with pieces`).toBe(g.length > 0);
        for (let j = 0; sheet && j < g.length; j += 7) expect(g[j]! + g[j + 2]! <= sheet[3] && g[j + 1]! + g[j + 3]! <= sheet[4], `${glow}: a piece on its sheet`).toBe(true);
        // (Nov 26; here from the paint workers' test, gone with them: none of a glow's pieces within GLOW_GAP of another, the atlas's
        // own padding, so a smoothed draw of one reads clear pixels round it; and nothing drawn outside the pieces.)
        const px = want.pictures.get(glow)?.px;
        if (!px) continue;
        const own = new Int32Array(px.w * px.h).fill(-1);
        for (let k = 0; k < g.length; k += 7) {
          pieces++;
          const [sx, sy, w, h] = g.slice(k, k + 4) as [number, number, number, number];
          for (let y = Math.max(0, sy - GLOW_GAP); y < Math.min(px.h, sy + h + GLOW_GAP); y++)
            for (let x = Math.max(0, sx - GLOW_GAP); x < Math.min(px.w, sx + w + GLOW_GAP); x++) {
              if (x >= sx && y >= sy && x < sx + w && y < sy + h) own[y * px.w + x] = k;
              else if (own[y * px.w + x] !== -1) glowsOff++;
            }
        }
        for (let i = 0; i < own.length; i++) if (own[i]! < 0 && px.data[i * 4 + 3]) glowsOff++;
      }
      expect(pieces, "the glows' pieces").toBeGreaterThan(2000);
      expect(glowsOff, "glow pieces too near another, or pixels outside a glow's pieces").toBe(0);
      // The sidekicks' frames (phase 1c): every frame of every sheet this town shows is a picture of its own, the sheet's pixels
      // exactly (the device used to fetch the sheet and cut it), on a file of that sidekick's that this town fetches. Named by the
      // sheet's name in SIDEKICK_SHEETS: Rivet's is `timber`, whatever his art's id (an admin's town never drew him until this).
      expect(want.sheets.length).toBeGreaterThanOrEqual(14);
      expect(want.sheets.includes("timber"), "Rivet, Timber's kid: in an admin's town only").toBe(kind === "admin");
      let frames = 0;
      for (const id of want.sheets) {
        const sheet = (SIDEKICK_SHEETS as Record<string, SidekickSheet>)[id]!;
        const src = unpng(readFileSync(new URL(`../src/town/sidekicks/${id}.png`, import.meta.url)));
        SHEET_ANIMS.forEach((anim, row) =>
          sheet.ms[anim].forEach((_, col) => {
            frames++;
            const name = sidekickFrame(id, anim, col);
            const at = manifest.pictures[name];
            if (!at) throw new Error(`${name}: not in the manifest`);
            const [f, x, y, w, h] = at;
            const file = manifest.files[f]!;
            expect([file.group, file.district, file.towns.includes(kind), w, h], name).toEqual([`sidekick:${id}`, COMMON, true, sheet.w, sheet.h]);
            const pg = page(f);
            for (let j = 0; j < h; j++) {
              const a = Buffer.from(pg.data.buffer, pg.data.byteOffset + ((y + j) * pg.w + x) * 4, w * 4);
              const b = Buffer.from(src.data.buffer, src.data.byteOffset + ((row * sheet.h + j) * src.w + col * sheet.w) * 4, w * 4);
              if (!a.equals(b)) throw new Error(`${name}: not its sheet's pixels (row ${j})`);
            }
          }),
        );
      }
      expect(frames, "sidekick frames").toBeGreaterThan(800);
      expect(want.pictures.size + frames, "the town's pictures by name: painted, and the sidekicks' frames").toBe(baked.totals.towns[kind].names);
      vi.doUnmock("../src/town/admin-town.ts");
    });

  it("each file (a far copy too) is named by its group, its district and its pixels, holds its pictures as the atlas packs them (clear pixels round each, nothing else on the page), and no town fetches a file it draws nothing of", () => {
    const { pad, big, page: side } = ATLAS;
    const on = new Map<number, Set<string>>();
    for (const [f, x, y, w, h, ff, fx, fy] of Object.values(manifest.pictures)) {
      on.set(f, (on.get(f) ?? new Set()).add(`${x},${y},${w},${h}`));
      // (On its district's far copy: half its size, each side rounded up.)
      if (ff !== undefined) on.set(ff, (on.get(ff) ?? new Set()).add(`${fx},${fy},${halfOf(w)},${halfOf(h)}`));
    }
    manifest.files.forEach((file, i) => {
      expect(file.name, "a group's name, a district's, a hash, .png").toMatch(/^[a-z0-9-]+\.[a-z0-9-]+(\.(player|admin))?\.[0-9a-f]{12}\.png$/);
      expect(file.name.startsWith(`${file.group.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.${file.district}.`), `${file.name}: named by its group and its district`).toBe(true);
      expect(file.group === FAR, `${file.name}: a far copy named as one`).toBe(!!file.far);
      expect(file.name.includes(`.${file.towns[0]}.`), `${file.name}: named by its one town`).toBe(file.towns.length === 1);
      expect(file.towns.length).toBeGreaterThan(0);
      const pg = page(i);
      expect([pg.w, pg.h, file.bytes]).toEqual([file.w, file.h, readFileSync(join(dir, file.name)).length]);
      expect(file.name, "named by its pixels").toContain(createHash("sha256").update(`${pg.w}x${pg.h}:`).update(pg.data).digest("hex").slice(0, 12));
      expect(pg.w <= side && pg.h <= side || on.get(i)!.size === 1, `${file.name}: no bigger than an atlas page`).toBe(true);
      // Each picture's box grown by the atlas's padding: none overlaps another's picture, and nothing is drawn outside the pictures.
      const own = new Int32Array(pg.w * pg.h).fill(-1);
      const rects = [...on.get(i)!].map((r) => r.split(",").map(Number) as [number, number, number, number]);
      rects.forEach(([x, y, w, h], k) => {
        if (w > big || h > big) expect([x, y, w, h, rects.length], `${file.name}: a big picture alone on a page its size`).toEqual([0, 0, pg.w, pg.h, 1]);
        else expect(x >= pad && y >= pad && x + w + pad <= pg.w && y + h + pad <= pg.h, `${file.name}: padded inside its page`).toBe(true);
        for (let yy = y; yy < y + h; yy++) own.fill(k, yy * pg.w + x, yy * pg.w + x + w);
      });
      let near = 0;
      rects.forEach(([x, y, w, h], k) => {
        for (let yy = Math.max(0, y - pad); yy < Math.min(pg.h, y + h + pad); yy++)
          for (let xx = Math.max(0, x - pad); xx < Math.min(pg.w, x + w + pad); xx++) {
            const o = own[yy * pg.w + xx]!;
            if (o >= 0 && o !== k) near++;
          }
      });
      expect(near, `${file.name}: pictures within the padding of another`).toBe(0);
      let stray = 0;
      for (let p = 0; p < own.length; p++) if (own[p]! < 0 && pg.data[p * 4 + 3]) stray++;
      expect(stray, `${file.name}: pixels drawn outside its pictures`).toBe(0);
    });
    // A boss in the game for admins first (its home's front, the figure out front) is on an admin's file; a player's town fetches none of it.
    // (Bramble has no home yet: docs/areas/bosses.md, "Bramble on screen".)
    const groupsOf = (kind: TownKind) => new Set(filesOf(manifest, kind).map((i) => manifest.files[i]!.group));
    for (const id of BOSS_ADMIN_FIRST.filter((b) => b !== "bramble")) {
      const its = [`house-${id}#0`, `${id}#0`].flatMap((n) => (manifest.pictures[n] ? [manifest.files[manifest.pictures[n][0]]!.towns] : []));
      expect([its.length > 0, its.filter((t) => String(t) !== "admin")], id).toEqual([true, []]);
    }
    for (const g of [FULL, SHARED, "sidekick:boingo"]) expect(groupsOf("player").has(g), g).toBe(true);
    // (Rivet's and Tick's frames, the admins-first bosses' kids: an admin's files.)
    for (const g of ["sidekick:timber", "sidekick:blitz"]) expect([groupsOf("admin").has(g), groupsOf("player").has(g)], g).toEqual([true, false]);
    // The printed totals are the files': the full pages', and the far copies' apart.
    const full = manifest.files.filter((f) => !f.far);
    expect(baked.totals.bytes).toBe(full.reduce((s, f) => s + f.bytes, 0));
    expect(baked.totals.files).toBe(full.length);
    expect([baked.totals.far.files, baked.totals.far.bytes]).toEqual([manifest.files.length - full.length, manifest.files.reduce((s, f) => s + (f.far ? f.bytes : 0), 0)]);
    expect(baked.totals.names).toBe(Object.keys(manifest.pictures).length);
  });

  it("the districts (phase 4): every square of the plan is in exactly one; every file is in one of them or in common, one full page a district and its towns, a home on its lot's; the start district is the start square's", () => {
    const N = PLAN.size;
    const cover = new Uint8Array(N * N);
    for (const d of DISTRICTS) for (const [c0, r0, c1, r1] of d.squares) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cover[r * N + c]!++;
    expect([...cover].filter((n) => n !== 1).length, "squares in no district, or in two").toBe(0);
    const ids = DISTRICTS.map((d) => d.id);
    expect(new Set(ids).size, "each district's id its own").toBe(ids.length);
    // (East-west the plan wraps; off the north edge, where the Colosseum's ring runs, the edge's district.)
    expect([districtAt(-1, 5), districtAt(N, 5), districtAt(20, N + 2)]).toEqual([districtAt(N - 1, 5), districtAt(0, 5), districtAt(20, N - 1)]);
    expect([manifest.start, START_DISTRICT]).toEqual([districtAt(PLAN.start.c, PLAN.start.r), manifest.start]);
    expect(manifest.files.filter((f) => ![...ids, COMMON].includes(f.district)).map((f) => f.name), "files in no district of the plan").toEqual([]);
    // One full page a district and its towns (Nov 29: until then a page a home, a row, the park…, 66 files a player's town), so adding
    // a building changes its district's file and no other. A home's front is on its lot's district's.
    const fulls = manifest.files.filter((f) => !f.far && f.district !== COMMON);
    expect(fulls.filter((f) => f.group !== FULL).map((f) => f.name), "a district's files that aren't its full page").toEqual([]);
    expect(new Set(fulls.map((f) => `${f.district}|${f.towns}`)).size, "one a district and its towns (none needs a second page)").toBe(fulls.length);
    expect(new Set(fulls.map((f) => f.district)).size, "every district has one").toBe(ids.length);
    const fileOf = (name: string) => manifest.files[manifest.pictures[name]?.[0] ?? -1];
    const homes = PLAN.lots.filter((l) => l.kind === "home" && fileOf(`house-${l.id}#0`));
    expect(homes.length).toBeGreaterThan(15);
    // (Job C: a home with nobody of its own out front (a stand-in's, or no figure) shows its own picture as its face, on its chip and the
    // map: that first frame is common's, in whole wherever you stand. So is every boss's first frame.)
    const ownFace = (id: string) => !hasTownBoss({ id: id as HomeId });
    for (const h of homes) expect(fileOf(`house-${h.id}#0`)!.district, `house-${h.id}`).toBe(ownFace(h.id) ? COMMON : districtAt(h.c0 + (h.w - 1) / 2, h.r0 + (h.d - 1) / 2));
    expect(homes.filter((h) => ownFace(h.id)).map((h) => h.id).sort(), "the homes whose own picture is their face").toEqual(["recluse", "tower", "zebra"]);
    for (const [id, ch] of Object.entries(BOSS_ART)) if (manifest.pictures[`${ch.id}#0`]) expect(fileOf(`${ch.id}#0`)!.district, `${id}'s face`).toBe(COMMON);
    // (And each place's top row, where its name stands: the first row of its first frame with anything drawn, as the device used to read it.)
    expect(Object.keys(manifest.rows).length).toBeGreaterThan(15);
    for (const h of homes) {
      const [f, x, y, w, hh] = manifest.pictures[`house-${h.id}#0`]!;
      const pg = page(f);
      let row = 0;
      while (row < hh && !Array.from({ length: w }, (_, i) => pg.data[((y + row) * pg.w + x + i) * 4 + 3]).some(Boolean)) row++;
      expect(manifest.rows[`house-${h.id}`], `house-${h.id}'s top row`).toBe(row);
    }
    expect(fileOf("house-grex#0")!.name).toMatch(/^full\.park-e\.[0-9a-f]{12}\.png$/);
    // What more than one district draws (the lamps, most hedges, a building that stands in two) is common's, one page; the sidekicks'
    // frames, a page a sidekick, are the rest of it. (A hedge only one garden has is its district's.)
    expect(manifest.files.filter((f) => f.group === SHARED && f.district !== COMMON).map((f) => f.name)).toEqual([]);
    expect(manifest.files.filter((f) => f.district === COMMON && f.group !== SHARED && !f.group.startsWith("sidekick:")).map((f) => f.name), "common's other files").toEqual([]);
    expect(manifest.files[manifest.pictures["glow:park-lamp"]?.[0] ?? -1]?.group, "the lamps' glow").toBe(SHARED);
    // The printed lines a district: its files', and nothing left out.
    const sums = Object.values(baked.totals.districts);
    expect(Object.keys(baked.totals.districts)).toEqual([...ids, COMMON]);
    expect([sums.reduce((s, d) => s + d.files, 0), sums.reduce((s, d) => s + d.bytes, 0), sums.reduce((s, d) => s + d.far.bytes, 0)]).toEqual([baked.totals.files, baked.totals.bytes, baked.totals.far.bytes]);
  });

  it("the far copies (phase 4): each district's pictures again at half size, one file a district and its towns, none of common's; each pixel the mean of the 2 x 2 of the picture's it covers (premultiplied), pixel for pixel", () => {
    const fars = manifest.files.filter((f) => f.far);
    expect(fars.map((f) => f.district).filter((d) => d === COMMON), "far copies of common's").toEqual([]);
    expect(new Set(fars.map((f) => `${f.district}|${f.towns}`)).size, "one a district and its towns (none needs a second page)").toBe(fars.length);
    expect(new Set(fars.map((f) => f.district)).size, "every district has one").toBe(DISTRICTS.length);
    let checked = 0;
    const bad: string[] = [];
    for (const [name, [f, x, y, w, h, ff, fx, fy]] of Object.entries(manifest.pictures)) {
      const file = manifest.files[f]!;
      expect(ff !== undefined, `${name}: on a far copy unless it's common's`).toBe(file.district !== COMMON);
      if (ff === undefined || fx === undefined || fy === undefined) continue;
      expect([manifest.files[ff]!.far, manifest.files[ff]!.district, manifest.files[ff]!.towns], `${name}: its far copy is its district's, for its file's towns`).toEqual([true, file.district, file.towns]);
      const pg = page(f);
      const far = page(ff);
      let same = true;
      for (let j = 0; same && j < halfOf(h); j++)
        for (let i = 0; same && i < halfOf(w); i++) {
          // (The mean of the premultiplied pixels: each color weighed by its alpha. Past an odd edge: clear.)
          const sum = [0, 0, 0, 0];
          for (let yy = 2 * j; yy < Math.min(h, 2 * j + 2); yy++)
            for (let xx = 2 * i; xx < Math.min(w, 2 * i + 2); xx++) {
              const o = ((y + yy) * pg.w + x + xx) * 4;
              const a = pg.data[o + 3]!;
              for (let k = 0; k < 3; k++) sum[k]! += pg.data[o + k]! * a;
              sum[3]! += a;
            }
          const alpha = Math.round(sum[3]! / 4);
          const want = alpha ? [Math.round(sum[0]! / sum[3]!), Math.round(sum[1]! / sum[3]!), Math.round(sum[2]! / sum[3]!), alpha] : [0, 0, 0, 0];
          const o = ((fy + j) * far.w + fx + i) * 4;
          same = want.every((v, k) => far.data[o + k] === v);
        }
      checked++;
      if (!same && bad.length < 5) bad.push(name);
    }
    expect(bad, "pictures whose far copy isn't their 2 x 2 mean").toEqual([]);
    // (Job C: 1,453, the places' faces common's now. Until then over 1,500.)
    expect(checked, "pictures with a far copy").toBeGreaterThan(1400);
    // The far copies are a quarter of their districts' pixels (a little over: odd sides round up).
    const fullPx = Object.entries(baked.totals.districts).reduce((s, [d, t]) => s + (d === COMMON ? 0 : t.pixels), 0);
    expect(baked.totals.far.pixels / fullPx).toBeGreaterThan(0.25);
    expect(baked.totals.far.pixels / fullPx).toBeLessThan(0.27);
    // What a town's first frame and far views need (manifest.ts `aheadOf`: what its loading card will wait for once the app loads by
    // district): the start district's and common's pages, no other district's, and the far copy of every picture of another district's.
    // Fewer pixels than every page (and no more files: a far copy for each full page left out).
    for (const kind of TOWNS) {
      const all = filesOf(manifest, kind);
      const ahead = new Set(aheadOf(manifest, kind));
      const near = (i: number) => [manifest.start, COMMON].includes(manifest.files[i]!.district);
      expect([...ahead].filter((i) => !manifest.files[i]!.far)).toEqual(all.filter(near));
      for (const [name, [f, , , , , ff]] of Object.entries(manifest.pictures)) if (all.includes(f) && !near(f) && !ahead.has(ff!)) throw new Error(`${name}: its far copy isn't among ${kind}'s files ahead`);
      expect([...ahead].filter((i) => !manifest.files[i]!.towns.includes(kind) || (manifest.files[i]!.far && near(i)))).toEqual([]);
      expect(baked.totals.towns[kind].ahead.bytes).toBe([...ahead].reduce((s, i) => s + manifest.files[i]!.bytes, 0));
      expect(ahead.size).toBeLessThanOrEqual(all.length);
      expect(baked.totals.towns[kind].ahead.pixels).toBeLessThan(baked.totals.towns[kind].pixels * 0.6);
    }
  });

  it("the manifest is named by its contents (phase 1b: the build hands the app that name), reads as the app reads one, and every file is named as the service worker keeps one", () => {
    const text = readFileSync(join(dir, baked.manifestName), "utf8");
    expect(baked.manifestName).toBe(`manifest.${createHash("sha256").update(text).digest("hex").slice(0, 12)}.json`);
    expect(order.manifest, "order.json names it (a check's and a tool's way in)").toBe(baked.manifestName);
    expect(manifestFrom(JSON.parse(text)), "the app's own check of a manifest (town/manifest.ts)").toEqual(manifest);
    for (const name of [baked.manifestName, ...manifest.files.map((f) => f.name)]) expect(BAKED_NAME.test(name), name).toBe(true);
    // A player's town's pages: what its loading screen fetches (its fourteen sidekicks' among them since phase 1c; none of an admin's
    // own, and no far copy: until the app loads by district, it loads every page as before).
    const fetched = filesOf(manifest, "player").map((i) => manifest.files[i]!);
    expect(fetched.filter((f) => f.far)).toEqual([]);
    // (36 since Nov 29, a page a district: fewer than the 48 of a page a group's, so no more requests and decodes under the loading card.)
    expect(fetched.length).toBeGreaterThan(20);
    expect(fetched.length, "a player's town's files").toBeLessThan(48);
    // (14 kids, and the shop's sign pawn since Dec 17, facing right and left: shop-penguin.ts.)
    expect(fetched.filter((f) => f.group.startsWith("sidekick:")).length).toBe(16);
    expect(fetched.filter((f) => !f.towns.includes("player"))).toEqual([]);
    // (The bake's inputs, for the dev server: the list's module and a house's among them.)
    expect(baked.inputs.some((p) => p.endsWith("/src/town/pictures.ts")) && baked.inputs.some((p) => p.includes("/src/town/houses/"))).toBe(true);
  });
});
