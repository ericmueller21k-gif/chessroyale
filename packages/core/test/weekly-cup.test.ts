import { describe, expect, it } from "vitest";
import {
  WEEKLY_CUP,
  WEEKLY_CUP_TEXT,
  checkInOpensAt,
  cupId,
  cupStart,
  entryRefusal,
  mulberry32,
  paidPlaces,
  pairRound,
  prizesFor,
  roundStartAt,
  roundsFor,
  signUpOpensAt,
  startBefore,
  startOnOrAfter,
  swissStandings,
  type SwissColor,
  type SwissGame,
  type SwissPlayer,
  type Standing,
} from "../src/index.ts";

const H = 3_600_000;

describe("the Weekly Cup's schedule (Saturdays, 2:00 PM New York time)", () => {
  it("a winter Saturday is 19:00 UTC, a summer one 18:00 UTC (New York's daylight saving)", () => {
    expect(startOnOrAfter(Date.UTC(2026, 11, 3, 2))).toBe(Date.UTC(2026, 11, 5, 19));
    expect(startOnOrAfter(Date.UTC(2027, 6, 1))).toBe(Date.UTC(2027, 6, 3, 18));
  });
  it("the week daylight saving starts (Mar 14, 2027): the Saturday before at 19:00 UTC, the one after at 18:00 UTC", () => {
    expect(startOnOrAfter(Date.UTC(2027, 2, 10))).toBe(Date.UTC(2027, 2, 13, 19));
    expect(startOnOrAfter(Date.UTC(2027, 2, 13, 19, 0, 1))).toBe(Date.UTC(2027, 2, 20, 18));
    expect(startBefore(Date.UTC(2027, 2, 20, 18))).toBe(Date.UTC(2027, 2, 13, 19));
  });
  it("at the start itself it's that start; a moment later, next week's", () => {
    const s = Date.UTC(2026, 11, 5, 19);
    expect(startOnOrAfter(s)).toBe(s);
    expect(startOnOrAfter(s + 1)).toBe(Date.UTC(2026, 11, 12, 19));
  });
  it("an event's id is its New York date, and names its start back", () => {
    const s = Date.UTC(2026, 11, 5, 19);
    expect(cupId(s)).toBe("wc-2026-12-05");
    expect(cupStart("wc-2026-12-05")).toBe(s);
    expect(cupStart("nope")).toBeNull();
  });
  it("sign-up opens hours after last week's start; check-in 15 minutes before", () => {
    const s = Date.UTC(2026, 11, 12, 19);
    expect(signUpOpensAt(s)).toBe(Date.UTC(2026, 11, 5, 19) + WEEKLY_CUP.signUpOpensAfterHours * H);
    expect(checkInOpensAt(s)).toBe(s - 15 * 60_000);
  });
  it("7 rounds, 8 from 129 players, 9 from 257; never more than the field can play without a rematch", () => {
    expect(roundsFor(8)).toBe(7);
    expect(roundsFor(128)).toBe(7);
    expect(roundsFor(129)).toBe(8);
    expect(roundsFor(257)).toBe(9);
    expect(roundsFor(6)).toBe(5);
    expect(roundsFor(5)).toBe(5);
  });
});

const fresh = (n: number): SwissPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, seed: 2000 - i * 10, points: 0, met: [], colors: [], hadBye: false }));

/** A whole event played with seeded results (the stronger seed wins more often, some draws). */
function play(n: number, rounds: number, seed = 1) {
  const rng = mulberry32(seed);
  const players = fresh(n);
  const games: SwissGame[] = [];
  const byes: Record<string, number[]> = {};
  for (let r = 1; r <= rounds; r++) {
    const { pairs, bye } = pairRound(players, rounds - r + 1);
    for (const { white, black } of pairs) {
      const w = players.find((p) => p.id === white)!;
      const b = players.find((p) => p.id === black)!;
      const exp = 1 / (1 + 10 ** ((b.seed - w.seed) / 400));
      const x = rng();
      const result: SwissGame["result"] = x < exp - 0.1 ? "1-0" : x < exp + 0.1 ? "1/2-1/2" : "0-1";
      games.push({ round: r, white, black, result });
      const ws = result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5;
      w.points += ws;
      b.points += 1 - ws;
      w.met = [...w.met, black];
      b.met = [...b.met, white];
      w.colors = [...w.colors, "w"];
      b.colors = [...b.colors, "b"];
    }
    if (bye) {
      const p = players.find((x) => x.id === bye)!;
      p.points += 1;
      p.hadBye = true;
      (byes[bye] ??= []).push(r);
    }
  }
  return { players, games, byes };
}

describe("a round's start (the audit's issue 4)", () => {
  it("the first whole minute at least WEEKLY_CUP.roundStartSeconds after the pairing", () => {
    const m = Date.UTC(2026, 11, 5, 19, 40);
    expect(roundStartAt(m)).toBe(m + 2 * 60_000);
    expect(roundStartAt(m + 1)).toBe(m + 2 * 60_000);
    expect(roundStartAt(m + 30_000)).toBe(m + 2 * 60_000);
    expect(roundStartAt(m + 30_001)).toBe(m + 3 * 60_000);
    for (let t = m; t < m + 120_000; t += 7_001) {
      expect(roundStartAt(t) % 60_000).toBe(0);
      expect(roundStartAt(t) - t).toBeGreaterThanOrEqual(WEEKLY_CUP.roundStartSeconds * 1000);
      expect(roundStartAt(t) - t).toBeLessThan(WEEKLY_CUP.roundStartSeconds * 1000 + 60_000);
    }
  });
});

describe("Swiss pairing (the Dutch system, simplified)", () => {
  it("round 1: the top half meets the bottom half (1 v 5 … 4 v 8), White alternating by board", () => {
    const { pairs, bye } = pairRound(fresh(8));
    expect(bye).toBeNull();
    expect(pairs).toEqual([
      { white: "p1", black: "p5" },
      { white: "p6", black: "p2" },
      { white: "p3", black: "p7" },
      { white: "p8", black: "p4" },
    ]);
  });
  it("an odd field: the lowest-ranked player sits out, and never twice", () => {
    const { pairs, bye } = pairRound(fresh(7));
    expect(bye).toBe("p7");
    expect(pairs).toHaveLength(3);
    const again = pairRound(fresh(7).map((p) => (p.id === "p7" ? { ...p, hadBye: true } : p)));
    expect(again.bye).toBe("p6");
  });
  it("a player alone on their score floats down to meet the next group's top", () => {
    const ps = fresh(4).map((p, i) => ({ ...p, points: i === 0 ? 2 : 1, met: [] }));
    expect(pairRound(ps).pairs.map((x) => [x.white, x.black].sort())).toContainEqual(["p1", "p2"]);
  });
  it.each([
    [16, 7, 1],
    [64, 7, 2],
    [33, 7, 3],
    [200, 8, 4],
  ])("%i players over %i rounds: never a rematch, never three of one color in a row, colors within two, at most one bye each", (n, rounds, seed) => {
    const { players, byes } = play(n, rounds, seed);
    for (const p of players) {
      expect(new Set(p.met).size).toBe(p.met.length);
      const c = p.colors.join("");
      expect(c).not.toMatch(/www|bbb/);
      const diff = [...c].filter((x) => x === "w").length - [...c].filter((x) => x === "b").length;
      expect(Math.abs(diff)).toBeLessThanOrEqual(2);
      expect((byes[p.id] ?? []).length).toBeLessThanOrEqual(1);
    }
  });
  it("8 players over 7 rounds (everyone meets everyone): still no rematch", () => {
    const { players } = play(8, 7, 9);
    for (const p of players) expect(new Set(p.met).size).toBe(7);
  });
  // (Review M4, Dec 3: paired a round at a time, about 1 event in 8 at 8 players had a rematch from round 6, and 1 in 6 broke the color
  // rules; at 10, 1 in 50 broke them. The look-ahead pairs a small field's round only if the rounds after it can still be paired.)
  it.each([
    [8, 400],
    [9, 150],
    [10, 150],
    [12, 60],
  ])("%i players over 7 rounds, %i events of random results: every round paired, never a rematch, colors kept, at most one bye each", (n, events) => {
    for (let e = 1; e <= events; e++) {
      const rng = mulberry32(e * 7919 + n);
      const players = fresh(n).map((p) => ({ ...p, seed: p.seed + Math.floor(rng() * 50) }));
      const byes: Record<string, number> = {};
      for (let r = 1; r <= 7; r++) {
        const { pairs, bye } = pairRound(players, 8 - r);
        expect(pairs).toHaveLength(Math.floor(n / 2));
        for (const { white, black } of pairs) {
          const w = players.find((p) => p.id === white)!;
          const b = players.find((p) => p.id === black)!;
          const x = rng();
          const ws = x < 0.45 ? 1 : x < 0.55 ? 0.5 : 0;
          w.points += ws;
          b.points += 1 - ws;
          w.met = [...w.met, black];
          b.met = [...b.met, white];
          w.colors = [...w.colors, "w"];
          b.colors = [...b.colors, "b"];
        }
        if (bye) {
          const p = players.find((x) => x.id === bye)!;
          p.points += 1;
          p.hadBye = true;
          byes[bye] = (byes[bye] ?? 0) + 1;
        }
      }
      for (const p of players) {
        expect(new Set(p.met).size).toBe(p.met.length);
        const c = p.colors.join("");
        expect(c).not.toMatch(/www|bbb/);
        expect(Math.abs([...c].filter((x) => x === "w").length - [...c].filter((x) => x === "b").length)).toBeLessThanOrEqual(2);
        expect(byes[p.id] ?? 0).toBeLessThanOrEqual(1);
      }
    }
  });
  it("never a rematch: with no pairing that avoids one, no pairs (the event ends: its rounds follow the field)", () => {
    const ps = fresh(4).map((p) => ({ ...p, met: fresh(4).map((q) => q.id).filter((id) => id !== p.id), colors: ["w", "b", "w"] as SwissColor[] }));
    expect(pairRound(ps, 2)).toEqual({ pairs: [], bye: null });
  });
  it("the review's probe: a full field of 511 with a tenth leaving each round pairs every round well inside a second (a round's search is bounded, the audit's issue 3)", { timeout: 120_000 }, () => {
    // (Before Dec 3 one of these four events took over a minute to pair its round 7, 261 left, inside one Durable Object alarm.)
    let slowest = 0;
    for (const seed of [7919, 2 * 7919, 3 * 7919, 4 * 7919]) {
      const rng = mulberry32(seed);
      const ps = Array.from({ length: 511 }, (_, i) => ({ id: `p${String(i).padStart(3, "0")}`, seed: 2400 - i * 2, points: 0, met: [] as string[], colors: [] as SwissColor[], hadBye: false, out: false }));
      const rounds = roundsFor(511);
      for (let r = 1; r <= rounds; r++) {
        const live = ps.filter((p) => !p.out);
        const t = performance.now();
        const { pairs, bye } = pairRound(live, rounds - r + 1);
        slowest = Math.max(slowest, performance.now() - t);
        // (Everyone left is paired or has the bye: a big field always has a pairing.)
        expect(pairs.length * 2 + (bye ? 1 : 0)).toBe(live.length);
        const by = new Map(ps.map((p) => [p.id, p]));
        for (const { white, black } of pairs) {
          const w = by.get(white)!;
          const b = by.get(black)!;
          expect(w.met).not.toContain(black);
          w.met.push(black);
          b.met.push(white);
          w.colors.push("w");
          b.colors.push("b");
          const x = rng();
          if (x < 0.1) (w.points += 0.5), (b.points += 0.5);
          else if ((x < 0.75) === w.seed > b.seed) w.points += 1;
          else b.points += 1;
        }
        if (bye) {
          by.get(bye)!.points += 1;
          by.get(bye)!.hadBye = true;
        }
        for (const p of ps) if (!p.out && rng() < 0.1) p.out = true;
      }
    }
    // (About 0.2 s at most on a dev machine; a CI runner may be a few times slower. The Durable Object's alarm has 30 s.)
    expect(slowest).toBeLessThan(2000);
  });
  it("past the search's budget, the fallback pairs the round: no rematch, everyone paired, the bye to the lowest-ranked without one", () => {
    const rng = mulberry32(42);
    const ps: SwissPlayer[] = Array.from({ length: 41 }, (_, i) => ({ id: `p${String(i).padStart(2, "0")}`, seed: 2000 - i, points: Math.floor(rng() * 4), met: [], colors: [], hadBye: i === 40 }));
    // (Each has met two others already.)
    for (let i = 0; i < 41; i++) for (const j of [(i + 1) % 41, (i + 2) % 41]) if (!ps[i]!.met.includes(ps[j]!.id)) (ps[i]!.met as string[]).push(ps[j]!.id), (ps[j]!.met as string[]).push(ps[i]!.id);
    const { pairs, bye } = pairRound(ps, 1, 0);
    expect(pairs).toHaveLength(20);
    for (const { white, black } of pairs) expect(ps.find((p) => p.id === white)!.met).not.toContain(black);
    // (p40 had a bye: the next lowest-ranked sits out.)
    const ranked = [...ps].sort((a, b) => b.points - a.points || b.seed - a.seed);
    expect(bye).toBe(ranked.filter((p) => !p.hadBye).at(-1)!.id);
    expect(new Set(pairs.flatMap((p) => [p.white, p.black, ...(bye ? [bye] : [])])).size).toBe(41);
  });
  it("colors give way before a second bye (review N3)", () => {
    // (p1 had the bye and has met p2. p3 sitting out pairs p1 with p2, a rematch; p2 sitting out pairs p1 with p3, who both must have
    // Black; p1 sitting out again would keep the colors. A color given way beats a second bye.)
    const ps: SwissPlayer[] = [
      { id: "p1", seed: 2000, points: 2, met: ["p2"], colors: ["w", "w"], hadBye: true },
      { id: "p2", seed: 1990, points: 1, met: ["p1"], colors: ["b"], hadBye: false },
      { id: "p3", seed: 1980, points: 1, met: [], colors: ["w", "w"], hadBye: false },
    ];
    expect(pairRound(ps).bye).toBe("p2");
  });
});

describe("standings, tiebreaks and prizes", () => {
  it("players sharing a place are listed by id, never by seed (the hidden rating: the audit's promises)", () => {
    const rows = swissStandings([{ id: "a", seed: 1000, byes: [] }, { id: "b", seed: 2000, byes: [] }], [], 0);
    expect(rows.map((r) => [r.id, r.place, r.tied])).toEqual([["a", 1, 2], ["b", 1, 2]]);
  });
  const entrants = ["a", "b", "c", "d"].map((id, i) => ({ id, seed: 2000 - i, byes: [] as number[] }));
  const g = (round: number, white: string, black: string, result: SwissGame["result"], forfeit?: boolean): SwissGame => ({ round, white, black, result, ...(forfeit ? { forfeit } : {}) });

  it("points first, then Buchholz Cut 1; each round's mark", () => {
    const games = [g(1, "a", "c", "1-0"), g(1, "d", "b", "0-1"), g(2, "b", "a", "1/2-1/2"), g(2, "c", "d", "1-0")];
    const s = swissStandings(entrants, games, 2);
    expect(s.map((r) => [r.id, r.points])).toEqual([
      ["a", 1.5],
      ["b", 1.5],
      ["c", 1],
      ["d", 0],
    ]);
    expect(s[0]!.rounds).toEqual(["W", "D"]);
    expect(s.map((r) => r.place)).toEqual([1, 2, 3, 4]);
  });
  it("a forfeit and a bye count a point, an unplayed round counts as the player's own points in tiebreaks", () => {
    const games = [g(1, "a", "b", "1-0", true), g(1, "c", "d", "0-0", true)];
    const s = swissStandings([...entrants, { id: "e", seed: 1, byes: [1] }], games, 1);
    const a = s.find((r) => r.id === "a")!;
    const e = s.find((r) => r.id === "e")!;
    expect(a.points).toBe(1);
    expect(a.rounds).toEqual(["+"]);
    expect(a.buchholz).toBe(1);
    expect(e.points).toBe(1);
    expect(s.find((r) => r.id === "c")!.rounds).toEqual(["-"]);
    expect(s.find((r) => r.id === "c")!.points).toBe(0);
  });
  it("a struck player (disqualified) is left out and their games become forfeit wins for their opponents", () => {
    const games = [g(1, "a", "b", "1-0"), g(1, "c", "d", "1-0")];
    const s = swissStandings(entrants, games, 1, new Set(["a"]));
    expect(s.map((r) => r.id)).not.toContain("a");
    expect(s.find((r) => r.id === "b")!.points).toBe(1);
    expect(s.find((r) => r.id === "b")!.rounds).toEqual(["+"]);
  });
  it("level on everything: the same place, shared", () => {
    const games = [g(1, "a", "b", "1/2-1/2"), g(1, "c", "d", "1/2-1/2")];
    const s = swissStandings(entrants, games, 1);
    expect(s.map((r) => r.place)).toEqual([1, 1, 1, 1]);
    expect(s[0]!.tied).toBe(4);
  });
  it("level on everything: the games among them decide only when all of them met, in any input order (the audit's item 11, Dec 6)", () => {
    const orders = <T,>(xs: readonly T[]): T[][] => (xs.length <= 1 ? [[...xs]] : xs.flatMap((x, i) => orders(xs.filter((_, j) => j !== i)).map((o) => [x, ...o])));
    const table = (rows: Standing[]) => rows.map((r) => [r.id, r.place, r.tied]);
    // (A circle: a beat b, b beat c, c beat a, each with a bye. All met, 1 point each among them: they share 1st, whatever the order.)
    const three = [{ id: "a", seed: 2000, byes: [2] }, { id: "b", seed: 1990, byes: [3] }, { id: "c", seed: 1980, byes: [1] }];
    const circle = [g(1, "a", "b", "1-0"), g(2, "b", "c", "1-0"), g(3, "c", "a", "1-0")];
    for (const es of orders(three)) {
      for (const gs of [circle, [...circle].reverse()]) expect(table(swissStandings(es, gs, 3))).toEqual([["a", 1, 3], ["b", 1, 3], ["c", 1, 3]]);
    }
    // (Four level, a beat b, b beat c, c beat d, d beat a: a and c never met, so no game decides, a over b included: all share 1st.)
    const four = [g(1, "a", "b", "1-0"), g(1, "c", "d", "1-0"), g(2, "d", "a", "1-0"), g(2, "b", "c", "1-0")];
    for (const es of orders(entrants)) expect(table(swissStandings(es, four, 2))).toEqual([["a", 1, 4], ["b", 1, 4], ["c", 1, 4], ["d", 1, 4]]);
    // (Two level who met: the game between them decides, as before.)
    const robin = [g(1, "a", "b", "1/2-1/2"), g(1, "c", "d", "1/2-1/2"), g(2, "b", "d", "1-0"), g(2, "a", "c", "1-0"), g(3, "c", "b", "1-0"), g(3, "a", "d", "1-0")];
    expect(table(swissStandings(entrants, robin, 3))).toEqual([["a", 1, 1], ["c", 2, 1], ["b", 3, 1], ["d", 4, 1]]);
    // (A shared 1st splits 1st and 2nd's coins evenly, rounded up, and each player in it gets the secret chest.)
    expect(prizesFor(swissStandings(three, circle, 3), 2)).toEqual(["a", "b", "c"].map((id) => ({ id, place: 1, coins: Math.ceil((WEEKLY_CUP.prizes[0]! + WEEKLY_CUP.prizes[1]!) / 3), chest: true })));
  });
  it("paid places scale with turnout: one per 4 checked in, up to 8, 1st always", () => {
    expect(paidPlaces(3)).toBe(1);
    expect(paidPlaces(8)).toBe(2);
    expect(paidPlaces(16)).toBe(4);
    expect(paidPlaces(32)).toBe(8);
    expect(paidPlaces(500)).toBe(8);
  });
  it("prizes: the table's coins; a shared place splits the places it covers (paid ones only), rounded up; everyone sharing 1st gets the chest", () => {
    const rows = [
      { id: "a", place: 1, tied: 2 },
      { id: "b", place: 1, tied: 2 },
      { id: "c", place: 3, tied: 1 },
      { id: "d", place: 4, tied: 2 },
      { id: "e", place: 4, tied: 2 },
    ].map((r) => ({ ...r, points: 0, cut1: 0, buchholz: 0, sb: 0, wins: 0, rounds: [] }));
    const p = prizesFor(rows, 4);
    expect(p).toEqual([
      { id: "a", place: 1, coins: 18_000, chest: true },
      { id: "b", place: 1, coins: 18_000, chest: true },
      { id: "c", place: 3, coins: 6_000, chest: false },
      { id: "d", place: 4, coins: 2_000, chest: false },
      { id: "e", place: 4, coins: 2_000, chest: false },
    ]);
    expect(prizesFor(rows, 2).map((x) => x.id)).toEqual(["a", "b"]);
    // (An admin's one-place table: paid places follow the table, and a place with no coins is no prize: review M2.)
    const one = { ...WEEKLY_CUP, prizes: [50_000] };
    expect(paidPlaces(16, one)).toBe(1);
    expect(prizesFor(rows, 4, one)).toEqual([
      { id: "a", place: 1, coins: 25_000, chest: true },
      { id: "b", place: 1, coins: 25_000, chest: true },
    ]);
  });
  it("a whole simulated event (seeds 10 points apart): a top-quarter seed usually tops it, and every player has a place", () => {
    let topWins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { games, byes } = play(32, 7, seed);
      const s = swissStandings(
        fresh(32).map((p) => ({ id: p.id, seed: p.seed, byes: byes[p.id] ?? [] })),
        games,
        7,
      );
      expect(s).toHaveLength(32);
      expect(s[0]!.place).toBe(1);
      if (Number(s[0]!.id.slice(1)) <= 8) topWins++;
    }
    expect(topWins).toBeGreaterThanOrEqual(12);
  });
});

describe("who may enter", () => {
  const ok = { signedIn: true, country: "US", createdAt: 0, ratedGames: 12, held: false, now: 30 * 86_400_000 };
  it("an established US or Canadian account may", () => {
    expect(entryRefusal(ok)).toBeNull();
    expect(entryRefusal({ ...ok, country: "ca" })).toBeNull();
  });
  it("each reason, in order: a guest, the country, a new account, too few rated games (fair play never refuses: review M5)", () => {
    expect(entryRefusal({ ...ok, signedIn: false })).toBe(WEEKLY_CUP_TEXT.guest);
    expect(entryRefusal({ ...ok, country: "GB" })).toBe(WEEKLY_CUP_TEXT.region);
    expect(entryRefusal({ ...ok, country: null })).toBe(WEEKLY_CUP_TEXT.region);
    expect(entryRefusal({ ...ok, createdAt: ok.now - 86_400_000 })).toBe(WEEKLY_CUP_TEXT.young(7));
    expect(entryRefusal({ ...ok, ratedGames: 4 })).toBe("Play 10 ranked 1 v 1 games to enter (4 of 10).");
  });
});

// (Kept for the colors' type in the helper above.)
export type _C = SwissColor;

describe("the winner's secret chest (one random ride)", () => {
  it("a ride the winner doesn't own, in its usual colors, never a crate rider; any ride once they own them all", async () => {
    const { CRATE_RIDES, cupChestRides, rollCupChest, isHunchess, tradeable } = await import("../src/index.ts");
    const all = cupChestRides();
    expect(all.length).toBeGreaterThan(5);
    expect(all.some(isHunchess)).toBe(false);
    // (The crate riders come only from a boss crate's rider tile: Eric, Dec 5.)
    expect(CRATE_RIDES.length).toBe(5);
    for (const r of CRATE_RIDES) expect(all, r).not.toContain(r);
    const owned = all.slice(1);
    for (let s = 1; s < 30; s++) expect(rollCupChest(mulberry32(s), owned).def).toBe(all[0]);
    expect(all).toContain(rollCupChest(mulberry32(3), all).def);
    expect(tradeable(WEEKLY_CUP.chestCrate)).toBe(false);
  });
});
