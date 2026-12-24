import { reconnecting } from "../game.ts";
import { t } from "../i18n/index.ts";

/** The status box while the match's connection is being made again: the same box, its words in the away red. */
export function LinkDown() {
  return (
    <div class="waiting-banner link-down" role="status">
      <span class="waiting-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <strong>{reconnecting()}</strong>
    </div>
  );
}

/**
 * A standing status box with nothing to say (Eric, Nov 26: "same treatment" as the vote box): always there, in the same place and size as
 * "White is choosing.", gray like the skeleton rows, with a quiet "Waiting…", never a blank hole. The 50 v 50's status box on your own pick;
 * Squads' pick on a computer while there's nothing to pick. `coach`: a first 50 v 50's line in the same box instead (crowd-coach.ts, Dec 3).
 * `yours`: a 50 v 50's own turn says so, and warns once the next miss removes you (yourMoveLine, Dec 21), before any coach's line.
 */
export function SlotIdle({ coach = null, yours }: { coach?: string | null; yours?: { text: string; last: boolean } }) {
  if (yours && (yours.last || !coach)) {
    return (
      <div class={`waiting-banner slot-idle slot-yours${yours.last ? " last" : ""}`} role="status">
        {yours.text}
      </div>
    );
  }
  if (coach) {
    return (
      <div class="waiting-banner slot-idle slot-coach" role="status">
        {coach}
      </div>
    );
  }
  return (
    <div class="waiting-banner slot-idle" aria-hidden="true">
      <i />
      {t("match.waiting")}
    </div>
  );
}
