/** All of the Sumo Wrestler that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { SUMO, SUMO_PORTRAIT, SUMO_TIP } from "./sumo.ts";

export const SUMO_CHAMPION = addChampion({ id: "sumo", ch: SUMO, tip: SUMO_TIP, portrait: SUMO_PORTRAIT, lit: { left: 14, over: 12 } }, { lines: null, sounds: null });
