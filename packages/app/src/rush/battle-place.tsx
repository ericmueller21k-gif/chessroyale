import type { ComponentType } from "preact";
import type { CardId } from "@chessroyale/chess/rush";
import { lazyGroup } from "../lazy.tsx";
import { useInnerStep } from "../back-steps.ts";
import type { Skill } from "./kept.ts";

export interface BattleProps {
  deck: CardId[];
  skill: Skill;
  onExit: () => void;
}

/**
 * The battle (Battle.tsx, the screen's), loaded as PLAY is near. Until that file is in the tree this stand-in shows in its place: the glob
 * finds it by itself once it is, with no line to change here.
 */
const file = import.meta.glob<{ Battle: ComponentType<BattleProps> }>("./Battle.tsx")["./Battle.tsx"];
const group = lazyGroup<{ Battle: ComponentType<BattleProps> }>(file ?? (async () => ({ Battle: NoBattle })));
const Battle = group.screen("Battle");
export const warmBattle = (): void => void group.preload();

/** The battle in its box: the frame's middle on a computer, the whole window on a phone. Back leaves it. */
export function BattlePlace(props: BattleProps) {
  useInnerStep(props.onExit);
  return (
    <div class="rush-battle-box">
      <Battle {...props} />
    </div>
  );
}

function NoBattle({ deck, skill, onExit }: BattleProps) {
  return (
    <div class="rush-no-battle">
      <p>The battle isn't built yet. It would start here with {deck.length} cards against the {skill} computer.</p>
      <button type="button" class="btn btn-secondary" onClick={onExit}>
        Back
      </button>
    </div>
  );
}
