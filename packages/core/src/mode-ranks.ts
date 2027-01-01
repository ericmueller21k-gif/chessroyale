import type { PerMoveWindow } from "./match.ts";
import { MODE_RANKS, RANKED_1V1, SMALL_CROWD, botSkillForRating } from "./settings.ts";
import {
  GLICKO_Q,
  type RankView,
  ladderRating,
  placeLadder,
  rankView,
  rdAfterIdle,
  seedRating,
  type HiddenRating,
  type RankChange,
} from "./ranked.ts";

/**
 * The mode ranks' math (pure; the server alone decides ranks): 50 v 50 ("crowd") and Squads each keep a rank of their own on
 * 1 v 1's tiers, ladder and hidden-rating scale. A match is one Glicko-1 rating period against the field: every real player
 * outside your party (50 v 50), or every other squad with a real player in it (Squads). Your result against each is placement
 * and engine score (50 v 50) or placement alone (Squads); the expected result is Glicko-1's from the two hidden ratings, with the
 * gap read as the mode's luck says (modeExpected), so a strong lobby costs little to finish low in. Every number is in MODE_RANKS
 * (settings.ts); the design: docs/ideas/mode-ranks.md.
 */

export type RankMode = keyof typeof MODE_RANKS;
export const RANK_MODES = Object.keys(MODE_RANKS) as RankMode[];
export type ModeRankRules = (typeof MODE_RANKS)[RankMode];
type SquadRankRules = typeof MODE_RANKS.squads;
type RankSettings = typeof RANKED_1V1;

/** A mode's rank settings: 1 v 1's, with the mode's own placements and points a match (so rankView and placeLadder take them). */
export function modeRankSettings(mode: RankMode, m: ModeRankRules = MODE_RANKS[mode], base: RankSettings = RANKED_1V1): RankSettings {
  return { ...base, placements: { ...base.placements, games: m.placements }, points: { ...base.points, perGame: m.perMatch } };
}

/** A player's record in one mode (one row of ranked_modes). */
export interface ModeRecord {
  rating: number;
  rd: number;
  /** Counted matches (a match with nobody to compare against isn't one). */
  games: number;
  /** 1st places (the podium's winner; a squad's 1st). */
  wins: number;
  /** Null until the placements are done. */
  ladder: number | null;
  /** The highest ladder reached (null before one). */
  peak: number | null;
  /** When their last counted match ended (null: none yet). */
  lastAt: number | null;
}

/** A player's ranked ratings elsewhere, for a new mode record's seed (each null when there's none): the server's records only. */
export interface KnownRatings {
  /** The 1 v 1 hidden rating (ranked_1v1: moved only by rated games). */
  duel?: number | null;
  /** The 50 v 50 hidden rating (ranked_modes). */
  crowd?: number | null;
}

/**
 * A new player's hidden rating in a mode (anti-smurf: from what they've shown in ranked elsewhere, clamped as 1 v 1's seed): 50 v 50
 * from the 1 v 1 rating; Squads from the 50 v 50 rating, else the 1 v 1 rating; else the start. Only ranked records seed it, as 1 v 1
 * has started everyone at the start since Dec 3 (docs/decisions/2026-12-03-ranked-no-hold.md): the account's move-quality Rating
 * (users.rating) moves in casual play, so a seed from it could be farmed (the audit's pass 3, #2).
 */
export function seedModeRating(mode: RankMode, known: KnownRatings, s: RankSettings = RANKED_1V1): number {
  const order = mode === "crowd" ? [known.duel] : [known.crowd, known.duel];
  return seedRating(order.find((r) => typeof r === "number" && Number.isFinite(r)), s);
}

/** A new player's record in a mode. */
export function newModeRecord(mode: RankMode, known: KnownRatings = {}, s: RankSettings = RANKED_1V1): ModeRecord {
  return { rating: seedModeRating(mode, known, s), rd: s.rating.startRd, games: 0, wins: 0, ladder: null, peak: null, lastAt: null };
}

const DAY = 86_400_000;

/** A mode record's hidden rating as it stands at `now` (its deviation grown by the days since its last match). */
export const modeRatingNow = (r: ModeRecord, now: number, s: RankSettings = RANKED_1V1): HiddenRating => ({
  rating: r.rating,
  rd: r.lastAt === null ? r.rd : rdAfterIdle(r.rd, (now - r.lastAt) / DAY, s),
});

/** One opponent in a match's field: their hidden rating (a squad's: its strength) and your result against them (0-1). */
export interface FieldOpponent {
  rating: HiddenRating;
  score: number;
}

/** Glicko-1's g(RD) at the scale q (q: ln 10 ÷ (400 × spread)). */
const gAt = (q: number, rd: number) => 1 / Math.sqrt(1 + (3 * q * q * rd * rd) / (Math.PI * Math.PI));

/**
 * Your expected score against one opponent in a mode (0-1): Glicko-1's, with the rating gap read `spread` (MODE_RANKS) times smaller.
 * A 50 v 50 or a Squads bracket carries more luck than a 1 v 1 game, so the same gap is a smaller edge; read as 1 v 1 reads it, the
 * hidden ratings bunched toward the start (true 900-2100 within 1425-1563 in 50 v 50: reports/mode-ranks.md) and every tier, seed
 * and bot curve read them on the wrong scale. Read this way, they settle on 1 v 1's scale. Spread 1: 1 v 1's expectedScore.
 */
export function modeExpected(me: HiddenRating, opp: HiddenRating, spread: number): number {
  const q = GLICKO_Q / spread;
  return 1 / (1 + Math.exp(-q * gAt(q, opp.rd) * (me.rating - opp.rating)));
}

/**
 * Glicko-1's update with a whole field as one rating period, each opponent weighted min(1, fullField / n): a match is worth about
 * `fullField` games however many play. `as` is the rating the expected results are worked from (a squad's strength for its
 * members; yourself otherwise); the deviation and the change are yours. `share` (Squads: squadShare) scales the match's weight:
 * a member whose squad's result says more about their teammates moves less and grows surer less. `spread`: the mode's (modeExpected),
 * so a match says as little as its luck allows and the steps fit. The deviation never drops below minRd.
 */
export function fieldUpdate(me: HiddenRating, field: readonly FieldOpponent[], fullField: number, s: RankSettings = RANKED_1V1, as: HiddenRating = me, share = 1, spread = 1): HiddenRating {
  if (field.length === 0) return me;
  const w = Math.min(1, fullField / field.length) * share;
  const q = GLICKO_Q / spread;
  let info = 0;
  let sum = 0;
  for (const o of field) {
    const gj = gAt(q, o.rating.rd);
    const e = modeExpected(as, o.rating, spread);
    info += w * q * q * gj * gj * e * (1 - e);
    sum += w * gj * (o.score - e);
  }
  const precision = 1 / (me.rd * me.rd) + info;
  return { rating: me.rating + (q / precision) * sum, rd: Math.max(s.rating.minRd, Math.sqrt(1 / precision)) };
}

/** How a match ended for one player, for the RP's rules. */
export interface Finish {
  /**
   * 1st place (the podium's winner; a squad's 1st): never loses RP (the hidden rating can still drop), and counts as a win. It wins over
   * `last` (a 1st place that is also last, which lastPlaceRule no longer gives, still never loses RP).
   */
  first: boolean;
  /** Last place (Eric's rule, 50 v 50 and Squads; lastPlaceRule): never gains RP. The hidden rating still moves. */
  last?: boolean;
  /** Squads: how much of the squad's result is this member's (squadShare; 1 otherwise): scales the hidden rating's step and the RP. */
  share?: number;
}

/**
 * A match's rank points: 2 × perMatch × (your result − the expected), both the field's averages, plus 1 v 1's catch-up
 * (perRating × (hidden rating after − the ladder's rating), within ±maxAdjust; on a loss, one that would deepen it counts only
 * min(1, lossCatchUp × (expected − result)) of itself); all scaled by min(1, n / fullField) (a match with one other real player
 * moves a third) and the share. Finishing above the expected never takes RP, below never gives it; a 1st place never loses RP
 * and a last place never gains any (1st wins over last).
 */
export function modePoints(
  result: number,
  expected: number,
  opponents: number,
  ratingAfter: number,
  ladder: number,
  finish: Finish,
  m: ModeRankRules,
  s: RankSettings = RANKED_1V1,
): number {
  const p = s.points;
  const scale = Math.min(1, opponents / m.fullField) * (finish.share ?? 1);
  let adjust = Math.max(-p.maxAdjust, Math.min(p.maxAdjust, p.perRating * (ratingAfter - ladderRating(ladder, s))));
  if (result < expected && adjust < 0) adjust *= Math.min(1, m.lossCatchUp * (expected - result));
  const raw = Math.round((2 * m.perMatch * (result - expected) + adjust) * scale);
  let points = result >= expected ? Math.max(0, raw) : Math.min(0, raw);
  // (1st wins over last: the audit's pass 3, #1.)
  if (finish.first) points = Math.max(0, points);
  else if (finish.last) points = Math.min(0, points);
  return points === 0 ? 0 : points;
}

/** A real player's place for Eric's last-place rule, and whether they stayed to the end of their part in the match (not a leaver). */
export interface PlacedSeat {
  place: number;
  stayed: boolean;
}

/**
 * Eric's last-place rule (50 v 50 since Nov 29; Squads since Dec 5, PR 4's N1): which real players are last, and so never gain RP. Last
 * is at or below the worst place among the real players who stayed (a bot cut below, or a leaver placed below, doesn't lift you off it;
 * a leaver placed at or below it is last too), but only for a player some real player is placed strictly ahead of (one who stayed, or a
 * leaver placed ahead: the safer reading, kept on purpose; #1252's review, N2). A lone finisher whose
 * rivals all left, and a field all tied, have nobody ahead, so none of them is last (the audit's pass 3, #1: they were both 1st and last,
 * and the rule took a winner's RP). Nobody real stayed: nobody is last.
 */
export function lastPlaceRule(seats: readonly PlacedSeat[]): (place: number) => boolean {
  let worst = -Infinity;
  let best = Infinity;
  for (const s of seats) {
    best = Math.min(best, s.place);
    if (s.stayed) worst = Math.max(worst, s.place);
  }
  return (place) => worst !== -Infinity && place >= worst && best < place;
}

/** What one match did to a player's mode rank, for the result screen: RankChange, plus how many opponents counted. */
export interface ModeChange extends RankChange {
  opponents: number;
  /** 50 v 50: how many of them stayed (crowdStayed), which decides whether the match is a small one (SMALL_CROWD). */
  stayed?: number;
}

/** One player's counted match: their record after it and what changed. */
export type ModeDone = { next: ModeRecord; change: ModeChange };

/**
 * One counted match for one player: their record (read fresh when the result is written, docs/ideas/mode-ranks.md 3), the field
 * with their result against each (the opponents as read at join), how it ended for them, the match's end time, and (Squads) the
 * rating their expected results come from. Null when the field is empty: no other real player to compare with, so nothing changes
 * and it isn't a placement match. In placements nothing shows until the last of them places the player from the hidden rating;
 * after them, the match's rank points (through `cap`, a daily limit's), never below Wood 5 0. A match written after a later one never
 * moves `lastAt` back.
 */
export function modeMatch(
  me: ModeRecord,
  field: readonly FieldOpponent[],
  finish: Finish,
  now: number,
  mode: RankMode,
  opts: { as?: HiddenRating; m?: ModeRankRules; s?: RankSettings; cap?: (points: number) => number } = {},
): ModeDone | null {
  if (field.length === 0) return null;
  const m = opts.m ?? MODE_RANKS[mode];
  const s = opts.s ?? modeRankSettings(mode, m);
  const mine = modeRatingNow(me, now, s);
  const as = opts.as ?? mine;
  const hidden = fieldUpdate(mine, field, m.fullField, s, as, finish.share ?? 1, m.spread);
  const result = field.reduce((t, o) => t + o.score, 0) / field.length;
  const expected = field.reduce((t, o) => t + modeExpected(as, o.rating, m.spread), 0) / field.length;
  const games = me.games + 1;
  let ladder = me.ladder;
  let points: number | null = null;
  let placed = false;
  if (ladder === null || me.games < s.placements.games) {
    if (games >= s.placements.games) {
      ladder = placeLadder(hidden.rating, s);
      placed = true;
    }
  } else {
    // (Never below Wood 5 0: the points are the ladder's real change, so what's stored, shown and given back is what moved.)
    const raw = modePoints(result, expected, field.length, hidden.rating, ladder, finish, m, s);
    points = Math.max(opts.cap ? opts.cap(raw) : raw, 0 - ladder);
    ladder += points;
  }
  const peak = ladder === null ? me.peak : Math.max(me.peak ?? 0, ladder);
  const lastAt = Math.max(me.lastAt ?? now, now);
  const next: ModeRecord = { rating: hidden.rating, rd: hidden.rd, games, wins: me.wins + (finish.first ? 1 : 0), ladder, peak, lastAt };
  return { next, change: { before: rankView(me, s), after: rankView(next, s), points, placed, opponents: field.length } };
}

// ---------------- 50 v 50 ----------------

/** A seat in a finished 50 v 50, as the server's record has it. */
export interface CrowdEntrant {
  id: string;
  /** The player's record in 50 v 50 (bots: null, never an opponent, never rated). Opponents' as read at join; your own, fresh. */
  record: ModeRecord | null;
  /** The party they queued with (null: alone). Party members aren't in each other's field. */
  party: string | null;
  /** The entrants they share a device with (ids; CROWD_SHARED_DEVICE): not in each other's field either, whichever of the two names it. */
  shares?: readonly string[];
  /** The match's place (1 is best; equal places allowed). */
  place: number;
  /**
   * The judge's points lost a move (the results' perMove: lower is better) and their counted moves, as they stood at each cut they
   * were in for, then, if still in at the end, over the whole match (`after` null): the runner's PlayerState.perMoveAt. Each keyed by
   * its cut's move, so two players compare over the moves both played (the window of the earlier one's last cut), and a missing
   * window means no score, never a shifted one. A window with a null score, or none: no score.
   */
  perMoveAt: readonly PerMoveWindow[];
  /** Left or was removed (resign, away): their result is the place part only. */
  left: boolean;
}

const EPS = 1e-9;

/**
 * Two players' windows over the moves both played (sharedWindow: the earlier one's last cut; both in at the end, the whole match);
 * null: none to compare (either has no such window).
 */
function sharedWindow(a: CrowdEntrant, b: CrowdEntrant): [PerMoveWindow, PerMoveWindow] | null {
  const ka = a.perMoveAt.at(-1)?.after;
  const kb = b.perMoveAt.at(-1)?.after;
  if (ka === undefined || kb === undefined) return null;
  const key = ka === null ? kb : kb === null ? ka : Math.min(ka, kb);
  const x = a.perMoveAt.find((w) => w.after === key);
  const y = b.perMoveAt.find((w) => w.after === key);
  return x && y ? [x, y] : null;
}

/**
 * Your result against one opponent in a 50 v 50 (0-1; theirs against you is 1 minus it): placeWeight × the place part (ahead 1,
 * equal ½, behind 0) + the rest × the score part: your points a move against theirs over the moves both played (lower by more
 * than scoreBand 1, within it ½, higher 0), so a player cut early is judged on the same stretch of the game as one who went on.
 * The score part is the place part when either left, or either has no score or fewer than scoreMinMoves counted moves in that
 * window.
 */
export function crowdPairScore(me: CrowdEntrant, opp: CrowdEntrant, m: ModeRankRules = MODE_RANKS.crowd): number {
  const place = me.place < opp.place ? 1 : me.place > opp.place ? 0 : 0.5;
  let score = place;
  const [mine, theirs] = (me.left || opp.left ? null : sharedWindow(me, opp)) ?? [];
  if (mine?.perMove != null && theirs?.perMove != null && mine.moves >= m.scoreMinMoves && theirs.moves >= m.scoreMinMoves) {
    const d = theirs.perMove - mine.perMove;
    score = d > m.scoreBand + EPS ? 1 : d < -m.scoreBand - EPS ? 0 : 0.5;
  }
  return m.placeWeight * place + (1 - m.placeWeight) * score;
}

/** Another real player outside `me`'s party. */
const outsideParty = (me: CrowdEntrant, o: CrowdEntrant): boolean => o.record !== null && o.id !== me.id && (me.party === null || o.party !== me.party);
/** The two share a device (CROWD_SHARED_DEVICE), whichever of them names it. */
const shareDevice = (me: CrowdEntrant, o: CrowdEntrant): boolean => !!me.shares?.includes(o.id) || !!o.shares?.includes(me.id);
/** Whether `o` is in `me`'s 50 v 50 field (crowdField): another real player outside their party, never on a device they share. */
const inCrowdField = (me: CrowdEntrant, o: CrowdEntrant): boolean => outsideParty(me, o) && !shareDevice(me, o);

/** Who a shared device alone kept out of `me`'s field (ids): what Rank Protection reads from the result later (results.rp_apart). */
export const crowdApart = (me: CrowdEntrant, entrants: readonly CrowdEntrant[]): string[] => entrants.filter((o) => outsideParty(me, o) && shareDevice(me, o)).map((o) => o.id);

/** The field a real player in a 50 v 50 is measured against: every other real player outside their party, at `now`. */
export function crowdField(me: CrowdEntrant, entrants: readonly CrowdEntrant[], now: number, m: ModeRankRules = MODE_RANKS.crowd, s: RankSettings = modeRankSettings("crowd", m)): FieldOpponent[] {
  return entrants.filter((o) => inCrowdField(me, o)).map((o) => ({ rating: modeRatingNow(o.record!, now, s), score: crowdPairScore(me, o, m) }));
}

/**
 * Whether a 50 v 50 counts for `me`'s rank: they're a real player with someone in their field (crowdField). Each person's own answer: in
 * one match it can count for two people and not for a third who is in a party with one and shares a device with the other. The lobby
 * tells each person theirs (its message's `ranked`: the match menu's cost line), from the same entrants its results are written with
 * (#1263's review, B1).
 */
export const crowdCounts = (me: CrowdEntrant, entrants: readonly CrowdEntrant[]): boolean => me.record !== null && entrants.some((o) => inCrowdField(me, o));

/** A 50 v 50's last-place rule (lastPlaceRule) over its real players: is a real player placed at `place` last? */
export const crowdIsLast = (entrants: readonly CrowdEntrant[]): ((place: number) => boolean) =>
  lastPlaceRule(entrants.filter((e) => e.record !== null).map((e) => ({ place: e.place, stayed: !e.left })));

/**
 * How many of a player's real opponents stayed in their match: in it to the end or cut by the rules, and not resigned, away, AFK or kicked
 * before the player's own match ended. (Someone who left later than that is placed ahead of them: a leaver takes the last place open.)
 */
export const crowdStayed = (me: CrowdEntrant, entrants: readonly CrowdEntrant[]): number => entrants.filter((o) => inCrowdField(me, o) && (!o.left || o.place < me.place)).length;

/** Whether a 50 v 50 with this many real opponents who stayed (crowdStayed) is a small one, under the daily limit (SMALL_CROWD). */
export const isSmallCrowd = (opponents: number, c: typeof SMALL_CROWD = SMALL_CROWD): boolean => opponents < c.opponents;

/**
 * A small 50 v 50's rank points within the daily limit: a gain at most what's left of SMALL_CROWD.pointsPerDay after `net`, what the
 * player's small matches moved in the window, losses taken off (as 1 v 1's newCapped). A loss, or a bigger match's points, as they are.
 */
export const smallCrowdCapped = (points: number, opponents: number, net: number, c: typeof SMALL_CROWD = SMALL_CROWD): number =>
  points > 0 && isSmallCrowd(opponents, c) ? Math.min(points, Math.max(0, c.pointsPerDay - net)) : points;

/** One real player's 50 v 50 change from `record` (their row) against the field, the match's last-place rule given (`net`: crowdRankOf). */
function crowdRankFor(me: CrowdEntrant, record: ModeRecord, entrants: readonly CrowdEntrant[], now: number, isLast: (place: number) => boolean, m: ModeRankRules, s: RankSettings, net?: number): ModeDone | null {
  const finish = { first: me.place === 1, last: isLast(me.place) };
  const stayed = crowdStayed(me, entrants);
  const done = modeMatch(record, crowdField(me, entrants, now, m, s), finish, now, "crowd", { m, s, ...(net === undefined ? {} : { cap: (points) => smallCrowdCapped(points, stayed, net) }) });
  return done && { next: done.next, change: { ...done.change, stayed } };
}

/**
 * A finished 50 v 50's rank changes: one per real player who had someone to compare with (the rest: absent, nothing changes).
 * 1st place never loses RP; last place (crowdIsLast) never gains any (Eric's rule); 1st wins over last.
 */
export function crowdRanks(entrants: readonly CrowdEntrant[], now: number, m: ModeRankRules = MODE_RANKS.crowd): Map<string, ModeDone> {
  const s = modeRankSettings("crowd", m);
  const isLast = crowdIsLast(entrants);
  const out = new Map<string, ModeDone>();
  for (const me of entrants) {
    if (me.record === null) continue;
    const done = crowdRankFor(me, me.record, entrants, now, isLast, m, s);
    if (done) out.set(me.id, done);
  }
  return out;
}

/**
 * One player's 50 v 50 change for the write (docs/ideas/mode-ranks.md 3): `fresh` is their own row as read at write time, in place
 * of the join snapshot's; everyone else as in `entrants`. Works out that player only; with `fresh` the snapshot's row it equals
 * crowdRanks's entry. Null: not a real player in this match, or nobody to compare with. `net`: what their small matches moved in the
 * window, for the daily limit (smallCrowdCapped; left out: no limit).
 */
export function crowdRankOf(id: string, fresh: ModeRecord, entrants: readonly CrowdEntrant[], now: number, m: ModeRankRules = MODE_RANKS.crowd, net?: number): ModeDone | null {
  const me = entrants.find((e) => e.id === id);
  if (!me || me.record === null) return null;
  return crowdRankFor(me, fresh, entrants, now, crowdIsLast(entrants), m, modeRankSettings("crowd", m), net);
}

// ---------------- Squads ----------------

/** A squad in a finished Squads lobby: its place of 8 (1, 2, 3 = 3rd-4th, 5 = 5th-8th) and its people. */
export interface SquadEntrant {
  id: string;
  place: number;
  /**
   * Its real players, each with their Squads record (teammates' and opponents' as read at join; your own, fresh). `place`: a
   * leaver's own (the worst place the squad could still finish when they left: Squads' worstPlacement); everyone else's is the
   * squad's. A leaver stays listed: their seat's bot plays at their level. Bots are never listed (none of their numbers counts):
   * ranked fill bots play at the people's level (squadFillBotSkill), a leaver's at the leaver's (leaverBotSkill).
   */
  people: readonly { id: string; record: ModeRecord; place?: number }[];
}

/**
 * A squad's strength: the mean hidden rating of its people (their Squads ratings at `now`; bots never count, since ranked fill
 * bots play at this mean), and the root mean square of their deviations. No people: the start (such a squad is never rated).
 */
export function squadStrength(squad: Pick<SquadEntrant, "people">, now: number, s: RankSettings = modeRankSettings("squads")): HiddenRating {
  const seats = squad.people.map((p) => modeRatingNow(p.record, now, s));
  if (seats.length === 0) return { rating: s.rating.start, rd: s.rating.startRd };
  return {
    rating: seats.reduce((t, x) => t + x.rating, 0) / seats.length,
    rd: Math.sqrt(seats.reduce((t, x) => t + x.rd * x.rd, 0) / seats.length),
  };
}

/**
 * The temperature of a ranked Squads fill bot (every bot seat but a leaver's): its squad's strength (its people's mean), through the
 * bot curve as leaverBotSkill, so the squad plays at the level its people's ratings say. Null for a squad with no people (unrated:
 * its bots keep their own draws).
 */
export function squadFillBotSkill(squad: Pick<SquadEntrant, "people">, now: number, s: RankSettings = modeRankSettings("squads")): number | null {
  return squad.people.length === 0 ? null : leaverBotSkill(squadStrength(squad, now, s).rating);
}

/**
 * How much of a squad's result is one member's: min(1, (their deviation² + k²) ÷ (the mean of the squad's people's deviation² +
 * k²)), k = MODE_RANKS.squads.shareSoften. Teammates as sure as each other share it fully (1); a settled player with brand-new
 * teammates gets a small share (about 0.13 with three), since the result then says little about them and much about the newcomers
 * (so new accounts seeded low can't carry a main up). k keeps ordinary gaps small (teammates 9 days away: 0.87), so the most active
 * player in a regular squad isn't held back for good; teammates' RP can still differ a little.
 */
export function squadShare(rd: number, squad: Pick<SquadEntrant, "people">, now: number, s: RankSettings = modeRankSettings("squads"), k: number = MODE_RANKS.squads.shareSoften): number {
  const rds = squad.people.map((p) => modeRatingNow(p.record, now, s).rd);
  const mean = rds.reduce((t, x) => t + x * x, 0) / Math.max(1, rds.length);
  const soft = k * k;
  return mean + soft > 0 ? Math.min(1, (rd * rd + soft) / (mean + soft)) : 1;
}

type SquadPerson = SquadEntrant["people"][number];

/**
 * Your squad's result against another (Squads: placement alone): ahead 1, behind 0, and an equal place your expected result against
 * them. Four squads share 5th-8th and two 3rd-4th without having played each other, so an equal place says nothing about which is
 * better; counted as ½, it gave a squad that loses every round a floor of about 0.21 against everyone, so weak squads' ratings floated
 * up (a true 1200 squad settled near 1327) and a squad of mostly fill bots, playing at its people's rating, carried that 3 or 4 times
 * over (a true 1800 alone with three bots settled near 1626, a full squad 1746: PR 1b, reports/mode-ranks.md). Among equals, still ½.
 */
export function squadPairScore(place: number, own: HiddenRating, theirPlace: number, theirs: HiddenRating, m: Pick<ModeRankRules, "spread"> = MODE_RANKS.squads): number {
  return place < theirPlace ? 1 : place > theirPlace ? 0 : modeExpected(own, theirs, m.spread);
}

/** One person's Squads change: their squad `mine` (as listed in `squads`), every squad's strength by id, the lobby's last-place rule. */
function squadMemberRank(p: SquadPerson, mine: SquadEntrant, squads: readonly SquadEntrant[], strength: ReadonlyMap<string, HiddenRating>, isLast: (place: number) => boolean, now: number, m: SquadRankRules, s: RankSettings): ModeDone | null {
  const place = p.place ?? mine.place;
  const own = strength.get(mine.id)!;
  const field = squads
    .filter((o) => o.id !== mine.id && o.people.length > 0)
    .map((o) => ({ rating: strength.get(o.id)!, score: squadPairScore(place, own, o.place, strength.get(o.id)!, m) }));
  const finish = { first: place === 1, last: isLast(place), share: squadShare(modeRatingNow(p.record, now, s).rd, mine, now, s, m.shareSoften) };
  return modeMatch(p.record, field, finish, now, "squads", { m, s, as: own });
}

const squadStrengths = (squads: readonly SquadEntrant[], now: number, s: RankSettings) => new Map(squads.map((q) => [q.id, squadStrength(q, now, s)]));

/**
 * Whether a Squads lobby counts for the ranks of its people: two squads or more with a person (each person's field is every other squad
 * with one: squadMemberRank). Then it counts for every one of them. The lobby tells the app so, as 50 v 50's does (crowdCounts).
 */
export const squadsCounts = (squads: readonly Pick<SquadEntrant, "people">[]): boolean => squads.filter((q) => q.people.length > 0).length >= 2;

/**
 * A Squads lobby's last-place rule (lastPlaceRule, as 50 v 50's): over every person, each at their own place (a leaver's: the worst
 * the squad could still finish when they left) or their squad's, a leaver not counted as having stayed. Placement alone already keeps a
 * squad below its expected result from gaining RP, so this only says the same rule holds in both modes.
 */
export const squadsIsLast = (squads: readonly SquadEntrant[]): ((place: number) => boolean) =>
  lastPlaceRule(squads.flatMap((q) => q.people.map((p) => ({ place: p.place ?? q.place, stayed: p.place === undefined }))));

/**
 * A finished Squads lobby's rank changes, one per real player who had another real squad to compare with. Each squad is measured
 * against every other squad with a real player in it, by place alone (squadPairScore: ahead 1, behind 0, an equal place as expected;
 * every member the same result);
 * the expected results come from the squads' strengths (people only), the change is each member's own, scaled by their share (so
 * teammates' RP can differ a little: squadShare). 1st never loses RP; last (squadsIsLast) never gains any; 1st wins over last.
 */
export function squadsRanks(squads: readonly SquadEntrant[], now: number, m: SquadRankRules = MODE_RANKS.squads): Map<string, ModeDone> {
  const s = modeRankSettings("squads", m);
  const strength = squadStrengths(squads, now, s);
  const isLast = squadsIsLast(squads);
  const out = new Map<string, ModeDone>();
  for (const mine of squads) {
    for (const p of mine.people) {
      const done = squadMemberRank(p, mine, squads, strength, isLast, now, m, s);
      if (done) out.set(p.id, done);
    }
  }
  return out;
}

/**
 * One player's Squads change for the write (docs/ideas/mode-ranks.md 3): `fresh` is their own row as read at write time, swapped in
 * for the join snapshot's (so their squad's strength and their share use it too); teammates and other squads as in `squads`. Works
 * out that player only; with `fresh` the snapshot's row it equals squadsRanks's entry. Null: not among the people, or no other
 * real squad.
 */
export function squadsRankOf(id: string, fresh: ModeRecord, squads: readonly SquadEntrant[], now: number, m: SquadRankRules = MODE_RANKS.squads): ModeDone | null {
  const mine = squads.find((q) => q.people.some((p) => p.id === id));
  if (!mine) return null;
  const swapped: SquadEntrant = { ...mine, people: mine.people.map((p) => (p.id === id ? { ...p, record: fresh } : p)) };
  const all = squads.map((q) => (q === mine ? swapped : q));
  const s = modeRankSettings("squads", m);
  return squadMemberRank(swapped.people.find((p) => p.id === id)!, swapped, all, squadStrengths(all, now, s), squadsIsLast(all), now, m, s);
}

// ---------------- What the server answers (PR 3: 50 v 50; PR 4: Squads) ----------------

/** A mode's name in the API (`GET /api/ladder?mode=50v50`, `?mode=squads`) for each stored mode (ranked_modes.mode). */
export const MODE_API_NAMES: Record<RankMode, "50v50" | "squads"> = { crowd: "50v50", squads: "squads" };

/** A profile's entry for one mode (the public profile's `crowdRank`, `squadsRank`): the rank, counted matches, 1st places and the peak. */
export interface ModeSummary {
  rank: RankView;
  games: number;
  /** 1st places (the podium's winner; a squad's 1st). */
  wins: number;
  /** The highest rank reached (null before placements are done). */
  peak: RankView | null;
}

/**
 * Your 50 v 50 or Squads match's rank for its results screen (`GET /api/xp?game=CODE`'s `rank`, beside the XP, once the room has
 * written your result): its mode, whether the match moved your rank (false: no other real player (Squads: no other squad with one) to
 * compare with, a match that wasn't ranked, or your results held by fair play), the rank points it moved (with a leave's fee; null in
 * placements and when it didn't count), and your rank in that mode as it stands now ("Gold II – 45", "Placement 2/3").
 */
export interface ModeRankResult {
  mode: (typeof MODE_API_NAMES)[RankMode];
  counted: boolean;
  rp: number | null;
  rank: RankView;
  /** A small 50 v 50 that reached the daily limit on rank points (SMALL_CROWD): `rp` is what it gave within it. */
  limited?: true;
  /** The result is in and its rank still to come (Squads: written once its place can be compared with every other squad's). */
  waiting?: true;
}

// ---------------- Leavers ----------------

/** The temperature of the bot that takes a ranked leaver's seat (Eric, Nov 9: "a bot at their level"): it plays like their mode rating. */
export const leaverBotSkill = (rating: number): number => botSkillForRating(rating);
