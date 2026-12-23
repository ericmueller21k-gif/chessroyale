import { divisionShown } from "../rank-words.ts";
import { t, num } from "../i18n/index.ts";
import type { ComponentChildren, RefObject } from "preact";
import { RANKED_1V1, rankView, type RankView } from "@chessroyale/core";
import { RankEmblem } from "./RankEmblem.tsx";

/**
 * The rank's row (Eric's mockup B, Dec 13): the end page's bars (EndScreen.tsx, Track `row`) and home's ranked card (RankBarRow) are this
 * one component. In its own small module so home draws it without the end screen's code (Nov 10: the match's screens stay off the first
 * load). Its look is end-screen.css' (`.es-row`, `.es-plate`), imported in main.tsx.
 */

export const fmt = (n: number) => num(Math.round(n));
export const unit = (kind: "xp" | "rp") => kind.toUpperCase();

/** A bar's parts the end screen's sequence moves (EndScreen.tsx useTrackRefs); home's still row has none. */
export interface TrackRefs {
  box: RefObject<HTMLDivElement>;
  gain: RefObject<HTMLSpanElement>;
  who: RefObject<HTMLSpanElement>;
  level: RefObject<HTMLSpanElement>;
  fill: RefObject<HTMLDivElement>;
  pop: RefObject<HTMLSpanElement>;
  now: RefObject<HTMLSpanElement>;
  emblem: RefObject<HTMLSpanElement>;
}

/** A rank's own color, from its emblem's id ("gold-d3" → Gold's, "transcendent"); placements' grey without one (Eric, Dec 13: the rank bar's fill
 * takes the rank's color, one solid color each; they're the tiers' colors in settings.ts, each its emblem's main color). */
export function rankColor(emblem: string | null | undefined): string {
  const tier = emblem?.replace(/-d\d$/, "");
  return [...RANKED_1V1.tiers, ...RANKED_1V1.topTiers].find((t) => t.name.toLowerCase() === tier)?.color ?? rankView(null).color;
}

/**
 * One bar as a row, no box (Eric's mockup B, Dec 13): the name (and an XP row's level) with the landed gain at its right, then the bar and
 * where you are ("43 / 80 RP"); an RP row's emblem drawn big at its left (`.es-plate-emblem`). The end page's rows (Track `row`, `refs`
 * wired for its sequence) and home's ranked card (RankBarRow, still) are this one component.
 */
export function BarRow({ kind, down = false, color, emblem, who, level, share, now, tail, refs, max, value }: { kind: "xp" | "rp"; down?: boolean; color?: string; emblem?: string | null; who: ComponentChildren; level?: string; share: number; now: string; tail: string; refs?: TrackRefs; max: number; value: number }) {
  return (
    <div class={`es-track es-row es-track-${kind}${down ? " es-down" : ""}`} ref={refs?.box} data-testid={`es-track-${kind}`} data-tut={kind} style={color ? { "--rank-c": color } : undefined}>
      {emblem !== undefined && (
        <span ref={refs?.emblem} class="es-emblem-box es-plate-emblem">
          <RankEmblem id={emblem} />
        </span>
      )}
      <div class="es-track-top">
        <span class="es-who">{who}</span>
        {level !== undefined && (
          <span class="es-level" ref={refs?.level} data-testid={`es-level-${kind}`}>
            {level}
          </span>
        )}
        <span class="es-gain" ref={refs?.gain} />
      </div>
      <div class="es-row-bar">
        <div class="es-bar" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
          <div class="es-fill" ref={refs?.fill} style={{ transform: `scaleX(${share})` }} />
          <span class="es-shine" aria-hidden="true" />
          <span class="es-pop" ref={refs?.pop} aria-hidden="true" />
        </div>
        <span class="es-now" ref={refs?.now} data-testid={`es-now-${kind}`}>
          {now}
          <small>{tail}</small>
        </span>
      </div>
    </div>
  );
}

/**
 * Your rank as home's ranked card shows it (Eric, Dec 13: "the emblem on the left, 'Gold II' and the rank bar in the rank's color beside it,
 * like mockup B", the end page's own row): the division and its RP of the division's 80; a top tier (or Radiant I past its 80) its RP with
 * the bar full; placements, the games played of five. Still: nothing counts here.
 */
export function RankBarRow({ rank }: { rank: RankView | null }) {
  const per = RANKED_1V1.pointsPerDivision;
  const p = rank?.placement ?? null;
  const past = !!rank && !p && (rank.division === null || rank.points >= per);
  const title = !rank ? t("home.yourRank") : p ? t("home.placement") : divisionShown(rank);
  const value = !rank ? 0 : p ? p.played : Math.min(per, rank.points);
  const max = p ? p.of : per;
  return (
    <div class="es-plate es-plate-rank fd-rank-plate">
      <BarRow
        kind="rp"
        color={rankColor(rank?.emblem)}
        emblem={rank?.emblem ?? null}
        who={
          <span class="fd-rank1v1" data-testid="es-who-rp">
            {title}
          </span>
        }
        share={past ? 1 : value / max}
        now={fmt(p ? p.played : (rank?.points ?? 0))}
        tail={p ? t("home.ofGames", { n: p.of }) : past ? t("home.rp") : t("home.ofRp", { n: per })}
        max={max}
        value={value}
      />
    </div>
  );
}
