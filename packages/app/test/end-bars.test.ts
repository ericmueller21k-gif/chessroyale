import { beforeAll, describe, expect, it } from "vitest";
import { loadAllWords } from "../src/i18n/index.ts";
import { RANKED_1V1, XP, divisionTitle, rankView, type RankChange, type RankView } from "@chessroyale/core";
import { endShown, rpStretches, shownAt, startShown, stillStretches, xpStretches, type Stretch } from "../src/end-bars.ts";

beforeAll(() => loadAllWords());

/**
 * The end page's bars (end-bars.ts; the Dec 17 ranked playtest's F03, F07 and F13): a gain landing exactly on a level's, a division's or a
 * tier's end crosses it; a division lost shows the lower division at its top at once; a game into or out of a top tier counts its points.
 */

const per = RANKED_1V1.pointsPerDivision;
const floor = RANKED_1V1.topFloor;
/** A placed rank at a ladder (and its place among the top ladders, for a top tier). */
const rank = (ladder: number, place?: number): RankView => rankView({ games: 40, ladder, place });
const change = (from: RankView, points: number, place?: number): RankChange => ({ before: from, after: rank(from.ladder! + points, place), points, placed: false });
/** A stretch as the tests read it: where it runs, its row's name and what happens at its end. */
const plain = (s: readonly Stretch[]) => s.map((x) => ({ from: x.from, to: x.to, label: x.frame.label, then: x.then }));

describe("XP", () => {
  it("a gain inside a level is one stretch", () => {
    const s = xpStretches(100, 50);
    expect(plain(s)).toEqual([{ from: 100, to: 150, label: "Level 1", then: null }]);
    expect(endShown(s)).toMatchObject({ label: "Level 1", now: 150, of: XP.perLevel });
  });

  it("landing exactly on a level's end reaches the next level at 0, never 500 / 500 (F03: 450 + 50)", () => {
    const s = xpStretches(450, 50);
    expect(plain(s)).toEqual([
      { from: 450, to: 500, label: "Level 1", then: "up" },
      { from: 500, to: 500, label: "Level 2", then: null },
    ]);
    // (The bar full as the level is crossed, then the next level empty.)
    expect(shownAt(s[0]!, 500)).toMatchObject({ now: 500, share: 1 });
    expect(endShown(s)).toEqual({ label: "Level 2", emblem: null, now: 0, share: 0, of: XP.perLevel });
  });

  it("a level crossed with XP left over goes on in the next level", () => {
    expect(plain(xpStretches(480, 50))).toEqual([
      { from: 480, to: 500, label: "Level 1", then: "up" },
      { from: 500, to: 530, label: "Level 2", then: null },
    ]);
    expect(endShown(xpStretches(480, 1030))).toMatchObject({ label: "Level 4", now: 10 });
  });

  it("no XP: one still stretch where you are", () => {
    expect(plain(xpStretches(700, 0))).toEqual([{ from: 700, to: 700, label: "Level 2", then: null }]);
  });
});

describe("RP", () => {
  it("landing exactly on a division's end crosses it (F03: Silver IV 59 + 21 is Silver III 0)", () => {
    const from = rank(539);
    expect(from.label).toBe("Silver IV – 59");
    const s = rpStretches(change(from, 21))!;
    expect(plain(s)).toEqual([
      { from: 539, to: 560, label: "Silver IV", then: "up" },
      { from: 560, to: 560, label: "Silver III", then: null },
    ]);
    expect(shownAt(s[0]!, 560)).toMatchObject({ now: 80, share: 1, of: per });
    expect(endShown(s)).toEqual({ label: "Silver III", emblem: "silver-d3", now: 0, share: 0, of: per });
  });

  it("landing exactly on a tier's end is a new tier: the rank-up (F03: Gold I 59 + 21 is Paragon V 0)", () => {
    const s = rpStretches(change(rank(1179), 21))!;
    expect(plain(s)).toEqual([
      { from: 1179, to: 1200, label: "Gold I", then: "tier" },
      { from: 1200, to: 1200, label: "Paragon V", then: null },
    ]);
    expect([s[0]!.frame.view!.emblem, s[1]!.frame.view!.emblem]).toEqual(["gold-d1", "paragon-d5"]);
    expect(endShown(s)).toMatchObject({ label: "Paragon V", now: 0, share: 0 });
  });

  it("a division lost shows the lower division at its top at once, then counts down (F13: Gold II 10 − 26 is Gold III 64)", () => {
    const s = rpStretches(change(rank(1050), -26))!;
    expect(plain(s)).toEqual([
      { from: 1050, to: 1040, label: "Gold II", then: "down" },
      { from: 1039, to: 1024, label: "Gold III", then: null },
    ]);
    // (Never "Gold III 0 / 80": the lower division's first number is its 79.)
    expect(startShown(s.slice(1))).toEqual({ label: "Gold III", emblem: "gold-d3", now: 79, share: 79 / per, of: per });
    expect(endShown(s)).toMatchObject({ label: "Gold III", now: 64 });
  });

  it("a loss to exactly 0 stays in the division; the floor stays at Wood V 0", () => {
    expect(plain(rpStretches(change(rank(1050), -10))!)).toEqual([{ from: 1050, to: 1040, label: "Gold II", then: null }]);
    expect(endShown(rpStretches(change(rank(3), -3))!)).toMatchObject({ label: "Wood V", now: 0 });
  });

  it("into a top tier: Radiant I fills, the rank-up, then the tier's points with the bar full and no / 80 (F07: Radiant I 70 + 20)", () => {
    const s = rpStretches(change(rank(floor - 10), 20, 50))!;
    expect(plain(s)).toEqual([
      { from: floor - 10, to: floor, label: "Radiant I", then: "tier" },
      { from: floor, to: floor + 10, label: "Transcendent", then: null },
    ]);
    expect(startShown(s)).toMatchObject({ label: "Radiant I", now: 70, of: per });
    expect(startShown(s.slice(1))).toMatchObject({ label: "Transcendent", now: 0, share: 1, of: null });
    expect(endShown(s)).toEqual({ label: "Transcendent", emblem: "transcendent", now: 10, share: 1, of: null });
    expect(s[1]!.frame.view!.emblem).toBe("transcendent");
  });

  it("past the floor outside the top places stays Radiant I, counting on past 80 with its bar full", () => {
    const s = rpStretches(change(rank(floor - 10), 20))!;
    expect(plain(s)).toEqual([{ from: floor - 10, to: floor + 10, label: "Radiant I", then: null }]);
    expect(endShown(s)).toMatchObject({ label: "Radiant I", now: 90, share: 1, of: null });
  });

  it("out of a top tier: its points down to 0, then Radiant I at its top, counting down (F07: Transcendent 6 − 21)", () => {
    const from = rank(floor + 6, 50);
    expect(from.label).toBe("Transcendent – 6");
    const s = rpStretches(change(from, -21))!;
    expect(plain(s)).toEqual([
      { from: floor + 6, to: floor, label: "Transcendent", then: "down" },
      { from: floor - 1, to: floor - 15, label: "Radiant I", then: null },
    ]);
    expect(startShown(s)).toMatchObject({ now: 6, share: 1, of: null });
    expect(startShown(s.slice(1))).toMatchObject({ label: "Radiant I", now: 79, of: per });
    expect(endShown(s)).toMatchObject({ label: "Radiant I", now: 65, share: 65 / per, of: per });
  });

  it("inside a top tier the points count with the bar full", () => {
    const s = rpStretches(change(rank(floor + 10, 50), 15, 40))!;
    expect(plain(s)).toEqual([{ from: floor + 10, to: floor + 25, label: "Transcendent", then: null }]);
    expect(endShown(s)).toMatchObject({ now: 25, share: 1, of: null });
  });

  it("a top tier reached by place alone opens the rank-up at the count's end (Pearlescent 20 + 3 is Transcendent 23)", () => {
    const s = rpStretches(change(rank(floor + 20, 300), 3, 90))!;
    expect(plain(s)).toEqual([
      { from: floor + 20, to: floor + 23, label: "Pearlescent", then: "tier" },
      { from: floor + 23, to: floor + 23, label: "Transcendent", then: null },
    ]);
    expect(endShown(s)).toMatchObject({ now: 23 });
  });

  it("placements, the game that places you and a game with no points named have no count", () => {
    const placing = rankView({ games: 2, ladder: null });
    expect(rpStretches({ before: placing, after: rankView({ games: 3, ladder: null }), points: null, placed: false })).toBeNull();
    expect(rpStretches({ before: placing, after: rank(500), points: null, placed: true })).toBeNull();
    expect(rpStretches({ before: rank(500), after: rank(500), points: null, placed: false })).toBeNull();
  });

  it("a still rank: one stretch where it stands; a top tier's bar full with no / 80", () => {
    expect(endShown(stillStretches(rank(1005)))).toMatchObject({ label: "Gold III", now: 45, of: per });
    expect(endShown(stillStretches(rank(floor + 10, 50)))).toMatchObject({ label: "Transcendent", now: 10, share: 1, of: null });
    expect(stillStretches(rankView(null))).toEqual([]);
  });

  it("every count starts where the server's rank before was and ends on its rank after, with no gaps (a sweep)", () => {
    for (let ladder = 0; ladder <= floor + 40; ladder += 7) {
      for (const points of [-50, -41, -23, -10, -1, 1, 9, 21, 23, 40, 50]) {
        if (ladder + points < 0) continue;
        for (const place of [undefined, 50]) {
          const c = { before: rank(ladder, place), after: rank(ladder + points, place), points, placed: false };
          const s = rpStretches(c)!;
          const want = (v: RankView) => ({ label: divisionTitle(v), now: v.points });
          expect(startShown(s), `${c.before.label} ${points}`).toMatchObject(want(c.before));
          expect(endShown(s), `${c.before.label} ${points}`).toMatchObject(want(c.after));
          // (Never "80 / 80" at rest, and a bar never past full.)
          const end = endShown(s);
          expect(end.of === null || end.now < end.of, `${c.after.label}`).toBe(true);
          for (const [i, x] of s.entries()) {
            const next = s[i + 1];
            if (!next) continue;
            expect(next.from, "no gap").toBe(points > 0 ? x.to : x.to - 1);
          }
        }
      }
    }
  });
});
