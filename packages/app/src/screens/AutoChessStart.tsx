import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";
import { clockShown } from "../clock-text.ts";
import { DuelStage, type StageSide } from "../components/DuelStage.tsx";
import { useFitLines } from "../components/Fit.tsx";
import { SearchPuzzle, ShowPuzzles, usePuzzles, type Puzzles } from "../components/SearchPuzzle.tsx";
import { t } from "../i18n/index.ts";

/**
 * Auto chess's start (docs/areas/autochess.md, "Two players"; drawn in 1 v 1's search stage): your pawn, the platform an opponent will
 * stand on, the puzzle, and one row of buttons. Choosing, searching and found are this one stage, so nothing moves from one to the next:
 * a button that doesn't apply is greyed. The empty platform invites a friend while you choose (`onInvite`; none: friends aren't available
 * here). `with`: a friend's invite, in place of the search's words. `slow`: the game found isn't opening, so Back works. `lost`: the server isn't answering.
 * `note`: why a search or a game ended, under "Opponent". `puzzle`, `held`: the scenes' still, and whether the puzzles show.
 */
export type AcStartStep = { kind: "choose"; note?: string } | { kind: "searching"; waitedMs: number; lost?: boolean; with?: { words: string; name: string } } | { kind: "found"; slow?: boolean };

export function AutoChessStart({ step, you, puzzle, onBack, onBot, onFind, onCancel, onInvite, held }: { step: AcStartStep; you: StageSide; puzzle?: ComponentChildren; onBack: () => void; onBot: () => void; onFind: () => void; onCancel: () => void; onInvite?: () => void; held?: Puzzles }) {
  const found = step.kind === "found";
  const lost = step.kind === "searching" && step.lost;
  const line = step.kind === "choose" ? t(onInvite ? "autochess.inviteFriend" : "autochess.opponent") : t(found ? "autochess.found" : lost ? "autochess.reconnecting" : "autochess.finding");
  const friend = step.kind === "searching" && !lost ? step.with : undefined;
  // (Their name has a line of its own, and a long one gets a smaller font, never a cut.)
  const them = useRef<HTMLSpanElement>(null);
  const mine = usePuzzles();
  const puzzles = held ?? mine;
  useFitLines(them, friend?.name ?? "");
  const under = step.kind === "searching" ? clockShown(step.waitedMs) : step.kind === "choose" ? step.note : undefined;
  return (
    <div class="fd-home queueing">
      <div class="fd-home-main">
        <DuelStage
          label={t("autochess.title")}
          you={you}
          them={null}
          tap={step.kind === "choose" && onInvite ? { label: t("autochess.inviteFriend"), go: onInvite } : undefined}
          puzzle={!puzzles.hidden}
          head={
            <>
              <h2>{t("autochess.title")}</h2>
              <p class="muted dv-sub">{t("autochess.about")}</p>
            </>
          }
          waiting={
            <>
              {friend ? (
                <span key="friend" class="dv-st-finding ac-start-with" ref={them}>
                  <span>{friend.words} </span>
                  <span data-fit>{friend.name}</span>
                </span>
              ) : (
                <span class="dv-st-finding">{line}</span>
              )}
              {under && <span class={step.kind === "choose" ? "dv-wait ac-start-note" : "dv-wait"}>{under}</span>}
            </>
          }
        >
          {puzzles.hidden ? <ShowPuzzles onShow={puzzles.show} offer={step.kind === "searching" && puzzles.offer} /> : (puzzle ?? <SearchPuzzle onHide={puzzles.hide} />)}
          <div class="dv-wait-row" role="group" aria-label={t("autochess.play")}>
            <button type="button" class="btn btn-secondary dv-back" disabled={step.kind === "found" && !step.slow} onClick={onBack}>
              <span aria-hidden="true">‹</span> {t("autochess.back")}
            </button>
            <button type="button" class="btn btn-secondary" disabled={found} onClick={onBot}>
              {t("autochess.playBot")}
            </button>
            <button type="button" class="btn btn-primary" disabled={step.kind !== "choose"} onClick={onFind}>
              {t("autochess.findPlayer")}
            </button>
            <button type="button" class="btn btn-secondary dv-cancel" disabled={step.kind !== "searching"} onClick={onCancel}>
              {t("autochess.cancel")}
            </button>
          </div>
        </DuelStage>
      </div>
    </div>
  );
}
