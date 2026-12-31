import { deckFor, type CardId } from "@chessroyale/chess/rush";
import { useInnerStep } from "../back-steps.ts";
import { lazyGroup } from "../lazy.tsx";
import type { Skill } from "./kept.ts";

const group = lazyGroup(() => import("./Battle.tsx"));
const RushBattle = group.screen("RushBattle");
/** PLAY is near: the battle's code comes. */
export const warmBattle = (): void => void group.preload();
export const seedNow = (): number => Math.floor(Math.random() * 2 ** 31);

/** The battle in its box (the frame's middle on a computer, the whole window on a phone), against a new deck each time. Back leaves it. */
export function BattlePlace({ deck, skill, onExit }: { deck: () => CardId[]; skill: Skill; onExit: () => void }) {
  useInnerStep(onExit);
  return (
    <div class="rk-battle-box">
      <RushBattle decks={() => [deck(), deckFor(seedNow())]} skill={skill} onBack={onExit} />
    </div>
  );
}
