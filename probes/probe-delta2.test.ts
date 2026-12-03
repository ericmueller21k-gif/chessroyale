// Probes of #1194's round 3 (review/online-audit-fixes-delta2). Copy this file and probe-harness3.ts into packages/server/test/ and run
// `npx vitest run packages/server/test/probe-delta2.test.ts`. Each test asserts the behavior the review argues for, so a failing test is a
// finding as the code stands; the console lines carry the numbers.
import { describe, expect, it } from "vitest";
import { JUDGES, matchLoss, DEFAULT_SETTINGS } from "@chessroyale/core";
import { legalMoves, type JudgeReport } from "@chessroyale/chess";
import { unauditedFor } from "../src/lobby.ts";
import { ringMatch3 } from "./probe-harness3.ts";
import { truth } from "./judges-ring.ts";

/** The modified app: every move scored as the best is (each pick gives away nothing). Over JUDGES.soloBlame off for a bad pick. */
const flatTop = (r: JudgeReport): JudgeReport => {
  const best = Math.max(...r.top.map((m) => m.expected));
  return { ...r, top: r.top.map((m) => ({ ...m, expected: best })), extra: r.extra.map((m) => ({ ...m, expected: best })) };
};
const lossOf = (L: ReturnType<typeof ringMatch3>, id: string) => {
  const p = L.core.save().runner!.state.players.find((x) => x.id === id)!;
  return { raw: p.lossesByStage.flat().reduce((a, b) => a + b, 0), n: p.lossesByStage.flat().length, counted: matchLoss(p, DEFAULT_SETTINGS) };
};

describe("round 3: per-account scoping", () => {
  it("D1: a pair marked once keeps scoring every later job with its lie at no further cost, and a bystander account is paid and ranked in full on it", async () => {
    const L = ringMatch3({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
    const [p1, p2] = L.ids as [string, string];
    const [p3] = L.bys as [string];
    // Round 1: honest; its audit gets no answer (one blip): the engine server rests for JUDGES.serverRestMs.
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    L.serve("none");
    const restUntil = L.core.record.judges!.restUntil!;
    // Then, inside the rest, both judges lie on every job (the re-check of close calls too, which is theirs during a rest).
    const lie = (r: JudgeReport): JudgeReport => {
      const f = flatTop(r);
      return Array.isArray(r.deep) ? { ...f, deep: r.deep.map((m) => ({ ...m, expected: Math.max(...r.top.map((x) => x.expected)) })) } : f;
    };
    // (Each round's scores as the lobby applies them: the lie stood where every move on the board is scored as the best. The harness gives
    // people no time to pick after the first round, so it's the bots' picks these numbers choose, and with them the crowd's move.)
    let lied = 0;
    let jobs = 0;
    const core = L.core as unknown as { applyScores: (b: { bestExpected: number; expectedAfter: Record<string, number> }[], ...rest: unknown[]) => void };
    const apply = core.applyScores.bind(core);
    core.applyScores = (boards, ...rest) => {
      for (const b of boards) {
        const v = Object.values(b.expectedAfter);
        jobs++;
        if (v.length >= 3 && v.every((x) => Math.abs(x - b.bestExpected) < 1e-9)) lied++;
      }
      return apply(boards, ...rest);
    };
    for (let r = 0; r < 8; r++) {
      await L.judgeNext([], lie);
      if (L.core.record.judges!.restUntil! !== restUntil) throw new Error("rested again");
      for (const q of L.serverAsks.splice(0)) throw new Error(`asked the engine server during the rest: ${q.id}`);
    }
    const rec = L.core.record;
    console.log(`D1: during one 5-minute rest, ${lied} of ${jobs} rounds scored on the marked pair's lie (every move as the best); auditMissed ${rec.judges!.stats.auditMissed}; strikes ${p1}=${rec.judges!.devices[p1]!.strikes} ${p2}=${rec.judges!.devices[p2]!.strikes}; marked ${JSON.stringify(Object.keys(rec.unaudited ?? {}))}`);
    expect(unauditedFor(rec, p1)).toBeDefined();
    expect(unauditedFor(rec, p2)).toBeDefined();
    (L.core as unknown as { ranked: () => boolean }).ranked = () => true;
    L.finish();
    console.log(`D1: the bystander's results: ${JSON.stringify({ ranked: L.last(p3, "results")?.ranked, unaudited: L.last(p3, "results")?.unaudited ?? null })}, unauditedFor ${unauditedFor(rec, p3) ?? "none"}`);
    // What the review argues for: once a pair's job goes unchecked, its later numbers don't keep scoring the match unchecked.
    expect(lied).toBeLessThanOrEqual(1);
  });

  it("D2: the day's checks spent, 6 honest phones: the pairs that meet again are audited, can't be, and are marked; how many of 6 in 24 rounds", async () => {
    const L = ringMatch3({ k: 6 });
    let refused = 0;
    for (let r = 0; r < 24; r++) {
      await L.judgeNext();
      refused += L.serverAsks.filter((q) => q.audit).length;
      // (Audits and lone checks refused for the day's budget; anything else answered.)
      for (const q of L.serverAsks.splice(0)) L.core.serverScored(q.id, q.audit ? null : q.moves.map((move) => ({ move, expected: 0.5 })), !!q.audit);
    }
    const rec = L.core.record;
    const marked = Object.keys(rec.unaudited ?? {});
    console.log(`D2: 24 rounds, 6 honest phones, the day's checks spent: marked ${marked.length} of 6 (${marked.sort().join(", ")}); audits refused ${refused}, auditMissed ${rec.judges!.stats.auditMissed}`);
    expect(marked.length).toBeLessThanOrEqual(2);
  });

  it("D3: during a rest, a dispute's silent referee unvouches the whole match (every player's pay), though the engine server could have been asked", async () => {
    const L = ringMatch3({ k: 3, judges: { auditShare: 1 } });
    // A blip: the first audit gets no answer; the server rests.
    await L.judgeNext();
    L.serve("none");
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(0);
    // A dispute next round: one judge lies; the referee (the third device) never answers.
    let liar: string | undefined;
    const jobs = await L.judgeNext((judges) => {
      liar = judges[0];
      return [];
    }, (r, judge) => (judge === liar ? flatTop(r) : r));
    const t = Object.values(L.core.record.judges!.tasks!)[0]!;
    console.log(`D3: job judges ${jobs[0]!.judges.join(", ")}, server ${t.server?.kind}, refereeBy ${t.refereeBy}, asks ${L.serverAsks.map((q) => q.id.split(":")[0]).join(", ")}`);
    L.advance(JUDGES.refereeWaitMs + 100);
    console.log(`D3: after the referee's wait: unvouched ${JSON.stringify(L.core.record.unvouched)}, fallback ${L.core.record.judges!.stats.fallback}`);
    expect(L.core.record.unvouched).toBeUndefined();
  });
});
