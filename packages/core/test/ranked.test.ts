import { describe, expect, it } from "vitest";
import {
  divisionTitle,
  romanDivision,
  DUEL_ZONES,
  RANKED_1V1,
  WEEKLY_CUP,
  RANK_PROTECTION,
  colorHistoryGames,
  divisionsEnd,
  controlLabel,
  duelControl,
  expectedScore,
  firstGetsWhite,
  gainFromNew,
  glickoUpdate,
  isNewAccount,
  ladderRating,
  lossToNew,
  mayBeTop,
  mulberry32,
  newRankedRecord,
  pairCapped,
  newCapped,
  pairRange,
  pairUnranked,
  pairUp,
  placeLadder,
  placementBack,
  pointsFor,
  rankView,
  rankSteps,
  rankedGame,
  rdAfterIdle,
  seedRating,
  votedControl,
  zoneControl,
  type DuelZone,
  type RankedRecord,
  type SeatColor,
} from "../src/index.ts";

const DAY = 86_400_000;

describe("1 v 1's time-control vote", () => {
  it("the vote's five controls, fastest first (Eric, Dec 28), each named and written as chess writes it", () => {
    expect(RANKED_1V1.voted.map((id) => controlLabel(duelControl(id)))).toEqual(["Bullet 1+1", "Blitz 3+2", "Blitz 5+3", "Rapid 7+2", "Rapid 10+0"]);
    expect(DUEL_ZONES).toEqual(["bullet", "blitz", "rapid"]);
    expect(DUEL_ZONES.map((z) => controlLabel(zoneControl(z)))).toEqual(["Bullet 1+1", "Blitz 5+3", "Rapid 10+0"]);
  });

  it("every pair of picks: the same, that; neighbors, the one between; Bullet against Rapid, Blitz", () => {
    const want: Record<string, string> = {
      "bullet,bullet": "Bullet 1+1",
      "bullet,blitz": "Blitz 3+2",
      "bullet,rapid": "Blitz 5+3",
      "blitz,bullet": "Blitz 3+2",
      "blitz,blitz": "Blitz 5+3",
      "blitz,rapid": "Rapid 7+2",
      "rapid,bullet": "Blitz 5+3",
      "rapid,blitz": "Rapid 7+2",
      "rapid,rapid": "Rapid 10+0",
    };
    for (const w of DUEL_ZONES) for (const b of DUEL_ZONES) expect(controlLabel(votedControl(w, b)), `${w} v ${b}`).toBe(want[`${w},${b}`]);
  });

  it("a missing pick has no say: the other's counts; neither: Blitz", () => {
    for (const z of DUEL_ZONES) {
      expect(votedControl(z, null).id).toBe(zoneControl(z).id);
      expect(votedControl(null, z).id).toBe(zoneControl(z).id);
      expect(votedControl(undefined, z).id).toBe(zoneControl(z).id);
    }
    expect(votedControl(null, null).id).toBe("blitz-rapid");
    // (Anything that isn't a zone is no pick.)
    expect(votedControl("fast" as DuelZone, "rapid").id).toBe("rapid-10-0");
  });

  it("an id stored with a game means the same clock for good (history, PGN, fair play's clocks), the default for one it doesn't know", () => {
    // (Never change a line here: a new time gets a new id.)
    const stored = { bullet: "Bullet 1+1", "bullet-blitz": "Bullet 2+1", blitz: "Blitz 3+2", "blitz-rapid": "Blitz 5+3", "rapid-7-2": "Rapid 7+2", "rapid-10-0": "Rapid 10+0", rapid: "Rapid 10+5" };
    for (const [id, label] of Object.entries(stored)) expect(controlLabel(duelControl(id)), id).toBe(label);
    expect(RANKED_1V1.controls.map((c) => c.id).sort()).toEqual(Object.keys(stored).sort());
    // (The Weekly Cup's stays 3+2: Eric, Dec 3.)
    expect(controlLabel(duelControl(WEEKLY_CUP.control))).toBe("Blitz 3+2");
    expect(duelControl("nope").id).toBe("blitz-rapid");
    expect(duelControl(null).id).toBe("blitz-rapid");
  });
});

describe("the hidden rating (Glicko-1)", () => {
  it("equal players: a win moves both by the same amount, more with a big deviation", () => {
    const a = { rating: 1500, rd: 350 };
    const b = { rating: 1500, rd: 350 };
    expect(expectedScore(a, b)).toBeCloseTo(0.5, 9);
    const won = glickoUpdate(a, b, 1);
    const lost = glickoUpdate(b, a, 0);
    expect(won.rating - 1500).toBeCloseTo(1500 - lost.rating, 9);
    expect(won.rating - 1500).toBeGreaterThan(150);
    expect(won.rd).toBeLessThan(350);
    // A settled player moves little.
    const settled = glickoUpdate({ rating: 1500, rd: 60 }, { rating: 1500, rd: 60 }, 1);
    expect(settled.rating - 1500).toBeGreaterThan(5);
    expect(settled.rating - 1500).toBeLessThan(12);
    expect(settled.rd).toBe(RANKED_1V1.rating.minRd);
  });

  it("Glickman's worked example (1500/200 against 1400/30): the expected score and the right direction", () => {
    const me = { rating: 1500, rd: 200 };
    expect(expectedScore(me, { rating: 1400, rd: 30 })).toBeCloseTo(0.639, 3);
    expect(glickoUpdate(me, { rating: 1400, rd: 30 }, 1).rating).toBeGreaterThan(1500);
    expect(glickoUpdate(me, { rating: 1400, rd: 30 }, 0.5).rating).toBeLessThan(1500);
  });

  it("the deviation grows back with idle days, never past the start", () => {
    expect(rdAfterIdle(60, 0)).toBe(60);
    expect(rdAfterIdle(60, 30)).toBeCloseTo(Math.sqrt(60 * 60 + 18 * 18 * 30), 9);
    expect(rdAfterIdle(60, 10_000)).toBe(350);
  });

  it("a new player's seed: their account's rating, clamped, or 1500", () => {
    expect(seedRating(null)).toBe(1500);
    expect(seedRating(Number.NaN)).toBe(1500);
    expect(seedRating(1712.4)).toBe(1712);
    expect(seedRating(400)).toBe(800);
    expect(seedRating(3100)).toBe(2400);
  });
});

describe("the ladder", () => {
  it("the Ranks pop-up's list: every rank lowest first, each starting where rankView places it, then the top tiers", () => {
    const steps = rankSteps();
    expect(steps.length).toBe(RANKED_1V1.tiers.length * RANKED_1V1.divisions + RANKED_1V1.topTiers.length);
    expect(steps.slice(0, 2).map((r) => `${r.title} ${r.from}`)).toEqual(["Wood V 0", "Wood IV 80"]);
    expect(steps.slice(-3).map((r) => `${r.title} ${r.from} ${r.top}`)).toEqual(["Radiant I 2720 null", "Pearlescent 2800 500", "Transcendent 2800 100"]);
    for (const r of steps.filter((x) => x.top === null)) expect(rankView({ games: 9, ladder: r.from }).emblem).toBe(r.emblem);
    // (Eric, Nov 27: a rough Elo by each rank: the ladder's rating at its start and the next one's, to the nearest 10; the ranges meet.)
    expect(steps[0]!.elo).toEqual({ from: 800, to: 850 });
    expect(steps.find((r) => r.title === "Gold III")!.elo).toEqual({ from: 1350, to: 1390 });
    expect(steps.find((r) => r.title === "Radiant I")!.elo.to).toBe(2400);
    expect(steps.filter((r) => r.top !== null).map((r) => r.elo)).toEqual([{ from: 2400, to: null }, { from: 2400, to: null }]);
    const divs = steps.filter((r) => r.top === null);
    for (let i = 1; i < divs.length; i++) expect(divs[i]!.elo.from).toBe(divs[i - 1]!.elo.to);
  });
  it("a division in Roman numerals, as the pill shows it (Eric, Nov 25): V to I; a top tier has none", () => {
    expect([1, 2, 3, 4, 5].map(romanDivision)).toEqual(["I", "II", "III", "IV", "V"]);
    expect(divisionTitle({ tier: "Gold", division: 3 })).toBe("Gold III");
    expect(divisionTitle({ tier: "Transcendent", division: null })).toBe("Transcendent");
  });
  it("tiers with divisions 5 → 1 of 80 RP (Wood 5 the lowest), at every edge", () => {
    const at = (ladder: number) => {
      const v = rankView({ games: 9, ladder });
      return [v.tier, v.division, v.points, v.label, v.emblem];
    };
    expect(at(0)).toEqual(["Wood", 5, 0, "Wood V – 0", "wood-d5"]);
    expect(at(79)).toEqual(["Wood", 5, 79, "Wood V – 79", "wood-d5"]);
    expect(at(80)).toEqual(["Wood", 4, 0, "Wood IV – 0", "wood-d4"]);
    expect(at(399)).toEqual(["Wood", 1, 79, "Wood I – 79", "wood-d1"]);
    expect(at(400)).toEqual(["Silver", 5, 0, "Silver V – 0", "silver-d5"]);
    expect(at(1245)).toEqual(["Paragon", 5, 45, "Paragon V – 45", "paragon-d5"]);
    expect(at(2399)).toEqual(["Sublime", 1, 79, "Sublime I – 79", "sublime-d1"]);
    expect(at(2400)).toEqual(["Radiant", 5, 0, "Radiant V – 0", "radiant-d5"]);
    expect(at(2799)).toEqual(["Radiant", 1, 79, "Radiant I – 79", "radiant-d1"]);
    // (No place known: the top tiers need one. Radiant 1, the RP counting on past 79.)
    expect(at(2800)).toEqual(["Radiant", 1, 80, "Radiant I – 80", "radiant-d1"]);
    expect(divisionsEnd()).toBe(2800);
    expect(RANKED_1V1.topFloor).toBe(divisionsEnd());
    const tiers = new Set<string>();
    for (let l = 0; l < 2800; l += 80) tiers.add(rankView({ games: 9, ladder: l }).tier);
    expect([...tiers]).toEqual(["Wood", "Silver", "Gold", "Paragon", "Illustrious", "Sublime", "Radiant"]);
    // Every division of every tier, in order, each 80 RP wide.
    for (let l = 0; l < 2800; l++) {
      const v = rankView({ games: 9, ladder: l });
      expect(v.division).toBe(5 - (Math.floor(l / 80) % 5));
      expect(v.points).toBe(l % 80);
    }
  });

  it("the top tiers: from 2800 ladder points, Pearlescent in the top 500, Transcendent in the top 100", () => {
    const top = (ladder: number, place: number | null) => rankView({ games: 9, ladder, place }).label;
    // The floor: below 2800 no place counts.
    expect(top(2799, 1)).toBe("Radiant I – 79");
    expect(top(2800, 1)).toBe("Transcendent – 0");
    expect(top(3120, 100)).toBe("Transcendent – 320");
    expect(top(3120, 101)).toBe("Pearlescent – 320");
    expect(top(2900, 500)).toBe("Pearlescent – 100");
    // Outside the top 500: Radiant 1, the RP counting on past 80.
    expect(top(2815, 501)).toBe("Radiant I – 95");
    expect(top(4000, 501)).toBe("Radiant I – 1280");
    expect(top(2815, null)).toBe("Radiant I – 95");
    const t = rankView({ games: 9, ladder: 3000, place: 7 });
    expect([t.tier, t.division, t.points, t.emblem, t.color]).toEqual(["Transcendent", null, 200, "transcendent", RANKED_1V1.topTiers[1]!.color]);
    expect(rankView({ games: 9, ladder: 3000, place: 300 }).emblem).toBe("pearlescent");
    expect(mayBeTop(2799)).toBe(false);
    expect(mayBeTop(2800)).toBe(true);
    expect(mayBeTop(null)).toBe(false);
    // (Placements never show a top tier, whatever the place.)
    expect(rankView({ games: 3, ladder: 3000, place: 1 }).label).toBe("Placement 3/5");
  });

  it("stored data keeps its meaning: every ladder from 0 to 4000 stands for the same hidden rating as before Oct 28", () => {
    // Before Oct 28 (Iron 4 … Diamond 1 of 100 RP, then Master): 800 at 0, +1600/2800 a point; placed at most 2400; each
    // tier 400 points wide. Written out here, not read from settings, so a settings change can't move it unseen.
    const before = (ladder: number) => 800 + ladder * (1600 / 2800);
    for (let l = 0; l <= 4000; l++) {
      expect(ladderRating(l)).toBe(before(l));
      // The same 400-point band per tier: Iron's is Wood's, Bronze's Silver's … Diamond's Radiant's.
      if (l < 2800) expect(RANKED_1V1.tiers.findIndex((t) => t.name === rankView({ games: 9, ladder: l }).tier)).toBe(Math.floor(l / 400));
    }
    for (let r = 0; r <= 4000; r += 0.5) expect(placeLadder(r)).toBe(Math.max(0, Math.min(2400, Math.floor((r - 800) / (1600 / 2800)))));
    expect([RANKED_1V1.baseRating, RANKED_1V1.ratingPerPoint, RANKED_1V1.placements.maxLadder, RANKED_1V1.points.perGame]).toEqual([800, 1600 / 2800, 2400, 20]);
    expect(RANKED_1V1.tiers.length * RANKED_1V1.divisions * RANKED_1V1.pointsPerDivision).toBe(7 * 4 * 100);
  });

  it("every tier's pill reads at 4.5:1 or better on both themes (styles.css, .dv-rank)", () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v * t + b[i]! * (1 - t));
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const contrast = (a: number[], b: number[]) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    for (const t of [...RANKED_1V1.tiers, ...RANKED_1V1.topTiers]) {
      const c = rgb(t.color);
      // As RATING_RANKS: dark, the color on a 20% tint of the panel (#1b1e25); light, the color darkened (55% with black) on a 20% tint of white.
      expect(contrast(c, mix(c, rgb("#1b1e25"), 0.2)), `${t.name} dark`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(mix(c, [0, 0, 0], 0.55), mix(c, [255, 255, 255], 0.2)), `${t.name} light`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("placements: Placement N/5 until the fifth game, whatever the ladder", () => {
    expect(rankView(null).label).toBe("Placement 0/5");
    expect(rankView(null).emblem).toBeNull();
    expect(rankView({ games: 2, ladder: null }).label).toBe("Placement 2/5");
    expect(rankView({ games: 4, ladder: null }).placement).toEqual({ played: 4, of: 5 });
    expect(rankView({ games: 5, ladder: null }).label).toBe("Placement 5/5");
  });

  it("the ladder and the hidden rating: Wood 5 is 800, the top tiers' floor 2400; placing caps at Radiant 5", () => {
    expect(ladderRating(0)).toBe(800);
    expect(ladderRating(2800)).toBeCloseTo(2400, 9);
    expect(placeLadder(1500)).toBe(1225);
    expect(rankView({ games: 5, ladder: placeLadder(1500) }).label).toBe("Paragon V – 25");
    expect(placeLadder(500)).toBe(0);
    expect(placeLadder(2390)).toBe(2400);
    expect(rankView({ games: 5, ladder: placeLadder(3000) }).label).toBe("Radiant V – 0");
  });

  it("rank points: ±20 between equals at par; more when the hidden rating is above the rank (within ±10)", () => {
    const par = ladderRating(1200);
    expect(pointsFor(1, 0.5, par, 1200)).toBe(20);
    expect(pointsFor(0, 0.5, par, 1200)).toBe(-20);
    expect(pointsFor(0.5, 0.5, par, 1200)).toBe(0);
    expect(pointsFor(1, 0.5, par + 100, 1200)).toBe(25);
    expect(pointsFor(0, 0.5, par + 100, 1200)).toBe(-15);
    expect(pointsFor(0.5, 0.5, par + 100, 1200)).toBe(3);
    expect(pointsFor(1, 0.5, par + 1000, 1200)).toBe(30);
    expect(pointsFor(0, 0.5, par + 1000, 1200)).toBe(-10);
    expect(pointsFor(1, 0.5, par - 1000, 1200)).toBe(10);
    expect(pointsFor(0, 0.5, par - 1000, 1200)).toBe(-30);
    expect(pointsFor(0.5, 0.5, par - 1000, 1200)).toBe(-5);
  });

  it("rank points follow the expected result: beating someone stronger pays more, someone weaker less; a win never takes points", () => {
    const par = ladderRating(1200);
    expect(pointsFor(1, 0.25, par, 1200)).toBe(30);
    expect(pointsFor(0, 0.25, par, 1200)).toBe(-10);
    expect(pointsFor(1, 0.75, par, 1200)).toBe(10);
    expect(pointsFor(0, 0.75, par, 1200)).toBe(-30);
    expect(pointsFor(0.5, 0.25, par, 1200)).toBe(10);
    // Far above your play, beating someone far weaker: nothing (never a loss of points); losing to them: plenty.
    expect(pointsFor(1, 0.97, par - 1000, 1200)).toBe(0);
    expect(pointsFor(0, 0.97, par - 1000, 1200)).toBe(-49);
    // Far below your play, losing to someone far stronger: nothing taken.
    expect(pointsFor(0, 0.03, par + 1000, 1200)).toBe(0);
  });

  it("a rank can't be farmed by beating far weaker players: it stops where the hidden rating says", () => {
    // Beating the same far weaker player again and again: the ladder climbs only until it's level with the hidden
    // rating (which barely moves for such wins), then stays.
    let me = settled(1200);
    const weak = settled(400);
    for (let i = 0; i < 300; i++) me = rankedGame(me, weak, 1, DAY + i * 60_000).next;
    expect(ladderRating(me.ladder!)).toBeLessThan(me.rating + 50);
    expect(me.ladder!).toBeLessThan(1700);
  });
});

/** A record after its placements, at a ladder place, with its hidden rating at that place. */
const settled = (ladder: number, over: Partial<RankedRecord> = {}): RankedRecord => ({
  rating: ladderRating(ladder),
  rd: 60,
  games: 40,
  wins: 20,
  losses: 20,
  draws: 0,
  ladder,
  lastAt: 0,
  ...over,
});

describe("a rated game", () => {
  it("five placements, then placed by the hidden rating", () => {
    let me = newRankedRecord(null);
    const opp = newRankedRecord(null);
    const labels: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = rankedGame(me, opp, 1, 1000 + i);
      expect(r.change.points).toBeNull();
      expect(r.change.placed).toBe(i === 4);
      me = r.next;
      labels.push(r.change.after.label);
    }
    expect(labels.slice(0, 4)).toEqual(["Placement 1/5", "Placement 2/5", "Placement 3/5", "Placement 4/5"]);
    expect(me.ladder).toBe(placeLadder(me.rating));
    expect(me.rating).toBeGreaterThan(1700);
    expect(labels[4]).toBe(rankView(me).label);
    expect(me).toMatchObject({ games: 5, wins: 5, losses: 0, draws: 0, lastAt: 1004 });
    // The sixth game moves rank points.
    const sixth = rankedGame(me, opp, 0, 2000);
    expect(sixth.change.points).toBeLessThan(0);
    expect(sixth.next.ladder).toBe(me.ladder! + sixth.change.points!);
  });

  it("promotion and demotion are the 80s crossed, the excess carried", () => {
    const up = rankedGame(settled(1270), settled(1270), 1, DAY);
    expect(up.change.before.label).toBe("Paragon V – 70");
    expect(up.change.after.label).toBe(`Paragon IV – ${70 + up.change.points! - 80}`);
    expect(up.change.after.emblem).toBe("paragon-d4");
    const down = rankedGame(settled(1205), settled(1205), 0, DAY);
    expect(down.change.after.tier).toBe("Gold");
    expect(down.change.after.division).toBe(1);
    expect(down.next.ladder).toBe(1205 + down.change.points!);
    // Past the divisions' end (no place known in core: the server adds it) and back.
    const past = rankedGame(settled(2795), settled(2795), 1, DAY).change.after;
    expect([past.tier, past.division]).toEqual(["Radiant", 1]);
    expect(past.points).toBeGreaterThan(79);
    expect(rankedGame(settled(2805), settled(2805), 0, DAY).change.after.label).toMatch(/^Radiant I – \d+$/);
  });

  it("the floor: never below Wood 5 0, and the points are what the ladder really moved (Rank Protection gives back the stored points: the review of #1143, 3)", () => {
    // (A full loss here is more than 5: the floor takes only the 5 there are.)
    expect(rankedGame(settled(500), settled(500), 0, DAY).change.points).toBeLessThan(-5);
    const r = rankedGame(settled(5), settled(5), 0, DAY);
    expect(r.change.points).toBe(-5);
    expect(r.next.ladder).toBe(0);
    expect(r.change.after.label).toBe("Wood V – 0");
    expect(rankedGame(r.next, settled(0), 0, DAY).next.ladder).toBe(0);
    expect(Object.is(rankedGame(r.next, settled(0), 0, DAY).change.points, 0)).toBe(true);
  });

  it("a draw counts as a game and moves the ladder by the adjustment only", () => {
    const r = rankedGame(settled(1500), settled(1500), 0.5, DAY);
    expect(r.next.draws).toBe(1);
    expect(r.next.games).toBe(41);
    expect(Math.abs(r.change.points!)).toBeLessThanOrEqual(5);
  });

  it("idle days widen the deviation, so the first game back moves the rating more", () => {
    const fresh = rankedGame(settled(1500, { lastAt: 100 * DAY }), settled(1500, { lastAt: 100 * DAY }), 1, 100 * DAY);
    const back = rankedGame(settled(1500, { lastAt: 0 }), settled(1500, { lastAt: 100 * DAY }), 1, 100 * DAY);
    expect(back.next.rating - ladderRating(1500)).toBeGreaterThan(fresh.next.rating - ladderRating(1500) + 5);
  });
});

describe("pairing by the hidden rating", () => {
  it("the range widens with the wait, up to its cap", () => {
    expect(pairRange(0)).toBe(100);
    expect(pairRange(10_000)).toBe(200);
    expect(pairRange(45_000)).toBe(550);
    expect(pairRange(10 * 60_000)).toBe(1000);
  });

  it("an uncertain rating (placements) widens it by the larger deviation, so two new players after one game still meet", () => {
    expect(pairRange(0, 60)).toBe(160);
    expect(pairRange(0, 300)).toBe(400);
    expect(pairRange(10 * 60_000, 350)).toBe(1000);
    // One game apart: the winner up, the loser down, both still uncertain. They meet at once.
    const a = newRankedRecord(null);
    const won = rankedGame(a, a, 1, 0).next;
    const lost = rankedGame(a, a, 0, 0).next;
    const now = 100_000;
    expect(won.rating - lost.rating).toBeGreaterThan(200);
    const e = (id: string, r: typeof won) => ({ id, uid: id, rating: r.rating, rd: r.rd, at: now });
    expect(pairUp([e("w", won), e("l", lost)], now)).toHaveLength(1);
    // Settled players 250 apart still wait for the range to widen.
    expect(pairUp([{ id: "a", uid: "a", rating: 1500, rd: 60, at: now }, { id: "b", uid: "b", rating: 1750, rd: 60, at: now }], now)).toEqual([]);
  });

  it("the longest wait first, with the closest rating in range; never yourself", () => {
    const e = (id: string, uid: string, rating: number, at: number) => ({ id, uid, rating, at });
    const now = 100_000;
    // a and b are 250 apart: too far at once, close enough after 15 s.
    expect(pairUp([e("a", "u1", 1500, now), e("b", "u2", 1750, now)], now)).toEqual([]);
    expect(pairUp([e("a", "u1", 1500, now - 15_000), e("b", "u2", 1750, now)], now).map(([x, y]) => [x.id, y.id])).toEqual([["a", "b"]]);
    // The closest of those in range.
    const four = [e("a", "u1", 1500, now - 30_000), e("b", "u2", 1800, now), e("c", "u3", 1550, now), e("d", "u4", 1820, now)];
    expect(pairUp(four, now).map(([x, y]) => [x.id, y.id])).toEqual([["a", "c"], ["b", "d"]]);
    // The same account twice (two tabs) never plays itself.
    expect(pairUp([e("a", "u1", 1500, now - 60_000), e("b", "u1", 1500, now)], now)).toEqual([]);
    // Nor two accounts on one device (its marker); a device unknown to either side doesn't count as the same.
    const on = (id: string, uid: string, device: string | null) => ({ ...e(id, uid, 1500, now), device });
    expect(pairUp([on("a", "u1", "d1"), on("b", "u2", "d1")], now)).toEqual([]);
    expect(pairUp([on("a", "u1", "d1"), on("b", "u2", "d1"), on("c", "u3", "d2")], now).map(([x, y]) => [x.id, y.id])).toEqual([["a", "c"]]);
    expect(pairUp([on("a", "u1", null), on("b", "u2", null)], now)).toHaveLength(1);
    // An odd one out waits.
    expect(pairUp([e("a", "u1", 1500, now), e("b", "u2", 1500, now), e("c", "u3", 1500, now)], now)).toHaveLength(1);
  });
});

describe("farming between accounts (Dec 3, the ranked audit's issue 3): new accounts pay half, the same pair's daily limit", () => {
  const N = RANKED_1V1.newAccounts;
  const P = RANKED_1V1.pair;
  const me: RankedRecord = { rating: 1600, rd: 60, games: 40, wins: 20, losses: 20, draws: 0, ladder: 1000, lastAt: 0 };
  const opp = (games: number): RankedRecord => ({ rating: 1600, rd: 60, games, wins: 0, losses: 0, draws: 0, ladder: games >= 5 ? 1000 : null, lastAt: 0 });

  it("an established player's win over a new account gains winShare of its points, rounded down; between new accounts, and a new account's own win, in full", () => {
    expect(gainFromNew(20, { games: N.games }, { games: N.games - 1 })).toBe(Math.floor(20 * N.winShare));
    expect(gainFromNew(19, { games: 40 }, { games: 0 })).toBe(Math.floor(19 * N.winShare));
    expect(gainFromNew(20, { games: 40 }, { games: N.games })).toBe(20);
    expect(gainFromNew(20, { games: 3 }, { games: 0 })).toBe(20);
    expect(gainFromNew(-20, { games: 40 }, { games: 0 })).toBe(-20);
    const full = rankedGame(me, opp(40), 1, 0).change.points!;
    expect(full).toBeGreaterThan(0);
    expect(rankedGame(me, opp(3), 1, 0).change.points).toBe(Math.floor(full * N.winShare));
  });

  it("past gamesPerDay rated games the pair is unranked; a gain stops at pointsPerDay gained from the other, a loss is untouched", () => {
    expect(pairUnranked({ games: P.gamesPerDay - 1, gained: 0 })).toBe(false);
    expect(pairUnranked({ games: P.gamesPerDay, gained: 0 })).toBe(true);
    expect(pairCapped(25, { games: 1, gained: P.pointsPerDay - 10 })).toBe(10);
    expect(pairCapped(25, { games: 2, gained: P.pointsPerDay + 5 })).toBe(0);
    expect(pairCapped(-25, { games: 2, gained: P.pointsPerDay })).toBe(-25);
    const full = rankedGame(me, opp(40), 1, 0).change.points!;
    expect(rankedGame(me, opp(40), 1, 0, RANKED_1V1, { games: 1, gained: P.pointsPerDay - 3 }).change.points).toBe(Math.min(full, 3));
    // (The hidden rating moves as ever: only the ladder's gain is capped.)
    expect(rankedGame(me, opp(40), 1, 0, RANKED_1V1, { games: 1, gained: P.pointsPerDay }).next.rating).toBe(rankedGame(me, opp(40), 1, 0).next.rating);
  });

  it("all new accounts together give an established player at most newAccounts.pointsPerDay in the window (#1195's review, S5); nobody else is capped", () => {
    expect(newCapped(12, { games: 40 }, { games: 0 }, N.pointsPerDay - 5)).toBe(5);
    expect(newCapped(12, { games: 40 }, { games: N.games - 1 }, N.pointsPerDay)).toBe(0);
    expect(newCapped(12, { games: 40 }, { games: N.games }, N.pointsPerDay)).toBe(12);
    expect(newCapped(12, { games: 3 }, { games: 0 }, N.pointsPerDay)).toBe(12);
    expect(newCapped(-12, { games: 40 }, { games: 0 }, N.pointsPerDay)).toBe(-12);
    // (A net, the delta review's M2: what was lost to new accounts makes room again; after a bad run, more than pointsPerDay.)
    expect(newCapped(12, { games: 40 }, { games: 0 }, N.pointsPerDay + 10 - 20)).toBe(10);
    expect(newCapped(N.pointsPerDay + 30, { games: 40 }, { games: 0 }, -20)).toBe(N.pointsPerDay + 20);
    const half = rankedGame(me, opp(3), 1, 0).change.points!;
    expect(half).toBeGreaterThan(2);
    expect(rankedGame(me, opp(3), 1, 0, RANKED_1V1, { games: 0, gained: 0, fromNew: N.pointsPerDay - 2 }).change.points).toBe(2);
    expect(rankedGame(me, opp(3), 1, 0, RANKED_1V1, { games: 0, gained: 0, fromNew: 0 }).change.points).toBe(half);
    // (With the pair's cap too, the smaller one holds.)
    expect(rankedGame(me, opp(3), 1, 0, RANKED_1V1, { games: 1, gained: P.pointsPerDay - 1, fromNew: 0 }).change.points).toBe(1);
  });
});

describe("Rank Protection's new accounts (Eric, Dec 2; RANKED_1V1.newAccounts)", () => {
  const N = RANKED_1V1.newAccounts;
  it("an established player's loss to an account with fewer than `games` rated games costs `lossShare` of its rank points; a new account's own loss costs in full; a gain never changes", () => {
    const est = { games: N.games };
    expect(isNewAccount(N.games - 1)).toBe(true);
    expect(isNewAccount(N.games)).toBe(false);
    expect(lossToNew(-20, est, { games: N.games - 1 })).toBe(-Math.floor(20 * N.lossShare));
    expect(lossToNew(-15, est, { games: 0 })).toBe(-Math.floor(15 * N.lossShare));
    expect(Object.is(lossToNew(-1, est, { games: 0 }), 0)).toBe(true);
    expect(lossToNew(-20, est, { games: N.games })).toBe(-20);
    expect(lossToNew(18, est, { games: 0 })).toBe(18);
    // (The review of #1143, 5: two new accounts meet first, so half losses between them would lift new accounts as a whole.)
    expect(lossToNew(-20, { games: N.games - 1 }, { games: 0 })).toBe(-20);
    expect(lossToNew(-20, { games: 5 }, { games: 3 })).toBe(-20);
    // Through a game: the same loss against a new account and an established one of the same rating.
    const me: RankedRecord = { rating: 1600, rd: 60, games: 40, wins: 20, losses: 20, draws: 0, ladder: 1000, lastAt: 0 };
    const opp = (games: number): RankedRecord => ({ rating: 1600, rd: 60, games, wins: 0, losses: 0, draws: 0, ladder: games >= 5 ? 1000 : null, lastAt: 0 });
    const full = rankedGame(me, opp(40), 0, 0).change.points!;
    const fresh = rankedGame(me, opp(3), 0, 0).change.points!;
    expect(full).toBeLessThan(0);
    expect(fresh).toBe(-Math.floor(-full * N.lossShare));
    // (The hidden rating moves as Glicko says, the opponent's deviation weighing it: not this rule's.)
    expect(rankedGame(me, opp(3), 0, 0).next.rating).toBe(rankedGame(me, opp(40), 0, 0).next.rating);
    // A placed new account (7 games) losing to another new account: the full loss, as against anyone.
    const newbie: RankedRecord = { ...me, games: 7 };
    expect(rankedGame(newbie, opp(3), 0, 0).change.points).toBe(rankedGame(newbie, opp(40), 0, 0).change.points);
  });

  it("a placement loss gives back 2 × placementLoss × the loser's expected score, never more than placementLoss (a favored loser)", () => {
    const L = RANK_PROTECTION.placementLoss;
    expect(placementBack(0.5)).toBe(L);
    expect(placementBack(0.17)).toBe(Math.round(2 * L * 0.17));
    expect(placementBack(0.01)).toBe(Math.round(2 * L * 0.01));
    for (const e of [0.51, 0.75, 0.97, 1]) expect(placementBack(e)).toBe(L);
  });

  it("new pairs with new across a wider gap; an established player meets a new one only when neither has their own kind in range, after crossAfterMs", () => {
    const now = 1_000_000;
    const e = (id: string, rating: number, games: number | undefined, waited = 0) => ({ id, uid: id, rating, rd: 60, at: now - waited, games });
    const ids = (p: [{ id: string }, { id: string }][]) => p.map(([x, y]) => [x.id, y.id]);
    // A new account (5 games) 120 points from an established player and 400 from another new account: the new one, at once.
    expect(ids(pairUp([e("n1", 1500, 5, 1000), e("est", 1620, 40), e("n2", 1900, 6)], now))).toEqual([["n1", "n2"]]);
    // Two new accounts beyond even the wider range wait; an established player in range waits too, until crossAfterMs.
    expect(pairUp([e("n1", 1500, 5), e("est", 1550, 40)], now)).toEqual([]);
    expect(pairUp([e("n1", 1500, 5, N.crossAfterMs - 1), e("est", 1550, 40)], now)).toEqual([]);
    expect(ids(pairUp([e("n1", 1500, 5, N.crossAfterMs), e("est", 1550, 40)], now))).toEqual([["n1", "est"]]);
    // After the wait, still not one who has their own kind in range: the established player meets the established one.
    expect(ids(pairUp([e("n1", 1500, 5, N.crossAfterMs), e("est", 1550, 40), e("est2", 1560, 40)], now))).toEqual([["est", "est2"]]);
    // Tickets with no games (from before Dec 2) pair as established players, as before.
    expect(ids(pairUp([e("a", 1500, undefined), e("b", 1550, undefined)], now))).toEqual([["a", "b"]]);
    // `anyKind` (the server's: a resident for a pooled player): after crossAfterMs, whatever else "est" could do; never before.
    const anyKind = (a: { id: string }, b: { id: string }) => a.id === "n1" && b.id === "est";
    expect(ids(pairUp([e("n1", 1500, 5, N.crossAfterMs - 1), e("est", 1550, 40), e("est2", 1560, 40)], now, undefined, undefined, anyKind))).toEqual([["est", "est2"]]);
    expect(ids(pairUp([e("n1", 1500, 5, N.crossAfterMs), e("est", 1550, 40), e("est2", 1560, 40)], now, undefined, undefined, anyKind))).toEqual([["n1", "est"]]);
  });
});

describe("colors: who gets White as a pair is seated (Eric, Nov 25)", () => {
  /** A player's colors in their last games, newest first ("wb": White last time, Black the time before). */
  const h = (s: string) => [...s] as SeatColor[];
  const heads = () => true;
  const tails = () => false;
  const noCoin = () => {
    throw new Error("decided without the coin");
  };

  it("whoever had Black more over their last 10 gets White, whichever of the two is first", () => {
    expect(firstGetsWhite(h("bwb"), h("wbw"), noCoin)).toBe(true);
    expect(firstGetsWhite(h("wbw"), h("bwb"), noCoin)).toBe(false);
    // A new player (no games) against one who has had White more: the new player gets White; against Black more, Black.
    expect(firstGetsWhite([], h("wbw"), noCoin)).toBe(true);
    expect(firstGetsWhite([], h("bwb"), noCoin)).toBe(false);
    // Only the last 10 count: Ann's six older Blacks don't, so it's even, and Bob had Black last.
    expect(firstGetsWhite(h("wb".repeat(5) + "bbbbbb"), h("bw".repeat(5)), noCoin)).toBe(false);
  });

  it("a tie: the one who had Black in their last game; still tied, a coin flip", () => {
    expect(firstGetsWhite(h("wb"), h("bw"), noCoin)).toBe(false);
    expect(firstGetsWhite(h("bw"), h("wb"), noCoin)).toBe(true);
    expect(firstGetsWhite(h("bw"), h("bw"), heads)).toBe(true);
    expect(firstGetsWhite(h("bw"), h("bw"), tails)).toBe(false);
    expect(firstGetsWhite([], [], heads)).toBe(true);
    expect(firstGetsWhite([], [], tails)).toBe(false);
  });

  it("never a third game in a row on one color when the other player can take it, even against the balance", () => {
    // Ann had White in her last two but Black far more before; Bob is even. The balance alone would give Ann a third White.
    expect(firstGetsWhite(h("wwbbbbbbbb"), h("bwbwbwbwbw"), noCoin)).toBe(false);
    // Bob had Black in his last two: White, though Ann has had Black more.
    expect(firstGetsWhite(h("bwbbbbbbbb"), h("bbwwwwwwww"), noCoin)).toBe(false);
    // One due White, the other due Black: both get theirs.
    expect(firstGetsWhite(h("ww"), h("bb"), noCoin)).toBe(false);
    expect(firstGetsWhite(h("bb"), h("ww"), noCoin)).toBe(true);
    // Two in a row is fine: Ann had White once, then Black more: White again.
    expect(firstGetsWhite(h("wbb"), h("bww"), noCoin)).toBe(true);
  });

  it("both in the same bind (one of them has to play a third in a row): the longer run switches, then the balance, the last game, the coin", () => {
    // Ann's third White in a row couldn't be helped last time: she gets Black now, though the balance alone says White (a fourth).
    expect(firstGetsWhite(h("wwwbbbbbbb"), h("wwbwbw"), noCoin)).toBe(false);
    expect(firstGetsWhite(h("bbwbwb"), h("bbbwwwwwww"), noCoin)).toBe(false);
    // The same run: the balance.
    expect(firstGetsWhite(h("wwbbb"), h("wwb"), noCoin)).toBe(true);
    expect(firstGetsWhite(h("bbw"), h("bbwww"), noCoin)).toBe(true);
    expect(firstGetsWhite(h("ww"), h("ww"), heads)).toBe(true);
    expect(firstGetsWhite(h("ww"), h("ww"), tails)).toBe(false);
  });

  it("the numbers come from the settings", () => {
    const S = { ...RANKED_1V1, colors: { recentGames: 16, maxInRow: 3 } };
    // Three in a row allowed: Ann's balance gives her a third White; never a fourth.
    expect(firstGetsWhite(h("wwbbbbbbbb"), h("bwbwbwbwbw"), noCoin, S)).toBe(true);
    expect(firstGetsWhite(h("wwwbbbbbbbbb"), h("bwbwbwbwbw"), noCoin, S)).toBe(false);
    // The last 16: Ann's older Blacks count now.
    expect(firstGetsWhite(h("wb".repeat(5) + "bbbbbb"), h("bw".repeat(5)), noCoin, S)).toBe(true);
    // How many games the server reads: enough for both rules.
    expect(colorHistoryGames()).toBe(RANKED_1V1.colors.recentGames);
    expect(colorHistoryGames({ ...RANKED_1V1, colors: { recentGames: 1, maxInRow: 2 } })).toBe(2);
  });

  it("played out: the same two players alternate; in a pool paired at random, colors stay even and runs short", () => {
    const rng = mulberry32(25);
    const coin = () => rng() < 0.5;
    // Two players, again and again: White and Black in turn.
    const two: SeatColor[][] = [[], []];
    for (let g = 0; g < 8; g++) {
      const aWhite = firstGetsWhite(two[0]!.slice(0, 10), two[1]!.slice(0, 10), coin);
      two[0]!.unshift(aWhite ? "w" : "b");
      two[1]!.unshift(aWhite ? "b" : "w");
    }
    expect(two[0]!.join("")).toMatch(/^(wb){4}$|^(bw){4}$/);
    // Twelve players, 300 rounds of random pairs.
    const all: SeatColor[][] = Array.from({ length: 12 }, () => []);
    for (let round = 0; round < 300; round++) {
      const order = [...all.keys()].sort(() => rng() - 0.5);
      for (let i = 0; i < order.length; i += 2) {
        const [a, b] = [all[order[i]!]!, all[order[i + 1]!]!];
        const aWhite = firstGetsWhite(a.slice(0, 10), b.slice(0, 10), coin);
        a.unshift(aWhite ? "w" : "b");
        b.unshift(aWhite ? "b" : "w");
      }
    }
    // (Measured over 40 seeds, Nov 25: in any 10 games in a row, Whites and Blacks at most 4 apart, the longest run 3; a coin flip's: 10 and 16.)
    for (const p of all) {
      for (let i = 0; i + 10 <= p.length; i++) {
        const whites = p.slice(i, i + 10).filter((c) => c === "w").length;
        expect(Math.abs(2 * whites - 10), `games ${i}-${i + 9}`).toBeLessThanOrEqual(4);
      }
      // A third in a row only when both were in the same bind; never a fourth.
      expect(p.join("")).not.toMatch(/wwww|bbbb/);
    }
  });
});
