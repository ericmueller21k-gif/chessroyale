import type { ComponentChildren } from "preact";
import type { ItemLook, RankView } from "@chessroyale/core";
import { DressedPawn } from "./FrontDoor.tsx";
import { DuelRankPill } from "./DuelRankPill.tsx";
import { RankEmblem } from "./RankEmblem.tsx";
import { useMedia } from "./QuickChat.tsx";
import { t } from "../i18n/index.ts";

/** A computer's stage (styles.css, the stage's own 1024 px): the emblems at 2×. */
const BIG_STAGE = "(min-width: 1024px)";

/**
 * Ranked 1 v 1's stage (Eric, Oct 16: "your character's sitting there, and then there's like kind of this empty
 * platform thing like waiting, and then when your opponent joins, like their pawn loads up next to you"). Your big
 * dressed pawn on a platform on the left; on the right an empty platform with a quiet waiting pulse until the
 * opponent's pawn drops onto it, with their name and rank. The search and the versus moment are this one stage, so
 * nothing on it moves when the opponent arrives: their pawn, name and rank are all that appear.
 *
 * Only transforms and opacity animate (styles `dv-st-`); `prefers-reduced-motion` turns every animation off.
 */

export interface StageSide {
  name: string;
  look: ItemLook | null | undefined;
  rank: RankView | null;
}

/** The empty side as a button (Auto chess: invite a friend), with a "+" on its platform. */
export interface StageTap {
  label: string;
  go: () => void;
}

/** One side: the pawn standing on its platform, and under it the name and rank (or what the empty side says). */
function Spot({ who, side, waiting, big, tap, plain }: { who: StageSide | null; side: "you" | "them"; waiting?: ComponentChildren; big: boolean; tap?: StageTap; plain: boolean }) {
  return (
    <div class={`dv-st-side dv-st-${side}${who ? " on" : ""}`}>
      <div class="dv-st-spot">
        {!plain && <span class="dv-st-plat" aria-hidden="true" />}
        {plain ? (
          // (Focus mode: no figures. Their room stays, with the rank's emblem in its middle.)
          who && <RankEmblem rank={who.rank} scale={big ? 2 : 1} class="dv-st-plain" />
        ) : who ? (
          // (Its own key: the opponent's pawn mounts when they arrive, so its drop plays then, once.)
          <span class="dv-st-pawn" key="pawn">
            <span class="dv-st-idle">
              <DressedPawn look={who.look ?? undefined} size="stage" />
            </span>
            {/* Their rank's emblem at the pawn's outer top corner (absolute: it arrives with the pawn and moves nothing). */}
            <RankEmblem rank={who.rank} scale={big ? 2 : 1} class="dv-st-emblem" />
          </span>
        ) : (
          <span class="dv-st-empty" key="empty" aria-hidden="true">
            <span class="dv-st-ring" />
            <span class="dv-st-ring two" />
            <span class="dv-st-ghost">
              <DressedPawn size="stage" />
            </span>
          </span>
        )}
        {tap && (
          <span class="dv-st-plus" aria-hidden="true">
            +
          </span>
        )}
      </div>
      <div class="dv-st-id" aria-live={side === "them" ? "polite" : undefined}>
        {who ? (
          <>
            <strong class="dv-st-name">{who.name}</strong>
            {who.rank && <DuelRankPill rank={who.rank} class="dv-st-rank" />}
          </>
        ) : (
          waiting
        )}
      </div>
      {/* (Over the whole side, platform and words, taking no room.) */}
      {tap && <button type="button" class="dv-st-tap" aria-label={tap.label} onClick={tap.go} />}
    </div>
  );
}

/**
 * The stage: `you` on the left, `them` (null while searching) on the right, "VS" between once they're there.
 * `waiting`: what the empty side says. `head` above, `children` under it (the line, the choices, Cancel; on PLAY's search the puzzle and
 * the row of buttons). `tap`: the empty side is a button. `plain`: no figures (Focus mode's versus moment). `corner`: at the top right
 * (Focus mode's switch).
 */
export function DuelStage({ you, them, waiting, head, children, label, puzzle = false, tap, plain = false, corner }: { you: StageSide; them: StageSide | null; waiting: ComponentChildren; tap?: StageTap; head?: ComponentChildren; children?: ComponentChildren; label: string; puzzle?: boolean; plain?: boolean; corner?: ComponentChildren }) {
  const big = useMedia(BIG_STAGE);
  return (
    // (`puzzle`: PLAY's search, its puzzle board and row of buttons under the pawns, and its versus moment in the same frame: dv-puzzling.)
    <section class={`dv-stage${them ? " dv-versus" : " dv-search"}${puzzle ? " dv-puzzling" : ""}`} aria-label={label}>
      {head && <header class="dv-st-head">{head}</header>}
      {corner}
      <div class="dv-st-row">
        <div class="dv-st-pair" data-tut="duel-pair">
          {/* (PLAY's search: the pawns are smaller there, so their emblems are 1× on a computer too.) */}
          <Spot who={you} side="you" big={big && !puzzle} plain={plain} />
          {them && (
            <span class="dv-st-vs" aria-hidden="true">
              {t("duel.vs")}
            </span>
          )}
          <Spot who={them} side="them" waiting={waiting} big={big && !puzzle} tap={them ? undefined : tap} plain={plain} />
        </div>
      </div>
      <div class="dv-st-foot">{children}</div>
    </section>
  );
}
