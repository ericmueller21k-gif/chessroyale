import type { TutorialPart } from "../types.ts";
import { TOWN_OPENING, TownView, loadTown, openTown, townSteps, type TownDemo } from "../town/index.ts";

/** (Stand-in on this branch, to try the town: claude/tutorial-boss owns this file.) */
export const part: TutorialPart<{ town: TownDemo }> = {
  id: "boss",
  words: ["boss", "town"],
  load: loadTown,
  opening: TOWN_OPENING,
  keepPawn: true,
  open: (ctx) => ({ town: openTown(ctx) }),
  get steps() {
    return townSteps();
  },
  View: ({ demo }) => <TownView demo={demo.town} />,
};
