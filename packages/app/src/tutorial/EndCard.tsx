import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { WelcomeChestButton } from "./ChestButton.tsx";
import type { TutorialId } from "./open.ts";
import { finishedTutorials } from "./progress.ts";
import { tt } from "./words.ts";

/** The part after this one. */
export function nextPart(part: TutorialId): TutorialPartId | null {
  if (part === "sample" || part === "chest") return null;
  return TUTORIAL.parts[TUTORIAL.parts.indexOf(part) + 1] ?? null;
}

/** Each part's end, played or skipped: "Next: 1 v 1" or "Finish later". */
export function EndCard({ part, skipped, onNext, onClose }: { part: TutorialId; skipped: boolean; onNext: (p: TutorialPartId) => void; onClose: () => void }) {
  const next = nextPart(part);
  const name = tt(`tutorial.kit.${part}`);
  const done = finishedTutorials();
  return (
    <div class="tut-scrim">
      <div class="tut-card" role="dialog" aria-modal="true" aria-labelledby="tut-end" data-testid="tut-end">
        <h2 id="tut-end">{tt(skipped ? "tutorial.kit.skippedTitle" : "tutorial.kit.ended", { part: name })}</h2>
        {part !== "sample" && (
          <p class="tut-of">
            <span class="tut-pips" aria-hidden="true">
              {TUTORIAL.parts.map((p) => (
                <i key={p} class={done.includes(p) ? "on" : ""} />
              ))}
            </span>
            {tt("tutorial.kit.count", { n: done.length, all: TUTORIAL.parts.length })}
          </p>
        )}
        {part !== "sample" && done.length < TUTORIAL.parts.length && <p class="tut-prize">{tt(TUTORIAL.crates ? "tutorial.kit.prizeCrates" : "tutorial.kit.prize")}</p>}
        <p>{tt("tutorial.kit.again")}</p>
        <div class="tut-buttons">
          <WelcomeChestButton />
          {next && (
            <button type="button" class="tut-btn main" onClick={() => onNext(next)}>
              {tt("tutorial.kit.next", { part: tt(`tutorial.kit.${next}`) })}
            </button>
          )}
          <button type="button" class={`tut-btn${next ? "" : " main"}`} onClick={onClose}>
            {tt("tutorial.kit.finishLater")}
          </button>
        </div>
      </div>
    </div>
  );
}
