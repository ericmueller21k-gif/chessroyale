/**
 * The holiday dungeon's minions as a match draws them (characters/kits.ts spreads these into BOSS_KITS, by the names the roster gives:
 * packages/core/src/boss.ts, `minion`). Each is a boss kit with nothing a power would need: its figure, its lines and its portrait.
 *
 * - No sounds yet: no frame of theirs has a cue, so `sounds` is empty (a minion never borrows a boss's sound: boss-sounds-own.test.ts).
 * - No attack of its own on a king: the default slashes play (components/KingAttack.tsx), and its `strike` moment is its capture's hop.
 * - Its art is made the first time a frame of it is read (`lazyAnim`), and kept: nothing is built again while a match or the dungeon runs.
 */
import type { BossKit } from "../../characters/kits.ts";
import { GINGERBREAD_MAN_LINES, LITTLE_REINDEER_LINES, LITTLE_SNOWMAN_LINES, MINION_CHANCE } from "./lines.ts";
import { GINGERBREAD_MAN_PORTRAIT, MINION_GINGERBREAD_MAN } from "./minions/gingerbread-man.ts";
import { LITTLE_REINDEER_PORTRAIT, MINION_LITTLE_REINDEER } from "./minions/little-reindeer.ts";
import { LITTLE_SNOWMAN_PORTRAIT, MINION_LITTLE_SNOWMAN } from "./minions/little-snowman.ts";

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
  },
};
