import { describe, expect, it } from "vitest";
import { CASE_ENGINE_STORIES, CASE_STORIES, type CaseGame, type CaseMove, type CasePlayer } from "../src/case-reader/format.ts";
import { encodePlayer, GAME_FEATURES, isCounted, MOVE_FEATURES } from "../src/case-reader-b/encode.ts";
import { engineScore, parseWeights, readCase, run, type Table, type Weights } from "../src/case-reader-b/net.ts";

/** A made-up player: every number from a formula, so nothing here is anyone's game. */
function madeUp(games: number, at: (g: number, i: number) => number = (g, i) => (g * 3 + i) % 4): CasePlayer {
  const game = (g: number): CaseGame => ({
    mode: "1v1", speed: g % 2 ? "rapid" : "blitz", day: g * 0.5, before: 100 + g, rating: 1500 + 10 * g, rd: 60, opp: 1520, score: g % 2, levels: [1220, 1620, 2020], own: 1,
    moves: Array.from({ length: 6 + (g % 3) }, (_, i): CaseMove => ({
      ply: 20 + 2 * i, loss: [0, 0.6 + i, 3 + i, 9 + 2 * i], at: at(g, i), exp: 0.4 + 0.02 * i, legal: 20 + i,
      ...(i === 2 ? {} : { maia: [[3000, 2000, 2000, 2500], [4000, 2500, 1500, 1500], [5500, 2500, 1000, 700]] }),
      think: 1000 * (1 + ((i * 7 + g) % 9)), clock: 170_000 - 5000 * i, ...(i === 4 ? { recapture: true as const } : {}),
    })),
  });
  return { v: 1, id: "made-up", games: Array.from({ length: games }, (_, g) => game(g)) };
}

/** A tiny network whose numbers also come from a formula. */
function tiny(): Weights {
  const d = 4;
  const S = CASE_STORIES.length;
  const [F, G] = [MOVE_FEATURES, GAME_FEATURES];
  const gru = (name: string): [string, number[]][] => ["_l0", "_l0_reverse"].flatMap((e): [string, number[]][] => [[`${name}.weight_ih${e}`, [6, d]], [`${name}.weight_hh${e}`, [6, 2]], [`${name}.bias_ih${e}`, [6]], [`${name}.bias_hh${e}`, [6]]]);
  const shapes: [string, number[]][] = [
    ["start", [S]], ["move1.weight", [d, F + G]], ["move1.bias", [d]], ["move2.weight", [d, d]], ["move2.bias", [d]], ...gru("game_gru"), ["game_mix.weight", [d, 2 * d + G]], ["game_mix.bias", [d]],
    ["usual.weight", [d, 2 * F]], ["usual.bias", [d]], ...gru("player_gru"), ["head1.weight", [d, 6 * d]], ["head1.bias", [d]], ["head2.weight", [S + 1, d]], ["head2.bias", [S + 1]],
  ];
  let k = 0;
  const tables: Record<string, Table> = {};
  for (const [name, shape] of shapes) tables[name] = { shape, data: Float32Array.from({ length: shape.reduce((a, b) => a * b, 1) }, () => Math.sin(++k * 0.7) * 0.5) };
  return { tables, timing: true, scale: [{ moves: 0, a: 0, b: 1 }], flag: 2, least: 20 };
}

describe("the learned case reader", () => {
  it("works out what PyTorch works out with the same numbers", () => {
    const { total } = run(encodePlayer(madeUp(5)), tiny());
    // (From model.py's Reader(d=4) with these weights on this player's encoded rows.)
    const want = [-5.2577, 11.7361, 10.7207, 16.5221, 4.6949, -2.6225, -11.5080, -16.4197];
    want.forEach((x, k) => expect(total[k]).toBeCloseTo(x, 3));
  });

  it("adds each story up from its moves, and a move that doesn't count adds nothing", () => {
    const w = tiny();
    const e = encodePlayer(madeUp(4));
    const { total, parts } = run(e, w);
    const S = CASE_STORIES.length;
    for (let k = 0; k < S; k++) {
      let t = w.tables["start"]!.data[k]!;
      for (let r = 0; r < e.counted.length; r++) {
        if (!e.counted[r]) expect(parts[r * S + k]).toBe(0);
        t += parts[r * S + k]!;
      }
      expect(total[k]).toBeCloseTo(t, 3);
    }
  });

  it("gives chances that add up to one and follow the share assumed", () => {
    const w = tiny();
    const [few, many] = [0.01, 0.2].map((s) => readCase(madeUp(6), w, s));
    for (const r of [few!, many!]) {
      expect(Object.values(r.stories).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      expect(CASE_ENGINE_STORIES.reduce((t, s) => t + r.stories[s]!, 0)).toBeCloseTo(r.engine, 6);
    }
    expect(few!.weight).toBe(many!.weight);
    expect(few!.engine).toBeLessThan(many!.engine);
    expect(few!.weight).toBeCloseTo(engineScore(run(encodePlayer(madeUp(6)), w).total), 5);
  });

  it("says there isn't enough to go on, and never flags, under the fewest moves", () => {
    const w = { ...tiny(), flag: -1000, least: 1000 };
    const r = readCase(madeUp(3), w, 0.02);
    expect(r.enough).toBe(false);
    expect(r.flag).toBe(false);
    expect(readCase(madeUp(3), { ...w, least: 1 }, 0.02).flag).toBe(true);
  });

  it("reads neither the result nor the second engine's moves", () => {
    const a = madeUp(3);
    const b: CasePlayer = { ...a, games: a.games.map((g) => ({ ...g, score: 1, moves: g.moves.map((m) => ({ ...m, alt: [m.at, 1, 2] })) })) };
    expect(encodePlayer(b).moves).toEqual(encodePlayer(a).moves);
    expect(encodePlayer(b).games).toEqual(encodePlayer(a).games);
  });

  it("counts only moves Maia priced, and copes with a player with no counted moves", () => {
    const p = madeUp(2);
    const e = encodePlayer(p);
    expect(e.counted.reduce((a, b) => a + b, 0)).toBe(p.games.flatMap((g) => g.moves).filter(isCounted).length);
    const none: CasePlayer = { ...p, games: [{ ...p.games[0]!, moves: [] }] };
    const r = readCase(none, tiny(), 0.02);
    expect(r.counted).toBe(0);
    expect(r.enough).toBe(false);
    expect(Number.isFinite(r.engine)).toBe(true);
  });

  it("reads back the numbers' file as it was written", () => {
    const w = tiny();
    const head = { tables: Object.entries(w.tables).map(([k, t]) => [k, t.shape]), timing: true, scale: w.scale, flag: 2, least: 20 };
    const body = Object.values(w.tables).flatMap((t) => [...t.data]);
    const buf = Buffer.concat([Buffer.from(JSON.stringify(head) + "\n"), Buffer.from(Float32Array.from(body).buffer)]);
    expect(run(encodePlayer(madeUp(3)), parseWeights(buf)).total).toEqual(run(encodePlayer(madeUp(3)), w).total);
  });
});
