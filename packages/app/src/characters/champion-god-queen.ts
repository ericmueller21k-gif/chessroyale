/** All of the God Queen that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { GOD_QUEEN, GOD_QUEEN_PORTRAIT, GOD_QUEEN_TIP } from "./god-queen.ts";
import { GOD_QUEEN_FX } from "./god-queen-fx.tsx";
import { GOD_QUEEN_LINES, GOD_QUEEN_POWER_LINES } from "./god-queen-lines.ts";
import { GOD_QUEEN_SOUNDS } from "./god-queen-sounds.ts";

export const GOD_QUEEN_CHAMPION = addChampion({ id: "god-queen", ch: GOD_QUEEN, tip: GOD_QUEEN_TIP, portrait: GOD_QUEEN_PORTRAIT, fx: GOD_QUEEN_FX }, { lines: GOD_QUEEN_LINES, powers: GOD_QUEEN_POWER_LINES, sounds: GOD_QUEEN_SOUNDS });
