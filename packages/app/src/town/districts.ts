/**
 * Chess Town's districts (Nov 29, the town's structure, phase 4, job B: docs/ideas/town-districts.md): named pieces of the plan
 * (`street-plan.json` `districts`: a name and the squares it covers, every square in exactly one). The build's bake files each picture
 * under the district it stands in (pictures.ts `Want.at`, scripts/bake-town.ts), so a device can come to hold only the districts near
 * it. Data only: the plan, nothing else.
 */
import { PLAN, PLAN_D, PLAN_W } from "./plan.ts";

/** A piece of the plan: its id (a file's `district`, in its name too), its name, and its squares as boxes (c0, r0, c1, r1; each end in). */
export interface District {
  id: string;
  name: string;
  squares: readonly (readonly [c0: number, r0: number, c1: number, r1: number])[];
}
export const DISTRICTS = PLAN.districts as unknown as readonly District[];

const W = PLAN_W;
const D = PLAN_D;
/** Each square's district (index r * W + c): its index in DISTRICTS; 255 for a square no district covers, 254 for one that two do. */
const OF = new Uint8Array(W * D).fill(255);
DISTRICTS.forEach((d, i) => {
  for (const [c0, r0, c1, r1] of d.squares) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) OF[r * W + c] = OF[r * W + c] === 255 ? i : 254;
});
const along = (v: number, n: number, wraps: boolean) => (wraps ? ((Math.round(v) % n) + n) % n : Math.min(n - 1, Math.max(0, Math.round(v))));

/**
 * The district of the square (x, y) is in (a square's middle at whole numbers), wrapped where the plan wraps; off an edge that doesn't
 * (the Colosseum's ring runs past the north one), its nearest square's.
 */
export function districtAt(x: number, y: number): string {
  const d = DISTRICTS[OF[along(y, D, PLAN.wrap.ns) * W + along(x, W, PLAN.wrap.ew)]!];
  if (!d) throw new Error(`street-plan.json: square (${Math.round(x)}, ${Math.round(y)}) is in no one district`);
  return d.id;
}
/** The district a player starts in. */
export const START_DISTRICT = districtAt(PLAN.start.c, PLAN.start.r);

/**
 * How far (x, y) is from district `id`'s nearest square, in squares (0: in it), the short way round where the plan wraps: what decides
 * whose full page is needed (phase 4, job C: district-load.ts).
 */
export function districtDist(id: string, x: number, y: number): number {
  const d = DISTRICTS.find((q) => q.id === id);
  if (!d) return Infinity;
  let best = Infinity;
  for (const [c0, r0, c1, r1] of d.squares)
    for (const sx of PLAN.wrap.ew ? [-W, 0, W] : [0])
      for (const sy of PLAN.wrap.ns ? [-D, 0, D] : [0]) best = Math.min(best, Math.hypot(Math.max(c0 - 0.5 + sx - x, 0, x - (c1 + 0.5 + sx)), Math.max(r0 - 0.5 + sy - y, 0, y - (r1 + 0.5 + sy))));
  return best;
}
