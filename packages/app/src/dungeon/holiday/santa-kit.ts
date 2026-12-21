/**
 * Santa as a match draws him (characters/kits.ts spreads this into BOSS_KITS, by the name the roster gives: packages/core/src/boss.ts).
 * His figure, his lines and his portrait; his powers each add their own part in their own change (Eric's brief, Dec 17: "until a
 * power is described he plays without it"). His Ultimate Sleigh Ride added its warning and his pose at the reins (Dec 18).
 *
 * - His sounds are his own pack (santa-sounds.ts; Dec 21, for his Boss Battle; he never borrows another boss's: boss-sounds-own.test.ts):
 *   his bell's toll as he wins (once: his victory, then its silent `victoryLoop`) and his slump as he's beaten. His select sound is the
 *   pack's `bells` (characters/boss-select.ts).
 * - His attack on a king (the God King's save, his mate, the loss screen) is his own: presents from his bag, one a beat, each bursting
 *   on the king's square (santa-effects.ts). His `strike` moment is his capture's laugh.
 * - His art is made the first time a frame of it is read (`lazyAnim`), and kept: nothing is built again while a match or the dungeon runs.
 */
import type { BossKit } from "../../characters/kits.ts";
import { SANTA, SANTA_ATTACK, SANTA_ATTACK_PER_SQUARE, SANTA_ATTACK_STAND, SANTA_PORTRAIT } from "../../characters/santa.ts";
import { giftItem } from "./santa-effects.ts";
import { SANTA_CHANCE, SANTA_LINES } from "./santa-lines.ts";

/** By his kit's name on the roster. */
export const HOLIDAY_SANTA_KIT: Readonly<Record<string, BossKit>> = {
  Santa: {
    // (His size and place in a phone's bar, measured from his art: npx tsx scripts/bar-fit.ts.)
    barScale: 1.04,
    barShift: 14,
    barName: 13,
    ch: SANTA,
    // (His Sleigh Ride: its warning where he stands; the ride itself is his pose at the reins, drawn in his sleigh: SantaSleigh.tsx.)
    anims: { strike: "capture", ultimateWarn: "check", ultimate: "drive" },
    sounds: { toll: "santaToll", slump: "santaSlump" },
    loops: { victory: "victoryLoop" },
    lines: SANTA_LINES,
    chance: SANTA_CHANCE,
    portrait: { ...SANTA_PORTRAIT, anim: "idle", frame: 0 },
    kingAttack: { ch: SANTA_ATTACK, anim: "kingAttack", perSquare: SANTA_ATTACK_PER_SQUARE, stand: SANTA_ATTACK_STAND, hit: giftItem },
  },
};
