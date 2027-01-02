import { t } from "../i18n/index.ts";
import { useEffect, useState } from "preact/hooks";
import { useEscape } from "../hooks.ts";
import { useSeenOnce } from "../seen-once.ts";
import { FdButton } from "./FrontDoor.tsx";

/**
 * "You've been dropped from the town": the pop-up on home after the town sent you out for being away (town/afk.ts; Eric, on #542:
 * "it just sends you a pop-up and just says like, you've been dropped out of the town… we don't want AFK players sitting in there").
 * The app's sheet (`fd-sheet`: from the foot on a phone, in the middle on a wide screen), one OK. Shown once per time out
 * (seen-once.ts): its OK, or three seconds on the screen, and the next home hasn't got it.
 */

let pending = false;
const subs = new Set<() => void>();

/** The town sent you out for being away: home shows the pop-up. */
export function showAwayNote() {
  pending = true;
  subs.forEach((f) => f());
}

export function AwayNote() {
  const [on, setOn] = useState(pending);
  useEffect(() => {
    const sync = () => setOn(pending);
    subs.add(sync);
    sync();
    return () => void subs.delete(sync);
  }, []);
  const one = useSeenOnce(on ? ["away"] : [], null, () => void (pending = false));
  const ok = () => {
    one.close();
    setOn(false);
  };
  useEscape(ok, on);
  if (!on) return null;
  return (
    <div class="fd-sheet-scrim away-scrim" onClick={(e) => e.target === e.currentTarget && ok()}>
      <div class="fd-sheet away-note" role="alertdialog" aria-modal="true" aria-labelledby="away-title" aria-describedby="away-text" ref={one.box}>
        <div class="fd-sheet-head">
          <h2 id="away-title">{t("notices.dropped")}</h2>
        </div>
        <p class="fd-sub" id="away-text">
          {t("notices.droppedAbout")}
        </p>
        <FdButton primary onClick={ok}>
          {t("common.ok")}
        </FdButton>
      </div>
    </div>
  );
}
