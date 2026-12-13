import { LEAVES, RANKED_1V1, rankView, type ModeRankResult, type ModeSummary, type RankChange, type RankMode, type RankView, type RankedLeaves } from "@chessroyale/core";
import { account } from "./account.ts";
import { testSwitchesAllowed } from "./test-switches.ts";

/**
 * Your ranked 1 v 1 rank, for any screen that shows it (the home screen's 1 v 1 button, the queue): from your profile
 * (/api/me), which the server works out. Nothing here is stored on the device.
 */

/**
 * An admin's test rank (Oct 28: so Eric can see every emblem on his phone): `?rank=gold-3` (a tier and its division, 5
 * the lowest to 1), `?rank=transcendent` or `?rank=pearlescent`, shown in place of your own rank on your own screens
 * (home, the stage, the game's strip and result, your profile). Read from the address once, as the page opens (a link
 * that drops the query later keeps it for the page); whether it counts, each time (testSwitchesAllowed): a player's
 * is ignored. Anything else (an unknown tier, a division out of 1-5, a top tier with a division) is ignored too.
 */
export function rankFromSwitch(value: string | null | undefined, R: typeof RANKED_1V1 = RANKED_1V1): RankView | null {
  const m = value?.trim().toLowerCase().match(/^([a-z]+)(?:-(\d))?$/);
  if (!m) return null;
  const [, name, d] = m;
  const t = R.tiers.findIndex((x) => x.name.toLowerCase() === name);
  if (t >= 0) {
    const division = Number(d);
    if (!d || division < 1 || division > R.divisions) return null;
    // (45 RP into that division.)
    const ladder = (t * R.divisions + (R.divisions - division)) * R.pointsPerDivision + Math.min(45, R.pointsPerDivision - 1);
    return rankView({ games: R.placements.games, ladder }, R);
  }
  const top = R.topTiers.find((x) => x.name.toLowerCase() === name);
  if (!top || d) return null;
  // (120 RP over the floor, at the tier's last place.)
  return rankView({ games: R.placements.games, ladder: R.topFloor + 120, place: top.top }, R);
}

const RANK_ASKED = (() => {
  try {
    return rankFromSwitch(new URLSearchParams(globalThis.location?.search ?? "").get("rank"));
  } catch {
    return null;
  }
})();

/** Your rank as your own screens show it: an admin's `?rank=` in its place where the test switches count, else your own. */
export function yourRankShown(real: RankView): RankView;
export function yourRankShown(real: RankView | null): RankView | null;
export function yourRankShown(real: RankView | null): RankView | null {
  return RANK_ASKED && real && testSwitchesAllowed() ? RANK_ASKED : real;
}

/** Your rank as it shows: "Gold II – 45", "Transcendent – 120", "Placement 2/5" (null: no account loaded yet). */
export function ranked1v1Label(): string | null {
  return ranked1v1Rank()?.label ?? null;
}

/** Your rank in full (tier, division, rank points, its color and emblem; placements), or null with no account loaded. */
export function ranked1v1Rank(): RankView | null {
  const p = account().profile;
  return p ? yourRankShown(p.ranked1v1?.rank ?? rankView(null)) : null;
}

/** What home's line under your name says: your rank, "unranked" before your first ranked game, null while loading. */
export type HomeRankLine = RankView | "unranked" | null;

/** Home's line under your name (Oct 28: the rank shown everywhere is ranked 1 v 1's). */
export function homeRankLine(): HomeRankLine {
  const p = account().profile;
  if (!p) return null;
  const shown = ranked1v1Rank()!;
  return shown.placement && !(p.ranked1v1?.games ?? 0) ? "unranked" : shown;
}

// ---------------- Leaving early (ranked's leave rules, L1; docs/areas/ranked.md "Leaving") ----------------

/** Your standing with the leave rules, as the server last said (/api/me): null with none, or while the rules are paused. */
export function yourLeaves(): RankedLeaves | null {
  return account().profile?.leaves ?? null;
}

/** A countdown: h:mm:ss from an hour, m:ss under it (rounded up, as every clock on screen). */
export function untilShown(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(mm).padStart(2, "0")}:${ss}` : `${mm}:${ss}`;
}

/** Ranked is locked for you until then (null: it isn't, at `now`). */
export function rankedLockedUntil(l: RankedLeaves | null, now: number): number | null {
  return l?.lockedUntil && l.lockedUntil > now ? l.lockedUntil : null;
}

/**
 * Home's line above PLAY with 1 v 1 picked, from your standing (null: nothing to say): a lockout and its countdown (PLAY greyed
 * meanwhile), or the delayed queue's extra wait (PLAY as usual: the wait starts when you search). One line on a phone at 320 px.
 */
export function leavesLine(l: RankedLeaves | null, now: number): string | null {
  const until = rankedLockedUntil(l, now);
  if (until) return `${l!.lock === "leaves" ? "Too many leaves" : "You left early"}: 1 v 1 opens in ${untilShown(until - now)}`;
  if (l?.delaySec) return `${l.marks} leaves in your last ${LEAVES.window}: +${Math.round(l.delaySec / 60)} min queue`;
  return null;
}

/** Home's note (the note slot at its top) from your standing: just after a dodge, or while finishing games would clear a delay. */
export function leavesNote(l: RankedLeaves | null): string | null {
  if (l?.dodged) return `You left before the game started${l.dodged.rp > 0 ? `: −${l.dodged.rp} RP` : ""}`;
  // (The count is in the line above PLAY: "5 leaves in your last 20: +5 min queue".)
  if (l && l.marks >= LEAVES.noteAt) return "Finish ranked games to clear your leaves.";
  return null;
}

/** What a dodge now costs, in words for the Abort confirm ("5 RP and a 5-minute wait before your next 1 v 1"; empty: nothing). */
function dodgeCostWords(l: RankedLeaves): string {
  const { rp, lockoutMin } = l.nextDodge;
  const wait = lockoutMin ? `a ${lockoutMin >= 60 ? `${lockoutMin / 60}-hour` : `${lockoutMin}-minute`} wait before your next 1 v 1` : "";
  if (rp && wait) return `${rp} RP and ${wait}`;
  if (rp) return `${rp} RP`;
  return wait;
}

/** The match menu's Abort confirm in a ranked 1 v 1 (before both first moves): what leaving now costs. */
export function abortNote(l: RankedLeaves | null): string {
  if (!l) return "The game is called off: no result, and no rank change.";
  const cost = dodgeCostWords(l);
  return cost ? `The game is called off. Leaving before it starts costs ${cost}.` : "The game is called off. Leaving before it starts goes on your record.";
}

/** The match menu's Resign confirm in a ranked 1 v 1: resigning before your 3rd move is a leave (the loss and LEAVES.leaveRp more). */
export function resignNote(l: RankedLeaves | null, movesMade: number, placed: boolean): string {
  if (!l || movesMade >= LEAVES.quickResignMoves) return "It counts as a loss.";
  return placed ? `It counts as a loss, and resigning this early costs ${LEAVES.leaveRp} RP more.` : "It counts as a loss, and resigning this early goes on your record.";
}

// ---------------- 50 v 50's and Squads' ranks (R2, Dec 5; docs/ideas/mode-ranks.md section 4) ----------------

/**
 * A mode rank as the screens show it: the server's answer, or (`late`, the app's own) a Squads wait that reached MODE_RANK_WAIT's
 * deadline without an answer (xp.ts waitForRank), whose line then points to the profile.
 */
export type ShownModeRank = ModeRankResult & { late?: true };

/** Each mode's name as players read it. */
export const MODE_RANK_NAME: Record<RankMode, string> = { crowd: "50 v 50", squads: "Squads" };

/** Your rank in a mode from your profile (/api/me): null with no account loaded, or while that mode's rank isn't recorded. */
export function yourModeRank(mode: RankMode): ModeSummary | null {
  const p = account().profile;
  return (mode === "crowd" ? p?.crowdRank : p?.squadsRank) ?? null;
}

/**
 * Home's line under your name with a mode picked (Dec 5: "the RANKED row's line reads the picked mode's rank"): 1 v 1's (none picked, or
 * 1 v 1) as before; 50 v 50's or Squads' own, "unranked" before its first counted match (null while loading, or while that mode's rank
 * isn't recorded: 1 v 1's then).
 */
export function homeModeRankLine(mode: RankMode | "1v1" | null): HomeRankLine {
  if (mode !== "crowd" && mode !== "squads") return homeRankLine();
  const m = yourModeRank(mode);
  if (!m) return homeRankLine();
  return m.rank.placement && !m.games ? "unranked" : m.rank;
}

/**
 * Whether anyone else in a 50 v 50 or Squads match was a person, for a result's words when its rank didn't move ("Only bots"): 50 v 50,
 * another person on the standings; Squads, another squad with a person in it. (The Resign confirm's cost line reads the server's word
 * instead, the lobby's `ranked`, which also knows your party and who's a guest: #1263's review, B1.)
 */
export const crowdOthersReal = (rows: readonly { isYou?: boolean; isBot: boolean }[]) => rows.some((r) => !r.isYou && !r.isBot);
export function squadsOthersReal(
  lobby: { squads: readonly { id: number; seats: readonly string[] }[]; players: readonly { id: string; isBot: boolean }[] } | null | undefined,
  mine: number | undefined,
): boolean {
  return !!lobby?.squads.some((sq) => sq.id !== mine && sq.seats.some((id) => lobby.players.some((p) => p.id === id && !p.isBot)));
}

/**
 * A 50 v 50's or Squads' result's rank, in two parts for a small fixed box (the podium's): `big` the change ("+18 RP", "Placed",
 * "No change") and `small` the rank or why ("Gold II – 45", "Only bots"). `r`: the server's answer (undefined while it's coming;
 * null: none, an unranked match). `othersReal`: whether anyone else in the match was a person (false: say so when nothing moved).
 * (The podium is 50 v 50's, which never waits past a deadline, so a wait's `late` has no words here: #1263's review, N2.)
 */
export function modeRankParts(r: ShownModeRank | null | undefined, othersReal: boolean): { big: string; small: string; tone: "gain" | "loss" | "none" | "wait" } {
  // (Short words: the box is narrow, so your row's middle keeps its room on a 360 px phone.)
  if (r === undefined) return { big: "— RP", small: "Updating…", tone: "wait" };
  if (r === null) return { big: "— RP", small: "Unranked", tone: "none" };
  if (r.waiting) return { big: "— RP", small: "Waiting…", tone: "wait" };
  if (!r.counted) return { big: "No change", small: othersReal ? r.rank.label : "Only bots", tone: "none" };
  if (r.rank.placement) return { big: "Placement", small: `${r.rank.placement.played} of ${r.rank.placement.of}`, tone: "none" };
  if (r.rp === null) return { big: "Placed", small: r.rank.label, tone: "none" };
  // (A change of zero reads "+0 RP", as 1 v 1's result line's "(+0)": the review of #1258, N3.)
  return { big: `${r.rp < 0 ? "−" : "+"}${Math.abs(r.rp)} RP`, small: r.rank.label, tone: r.rp > 0 ? "gain" : r.rp < 0 ? "loss" : "none" };
}

/**
 * The same in one line, as 1 v 1's result says it: "Gold II – 45 (+18)", "Placement 2/3", "Placed: Gold IV – 25", "Gold II – 45 (no
 * change)", "No rank change: no other players" (Squads: "only bot squads"); a Squads wait past its deadline, "Your rank will show on
 * your profile".
 */
export function modeRankLine(r: ShownModeRank | null | undefined, othersReal: boolean): string {
  if (r === undefined) return "Updating your rank…";
  if (r === null) return "Unranked match";
  if (r.late) return "Your rank will show on your profile";
  if (r.waiting) return "Rank updates when every squad is placed";
  // (The rank where a reason went read as the reason: "Gold II – 45 (no change)", in the counted line's "(+18)" form. #1258's M5.)
  if (!r.counted) return othersReal ? `${r.rank.label} (no change)` : `No rank change: ${r.mode === "squads" ? "only bot squads" : "no other players"}`;
  if (r.rank.placement) return r.rank.label;
  if (r.rp === null) return `Placed: ${r.rank.label}`;
  return `${r.rank.label} (${r.rp >= 0 ? "+" : "−"}${Math.abs(r.rp)})`;
}

/**
 * A 50 v 50's or Squads' result as the end page's rank row counts it (Eric, Dec 13: mockup B on every end page), in the 1 v 1's form
 * (`RankChange`): undefined while it's coming; null when the match moved nothing (unranked, only bots, fair play holding it, a Squads rank
 * still waiting on the other squads), the row then showing your rank still; a placement game, still at its count; the game that places
 * you, "Placed!" at the new rank; otherwise the points counted from where you were (the rank now less the points, a leave's fee included)
 * to the rank now. The modes' ladder is the 1 v 1's (modeRankSettings: only placements and points a match differ).
 */
export function modeRankChange(r: ShownModeRank | null | undefined): RankChange | null | undefined {
  if (r === undefined) return undefined;
  if (!r || r.waiting || !r.counted) return null;
  const after = r.rank;
  if (after.placement) return { before: after, after, points: null, placed: false };
  if (r.rp === null || after.ladder === null) return { before: rankView(null), after, points: null, placed: true };
  return { before: rankView({ games: RANKED_1V1.placements.games, ladder: Math.max(0, after.ladder - r.rp) }), after, points: r.rp, placed: false };
}

/** Your standing with a mode's leave rules (its own marks), as /api/me last said: null with none, or while they rest. */
export function yourModeLeaves(mode: RankMode): RankedLeaves | null {
  return account().profile?.modeLeaves?.[mode] ?? null;
}

/**
 * Home's line above PLAY with 50 v 50 or Squads picked (Dec 5), from that mode's leaves (null: nothing to say): a lockout's countdown
 * (PLAY greyed meanwhile), or, from LEAVES.noteAt marks, how many more leaves lock it. These modes have no delayed queue. One line on
 * a phone at 320 px.
 */
export function modeLeavesLine(mode: RankMode, l: RankedLeaves | null, now: number): string | null {
  const until = rankedLockedUntil(l, now);
  const name = MODE_RANK_NAME[mode];
  if (until) return `Too many leaves: ${name} opens in ${untilShown(until - now)}`;
  if (l && l.marks >= LEAVES.noteAt) {
    const left = Math.max(1, LEAVES.lockAt - l.marks);
    return `${left} more ${left === 1 ? "leave locks" : "leaves lock"} ${name} for ${LEAVES.lockHours} h`;
  }
  return null;
}

/**
 * The match menu's Resign confirm in a ranked 50 v 50 or Squads lobby (Dec 5, the review of #1258's M1): what leaving mid-match costs
 * the rank, in 1 v 1's form (resignNote), and in the Handbook's words for each mode. `l`: your leaves in that mode (/api/me; null with no
 * account, the rank not recorded or the leave rules resting: nothing to say). `placed`: past the mode's placements (the fee is skipped in
 * them, so a leave only goes on your record).
 */
export function modeLeaveCost(mode: RankMode, l: RankedLeaves | null, placed: boolean): string | null {
  if (!l) return null;
  const where = mode === "squads" ? "Leaving counts as the lowest place your squad could still finish" : "Leaving puts you in the lowest place still open";
  return placed ? `${where} and costs ${LEAVES.leaveRp} RP more.` : `${where} and goes on your record.`;
}

/** The same for you now, from your profile (/api/me): `modeLeaveCost` with your leaves and placements in that mode. */
export function yourModeLeaveCost(mode: RankMode): string | null {
  const m = yourModeRank(mode);
  return modeLeaveCost(mode, yourModeLeaves(mode), !!m && !m.rank.placement);
}

/** Home's note (its top slot) for a mode, from LEAVES.noteAt marks: finishing matches clears them. */
export function modeLeavesNote(mode: RankMode, l: RankedLeaves | null): string | null {
  return l && l.marks >= LEAVES.noteAt ? `Finish ${MODE_RANK_NAME[mode]} matches to clear your leaves.` : null;
}
