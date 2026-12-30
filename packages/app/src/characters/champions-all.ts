/**
 * Every champion, drawn and voiced: for the screens that show any of them (the shop's Champions tab, the locker's, an opening), each a file
 * of its own, and for the tests. Never imported by the first load or a match, which take the one you wear (champion-load.ts).
 */
import { SNOWMAN_CHAMPION } from "./champion-abominable-snowman.ts";
import { BABOON_CHAMPION } from "./champion-baboon.ts";
import { BUNNY_CHAMPION } from "./champion-bunny.ts";
import { GOD_QUEEN_CHAMPION } from "./champion-god-queen.ts";
import { GOOSE_CHAMPION } from "./champion-goose.ts";
import { NINJA_CHAMPION } from "./champion-ninja.ts";
import { REINA_CHAMPION } from "./champion-reina.ts";
import { STORM_WIZARD_CHAMPION } from "./champion-storm-wizard.ts";
import { SUMO_CHAMPION } from "./champion-sumo.ts";
import { TURTLE_CHAMPION } from "./champion-turtle.ts";
import { T_REX_CHAMPION } from "./champion-t-rex.ts";
import { OCTOPUS_CHAMPION } from "./champion-octopus.ts";
import { STARGAZER_CHAMPION } from "./champion-stargazer.ts";
import type { ChampionId } from "./champion-voices.ts";
import { godKing, type Champion } from "./champions.ts";

export const CHAMPIONS: Readonly<Record<ChampionId, Champion>> = {
  "god-king": godKing,
  "storm-wizard": STORM_WIZARD_CHAMPION,
  ninja: NINJA_CHAMPION,
  reina: REINA_CHAMPION,
  "god-queen": GOD_QUEEN_CHAMPION,
  goose: GOOSE_CHAMPION,
  bunny: BUNNY_CHAMPION,
  baboon: BABOON_CHAMPION,
  turtle: TURTLE_CHAMPION,
  sumo: SUMO_CHAMPION,
  "t-rex": T_REX_CHAMPION,
  octopus: OCTOPUS_CHAMPION,
  stargazer: STARGAZER_CHAMPION,
  "abominable-snowman": SNOWMAN_CHAMPION,
};
