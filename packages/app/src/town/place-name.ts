import { t, type Key } from "../i18n/index.ts";
import type { HomeId } from "./world.ts";

/** A place of the town by its id: a boss's home, the Colosseum, the town's shop, or the Holiday Dungeon's gate. */
export type PlaceId = HomeId | "coliseum" | "shop" | "dungeon";

const PLACE: Readonly<Record<PlaceId, Key>> = {
  tiger: "town.placeTiger",
  gingerbread: "town.placeGingerbread",
  grex: "town.placeGrex",
  hollow: "town.placeHollow",
  moo: "town.placeMoo",
  clown: "town.placeClown",
  bigboy: "town.placeBigboy",
  sawyer: "town.placeSawyer",
  pig: "town.placePig",
  smudgy: "town.placeSmudgy",
  hopper: "town.placeHopper",
  gardener: "town.placeGardener",
  alfil: "town.placeAlfil",
  folio: "town.placeFolio",
  timber: "town.placeTimber",
  dash: "town.placeDash",
  zebra: "town.placeZebra",
  recluse: "town.placeRecluse",
  chandy: "town.placeChandy",
  birdie: "town.placeBirdie",
  bramble: "town.placeBramble",
  tower: "town.placeTower",
  coliseum: "town.placeColiseum",
  shop: "town.shop",
  dungeon: "town.placeDungeon",
};

/**
 * A place's name in the language on screen: on its card, over its roof, in its room's banner. The signs painted on the buildings keep
 * world.ts's `name`, in English: they're pictures, in a pixel font with English letters only.
 */
export const placeName = (id: PlaceId): string => t(PLACE[id]);
