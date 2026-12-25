/** All of the Ninja that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { NINJA, NINJA_PORTRAIT, NINJA_TIP } from "./ninja.ts";
import { NINJA_FX } from "./ninja-fx.tsx";
import { NINJA_LINES, NINJA_POWER_LINES } from "./ninja-lines.ts";
import { NINJA_SOUNDS } from "./ninja-sounds.ts";

export const NINJA_CHAMPION = addChampion({ id: "ninja", ch: NINJA, tip: NINJA_TIP, portrait: NINJA_PORTRAIT, fx: NINJA_FX, lit: { left: 15, over: 22 } }, { lines: NINJA_LINES, powers: NINJA_POWER_LINES, sounds: NINJA_SOUNDS });
