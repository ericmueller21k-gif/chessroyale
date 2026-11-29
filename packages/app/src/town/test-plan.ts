import { testParams } from "../test-switches.ts";

declare const __TOWN_TEST_PLAN__: string | undefined;
/**
 * The doubled town's baked manifest's name (phase 4, job D), in a build that baked it (`TOWN_DOUBLED=1`: the e2e's builds; never the
 * deployed one, so no player's device can ask for it). Null: not baked.
 */
export const TEST_MANIFEST: string | null = typeof __TOWN_TEST_PLAN__ === "string" && __TOWN_TEST_PLAN__ ? __TOWN_TEST_PLAN__ : null;
/**
 * `?towndouble` (a test switch; docs/ideas/town-districts.md, job D): the town twice, side by side (plan.ts `doublePlan`), to measure
 * what a town twice the size costs a frame and a load. Read once, as the town's code first loads (as admin-town.ts is), so the world is
 * fixed while you're in it. The build's bake swaps this module for the town it is baking (scripts/bake-town.ts).
 */
export const TOWN_DOUBLED: boolean = !!TEST_MANIFEST && testParams().has("towndouble");
