import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelLockSettings, pooledAgain, poolRead, type DuelGameInput, type DuelMove } from "../src/index.ts";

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
const clean = (n: number, from = 0) => Array.from({ length: n }, (_, i) => humanGame(from + i));
const pooled = { again: false, locked: false, mode: "1v1" as const };

describe("a second pooling", () => {
  it("a pooling within `againDays` of a release (anyone's) is a second one, which a person decides", () => {
    expect(pooledAgain(null, NOW)).toBe(false);
    expect(pooledAgain(NOW - s.againDays * DAY, NOW)).toBe(true);
    expect(pooledAgain(NOW - s.againDays * DAY - 1, NOW)).toBe(false);
  });
});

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
    // (At 1 times: today's settings, but for the slow total, which the lock doesn't read.)
    expect(duelLockSettings(1)).toEqual({ ...d, slow: { ...d.slow, games: d.windowGames } });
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

  it("the release: the newest `release.games` pool games, each solid and deep-checked, clean together", () => {
    const r = poolRead(clean(s.release.games), 1500, NOW, pooled);
    expect(r).toMatchObject({ action: "release", games: s.release.games, solid: s.release.games, waitingDeep: 0 });
    expect(r.clean!.level).toBe("none");
    // (One short of the number: not yet.)
    expect(poolRead(clean(s.release.games - 1), 1500, NOW, pooled).action).toBe("none");
  });

  it("short games never count: resigning or throwing quickly can't get anyone out", () => {
    const games = [...clean(s.release.games - 1), humanGame(50, s.release.minCounted - 1)];
    const r = poolRead(games, 1500, NOW, pooled);
    expect(r).toMatchObject({ action: "none", solid: s.release.games - 1, short: 1 });
    // (Resigning every game: no solid game at all.)
    expect(poolRead(Array.from({ length: 30 }, (_, i) => humanGame(i, 4)), 1500, NOW, pooled)).toMatchObject({ action: "none", solid: 0, short: 30 });
  });

  it("short games are passed over, never in the way: the newest ten solid ones are read (the #1139 review's M2)", () => {
    // (Before: one short game among the newest ten started the count again, so a share q of short games made the wait
    // (1 − (1−q)^10) / (q(1−q)^10) games: 42 at 20%.)
    const games = [...clean(5), humanGame(20, 4), ...clean(5, 5), humanGame(21, s.release.minCounted - 1)];
    expect(poolRead(games, 1500, NOW, pooled)).toMatchObject({ action: "release", solid: s.release.games, short: 2 });
    // (A game the deep check gave up on is passed over too; one it still means to read waits.)
    const gaveUp = { ...humanGame(22), deep: undefined };
    expect(poolRead([...clean(s.release.games), gaveUp], 1500, NOW, pooled)).toMatchObject({ action: "release", short: 1, waitingDeep: 0 });
    expect(poolRead([...clean(s.release.games), { ...gaveUp, deepWait: true }], 1500, NOW, pooled)).toMatchObject({ action: "none", waitingDeep: 1, why: "pool games waiting for the deep check" });
    // (An engine game among them: read with the solid ones, never released.)
    expect(poolRead([...clean(s.release.games - 1), engineGame(30), humanGame(31, 4)], 1500, NOW, pooled).action).not.toBe("release");
  });

  it("the release reads every pool game since the pooling, however old; the lock keeps 1 v 1's 30 days (the delta review's D1)", () => {
    // (Ten solid games four days apart: 36 days from the first to the last. Before, only the last 30 days were read: never out.)
    const now = 60 * DAY;
    const spread = Array.from({ length: s.release.games }, (_, i) => humanGame(i, 24, { at: now - i * 4 * DAY }));
    expect(spread.at(-1)!.at).toBeLessThan(now - d.windowDays * DAY);
    expect(poolRead(spread, 1500, now, pooled)).toMatchObject({ action: "release", solid: s.release.games });
    // (The ten are read together, however old: engine games among them past 30 days still keep them in. Before, the clean read saw only
    // the last 30 days' eight and released them.)
    const mixed = spread.map((g, i) => (i >= s.release.games - 2 ? engineGame(i, 24, { at: g.at }) : g));
    const r = poolRead(mixed, 1500, now, pooled);
    expect(r).toMatchObject({ action: "none", solid: s.release.games });
    expect(r.clean!.level).not.toBe("none");
    // (Engine games older than 30 days never lock anyone; the same games within them do.)
    const old = [engineGame(1, 24, { at: now - 40 * DAY }), engineGame(2, 24, { at: now - 36 * DAY }), engineGame(3, 24, { at: now - 32 * DAY })];
    expect(poolRead(old, 1500, now, pooled)).toMatchObject({ action: "none", lock: { level: "none" } });
    expect(poolRead(old.map((g) => ({ ...g, at: g.at + 20 * DAY })), 1500, now, pooled).action).toBe("lock");
  });

  it("waits for the deep check's read of each, and for prices", () => {
    const games = clean(s.release.games);
    games[3] = { ...games[3]!, deep: undefined, deepWait: true };
    expect(poolRead(games, 1500, NOW, pooled)).toMatchObject({ action: "none", waitingDeep: 1 });
    expect(poolRead(clean(s.release.games), 1500, NOW, pooled, 1)).toMatchObject({ action: "none", why: "pool games waiting for prices" });
  });

  it("a second pooling is never released on its own (a person decides), but can still be locked", () => {
    expect(poolRead(clean(s.release.games), 1500, NOW, { ...pooled, again: true }).action).toBe("none");
    expect(poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { ...pooled, again: true }).action).toBe("lock");
  });

  it("only 1 v 1's own pooling is released by its pool games; the crowd's (its own rule) and a person's are not, and any can be locked (the #1139 review's M1)", () => {
    for (const mode of ["crowd", null] as const) {
      expect(poolRead(clean(s.release.games), 1500, NOW, { ...pooled, mode })).toMatchObject({ action: "none", solid: s.release.games });
      expect(poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { ...pooled, mode }).action).toBe("lock");
    }
  });

  it("a locked player's games aren't read at all", () => {
    const r = poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { ...pooled, locked: true });
    expect(r).toMatchObject({ action: "none", lock: null, clean: null });
  });

  it("an engine user who switches it off once pooled gets out after the clean games, as an honest player does (a second pooling then goes to a person)", () => {
    const games = [engineGame(1), engineGame(2), ...clean(s.release.games, 10)];
    expect(poolRead(games, 1500, NOW, pooled).action).toBe("release");
  });

  it("the lock reads the newest ten pool games only: the slow total pools, it doesn't lock (Dec 3)", () => {
    expect(duelLockSettings().slow.games).toBe(d.windowGames);
    // (One move a game where a person almost never finds it: over the lock's bar across thirty games as the slow total adds them up,
    // under it over any ten. Not locked.)
    const part = (k: number) => {
      const g = humanGame(k);
      const moves = g.moves.map((m, i) => (i < 1 ? { ...m, loss: 0, rank: 1, best: m.move, ...rare } : m));
      return { ...g, moves, deep: moves };
    };
    const games = Array.from({ length: d.slow.games }, (_, k) => part(k));
    expect(duelLevel(games, 1500, NOW, { ...duelLockSettings(), slow: d.slow } as typeof d).level).toBe("review");
    expect(poolRead(games, 1500, NOW, pooled).action).not.toBe("lock");
  });
});
