/**
 * The Abominable Snowman as a match draws him: a boss kit with nothing a power would need, in the form of the three minions'
 * (dungeon/holiday/kits.ts). His figure, his lines and his portrait.
 *
 * - No sounds yet: his battle frames have no cue, so `sounds` is empty (he never borrows a boss's sound: boss-sounds-own.test.ts).
 * - His attack on a king (the God King's save, his mate, the loss screen) is his own, in the minions' form (abominable-snowman-attack.ts):
 *   he stomps in, rears up and brings a fist down on each shared beat, with one small hit effect (`thumpHit`:
 *   abominable-snowman-effects.ts). Silent, like the rest.
 * - His `strike` moment is his capture's clap.
 * - His art is made the first time a frame of it is read (`lazyAnim`), and kept: nothing is built again while a match runs.
 */
import type { BossKit } from "../../characters/kits.ts";
import { ABOMINABLE_SNOWMAN_ATTACK, ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE, ABOMINABLE_SNOWMAN_ATTACK_STAND } from "./abominable-snowman-attack.ts";
import { thumpItem } from "./abominable-snowman-effects.ts";
import { ABOMINABLE_SNOWMAN_BATTLE_LINES, ABOMINABLE_SNOWMAN_CHANCE } from "./abominable-snowman-lines.ts";
import { ABOMINABLE_SNOWMAN_BOSS, ABOMINABLE_SNOWMAN_PORTRAIT } from "./abominable-snowman.ts";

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
  kingAttack: { ch: ABOMINABLE_SNOWMAN_ATTACK, anim: "kingAttack", perSquare: ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE, stand: ABOMINABLE_SNOWMAN_ATTACK_STAND, hit: thumpItem },
};
