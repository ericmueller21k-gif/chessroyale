import { createPortal } from "preact/compat";
import { useState } from "preact/hooks";
import { t } from "../i18n/index.ts";
import { setFocusMode, useFocusMode } from "../scoresheets/focus.ts";
import { Fit } from "./Fit.tsx";
import { Sheet } from "./Sheet.tsx";

/**
 * Focus mode's switch on the 1 v 1's stage (Eric, Dec 30), at its top right, with a "?" that says what it does. The same switch as Settings →
 * 1 V 1's. `fixed`: the game has been found, so it shows what this game has, greyed.
 */
export function FocusSwitch({ fixed }: { fixed?: boolean }) {
  const now = useFocusMode();
  const [about, setAbout] = useState(false);
  return (
    <div class={`dv-focus fd-toggle${fixed === undefined ? "" : " disabled"}`} data-testid="focus-switch">
      <label class="dv-focus-label">
        <Fit k="common.focusMode" />
        <input type="checkbox" role="switch" checked={fixed ?? now} disabled={fixed !== undefined} onChange={(e) => setFocusMode(e.currentTarget.checked)} />
      </label>
      <button type="button" class="dv-focus-about" aria-label={t("common.focusWhat")} onClick={() => setAbout(true)}>
        ?
      </button>
      {about &&
        createPortal(
          <Sheet id="focus-title" title={t("common.focusMode")} onClose={() => setAbout(false)}>
            <p class="fd-sub dv-focus-line">{t("common.focusAbout")}</p>
          </Sheet>,
          document.body,
        )}
    </div>
  );
}
