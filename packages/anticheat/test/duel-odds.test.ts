import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { ODDS_REASON, duelGameOdds, duelLevel, duelLockSettings, duelMoveOdds, poolRead, duelOdds, duelOddsLift, type DuelGameInput, type DuelMove } from "../src/index.ts";

/** The odds over games in a row (duel-odds.ts; Eric, Jan 1, 2027: an engine on every move, two games running, goes to the pool before the third). */
const O = FAIRPLAY.duel.odds;
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;
/** The judge's first choice where the next best loses 4 points, which a person at the level plays 2 times in 10. */
const first = (ply: number, over: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "e2e4", best: "e2e4", loss: 0, rank: 1, bestExp: 0.55, gap: 4, near: 1, legal: 30, place: 0, ties: 1, thinkMs: 5000, human: [0.5, 0.3], humanPlayed: 0.2, ...over });
const game = (n: number, moves: DuelMove[], over: Partial<DuelGameInput> = {}): DuelGameInput => ({ id: `G${n}`, at: NOW - n * 3_600_000, moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false, ...over });
const many = (n: number, over: Partial<DuelMove> = {}) => Array.from({ length: n }, (_, i) => first(10 + 2 * i, over));
/** A person's: their own first choice, the judge's fourth. */
const plain = (n: number) => many(n, { rank: 4, place: 3, loss: 3, humanPlayed: 0.4 });

describe("one move's odds", () => {
  it("an engine's chance of a move at its place, over a person's chance of that very move", () => {
    expect(duelMoveOdds(first(10), 0.2)).toBeCloseTo(Math.log(O.slip + ((1 - O.slip) * O.fit[2]![0]!) / 0.2), 9);
    expect(duelMoveOdds(first(10), 0.9)!).toBeLessThan(0);
    // (A chance under `floor` counts as `floor`: no single move decides.)
    expect(duelMoveOdds(first(10), 0)).toBe(duelMoveOdds(first(10), O.floor));
  });
  it("moves tied with it share their places' chances", () => {
    const two = duelMoveOdds(first(10, { gap: 0, ties: 2 }), 0.2)!;
    expect(two).toBeCloseTo(Math.log(O.slip + ((1 - O.slip) * (O.fit[0]![0]! + O.fit[0]![1]!)) / 2 / 0.2), 9);
  });
  it("in a won position the judge's own order counts, and nothing in a lost one, a forced one, or one from before its place was kept", () => {
    const won = { bestExp: 0.99, rank: 1, gap: 0, ties: 5 };
    expect(duelMoveOdds(first(10, { ...won, place: 0 }), 0.2)!).toBeGreaterThan(duelMoveOdds(first(10, { ...won, place: 4 }), 0.2)!);
    expect(duelMoveOdds(first(10, { bestExp: 0.02 }), 0.2)).toBeNull();
    expect(duelMoveOdds(first(10, { legal: 1 }), 0.2)).toBeNull();
    expect(duelMoveOdds(first(10, { place: undefined }), 0.2)).toBeNull();
    expect(duelMoveOdds(first(10), undefined)).toBeNull();
  });
});

describe("games in a row", () => {
  it("an engine on every move: noticed after the first game, in the pool after the second", () => {
    const one = duelOdds([game(1, many(12))]);
    expect(one).toMatchObject({ cross: false, noticed: true, run: null });
    const two = duelOdds([game(0, many(12)), game(1, many(12))]);
    expect(two).toMatchObject({ cross: true, run: { games: 2, moves: 24, bar: O.bars[0] } });
    const v = duelLevel([game(0, many(12)), game(1, many(12))], 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.reasons[0]!.startsWith(ODDS_REASON)).toBe(true);
    expect(v.signals.odds.cross).toBe(true);
  });
  it("one game alone never pools, however far past the bar", () => {
    expect(duelOdds([game(0, many(60))]).cross).toBe(false);
  });
  it("an opening learned at home: every move past the book for 8 moves, then their own, never pools", () => {
    const g = (n: number) => game(n, [...many(O.late.after), ...plain(12).map((m, i) => ({ ...m, ply: 40 + 2 * i }))]);
    const only = (n: number) => game(n, many(O.late.after));
    expect(duelOdds([g(0), g(1)]).cross).toBe(false);
    // (The game ends where the learned moves do: there are no later moves to agree.)
    expect(duelOdds([only(0), only(1)]).cross).toBe(false);
  });
  it("a game too short to read, or past Maia's range, is passed over and never breaks a row", () => {
    const short = game(1, many(O.minMoves - 1));
    const past = game(2, many(12), { above: true });
    expect(duelGameOdds(short)).toBeNull();
    expect(duelGameOdds(past)).toBeNull();
    expect(duelOdds([game(0, many(12)), short, past, game(3, many(12))]).cross).toBe(true);
  });
  it("a game not read yet breaks the row it stands in, until it's read; one after it or before it doesn't", () => {
    const g = [game(0, many(12)), game(2, many(12))];
    expect(duelOdds(g).cross).toBe(true);
    expect(duelOdds(g, [], undefined, [game(1, []).at]).cross).toBe(false);
    expect(duelOdds(g, [], undefined, [game(3, []).at, NOW + 1]).cross).toBe(true);
    // (Half priced: in the list and waiting both. Its moves don't count yet, and it breaks the row.)
    const half = [game(0, many(12)), game(1, many(4)), game(2, many(12))];
    expect(duelOdds(half, [], undefined, [half[1]!.at]).cross).toBe(false);
    expect(duelOdds(half).cross).toBe(true);
    const v = duelLevel(g, 1500, NOW, undefined, { waiting: [game(1, []).at], before: [] });
    expect(v.signals.odds.cross).toBe(false);
  });
  it("never locks a pooled player, one bar or two: a rating too low for them stays too low in the pool", () => {
    const pool = Array.from({ length: 12 }, (_, n) => game(n, many(12)));
    expect(duelOdds(pool, [], duelLockSettings()).cross).toBe(false);
    const two = pool.slice(0, 2);
    expect(duelLevel(two, 1500, NOW).level).toBe("review");
    expect(poolRead(two, 1500, NOW, { again: false, locked: false, mode: "1v1" }).action).toBe("none");
  });
  it("an anchored game is read at the top of their rating: unread until priced there", () => {
    const anchored = { level: 1500, rating: 1700, top: 1820, topAbove: false };
    expect(duelGameOdds(game(0, many(12), anchored))).toBeNull();
    expect(duelGameOdds(game(0, many(12, { humanTopPlayed: 0.3 }), anchored))!.moves).toBe(12);
  });
  it("a weaker engine's smaller odds add up: no pair reaches its bar, a longer run does", () => {
    const weak = Array.from({ length: 6 }, (_, n) => game(n, many(10, { humanPlayed: 0.45 })));
    expect(duelOdds(weak.slice(0, 2)).cross).toBe(false);
    const run = duelOdds(weak);
    expect(run.cross).toBe(true);
    expect(run.run!.games).toBeGreaterThan(2);
  });
});

describe("somebody who mixes in the engine's 2nd and 3rd choices (the second reading, `mix`)", () => {
  /** The engine's first, second and third choices in turn, each one a person at the level plays 15 times in 100. */
  const mixed = (n: number, over: Partial<DuelMove> = {}) => Array.from({ length: n }, (_, i) => first(10 + 2 * i, { rank: 1 + (i % 3), place: i % 3, loss: i % 3, humanPlayed: 0.15, ...over }));
  const alone = { ...FAIRPLAY.duel, odds: { ...O, mix: { ...O.mix, bars: [], notice: 999 } } } as unknown as typeof FAIRPLAY.duel;
  it("noticed after one game and in the pool after two, which the first reading doesn't see", () => {
    const two = [game(0, mixed(12)), game(1, mixed(12))];
    expect(duelOdds(two.slice(1))).toMatchObject({ cross: false, noticed: true });
    expect(duelOdds(two)).toMatchObject({ cross: true, run: { games: 2, bar: O.mix.bars[0], mix: true } });
    expect(duelOdds(two, [], alone).cross).toBe(false);
    const v = duelLevel(two, 1500, NOW);
    expect(v.level).toBe("review");
    expect(v.reasons[0]).toMatch(/^1 v 1: an engine's moves over 2 games in a row.*mixing in its 2nd and 3rd choices/);
  });
  it("is noticed by the second reading alone where the first doesn't: a game of 2nd and 3rd choices", () => {
    const g = [game(0, Array.from({ length: 12 }, (_, i) => first(10 + 2 * i, { rank: 2 + (i % 2), place: 1 + (i % 2), loss: 1 + (i % 2), humanPlayed: 0.1 })))];
    expect(duelOdds(g, [], alone).noticed).toBe(false);
    expect(duelOdds(g)).toMatchObject({ cross: false, noticed: true });
  });
  it("leaves the first reading as it was for somebody on the best move every time", () => {
    const two = [game(0, many(12)), game(1, many(12))];
    const r = duelOdds(two);
    expect(r).toEqual(duelOdds(two, [], alone));
    expect(r.run!.mix).toBeUndefined();
  });
  it("the same moves, when people at the level play them often, never pool: three good choices anybody finds", () => {
    const easy = Array.from({ length: 6 }, (_, n) => game(n, mixed(16, { humanPlayed: 0.35 })));
    expect(duelOdds(easy)).toMatchObject({ cross: false, noticed: false });
  });
  it("a length with no bar is passed over, a waiting game breaks its row, results lift it, and it never locks", () => {
    const six = Array.from({ length: 3 }, (_, n) => game(n, mixed(8, { humanPlayed: 0.12 })));
    expect(O.mix.bars[1]).toBeNull();
    expect(duelOdds(six).run?.games).not.toBe(3);
    const two = [game(0, mixed(12)), game(2, mixed(12))];
    expect(duelOdds(two, [], undefined, [game(1, []).at]).cross).toBe(false);
    expect(duelOdds(two, Array.from({ length: 10 }, (_, i) => game(3 + i, [], { score: 1 })))).toMatchObject({ cross: false, run: { bar: O.mix.bars[0]! + O.results.most } });
    expect(duelOdds(two, [], duelLockSettings()).cross).toBe(false);
  });
});

it("where another check reviews them too, its line comes first: the digest counts the players this rule alone moved", () => {
  const sure = Array.from({ length: 6 }, (_, n) => game(n, many(14, { human: [0.03, 0.1], humanPlayed: 0.03, gap: 10 })));
  const v = duelLevel(sure, 1500, NOW);
  expect(v).toMatchObject({ level: "review", signals: { odds: { cross: true } } });
  expect(v.reasons[0]!.startsWith(ODDS_REASON)).toBe(false);
  expect(v.reasons.some((r) => r.startsWith(ODDS_REASON))).toBe(true);
});

describe("results lift the bar (a player whose one rating is still too low for them)", () => {
  const wins = (n: number, k: number) => Array.from({ length: k }, (_, i) => game(n + i, plain(12), { score: 1 }));
  it("by the points won past what the rating expects before those games, at most `most`", () => {
    expect(duelOddsLift([])).toBe(0);
    expect(duelOddsLift(wins(2, 2))).toBe(0);
    expect(duelOddsLift(wins(2, 4))).toBe(O.results.step * (2 - O.results.free));
    expect(duelOddsLift(wins(2, 30))).toBe(O.results.most);
  });
  it("the games being read never count, so a cheater's own wins don't help them", () => {
    // (Six wins at 1,500 each: counted for the run itself, they'd lift its bar by more than `free`.)
    const weak = Array.from({ length: 6 }, (_, n) => game(n, many(10, { humanPlayed: 0.45 }), { score: 1 }));
    const run = duelOdds(weak).run!;
    expect(run.games).toBe(6);
    expect(run.bar).toBe(O.bars[4]);
    const cheat = weak.slice(0, 2);
    expect(duelOdds(cheat, wins(2, 10)).run!.bar).toBe(O.bars[0]! + O.results.most);
    // (Results from before the case's last decision lift it too.)
    expect(duelLevel(cheat, 1500, NOW, undefined, { waiting: [], before: wins(2, 10) }).signals.odds.run!.bar).toBe(O.bars[0]! + O.results.most);
  });
});

it("nobody's level moves for playing like a person", () => {
  const v = duelLevel(Array.from({ length: 10 }, (_, n) => game(n, plain(20))), 1500, NOW + DAY);
  expect(v.signals.odds).toMatchObject({ cross: false, noticed: false });
});
