import { ALFIL } from "./data/alfil.ts";
import { BIGBOY } from "./data/bigboy.ts";
import { BIRDIE } from "./data/birdie.ts";
import { BRAMBLE } from "./data/bramble.ts";
import { CHANDY } from "./data/chandy.ts";
import { CLOWN } from "./data/clown.ts";
import { DASH } from "./data/dash.ts";
import { FOLIO } from "./data/folio.ts";
import { GARDENER } from "./data/gardener.ts";
import { GINGERBREAD } from "./data/gingerbread.ts";
import { GREX } from "./data/grex.ts";
import { HOLLOW } from "./data/hollow.ts";
import { HOPPER } from "./data/hopper.ts";
import { MOO } from "./data/moo.ts";
import { PIG } from "./data/pig.ts";
import { SANTA } from "./data/santa.ts";
import { SAWYER } from "./data/sawyer.ts";
import { SMUDGY } from "./data/smudgy.ts";
import { STRANGER } from "./data/stranger.ts";
import { TIGER } from "./data/tiger.ts";
import { TIMBER } from "./data/timber.ts";
import { ZEBRA } from "./data/zebra.ts";
import type { ChampionDef, ChampionId } from "./types.ts";

/** Everyone who can be in a deck, by cost. Each has his own file in data/, and only that file says what he does. */
export const CHAMPIONS: readonly ChampionDef[] = [
  DASH, HOPPER, GINGERBREAD, SMUDGY, GREX, CLOWN, TIMBER, GARDENER, BRAMBLE, SAWYER, PIG, MOO, TIGER, ZEBRA, HOLLOW, FOLIO, BIGBOY, CHANDY, BIRDIE, ALFIL, SANTA, STRANGER,
];

const BY_ID = new Map(CHAMPIONS.map((c) => [c.id, c]));

export function championDef(id: ChampionId): ChampionDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`no champion ${id}`);
  return def;
}

/** Ready-made decks of 10, for the computer and for a player who hasn't picked. */
const DECKS: readonly (readonly ChampionId[])[] = [
  ["dash", "hopper", "gingerbread", "smudgy", "grex", "timber", "moo", "folio", "bigboy", "stranger"],
  ["dash", "dash", "gingerbread", "clown", "gardener", "bramble", "sawyer", "hollow", "chandy", "alfil"],
  ["hopper", "hopper", "smudgy", "gardener", "pig", "moo", "tiger", "zebra", "birdie", "santa"],
  ["dash", "gingerbread", "gingerbread", "grex", "grex", "bramble", "pig", "folio", "bigboy", "chandy"],
];
export const championDeck = (seed: number): ChampionId[] => [...DECKS[(seed >>> 0) % DECKS.length]!];
