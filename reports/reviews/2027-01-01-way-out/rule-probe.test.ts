/**
 * Probes of the way out's rule (cd7421674), on made-up games. Each `it` says what the code does today; a FINDING marks what the page or the
 * brief wouldn't expect. Copied beside decide.test.ts to run (reports/ isn't in the test config):
 *   cp reports/reviews/2027-01-01-way-out/rule-probe.test.ts packages/anticheat/test/zz-way-out-probe.test.ts && npx vitest run packages/anticheat/test/zz-way-out-probe.test.ts
 */
import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { poolOdds, poolRead, type DuelGameInput, type DuelMove } from "@chessroyale/anticheat";
import { OPTIONS, game as simGame, rndOf, stay } from "../../sim/scripts/anticheat-real/release-options.ts";

const s = FAIRPLAY.anticheat;
const on = { ...s, release: { ...s.release, odds: { ...s.release.odds, on: true } } } as typeof s;
const NOW = 1_000_000_000_000;
const HOUR = 3_600_000;
const pooled = { again: false, locked: false, mode: "1v1" as const };
type M = Partial<DuelMove>;
const move = (ply: number, over: M): DuelMove => ({ ply, move: "a2a3", best: "b2b3", loss: 3, rank: 4, place: 3, ties: 1, bestExp: 0.55, gap: 1, near: 2, sound: 5, legal: 25, thinkMs: 0, human: [0.45, 0.35], humanPlayed: 0.5, ...over });
/** A person's own move, and an engine's that a person at the level rarely plays. */
const OWN: M = {};
const BEST: M = { move: "b2b3", loss: 0, rank: 1, place: 0, human: [0.3, 0.35], humanPlayed: 0.08 };
const WON: M = { ...BEST, bestExp: 0.995, human: undefined };
const g = (k: number, moves: DuelMove[], over: Partial<DuelGameInput> = {}): DuelGameInput => ({ id: `g${k}`, at: NOW - k * HOUR, moves, deep: moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false, ...over });
const many = (n: number, over: M, from = 12) => Array.from({ length: n }, (_, i) => move(from + 2 * i, over));
const read = (games: DuelGameInput[], settings = on, pool: Parameters<typeof poolRead>[3] = pooled, pricing = 0) => poolRead(games, 1500, NOW, pool, pricing, settings);
const clean = (n: number, each = 5) => Array.from({ length: n }, (_, k) => g(k + 1, many(each, OWN)));

describe("point 1: off is today", () => {
  it("off, every field of the read is the same with and without the new numbers, over 400 made-up stays", () => {
    const rnd = rndOf(3);
    const wild = { ...s, release: { ...s.release, odds: { on: false, games: 0, counted: 0, evidence: -99, most: 99 } } } as unknown as typeof s;
    for (let t = 0; t < 400; t++) {
      const games = Array.from({ length: 1 + Math.floor(rnd() * 12) }, (_, k) => g(k + 1, Array.from({ length: Math.floor(rnd() * 14) }, (_, i) => move(12 + 2 * i, rnd() < 0.3 ? BEST : OWN))));
      expect(read(games, wild)).toEqual(read(games, s));
    }
  });
});

describe("point 2: on is b4", () => {
  it("the live rule and the measured option let out at the same game, over 400 made-up stays", () => {
    const rnd = rndOf(8);
    const b4 = OPTIONS.filter(([n]) => n.startsWith("b4"));
    let out = 0;
    for (let t = 0; t < 400; t++) {
      const share = [0, 0.1, 0.3, 1][t % 4]!;
      const drawn = Array.from({ length: 12 }, () => Array.from({ length: Math.floor(rnd() * 16) }, (_, i) => move(12 + 2 * i, { ...(rnd() < share ? (rnd() < 0.3 ? WON : BEST) : { ...OWN, rank: 1 + Math.floor(rnd() * 6), place: Math.floor(rnd() * 6), loss: 6 * rnd(), humanPlayed: 0.05 + 0.5 * rnd() }) })));
      const sim = stay(drawn.map((m) => ({ moves: m, deep: m })), 1500, 1620, b4).out[0]!;
      let live = Infinity;
      for (let n = 1; n <= 12 && live === Infinity; n++) {
        const at = n * HOUR;
        const r = poolRead(drawn.slice(0, n).map((m, i) => ({ ...g(0, m), id: String(i), at: (i + 1) * HOUR })), 1500, at + 1, pooled, 0, on);
        if (r.action === "lock") break;
        if (r.action === "release") live = n;
      }
      expect(live).toBe(sim);
      if (live < Infinity) out++;
    }
    console.log(`same game in 400 stays; ${out} let out`);
    expect(out).toBeGreaterThan(50);
  }, 60_000);
  it("the page's 4 games are 5 in practice", () => {
    expect(read(clean(4, 20)).action).toBe("none");
    expect(read(clean(5, 3 + 1)).action).toBe("release");
  });
  it("a game under 4 readable moves is never the one 'no game above -1' holds on, though its moves count toward the 15", () => {
    const short = g(20, many(3, BEST));
    const r = poolOdds([...clean(5), short]);
    expect(r).toMatchObject({ games: 5, counted: 28 });
    expect(r.most).toBeLessThan(-1);
    expect(read([...clean(5), short]).action).toBe("release");
  });
});

describe("point 5: missing numbers", () => {
  const cheated = (over: M) => g(20, many(10, { ...BEST, ...over }));
  it("with its numbers, a game on the engine's best holds them", () => {
    expect(read([...clean(6), cheated({})]).why).not.toMatch(/games-in-a-row/);
    expect(read([...clean(6), cheated({})]).action).toBe("none");
  });
  for (const [name, over, strip] of [
    ["no Maia price (the program failed on it), and no deep read", { human: undefined, humanPlayed: undefined }, true],
    ["no place (a pick from before Jan 1)", { place: undefined, ties: undefined }, false],
  ] as const)
    it(`the same game with ${name}`, () => {
      const games = [...clean(6), { ...cheated(over), ...(strip ? { deep: undefined } : {}) }];
      const r = read(games);
      console.log(`${name}: ${r.action}; ${r.why}; today: ${read(games, s).action}; odds ${JSON.stringify(poolOdds(games))}`);
    });
  it("its won positions unpriced, the rest a person's", () => {
    const moves = [...many(6, OWN), ...many(10, WON, 40)];
    const full = [...clean(6), g(20, moves)];
    const gone = [...clean(6), g(20, moves.map((m) => (m.bestExp > 0.9 ? { ...m, humanPlayed: undefined } : m)))];
    console.log(`won moves priced: ${read(full).action} (most ${poolOdds(full).most}); not priced: ${read(gone).action} (most ${poolOdds(gone).most})`);
  });
});

describe("point 3: never let out by it", () => {
  const games = clean(8);
  it("held on the same games: pooled again, by the crowd, by a person, locked", () => {
    expect(read(games).action).toBe("release");
    for (const p of [{ ...pooled, again: true }, { ...pooled, mode: "crowd" as const }, { ...pooled, mode: null }, { ...pooled, locked: true }]) expect(read(games, on, p).action).toBe("none");
  });
});

describe("point 6: the cheapest way out", () => {
  it("five thrown games of 4 readable moves, 3 of them counted, one plain mistake each", () => {
    const thrown = Array.from({ length: 5 }, (_, k) => g(k + 1, [...many(2, OWN), move(20, { loss: 25, rank: 9, place: 8, humanPlayed: 0.2 }), move(22, { gap: 30, human: undefined })]));
    const [a, b] = [read(thrown), read(thrown, s)];
    console.log(`five thrown games: on ${a.action} (${JSON.stringify(poolOdds(thrown))}), today ${b.action}: ${b.why}`);
    const ten = Array.from({ length: 12 }, (_, n) => n + 1).find((n) => read(Array.from({ length: n }, (_, k) => ({ ...thrown[0]!, id: `t${k}`, at: NOW - (k + 1) * HOUR })), s).action === "release");
    console.log(`the same games under today's rule: out after ${ten ?? "more than 12"}`);
  });
  it("sim's own reading of a game is the live one's", () => {
    const m = many(10, BEST);
    expect(Math.max(...simGame(m).by.map((x) => x.every))).toBeCloseTo(poolOdds([g(1, m)]).most, 9);
  });
});
