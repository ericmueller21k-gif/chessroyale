import type { SoloMatch } from "../../solo.ts";
import { BattleView, loadBattle } from "../BattleView.tsx";
import { inARow, type TutorialPiece } from "../in-a-row.tsx";
import { TOWN_OPENING, town } from "../town/index.ts";
import { HollowFight, SETTINGS } from "./fight.ts";
import { steps } from "./steps.ts";

let Solo: typeof SoloMatch;

/** The scripted fight with Hollow on the game's own screens (fight.ts), a step at a time (steps.ts). It begins from black. */
const fight: TutorialPiece<HollowFight> = {
  words: "boss",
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

/** The Boss Battle tutorial: the walk through the town to his home (town/), then the battle. With no WebGL there's no town: just the battle. */
export const part = inARow("boss", [town, fight], { opening: TOWN_OPENING, keepPawn: true });
