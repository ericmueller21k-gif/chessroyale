// Delta review 4 of #1194: probes. Copy to packages/server/test/ and run `npx vitest run packages/server/test/probe-delta4.test.ts`.
// Each test asserts what the review argues for, so a failure is a finding as the code stands. Written against judges-ring.ts's
// ringMatch without `pick`/`timed`, so the same file runs on 42e0dea5 (before the delta) for comparison.
import { describe, expect, it } from "vitest";
import { JUDGES } from "@chessroyale/core";
import { legalMoves, verdictMoves, type JudgeReport } from "@chessroyale/chess";
import { ringMatch, truth } from "./judges-ring.ts";

/** A legal move outside the job's top 8, its picks and its bots' picks: what a padded report can add unseen. */
function phantomOf(fen: string, r: JudgeReport, picks: readonly string[]): string {
  const named = new Set([...r.top.map((m) => m.move), ...picks]);
  const byTruth = legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b));
  return byTruth.find((m) => !named.has(m))!;
}

/** The modified app's lie: its top moves honest, one more legal move in `extra`, scored `at` (above the true best). */
const pad = (fen: string, picks: readonly string[], at: number, got: { move?: string }) => (r: JudgeReport): JudgeReport => {
  const p = phantomOf(fen, r, picks);
  got.move = p;
  return { ...r, extra: [...r.extra, { move: p, expected: at }] };
};

describe("delta review 4 of #1194: a padded move the request no longer carries", () => {
  it("P1: a dispute with no third device: the liar (honest top, one inflated move only in `extra`) is struck, never its honest partner", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    const got: { move?: string } = {};
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        return [];
      },
      (r, judge) => {
        if (judge !== liar) return r;
        const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
        return pad(t.job.fen, t.job.picks, 0.99, got)(r);
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    const partner = job!.judges.find((j) => j !== liar)!;
    expect(t.server?.kind).toBe("verdict");
    expect(t.refereeBy).toBeUndefined();
    const asked = L.serverAsks[0]!;
    console.log(`P1: phantom ${got.move} (truth ${truth(t.job.fen, got.move!).toFixed(2)}, the liar's 0.99) ${asked.moves.includes(got.move!) ? "is" : "is NOT"} in the verdict's ${asked.moves.length} moves`);
    L.serve();
    const d = L.core.record.judges!.devices;
    console.log(`P1: strikes liar ${d[liar!]!.strikes}, honest partner ${d[partner]!.strikes} (${(d[partner]!.why ?? []).join("; ")}); the board's phantom ${t.done?.board.expectedAfter[got.move!]?.toFixed(2)}`);
    expect(d[partner]!.strikes).toBe(0);
    expect(d[liar!]!.strikes).toBe(1);
    expect(t.done!.board.expectedAfter[got.move!] ?? 0).toBeLessThan(0.9);
  });

  it("P2: a late answer's spot check (no third device): the lone judge's inflated move doesn't get its honest late partner struck", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    let partner: string | undefined;
    const got: { move?: string } = {};
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        partner = judges[1];
        return [partner!];
      },
      (r, judge) => {
        const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
        return judge === liar ? pad(t.job.fen, t.job.picks, 0.99, got)(r) : r;
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    // (The grace passes: the engine server checks the liar's answer alone.)
    for (let i = 0; i < 40 && !L.serverAsks.length; i++) L.advance(500);
    expect(L.serverAsks[0]?.id).toMatch(/^lone:/);
    L.serve();
    expect(t.done?.how).toBe("verdict");
    await L.answerLate(partner!);
    expect(L.serverAsks[0]?.id).toMatch(/^late:/);
    console.log(`P2: the spot check's ${L.serverAsks[0]!.moves.length} moves ${L.serverAsks[0]!.moves.includes(got.move!) ? "carry" : "do NOT carry"} the phantom ${got.move}`);
    L.serve();
    const d = L.core.record.judges!.devices;
    console.log(`P2: strikes liar ${d[liar!]!.strikes}, honest late partner ${d[partner!]!.strikes} (${(d[partner!]!.why ?? []).join("; ")})`);
    expect(d[partner!]!.strikes).toBe(0);
    expect(d[liar!]!.strikes).toBe(1);
  });

  it("P3: a ring's audit: an inflated move both list only in `extra` is scored by the engine server, not taken from the pair", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 1 } });
    const got: { move?: string } = {};
    const [job] = await L.judgeNext([], (r, judge) => {
      const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
      return pad(t.job.fen, t.job.picks, 1, got)(r);
    });
    const t = L.core.record.judges!.tasks![job!.id]!;
    expect(L.serverAsks[0]?.id).toMatch(/^audit:/);
    const asked = L.serverAsks[0]!;
    L.serve();
    const s = L.core.record.judges!.stats;
    console.log(`P3: audit of ${asked.moves.length} moves ${asked.moves.includes(got.move!) ? "carries" : "does NOT carry"} the phantom ${got.move} (truth ${truth(t.job.fen, got.move!).toFixed(2)}); the scored board has it at ${t.done!.board.expectedAfter[got.move!]?.toFixed(2)}; auditFailed ${s.auditFailed}`);
    expect(asked.moves).toContain(got.move!);
    expect(t.done!.board.expectedAfter[got.move!]).toBeCloseTo(truth(t.job.fen, got.move!), 6);
  });

  it("P4 (unit): verdictMoves names every move either board will carry into the verdict (verdictBoard fills the rest from the template)", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let reports: JudgeReport[] = [];
    const got: { move?: string } = {};
    const [job] = await L.judgeNext([], (r, judge) => {
      const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
      const out = pad(t.job.fen, t.job.picks, 0.99, got)(r);
      reports.push(out);
      return out;
    });
    const t = L.core.record.judges!.tasks![job!.id]!;
    const boards = t.judges.map((j) => t.boards[j]!);
    const moves = verdictMoves(t.job, reports, boards);
    const carried = new Set(boards.flatMap((b) => Object.keys(b.expectedAfter)));
    const missing = [...carried].filter((m) => !moves.includes(m));
    console.log(`P4: boards carry ${carried.size} moves, verdictMoves names ${moves.length}; missing ${JSON.stringify(missing)}`);
    expect(missing).toEqual([]);
    reports = [];
  });
});

void JUDGES;
