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
import { BABOON, BABOON_PORTRAIT, BABOON_TIP } from "./baboon.ts";
import { BABOON_FX } from "./baboon-fx.tsx";
import { BUNNY, BUNNY_PORTRAIT, BUNNY_TIP } from "./bunny.ts";
import { BUNNY_FX } from "./bunny-fx.tsx";
import { chromaLook } from "./champion-chromas.ts";
import { KING_FX, type ChampionFx, type FxAt } from "./champion-fx.tsx";
import { DEFAULT_CHAMPION, type ChampionId } from "./champion-voices.ts";
import { GOD_KING, GOD_KING_PORTRAIT, KING_TIP } from "./god-king.ts";
import { GOD_QUEEN, GOD_QUEEN_PORTRAIT, GOD_QUEEN_TIP } from "./god-queen.ts";
import { GOD_QUEEN_FX } from "./god-queen-fx.tsx";
import { GOOSE_FX } from "./goose-fx.tsx";
import { GOOSE, GOOSE_PORTRAIT, GOOSE_TIP } from "./goose.ts";
import { NINJA, NINJA_PORTRAIT, NINJA_TIP } from "./ninja.ts";
import { NINJA_FX } from "./ninja-fx.tsx";
import { REINA, REINA_PORTRAIT, REINA_TIP } from "./reina.ts";
import { REINA_FX } from "./reina-fx.tsx";
import { STORM_WIZARD, STORM_WIZARD_PORTRAIT, STORM_WIZARD_TIP } from "./storm-wizard.ts";
import { STORM_WIZARD_FX } from "./storm-wizard-fx.tsx";
import type { Anim, Character } from "./sprite.ts";

export interface Champion {
  id: ChampionId;
  /**
   * His drawing, on the God King's frame (its size, its box and its foot point; its animations, and if he likes one more, `cant`, played once
   * in the 400 ms of the shake when he's tapped with no charges left), with a `black` look: another champion's own secondary
   * colors, the King's armor for Black.
   */
  ch: Character;
  /** Where his bolts leave from, from the top left of his square, in squares: pointing (Play move) and raised (Strike). */
  tip: { point: readonly [number, number]; raised: readonly [number, number] };
  /** What his banners' portrait shows, in frame pixels: the God King's portrait's size. */
  portrait: { x: number; y: number; w: number; h: number };
  /** His own effects on the board (champion-fx.tsx); one left out is the God King's. */
  fx?: Partial<ChampionFx>;
  /** The room a tutorial's light leaves left of him and over him, in hundredths of his square (champions.test.ts: his idle fits). Left out, LIT_ROOM's. */
  lit?: { left: number; over: number };
}

/** The light round a champion standing by: its room on each side of his square, in hundredths; the crowns fit in what's under him. */
export const LIT_ROOM = { left: 8, over: 5, right: 10, under: 30 } as const;

export const CHAMPIONS: Readonly<Record<ChampionId, Champion>> = {
  "god-king": { id: "god-king", ch: GOD_KING, tip: KING_TIP, portrait: GOD_KING_PORTRAIT },
  "storm-wizard": { id: "storm-wizard", ch: STORM_WIZARD, tip: STORM_WIZARD_TIP, portrait: STORM_WIZARD_PORTRAIT, fx: STORM_WIZARD_FX },
  ninja: { id: "ninja", ch: NINJA, tip: NINJA_TIP, portrait: NINJA_PORTRAIT, fx: NINJA_FX, lit: { left: 15, over: 22 } },
  reina: { id: "reina", ch: REINA, tip: REINA_TIP, portrait: REINA_PORTRAIT, fx: REINA_FX, lit: { left: 16, over: 15 } },
  "god-queen": { id: "god-queen", ch: GOD_QUEEN, tip: GOD_QUEEN_TIP, portrait: GOD_QUEEN_PORTRAIT, fx: GOD_QUEEN_FX },
  goose: { id: "goose", ch: GOOSE, tip: GOOSE_TIP, portrait: GOOSE_PORTRAIT, fx: GOOSE_FX, lit: { left: 15, over: 8 } },
  bunny: { id: "bunny", ch: BUNNY, tip: BUNNY_TIP, portrait: BUNNY_PORTRAIT, fx: BUNNY_FX },
  baboon: { id: "baboon", ch: BABOON, tip: BABOON_TIP, portrait: BABOON_PORTRAIT, fx: BABOON_FX },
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

const colorsOf = new Map<string, Readonly<Record<string, string>>>();
/** His palette with a look's colors in it (undefined: as he's drawn). */
function paletteIn({ id, ch }: Champion, look = ""): Readonly<Record<string, string>> {
  const key = `${id}:${look}`;
  let colors = colorsOf.get(key);
  if (!colors) colorsOf.set(key, (colors = { ...ch.palette, ...ch.looks?.[look] }));
  return colors;
}
type Placed<K extends keyof ChampionFx> = Omit<Parameters<ChampionFx[K]>[0], "colors">;
/** One of a champion's effects in a look (the shop's preview shows any of them), or the God King's if he has none of his own. */
export const fxIn = <K extends keyof ChampionFx>(c: Champion, what: K, look: string | undefined, a: Placed<K>) =>
  ((c.fx?.[what] ?? KING_FX[what]) as (a: FxAt) => ReturnType<ChampionFx[K]>)({ ...a, colors: paletteIn(c, look) } as FxAt);
/** One of his effects at a moment (KingCommand), or the God King's if it throws. */
export const championFx = <K extends keyof ChampionFx>(what: K, side: "w" | "b", a: Placed<K>) => withChampion((c) => fxIn(c, what, championLook(side, c.ch), a));

/** Whether he has an animation of his own for a tap with no charges left (`cant`). */
export const championCant = (): boolean => withChampion((c) => !!c.ch.anims.cant);

/** Where that light's box goes in his button, whose height is his square's, with his square in the middle of its foot. */
export function litBox(): Record<string, string> {
  const { left, over } = championOn().lit ?? LIT_ROOM;
  const [w, h] = [left + 100 + LIT_ROOM.right, over + 100 + LIT_ROOM.under];
  return { left: "50%", bottom: `-${LIT_ROOM.under}%`, height: `${h}%`, aspectRatio: `${w} / ${h}`, translate: `${(-100 * (left + 50)) / w}% 0` };
}
