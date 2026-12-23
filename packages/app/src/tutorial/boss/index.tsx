import type { SoloMatch } from "../../solo.ts";
import { BattleView, loadBattle } from "../BattleView.tsx";
import type { TutorialPart } from "../types.ts";
import { HollowFight, SETTINGS } from "./fight.ts";
import { steps } from "./steps.ts";

let Solo: typeof SoloMatch;

/** The Boss Battle tutorial: a scripted fight with Hollow on the game's own screens (fight.ts), a step at a time (steps.ts). */
export const part: TutorialPart<HollowFight> = {
  id: "boss",
  load: async () => {
    const [screens, { loadSolo }] = await Promise.all([loadBattle(), import("../../match-load.ts")]);
    const solo = await loadSolo();
    if (!solo) throw new Error("The battle didn't load");
    Solo = solo.SoloMatch;
    screens.prewarmBoss("Hollow");
  },
  open: (ctx) => new HollowFight(ctx, (demo) => new Solo([], ctx.you.name, SETTINGS, false, false, demo)),
  steps,
  View: ({ demo }) => (demo.black ? <div style={{ height: "100%", background: "#000" }} /> : <BattleView match={demo.match} />),
};
