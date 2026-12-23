import type { ComponentChildren } from "preact";
import { clockShown } from "../clock-text.ts";
import { DuelStage, type StageSide } from "../components/DuelStage.tsx";
import { SearchPuzzle } from "../components/SearchPuzzle.tsx";

/**
 * Auto chess's start (docs/areas/autochess.md, "Two players"; drawn in 1 v 1's search stage): your pawn, the platform an opponent will
 * stand on, the puzzle, and one row of buttons. Choosing, searching and found are this one stage, so nothing moves from one to the next:
 * a button that doesn't apply is greyed. `slow`: the game found isn't opening, so Back works. `note`: why a search or a game ended, under "Opponent". `puzzle`: the scenes' still.
 */
export type AcStartStep = { kind: "choose"; note?: string } | { kind: "searching"; waitedMs: number } | { kind: "found"; slow?: boolean };

export function AutoChessStart({ step, you, puzzle, onBack, onBot, onFind, onCancel }: { step: AcStartStep; you: StageSide; puzzle?: ComponentChildren; onBack: () => void; onBot: () => void; onFind: () => void; onCancel: () => void }) {
  const found = step.kind === "found";
  const line = step.kind === "choose" ? "Opponent" : found ? "Opponent found…" : "Finding opponent…";
  const under = step.kind === "searching" ? clockShown(step.waitedMs) : step.kind === "choose" ? step.note : undefined;
  return (
    <div class="fd-home queueing">
      <div class="fd-home-main">
        <DuelStage
          label="Auto chess"
          you={you}
          them={null}
          puzzle
          head={
            <>
              <h2>Auto chess</h2>
              <p class="muted dv-sub">Build an army and watch it fight.</p>
            </>
          }
          waiting={
            <>
              <span class="dv-st-finding">{line}</span>
              {under && <span class={step.kind === "choose" ? "dv-wait ac-start-note" : "dv-wait"}>{under}</span>}
            </>
          }
        >
          {puzzle ?? <SearchPuzzle />}
          <div class="dv-wait-row" role="group" aria-label="Play Auto chess">
            <button type="button" class="btn btn-secondary dv-back" disabled={step.kind === "found" && !step.slow} onClick={onBack}>
              <span aria-hidden="true">‹</span> Back
            </button>
            <button type="button" class="btn btn-secondary" disabled={found} onClick={onBot}>
              Play a bot
            </button>
            <button type="button" class="btn btn-primary" disabled={step.kind !== "choose"} onClick={onFind}>
              Find a player
            </button>
            <button type="button" class="btn btn-secondary dv-cancel" disabled={step.kind !== "searching"} onClick={onCancel}>
              Cancel
            </button>
          </div>
        </DuelStage>
      </div>
    </div>
  );
}
