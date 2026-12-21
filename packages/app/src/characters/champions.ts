/**
 * Champions (Eric, Dec 21; docs/decisions/2026-12-21-champions.md): the figure who fights beside the crowd in a boss battle. The God
 * King is everyone's; another takes his place as a look only: his powers, timings, sizes and places stay the God King's.
 *
 * To add one: draw him in a file of his own (storm-wizard.ts is the pattern: `likeKing` gives each frame the King's time and cue, the
 * file draws the pose), with his chromas in its `looks` (champion-chromas.ts), then a row here, a row in champion-voices.ts (his name;
 * his lines and sounds, or null for the King's) and his files in e2e/areas.json ("the God King"). The build stops on a missing row, and
 * test/champions.test.ts holds him to the contract: the King's animations, timings, box and sizes, and every chroma.
 */
import { championChroma, championColors, championId, retireChampion } from "../champion-on.ts";
import { chromaLook } from "./champion-chromas.ts";
import { DEFAULT_CHAMPION, type ChampionId } from "./champion-voices.ts";
import { GOD_KING, GOD_KING_PORTRAIT, KING_TIP } from "./god-king.ts";
import { GOD_QUEEN, GOD_QUEEN_PORTRAIT, GOD_QUEEN_TIP } from "./god-queen.ts";
import { NINJA, NINJA_PORTRAIT, NINJA_TIP } from "./ninja.ts";
import { STORM_WIZARD, STORM_WIZARD_PORTRAIT, STORM_WIZARD_TIP } from "./storm-wizard.ts";
import type { Anim, Character } from "./sprite.ts";

export interface Champion {
  id: ChampionId;
  /** His drawing, on the God King's frame (its size, its box and its foot point), with a `black` look: another champion's own secondary colors, the King's armor for Black. */
  ch: Character;
  /** Where his bolts leave from, from the top left of his square, in squares: pointing (Play move) and raised (Strike). */
  tip: { point: readonly [number, number]; raised: readonly [number, number] };
  /** What his banners' portrait shows, in frame pixels: the God King's portrait's size. */
  portrait: { x: number; y: number; w: number; h: number };
}

export const CHAMPIONS: Readonly<Record<ChampionId, Champion>> = {
  "god-king": { id: "god-king", ch: GOD_KING, tip: KING_TIP, portrait: GOD_KING_PORTRAIT },
  "storm-wizard": { id: "storm-wizard", ch: STORM_WIZARD, tip: STORM_WIZARD_TIP, portrait: STORM_WIZARD_PORTRAIT },
  ninja: { id: "ninja", ch: NINJA, tip: NINJA_TIP, portrait: NINJA_PORTRAIT },
  "god-queen": { id: "god-queen", ch: GOD_QUEEN, tip: GOD_QUEEN_TIP, portrait: GOD_QUEEN_PORTRAIT },
};

export const championOn = (): Champion => CHAMPIONS[championId()];

/**
 * The look (sprite.ts `looks`; undefined, his palette as it is) he's drawn in: the God King's armor follows the crowd's side; another
 * champion's look and coloring are the player's choice, whichever side they play.
 */
export function championLook(side: "w" | "b", ch: Character): string | undefined {
  if (ch === GOD_KING) return side === "b" ? "black" : undefined;
  const [chroma, colors] = [championChroma(), championColors()];
  return chroma ? chromaLook(chroma, colors) : colors === "secondary" ? "black" : undefined;
}

type Step = Anim | (() => readonly Step[] | void);
/**
 * A champion's drawing-ahead steps (BossEffect.tsx artSteps) and one that works out his chosen look's colors (champion-chromas.ts), one
 * that throws retiring him the same way; the God King's as they are.
 */
export function championSteps<S extends Step>(steps: readonly S[]): S[] {
  const { id, ch } = championOn();
  if (id === DEFAULT_CHAMPION) return [...steps];
  const guard = (step: Step): Step => () => {
    try {
      return typeof step === "function" ? step()?.map(guard) : void step.frames;
    } catch {
      retireChampion(id);
    }
  };
  const look = () => void Object.keys(ch.looks?.[championLook("w", ch) ?? ""] ?? {});
  return [...steps, look].map(guard) as S[];
}

/** Runs `draw` for the champion on. One that throws is retired for the page and the God King drawn instead, so a battle never breaks. */
export function withChampion<T>(draw: (c: Champion) => T): T {
  const c = championOn();
  if (c.id === DEFAULT_CHAMPION) return draw(c);
  try {
    return draw(c);
  } catch {
    retireChampion(c.id);
    return draw(CHAMPIONS[DEFAULT_CHAMPION]);
  }
}
