import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelSkip, pooledAgain, poolRead, poolSays, type DuelGameInput, type DuelMove } from "../src/index.ts";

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

const L = s.lock;
const R = s.release;
/** The pool games a clean player needs at this length, as the release counts them. */
const ENOUGH = (() => {
  for (let n = R.games; n < 60; n++) if (poolRead(clean(n), 1500, NOW, pooled).action === "release") return n;
  return Infinity;
})();

describe("what some games say about who played them (poolSays)", () => {
  it("a person's games say a person, an engine user's an engine, each the other way round for the other", () => {
    const p = poolSays(clean(6));
    const e = poolSays(Array.from({ length: 6 }, (_, k) => engineGame(k)));
    expect(p).toMatchObject({ games: 6, moves: 6 * 24 });
    expect(p.person).toBeGreaterThan(0);
    expect(p.engine).toBeLessThan(0);
    expect(e.engine).toBeGreaterThan(L.evidence);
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
    expect(poolSays([humanGame(0, 0)])).toEqual({ games: 0, moves: 0, person: 0, engine: 0 });
  });

  it("the deep check's read where it has one", () => {
    const g = { ...engineGame(1), deep: humanGame(1).moves };
    expect(poolSays([g])).toEqual(poolSays([humanGame(1)]));
  });
});

describe("a pooled player's pool games", () => {
  it("the lock: an engine on nearly every move, from `lock.games` pool games on", () => {
    const games = Array.from({ length: L.games }, (_, k) => engineGame(10 + k));
    const r = poolRead(games, 1500, NOW, pooled);
    expect(r.action).toBe("lock");
    expect(r.lock!.all.engine).toBeGreaterThanOrEqual(L.evidence);
    expect(r.lock!.later.engine).toBeGreaterThanOrEqual(L.later);
    expect(r.why).toMatch(/^locked in the pool/);
    expect(poolRead(games.slice(1), 1500, NOW, pooled).action).toBe("none");
  });

  it("a prepared opening alone never closes the lock, however many games: the later moves have to say so themselves", () => {
    const games = Array.from({ length: 10 }, (_, k) => between(k, 0, L.after));
    // (Read as an engine's over the prepared moves, and over the bar for a review without the guard; their later moves are a person's.)
    expect(poolSays(games.map((g) => ({ ...g, moves: g.moves.slice(0, L.after), deep: undefined }))).engine).toBeGreaterThan(L.evidence);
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
    const old = Array.from({ length: L.games }, (_, k) => engineGame(k, 24, { at: now - (d.windowDays + 2 + k) * DAY }));
    expect(poolRead(old, 1500, now, pooled)).toMatchObject({ action: "none", lock: { all: { games: 0 } } });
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

  it("below watch together still holds: games the live rules would watch release nobody", () => {
    const games = [...clean(8), engineGame(30)];
    expect(duelLevel(games, 1500, NOW).level).not.toBe("none");
    expect(poolRead(games, 1500, NOW, pooled).action).toBe("none");
    expect(games.every((g) => g.moves.every((m) => duelSkip(m) === null))).toBe(true);
  });
});
