import { t } from "../i18n/index.ts";
import type { ComponentChildren } from "preact";
import { BackStep } from "../back-steps.ts";
import { useEscape } from "../hooks.ts";

/**
 * A sheet over the page (a profile's full list of matches or a worn item's details, the 1 v 1 Ranks pop-up): ✕, Escape or a tap outside
 * closes it. `class`: the sheet's own extra class.
 */
export function Sheet({ id, title, onClose, children, class: cls = "" }: { id: string; title: string; onClose: () => void; children: ComponentChildren; class?: string }) {
  useEscape(onClose);
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <BackStep onClose={onClose} />
      <div class={`fd-sheet ${cls}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div class="fd-sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
