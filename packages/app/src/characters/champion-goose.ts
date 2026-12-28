/** All of the Goose that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { GOOSE, GOOSE_PORTRAIT, GOOSE_TIP } from "./goose.ts";
import { GOOSE_FX } from "./goose-fx.tsx";
import { GOOSE_LINES, GOOSE_POWER_LINES } from "./goose-lines.ts";
import { GOOSE_SOUNDS } from "./goose-sounds.ts";

export const GOOSE_CHAMPION = addChampion({ id: "goose", ch: GOOSE, tip: GOOSE_TIP, portrait: GOOSE_PORTRAIT, fx: GOOSE_FX, lit: { left: 15, over: 8 } }, { lines: GOOSE_LINES, powers: GOOSE_POWER_LINES, sounds: GOOSE_SOUNDS });
