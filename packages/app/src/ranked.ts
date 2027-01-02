import { rankShown } from "./rank-words.ts";
import { t } from "./i18n/index.ts";
import { LEAVES, RANKED_1V1, rankView, type ModeRankResult, type ModeSummary, type RankChange, type RankMode, type RankView, type RankedLeaves } from "@chessroyale/core";
import { account, type Profile } from "./account.ts";
import type { MatchExit } from "./components/MatchMenu.tsx";
import type { DuelSession } from "./duel.ts";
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
  const rank = ranked1v1Rank();
  return rank && rankShown(rank);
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
  if (until) return l!.lock === "leaves" ? t("home.leavesLocked", { mode: t("common.duel"), time: untilShown(until - now) }) : t("home.leftEarly", { time: untilShown(until - now) });
  if (l?.delaySec) return t("home.leavesDelay", { n: l.marks, of: LEAVES.window, min: Math.round(l.delaySec / 60) });
  return null;
}

/** Home's note (the note slot at its top) from your standing: just after a dodge, or while finishing games would clear a delay. */
export function leavesNote(l: RankedLeaves | null): string | null {
  if (l?.dodged) return l.dodged.rp > 0 ? t("home.leftBeforeCost", { n: l.dodged.rp }) : t("home.leftBefore");
  // (The count is in the line above PLAY: "5 leaves in your last 20: +5 min queue".)
  if (l && l.marks >= LEAVES.noteAt) return t("home.clearRanked");
  return null;
}

/** What a dodge now costs, in words for the Abort confirm ("5 RP and a 5-minute wait before your next 1 v 1"; empty: nothing). */
function dodgeCostWords(l: RankedLeaves): string {
  const { rp, lockoutMin } = l.nextDodge;
  const wait = !lockoutMin ? "" : lockoutMin >= 60 ? t("results.waitHours", { n: lockoutMin / 60 }) : t("results.waitMinutes", { n: lockoutMin });
  if (rp && wait) return t("results.rpAndWait", { n: rp, wait });
  if (rp) return t("results.rp", { n: rp });
  return wait;
}

/** The match menu's Abort confirm in a ranked 1 v 1 (before both first moves): what leaving now costs. */
export function abortNote(l: RankedLeaves | null): string {
  if (!l) return t("results.abortFree");
  const cost = dodgeCostWords(l);
  return cost ? t("results.abortCosts", { cost }) : t("results.abortRecord");
}

/** The match menu's Resign confirm in a ranked 1 v 1: resigning before your 3rd move is a leave (the loss and LEAVES.leaveRp more). */
export function resignNote(l: RankedLeaves | null, movesMade: number, placed: boolean): string {
  if (!l || movesMade >= LEAVES.quickResignMoves) return t("results.countsLoss");
  return placed ? t("results.resignCosts", { n: LEAVES.leaveRp }) : t("results.resignRecord");
}

/**
 * What leaving a 1 v 1 means right now, for its gear and a computer's side menu alike (null: nothing to leave). Abort before both first
 * moves (nothing recorded); after, resign (a loss). A Weekly Cup game has no Abort: resigning before both first moves is a loss too. In a
 * ranked game the confirm says what leaving costs (ranked's leave rules, L1); a bot's or the town's game costs nothing.
 */
export function duelExit(session: Pick<DuelSession, "snapshot" | "resign">): MatchExit | null {
  const snap = session.snapshot();
  if (snap.phase === "over" || snap.gone) return null;
  const leaves = !snap.town && !snap.bot ? yourLeaves() : null;
  const go = () => session.resign();
  // (The notes are read as the menu draws them, once the game's words are here: the app asks for this exit before then.)
  if (snap.moves.length < 2 && !snap.event) return { kind: "leave", get note() { return abortNote(leaves); }, go };
  const mine = snap.you === "w" ? Math.ceil(snap.moves.length / 2) : Math.floor(snap.moves.length / 2);
  return { kind: "resign", get note() { return resignNote(leaves, mine, (account().profile?.ranked1v1?.rank.ladder ?? null) !== null); }, go };
}

// ---------------- 50 v 50's and Squads' ranks (R2, Dec 5; docs/ideas/mode-ranks.md section 4) ----------------

/**
 * A mode rank as the screens show it: the server's answer, or (`late`, the app's own) a Squads wait that reached MODE_RANK_WAIT's
 * deadline without an answer (xp.ts waitForRank), whose line then points to the profile.
 */
export type ShownModeRank = ModeRankResult & { late?: true };

/** Each mode's name as players read it. */
export const modeRankName = (mode: RankMode) => t(mode === "squads" ? "common.squads" : "common.crowd");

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
 * Whether anyone else in a Squads match was a person (another squad with a person in it), for a result's words when its rank
 * didn't move. (The Resign confirm's cost line reads the server's word
 * instead, the lobby's `ranked`, which also knows your party and who's a guest: #1263's review, B1.)
 */
export function squadsOthersReal(
  lobby: { squads: readonly { id: number; seats: readonly string[] }[]; players: readonly { id: string; isBot: boolean }[] } | null | undefined,
  mine: number | undefined,
): boolean {
  return !!lobby?.squads.some((sq) => sq.id !== mine && sq.seats.some((id) => lobby.players.some((p) => p.id === id && !p.isBot)));
}

/**
 * The same in one line, as 1 v 1's result says it: "Gold II – 45 (+18)", "Placement 2/3", "Placed: Gold IV – 25", "Gold II – 45 (no
 * change)", "No rank change: no other players" (Squads: "only bot squads"); a Squads wait past its deadline, "Your rank will show on
 * your profile".
 */
export function modeRankLine(r: ShownModeRank | null | undefined, othersReal: boolean): string {
  if (r === undefined) return t("results.updatingRank");
  if (r === null) return t("results.unrankedMatch");
  if (r.late) return t("results.rankLate");
  if (r.waiting) return t("results.rankWaiting");
  // (The rank where a reason went read as the reason: "Gold II – 45 (no change)", in the counted line's "(+18)" form. #1258's M5.)
  if (!r.counted) return othersReal ? t("results.rankSame", { rank: rankShown(r.rank) }) : t(r.mode === "squads" ? "results.noChangeSquads" : "results.noChangePlayers");
  if (r.rank.placement) return rankShown(r.rank);
  if (r.rp === null) return t("results.placedAt", { rank: rankShown(r.rank) });
  return `${rankShown(r.rank)} (${r.rp >= 0 ? "+" : "−"}${Math.abs(r.rp)})`;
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
  const ladder = Math.max(0, after.ladder - r.rp);
  // (A top tier is a place among the top ladders, which only the server knows. Where you were in it, past the floor, is taken as the same
  // tier: without it every top-tier game read as Radiant I to a top tier, a rank-up each time (Dec 17).)
  if (after.division === null && ladder >= RANKED_1V1.topFloor) {
    const points = ladder - RANKED_1V1.topFloor;
    return { before: { ...after, ladder, points, label: `${after.tier} – ${points}` }, after, points: r.rp, placed: false };
  }
  return { before: rankView({ games: RANKED_1V1.placements.games, ladder }), after, points: r.rp, placed: false };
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
    if (until) return t("home.leavesLocked", { mode: modeRankName(mode), time: untilShown(until - now) });
  if (l && l.marks >= LEAVES.noteAt) {
    return t("home.leavesToLock", { n: Math.max(1, LEAVES.lockAt - l.marks), mode: modeRankName(mode), h: LEAVES.lockHours });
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
  if (mode === "squads") return placed ? t("results.squadLeaveCosts", { n: LEAVES.leaveRp }) : t("results.squadLeaveRecord");
  return placed ? t("results.crowdLeaveCosts", { n: LEAVES.leaveRp }) : t("results.crowdLeaveRecord");
}

/** The same for you now, from your profile (/api/me): `modeLeaveCost` with your leaves and placements in that mode. */
export function yourModeLeaveCost(mode: RankMode): string | null {
  const m = yourModeRank(mode);
  return modeLeaveCost(mode, yourModeLeaves(mode), !!m && !m.rank.placement);
}

/**
 * Home's notes from your leaves, 1 v 1's first, each with the id of the leave it's about (seen-once.ts): one notice for each leave, whatever
 * it says by then, so a dodge's note seen isn't followed by the "clear your leaves" one until the next leave.
 */
export function leaveNotices(p: Pick<Profile, "leaves" | "modeLeaves"> | null): { id: string; text: string }[] {
  const of = (mode: "1v1" | RankMode, l: RankedLeaves | null | undefined, text: string | null) =>
    l && text ? [{ id: `leave:${mode}:${l.dodged?.at ?? l.lastAt ?? 0}`, text }] : [];
  const { crowd = null, squads = null } = p?.modeLeaves ?? {};
  return [...of("1v1", p?.leaves, leavesNote(p?.leaves ?? null)), ...of("crowd", crowd, modeLeavesNote("crowd", crowd)), ...of("squads", squads, modeLeavesNote("squads", squads))];
}

/** Home's note (its top slot) for a mode, from LEAVES.noteAt marks: finishing matches clears them. */
export function modeLeavesNote(mode: RankMode, l: RankedLeaves | null): string | null {
  return l && l.marks >= LEAVES.noteAt ? t("home.clearMode", { mode: modeRankName(mode) }) : null;
}
