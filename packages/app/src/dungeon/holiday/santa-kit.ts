/**
 * Santa as a match draws him (characters/kits.ts spreads this into BOSS_KITS, by the name the roster gives: packages/core/src/boss.ts).
 * A boss kit with nothing a power needs yet: his figure, his lines and his portrait. His powers each add their own part in their own
 * change (Eric's brief, Dec 17: "until a power is described he plays without it").
 *
 * - No sounds yet: no frame of his has a cue, so `sounds` is empty (he never borrows another boss's sound: boss-sounds-own.test.ts).
 *   His own pack comes in its own change.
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
    anims: { strike: "capture" },
    sounds: {},
    lines: SANTA_LINES,
    chance: SANTA_CHANCE,
    portrait: { ...SANTA_PORTRAIT, anim: "idle", frame: 0 },
    kingAttack: { ch: SANTA_ATTACK, anim: "kingAttack", perSquare: SANTA_ATTACK_PER_SQUARE, stand: SANTA_ATTACK_STAND, hit: giftItem },
  },
};
