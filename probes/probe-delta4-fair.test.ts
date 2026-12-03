// Delta review 4 of #1194: the phantom in fair play's record (a ring's audit). Copy to packages/server/test/ and run with vitest.
import { describe, expect, it } from "vitest";
import { legalMoves, type JudgeReport } from "@chessroyale/chess";
import { ringMatch, truth } from "./judges-ring.ts";

async function round1(padded: boolean) {
  const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
  let phantom = "";
  await L.judgeNext([], (r: JudgeReport, judge: string) => {
    if (!padded) return r;
    const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
    const named = new Set([...r.top.map((m) => m.move), ...t.job.picks]);
    phantom = legalMoves(t.job.fen).sort((a, b) => truth(t.job.fen, a) - truth(t.job.fen, b)).find((m) => !named.has(m))!;
    return { ...r, extra: [...r.extra, { move: phantom, expected: 1 }] };
  });
  L.serve();
  for (let i = 0; i < 10 && !L.core.record.fair; i++) L.advance(500);
  const fm = L.core.record.fair?.["p3"]?.[0];
  return { phantom, fm, strikes: L.core.record.judges!.stats.strikes, auditFailed: L.core.record.judges!.stats.auditFailed };
}

describe("delta review 4 of #1194: a ring's phantom reaches fair play's record through a passed audit", () => {
  it("P5: the bystander's fair-play move reads the engine server's best, not the pair's phantom", async () => {
    const honest = await round1(false);
    const padded = await round1(true);
    const show = (x: typeof honest) => JSON.stringify({ best: x.fm?.best, bestExp: x.fm?.bestExp, near: x.fm?.near, gap: x.fm?.gap, top: x.fm?.top?.slice(0, 3), loss: x.fm?.loss });
    console.log(`P5: honest pair: ${show(honest)}`);
    console.log(`P5: padded pair (phantom ${padded.phantom} at 1.00, audit passed: auditFailed ${padded.auditFailed}, strikes ${padded.strikes}): ${show(padded)}`);
    expect(padded.fm?.best).toBe(honest.fm?.best);
    expect(padded.fm?.gap).toBe(honest.fm?.gap);
  });
});
