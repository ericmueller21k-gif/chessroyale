/** All of Reina that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { REINA, REINA_PORTRAIT, REINA_TIP } from "./reina.ts";
import { REINA_FX } from "./reina-fx.tsx";
import { REINA_LINES, REINA_POWER_LINES } from "./reina-lines.ts";
import { REINA_SOUNDS } from "./reina-sounds.ts";

export const REINA_CHAMPION = addChampion({ id: "reina", ch: REINA, tip: REINA_TIP, portrait: REINA_PORTRAIT, fx: REINA_FX, lit: { left: 16, over: 15 } }, { lines: REINA_LINES, powers: REINA_POWER_LINES, sounds: REINA_SOUNDS });
