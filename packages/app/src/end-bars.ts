import { divisionShown, tierShown } from "./rank-words.ts";
import { t } from "./i18n/index.ts";
import { RANKED_1V1, XP, rankView, type RankChange, type RankView } from "@chessroyale/core";

/**
 * The end page's bars, worked out before anything moves (EndScreen.tsx draws them): where a count runs, stretch by stretch, and what
 * happens at each crossing. Pure, so every edge is tested (test/end-bars.test.ts): a gain that lands exactly on a level's, a division's
 * or a tier's end crosses it (the next one at 0, never "80 / 80": Eric, Dec 17); a division lost shows the lower division at its top (79)
 * at once; a game into or out of a top tier counts its points like any other, the top tiers' bar full with no "/ 80" (as home's row).
 */

/** What a bar's row shows at one point of its count. */
export interface RowShown {
  /** The row's name: a division ("Gold III"), a top tier ("Transcendent") or a level ("Level 2"). */
  label: string;
  /** RP: the emblem's id ("gold-d3", "transcendent"). */
  emblem: string | null;
  /** The number beside the bar. */
  now: number;
  /** The bar's fill, 0 to 1. */
  share: number;
  /** The bar's span after the number ("/ 80"); null: an open count (a top tier, Radiant I past its 80), the bar full. */
  of: number | null;
}

/** One level, division or tier a count passes through. */
export interface Frame {
  /** Two frames with the same key are the same bar. */
  key: string;
  /** Its place in order: higher is a higher level or rank. */
  order: number;
  label: string;
  emblem: string | null;
  /** RP: the tier ("Gold"), so a crossing knows a new tier from a new division. */
  tier: string | null;
  /** RP: the rank it stands for (the rank-up's names and emblems). */
  view: RankView | null;
  /** The number, the fill and the span at a count in this frame. */
  at: (n: number) => Pick<RowShown, "now" | "share" | "of">;
}

/** A crossing: a level or a division reached (the flash and its pop), a new tier (the rank-up), or a division lost. */
export type Crossing = "up" | "tier" | "down";

/** The count runs from `from` to `to` in one frame, then `then` happens (null: the count's end). */
export interface Stretch {
  from: number;
  to: number;
  frame: Frame;
  then: Crossing | null;
}

/** What a stretch's row shows at a count. */
export const shownAt = (s: Pick<Stretch, "frame">, n: number): RowShown => ({ label: s.frame.label, emblem: s.frame.emblem, ...s.frame.at(n) });

/** Where a count ends: its last stretch at its end. */
export const endShown = (stretches: readonly Stretch[]): RowShown => shownAt(stretches.at(-1)!, stretches.at(-1)!.to);

/** Where a count starts: its first stretch at its start. */
export const startShown = (stretches: readonly Stretch[]): RowShown => shownAt(stretches[0]!, stretches[0]!.from);

/**
 * The stretches of a count from `before` to `after`, given the frame each whole number is in. Going up, a stretch runs on to the next
 * frame's first number (its bar full there: the moment it's crossed), and the next starts there at 0. Going down, a stretch ends at its own
 * last number (a division's 0) and the next starts one lower, at its top (79), since that step is the crossing itself.
 */
export function stretchesOf(before: number, after: number, frameAt: (n: number) => Frame): Stretch[] {
  const dir = Math.sign(after - before);
  const runs: { frame: Frame; first: number; last: number }[] = [];
  for (let n = before; ; n += dir) {
    const f = frameAt(n);
    const run = runs.at(-1);
    if (run && run.frame.key === f.key) run.last = n;
    else runs.push({ frame: f, first: n, last: n });
    if (n === after || dir === 0) break;
  }
  return runs.map((r, i) => {
    const next = runs[i + 1];
    const then: Crossing | null = !next ? null : next.frame.order > r.frame.order ? (next.frame.tier !== r.frame.tier ? "tier" : "up") : "down";
    return { from: r.first, to: next && dir > 0 ? next.first : r.last, frame: r.frame, then };
  });
}

// ---- XP ----

/** XP's level `i` (0 is Level 1, as levelOf counts): its bar runs over `per` (XP.perLevel). */
function levelFrame(i: number, per: number): Frame {
  const base = i * per;
  return { key: `lvl${i}`, order: i, label: t("common.level", { n: i + 1 }), emblem: null, tier: null, view: null, at: (n) => ({ now: n - base, share: (n - base) / per, of: per }) };
}

/** A game's XP, from your total before to after. */
export function xpStretches(before: number, earned: number, per: number = XP.perLevel): Stretch[] {
  const b = Math.max(0, Math.round(before));
  const levels = new Map<number, Frame>();
  const frameAt = (n: number) => {
    const i = Math.floor(n / per);
    let f = levels.get(i);
    if (!f) levels.set(i, (f = levelFrame(i, per)));
    return f;
  };
  return stretchesOf(b, Math.max(0, b + Math.round(earned)), frameAt);
}

// ---- RP ----

const TIER_NAMES = RANKED_1V1.tiers.map((t) => t.name);
const TOP_NAMES = RANKED_1V1.topTiers.map((t) => t.name);

/** A ladder's rank with no place among the top ladders (below the floor, or Radiant I counting on past 80). */
export const ladderView = (at: number): RankView => rankView({ games: RANKED_1V1.placements.games, ladder: Math.max(0, at) });

/**
 * A rank's frame. A division runs over its 80 points (Radiant I's counts on past them, its bar then full and its span gone, as home's row
 * shows it); a top tier counts its points above the floor, its bar full.
 */
export function rankFrame(v: RankView): Frame {
  const per = RANKED_1V1.pointsPerDivision;
  const ladder = v.ladder ?? 0;
  if (v.division === null) {
    const floor = ladder - v.points;
    return { key: `top:${v.tier}`, order: 10_000 + TOP_NAMES.indexOf(v.tier), label: tierShown(v.tier), emblem: v.emblem, tier: v.tier, view: v, at: (n) => ({ now: n - floor, share: 1, of: null }) };
  }
  const base = ladder - v.points;
  const open = v.tier === TIER_NAMES.at(-1) && v.division === 1;
  return {
    key: `div:${v.tier}:${v.division}`,
    order: TIER_NAMES.indexOf(v.tier) * RANKED_1V1.divisions + (RANKED_1V1.divisions - v.division),
    label: divisionShown(v),
    emblem: v.emblem,
    tier: v.tier,
    view: v,
    at: (n) => {
      const now = n - base;
      return { now, share: Math.max(0, Math.min(1, now / per)), of: open && now >= per ? null : per };
    },
  };
}

/**
 * A ranked game's count along the ladder, or null when it has none to count (placements, the game that places you, a game with no points
 * named). Below the top tiers' floor each number is in its division; at the floor and above it is in the rank the game started from while
 * the count is there (a top tier, or Radiant I past 80), else in the rank it ended on, and the last number is always the rank it ended on
 * (a top tier is a place among the highest ladders, so it can change with no ladder crossing).
 */
export function rpStretches(c: RankChange): Stretch[] | null {
  const b = c.before.ladder;
  if (c.points === null || c.placed || b === null || c.after.ladder === null || c.before.placement || c.after.placement) return null;
  const a = Math.max(0, b + c.points);
  const floor = RANKED_1V1.topFloor;
  const fromB = rankFrame(c.before);
  const toA = rankFrame(c.after);
  const divisions = new Map<number, Frame>();
  const frameAt = (n: number): Frame => {
    if (n === a) return toA;
    if (n >= floor) return b >= floor ? fromB : toA;
    const i = Math.floor(n / RANKED_1V1.pointsPerDivision);
    let f = divisions.get(i);
    if (!f) divisions.set(i, (f = rankFrame(ladderView(n))));
    return f;
  };
  return stretchesOf(b, a, frameAt);
}

/** A rank shown still (no count): one stretch where it stands. Placements have none (their bar counts games). */
export function stillStretches(v: RankView): Stretch[] {
  if (v.placement || v.ladder === null) return [];
  return [{ from: v.ladder, to: v.ladder, frame: rankFrame(v), then: null }];
}
