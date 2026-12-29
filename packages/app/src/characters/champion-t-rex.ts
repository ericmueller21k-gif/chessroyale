/** All of the T-Rex that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { T_REX, T_REX_PORTRAIT, T_REX_TIP } from "./t-rex.ts";

export const T_REX_CHAMPION = addChampion({ id: "t-rex", ch: T_REX, tip: T_REX_TIP, portrait: T_REX_PORTRAIT }, { lines: null, sounds: null });
