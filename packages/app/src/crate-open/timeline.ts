/**
 * The crate opening's one timeline (Nov 24; the mockup's, approved: docs/decisions/2026-11-24-crate-open-build.md), read by the
 * picture (CrateOpenStage.tsx: Web Animations) and the sound (sounds.ts: buffers scheduled on the audio clock), so they stay in step.
 *
 * Presentation only: the roll, the odds and the server call are the game's (Crates.tsx `CrateOpening`), untouched. The strip's tiles
 * and where it lands are the game's (46 tiles landing on the 39th; Fischer Random's second strip 30 landing on the 25th).
 */
import { CRATE_OPEN, type ItemTier } from "@chessroyale/core";

/** The strip's geometry, as the game draws it (styles.css `.spin-tile`: 96 px wide, 6 px apart). */
export const TILE_STEP = 96 + 6;
/** A crate's strip, and Fischer Random's second one: how many tiles, and which one it lands on. */
export const STRIPS = { crate: { tiles: 46, land: 38 }, fischer: { tiles: 30, land: 24 } } as const;
/** The strip's overshoot settling back onto the winner (the last click), ms: the plain spin's and a tease's (tease.ts). */
export const SETTLE_MS = 220;

/**
 * Every beat, in ms from the opening's first frame: the pull-back (`pullMs`, Nov 27: the strip eased back a few px, a rubber band
 * drawn) and then the spin from `spinAt`. `spinMs` (CRATE_OPEN.spinMs) is the only one a player would feel as "length". `box`: a
 * crate's present drops in, shakes and opens; without it (Fischer Random's second strip) the beam comes straight up out of the winning
 * tile. `pull`: the strip's pull-back (CRATE_OPEN.pullMs): the first strip's, and since Dec 6 Transcendent's second strip's too (it
 * started at once, at full speed, out of its banner).
 */
export function timeline(spinMs: number = CRATE_OPEN.spinMs, box = true, pull = box, hold = 0) {
  const pullMs = pull ? CRATE_OPEN.pullMs : 0;
  const spinAt = pullMs; // the spin's first frame: every beat after it as it was from it
  const settleMs = SETTLE_MS;
  const stop = spinAt + spinMs + settleMs;
  const dropAt = stop + 60; // the box drops into the middle as the strip dims away
  const dropMs = 260;
  const landAt = dropAt + dropMs; // it lands (a thud, a squash)
  const shakeMs = 440; // it shakes harder and harder, light leaking from its seams
  // (`hold`, Dec 5 mockup: a beat between the stop and a tile's beam, a rider tile's shadow filling in with its ride.)
  const burstAt = box ? landAt + shakeMs : stop + 260 + hold; // the lid bursts off (or the tile flares), the beam shoots up (the sting)
  const riseAt = burstAt + 180; // the item rises into the beam
  const riseMs = 650;
  const cardAt = riseAt + riseMs - 120; // the reveal card forms round it
  const cardMs = 340;
  // Transcendent's banner comes up (a strip that lands on it: no box, no item), with its sound: a quarter of a second after the shockwave's
  // hit (Dec 6, shockwave.tsx; it was 450).
  const bannerAt = stop + 700;
  return { pullMs, pullPx: pull ? CRATE_OPEN.pullPx : 0, spinAt, spinMs, settleMs, stop, dropAt, dropMs, landAt, shakeMs, burstAt, riseAt, riseMs, cardAt, cardMs, bannerAt, box };
}
export type Timeline = ReturnType<typeof timeline>;

/**
 * "BONUS!" (Nov 24; Dec 23: the crate opens itself, docs/decisions/2026-12-23-bonus-crate-opens.md): the item's card has its moment
 * (`afterCardMs`), then its stage dims (`inMs`) as a short gold beam shoots up (`beamMs`) and the crate's card forms over its foot (`cardMs`),
 * both from the first frame (Dec 27: the card came 100 ms after the beam, whose foot showed cut off flat), stays `holdMs` and goes (`outMs`),
 * and that crate's own opening starts. In ms from the bonus's own start, but `afterCardMs`.
 */
export const BONUS = { afterCardMs: 1300, inMs: 160, beamMs: 320, cardMs: 340, holdMs: 1860, outMs: 220 } as const;
/** The longest an opening waits for a picture of its own that doesn't come, before it goes on without it (ms). */
export const PICTURE_WAIT_MS = 10_000;

/**
 * How far the strip has moved at `u` (0 to 1 of the spin), as a share of the distance: a cubic ease-out (the old strip's quartic left
 * its last third a silent crawl inside the winning tile: its last click came at 66% of the spin). It lands just past the winning
 * tile's near edge (`LAND_AT`), so the last click comes late (about 80%): the strip creeps over the last edge and stops, the near miss.
 */
export const EASE_POWER = 3;
export const stripEase = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), EASE_POWER);
/** Where the line stops in the winning tile, in tiles from its middle (-0.5 its near edge): just past the near edge (Eric, Nov 24: kept). */
export const LAND_AT = -0.3;
/** How far (px) the strip runs past its stop before settling back onto it. */
export const OVERSHOOT = 12;

/** Where the strip stops (px of travel) for a window `width` px wide landing on tile `land`. */
export const stripTarget = (width: number, land: number) => land * TILE_STEP + TILE_STEP / 2 - width / 2 + LAND_AT * TILE_STEP;

/**
 * The strip's clicks: the moments (ms from the spin's first frame) a tile edge crosses the center line, for a window `width` px wide
 * landing on tile `land`, its spin starting `pullPx` back (the pull-back's, CRATE_OPEN.pullPx: silent; an edge it carries over and back makes no click).
 * Worked out ahead, so the sound is laid on the audio clock instead of a frame loop.
 */
export function clickTimes(spinMs: number, width: number, land: number, pullPx = 0): number[] {
  const peak = stripTarget(width, land) + OVERSHOOT;
  const out: number[] = [];
  // Tile edge k (the left edge of tile k) crosses the center line when x + width/2 = k * step.
  const first = Math.floor(width / 2 / TILE_STEP) + 1;
  for (let k = first; ; k++) {
    const x = k * TILE_STEP - width / 2;
    if (x > peak) break;
    // The strip at -(pull) + (peak + pull) * ease(u) of travel: x reached at u = 1 - (1 - (x + pull)/(peak + pull))^(1/power).
    const u = 1 - Math.pow(1 - (x + pullPx) / (peak + pullPx), 1 / EASE_POWER);
    out.push(u * spinMs);
  }
  return out;
}

/**
 * A rider tile's shadow filling in with its ride (Dec 5 mockup): the beat it holds before its beam (`holdMs`), when the fill starts after
 * the stop (`afterMs`: 80, then 280 since the shockwave, Dec 6, so the impact lands first), how long it takes (`fillMs`), and when in it
 * the shockwave's second, smaller shock and thud come (`shockMs`, from the fill's start; shockwave.tsx).
 */
export const RIDER_FILL = { holdMs: 520, afterMs: 280, fillMs: 380, shockMs: 300 } as const;

/** Legendary and Mythic get the big ending (more light, a flash, the stage jolting, the bigger sting). */
export const isBig = (t: ItemTier) => t === "legendary" || t === "mythic";
/** How much light each tier gets (0 to 1): a Common's beam is short and soft, a Mythic's fills the screen. */
export const TIER_POWER: Record<ItemTier, number> = { common: 0.35, uncommon: 0.5, rare: 0.65, epic: 0.8, legendary: 1, mythic: 1 };

/** One of the opening's sounds (sounds.ts) and when it starts (ms from the spin's first frame). */
export type CrateCue = { at: number; sound: string };

/** How heavy a tick is, by the gap (ms) to the next: 0 (light, at full speed) to 5 (the reel's full weight, slow). */
export function tickLevel(gap: number): number {
  return gap < 25 ? 0 : gap < 45 ? 1 : gap < 70 ? 2 : gap < 120 ? 3 : gap < 200 ? 4 : 5;
}

/**
 * Every sound of one strip and what follows it, as cues: the reel's hum, a tick per click (alternating two takes so a run doesn't
 * sound looped) and the lock at the stop (no swell: Eric, Nov 24, no charge-up) (the spin is sound C's, the slot reel: Eric, Nov 24); then, if
 * `tier` (the strip that ends in the item; "transcendent" for one landing on Transcendent: its sound as its banner comes up): the box landing and shaking (with a box) and the sting (sound A's ending). `rider`: a
 * crate rider's tile won (its shockwave's two thuds). The live opening and the clip script play the same list.
 */
export function cues(T: Timeline, clicks: readonly number[], tier: ItemTier | "transcendent" | null, rider = false): CrateCue[] {
  // (The pull-back is silent: the whirr and the clicks from the spin's first frame.)
  const out: CrateCue[] = [
    { at: T.spinAt, sound: "whirr" },
  ];
  clicks.forEach((ms, i) => {
    const gap = Math.min((clicks[i + 1] ?? ms + 400) - ms, 400);
    out.push({ at: T.spinAt + ms, sound: `tick${tickLevel(gap)}${i % 2 ? "b" : "a"}` });
  });
  out.push({ at: T.stop - 40, sound: "lock" });
  // (The shockwave's thud under the lock, on a rider tile or Transcendent, and a rider's second as its shadow fills in: Dec 6,
  // shockwave.tsx.)
  if (rider || tier === "transcendent") out.push({ at: T.stop - 40, sound: "impact" });
  if (rider) out.push({ at: T.stop + RIDER_FILL.afterMs + RIDER_FILL.shockMs, sound: "impact" });
  // (A strip landing on Transcendent: its own sound as its banner comes up, in place of the banner's usual whoosh; Nov 24.)
  if (tier === "transcendent") out.push({ at: T.bannerAt, sound: "transcendent" });
  if (!tier || tier === "transcendent") return out;
  if (T.box) {
    out.push({ at: T.dropAt, sound: "land" });
    out.push({ at: T.landAt + 60, sound: `shake-${tier}` });
  }
  out.push({ at: T.burstAt, sound: `sting-${tier}` });
  return out;
}
