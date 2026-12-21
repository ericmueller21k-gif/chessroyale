/**
 * The Abominable Snowman as a match draws him: a boss kit with nothing a power would need, in the form of the three minions'
 * (dungeon/holiday/kits.ts). His figure, his lines, his portrait and his attack on a king.
 *
 * - No sounds yet: his battle frames have no cue, so `sounds` is empty (he never borrows a boss's sound: boss-sounds-own.test.ts).
 * - His `strike` moment is his capture's clap.
 * - His attack on a king (the God King's save, his mate, the loss screen) is his own: big snowballs hurled at the king, each bursting on
 *   the king's square (effects.ts `bigSnowItem`: the little snowman's puff drawn wider; an attack shows its own effects, never another's).
 * - His art is made the first time a frame of it is read (`lazyAnim`), and kept: nothing is built again while a match runs.
 */
import type { BossKit } from "../../characters/kits.ts";
import { ABOMINABLE_SNOWMAN_BATTLE_LINES, ABOMINABLE_SNOWMAN_CHANCE } from "./abominable-snowman-lines.ts";
import { ABOMINABLE_SNOWMAN_ATTACK, ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE, ABOMINABLE_SNOWMAN_ATTACK_STAND, ABOMINABLE_SNOWMAN_BOSS, ABOMINABLE_SNOWMAN_PORTRAIT } from "./abominable-snowman.ts";
import { bigSnowItem } from "./effects.ts";

/** The name his roster entry's `kit` gives (packages/core/src/boss.ts), and BOSS_KITS' key for him. */
export const ABOMINABLE_SNOWMAN_KIT_NAME = "Abominable Snowman";

export const ABOMINABLE_SNOWMAN_KIT: BossKit = {
  // (His size and place in a phone's bar, measured from his art: npx tsx scripts/bar-fit.ts.)
  barScale: 1.73,
  barShift: 15,
  barName: 23,
  ch: ABOMINABLE_SNOWMAN_BOSS,
  anims: { strike: "capture" },
  sounds: {},
  lines: ABOMINABLE_SNOWMAN_BATTLE_LINES,
  chance: ABOMINABLE_SNOWMAN_CHANCE,
  portrait: { ...ABOMINABLE_SNOWMAN_PORTRAIT, anim: "idle", frame: 0 },
  kingAttack: { ch: ABOMINABLE_SNOWMAN_ATTACK, anim: "kingAttack", perSquare: ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE, stand: ABOMINABLE_SNOWMAN_ATTACK_STAND, hit: bigSnowItem },
};

/** By his kit's name on the roster (characters/kits.ts spreads it into BOSS_KITS). */
export const HOLIDAY_SNOWMAN_KIT: Readonly<Record<string, BossKit>> = { [ABOMINABLE_SNOWMAN_KIT_NAME]: ABOMINABLE_SNOWMAN_KIT };
