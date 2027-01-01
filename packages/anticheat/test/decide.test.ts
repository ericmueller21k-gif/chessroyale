import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelLockSettings, duelSkip, pooledAgain, poolOdds, poolRead, poolSays, type DuelGameInput, type DuelMove } from "../src/index.ts";

/**
 * The silent pool's rules (HunChess AntiCheat, Dec 2; FAIRPLAY.anticheat; reports/anticheat-pool.md): a second pooling, the lock and 1 v 1's
 * automatic release. Every bar is read from the settings, so a retune doesn't touch these.
 */
const s = FAIRPLAY.anticheat;
const d = FAIRPLAY.duel;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = 100 * HOUR;
const move = (ply: number, loss: number, o: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "a2a3", best: loss === 0 ? "a2a3" : "b2b3", loss, rank: loss === 0 ? 1 : 2, bestExp: 0.55, gap: 3, near: 1, legal: 30, thinkMs: 4000, ...o });
const rare = { human: [0.06, 0.24] as const };
const plain = { human: [0.5, 0.3] as const };
const game = (k: number, losses: number[], o: Partial<DuelGameInput> = {}, mv: Partial<DuelMove> = {}): DuelGameInput => {
  const moves = losses.map((l, i) => move(8 + 2 * i, l, mv));
  // (Every pool game is deep-checked first: its read here is the same moves.)
  return { id: `G${k}`, at: NOW - (40 - k) * HOUR, moves, deep: moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, ...o };
};
/** A person's game: near the best, good and mistakes about as often as a person at their level plays them. */
const humanGame = (k: number, n = 24, o: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: n }, (_, i) => [0, 4, 12, 0, 2, 25, 0, 3, 8, 0][i % 10]!), o, plain);
/** An engine user's game: the best move every time where a person at their level finds it 6% of the time. */
const engineGame = (k: number, n = 24, o: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: n }, () => 0), { id: `E${k}`, ...o }, rare);
/** The engine's move, where a person almost never finds it, on moves `from` to before `to` of a person's game. */
const between = (k: number, from: number, to: number): DuelGameInput => {
  const g = humanGame(k);
  const moves = g.moves.map((m, i) => (i >= from && i < to ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m));
  return { ...g, moves, deep: moves };
};
const clean = (n: number, from = 0) => Array.from({ length: n }, (_, i) => humanGame(from + i));
const pooled = { again: false, locked: false, mode: "1v1" as const };

describe("a second pooling", () => {
  it("a pooling within `againDays` of a release (anyone's) is a second one, which a person decides", () => {
    expect(pooledAgain(null, NOW)).toBe(false);
    expect(pooledAgain(NOW - s.againDays * DAY, NOW)).toBe(true);
    expect(pooledAgain(NOW - s.againDays * DAY - 1, NOW)).toBe(false);
  });
});

const R = s.release;
/** The pool games a clean player needs at this length, as the release counts them. */
const ENOUGH = (() => {
  for (let n = R.games; n < 60; n++) if (poolRead(clean(n), 1500, NOW, pooled).action === "release") return n;
  return Infinity;
})();

describe("the lock's bars", () => {
  it("are `lockTimes` times 1 v 1's review bars (the fast path, the games, past Maia's range); the watch bars stay", () => {
    const L = duelLockSettings();
    expect(L.fast.one).toBe(d.fast.one * s.lockTimes);
    expect(L.fast.two).toBe(d.fast.two * s.lockTimes);
    expect(L.levels.review).toBe(d.levels.review * s.lockTimes);
    expect(L.second.review).toBe(d.second.review * s.lockTimes);
    expect(L.above.review.start).toBe(d.above.review.start * s.lockTimes);
    expect(L.above.deep.start).toBe(d.above.deep.start * s.lockTimes);
    expect([L.levels.watch, L.second.watch, L.above.watch, L.above.review.step, L.fast.minCounted]).toEqual([d.levels.watch, d.second.watch, d.above.watch, d.above.review.step, d.fast.minCounted]);
    // (At 1 times: today's settings, but for the slow total and the odds over games in a row, which the lock doesn't read.)
    expect(duelLockSettings(1)).toEqual({ ...d, slow: { ...d.slow, games: d.windowGames }, odds: { ...d.odds, bars: [], mix: { ...d.odds.mix, bars: [] } } });
  });
});

describe("what some games say about who played them (poolSays)", () => {
  it("a person's games say a person, an engine user's an engine, each the other way round for the other", () => {
    const p = poolSays(clean(6));
    const e = poolSays(Array.from({ length: 6 }, (_, k) => engineGame(k)));
    expect(p).toMatchObject({ games: 6, moves: 6 * 24 });
    expect(p.person).toBeGreaterThan(0);
    expect(e.person).toBeLessThan(0);
  });

  it("`person` is the least sure of the three engine users: one who plays every move of some games, or the 2nd or 3rd choice, isn't a person either", () => {
    const some = poolSays([...clean(6), engineGame(20), engineGame(21), engineGame(22)]);
    expect(some.person).toBeLessThan(poolSays(clean(9)).person);
    // (Good moves only, where the engine's 2nd and 3rd choices are good and just its best is near: never near the best, and no person's.)
    const second = Array.from({ length: 6 }, (_, k) => game(k, Array.from({ length: 24 }, () => 3), {}, { sound: 5, near: 1, ...plain }));
    expect(poolSays(second).person).toBeLessThan(0);
  });

  it("without each game's first moves, and only games with a move read count", () => {
    expect(poolSays(clean(3), 8).moves).toBe(3 * 16);
    expect(poolSays([...clean(3), humanGame(9, 4)], 8).games).toBe(3);
    expect(poolSays([humanGame(0, 0)])).toEqual({ games: 0, moves: 0, person: 0 });
  });

  it("the deep check's read where it has one", () => {
    const g = { ...engineGame(1), deep: humanGame(1).moves };
    expect(poolSays([g])).toEqual(poolSays([humanGame(1)]));
  });
});

describe("a pooled player's pool games", () => {
  it("the lock: an engine user still cheating in the pool is locked past `lockTimes` times the review bars", () => {
    const games = [...clean(2), engineGame(10), engineGame(11), engineGame(12)];
    const r = poolRead(games, 1500, NOW, pooled);
    expect(r.action).toBe("lock");
    expect(r.lock!.level).toBe("review");
    expect(r.why).toMatch(/^locked in the pool/);
  });

  it("the 2nd/3rd check's review doubles too (the #1155 review's M1): pooled at its review bar, they aren't locked by reading it again", () => {
    // (Every other move good where the engine's 2nd and 3rd choices are good and only its best is near; a person's moves the rest. The
    // main evidence is 0, the 2nd/3rd check's between its review bar and twice it.)
    const second = (k: number, n = 24) => game(k, Array.from({ length: n }, (_, i) => (i % 2 ? [0, 4, 12, 0, 2, 25, 0, 3, 8, 0][i % 10]! : 3)), {}, { sound: 5, near: 1, ...plain });
    const games = Array.from({ length: 5 }, (_, k) => second(k));
    const v = duelLevel(games, 1500, NOW);
    expect(v).toMatchObject({ level: "review", signals: { evidence: 0, strongest: { by: "2nd/3rd choice" } } });
    expect(v.signals.second.reviewEvidence).toBeGreaterThanOrEqual(d.second.review);
    expect(v.signals.second.reviewEvidence).toBeLessThan(d.second.review * s.lockTimes);
    const r = poolRead(games, 1500, NOW, pooled);
    expect(r.action).toBe("none");
    expect(r.lock!.level).toBe("watch");
    // (Past twice the bar: locked.)
    const more = Array.from({ length: 10 }, (_, k) => second(k));
    expect(duelLevel(more, 1500, NOW).signals.second.reviewEvidence).toBeGreaterThanOrEqual(d.second.review * s.lockTimes);
    expect(poolRead(more, 1500, NOW, pooled).action).toBe("lock");
  });

  it("a game that reaches today's review bar but not the lock's keeps them pooled, unlocked and not released", () => {
    const today = Array.from({ length: 12 }, (_, i) => humanGame(i, 24)).map((g, i) => (i === 11 ? { ...g, moves: g.moves.map((m, j) => (j < 9 ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m)) } : g));
    const tw = today.map((g) => ({ ...g, deep: g.moves }));
    expect(duelLevel(tw, 1500, NOW).level).not.toBe("none");
    const r = poolRead(tw, 1500, NOW, pooled);
    expect(r.action).toBe("none");
    expect(r.lock!.level).not.toBe("review");
  });

  it("the lock reads the newest ten pool games only: the slow total pools, it doesn't lock (Dec 3)", () => {
    expect(duelLockSettings().slow.games).toBe(d.windowGames);
    // (One move a game, past the guard's first ones, where a person almost never finds it: over the lock's bar across thirty games as the slow total adds them up,
    // under it over any ten. Not locked.)
    const part = (k: number) => {
      const g = humanGame(k);
      const moves = g.moves.map((m, i) => (i === d.guard.after ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m));
      return { ...g, moves, deep: moves };
    };
    const games = Array.from({ length: d.slow.games }, (_, k) => part(k));
    expect(duelLevel(games, 1500, NOW, { ...duelLockSettings(), slow: d.slow } as typeof d).level).toBe("review");
    expect(poolRead(games, 1500, NOW, pooled).action).not.toBe("lock");
  });

  it("help on some moves keeps them pooled, unlocked and not released", () => {
    const part = Array.from({ length: 8 }, (_, k) => between(k, 10, 12));
    const r = poolRead(part, 1500, NOW, pooled);
    expect(r.action).toBe("none");
    expect(r.release!.all.person).toBeLessThan(R.evidence);
  });

  it("the release: `release.games` games and `release.moves` moves, a person's, below watch together, and sure enough", () => {
    expect(ENOUGH).toBeLessThan(R.personAfterGames);
    const r = poolRead(clean(ENOUGH), 1500, NOW, pooled);
    expect(r).toMatchObject({ action: "release", games: ENOUGH, readable: ENOUGH, waitingDeep: 0 });
    expect(r.why).toMatch(/^released: \d+ clean pool games/);
    expect(Math.max(r.release!.all.person, r.release!.later.person)).toBeGreaterThanOrEqual(R.evidence);
    // (Too few games, or too few moves, however clean.)
    expect(poolRead(clean(R.games - 1), 1500, NOW, pooled).action).toBe("none");
    const short = Array.from({ length: R.games }, (_, k) => humanGame(k, Math.ceil(R.moves / R.games) - 1));
    expect(poolRead(short, 1500, NOW, pooled)).toMatchObject({ action: "none", why: expect.stringMatching(/moves read$/) });
  });

  it("an honest player with a prepared opening gets out on the moves after it, at a stricter bar", () => {
    const games = (n: number) => Array.from({ length: n }, (_, k) => between(k, 0, R.after));
    expect(poolRead(games(R.personAfterGames), 1500, NOW, pooled)).toMatchObject({ action: "release", why: expect.stringMatching(/after each game's first/) });
    const first = Array.from({ length: R.personAfterGames }, (_, n) => poolRead(games(n + 1), 1500, NOW, pooled)).find((r) => r.action === "release")!;
    expect(first.release!.later.person).toBeGreaterThanOrEqual(R.later);
  });

  it("or `release.long.games` long games clean together, whatever the sums say; short ones are passed over", () => {
    // (Sixteen of 24 moves near the best where a person plays one half the time: nothing like an engine, but the sums don't say a person.)
    const near = (k: number) => game(k, Array.from({ length: 24 }, (_, i) => ((i * 7) % 24 < 2 ? 25 : (i * 7) % 24 < 18 ? 0 : 12)), {}, plain);
    const long = (n: number) => Array.from({ length: n }, (_, k) => near(k));
    const short = humanGame(30, R.long.minCounted - 1);
    const r = poolRead([...long(R.long.games), short], 1500, NOW, pooled);
    expect(r).toMatchObject({ action: "release", why: expect.stringMatching(/long pool games clean together$/) });
    expect(Math.max(r.release!.all.person, r.release!.later.person)).toBeLessThan(R.evidence);
    expect(poolRead([...long(R.long.games - 1), short], 1500, NOW, pooled).action).toBe("none");
    // (An engine's game among them, a game waiting for the deep check, or a second pooling: not released.)
    expect(poolRead([...long(R.long.games - 1), engineGame(31)], 1500, NOW, pooled).action).not.toBe("release");
    expect(poolRead([...long(R.long.games), { ...short, deep: undefined, deepWait: true }], 1500, NOW, pooled)).toMatchObject({ action: "none", waitingDeep: 1 });
    expect(poolRead(long(R.long.games), 1500, NOW, { ...pooled, again: true }).action).toBe("none");
  });

  it("resigning every game at once gets nobody out: a few moves a game say too little", () => {
    expect(poolRead(Array.from({ length: R.games + 1 }, (_, i) => humanGame(i, 2)), 1500, NOW, pooled).action).toBe("none");
    // (A game with no counted move is passed over.)
    expect(poolRead([...clean(2), ...Array.from({ length: 10 }, (_, i) => humanGame(20 + i, 0))], 1500, NOW, pooled)).toMatchObject({ action: "none", readable: 2, games: 12 });
  });

  it("the release reads every pool game since the pooling, however old; the lock keeps 1 v 1's `windowDays`", () => {
    const now = 90 * DAY;
    const spread = Array.from({ length: ENOUGH }, (_, i) => humanGame(i, 24, { at: now - (1 + i * 9) * DAY }));
    expect(spread.at(-1)!.at).toBeLessThan(now - d.windowDays * DAY);
    expect(poolRead(spread, 1500, now, pooled)).toMatchObject({ action: "release", readable: ENOUGH });
    const old = Array.from({ length: 3 }, (_, k) => engineGame(k, 24, { at: now - (d.windowDays + 2 + k) * DAY }));
    expect(poolRead(old, 1500, now, pooled)).toMatchObject({ action: "none", lock: { level: "none" } });
    expect(poolRead([...spread, ...old], 1500, now, pooled).action).toBe("none");
    expect(poolRead(old.map((g) => ({ ...g, at: g.at + 20 * DAY })), 1500, now, pooled).action).toBe("lock");
  });

  it("waits for the deep check's read of each, and for prices; a game the deep check gave up on counts on the devices' numbers", () => {
    const games = clean(ENOUGH);
    const last = games[3]!;
    expect(poolRead([...games.filter((g) => g !== last), { ...last, deep: undefined, deepWait: true }], 1500, NOW, pooled)).toMatchObject({ action: "none", waitingDeep: 1, why: "pool games waiting for the deep check" });
    expect(poolRead(games, 1500, NOW, pooled, 1)).toMatchObject({ action: "none", why: "pool games waiting for prices" });
    expect(poolRead([...games.filter((g) => g !== last), { ...last, deep: undefined }], 1500, NOW, pooled).action).toBe("release");
  });

  it("a second pooling is never released on its own (a person decides), but can still be locked", () => {
    expect(poolRead(clean(ENOUGH), 1500, NOW, { ...pooled, again: true })).toMatchObject({ action: "none", why: expect.stringMatching(/a person decides/) });
    expect(poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { ...pooled, again: true }).action).toBe("lock");
  });

  it("only 1 v 1's own pooling is released by its pool games; the crowd's (its own rule) and a person's are not, and any can be locked (the #1139 review's M1)", () => {
    for (const mode of ["crowd", null] as const) {
      expect(poolRead(clean(ENOUGH), 1500, NOW, { ...pooled, mode })).toMatchObject({ action: "none", readable: ENOUGH });
      expect(poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { ...pooled, mode }).action).toBe("lock");
    }
  });

  it("a locked player's games aren't read at all", () => {
    const r = poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { ...pooled, locked: true });
    expect(r).toMatchObject({ action: "none", lock: null, release: null });
  });

  it("below watch together holds somebody every sum would free: one game of help among twenty clean ones", () => {
    const games = [...clean(20), between(30, 8, 14)];
    const r = poolRead(games, 1500, NOW, pooled);
    // (Sure enough both ways, whole games and later moves, and ten long games: only the level of the games together says no.)
    expect(r.release!.all.person).toBeGreaterThanOrEqual(R.evidence);
    expect(r.release!.later.person).toBeGreaterThanOrEqual(R.later);
    expect(duelLevel(games, 1500, NOW).level).not.toBe("none");
    expect(r.action).toBe("none");
    expect(poolRead(clean(20), 1500, NOW, pooled).action).toBe("release");
  });

  it("`release.games` games at least, however sure: a bar of its own if the odds are ever set lower", () => {
    // (At today's odds the sums need five games by themselves: no game counts for more than 1.5 to 1 against an engine in one game of three.)
    const easy = { ...s, release: { ...R, evidence: 0.1, later: 0.1 } } as unknown as typeof s;
    expect(poolRead(clean(R.games - 1), 1500, NOW, pooled, 0, easy)).toMatchObject({ action: "none", why: expect.stringMatching(/^3 of 4 pool games/) });
    expect(poolRead(clean(R.games), 1500, NOW, pooled, 0, easy).action).toBe("release");
    expect(ENOUGH).toBeGreaterThan(R.games);
  });
});

describe("the release by the two-game rule's reading (release.odds: off until its one test on unread people passes)", () => {
  const on = { ...s, release: { ...R, odds: { ...R.odds, on: true } } } as typeof s;
  const o = R.odds;
  /** A person's own first choice, the judge's fourth; and the judge's first, which a person at the level plays 1 time in 10. */
  const own: Partial<DuelMove> = { rank: 4, place: 3, ties: 1, loss: 3, humanPlayed: 0.5, ...plain };
  const best: Partial<DuelMove> = { rank: 1, place: 0, ties: 1, loss: 0, humanPlayed: 0.1, ...plain };
  const g = (k: number, n: number, mv: Partial<DuelMove>, over: Partial<DuelGameInput> = {}) => game(k, Array.from({ length: n }, () => mv.loss!), { above: false, ...over }, mv);
  /** (A clean game says at most this much against somebody who cheats in `engine.some` of theirs, so a few games more than `games` may be needed.) */
  const need = Math.max(o.games, Math.ceil(o.evidence / -Math.log(1 - R.engine.some)));
  const some = (n: number, each = 5) => Array.from({ length: n }, (_, k) => g(k, each, own));
  const at = (games: DuelGameInput[], settings = on, pricing = 0, pool: Parameters<typeof poolRead>[3] = pooled) => poolRead(games, 1500, NOW, pool, pricing, settings);

  it("is off, and off it changes nothing", () => {
    expect(o.on).toBe(false);
    expect(at(some(need), s).action).toBe("none");
  });
  it("lets a person out on fewer counted moves than today's rule, but never under its own games or counted moves", () => {
    expect(need * 5).toBeLessThan(R.moves);
    expect(at(some(need))).toMatchObject({ action: "release", why: expect.stringMatching(/games-in-a-row/) });
    expect(at(some(need - 1)).action).toBe("none");
    const thin = some(need).map((x) => { const moves = x.moves.map((m, i) => (i < 2 ? m : { ...m, human: undefined })); return { ...x, moves, deep: moves }; });
    expect(2 * need).toBeLessThan(o.counted);
    expect(poolOdds(thin)).toMatchObject({ games: need, counted: 2 * need });
    expect(at(thin).action).toBe("none");
  });
  it("one game that leans to an engine holds them, however many clean ones stand beside it", () => {
    const games = [...some(8), g(20, 5, { ...best, humanPlayed: 0.5 })];
    const read = poolOdds(games);
    expect(read.person).toBeGreaterThan(o.evidence);
    expect(read.most).toBeGreaterThan(o.most);
    expect(at(games).why).not.toMatch(/games-in-a-row/);
  });
  it("won positions count: an engine's moves there hold somebody whose counted moves are a person's", () => {
    const games = some(need).map((x) => ({ ...x, moves: [...x.moves, ...Array.from({ length: 8 }, (_, i) => move(60 + 2 * i, 0, { ...best, bestExp: 0.99, human: undefined }))] }));
    expect(poolOdds(games).counted).toBe(5 * need);
    expect(at(games).action).toBe("none");
  });
  it("still waits for the deep check and for prices, and never for a second pooling or the crowd's", () => {
    const games = some(need);
    expect(at([{ ...games[0]!, deep: undefined, deepWait: true }, ...games.slice(1)]).action).toBe("none");
    expect(at(games, on, 1).action).toBe("none");
    expect(at(games, on, 0, { ...pooled, again: true }).action).toBe("none");
    expect(at(games, on, 0, { ...pooled, mode: "crowd" }).action).toBe("none");
    expect(at(games, on, 0, { ...pooled, mode: null }).action).toBe("none");
    expect(at(games, on, 0, { ...pooled, locked: true }).action).toBe("none");
  });
  it("a game with a move whose number is missing holds it: no price, no place, or only its won positions unpriced (the review's finding 1)", () => {
    const games = some(need);
    const full = g(20, 5, own);
    expect(at([...games, full]).action).toBe("release");
    const won = Array.from({ length: 6 }, (_, i) => move(60 + 2 * i, 0, { ...best, bestExp: 0.99, human: undefined, humanPlayed: undefined }));
    const gone = (f: (m: DuelMove) => DuelMove) => ({ ...full, moves: full.moves.map(f) });
    for (const x of [gone((m) => ({ ...m, human: undefined, humanPlayed: undefined })), gone((m) => ({ ...m, place: undefined, ties: undefined })), { ...full, moves: [...full.moves, ...won] }]) {
      expect(poolOdds([...games, x]).unread).toBe(1);
      expect(at([...games, x]).why).not.toMatch(/games-in-a-row/);
    }
    // (Today's rule still lets them out beside a game that never gets its number, so it holds nobody for good.)
    const never = gone((m) => ({ ...m, human: undefined, humanPlayed: undefined }));
    expect(at([...clean(ENOUGH), { ...never, deep: undefined }]).action).toBe("release");
    // (A lost position and a forced move are never read, so nothing is missing there.)
    expect(poolOdds([...games, { ...full, moves: [...full.moves, { ...won[0]!, bestExp: 0.02 }, { ...won[1]!, legal: 1 }] }]).unread).toBe(0);
  });
  it("lets out everybody today's rule does, at the same game", () => {
    for (let n = 1; n <= ENOUGH; n++) if (poolRead(clean(n), 1500, NOW, pooled).action === "release") expect(at(clean(n)).action).toBe("release");
  });
});
