import { inARow } from "../in-a-row.tsx";
import { TOWN_OPENING, town } from "../town/index.ts";

/** (Stand-in on this branch, to try the town: claude/tutorial-boss owns this file.) */
export const part = inARow("boss", [town], { opening: TOWN_OPENING, keepPawn: true });
