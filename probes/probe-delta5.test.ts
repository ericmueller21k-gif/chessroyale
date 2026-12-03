// Delta review 5 of #1194: probes. Copy to packages/server/test/ and run `npx vitest run packages/server/test/probe-delta5.test.ts`.
// R1-R3 and R6 are delta review 4's P1-P3 and P6, the same scenarios (the phantom chosen as there), with only their shape assertions
// (a dispute, a spot check, the phantom asked, fewer than 3 groups) replaced by the safety ones: round 6 fixed B1 by dropping padding,
// not by asking it, and bounded m1's cost instead of its group count. O1 and A1 assert what this review argues for, so a failure is a
// finding as the code stands.
import { describe, expect, it } from "vitest";
import { ENGINE_SERVER } from "@chessroyale/core";
import { judgedBoard, legalMoves, runJudgeJob, type JudgeReport } from "@chessroyale/chess";
import { honest, ringMatch, truth } from "./judges-ring.ts";

/** Delta review 4's phantom: the worst legal move outside the report's top moves and the job's picks. */
function phantomOf(fen: string, r: JudgeReport, picks: readonly string[]): string {
  const named = new Set([...r.top.map((m) => m.move), ...picks]);
  return legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b)).find((m) => !named.has(m))!;
}
const pad = (fen: string, picks: readonly string[], at: number, got: { move?: string }) => (r: JudgeReport): JudgeReport => {
  const p = phantomOf(fen, r, picks);
  got.move = p;
  return { ...r, extra: [...r.extra, { move: p, expected: at }] };
};
const taskOf = (L: ReturnType<typeof ringMatch>, judge: string) => Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;

describe("delta review 5 of #1194: delta review 4's probes, their scenarios on round 6's head", () => {
  it("R1 (P1): a padded liar as the first judge, no third device: the honest partner is never struck, and the phantom is on no board", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    const got: { move?: string } = {};
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        return [];
      },
      (r, judge) => (judge === liar ? pad(taskOf(L, judge).job.fen, taskOf(L, judge).job.picks, 0.99, got)(r) : r),
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    const partner = job!.judges.find((j) => j !== liar)!;
    for (const j of job!.judges) expect(t.boards[j]!.expectedAfter[got.move!]).toBeUndefined();
    for (const q of L.serverAsks) expect(q.moves).not.toContain(got.move!);
    L.serve();
    const d = L.core.record.judges!.devices;
    console.log(`R1: phantom ${got.move}; server ${t.server?.kind ?? "done"}; strikes liar ${d[liar!]!.strikes}, partner ${d[partner]!.strikes}; done ${t.done?.how}`);
    expect(d[partner]!.strikes).toBe(0);
    expect(t.done!.board.expectedAfter[got.move!]).toBeUndefined();
  });

  it("R2 (P2): a late answer after a padded lone judge: the honest late partner is never struck", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    let partner: string | undefined;
    const got: { move?: string } = {};
    const [job] = await L.judgeNext(
      (judges) => {
        [liar, partner] = judges as [string, string];
        return [partner];
      },
      (r, judge) => (judge === liar ? pad(taskOf(L, judge).job.fen, taskOf(L, judge).job.picks, 0.99, got)(r) : r),
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    for (let i = 0; i < 40 && !L.serverAsks.length; i++) L.advance(500);
    expect(L.serverAsks[0]?.id).toMatch(/^lone:/);
    expect(L.serverAsks[0]!.moves).not.toContain(got.move!);
    L.serve();
    expect(t.done!.board.expectedAfter[got.move!]).toBeUndefined();
    await L.answerLate(partner!);
    const spot = L.serverAsks.find((q) => q.id.startsWith("late:"));
    L.serve();
    const d = L.core.record.judges!.devices;
    console.log(`R2: spot check ${spot ? `of ${spot.moves.length}` : "none (the late answer matched the dropped board)"}; strikes liar ${d[liar!]!.strikes}, late partner ${d[partner!]!.strikes}`);
    expect(d[partner!]!.strikes).toBe(0);
  });

  it("R3 (P3): a ring padding the same phantom at 1.00: the scored board is the engine server's and carries no phantom", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
    const got: { move?: string } = {};
    const [job] = await L.judgeNext([], (r, judge) => pad(taskOf(L, judge).job.fen, taskOf(L, judge).job.picks, 1, got)(r));
    const t = L.core.record.judges!.tasks![job!.id]!;
    expect(L.serverAsks[0]?.id).toMatch(/^audit:/);
    L.serve();
    console.log(`R3: phantom ${got.move}; done ${t.done!.how}, the phantom ${t.done!.board.expectedAfter[got.move!] ?? "absent"}`);
    expect(t.done!.board.expectedAfter[got.move!]).toBeUndefined();
    for (const [m, e] of Object.entries(t.done!.board.expectedAfter)) expect(e).toBeCloseTo(truth(t.job.fen, m), 9);
  });

  it("R6 (P6): honest numbers on a different top 8: nobody struck, the bots not the liar's, the verdict within 1.5 searches and half of 12 s", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        return [];
      },
      (r, judge) => {
        if (judge !== liar) return r;
        const { fen, picks } = taskOf(L, judge).job;
        const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
        const mine = [byTruth[0]!, ...byTruth.slice(-7)].map((move) => ({ move, expected: truth(fen, move) }));
        const named = new Set(mine.map((m) => m.move));
        return { ...r, top: mine, extra: picks.filter((p) => !named.has(p)).map((move) => ({ move, expected: truth(fen, move) })) };
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    const liarBots = t.boards[liar!]!.botPicks.join(",");
    const honestBots = t.boards[job!.judges.find((j) => j !== liar)!]!.botPicks.join(",");
    L.serve();
    const sent = L.sent.at(-1)!;
    const used = t.done!.board.botPicks.join(",");
    console.log(`R6: groups ${JSON.stringify(sent.groups)} at ${JSON.stringify(sent.nodes)} nodes, ${sent.ms} ms; bots ${used === liarBots ? "the liar's" : used === honestBots ? "equal to the honest judge's" : "neither's"}`);
    for (const j of job!.judges) expect(L.core.record.judges!.devices[j]!.strikes).toBe(0);
    expect(used).not.toBe(liarBots);
    expect(sent.nodes!.reduce((a, n) => a + n, 0)).toBeLessThanOrEqual(2_000_000 * ENGINE_SERVER.splitSearches + 1);
    expect(sent.ms!).toBeLessThan(ENGINE_SERVER.requestMs / 2);
  });
});

describe("delta review 5 of #1194: what round 6 leaves open", () => {
  it("O1 (m1's other half): a ring listing honest numbers on a top 8 of its choosing (the true best left out) passes its audit, and its bots pick from its list", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
    let job0: Parameters<typeof judgedBoard>[0] | undefined;
    const [job] = await L.judgeNext([], (r, judge) => {
      const { fen, picks } = taskOf(L, judge).job;
      job0 = taskOf(L, judge).job;
      // (The true best and the next two left out unless someone picked them; the ring's top: the 4th to 11th best, honest numbers.)
      const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
      const mine = byTruth.slice(3, 11).map((move) => ({ move, expected: truth(fen, move) }));
      const named = new Set(mine.map((m) => m.move));
      const out: JudgeReport = { ...r, top: mine, extra: [] };
      const ringBots = judgedBoard(taskOf(L, judge).job, { ...out, extra: legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })) })?.botPicks ?? [];
      const need = [...new Set([...picks, ...ringBots])].filter((m) => !named.has(m));
      return { ...out, extra: need.map((move) => ({ move, expected: truth(fen, move) })) };
    });
    const t = L.core.record.judges!.tasks![job!.id]!;
    const fen = t.job.fen;
    const trueBest = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a))[0]!;
    const asked = L.serverAsks[0]!;
    expect(asked.id).toMatch(/^audit:/);
    L.serve();
    const s = L.core.record.judges!.stats;
    const honestBoard = judgedBoard(job0!, await runJudgeJob(honest, job0!))!;
    const board = t.done!.board;
    console.log(`O1: picks ${JSON.stringify(t.job.picks)}; the audit asked ${asked.moves.length} moves, the true best ${trueBest} ${asked.moves.includes(trueBest) ? "among them" : "NOT among them"}; done ${t.done!.how}, best ${board.bestMove} (honest ${honestBoard.bestMove}); auditFailed ${s.auditFailed}; bots ${board.botPicks.join(",") === honestBoard.botPicks.join(",") ? "the honest ones" : "the ring's list's"}`);
    expect(board.bestMove).toBe(honestBoard.bestMove);
    expect(board.botPicks).toEqual(honestBoard.botPicks);
  });

  it("A1 (n3, carried): a verdict's anchor is a move both boards carry, never one only the first judge's board names", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        return [];
      },
      (r, judge) => {
        if (judge !== liar) return r;
        const { fen, picks } = taskOf(L, judge).job;
        // (Honest numbers, its top led by a poor move outside the true top 8: the board's "best" is top[0].)
        const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
        const onHonest = judgedBoard(taskOf(L, judge).job, r)!.expectedAfter;
        const poor = [...byTruth].reverse().find((m) => onHonest[m] === undefined)!;
        const mine = [poor, ...byTruth.slice(0, 7)].map((move) => ({ move, expected: truth(fen, move) }));
        const named = new Set(mine.map((m) => m.move));
        const out: JudgeReport = { ...r, top: mine, extra: [] };
        const bots = judgedBoard(taskOf(L, judge).job, { ...out, extra: legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })) })?.botPicks ?? [];
        return { ...out, extra: [...new Set([...picks, ...bots])].filter((m) => !named.has(m)).map((move) => ({ move, expected: truth(fen, move) })) };
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    expect(t.server?.kind).toBe("verdict");
    const anchor = L.serverAsks[0]!.moves[0]!;
    const partner = job!.judges.find((j) => j !== liar)!;
    console.log(`A1: anchor ${anchor} (the liar's "best"; on the honest board: ${t.boards[partner]!.expectedAfter[anchor] !== undefined})`);
    for (const j of job!.judges) expect(t.boards[j]!.expectedAfter[anchor]).toBeDefined();
  });
});

describe("delta review 5 of #1194: O1's lone-check shape", () => {
  it("O2: one fast modified app, honest numbers on a top 8 that leaves out the 3 best, its partner late: the lone check's board best and bots are its list's; the late spot check strikes it only past blameMargin", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    let partner: string | undefined;
    const [job] = await L.judgeNext(
      (judges) => {
        [liar, partner] = judges as [string, string];
        return [partner];
      },
      (r, judge) => {
        if (judge !== liar) return r;
        const { fen, picks } = taskOf(L, judge).job;
        const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
        const mine = byTruth.slice(3, 11).map((move) => ({ move, expected: truth(fen, move) }));
        const named = new Set(mine.map((m) => m.move));
        const out: JudgeReport = { ...r, top: mine, extra: [] };
        const bots = judgedBoard(taskOf(L, judge).job, { ...out, extra: legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })) })?.botPicks ?? [];
        return { ...out, extra: [...new Set([...picks, ...bots])].filter((m) => !named.has(m)).map((move) => ({ move, expected: truth(fen, move) })) };
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    const fen = t.job.fen;
    const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
    for (let i = 0; i < 40 && !L.serverAsks.length; i++) L.advance(500);
    expect(L.serverAsks[0]?.id).toMatch(/^lone:/);
    L.serve();
    const board = t.done!.board;
    await L.answerLate(partner!);
    const spot = L.serverAsks.find((q) => q.id.startsWith("late:"));
    L.serve();
    const d = L.core.record.judges!.devices;
    const gap = (truth(fen, byTruth[0]!) - truth(fen, byTruth[3]!)) * 100;
    console.log(`O2: true best ${byTruth[0]} (picks ${JSON.stringify(t.job.picks)}); the lone check's board best ${board.bestMove}, the gap left out ${gap.toFixed(1)} points; spot check ${spot ? "asked" : "none"}; strikes liar ${d[liar!]!.strikes} (${(d[liar!]!.why ?? []).join("; ")}), partner ${d[partner!]!.strikes}`);
    expect(board.bestMove).toBe(byTruth[0]);
  });
});
