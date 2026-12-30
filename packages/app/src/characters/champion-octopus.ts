/** All of the Octopus that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { OCTOPUS, OCTOPUS_PORTRAIT, OCTOPUS_TIP } from "./octopus.ts";
import { OCTOPUS_FX } from "./octopus-fx.tsx";
import { OCTOPUS_LINES, OCTOPUS_POWER_LINES } from "./octopus-lines.ts";
import { OCTOPUS_SOUNDS } from "./octopus-sounds.ts";

export const OCTOPUS_CHAMPION = addChampion({ id: "octopus", ch: OCTOPUS, tip: OCTOPUS_TIP, portrait: OCTOPUS_PORTRAIT, fx: OCTOPUS_FX, lit: { left: 14, over: 6 } }, { lines: OCTOPUS_LINES, powers: OCTOPUS_POWER_LINES, sounds: OCTOPUS_SOUNDS });
