import type { TutorialPart } from "../types.ts";
import { SquadsDemo } from "./demo.ts";
import { SQUADS_OPENING, SQUADS_STEPS } from "./steps.ts";
import { SquadsTutorialView } from "./View.tsx";
import "./squads.css";

export const part: TutorialPart<SquadsDemo> = {
  id: "squads",
  opening: SQUADS_OPENING,
  keepPawn: true,
  open: (ctx) => new SquadsDemo(ctx),
  steps: SQUADS_STEPS,
  View: SquadsTutorialView,
};
