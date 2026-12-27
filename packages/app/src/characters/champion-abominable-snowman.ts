/** All of the Abominable Snowman, the champion, that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { SNOWMAN, SNOWMAN_PORTRAIT, SNOWMAN_TIP } from "./snowman.ts";
import { SNOWMAN_FX } from "./snowman-fx.tsx";
import { SNOWMAN_LINES, SNOWMAN_POWER_LINES } from "./snowman-lines.ts";
import { SNOWMAN_SOUNDS } from "./snowman-sounds.ts";

export const SNOWMAN_CHAMPION = addChampion({ id: "abominable-snowman", ch: SNOWMAN, tip: SNOWMAN_TIP, portrait: SNOWMAN_PORTRAIT, fx: SNOWMAN_FX }, { lines: SNOWMAN_LINES, powers: SNOWMAN_POWER_LINES, sounds: SNOWMAN_SOUNDS });
