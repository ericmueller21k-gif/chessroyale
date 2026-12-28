/** All of the Baboon that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { BABOON, BABOON_PORTRAIT, BABOON_TIP } from "./baboon.ts";
import { BABOON_FX } from "./baboon-fx.tsx";
import { BABOON_LINES, BABOON_POWER_LINES } from "./baboon-lines.ts";
import { BABOON_SOUNDS } from "./baboon-sounds.ts";

export const BABOON_CHAMPION = addChampion({ id: "baboon", ch: BABOON, tip: BABOON_TIP, portrait: BABOON_PORTRAIT, fx: BABOON_FX }, { lines: BABOON_LINES, powers: BABOON_POWER_LINES, sounds: BABOON_SOUNDS });
