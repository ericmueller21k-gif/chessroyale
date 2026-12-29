/**
 * Bramble gone wild with his hat and his collar on (bramble-circus.ts; his wild self is bramble-wild.ts): beside the board he rides, on the
 * board he's on foot. He leaves the wheel with the leap he already makes (`turn`), it waits at his place with his jar and his wand
 * (`BRAMBLE_THINGS`), and he hops back on at the end of `settle`.
 */
import { BEAR_THINGS, BEAR_WILD, MORE, NAPE, wildAt } from "./bramble-wild.ts";
import { BRAMBLE, CIRCUS_PALETTE, COLLAR_AT, HAT_AT, WHEEL, footLayers, frill, hat, parked, pom, r1, ridingLayers, round, string, wear, type CircusPose, type Thrown } from "./bramble-circus.ts";
import type { Pt } from "./bramble-paint.ts";
import { NECK, bearLayers, neckOf } from "./bramble.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Speck } from "./sprite.ts";

// ---- On all fours (his wild change, the hunt, the bite, the way back): the hat on his wild skull, the collar round his neck.

/** From his own head to the wild one: where the hat's foot goes, and how far more it leans back. */
const WILD_HAT = { at: [28, 17.5] as Pt, tip: 54 };
const WILD_COLLAR = { at: [43, 41] as Pt, turn: -46 };
function wearWild(layers: readonly Layer[], { hatTip = 0, pom: swing = 0, collar = 0, flap = 0, sway = 0 }: Thrown): Layer[] {
  const at = wildAt(layers);
  if (!at) return [...layers];
  if ("up" in at) return wear(bearLayers({ ...at.up, earN: 3 }), { ...at.up, earN: 3 }, { hatTip, pom: swing, collar, flap, sway }).map((l) => ({ ...l, x: l.x + MORE }));
  const { head, tilt, pitch, neck, wild } = at;
  const turn = round(WILD_COLLAR.turn - pitch + tilt * 0.3 + collar, 2);
  const [cx, cy] = [Math.round(WILD_COLLAR.at[0] - COLLAR_AT[0] + neck[0]), Math.round(WILD_COLLAR.at[1] - COLLAR_AT[1] + neck[1])];
  const frills = [0, 1].map((i) => frill(i, turn, Math.round(flap), r1(round(sway, 0.4)), cx, cy));
  const from = layers.findIndex((l) => /^(wild|head|ear)/.test(l.part));
  const tip = round(hatTip + (wild ? WILD_HAT.tip : 0), 2);
  const [mx, my] = wild ? [Math.round(WILD_HAT.at[0] - HAT_AT[0]), Math.round(WILD_HAT.at[1] - HAT_AT[1])] : [0, 0];
  const about: Pt = wild ? [NAPE[0] - mx, NAPE[1] - my] : NECK;
  const [x, y] = [head[0] + mx, head[1] + my];
  return [...layers.slice(0, from), ...frills, ...layers.slice(from), pom(tilt, tip, round(swing, 5), x, y, about), hat(tilt, tip, x, y, about), ...(wild ? [] : [string(tilt, x, y)])];
}

/** His wild change, the hunt and the bite: his present animations, his hat and collar on them, each thrown by his head as beside the board. */
function dressWild(name: string, anim: Anim): Anim {
  let [angle, speed] = [0, 0];
  let last: Pt | null = null;
  const run = (): Frame[] => anim.frames.map((f, i) => {
    const at = wildAt(f.layers);
    const specks = f.specks?.map(([x, y, k]): Speck => [x, y + WHEEL.rise, k]);
    const upright = at && "up" in at ? neckOf(at.up) : null;
    const [head, tilt] = upright ? [upright.head, upright.tilt] : at && "head" in at ? [at.head, at.tilt] : [[0, 0] as Pt, 0];
    const now: Pt = [head[0] - tilt * 0.35, head[1]];
    // (From standing to all fours his head is somewhere else: no throw from that.)
    const vx = last && Math.abs(now[0] - last[0]) < 16 ? now[0] - last[0] : 0;
    last = now;
    speed -= vx * 5;
    speed = (speed - angle * 0.4) * 0.62;
    angle = Math.max(-35, Math.min(35, angle + speed));
    const thrown: Thrown = { pom: angle, hatTip: angle * 0.2 + (name === "lope" ? 16 : 0), collar: angle * 0.15, flap: Math.min(3, Math.abs(angle) / 12), sway: angle / 30 };
    // He's still on the wheel for the first two drawings of the change; he leaves it with the leap he already makes.
    const onWheel = name === "turn" && i < 2 && at && "up" in at;
    const layers = onWheel
      ? ridingLayers({ ...at.up, ...thrown }).map((l) => ({ ...l, x: l.x + MORE }))
      : wearWild(f.layers, thrown).map((l) => ({ ...l, y: l.y + WHEEL.rise }));
    return { ...f, layers, ...(specks ? { specks } : {}) };
  });
  if (anim.loop) run();
  const frames = run();
  if (name !== "settle") return { loop: anim.loop, frames };
  // He has his things again: down, up, and back on the wheel standing behind him.
  const wheel = parked().map((l) => ({ ...l, x: l.x + MORE }));
  const foot = (pose: CircusPose, up: number): Layer[] => footLayers(pose).map((l) => ({ ...l, x: l.x + MORE, y: l.y + WHEEL.rise - up }));
  const ride = (pose: CircusPose): Layer[] => ridingLayers(pose).map((l) => ({ ...l, x: l.x + MORE }));
  return {
    loop: false,
    frames: [
      ...frames.map((f) => ({ ...f, layers: [...wheel, ...f.layers] })),
      { ms: 90, layers: [...wheel, ...foot({ sink: 7, lean: 5, eyes: "open", flap: 1 }, 0)] },
      { ms: 70, layers: [...wheel, ...foot({ lean: -3, eyes: "wide", flap: 2, pom: 10, stepN: [2, 6], stepF: [4, 8] }, 18)] },
      { ms: 80, layers: ride({ lean: -4, air: 6, eyes: "wide", flap: 4, pom: 25, hatTip: 4 }) },
      { ms: 90, layers: ride({ lean: 8, sink: 3, along: 2, eyes: "shut", flap: 0, pom: -25, hatTip: -4 }) },
      { ms: 100, layers: ride({ lean: -5, along: -1, tilt: 3, eyes: "wide", pom: 15 }) },
      { ms: 120, layers: ride({ lean: 0, eyes: "joy" }) },
    ],
  };
}
export const BRAMBLE_WILD: Character = {
  ...BEAR_WILD, h: BEAR_WILD.h + WHEEL.rise, foot: [BEAR_WILD.foot[0], BEAR_WILD.foot[1] + WHEEL.rise], palette: CIRCUS_PALETTE,
  anims: Object.fromEntries(Object.entries(BEAR_WILD.anims).map(([n, a]) => [n, lazyAnim(() => dressWild(n, a))])),
};
/** While he's away: his jar and wand, and the wheel standing behind them. */
export const BRAMBLE_THINGS: Character = {
  ...BRAMBLE, id: BEAR_THINGS.id,
  anims: Object.fromEntries(Object.entries(BEAR_THINGS.anims).map(([n, a]) => [n, lazyAnim(() => ({ ...a, frames: a.frames.map((f) => ({ ...f, layers: [...parked(), ...f.layers.map((l) => ({ ...l, y: l.y + WHEEL.rise }))] })) }))])),
};
