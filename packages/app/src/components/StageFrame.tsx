import type { ComponentChildren } from "preact";
import { t } from "../i18n/index.ts";

/** A computer's stage (styles.css, the stage's own 1024 px): the emblems at 2×. */
export const BIG_STAGE = "(min-width: 1024px)";

/**
 * The 1 v 1 stage's frame: the title, the two sides with "VS" between once both are there (`versus`), and what's under them. The dressed
 * pawns stand in it in DuelStage.tsx; Focus mode's versus moment (screens/DuelFocus.tsx) puts each rank's emblem there.
 */
export function StageFrame({ label, versus, puzzle = false, head, corner, you, them, children }: { label: string; versus: boolean; puzzle?: boolean; head?: ComponentChildren; corner?: ComponentChildren; you: ComponentChildren; them: ComponentChildren; children?: ComponentChildren }) {
  return (
    // (`puzzle`: PLAY's search, its puzzle board and row of buttons under the pawns, and its versus moment in the same frame: dv-puzzling.)
    <section class={`dv-stage${versus ? " dv-versus" : " dv-search"}${puzzle ? " dv-puzzling" : ""}`} aria-label={label}>
      {head && <header class="dv-st-head">{head}</header>}
      {corner}
      <div class="dv-st-row">
        <div class="dv-st-pair" data-tut="duel-pair">
          {you}
          {versus && (
            <span class="dv-st-vs" aria-hidden="true">
              {t("duel.vs")}
            </span>
          )}
          {them}
        </div>
      </div>
      <div class="dv-st-foot">{children}</div>
    </section>
  );
}
