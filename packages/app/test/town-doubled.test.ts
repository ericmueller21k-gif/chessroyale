import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bakeTown, type BakeResult } from "../../../scripts/bake-town.ts";
import { manifestFrom } from "../src/town/manifest.ts";
import { doublePlan } from "../src/town/plan.ts";
import BASE from "../src/town/street-plan.json" with { type: "json" };

/**
 * The test plan: the town twice, side by side (Nov 29, the town's structure, phase 4, job D: docs/ideas/town-districts.md; plan.ts
 * `doublePlan`, `?towndouble`). Its plan, and its bake (the second half's pictures its own files).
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

describe("the town doubled: its bake", () => {
  let dir = "";
  let baked: BakeResult;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "town-doubled-"));
    // (The quickest PNGs: the pixels and the files' sizes are the same.)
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
});
