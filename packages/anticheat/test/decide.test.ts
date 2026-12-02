import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelLockSettings, modeOutcome, pooledAgain, poolRead, strongest, type DuelGameInput, type DuelMove } from "../src/index.ts";

/**
 * What a player's record decides (HunChess AntiCheat, Dec 2; FAIRPLAY.anticheat; reports/anticheat-pool.md): the strongest mode's outcome,
 * the silent pool, the lock and the automatic release. Every bar is read from the settings, so a retune doesn't touch these.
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
const pooled = { again: false, locked: false };

describe("one record across modes", () => {
  it("1 v 1's review level pools; the crowd's ban level pools and its review goes to a person; a watch is a watch", () => {
    expect(modeOutcome("1v1", "review")).toBe("pool");
    expect(modeOutcome("1v1", "watch")).toBe("watch");
    expect(modeOutcome("crowd", "ban")).toBe("pool");
    expect(modeOutcome("squads", "review")).toBe("review");
    expect(modeOutcome("raid", "none")).toBe("none");
  });

  it("takes the strongest mode's outcome", () => {
    expect(strongest([])).toBe("none");
    expect(strongest(["watch", "none"])).toBe("watch");
    expect(strongest([modeOutcome("crowd", "review"), modeOutcome("1v1", "review")])).toBe("pool");
    expect(strongest(["review", "watch"])).toBe("review");
  });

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
    expect(L.above.review.start).toBe(d.above.review.start * s.lockTimes);
    expect(L.above.deep.start).toBe(d.above.deep.start * s.lockTimes);
    expect([L.levels.watch, L.above.watch, L.above.review.step, L.fast.minCounted]).toEqual([d.levels.watch, d.above.watch, d.above.review.step, d.fast.minCounted]);
    expect(duelLockSettings(1)).toEqual(d);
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
    expect(r).toMatchObject({ action: "none", solid: s.release.games - 1 });
    // (Eleven games: the short one is the newest, so the window of ten still holds it.)
    expect(poolRead([...clean(s.release.games), humanGame(60, 4)], 1500, NOW, pooled).action).toBe("none");
  });

  it("waits for the deep check's read of each, and for prices", () => {
    const games = clean(s.release.games);
    games[3] = { ...games[3]!, deep: undefined };
    expect(poolRead(games, 1500, NOW, pooled)).toMatchObject({ action: "none", waitingDeep: 1 });
    expect(poolRead(clean(s.release.games), 1500, NOW, pooled, 1)).toMatchObject({ action: "none", why: "pool games waiting for prices" });
  });

  it("a second pooling is never released on its own (a person decides), but can still be locked", () => {
    expect(poolRead(clean(s.release.games), 1500, NOW, { again: true, locked: false }).action).toBe("none");
    expect(poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { again: true, locked: false }).action).toBe("lock");
  });

  it("a locked player's games aren't read at all", () => {
    const r = poolRead([engineGame(1), engineGame(2), engineGame(3)], 1500, NOW, { again: false, locked: true });
    expect(r).toMatchObject({ action: "none", lock: null, clean: null });
  });

  it("an engine user who switches it off once pooled gets out after the clean games, as an honest player does (a second pooling then goes to a person)", () => {
    const games = [engineGame(1), engineGame(2), ...clean(s.release.games, 10)];
    expect(poolRead(games, 1500, NOW, pooled).action).toBe("release");
  });
});
