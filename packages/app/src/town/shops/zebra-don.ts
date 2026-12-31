/**
 * Don Dough in his bakery (his back room, his challenge's intro, his Tower floor): his battle's own drawing (characters/zebra.ts), under
 * the town figures' id. Without `victoryLoop`, the battle's rest after a win: his intro draws every animation listed here, and no room plays it.
 */
import type { Character } from "../../characters/sprite.ts";
import { BOSS_ZEBRA as DON } from "../../characters/zebra.ts";

const { victoryLoop: _, ...anims } = DON.anims;
export const BOSS_ZEBRA: Character = { ...DON, id: "boss-zebra", anims };
