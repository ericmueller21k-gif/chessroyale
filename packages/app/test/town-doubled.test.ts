import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TOWN_PICTURES } from "@chessroyale/core";
import { bakeTown, type BakeResult } from "../../../scripts/bake-town.ts";
import { Districts, type DistrictPort } from "../src/town/district-load.ts";
import { COMMON, TOWNS, districtFiles, filesOf, manifestFrom } from "../src/town/manifest.ts";
import { FileRoom } from "../src/town/paint-gl.ts";
import { doublePlan } from "../src/town/plan.ts";
import BASE from "../src/town/street-plan.json" with { type: "json" };

/**
 * The test plan: the town twice, side by side (Nov 29, the town's structure, phase 4, job D: docs/ideas/town-districts.md; plan.ts
 * `doublePlan`, `?towndouble`). Its plan, its bake (the second half's pictures its own files), and the room its loading card's files
 * take on the atlas from anywhere in it: what `TOWN_PICTURES.atlasPages` must be for a town that size.
 */
const PLAN = doublePlan(BASE);
const S = BASE.size;

describe("the town doubled: its plan (plan.ts doublePlan)", () => {
  it("is twice as wide and as deep, every square in exactly one district, the second half's a copy of the first's one width east", () => {
    expect([PLAN.size, PLAN.depth, PLAN.span, PLAN.ground.length, new Set(PLAN.ground.map((l) => l.length))]).toEqual([2 * S, S, S, S, new Set([2 * S])]);
    const of = new Map<number, string>();
    for (const d of PLAN.districts) for (const [c0, r0, c1, r1] of d.squares) for (let r = r0!; r <= r1!; r++) for (let c = c0!; c <= c1!; c++) expect(of.has(r * 2 * S + c), `(${c}, ${r}) in two districts`).toBe(false), of.set(r * 2 * S + c, d.id);
    expect(of.size).toBe(2 * S * S);
    expect(PLAN.districts.map((d) => d.id)).toEqual([...BASE.districts.map((d) => d.id), ...BASE.districts.map((d) => `${d.id}-2`)]);
    for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) expect(of.get(r * 2 * S + c + S)).toBe(`${of.get(r * 2 * S + c)}-2`);
  });
  it("has each lot and prop again, marked as the copy's; a home's lot there is a building only (no second home, statue or start)", () => {
    const copies = PLAN.lots.filter((l) => l.copy);
    expect(copies.length).toBe(BASE.lots.length);
    expect(PLAN.lots.filter((l) => l.kind === "home").map((l) => l.id)).toEqual(BASE.lots.filter((l) => l.kind === "home").map((l) => l.id));
    expect(copies.filter((l) => l.twin).map((l) => [l.id, l.kind, l.c0])).toEqual(BASE.lots.filter((l) => l.kind === "home").map((l) => [l.id, "house", l.c0 + S]));
    expect(PLAN.props.filter((q) => q.copy).length).toBe(BASE.props.filter((q) => q.kind !== "statue").length);
    expect(PLAN.props.filter((q) => q.kind === "statue").length).toBe(BASE.props.filter((q) => q.kind === "statue").length);
    expect([PLAN.start, PLAN.park.tables.length]).toEqual([BASE.start, 2 * BASE.park.tables.length]);
  });
});

describe("the town doubled: its bake and its room on the atlas", () => {
  let dir = "";
  let baked: BakeResult;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "town-doubled-"));
    // (The quickest PNGs: the pixels and the files' sizes on the atlas are the same.)
    baked = await bakeTown(dir, 1, true);
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("files each half's pictures apart: every district of the second half has its own full page and far copy, most of its twin's pixels, and no picture of a copy shares a place with the art it copies", () => {
    const m = baked.manifest;
    expect(manifestFrom(JSON.parse(JSON.stringify(m)))).not.toBeNull();
    const t = baked.totals.districts;
    for (const d of BASE.districts) {
      const [a, b] = [t[d.id]!, t[`${d.id}-2`]!];
      expect(b.files, `${d.id}-2's full pages`).toBeGreaterThanOrEqual(1);
      expect(b.far.files, `${d.id}-2's far copies`).toBeGreaterThanOrEqual(1);
      // (A copy has its homes' buildings, not their bosses or the homes only one town draws: at least half its twin's pixels.)
      expect(b.pixels / a.pixels, `${d.id}-2's pixels against ${d.id}'s`).toBeGreaterThan(0.5);
    }
    const first = BASE.districts.reduce((n, d) => n + t[d.id]!.pixels, 0);
    const second = BASE.districts.reduce((n, d) => n + t[`${d.id}-2`]!.pixels, 0);
    expect(second / first, "the second half's districts' pixels against the first's").toBeGreaterThan(0.75);
    // (A copy's picture is stored apart from the art it copies, though its pixels are the same: never the same place on a file.)
    const own = new Set(Object.entries(m.pictures).filter(([n]) => !/@2/.test(n)).map(([, p]) => p.slice(0, 3).join()));
    for (const [name, p] of Object.entries(m.pictures)) if (/@2/.test(name)) expect(own.has(p.slice(0, 3).join()), `${name} shares the first half's place`).toBe(false);
    expect(Object.keys(m.pictures).filter((n) => /@2/.test(n)).length).toBeGreaterThan(1000);
  });

  it(`the loading card's files fit ${TOWN_DOUBLE_ROOM} atlas pages from every square, at a phone's reach and a computer's: more than today's ${TOWN_PICTURES.atlasPages}`, () => {
    const m = baked.manifest;
    const W = PLAN.size;
    const dist = (id: string, x: number, y: number): number => {
      let best = Infinity;
      for (const [c0, r0, c1, r1] of PLAN.districts.find((d) => d.id === id)!.squares) for (const sx of [-W, 0, W]) best = Math.min(best, Math.hypot(Math.max(c0! - 0.5 + sx - x, 0, x - (c1! + 0.5 + sx)), Math.max(r0! - 0.5 - y, 0, y - (r1! + 0.5))));
      return best;
    };
    const port: DistrictPort = { fetch: async () => true, adopt: () => true, placed: () => true, drop: () => {}, close: () => {}, now: () => 0 };
    /** The pages the card's files take from (x, y): placed tallest first, as the painter keeps them (paint-gl.ts `FileRoom`). */
    const pages = (kind: (typeof TOWNS)[number], reach: number, x: number, y: number) => {
      const files = new Districts(m, kind, reach, port, TOWN_PICTURES, dist).first(x, y).map((i) => m.files[i]!);
      const room = new FileRoom();
      let n = 0;
      for (const f of [...files].sort((a, b) => b.h - a.h || b.w - a.w)) n = Math.max(n, room.place(f.w, f.h, 99)!.layer + 1);
      return { n, full: files.filter((f) => !f.far && f.district !== COMMON).length };
    };
    const most: Record<string, number> = {};
    // (A phone's reach, a 1280 x 800 computer's and the widest computer's: render.ts `reachAll`, measured in e2e.)
    for (const [name, reach] of [["phone", 29.3], ["computer", 33.2], ["wide", 46]] as const)
      for (const kind of TOWNS) {
        let worst = 0;
        for (let y = 1; y < S; y += 3) for (let x = 0; x < W; x += 3) worst = Math.max(worst, pages(kind, reach, x, y).n);
        most[`${name} ${kind}`] = worst;
      }
    console.log(`the town doubled: atlas pages the loading card's files take, at most, from any square: ${JSON.stringify(most)}; every file of a player's town ${filesOf(m, "player").length}, a district's full pages ${districtFiles(m, "player", "south-e").length}`);
    expect(Math.max(...Object.values(most))).toBeLessThanOrEqual(TOWN_DOUBLE_ROOM);
    expect(Math.max(most["phone player"]!, most["computer player"]!), "a town twice the size outgrows today's room").toBeGreaterThan(TOWN_PICTURES.atlasPages);
  });
});
/** The atlas pages a town twice the size needs for its own pictures (today's: `TOWN_PICTURES.atlasPages`, 6). */
const TOWN_DOUBLE_ROOM = 10;
