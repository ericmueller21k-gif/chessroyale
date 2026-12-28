import type { ChampionWorn } from "./champions.ts";
import { ITEM_COLORS, itemDef, type ItemLook } from "./crates.ts";
import { mulberry32, weightedIndex, type Rng } from "./rng.ts";
import { BOT_LOOKS, SHOP } from "./settings.ts";
import { idHash } from "./votes.ts";

/** What a bot wears: crate items, drawn like anyone's (the app's Avatar). */
export interface BotLook {
  look: ItemLook;
}

type Kind = keyof typeof BOT_LOOKS.odds;
const KINDS = Object.keys(BOT_LOOKS.odds) as Kind[];

const pickOne = <T>(rng: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;
/** A color by the crates' odds (red and yellow common, Pearl rare). */
const colour = (rng: Rng) => ITEM_COLORS[weightedIndex(rng, ITEM_COLORS.map((c) => c.weight))]!.id;

/**
 * A bot's outfit, seeded by its name (or id): the same bot always looks the same, in every match. Mostly one thing (a
 * head piece, a face piece or a weapon), rarely two, plenty plain, at the odds in BOT_LOOKS
 * (settings.ts). Only items that already exist. Nothing here changes how a match is played.
 */
export function botLook(seed: string): BotLook {
  const rng = mulberry32(idHash(`look:${seed}`));
  const kind = KINDS[weightedIndex(rng, KINDS.map((k) => BOT_LOOKS.odds[k]))]!;
  const look: ItemLook = {};
  /** A crate item in its slot: a color (two for two-color items) and a purity in BOT_LOOKS.purity. */
  const wear = (slot: "head" | "face" | "weapon", def: string) => {
    const [lo, hi] = BOT_LOOKS.purity;
    const blemish = Math.round((100 - (lo + rng() * (hi - lo))) * 10) / 10;
    const color = colour(rng);
    const color2 = itemDef(def)?.colors === 2 ? { color2: colour(rng) } : {};
    look[slot] = { def, color, ...color2, blemish, seed: Math.floor(rng() * 2 ** 31) };
  };
  switch (kind) {
    case "head":
      wear("head", pickOne(rng, BOT_LOOKS.head));
      break;
    case "face":
      wear("face", pickOne(rng, BOT_LOOKS.face));
      break;
    case "weapon":
      wear("weapon", pickOne(rng, BOT_LOOKS.weapon));
      break;
    case "two":
      wear("head", pickOne(rng, BOT_LOOKS.head));
      if (rng() < BOT_LOOKS.twoWeaponShare) wear("weapon", pickOne(rng, BOT_LOOKS.weapon));
      else wear("face", pickOne(rng, BOT_LOOKS.face));
      break;
    case "plain":
      break;
  }
  return { look };
}

/**
 * The champion a practice player wears (Dec 28), from its own account's id as its look is from its name: the same one in every game. Null:
 * the God King. Its own stream, so no bot's look moved.
 */
export function botChampion(id: string): ChampionWorn | null {
  const rng = mulberry32(idHash(`champion:${id}`));
  if (rng() < BOT_LOOKS.champion.godKing) return null;
  return { champion: pickOne(rng, SHOP.champions.roll), chroma: pickOne(rng, BOT_LOOKS.champion.chromas), colors: "primary" };
}
