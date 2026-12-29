/** All of the Sumo Wrestler that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { SUMO, SUMO_PORTRAIT, SUMO_TIP } from "./sumo.ts";
import { SUMO_FX } from "./sumo-fx.tsx";
import { SUMO_LINES, SUMO_POWER_LINES } from "./sumo-lines.ts";
import { SUMO_SOUNDS } from "./sumo-sounds.ts";

export const SUMO_CHAMPION = addChampion({ id: "sumo", ch: SUMO, tip: SUMO_TIP, portrait: SUMO_PORTRAIT, fx: SUMO_FX, lit: { left: 14, over: 12 } }, { lines: SUMO_LINES, powers: SUMO_POWER_LINES, sounds: SUMO_SOUNDS });
