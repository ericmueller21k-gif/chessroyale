/**
 * The town's plan, as every module reads it (phase 4, job D: docs/ideas/town-districts.md): `street-plan.json`, or, with the test
 * switch `?towndouble` (test-plan.ts), the same plan twice, side by side. Until this the plan's file was imported by each module that
 * read it, and one number was the world's width and its depth. Data only.
 */
import BASE from "./street-plan.json" with { type: "json" };
import { TOWN_DOUBLED } from "./test-plan.ts";

type Base = typeof BASE;
/** A lot or a prop of a later copy of the plan (`doublePlan`): which copy (none: the plan's own, 0). */
export interface Copied {
  copy?: number;
  /** A home's lot of a later copy: its building stands there as an everyday one (`kind: "house"`), with no place and no boss. */
  twin?: boolean;
}
export type TownPlan = Omit<Base, "lots" | "props"> & {
  /** How many squares south to north (none: `size`, a square plan). `size` is how many west to east. */
  depth?: number;
  /** One copy's width (none: `size`): a plan laid side by side more than once (`doublePlan`) is `size / span` copies. */
  span?: number;
  lots: (Base["lots"][number] & Copied)[];
  props: (Base["props"][number] & Copied)[];
};

/**
 * The plan twice, side by side (the test plan): twice as wide, as deep; its ground, districts (`<id>-2`), everyday lots and props again
 * 1 x `size` squares east, each marked `copy: 1` so its art goes under its own names (boxes.ts `twinBox`) and the build's bake files it
 * apart: the second half's files, decoding and uploads are its own. The rows and the Colosseum's ring are laid a copy too (rows.ts
 * ROW_SIDES, street.ts), and the park's tables. One town's homes, statues and start: a home is its boss's (one of each in the game), so
 * the second half's homes are buildings only (`twin`: the home's box and its front's frames, no place, no boss, no name).
 */
export function doublePlan(p: Base): TownPlan {
  const S = p.size;
  return {
    ...p,
    size: 2 * S,
    depth: S,
    span: S,
    ground: p.ground.map((line) => line + line),
    // (A street the whole way round stays one; any other is there again.)
    streets: p.streets.flatMap((s) => (s.c0 === 0 && s.c1 === S - 1 ? [{ ...s, c1: 2 * S - 1 }] : [s, { ...s, id: `${s.id}-2`, c0: s.c0 + S, c1: s.c1 + S }])),
    districts: [...p.districts, ...p.districts.map((d) => ({ id: `${d.id}-2`, name: `${d.name} (2)`, squares: d.squares.map(([c0, r0, c1, r1]) => [c0! + S, r0!, c1! + S, r1!]) }))],
    lots: [...p.lots, ...p.lots.map((l) => ({ ...l, c0: l.c0 + S, copy: 1, ...(l.kind === "home" ? { kind: "house", twin: true } : {}) }))],
    // (The statues are the first's: a statue is its own picture, made for where it stands.)
    props: [...p.props, ...p.props.filter((q) => q.kind !== "statue").map((q) => ({ ...q, x: q.x + S, copy: 1 }))],
    park: { ...p.park, tables: [...p.park.tables, ...p.park.tables.map((t) => ({ ...t, c: t.c + S }))], fountain: [...p.park.fountain, ...p.park.fountain.map((t) => ({ ...t, c: t.c + S }))] },
  };
}

export const PLAN: TownPlan = TOWN_DOUBLED ? doublePlan(BASE) : BASE;
/** The world's squares west to east and south to north. */
export const PLAN_W: number = PLAN.size;
export const PLAN_D: number = PLAN.depth ?? PLAN.size;
/** One copy of the plan's width, and how many copies stand side by side (1: the town as it is). */
export const PLAN_SPAN: number = PLAN.span ?? PLAN.size;
export const PLAN_COPIES: number = PLAN_W / PLAN_SPAN;
