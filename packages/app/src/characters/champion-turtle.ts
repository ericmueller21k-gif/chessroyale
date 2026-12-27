/** All of the Turtle that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { TURTLE, TURTLE_PORTRAIT, TURTLE_TIP } from "./turtle.ts";
import { TURTLE_FX } from "./turtle-fx.tsx";
import { TURTLE_LINES, TURTLE_POWER_LINES } from "./turtle-lines.ts";
import { TURTLE_SOUNDS } from "./turtle-sounds.ts";

export const TURTLE_CHAMPION = addChampion({ id: "turtle", ch: TURTLE, tip: TURTLE_TIP, portrait: TURTLE_PORTRAIT, fx: TURTLE_FX, lit: { left: 14, over: 5 } }, { lines: TURTLE_LINES, powers: TURTLE_POWER_LINES, sounds: TURTLE_SOUNDS });
