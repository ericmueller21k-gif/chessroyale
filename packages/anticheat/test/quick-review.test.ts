import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import * as A from "../src/index.ts";
import type { DuelGameInput, DuelMove } from "../src/index.ts";

/** Review probes (review/quick-prices, never for merging). R1 and R5 fail on 3eb8e2d3c: each is a finding. */
const d = FAIRPLAY.duel;
const q = d.quick;
const NOW = 400 * 3_600_000;
let s = 1;
const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
const move = (ply: number, o: Partial<DuelMove> = {}): DuelMove => ({ ply, move: "a2a3", best: "a2a3", loss: 0, rank: 1, bestExp: 0.55, gap: 3, near: 1, legal: 30, thinkMs: 1500, clockMs: q.leftMs + 1, human: [0.06, 0.24], humanPlayed: 0.1, ...o });
const game = (k: number, o: Partial<DuelMove>, g: Partial<DuelGameInput> = {}): DuelGameInput => ({ id: `G${k}`, at: NOW - k * 3_600_000, moves: Array.from({ length: 24 }, (_, i) => move(8 + 2 * i, o)), source: "devices", score: 1, rating: 2200, opp: 2200, rd: 60, level: 2320, low: 1520, ...g });
const weak = { humanPlayed: 0.1, humanLow: 0.3 };

describe("review probes", () => {
  it("R1: a new account (1500 ± 350, read at the top of its range, 2200) gets no reading of being weaker than 'their level'", () => {
    const level = A.duelAnchorLevel({ r: 1500, rd: 350 }, null);
    expect(level).toBe(2200);
    expect(A.duelQuick([0, 1].map((k) => game(k, weak, { rating: 1500, rd: 350, level, low: level - q.below })))).toBeNull();
  });
  it("R5: bullet isn't in what was measured (blitz and rapid), so it isn't read", () => {
    expect(A.duelQuick([0, 1].map((k) => game(k, weak, { speed: "bullet" })))).toBeNull();
  });
  it("logged only: every live reader answers the same with the logged numbers and without (random games, anchored and not)", () => {
    for (let i = 0; i < 60; i++) {
      const anchored = i % 2 === 0;
      const plain = Array.from({ length: 8 }, (_, k) => {
        const g = game(k, {}, { low: undefined, level: anchored ? 1900 : 2320, ...(anchored ? { top: 2320 } : {}), speed: (["bullet", "blitz", "rapid"] as const)[k % 3] });
        return { ...g, moves: g.moves.map((m) => ({ ...m, rank: 1 + Math.floor(rnd() * 3), loss: rnd() * 12, thinkMs: 200 + rnd() * 9000, human: [rnd() * 0.5, rnd() * 0.4] as [number, number], humanPlayed: rnd(), ...(anchored ? { humanTop: [rnd() * 0.5, rnd() * 0.4] as [number, number] } : {}) })) };
      });
      const logged = plain.map((g) => ({ ...g, low: 1520, moves: g.moves.map((m) => ({ ...m, humanLow: rnd() })) }));
      const read = (gs: DuelGameInput[]) => JSON.stringify([A.duelLevel(gs, 2200, NOW), gs.map((g) => A.duelKeep(g)), gs.map((g) => A.duelGameSignals({ ...g, deepRead: false })), A.duelTiming(gs), A.duelStrengths(gs), gs.map((g) => A.duelFastGame({ ...g, deepRead: false })), A.poolRead(gs, 2200, NOW, { locked: false } as never)]);
      expect(read(logged)).toBe(read(plain));
    }
  });
});
