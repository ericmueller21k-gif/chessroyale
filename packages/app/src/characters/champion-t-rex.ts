/** All of the T-Rex that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { T_REX, T_REX_PORTRAIT, T_REX_TIP } from "./t-rex.ts";
import { T_REX_FX } from "./t-rex-fx.tsx";
import { T_REX_LINES, T_REX_POWER_LINES } from "./t-rex-lines.ts";
import { T_REX_SOUNDS } from "./t-rex-sounds.ts";

export const T_REX_CHAMPION = addChampion({ id: "t-rex", ch: T_REX, tip: T_REX_TIP, portrait: T_REX_PORTRAIT, fx: T_REX_FX, lit: { left: 14, over: 5 } }, { lines: T_REX_LINES, powers: T_REX_POWER_LINES, sounds: T_REX_SOUNDS });
