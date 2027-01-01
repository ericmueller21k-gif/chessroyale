import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useRef, useState } from "preact/hooks";
import { account } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { chestWaits } from "../welcome-chest/unseen.ts";
import { chestPage, showChest } from "./ChestButton.tsx";
import { closeTutorial, matchOn, type TutorialId } from "./open.ts";
import { finishedTutorials } from "./progress.ts";
import { tt } from "./words.ts";

/** The next part after this one that isn't finished yet: they can be played in any order. */
export function nextPart(part: TutorialId, done: readonly TutorialPartId[]): TutorialPartId | null {
  if (part === "sample" || part === "chest" || part === "climb") return null;
  return TUTORIAL.parts.slice(TUTORIAL.parts.indexOf(part) + 1).find((p) => !done.includes(p)) ?? null;
}

/** Whether this card offers the Welcome Chest: all five are finished, whichever came last, and it hasn't been opened. */
const chestDue = (): boolean => chestWaits() || (finishedTutorials().length === TUTORIAL.parts.length && !!account().profile?.locker && account().profile!.locker!.chest !== "opened");

/**
 * "Open your Welcome Chest": one tap starts its opening, with no page between. The card stays until the opening can be drawn, so nothing else
 * shows in between. Greyed until the server has said the chest is there (the fifth finish still on its way).
 */
function WelcomeChestButton() {
  useAccount();
  const [going, setGoing] = useState(false);
  const here = useRef(true);
  useEffect(() => {
    void chestPage.preload();
    return () => void (here.current = false);
  }, []);
  const go = async () => {
    setGoing(true);
    await chestPage.preload();
    if (!here.current || matchOn()) return;
    showChest("opening");
    closeTutorial();
  };
  return (
    <button type="button" class="tut-btn main" data-testid="tut-chest" disabled={going || !chestWaits()} onClick={() => void go()}>
      {tt("tutorial.kit.openChest")}
    </button>
  );
}

/** Each part's end, played or skipped: "Open your Welcome Chest" once all five are finished, else "Next: 1 v 1"; and "Finish later". */
export function EndCard({ part, skipped, onNext, onClose }: { part: TutorialId; skipped: boolean; onNext: (p: TutorialPartId) => void; onClose: () => void }) {
  const name = tt(`tutorial.kit.${part}`);
  const done = finishedTutorials();
  // (Settled as the card comes up, so it never grows.)
  const [chest] = useState(chestDue);
  const next = chest ? null : nextPart(part, done);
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
          {chest && <WelcomeChestButton />}
          {next && (
            <button type="button" class="tut-btn main" onClick={() => onNext(next)}>
              {tt("tutorial.kit.next", { part: tt(`tutorial.kit.${next}`) })}
            </button>
          )}
          <button type="button" class={`tut-btn${next || chest ? "" : " main"}`} onClick={onClose}>
            {tt("tutorial.kit.finishLater")}
          </button>
        </div>
      </div>
    </div>
  );
}
