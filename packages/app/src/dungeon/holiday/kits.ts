/**
 * The holiday dungeon's minions as a match draws them (characters/kits.ts spreads these into BOSS_KITS, by the names the roster gives:
 * packages/core/src/boss.ts, `minion`). Each is a boss kit with nothing a power would need: its figure, its lines and its portrait.
 *
 * - No sounds yet: no frame of theirs has a cue, so `sounds` is empty (a minion never borrows a boss's sound: boss-sounds-own.test.ts).
 * - Its attack on a king (the God King's save, its mate, the loss screen) is its own, from its own poses on the shared beats, with one
 *   small hit effect each (effects.ts): the gingerbread man tags the king, the little snowman throws snowballs, the little reindeer
 *   charges. Silent, like the rest of it. Its `strike` moment is its capture's hop.
 * - The mini boss by the golden present, the Abominable Snowman, is one of them in a match (Eric, Dec 18: "really just a glorified
 *   minion"): his kit is his own file's (abominable-snowman-kit.ts), joined here.
 * - Its art is made the first time a frame of it is read (`lazyAnim`), and kept: nothing is built again while a match or the dungeon runs.
 */
import type { BossKit } from "../../characters/kits.ts";
import { ABOMINABLE_SNOWMAN_KIT, ABOMINABLE_SNOWMAN_KIT_NAME } from "./abominable-snowman-kit.ts";
import { GINGERBREAD_MAN_LINES, LITTLE_REINDEER_LINES, LITTLE_SNOWMAN_LINES, MINION_CHANCE } from "./lines.ts";
import { crumbItem, hoofItem, snowItem } from "./effects.ts";
import { GINGERBREAD_MAN_ATTACK, GINGERBREAD_MAN_ATTACK_PER_SQUARE, GINGERBREAD_MAN_ATTACK_STAND, GINGERBREAD_MAN_PORTRAIT, MINION_GINGERBREAD_MAN } from "./minions/gingerbread-man.ts";
import { LITTLE_REINDEER_ATTACK, LITTLE_REINDEER_ATTACK_PER_SQUARE, LITTLE_REINDEER_ATTACK_STAND, LITTLE_REINDEER_PORTRAIT, MINION_LITTLE_REINDEER } from "./minions/little-reindeer.ts";
import { LITTLE_SNOWMAN_ATTACK, LITTLE_SNOWMAN_PORTRAIT, MINION_LITTLE_SNOWMAN, SNOWMAN_ATTACK_PER_SQUARE, SNOWMAN_ATTACK_STAND } from "./minions/little-snowman.ts";

export const HOLIDAY_MINION_KITS: Readonly<Record<string, BossKit>> = {
  "Gingerbread Man": {
    // (Its size and place in a phone's bar, measured from its art: npx tsx scripts/bar-fit.ts.)
    barScale: 2,
    barShift: 6,
    barName: 5,
    ch: MINION_GINGERBREAD_MAN,
    anims: { strike: "capture" },
    sounds: {},
    lines: GINGERBREAD_MAN_LINES,
    chance: MINION_CHANCE,
    portrait: { ...GINGERBREAD_MAN_PORTRAIT, anim: "idle", frame: 0 },
    kingAttack: { ch: GINGERBREAD_MAN_ATTACK, anim: "kingAttack", perSquare: GINGERBREAD_MAN_ATTACK_PER_SQUARE, stand: GINGERBREAD_MAN_ATTACK_STAND, hit: crumbItem },
  },
  "Little Snowman": {
    // (Its size and place in a phone's bar, measured from its art: npx tsx scripts/bar-fit.ts.)
    barScale: 2.3,
    barShift: 8,
    barName: 13,
    ch: MINION_LITTLE_SNOWMAN,
    anims: { strike: "capture" },
    sounds: {},
    lines: LITTLE_SNOWMAN_LINES,
    chance: MINION_CHANCE,
    portrait: { ...LITTLE_SNOWMAN_PORTRAIT, anim: "idle", frame: 0 },
    kingAttack: { ch: LITTLE_SNOWMAN_ATTACK, anim: "kingAttack", perSquare: SNOWMAN_ATTACK_PER_SQUARE, stand: SNOWMAN_ATTACK_STAND, hit: snowItem },
  },
  "Little Reindeer": {
    // (Its size and place in a phone's bar, measured from its art: npx tsx scripts/bar-fit.ts.)
    barScale: 2,
    barShift: -4,
    ch: MINION_LITTLE_REINDEER,
    anims: { strike: "capture" },
    sounds: {},
    lines: LITTLE_REINDEER_LINES,
    chance: MINION_CHANCE,
    portrait: { ...LITTLE_REINDEER_PORTRAIT, anim: "idle", frame: 0 },
    kingAttack: { ch: LITTLE_REINDEER_ATTACK, anim: "kingAttack", perSquare: LITTLE_REINDEER_ATTACK_PER_SQUARE, stand: LITTLE_REINDEER_ATTACK_STAND, hit: hoofItem },
  },
  [ABOMINABLE_SNOWMAN_KIT_NAME]: ABOMINABLE_SNOWMAN_KIT,
};
