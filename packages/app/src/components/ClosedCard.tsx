import { useLayoutEffect } from "preact/hooks";
import { t } from "../i18n/index.ts";
import { closedNoteRead } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { SupportCode } from "./SupportCode.tsx";
import { Fit } from "./Fit.tsx";

/**
 * A closed account (Eric, Dec 24; core player-age.ts ageClosedLine, payments.ts BUY_LINES.closed): shown when the coin shop's birthday
 * question closes it, and at every way in, with the code its player can send support. Over any screen (main.tsx), so nothing moves.
 */
export function ClosedCard() {
  const { closedNote } = useAccount();
  return closedNote ? <Card line={closedNote.line} code={closedNote.code} /> : null;
}

function Card({ line, code }: { line: string; code: string | null }) {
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
          <Fit k="signin.closed.title" />
        </h2>
        <p id="closed-line" class="fd-sub su-body">
          {before}
          {mail && <a href={`mailto:${mail}`}>{mail}</a>}
          {after}
        </p>
        <SupportCode code={code} />
        <button type="button" class="fd-btn primary" autoFocus onClick={closedNoteRead}>
          {t("common.ok")}
        </button>
      </div>
    </div>
  );
}
