/**
 * Champions (Eric, Dec 21; docs/decisions/2026-12-21-champions.md): the figure who fights beside the crowd in a boss battle. The God
 * King is everyone's; another takes his place as a look only: his powers, timings, sizes and places stay the God King's.
 *
 * To add one: draw him in a file of his own (storm-wizard.ts is the pattern: `likeKing` gives each frame the King's time and cue, the
 * file draws the pose), with his chromas in its `looks` (champion-chromas.ts), then a row in champion-voices.ts (his name), a
 * champion-<id>.ts with the rest of him (champion-ninja.ts is the pattern), its row in champion-load.ts, champions-all.ts and
 * champion-sounds.ts, and his files in e2e/areas.json ("the God King"). The build stops on a missing row, and
 * test/champions.test.ts holds him to the contract: the King's animations, timings, box and sizes, and every chroma.
 *
 * Only the God King's drawing is here: another's comes in with his file (`addChampion`). Nothing the first load has imports one of those
 * files, champions-all.ts or champion-sounds.ts (test/first-load.test.ts).
 */
import { championChroma, championColors, championId, championIn, retireChampion } from "../champion-on.ts";
import { chromaLook } from "./champion-chromas.ts";
import { KING_FX, type ChampionFx, type FxAt } from "./champion-fx.tsx";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionId, type ChampionVoice } from "./champion-voices.ts";
import { GOD_KING, GOD_KING_PORTRAIT, KING_TIP } from "./god-king.ts";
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

export const godKing: Champion = { id: DEFAULT_CHAMPION, ch: GOD_KING, tip: KING_TIP, portrait: GOD_KING_PORTRAIT };
/** The champions whose files are in. */
const IN = new Map<ChampionId, Champion>([[godKing.id, godKing]]);

/** Said by a champion's file (champion-<id>.ts) as it loads: he can be drawn now, and speaks with his own lines and sounds. */
export function addChampion(c: Champion, voice: Pick<ChampionVoice, "lines" | "powers" | "sounds">): Champion {
  IN.set(c.id, c);
  Object.assign(CHAMPION_VOICES[c.id], voice);
  championIn(c.id);
  return c;
}

/** Any champion whose file is in. */
export const championHere = (id: ChampionId): Champion | undefined => IN.get(id);
export const championOn = (): Champion => IN.get(championId()) ?? godKing;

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
    return draw(godKing);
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
