/** All of the Stargazer that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { STARGAZER, STARGAZER_PORTRAIT, STARGAZER_TIP } from "./stargazer.ts";
import { STARGAZER_FX } from "./stargazer-fx.tsx";
import { STARGAZER_LINES, STARGAZER_POWER_LINES } from "./stargazer-lines.ts";
import { STARGAZER_SOUNDS } from "./stargazer-sounds.ts";

export const STARGAZER_CHAMPION = addChampion({ id: "stargazer", ch: STARGAZER, tip: STARGAZER_TIP, portrait: STARGAZER_PORTRAIT, fx: STARGAZER_FX, lit: { left: 30, over: 20 } }, { lines: STARGAZER_LINES, powers: STARGAZER_POWER_LINES, sounds: STARGAZER_SOUNDS });
