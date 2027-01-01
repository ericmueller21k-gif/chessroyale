/**
 * The two fitted Readers give the same evidence as the ideas lane's own code, on made-up games.
 * To run, in a tree with the three patches applied:
 *   mkdir packages/anticheat/test/tmp-eq, and put this file there
 *   git show 1e5a7aea9:packages/sim/scripts/anticheat-ideas/reading.ts | sed 's#"@chessroyale/anticheat"#"../../src/index.ts"#' > packages/anticheat/test/tmp-eq/ref.ts
 *   npx vitest run packages/anticheat/test/tmp-eq, then delete the folder (never for merging)
 */
import { expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { FITTED_GAMES, duelGameLevel, duelSkip, everyMove, hardMoves, type DuelGameInput } from "../../src/index.ts";
import { allEvidence, hardEvidence, nums } from "./ref.ts";
const F = FAIRPLAY.file.fits, R = { near: { w: F.near, mu: F.mu, sigma: F.sigma }, ok: { w: F.ok, mu: F.mu, sigma: F.sigma }, seat: [1] } as never;
let s = 7;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
it("same as the ideas lane's", () => {
  let n = 0, over = 0;
  for (let t = 0; t < 300; t++) {
    const help = t % 3 === 0 ? rnd() * 0.4 : 0;
    const duel = Array.from({ length: 30 }, (_, g): DuelGameInput => ({ id: `${g}`, at: 1000 - g, source: "devices", score: 1, rating: 1000 + 1000 * rnd(), opp: 1500, rd: 60, level: 1000 + Math.round(1000 * rnd()), moves: Array.from({ length: 22 }, (_, i) => {
      const near = rnd() * 0.9, good = rnd() * (1 - near), u = rnd(), k = rnd() < help || u < near ? 0 : u < near + good ? 1 : 2;
      return { ply: 12 + 2 * i + (g % 2), move: k ? "a2a3" : "e2e4", best: "e2e4", loss: [0, 3, 30][k]!, rank: k * 3 + 1, bestExp: 0.25 + 0.5 * rnd(), gap: rnd() * 12, near: 1 + Math.floor(rnd() * 4), sound: 5, legal: 30, thinkMs: 5000, human: [near, good] as const } as never;
    }) }));
    const ref = duel.map((g) => g.moves.filter((m) => m.ply >= 28 && duelSkip(m) === null).map((m) => nums(R, { m, which: 1 }, duelGameLevel({ ...g, deepRead: false } as never)))).filter((g) => g.length).slice(0, FITTED_GAMES);
    const games = { duel, crowd: [], duelWaiting: 0 };
    for (const [mine, theirs] of [[hardMoves(F)(games), hardEvidence(ref, 0)], [everyMove(F)(games), allEvidence(ref, 0)]] as const) {
      expect(Math.abs(mine!.evidence - theirs)).toBeLessThan(0.00501);
      n++;
      if (mine!.evidence > 3) over++;
    }
  }
  console.log("compared", n, "over 3:", over);
});
