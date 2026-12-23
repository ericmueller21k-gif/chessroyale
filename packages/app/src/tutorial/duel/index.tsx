import type { TutorialPart } from "../types.ts";
import { DuelDemo } from "./demo.ts";
import { DUEL_OPENING, DUEL_STEPS } from "./steps.ts";
import { DuelTutorialView } from "./View.tsx";

export const part: TutorialPart<DuelDemo> = {
  id: "duel",
  opening: DUEL_OPENING,
  open: (ctx) => new DuelDemo(ctx),
  steps: DUEL_STEPS,
  View: DuelTutorialView,
};
