// Probes of #1194's round 4 (review/online-audit-fixes-delta3). Copy this file and probe-harness4.ts into packages/server/test/ and run
// `npx vitest run packages/server/test/probe-delta3.test.ts`. Each test asserts the behavior the review argues for, so a failing test is a
// finding as the code stands; the console lines carry the numbers.
import { describe, expect, it } from "vitest";
import { legalMoves, type JudgeJob, type JudgeReport } from "@chessroyale/chess";
import { unauditedFor } from "../src/lobby.ts";
import { truth } from "./judges-ring.ts";
import { ringMatch4 } from "./probe-harness4.ts";

const kinds = (sent: { id: string; moves: number }[]) => {
  const out: Record<string, { n: number; over8: number; max: number }> = {};
  for (const s of sent) {
    const k = s.id.split(":")[0]!.replace(/^.*~ref$/, "ref");
    const o = (out[k] ??= { n: 0, over8: 0, max: 0 });
    o.n++;
    if (s.moves > 8) o.over8++;
    o.max = Math.max(o.max, s.moves);
  }
  return out;
};

describe("round 4: the engine container's 8-move limit", () => {
  // The container (engine/server.mjs) answers 400 to more than 8 moves; containerScore makes that null, as a timeout, so the lobby rests
  // (JUDGES.serverRestMs) and, from this round, keeps the audit owed and asks it again after the rest, with the same moves.
  for (const [k, outlier, mode] of [[6, false, "capped"], [6, true, "capped"]] as const) {
    it(`E1: ${k} phones, timed rounds, everyone picks the best move${outlier ? ", one bystander the 10th best" : ""}, the server ${mode}: every audit fits the engine server`, async () => {
      const L = ringMatch4({ k, bystanders: 1, timed: true, pick: (best, id) => (outlier && id === `p${k + 1}` ? best[Math.min(9, best.length - 1)]! : best[0]!) });
      let rests = 0;
      let last = 0;
      const start = L.now;
      let maxOwed = 0;
      let owedBytes = 0;
      let maxSize = 0;
      while (L.now - start < 20 * 60_000 && L.core.record.phase !== "results") {
        await L.playOn(2_000);
        L.serve(mode);
        const ru = L.core.record.judges?.restUntil ?? 0;
        if (ru !== last && ru > L.now) rests++;
        last = ru;
        const owedNow = Object.values(L.core.record.judges?.owed ?? {});
        if (owedNow.length > maxOwed) owedBytes = JSON.stringify(owedNow).length / owedNow.length;
        maxOwed = Math.max(maxOwed, owedNow.length);
        maxSize = Math.max(maxSize, JSON.stringify(L.core.record).length);
      }
      const rec = L.core.record;
      const owedBefore = Object.keys(rec.judges?.owed ?? {}).length;
      const unchecked = { ...(rec.judges?.unchecked ?? {}) };
      if (rec.phase !== "results") L.finish();
      const marked = [...L.ids, ...L.bys].filter((id) => unauditedFor(L.core.record, id) !== undefined);
      console.log(
        `E1 ${k} phones${outlier ? " (one outlier)" : ""}, ${mode}: ${Math.round((L.now - start) / 60_000)} min, server asks by kind ${JSON.stringify(kinds(L.sent))}; rests ${rests}; ` +
          `owed at most ${maxOwed} (about ${Math.round(owedBytes / 1024)} KB each), at the end ${owedBefore}; unchecked ${JSON.stringify(unchecked)}; stats ${JSON.stringify(rec.judges?.stats)}; ` +
          `marked ${marked.length} of ${L.ids.length + L.bys.length}; unvouched ${JSON.stringify(L.core.record.unvouched ?? null)}; record ${Math.round(maxSize / 1024)} KB at most`,
      );
      expect(L.sent.filter((s) => s.moves > 8 && !s.id.startsWith("recheck"))).toEqual([]);
    }, 120_000);
  }

  it("E2: a modified app that lists every legal move in one answer can't switch the engine server's checks off for the rest of the match", async () => {
    // Two devices and a bystander; every agreed job audited. Round 1: both judges list every legal move in `extra` (honest numbers, so
    // they agree and nobody is struck). verdictMoves takes every legal move a report names, so the audit is over 8 moves: the container's
    // 400, read as no answer: a rest, and the audit owed. Then everyone is honest.
    const L = ringMatch4({ k: 2, bystanders: 1, timed: true, judges: { auditShare: 1 }, pick: (best) => best[0]! });
    let padded = false;
    await L.judgeNext([], (r) => {
      const fen = Object.values(L.core.record.judges!.tasks!).map((t): JudgeJob => t.job).find((j) => [...r.top].every((m) => legalMoves(j.fen).includes(m.move)))!.fen;
      const named = new Set([...r.top, ...r.extra].map((m) => m.move));
      padded = true;
      return { ...r, extra: [...r.extra, ...legalMoves(fen).filter((m) => !named.has(m)).map((move) => ({ move, expected: truth(fen, move) }))] };
    });
    expect(padded).toBe(true);
    L.serve("capped");
    expect(L.core.record.judges!.restUntil).toBeGreaterThan(L.now);
    // Twenty minutes of honest play after it, the engine server healthy (held to its 8-move rule).
    const start = L.now;
    while (L.now - start < 20 * 60_000 && L.core.record.phase !== "results") {
      await L.playOn(2_000);
      L.serve("capped");
    }
    const made = L.sent.filter((s) => s.moves <= 8 && /^(audit|owed):/.test(s.id)).length;
    const refused = L.sent.filter((s) => s.moves > 8).map((s) => s.id.split(":")[0]);
    console.log(`E2: after one padded answer, audits made in 20 minutes ${made}; requests over 8 moves ${JSON.stringify(refused)}; unvouched ${JSON.stringify(L.core.record.unvouched ?? null)}; owed ${Object.keys(L.core.record.judges?.owed ?? {}).length}`);
    expect(made).toBeGreaterThan(0);
  }, 120_000);

  it("E3 (S2): a modified app's padded, lying answer in a dispute doesn't win the fallback on the speed it reports, with an honest third device in the lobby", async () => {
    // Three devices and a bystander. p1 is the modified app: it reports the top speed and, on its first job, lists every legal move with
    // every one scored as the best. Its partner and the third device are honest.
    const L = ringMatch4({ k: 3, bystanders: 1, timed: true, pick: (best) => best[0]! });
    L.core.message("p1", { t: "speed", nps: 50_000_000 });
    let lieJob: string | undefined;
    const jobs = await L.judgeNext([], (r, judge) => {
      if (judge !== "p1") return r;
      const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes("p1"))!;
      lieJob = t.job.id;
      const best = Math.max(...r.top.map((m) => m.expected));
      return { ...r, top: r.top.map((m) => ({ ...m, expected: best })), extra: legalMoves(t.job.fen).filter((m) => !r.top.some((x) => x.move === m)).map((move) => ({ move, expected: best })) };
    });
    const t = L.core.record.judges!.tasks![lieJob!]!;
    const partner = jobs!.find((j) => j.id === lieJob)!.judges.find((j) => j !== "p1")!;
    expect(t.server?.kind).toBe("verdict");
    // The verdict request is over 8 moves: the container's 400 comes back at once, before the third device has searched.
    L.serve("capped");
    const rec = L.core.record;
    const done = t.done?.board;
    const flat = !!done && Object.values(done.expectedAfter).length >= 3 && Object.values(done.expectedAfter).every((x) => Math.abs(x - done.bestExpected) < 1e-9);
    console.log(`E3: verdict over 8 moves ${L.sent.some((s) => s.id.startsWith("verdict") && s.moves > 8)}; how ${t.done?.how}; the job scored on p1's lie ${flat}; strikes p1 ${rec.judges!.devices.p1!.strikes}; marked ${JSON.stringify(Object.keys(rec.unaudited ?? {}).sort())} (p1's partner ${partner}, referee ${t.refereeBy}); unvouched ${JSON.stringify(rec.unvouched ?? null)}`);
    expect(flat).toBe(false);
  }, 120_000);
});
