/** Every champion's sounds, for the sound worker (sound-worker.ts), which makes them ahead; the page has only those of the champions it loaded. */
import { CHAMPION_VOICES, type ChampionId, type ChampionSounds } from "./champion-voices.ts";
import { BABOON_SOUNDS } from "./baboon-sounds.ts";
import { BUNNY_SOUNDS } from "./bunny-sounds.ts";
import { GOD_QUEEN_SOUNDS } from "./god-queen-sounds.ts";
import { GOOSE_SOUNDS } from "./goose-sounds.ts";
import { NINJA_SOUNDS } from "./ninja-sounds.ts";
import { REINA_SOUNDS } from "./reina-sounds.ts";
import { SNOWMAN_SOUNDS } from "./snowman-sounds.ts";
import { STARGAZER_SOUNDS } from "./stargazer-sounds.ts";
import { STORM_WIZARD_SOUNDS } from "./storm-wizard-sounds.ts";
import { SUMO_SOUNDS } from "./sumo-sounds.ts";
import { T_REX_SOUNDS } from "./t-rex-sounds.ts";
import { OCTOPUS_SOUNDS } from "./octopus-sounds.ts";
import { TURTLE_SOUNDS } from "./turtle-sounds.ts";

const SOUNDS: Readonly<Record<Exclude<ChampionId, "god-king">, ChampionSounds>> = {
  "storm-wizard": STORM_WIZARD_SOUNDS,
  ninja: NINJA_SOUNDS,
  reina: REINA_SOUNDS,
  "god-queen": GOD_QUEEN_SOUNDS,
  goose: GOOSE_SOUNDS,
  bunny: BUNNY_SOUNDS,
  baboon: BABOON_SOUNDS,
  turtle: TURTLE_SOUNDS,
  sumo: SUMO_SOUNDS,
  "t-rex": T_REX_SOUNDS,
  octopus: OCTOPUS_SOUNDS,
  stargazer: STARGAZER_SOUNDS,
  "abominable-snowman": SNOWMAN_SOUNDS,
};
/** The worker's champions have their sounds. */
export function addChampionSounds(): void {
  for (const [id, sounds] of Object.entries(SOUNDS)) CHAMPION_VOICES[id as ChampionId].sounds = sounds;
}
