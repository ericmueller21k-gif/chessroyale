import { useLayoutEffect } from "preact/hooks";
import { closedNoteRead } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";

/**
 * An account closed because its player is under the age for one (Eric, Dec 24; core player-age.ts ageClosedLine): shown when the coin shop's
 * birthday question closes it, and at every way in while it can still be reopened. Over any screen (main.tsx), so nothing moves.
 */
export function ClosedCard() {
  const { closedNote } = useAccount();
  return closedNote ? <Card line={closedNote.line} /> : null;
}

function Card({ line }: { line: string }) {
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), closedNoteRead());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  const [before, mail, after] = line.split(/(\S+@hunchess\.com)/);
  return (
    <div class="fd-sheet-scrim su-scrim closed-scrim">
      <div class="fd-sheet su-card closed-card" role="alertdialog" aria-modal="true" aria-labelledby="closed-title" aria-describedby="closed-line">
        <h2 id="closed-title" class="su-title">
          Your account is closed
        </h2>
        <p id="closed-line" class="fd-sub su-body">
          {before}
          {mail && <a href={`mailto:${mail}`}>{mail}</a>}
          {after}
        </p>
        <button type="button" class="fd-btn primary" autoFocus onClick={closedNoteRead}>
          OK
        </button>
      </div>
    </div>
  );
}
