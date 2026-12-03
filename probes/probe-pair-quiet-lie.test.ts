import { describe, expect, it } from "vitest";
import { JUDGES } from "@chessroyale/core";
import { drawJudges } from "../src/judges.ts";
import { mulberry32 } from "@chessroyale/core";
import { pairMatch, quiet } from "./probe-harness.ts";

/**
 * Review of #1194, S1. The pair of the outside review's issue 2 (the only devices in a public 50 v 50 bots filled), with the shipped
 * auditShare and a lie kept under soloBlame: their own worst pick scored as the best move. Over 60 rounds (60 seeds of the judges' random
 * source), how often the lie scores the round, and what reaches either account.
 */
describe("probe: two accounts' quiet lie on their own pick, shipped settings", () => {
  it("stands on most rounds and never strikes", async () => {
    let stood = 0;
    let audited = 0;
    let strikes = 0;
    let lossSum = 0;
    const N = 60;
    for (let s = 0; s < N; s++) {
      const L = pairMatch({ judgeSeed: 100 + s });
      const { worst, trueLoss } = L.pickWorst();
      await L.answer("p1", quiet(worst));
      await L.answer("p2", quiet(worst));
      for (let i = 0; i < 5 && L.serverAsks.length; i++) {
        if (L.serverAsks.some((r) => r.audit)) audited++;
        L.serve();
      }
      const mine = L.last("p1", "reveal")!.picks.find((p) => p.playerId === "p1")!;
      if ((mine.loss ?? 0) < trueLoss - 1.5) stood++;
      lossSum += trueLoss;
      strikes += L.core.record.judges!.stats.strikes;
    }
    console.log(`quiet lie: stood ${stood}/${N}, audited ${audited}/${N}, mean true loss hidden ${(lossSum / N).toFixed(1)} points, strikes ${strikes}`);
    expect(stood / N, "a sub-soloBlame lie on the pair's own pick still scores most rounds").toBeLessThan(0.5);
  });

  it("two devices answering at a computer's pace among 8 phones: judged together far above an honest pair's 2.2%", () => {
    // (measuredNps: the pair's answer times put them at the cap; medianCap 3 of the phones' median.)
    const rng = mulberry32(11);
    const devices = Array.from({ length: 10 }, (_, i) => ({ id: i < 2 ? `c${i + 1}` : `h${i}`, nps: i < 2 ? 2_000_000 : JUDGES.defaultNps, owner: `o${i}`, kind: "phone" as const }));
    let partners: Record<string, string[]> = {};
    let both = 0;
    const N = 5000;
    for (let i = 0; i < N; i++) {
      const two = drawJudges(rng, devices, 2, JUDGES, new Map(), new Set(), undefined, (id) => partners[id] ?? []);
      partners = { [two[0]!]: [two[1]!], [two[1]!]: [two[0]!] };
      if (two.every((j) => j.startsWith("c"))) both++;
    }
    console.log(`fast pair among 8 phones: together ${((100 * both) / N).toFixed(1)}% of jobs`);
    expect(both / N).toBeLessThan(0.05);
  });
});
