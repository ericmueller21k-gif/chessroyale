import { FRONT_DOOR } from "@chessroyale/core";
import { lazyGroup } from "../../lazy.tsx";
import type { SoloMatch } from "../../solo.ts";
import { BattleView, loadBattle } from "../BattleView.tsx";
import { inARow, type TutorialPiece } from "../in-a-row.tsx";
import { TOWN_OPENING, town } from "../town/index.ts";
import "./boss.css";
import { HollowFight, SETTINGS } from "./fight.ts";
import { steps } from "./steps.ts";

let Solo: typeof SoloMatch;

const crew = lazyGroup(() => import("./Crew.tsx"));
/** The champions' code and pictures. (Asked for as the part loads, so they come during the walk through the town. Without them the black stays, its buttons working, and they're asked for again.) */
async function champions(): Promise<void> {
  for (;;) {
    const m = await crew.preload();
    if (m) return m.warmCrew();
    await new Promise((r) => setTimeout(r, FRONT_DOOR.loadAgainMs));
  }
}
const Crew = crew.screen("Crew", null);

/** The scripted fight with Hollow on the game's own screens (fight.ts), a step at a time (steps.ts). It begins from black. */
const fight: TutorialPiece<HollowFight> = {
  words: "boss",
  load: async () => {
    void crew.preload();
    const [screens, { loadSolo }] = await Promise.all([loadBattle(), import("../../match-load.ts")]);
    const solo = await loadSolo();
    if (!solo) throw new Error("The battle didn't load");
    Solo = solo.SoloMatch;
    screens.prewarmBoss("Hollow");
  },
  open: (ctx) => new HollowFight(ctx, (demo) => new Solo([], ctx.you.name, SETTINGS, false, false, demo), champions),
  steps,
  View: ({ demo }) =>
    demo.black ? (
      <div style={{ height: "100%", background: "#000" }} />
    ) : (
      <div class="boss-fight" data-crew={demo.crew ?? undefined}>
        <BattleView match={demo.match} song={demo} />
        {demo.crew && demo.crew !== "in" && <Crew at={demo.crew} landed={demo.landed} />}
      </div>
    ),
};

/** The Boss Battle tutorial: the walk through the town to his home (town/), then the battle. With no WebGL there's no town: just the battle. */
export const part = inARow("boss", [town, fight], { opening: TOWN_OPENING, keepPawn: true, asInTown: true });
