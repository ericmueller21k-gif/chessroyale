/** All of the Storm Wizard that isn't on the first load (champion-voices.ts has the rest), as one file, loaded when it's needed (champion-load.ts). */
import { addChampion } from "./champions.ts";
import { STORM_WIZARD, STORM_WIZARD_PORTRAIT, STORM_WIZARD_TIP } from "./storm-wizard.ts";
import { STORM_WIZARD_FX } from "./storm-wizard-fx.tsx";
import { STORM_WIZARD_LINES, STORM_WIZARD_POWER_LINES } from "./storm-wizard-lines.ts";
import { STORM_WIZARD_SOUNDS } from "./storm-wizard-sounds.ts";

export const STORM_WIZARD_CHAMPION = addChampion({ id: "storm-wizard", ch: STORM_WIZARD, tip: STORM_WIZARD_TIP, portrait: STORM_WIZARD_PORTRAIT, fx: STORM_WIZARD_FX }, { lines: STORM_WIZARD_LINES, powers: STORM_WIZARD_POWER_LINES, sounds: STORM_WIZARD_SOUNDS });
