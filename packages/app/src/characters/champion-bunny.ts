/** All of the Bunny that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { BUNNY, BUNNY_PORTRAIT, BUNNY_TIP } from "./bunny.ts";
import { BUNNY_FX } from "./bunny-fx.tsx";
import { BUNNY_LINES, BUNNY_POWER_LINES } from "./bunny-lines.ts";
import { BUNNY_SOUNDS } from "./bunny-sounds.ts";

export const BUNNY_CHAMPION = addChampion({ id: "bunny", ch: BUNNY, tip: BUNNY_TIP, portrait: BUNNY_PORTRAIT, fx: BUNNY_FX }, { lines: BUNNY_LINES, powers: BUNNY_POWER_LINES, sounds: BUNNY_SOUNDS });
