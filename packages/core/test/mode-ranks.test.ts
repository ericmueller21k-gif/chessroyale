import { describe, expect, it } from "vitest";
import { BOT_LOBBY, CROWD_CUTS, MODE_RANKS, RANKED_1V1, SMALL_CROWD, botRatingForSkill, botSkillForRating } from "../src/settings.ts";
import type { PerMoveWindow } from "../src/match.ts";
import { expectedScore, glickoUpdate, ladderRating, placeLadder, rankView } from "../src/ranked.ts";
import { mulberry32 } from "../src/rng.ts";
import {
  crowdApart, crowdCounts,
  crowdField,
  crowdIsLast,
  crowdPairScore,
  crowdRankOf,
  crowdStayed,
  crowdRanks,
  fieldUpdate,
  leaverBotSkill,
  modeExpected,
  modeMatch,
  modePoints,
  modeRankSettings,
  newModeRecord,
  seedModeRating,
  smallCrowdCapped,
  squadFillBotSkill,
  squadPairScore,
  squadShare,
  squadStrength,
  squadsIsLast,
  squadsRankOf,
  squadsRanks,
  type CrowdEntrant,
  type ModeRecord,
  type SquadEntrant,
} from "../src/mode-ranks.ts";

const NOW = Date.UTC(2026, 10, 27);
const crowd = MODE_RANKS.crowd;
const crowdS = modeRankSettings("crowd");
/**
 * 50 v 50's rules read on 1 v 1's scale (spread 1), where a 700 gap all but decides the order: so the RP rules' edges (a weak
 * player's last place beating their expected, a rank far above the hidden rating) are reachable. At the mode's own spread a 1200
 * still beats about 39% of 1900s (its luck), so those edges need gaps no real lobby has; the rules still hold there.
 */
const flat = { ...crowd, spread: 1 };

/** A settled player (RD at the floor, placed, ladder where `ladderAt` stands: by default the hidden rating, so the catch-up starts at 0). */
const settled = (rating: number, ladderAt = rating): ModeRecord => ({
  rating,
  rd: RANKED_1V1.rating.minRd,
  games: 20,
  wins: 0,
  ladder: Math.round((ladderAt - RANKED_1V1.baseRating) / RANKED_1V1.ratingPerPoint),
  peak: null,
  lastAt: NOW,
});

/**
 * A seat's details: `perMoveAt` its points a move as a plain list, one a cut it was in for (CROWD_CUTS' order), the last over the
 * whole match unless `cut` (then it went out at that cut); every window `moves` counted moves (20 by default).
 */
type SeatMore = Omit<Partial<CrowdEntrant>, "perMoveAt"> & { perMoveAt?: readonly (number | null)[]; moves?: number; cut?: boolean };

const windows = (values: readonly (number | null)[], moves: number, cut: boolean): PerMoveWindow[] =>
  values.map((perMove, k) => ({ after: k < values.length - 1 || cut ? CROWD_CUTS[k]!.after : null, perMove, moves }));

const seat = (id: string, place: number, record: ModeRecord | null, more: SeatMore = {}): CrowdEntrant => {
  const { perMoveAt = [], moves = 20, cut = false, ...rest } = more;
  return { id, record, party: null, place, left: false, ...rest, perMoveAt: windows(perMoveAt, moves, cut) };
};

/**
 * A 50 v 50 of `n` real players at `others`' rating, with `me` (at `mine`, its ladder at `ladderAt`) finishing at `myPlace`; places
 * otherwise in order; `perMove`: mine and everyone else's points a move (whole match), else no score.
 */
function field(n: number, others: number, mine: number, myPlace: number, ladderAt = mine, perMove?: [number, number]): CrowdEntrant[] {
  const out: CrowdEntrant[] = [seat("me", myPlace, settled(mine, ladderAt), perMove ? { perMoveAt: [perMove[0]] } : {})];
  for (let i = 0, place = 1; i < n - 1; i++, place++) {
    if (place === myPlace) place++;
    out.push(seat(`p${i}`, place, settled(others), perMove ? { perMoveAt: [perMove[1]] } : {}));
  }
  return out;
}

describe("mode ranks: settings", () => {
  it("each mode is 1 v 1's tiers and scale with its own placements and points a match", () => {
    for (const mode of ["crowd", "squads"] as const) {
      const s = modeRankSettings(mode);
      expect(s.placements.games).toBe(MODE_RANKS[mode].placements);
      expect(s.points.perGame).toBe(MODE_RANKS[mode].perMatch);
      expect(s.tiers).toBe(RANKED_1V1.tiers);
      expect(s.topFloor).toBe(RANKED_1V1.topFloor);
      expect(s.rating).toBe(RANKED_1V1.rating);
      expect(s.placements.maxLadder).toBe(RANKED_1V1.placements.maxLadder);
    }
    expect(MODE_RANKS.squads.placeWeight).toBe(1); // Eric: "entirely on your placement"
  });
});

describe("mode ranks: the field's Glicko-1", () => {
  const me = { rating: 1500, rd: 200 };
  const opp = { rating: 1650, rd: 80 };

  it("one opponent at full weight is exactly 1 v 1's update", () => {
    for (const score of [0, 0.5, 1, 0.85]) {
      const one = fieldUpdate(me, [{ rating: opp, score }], 3);
      const duel = glickoUpdate(me, opp, score);
      expect(one.rating).toBeCloseTo(duel.rating, 9);
      expect(one.rd).toBeCloseTo(duel.rd, 9);
    }
  });

  it("a whole field is worth fullField games, however many play", () => {
    const many = fieldUpdate(me, Array.from({ length: 60 }, () => ({ rating: opp, score: 1 })), 3);
    const three = fieldUpdate(me, Array.from({ length: 3 }, () => ({ rating: opp, score: 1 })), 3);
    expect(many.rating).toBeCloseTo(three.rating, 9);
    expect(many.rd).toBeCloseTo(three.rd, 9);
  });

  it("an empty field changes nothing; the deviation never drops below the floor", () => {
    expect(fieldUpdate(me, [], 3)).toEqual(me);
    const sure = fieldUpdate({ rating: 1500, rd: 61 }, Array.from({ length: 3 }, () => ({ rating: opp, score: 0.5 })), 3);
    expect(sure.rd).toBe(RANKED_1V1.rating.minRd);
  });

  it("a field of equals with equal deviations moves no rating in total", () => {
    const entrants = Array.from({ length: 40 }, (_, i) => seat(`p${i}`, i + 1, settled(1500), { perMoveAt: [((i * 7) % 11) / 5], moves: 12 }));
    const changes = crowdRanks(entrants, NOW);
    expect(changes.size).toBe(40);
    const total = [...changes.values()].reduce((t, c) => t + c.next.rating - 1500, 0);
    expect(Math.abs(total)).toBeLessThan(1e-6);
  });
});

describe("mode ranks: 50 v 50's result against each opponent", () => {
  const A: SeatMore = { perMoveAt: [1.0] };
  const B: SeatMore = { perMoveAt: [1.5] };
  const a = seat("a", 3, settled(1500), A);
  const b = seat("b", 7, settled(1500), B);
  /** `a` or `b` with something changed. */
  const sa = (more: SeatMore = {}) => seat("a", 3, settled(1500), { ...A, ...more });
  const sb = (more: SeatMore = {}) => seat("b", 7, settled(1500), { ...B, ...more });

  it("placement and engine score, 70 / 30", () => {
    expect(crowdPairScore(a, b)).toBeCloseTo(1, 9); // ahead and better
    expect(crowdPairScore(sa({ perMoveAt: [2] }), b)).toBeCloseTo(crowd.placeWeight, 9); // ahead, worse score
    expect(crowdPairScore(sa({ place: 7, perMoveAt: [1.45] }), b)).toBeCloseTo(0.5, 9); // equal place, score within the band
    expect(crowdPairScore(b, a)).toBeCloseTo(0, 9);
  });

  it("is always theirs' complement", () => {
    const cases = [a, b, sa({ perMoveAt: [1.55] }), sb({ place: 3 }), sb({ left: true }), sa({ moves: 2 }), sa({ perMoveAt: [] }), sb({ perMoveAt: [0.8, 2.5] }), sa({ perMoveAt: [null, 0.5] }), sb({ perMoveAt: [0.9], cut: true })];
    for (const x of cases) for (const y of cases) if (x !== y) expect(crowdPairScore(x, y) + crowdPairScore(y, x)).toBeCloseTo(1, 9);
  });

  it("place only when either left, has no score or played too few moves", () => {
    for (const odd of [{ left: true }, { perMoveAt: [] }, { perMoveAt: [null] }, { moves: crowd.scoreMinMoves - 1 }]) {
      expect(crowdPairScore(sb({ perMoveAt: [0.1], ...odd }), a)).toBe(0); // behind, however good the score
      expect(crowdPairScore(a, sb({ perMoveAt: [0.1], ...odd }))).toBe(1);
    }
  });

  it("a player cut early compares over the moves both played, not the other's whole match", () => {
    // Cut at the first cut with 1.2 a move; the one who went on gave 0.8 a move up to that cut, 1.6 over the whole match (the hard part after).
    const cut = seat("cut", 60, settled(1500), { perMoveAt: [1.2], moves: 14, cut: true });
    const on = seat("on", 5, settled(1500), { perMoveAt: [0.8, 1.1, 1.6], moves: 40 });
    expect(crowdPairScore(cut, on)).toBe(0); // behind, and worse over moves 1-14 (the whole match would have said better)
    expect(crowdPairScore(on, cut)).toBe(1);
    // Both still in at the end: their whole matches.
    expect(crowdPairScore(seat("on", 4, settled(1500), { perMoveAt: [0.8, 1.1, 1.6], moves: 40 }), seat("x", 3, settled(1500), { perMoveAt: [2, 1.1, 1.3], moves: 40 }))).toBe(0); // (at the first cut it would be 0.3)
  });

  it("windows are found by their cut's move: a missing one is no score, never a shifted one (the PR 3 notes)", () => {
    // Cut at the second cut (move 18) with 0.9 a move by then. The other went on: 2 a move by move 18, 0.5 over the whole match.
    const cut = seat("cut", 40, settled(1500), { perMoveAt: [1.0, 0.9], moves: 18, cut: true });
    const w = (after: number | null, perMove: number): PerMoveWindow => ({ after, perMove, moves: 18 });
    const on = (...perMoveAt: PerMoveWindow[]): CrowdEntrant => ({ ...seat("on", 5, settled(1500)), perMoveAt });
    // Its move-14 window missing: by key, move 18's still compares (cut better there: 0.3); by position the whole match's 0.5 would.
    expect(crowdPairScore(cut, on(w(18, 2), w(null, 0.5)))).toBeCloseTo(1 - crowd.placeWeight, 9);
    // Its move-18 window missing: nothing over the same moves, so the place alone (by position, the whole match's 3 would be read).
    expect(crowdPairScore(cut, on(w(14, 0.8), w(null, 3)))).toBe(0);
    expect(crowdPairScore(on(w(14, 0.8), w(null, 3)), cut)).toBe(1);
    // A player cut at cut k has k + 1 windows, keyed by the cuts' moves in order.
    expect(cut.perMoveAt.map((x) => x.after)).toEqual([CROWD_CUTS[0]!.after, CROWD_CUTS[1]!.after]);
  });

  it("the move count is the pair's window's, not the whole match's (the PR 3 notes)", () => {
    // Both played 40 counted moves in all, but one had only 4 counted by the first cut (moves missed count; these weren't played):
    // over moves 1-14, too few to judge on, so the place alone.
    const cut = seat("cut", 60, settled(1500), { perMoveAt: [0.2], moves: 4, cut: true });
    const on = seat("on", 5, settled(1500), { perMoveAt: [3, 3], moves: 40 });
    expect(crowdPairScore(cut, on)).toBe(0);
    expect(crowdPairScore({ ...cut, perMoveAt: [{ ...cut.perMoveAt[0]!, moves: crowd.scoreMinMoves }] }, on)).toBeCloseTo(1 - crowd.placeWeight, 9); // enough: the score counts
  });

  it("the field: other real players outside your party; bots never", () => {
    const me = seat("me", 5, settled(1500), { party: "x" });
    const all = [me, seat("friend", 1, settled(1500), { party: "x" }), seat("bot", 2, null), seat("stranger", 9, settled(1600), { party: "y" }), seat("solo", 4, settled(1400))];
    const f = crowdField(me, all, NOW);
    expect(f.map((o) => o.rating.rating).sort()).toEqual([1400, 1600]);
    expect(crowdField({ ...me, party: null }, all, NOW)).toHaveLength(3);
  });

  it("nobody to compare with: no change, and not a placement match", () => {
    const alone = crowdRanks([seat("me", 1, settled(1500)), seat("b1", 2, null), seat("b2", 3, null)], NOW);
    expect(alone.size).toBe(0);
    const party = crowdRanks([seat("me", 1, settled(1500), { party: "x" }), seat("friend", 2, settled(1500), { party: "x" }), seat("b", 3, null)], NOW);
    expect(party.size).toBe(0);
    expect(modeMatch(settled(1500), [], { first: true }, NOW, "crowd")).toBeNull();
  });
});

describe("mode ranks: RP judged against the lobby (Eric's cases)", () => {
  const rp = (n: number, others: number, mine: number, place: number, ladderAt = mine, m = crowd) => crowdRanks(field(n, others, mine, place, ladderAt), NOW, m).get("me")!.change.points!;

  it("among equals: the middle holds, last loses about a 1 v 1 loss, 1st gains about a win", () => {
    expect(Math.abs(rp(60, 1500, 1500, 30))).toBeLessThanOrEqual(2);
    expect(rp(60, 1500, 1500, 60)).toBeGreaterThanOrEqual(-22);
    expect(rp(60, 1500, 1500, 60)).toBeLessThanOrEqual(-18);
    expect(rp(60, 1500, 1500, 1)).toBeGreaterThanOrEqual(18);
  });

  it('"100 super strong players... you should not lose a lot"', () => {
    // At 50 v 50's spread a 1200 is expected to beat about 39% of 1900s, so last among them costs less than last among equals (-21),
    // and a strong finish pays more than among equals.
    expect(rp(100, 1900, 1200, 100)).toBeGreaterThanOrEqual(rp(100, 1500, 1500, 100) + 4);
    expect(rp(100, 1700, 1400, 100)).toBeGreaterThan(rp(100, 1500, 1500, 100));
    expect(rp(100, 1700, 1400, 10)).toBeGreaterThan(rp(100, 1500, 1500, 10));
    // Where the gap all but decides the order (1 v 1's scale), last costs almost nothing.
    expect(rp(100, 1900, 1200, 100, 1200, flat)).toBeGreaterThanOrEqual(-3);
    expect(rp(100, 1700, 1400, 100, 1400, flat)).toBeGreaterThanOrEqual(-9);
  });

  it("a strong player in a weak lobby gains little, and 1st never loses", () => {
    expect(rp(100, 1200, 1900, 10)).toBeLessThan(rp(100, 1500, 1500, 10));
    expect(rp(100, 1200, 1900, 1)).toBeLessThan(rp(100, 1500, 1500, 1));
    expect(rp(100, 1200, 1900, 1)).toBeGreaterThanOrEqual(0);
    expect(rp(100, 1200, 1900, 10, 1900, flat)).toBeLessThanOrEqual(0);
    expect(rp(100, 1200, 1900, 1, 1900, flat)).toBeGreaterThanOrEqual(0);
    expect(rp(100, 1200, 1900, 1, 1900, flat)).toBeLessThanOrEqual(3);
  });

  it("fewer real players, smaller moves: one other is half a full field", () => {
    const s = crowdS;
    const ladder = Math.round((1500 - s.baseRating) / s.ratingPerPoint);
    expect(ladderRating(ladder, s)).toBeCloseTo(1500, 0);
    expect(modePoints(1, 0.5, 3, 1500, ladder, { first: false }, crowd, s)).toBe(20);
    expect(modePoints(1, 0.5, 1, 1500, ladder, { first: false }, crowd, s)).toBe(10);
    expect(Math.abs(rp(2, 1500, 1500, 2))).toBeLessThan(Math.abs(rp(4, 1500, 1500, 4)));
  });

  it("above the expected never takes RP, below never gives it, 1st never loses RP, last never gains any", () => {
    const s = crowdS;
    // A rank far above its hidden rating: the catch-up pulls down by its most.
    expect(modePoints(0.55, 0.5, 3, 1000, 2000, { first: false }, crowd, s)).toBe(0);
    expect(modePoints(0.45, 0.5, 3, 2400, 0, { first: false }, crowd, s)).toBe(0);
    expect(modePoints(0.4, 0.5, 3, 1500, 1225, { first: true }, crowd, s)).toBe(0);
    expect(modePoints(0.6, 0.5, 3, 1500, 1225, { first: false, last: true }, crowd, s)).toBe(0);
    expect(modePoints(0.6, 0.5, 3, 1500, 1225, { first: false }, crowd, s)).toBeGreaterThan(0);
  });

  it("a loss never costs a lot because the rank stands above the hidden rating (the catch-up scales with the loss)", () => {
    // The review's case: hidden 1200, ladder worth 1600 (catch-up −10), last among 99 at 1900 (E about 0.02 on 1 v 1's scale): was −11.
    expect(rp(100, 1900, 1200, 100, 1600, flat)).toBeGreaterThanOrEqual(-2);
    const s = crowdS;
    const high = placeLadder(1600, s);
    // A full loss among equals (0.5 below the expected) still takes all of the catch-up; a near-expected one almost none.
    expect(modePoints(0, 0.5, 3, 1200, high, { first: false }, crowd, s)).toBe(-30);
    expect(modePoints(0.48, 0.5, 3, 1200, high, { first: false }, crowd, s)).toBe(-1);
    // A gain keeps 1 v 1's catch-up as it was (a rank below its hidden rating climbs faster).
    expect(modePoints(0.52, 0.5, 3, 1600, placeLadder(1200, s), { first: false }, crowd, s)).toBe(11);
  });

  it("last place never gains RP (Eric's rule); the hidden rating still moves", () => {
    // The review's case (1 v 1's scale): 1200 last among 1900s with an equal points a move (S 0.15 above E 0.02) was +6 RP.
    const last = crowdRanks(field(100, 1900, 1200, 100, 1200, [1, 1]), NOW, flat).get("me")!;
    expect(last.change.points).toBe(0);
    expect(last.next.rating).toBeGreaterThan(1200);
    const best = crowdRanks(field(100, 1900, 1200, 100, 1200, [0, 2]), NOW, flat).get("me")!;
    expect(best.change.points).toBe(0);
    // At the mode's spread: a last place beating its expected needs a gap of about 1300 (E under 0.3); it gains nothing either.
    const far = crowdRanks(field(100, 2300, 800, 100, 800, [0, 2]), NOW).get("me")!;
    expect(far.change.points).toBe(0);
    expect(far.next.rating).toBeGreaterThan(800);
  });

  it("last is the worst place among the real players who stayed: a bot cut below or a leaver below doesn't lift you off it", () => {
    // The review's cases (each was +6 RP): the same 1200 last among 1900s, with one bot cut below at 101st ...
    const bot = crowdRanks([...field(100, 1900, 1200, 100, 1200, [1, 1]), seat("bot", 101, null)], NOW, flat).get("me")!;
    expect(bot.change.points).toBe(0);
    expect(bot.next.rating).toBeGreaterThan(1200);
    // ... and 99th of 100 with a leaver (a 1900, the last place still open when they left) at 100th.
    const withLeaver = [...field(99, 1900, 1200, 99, 1200, [1, 1]), seat("gone", 100, settled(1900), { left: true, perMoveAt: [1] })];
    expect([crowdIsLast(withLeaver)(99), crowdIsLast(withLeaver)(98)]).toEqual([true, false]);
    const leaver = crowdRanks(withLeaver, NOW, flat);
    expect(leaver.get("me")!.change.points).toBe(0);
    expect(leaver.get("me")!.next.rating).toBeGreaterThan(1200);
    expect(leaver.get("gone")!.change.points!).toBeLessThan(0); // the leaver below is last too: their loss stands
    // A small lobby: behind a 1900 with a better score, a bot behind you (before: the bot made you not last, +RP).
    const small = [seat("me", 3, settled(1200), { perMoveAt: [0] }), seat("a", 1, settled(1900), { perMoveAt: [2] }), seat("bot", 4, null)];
    expect(crowdRanks(small, NOW, flat).get("me")!.change.points).toBe(0);
    expect(crowdRanks(small.slice(0, 2), NOW, flat).get("me")!.change.points).toBe(0);
    // Nobody real stayed: nobody is last.
    expect(crowdIsLast([seat("x", 2, settled(1500), { left: true }), seat("b", 1, null)])(2)).toBe(false);
  });

  it("ties for last: every real player sharing the worst place gains no RP (bots tied or below don't change it)", () => {
    const tied = [
      ...Array.from({ length: 98 }, (_, i) => seat(`p${i}`, i + 1, settled(1900), { perMoveAt: [1] })),
      seat("me", 99, settled(1200), { perMoveAt: [1] }),
      seat("you", 99, settled(1200), { perMoveAt: [1] }),
      seat("bot", 99, null),
      seat("bot2", 100, null),
    ];
    const ch = crowdRanks(tied, NOW, flat);
    for (const id of ["me", "you"]) {
      expect(ch.get(id)!.change.points).toBe(0);
      expect(ch.get(id)!.next.rating).toBeGreaterThan(1200); // they did beat the expected
    }
    // One place up, the same player gains (the rule is last place only).
    expect(crowdRanks(tied.map((e) => (e.id === "me" ? { ...e, place: 98 } : e.id === "p97" ? { ...e, place: 99 } : e)), NOW, flat).get("me")!.change.points!).toBeGreaterThan(0);
  });

  it("a leaver in last keeps their own result: the place part only, a loss as any", () => {
    const lobby = [...Array.from({ length: 9 }, (_, i) => seat(`p${i}`, i + 1, settled(1500), { perMoveAt: [3] })), seat("gone", 10, settled(1500), { left: true, perMoveAt: [0.1] })];
    const gone = crowdRanks(lobby, NOW).get("gone")!;
    // The same as staying in last with no score (place part only), and as modeMatch without the last-place flag.
    const stayed = crowdRanks(lobby.map((e) => (e.id === "gone" ? { ...e, left: false, perMoveAt: [] } : e)), NOW).get("gone")!;
    expect(gone.change.points!).toBeLessThan(0);
    expect(gone).toEqual(stayed);
    const plain = modeMatch(lobby[9]!.record!, crowdField(lobby[9]!, lobby, NOW), { first: false }, NOW, "crowd")!;
    expect({ ...plain, change: { ...plain.change, stayed: 9 } }).toEqual(gone);
    expect([crowdIsLast(lobby)(9), crowdIsLast(lobby)(10), crowdIsLast(lobby)(8)]).toEqual([true, true, false]);
  });

  it("a lone finisher whose rivals all left isn't last: nobody real finished ahead (the audit's pass 3, #1)", () => {
    // The winner, every other real player gone mid-match (each placed in the last place still open when they left).
    const won = [seat("me", 1, settled(1500), { perMoveAt: [1] }), seat("gone", 60.5, settled(1500), { left: true }), seat("gone2", 90.5, settled(1500), { left: true }), seat("bot", 2, null)];
    expect(crowdIsLast(won)(1)).toBe(false);
    // (Before: both 1st and last, so a winner beating their expected was clamped to 0.)
    expect(crowdRanks(won, NOW).get("me")!.change.points!).toBeGreaterThan(0);
    // The leavers below are still last: they never gain, and the last one's loss stands.
    expect(crowdIsLast(won)(60.5)).toBe(true);
    expect(crowdRanks(won, NOW).get("gone")!.change.points!).toBeLessThanOrEqual(0);
    expect(crowdRanks(won, NOW).get("gone2")!.change.points!).toBeLessThan(0);
    // The one who stayed, cut by bots, the others gone before: not last either, and their RP for finishing ahead of them stands.
    const cut = [seat("me", 30, settled(1500)), seat("gone", 70.5, settled(1500), { left: true }), seat("bot", 1, null)];
    expect(crowdIsLast(cut)(30)).toBe(false);
    expect(crowdRankOf("me", settled(1500), cut, NOW)!.change.points!).toBeGreaterThan(0);
    // Gone after they were cut (placed ahead of them): they are last, as before.
    expect(crowdIsLast([seat("me", 30, settled(1500)), seat("gone", 20.5, settled(1500), { left: true })])(30)).toBe(true);
  });

  it("a field all tied has nobody last; 1st wins over last in modePoints (the audit's pass 3, #1)", () => {
    // Every real player at one place: none is behind another, so none is last, and a weaker one beating their expected gains.
    const tied = [seat("a", 7, settled(1500), { perMoveAt: [1] }), seat("b", 7, settled(1300), { perMoveAt: [1] }), seat("c", 7, settled(1500), { perMoveAt: [1] }), seat("bot", 1, null)];
    const isLast = crowdIsLast(tied);
    expect(isLast(7)).toBe(false);
    expect(crowdRanks(tied, NOW, flat).get("b")!.change.points!).toBeGreaterThan(0);
    // The same at 1st: everyone first, nobody last; the weaker player gains, the others lose nothing (1st never loses RP).
    const allFirst = tied.map((e) => ({ ...e, place: e.record ? 1 : 2 }));
    const ch = crowdRanks(allFirst, NOW, flat);
    expect(ch.get("b")!.change.points!).toBeGreaterThan(0);
    expect(ch.get("a")!.change.points).toBe(0);
    // A finish flagged both 1st and last (no longer given by the rule): 1st wins.
    expect(modePoints(0.6, 0.5, 3, 1500, 1225, { first: true, last: true }, crowd, crowdS)).toBeGreaterThan(0);
    expect(modePoints(0.4, 0.5, 3, 1500, 1225, { first: true, last: true }, crowd, crowdS)).toBe(0);
  });
});

describe("mode ranks: placements, peak, wins", () => {
  it("3 counted matches, then placed from the hidden rating (at most Radiant 5 0)", () => {
    let r = newModeRecord("crowd", { duel: 1700 });
    const others = (place: number) => Array.from({ length: 10 }, (_, i) => ({ rating: { rating: 1500, rd: 80 }, score: place <= i ? 1 : 0 }));
    for (let i = 1; i <= crowd.placements; i++) {
      const done = modeMatch(r, others(0), { first: true }, NOW + i * 1000, "crowd")!;
      expect(done.change.points).toBeNull();
      expect(done.change.placed).toBe(i === crowd.placements);
      expect(done.change.after.placement === null).toBe(i === crowd.placements);
      r = done.next;
    }
    expect(r.games).toBe(3);
    expect(r.wins).toBe(3);
    expect(r.ladder).not.toBeNull();
    expect(r.ladder!).toBeLessThanOrEqual(RANKED_1V1.placements.maxLadder);
    expect(r.peak).toBe(r.ladder);
    expect(modeMatch(newModeRecord("crowd"), [], { first: false }, NOW, "crowd")).toBeNull();
    expect(newModeRecord("crowd").games).toBe(0);
  });

  it("the peak only goes up", () => {
    const start = { ...settled(1500), peak: 2000 };
    const lost = modeMatch(start, [{ rating: { rating: 1500, rd: 60 }, score: 0 }], { first: false }, NOW, "crowd")!;
    expect(lost.change.points!).toBeLessThan(0);
    expect(lost.next.peak).toBe(2000);
    expect(lost.next.ladder).toBe(start.ladder! + lost.change.points!);
  });

  it("never below Wood 5 0, and the points are what the ladder really moved (Rank Protection gives back the stored points: the review of #1143, 3)", () => {
    const low = { ...settled(1500), ladder: 3 };
    const lost = modeMatch(low, [{ rating: { rating: 1500, rd: 60 }, score: 0 }], { first: false }, NOW, "crowd")!;
    expect(modeMatch(settled(1500), [{ rating: { rating: 1500, rd: 60 }, score: 0 }], { first: false }, NOW, "crowd")!.change.points!).toBeLessThan(-3);
    expect(lost.change.points).toBe(-3);
    expect(lost.next.ladder).toBe(0);
    const again = modeMatch(lost.next, [{ rating: { rating: 1500, rd: 60 }, score: 0 }], { first: false }, NOW, "crowd")!;
    expect(Object.is(again.change.points, 0)).toBe(true);
    expect(again.next.ladder).toBe(0);
  });

  it("the shown rank uses the mode's placements", () => {
    const one = modeMatch(newModeRecord("squads"), [{ rating: { rating: 1500, rd: 60 }, score: 1 }], { first: true }, NOW, "squads")!;
    expect(one.change.after.label).toBe(`Placement 1/${MODE_RANKS.squads.placements}`);
  });

  it("a match written after a later one (the match's end time as now) never moves lastAt back or grows the deviation", () => {
    const later = { ...settled(1500), rd: 90, lastAt: NOW + 3_600_000 };
    const done = modeMatch(later, [{ rating: { rating: 1500, rd: 60 }, score: 0.5 }], { first: false }, NOW, "crowd")!;
    expect(done.next.lastAt).toBe(NOW + 3_600_000);
    expect(done.next.rd).toBeLessThan(90);
  });
});

describe("mode ranks: Squads", () => {
  const squad = (id: string, place: number, people: [string, number | ModeRecord][]): SquadEntrant => ({
    id,
    place,
    people: people.map(([pid, r]) => ({ id: pid, record: typeof r === "number" ? settled(r) : r })),
  });
  /** A squad of four settled people at `rating`. */
  const four = (id: string, place: number, rating: number) => squad(id, place, [0, 1, 2, 3].map((k) => [`${id}${k}`, rating] as [string, number]));

  it("a squad's strength: the mean of its people only (bots are never listed), and the root mean square of their deviations", () => {
    const q = squad("a", 1, [["x", { ...settled(1700), rd: 100 }], ["y", { ...settled(1200), rd: 200 }]]);
    expect(squadStrength(q, NOW).rating).toBeCloseTo(1450, 9);
    expect(squadStrength(q, NOW).rd).toBeCloseTo(Math.sqrt((100 * 100 + 200 * 200) / 2), 9);
    expect(squadStrength(squad("solo", 1, [["z", 1830]]), NOW).rating).toBe(1830);
  });

  it("ranked fill bots play at the squad's people's level, whatever the roster would have drawn", () => {
    expect(squadFillBotSkill(squad("solo", 1, [["z", 1500]]), NOW)).toBe(leaverBotSkill(1500));
    expect(squadFillBotSkill(squad("duo", 1, [["x", 1800], ["y", 1200]]), NOW)).toBe(botSkillForRating(1500));
    expect(squadFillBotSkill(squad("bots", 1, []), NOW)).toBeNull();
  });

  it("Eric's last-place rule as 50 v 50's (PR 4's N1): last only behind a real squad; squads all tied have nobody last", () => {
    // Two squads with people, both out in the first round (5th-8th), the top places taken by squads of bots: nobody real is ahead.
    const tied = [squad("a", 5, [["x", settled(1600, 1400)]]), squad("b", 5, [["y", 1600]]), squad("c", 1, []), squad("d", 2, [])];
    expect(squadsIsLast(tied)(5)).toBe(false);
    // A rank below its hidden rating still climbs by the catch-up (at an expected finish), as it does when not last.
    expect(squadsRanks(tied, NOW).get("x")!.change.points!).toBeGreaterThan(0);
    // A squad with people in 1st: the 5th-8th squads are last (they never gain RP); the winner isn't.
    const won = [squad("a", 5, [["x", settled(1600, 1400)]]), squad("b", 1, [["y", 1600]]), squad("c", 2, [])];
    expect(squadsIsLast(won)(5)).toBe(true);
    expect(squadsIsLast(won)(1)).toBe(false);
    expect(squadsRanks(won, NOW).get("x")!.change.points!).toBeLessThanOrEqual(0);
    // A leaver at their own place (the worst the squad could still finish) is last behind their squad that went on; nobody stayed: none.
    const left: SquadEntrant = { id: "a", place: 2, people: [{ id: "x", record: settled(1500), place: 5 }, { id: "z", record: settled(1500) }] };
    expect(squadsIsLast([left, squad("b", 1, [["y", 1500]])])(5)).toBe(true);
    expect(squadsIsLast([{ ...left, people: [left.people[0]!] }])(5)).toBe(false);
  });

  it("bots never set a person's rating: one 1500 (3 bot seats, at 1200 or strong) splitting 50/50 with a 1500 squad stays near 1500 over 400 matches", () => {
    // (The review's case: with the strength the mean of all 4 seats, bots at 1200 took this player to 2338 after 400 matches, 1746
    // after 50; strong bots dragged them down the same way. Bots aren't in the squad's input at all now, so their level can't count.)
    let me = settled(1500);
    let them = four("o", 1, 1500);
    const seen: number[] = [];
    let rp = 0;
    for (let i = 0; i < 400; i++) {
      const ch = squadsRanks([squad("me", i % 2 ? 1 : 2, [["me", me]]), { ...them, place: i % 2 ? 2 : 1 }], NOW + i * 3_600_000);
      me = ch.get("me")!.next;
      rp += ch.get("me")!.change.points!;
      them = { ...them, people: them.people.map((p) => ({ ...p, record: ch.get(p.id)!.next })) };
      seen.push(me.rating);
    }
    expect(Math.min(...seen)).toBeGreaterThan(1475);
    expect(Math.max(...seen)).toBeLessThan(1525);
    expect(Math.abs(rp)).toBeLessThanOrEqual(10);
  });

  it("a carry with low-seeded alts: the result is mostly the alts', so the main barely moves and the alts climb", () => {
    // A settled 2000 with three new accounts seeded at the floor (800, RD 350), winning 1st ten times running against settled 1500s.
    // (With every member taking the full step from the squad's mean, the main gained 38 RP in the first match alone.)
    let main = settled(2000);
    let alts = [0, 1, 2].map(() => newModeRecord("squads", { crowd: 100 }));
    expect(alts[0]!.rating).toBe(RANKED_1V1.rating.seedMin);
    expect(squadShare(60, squad("us", 1, [["m", main], ...alts.map((a, k) => [`a${k}`, a] as [string, ModeRecord])]), NOW)).toBeLessThan(0.15);
    const rp: number[] = [];
    for (let i = 1; i <= 10; i++) {
      const rivals = Array.from({ length: 7 }, (_, k) => squad(`q${k}`, k < 1 ? 2 : k < 3 ? 3 : 5, [[`x${k}`, 1500]]));
      const us = squad("us", 1, [["main", main], ...alts.map((a, k) => [`a${k}`, a] as [string, ModeRecord])]);
      const ch = squadsRanks([us, ...rivals], NOW + i * 3_600_000);
      rp.push(ch.get("main")!.change.points!);
      main = ch.get("main")!.next;
      alts = alts.map((_, k) => ch.get(`a${k}`)!.next);
    }
    // With the softened share (k = 100): +5 in the first win, about 31 over the ten (the full step: 38 in the first alone).
    expect(rp[0]!).toBeLessThanOrEqual(6);
    expect(rp.reduce((t, x) => t + x, 0)).toBeLessThanOrEqual(35);
    expect(main.rating - 2000).toBeLessThan(35);
    for (const a of alts) expect(a.rating).toBeGreaterThan(1800);
  });

  it("a member's share: min(1, (their deviation² + k²) over (the squad's mean deviation² + k²)); as sure as each other, all of it", () => {
    const k2 = MODE_RANKS.squads.shareSoften ** 2;
    const q = squad("q", 1, [["a", { ...settled(1500), rd: 60 }], ["b", { ...settled(1500), rd: 60 }], ["c", { ...settled(1500), rd: 350 }]]);
    expect(squadShare(60, q, NOW)).toBeCloseTo((60 * 60 + k2) / ((2 * 60 * 60 + 350 * 350) / 3 + k2), 9);
    expect(squadShare(350, q, NOW)).toBe(1);
    expect(squadShare(60, four("e", 1, 1500), NOW)).toBe(1);
    expect(squadShare(200, squad("s", 1, [["z", { ...settled(1500), rd: 200 }]]), NOW)).toBe(1);
    expect(squadShare(60, q, NOW, crowdS, 0)).toBeCloseTo((60 * 60) / ((2 * 60 * 60 + 350 * 350) / 3), 9); // k = 0: the unsoftened share
  });

  it("ordinary squads share nearly all of it: the most active player isn't held back for good (the review's cases)", () => {
    const with3 = (rd: number | ModeRecord) => squad("q", 1, [["main", 1500], ...[0, 1, 2].map((j) => [`f${j}`, typeof rd === "number" ? { ...settled(1500), rd } : rd] as [string, ModeRecord])]);
    expect(squadShare(60, with3(100), NOW)).toBeCloseTo(0.74, 2); // friends at RD 100 (was 0.43)
    expect(squadShare(60, with3(80), NOW)).toBeCloseTo(0.87, 2); // friends about 9 days away (was 0.63)
    // One friend back after 30 days (the others settled): the three regulars take about 0.85 (was 0.60).
    const back = squad("q", 1, [["a", 1500], ["b", 1500], ["c", 1500], ["d", { ...settled(1500), lastAt: NOW - 30 * 86_400_000 }]]);
    expect(squadShare(60, back, NOW)).toBeCloseTo(0.85, 2);
    // A 1st among seven equal squads: the regulars and the returner gain, the returner more (so teammates' RP can differ).
    const rivals = Array.from({ length: 7 }, (_, k) => four(`e${k}`, k < 1 ? 2 : k < 3 ? 3 : 5, 1500));
    const ch = squadsRanks([back, ...rivals], NOW);
    expect(ch.get("a")!.change.points!).toBeGreaterThanOrEqual(16);
    expect(ch.get("d")!.change.points!).toBeGreaterThan(ch.get("a")!.change.points!);
  });

  it("placement only: every member the same result; all-bot squads aren't opponents", () => {
    const squads = [
      squad("a", 1, [["a1", 1500], ["a2", 1500]]),
      squad("b", 2, [["b1", 1500]]),
      squad("c", 3, [["c1", 1500]]),
      squad("d", 3, []),
      four("e", 5, 1500),
    ];
    const ch = squadsRanks(squads, NOW);
    expect([...ch.keys()].sort()).toEqual(["a1", "a2", "b1", "c1", "e0", "e1", "e2", "e3"]);
    for (const c of ch.values()) expect(c.change.opponents).toBe(3);
    expect(ch.get("a1")!.change.points).toBe(ch.get("a2")!.change.points);
    expect(ch.get("a1")!.change.points!).toBeGreaterThan(0);
    expect(ch.get("e1")!.change.points!).toBeLessThan(0);
    expect(ch.get("a1")!.next.wins).toBe(1);
    expect(ch.get("b1")!.next.wins).toBe(0);
  });

  it("the expected comes from the squad's strength: a strong squad that comes last loses more than a weak one", () => {
    const run = (mine: number) => squadsRanks([squad("me", 5, [["me1", 1500], ["me2", 2 * mine - 1500]]), squad("o1", 1, [["o", 1500]]), squad("o2", 2, [["p", 1500]])], NOW).get("me1")!.change.points!;
    expect(run(1900)).toBeLessThan(run(1100));
  });

  it("a leaver's result is their own place (the worst the squad could still finish); they still count in the squad's strength", () => {
    const squads = [squad("me", 1, [["stay", 1700], ["gone", 1300]]), squad("o", 2, [["o1", 1500]]), squad("p", 5, [["p1", 1500]])];
    squads[0] = { ...squads[0]!, people: [squads[0]!.people[0]!, { ...squads[0]!.people[1]!, place: 5 }] };
    const ch = squadsRanks(squads, NOW);
    expect(ch.get("stay")!.change.points!).toBeGreaterThan(0);
    expect(ch.get("stay")!.next.wins).toBe(1);
    expect(ch.get("gone")!.change.points!).toBeLessThan(0);
    expect(ch.get("gone")!.next.wins).toBe(0);
    expect(ch.get("o1")!.change.opponents).toBe(2);
    expect(Math.abs(ch.get("o1")!.change.points!)).toBeLessThanOrEqual(1); // 2nd of 3 equal squads: behind the leaver's (1st), ahead of p
    expect(squadStrength(squads[0]!, NOW).rating).toBeCloseTo(1500, 9); // the leaver's 1300 still in (without it: 1700)
  });

  it("no other real squad: no change", () => {
    expect(squadsRanks([squad("a", 1, [["a1", 1500]]), squad("b", 2, [])], NOW).size).toBe(0);
  });
});

describe("mode ranks: one player's change, their own row fresh (the write)", () => {
  const people = (id: string, place: number, rs: [string, ModeRecord][], gone?: string): SquadEntrant => ({
    id,
    place,
    people: rs.map(([pid, record]) => ({ id: pid, record, ...(pid === gone ? { place: 5 } : {}) })),
  });

  it("50 v 50: crowdRankOf equals crowdRanks's entry when nothing changed; a fresh row is used for that player alone", () => {
    const lobby = [
      seat("a", 1, settled(1700), { perMoveAt: [0.5, 0.7] }),
      seat("b", 2, { ...settled(1500), rd: 140, lastAt: NOW - 5 * 86_400_000 }, { perMoveAt: [0.9, 1.0], party: "x" }),
      seat("c", 3, settled(1500), { perMoveAt: [0.4], party: "x" }),
      seat("bot", 4, null),
      seat("d", 5, newModeRecord("crowd", { duel: 1300 }), { perMoveAt: [1.5] }),
      seat("gone", 6, settled(1600), { left: true }),
      seat("bot2", 7, null),
    ];
    const all = crowdRanks(lobby, NOW);
    for (const e of lobby) expect(crowdRankOf(e.id, e.record ?? settled(1500), lobby, NOW)).toEqual(all.get(e.id) ?? null);
    expect(crowdRankOf("nobody", settled(1500), lobby, NOW)).toBeNull();
    // Another of b's matches ended first: the fresh row (one more game, a new rating) is the base; the result is crowdRanks's with it swapped in.
    const fresh = { ...lobby[1]!.record!, rating: 1540, rd: 120, games: 21, lastAt: NOW - 60_000 };
    const mine = crowdRankOf("b", fresh, lobby, NOW)!;
    expect(mine.next.games).toBe(22);
    expect(mine).toEqual(crowdRanks(lobby.map((e) => (e.id === "b" ? { ...e, record: fresh } : e)), NOW).get("b"));
    expect(mine).not.toEqual(all.get("b"));
  });

  it("50 v 50: the real opponents who stayed are those in the match or cut by the rules when yours ended; who left after that counts", () => {
    const me = seat("me", 21, settled(1500), { party: "x" });
    const others = [
      seat("winner", 1, settled(1500)),
      seat("cut", 30, settled(1500)),
      seat("unplaced", 0, settled(1500)),
      seat("leftBefore", 30.5, settled(1500), { left: true }),
      seat("leftLater", 20.5, settled(1500), { left: true }),
      seat("mine", 2, settled(1500), { party: "x" }),
      seat("bot", 3, null),
    ];
    expect(crowdStayed(me, [me, ...others])).toBe(4);
    const { change } = crowdRankOf("me", settled(1500), [me, ...others], NOW)!;
    expect([change.opponents, change.stayed]).toEqual([5, 4]);
    // (Ten opponents, one gone: a small match, its gain within the limit and measured against all ten as before.)
    const ten = (left: boolean) => [seat("me", 1, settled(1500)), ...Array.from({ length: SMALL_CROWD.opponents }, (_, i) => seat(`o${i}`, i + 2, settled(1500), { left: left && i === 0 }))];
    const [full, small] = [false, true].map((left) => crowdRankOf("me", settled(1500), ten(left), NOW, MODE_RANKS.crowd, SMALL_CROWD.pointsPerDay - 1)!);
    expect(full!.change.points).toBeGreaterThan(1);
    expect(small!.change).toMatchObject({ points: 1, opponents: SMALL_CROWD.opponents, stayed: SMALL_CROWD.opponents - 1 });
    expect(small!.next.rating).toBe(full!.next.rating);
  });

  it("50 v 50: two who share a device aren't in each other's field, whichever of them names it, and both still are in everyone else's", () => {
    const lobby = (shares: Partial<Record<string, string[]>>) => ["a", "b", "c"].map((id, i) => seat(id, i + 1, settled(1500), shares[id] ? { shares: shares[id] } : {}));
    for (const shares of [{ a: ["b"] }, { b: ["a"] }, { a: ["b"], b: ["a"] }]) {
      const all = crowdRanks(lobby(shares), NOW);
      expect([...all].map(([id, d]) => [id, d.change.opponents])).toEqual([["a", 1], ["b", 1], ["c", 2]]);
    }
    expect([...crowdRanks(lobby({}), NOW).values()].map((d) => d.change.opponents)).toEqual([2, 2, 2]);
    // (Only the two of them: nobody to compare with, as a party alone.)
    const two = lobby({ a: ["b"] }).slice(0, 2);
    expect(two.map((e) => crowdCounts(e, two))).toEqual([false, false]);
    expect(crowdRanks(two, NOW).size).toBe(0);
    // Whom the device kept out, from both sides; never a party mate, who is out already.
    expect(two.map((e) => crowdApart(e, two))).toEqual([["b"], ["a"]]);
    const mates = two.map((e) => ({ ...e, party: "x" }));
    expect(mates.map((e) => crowdApart(e, mates))).toEqual([[], []]);
  });

  it("50 v 50: whether it counts is each person's own answer: someone in a party with one and on a device with the other has nobody, and those two have each other", () => {
    const all = [seat("a", 1, settled(1500), { party: "x", shares: ["c"] }), seat("b", 2, settled(1500), { party: "x" }), seat("c", 3, settled(1500)), seat("bot", 4, null)];
    expect(all.map((e) => crowdCounts(e, all))).toEqual([false, true, true, false]);
    expect([...crowdRanks(all, NOW).keys()]).toEqual(["b", "c"]);
  });

  it("50 v 50's daily limit: a gain against fewer than SMALL_CROWD.opponents is cut to what's left, a loss and a bigger match never; the hidden rating as ever", () => {
    const { opponents, pointsPerDay } = SMALL_CROWD;
    expect(smallCrowdCapped(20, opponents - 1, pointsPerDay - 5)).toBe(5);
    expect(smallCrowdCapped(20, opponents - 1, pointsPerDay + 5)).toBe(0);
    expect(smallCrowdCapped(20, opponents - 1, -30)).toBe(20);
    expect(smallCrowdCapped(20, opponents, pointsPerDay)).toBe(20);
    expect(smallCrowdCapped(-20, opponents - 1, pointsPerDay)).toBe(-20);
    // (The player's own party isn't an opponent: 10 others, one of them theirs, is a small match.)
    const lobby = (n: number, party = 0) => [seat("me", 1, settled(1500), { party: "x" }), ...Array.from({ length: n }, (_, i) => seat(`o${i}`, i + 2, settled(1500), i < party ? { party: "x" } : {}))];
    const plain = crowdRankOf("me", settled(1500), lobby(opponents - 1), NOW)!;
    const cut = crowdRankOf("me", settled(1500), lobby(opponents - 1), NOW, crowd, pointsPerDay - 1)!;
    expect(plain.change.points).toBeGreaterThan(1);
    expect(cut.change.points).toBe(1);
    expect(cut.next).toEqual({ ...plain.next, ladder: settled(1500).ladder! + 1, peak: settled(1500).ladder! + 1 });
    expect(crowdRankOf("me", settled(1500), lobby(opponents, 1), NOW, crowd, pointsPerDay)!.change.points).toBe(0);
    expect(crowdRankOf("me", settled(1500), lobby(opponents), NOW, crowd, pointsPerDay)).toEqual(crowdRankOf("me", settled(1500), lobby(opponents), NOW));
  });

  it("Squads: squadsRankOf equals squadsRanks's entry when nothing changed; a fresh row is swapped into the squad's strength and share", () => {
    const lobby = [
      people("us", 1, [["m", settled(1900)], ["n", newModeRecord("squads", { crowd: 1400 })], ["o", { ...settled(1600), lastAt: NOW - 20 * 86_400_000 }]], "o"),
      people("them", 3, [["t", settled(1500)]]),
      people("bots", 3, []),
      people("far", 5, [["f", settled(1700)], ["g", settled(1300)]]),
    ];
    const all = squadsRanks(lobby, NOW);
    for (const q of lobby) for (const p of q.people) expect(squadsRankOf(p.id, p.record, lobby, NOW)).toEqual(all.get(p.id));
    expect(squadsRankOf("nobody", settled(1500), lobby, NOW)).toBeNull();
    expect(squadsRankOf("t", settled(1500), [lobby[1]!, lobby[2]!], NOW)).toBeNull(); // no other real squad
    const fresh = { ...settled(1950), rd: 70, games: 21 };
    const mine = squadsRankOf("m", fresh, lobby, NOW)!;
    const swapped = lobby.map((q, i) => (i === 0 ? { ...q, people: q.people.map((p) => (p.id === "m" ? { ...p, record: fresh } : p)) } : q));
    expect(mine).toEqual(squadsRanks(swapped, NOW).get("m"));
    expect(mine.next.games).toBe(22);
  });
});

describe("mode ranks: seeding and leavers", () => {
  it("ranked records only (the audit's pass 3, #2): 50 v 50 from 1 v 1; Squads from 50 v 50, else 1 v 1; else the start; clamped", () => {
    expect(seedModeRating("crowd", { duel: 1300 })).toBe(1300);
    expect(seedModeRating("crowd", { duel: null })).toBe(RANKED_1V1.rating.start);
    expect(seedModeRating("crowd", {})).toBe(RANKED_1V1.rating.start);
    // (50 v 50 never seeds from Squads: Squads seeds from it.)
    expect(seedModeRating("crowd", { crowd: 1650 })).toBe(RANKED_1V1.rating.start);
    expect(seedModeRating("squads", { crowd: 1650, duel: 1300 })).toBe(1650);
    expect(seedModeRating("squads", { duel: 1300 })).toBe(1300);
    expect(seedModeRating("squads", {})).toBe(RANKED_1V1.rating.start);
    expect(seedModeRating("crowd", { duel: 3000 })).toBe(RANKED_1V1.rating.seedMax);
    expect(seedModeRating("squads", { crowd: 100 })).toBe(RANKED_1V1.rating.seedMin);
    expect(newModeRecord("squads", { crowd: 1650 })).toEqual({ rating: 1650, rd: RANKED_1V1.rating.startRd, games: 0, wins: 0, ladder: null, peak: null, lastAt: null });
  });

  it("a leaver's bot plays at the leaver's level", () => {
    expect(leaverBotSkill(1800)).toBe(botSkillForRating(1800));
    expect(leaverBotSkill(2000)).toBeLessThan(leaverBotSkill(1000));
  });

  it("a leaver's result is the place part only (no credit for the score before leaving)", () => {
    const entrants = [seat("me", 9, settled(1500), { left: true, perMoveAt: [0.2] }), ...Array.from({ length: 8 }, (_, i) => seat(`p${i}`, i + 1, settled(1500), { perMoveAt: [3] }))];
    const f = crowdField(entrants[0]!, entrants, NOW);
    expect(f.every((o) => o.score === 0)).toBe(true);
    expect(expectedScore({ rating: 1500, rd: 60 }, f[0]!.rating)).toBeCloseTo(0.5, 9);
  });
});

describe("mode ranks: each mode's spread, the seed and Squads' equal places (PR 1b)", () => {
  /**
   * Where true strengths settled in 50 v 50 before PR 1b (the sim, reading `bots`, spread 1: reports/mode-ranks.md), so the share a
   * true T scores among true 1500s is 1 v 1's expected score between those settle points: what the mode's results actually give.
   */
  const SETTLED_BEFORE: Record<number, number> = { 900: 1425, 1100: 1453, 1500: 1492, 1900: 1543, 2100: 1563 };
  const shareOf = (t: number) => expectedScore({ rating: SETTLED_BEFORE[t]!, rd: 60 }, { rating: SETTLED_BEFORE[1500]!, rd: 60 });
  const among1500s = (score: number) => Array.from({ length: 99 }, () => ({ rating: { rating: 1500, rd: 60 }, score }));
  const HOUR = 3_600_000;

  it("a mode's expected score reads a rating gap `spread` times smaller; spread 1 is 1 v 1's", () => {
    expect(crowd.spread).toBeGreaterThan(1);
    const s = crowd.spread;
    expect(modeExpected({ rating: 1500 + s * 100, rd: 60 }, { rating: 1500, rd: s * 80 }, s)).toBeCloseTo(expectedScore({ rating: 1600, rd: 60 }, { rating: 1500, rd: 80 }), 12);
    expect(modeExpected({ rating: 1700, rd: 60 }, { rating: 1500, rd: 120 }, 1)).toBeCloseTo(expectedScore({ rating: 1700, rd: 60 }, { rating: 1500, rd: 120 }), 12);
  });

  it("50 v 50's tiers: a player scoring what a true 900 or 2100 scores among 1500s settles near that strength, in its tier (was 1433 / 1571: 76% in Paragon)", () => {
    for (const t of [900, 2100]) {
      let me = newModeRecord("crowd");
      // (The result swings ±0.25 around that share, as a match's luck does: a rank above the hidden rating comes down on real losses.)
      for (let i = 0; i < 1500; i++) me = modeMatch(me, among1500s(shareOf(t) + (i % 2 ? 0.25 : -0.25)), { first: false }, NOW + i * HOUR, "crowd")!.next;
      expect(Math.abs(me.rating - t)).toBeLessThan(80);
      expect(rankView(me, crowdS).tier).toBe(rankView({ games: 99, ladder: placeLadder(t, crowdS) }, crowdS).tier);
    }
  });

  it("the seed: a player seeded from a rating that reads their strength plays near even from the start (was +15 / −13 a match)", () => {
    for (const t of [1100, 1900]) {
      // PR 2's season start: everyone sure at their strength.
      const sure = modeMatch(settled(t), among1500s(shareOf(t)), { first: false }, NOW, "crowd")!;
      expect(Math.abs(sure.change.points!)).toBeLessThanOrEqual(1);
      // A new record seeded from their 1 v 1 rating (RD 350): placed in that strength's tier, then near even.
      let me = newModeRecord("crowd", { duel: t });
      const rp: number[] = [];
      for (let i = 0; i < 13; i++) {
        const done = modeMatch(me, among1500s(shareOf(t)), { first: false }, NOW + i * HOUR, "crowd")!;
        me = done.next;
        if (done.change.placed) expect(done.change.after.tier).toBe(rankView({ games: 99, ladder: placeLadder(t, crowdS) }, crowdS).tier);
        if (done.change.points !== null) rp.push(done.change.points);
      }
      expect(rp).toHaveLength(10);
      expect(Math.abs(rp.reduce((a, x) => a + x, 0))).toBeLessThanOrEqual(10);
    }
  });

  it("Squads: an equal place counts as your expected result against that squad (½ among equals); ahead 1, behind 0", () => {
    const a = { rating: 1300, rd: 60 };
    const b = { rating: 1600, rd: 60 };
    expect(squadPairScore(5, a, 5, b)).toBeCloseTo(modeExpected(a, b, MODE_RANKS.squads.spread), 12);
    expect(squadPairScore(5, a, 5, b) + squadPairScore(5, b, 5, a)).toBeCloseTo(1, 12);
    expect(squadPairScore(3, a, 3, { ...a })).toBeCloseTo(0.5, 12);
    expect(squadPairScore(1, a, 2, b)).toBe(1);
    expect(squadPairScore(5, b, 3, a)).toBe(0);
  });

  it("Squads: a weak squad that loses its first match is never paid for it (an equal 5th-8th gave a floor of 0.21: +2 RP)", () => {
    const one = (id: string, place: number, rating: number): SquadEntrant => ({ id, place, people: [{ id, record: settled(rating) }] });
    const lobby = [one("weak", 5, 1200), one("a", 1, 1500), one("b", 2, 1500), one("c", 3, 1500), one("d", 3, 1500), one("e", 5, 1500), one("f", 5, 1500), one("g", 5, 1500)];
    const weak = squadsRanks(lobby, NOW).get("weak")!;
    expect(weak.change.points!).toBeLessThanOrEqual(0);
    expect(weak.next.rating).toBeLessThanOrEqual(1200);
    // Among equals an equal place is still ½: the 5th-8th lose what they did.
    const equals = squadsRanks(lobby.map((q) => (q.id === "weak" ? one("weak", 5, 1500) : q)), NOW).get("weak")!;
    expect(equals.change.points).toBe(squadsRanks(lobby.map((q) => (q.id === "weak" ? one("weak", 5, 1500) : q)), NOW).get("e")!.change.points);
  });

  it("Squads: one person with three fill bots, or two with two, settles where a full squad does (was 1626 / 1709 / 1746 for a true 1800)", () => {
    const rng = mulberry32(1130);
    const gauss = () => Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-12))) * Math.cos(2 * Math.PI * rng());
    /** Squads' bracket: 8 squads drawn at random, 3 rounds (places 1, 2, 3 = 3rd-4th, 5 = 5th-8th), each match won with 1 v 1's expected score at the true strengths. */
    const bracket = (truth: number[]) => {
      let alive = truth.map((_, i) => i).sort(() => rng() - 0.5);
      const place = truth.map(() => 1);
      for (const lose of [5, 3, 2]) {
        const next: number[] = [];
        for (let i = 0; i < alive.length; i += 2) {
          const [a, b] = [alive[i]!, alive[i + 1]!];
          const aWins = rng() < expectedScore({ rating: truth[a]!, rd: 0 }, { rating: truth[b]!, rd: 0 });
          next.push(aWins ? a : b);
          place[aWins ? b : a] = lose;
        }
        alive = next;
      }
      return place;
    };
    /** A probe squad of `people` true 1800s (the rest fill bots at their level) against 7 settled squads (1500 ± 150): its people's mean rating over matches 1001-4000. */
    const settle = (people: number) => {
      let mine = Array.from({ length: people }, () => newModeRecord("squads"));
      const seen: number[] = [];
      for (let k = 0; k < 4000; k++) {
        const now = NOW + k * 8 * HOUR;
        const me: SquadEntrant = { id: "me", place: 0, people: mine.map((record, i) => ({ id: `m${i}`, record })) };
        // (The bots play at the rating their temperature plays like, unrounded: the curve is continuous.)
        const bots = people < 4 ? botRatingForSkill(squadFillBotSkill(me, now)!, { ...BOT_LOBBY, ratings: { ...BOT_LOBBY.ratings, step: 1 } }) : 0;
        const rivals = Array.from({ length: 7 }, () => 1500 + 150 * gauss());
        const place = bracket([(1800 * people + bots * (4 - people)) / 4, ...rivals]);
        const lobby = [{ ...me, place: place[0]! }, ...rivals.map((r, q) => ({ id: `q${q}`, place: place[q + 1]!, people: [{ id: `q${q}`, record: { ...settled(r), rd: 70, lastAt: now } }] }))];
        const out = squadsRanks(lobby, now);
        mine = mine.map((_, i) => out.get(`m${i}`)!.next);
        if (k >= 1000) seen.push(...mine.map((r) => r.rating));
      }
      return seen.reduce((a, x) => a + x, 0) / seen.length;
    };
    const full = settle(4);
    expect(Math.abs(full - 1800)).toBeLessThan(60);
    expect(Math.abs(settle(1) - full)).toBeLessThan(40);
    expect(Math.abs(settle(2) - full)).toBeLessThan(40);
  });
});
