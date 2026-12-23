import type { TutorialPiece } from "../in-a-row.tsx";
import { TownView } from "./TownView.tsx";
import { loadTown, openTown, townSteps, type TownDemo } from "./steps.ts";

/**
 * Part 3's first piece: the walk through the small empty town to Hollow (steps.ts), ending on black. The part keeps the opening's pawn
 * (`keepPawn`): it glides to where yours stands in the town.
 */
export const town: TutorialPiece<TownDemo> = { words: "town", load: loadTown, open: openTown, steps: townSteps, View: TownView };
export { TOWN_OPENING } from "./steps.ts";
