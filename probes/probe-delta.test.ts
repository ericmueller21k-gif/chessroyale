import { describe, expect, it } from "vitest";
import { JUDGES } from "@chessroyale/core";
import { ringMatch } from "./probe-harness2.ts";

/**
 * Delta review of #1194 (round 2). Each test states what the PR's round-2 text promises, and fails where the code doesn't keep it.
 */
describe("probe: round 2 of #1194", () => {
  // D-S1 (question 3): one failed engine search, of any kind, rests the server for JUDGES.serverRestMs; the next audit drawn inside the
  // rest fails closed, so the whole public match pays as a solo game. Here the failure is a lone check (a partner 1.3 s late), and the
  // audit is the pair's second job (JUDGES.pairAudits). Every answer in the match is honest and agreed.
  it("one failed lone check, every answer honest: the whole match is unaudited", async () => {
    const L = ringMatch({ k: 2 });
    await L.judgeNext(["p2"]);
    L.advance(JUDGES.graceMs + 50);
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["lone"]);
    L.serve("none"); // (one search the container didn't answer: an error, or 12 s with no answer)
    L.advance(300);
    await L.answerLate("p2"); // (agreed: the job settles on two honest answers)
    for (let i = 0; i < 3 && L.serverAsks.length; i++) L.serve();
    await L.judgeNext(); // (the next round's job: the pair's second together, always audited)
    for (let i = 0; i < 3 && L.serverAsks.length; i++) L.serve();
    console.log(`after one failed lone check: unaudited=${JSON.stringify(L.core.record.unaudited)}, stats ${JSON.stringify(L.core.record.judges!.stats)}`);
    expect(L.core.record.unaudited, "one engine hiccup makes every player's match pay as a solo game").toBeUndefined();
  });

  // D-S2: the pair rule (JUDGES.pairAudits) counts each pair of accounts apart, so a ring of k accounts that always agree has k(k-1)/2
  // "first jobs together" a match, each unaudited 1 - auditShare of the time. Honest answers here: the count is of agreed jobs that went
  // unaudited, each one a job where the ring's quiet lie would have stood.
  for (const k of [2, 3, 4, 5]) {
    it(`a ring of ${k} accounts, the lobby's only devices: agreed jobs unaudited over 24 rounds`, async () => {
      let free = 0;
      const N = 10;
      for (let s = 0; s < N; s++) {
        const L = ringMatch({ k, judgeSeed: 200 + s });
        for (let r = 0; r < 24; r++) {
          await L.judgeNext();
          if (!L.serverAsks.some((q) => q.id.startsWith("audit:"))) free++;
          for (let i = 0; i < 3 && L.serverAsks.length; i++) L.serve();
        }
      }
      console.log(`ring of ${k}: ${(free / N).toFixed(1)} unaudited agreed jobs a match (of 24); pairs ${(k * (k - 1)) / 2}`);
      expect(free / N, "unaudited jobs a match, where a pair's lie could stand").toBeLessThanOrEqual(1);
    });
  }
});

describe("probe: the fail-closed audit, bypassed by withholding", () => {
  // D-M1: S3 made an audit the engine server can't make fail closed (unaudited). M1 made a lone answer, unchecked, stand without
  // unvouching. Together: while the day's checks are spent (or the server rests), a pair that never agrees (one lies, the other stays
  // silent) is never audited, so nothing fails closed, and the lie scores every round, the match vouched, audited and ranked as any.
  it("the day's checks spent: one account lies, its partner stays silent; the lie stands and the match stays audited", async () => {
    const { quiet, truth } = await import("./probe-harness.ts");
    const { legalMoves } = await import("@chessroyale/chess");
    const L = ringMatch({ k: 2 });
    let stood = 0;
    let rounds = 0;
    for (let r = 0; r < 6; r++) {
      const before = L.last("p1", "round");
      const fen = before?.board?.fen;
      const worst = fen ? legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b))[0]! : "";
      await L.judgeNext(["p2"], fen ? quiet(worst) : undefined);
      L.advance(JUDGES.graceMs + 50);
      L.serve("refused"); // (the first lone check is refused for the day's budget; none is asked after)
      L.advance(15_000); // (p2's window passes: p1's answer is used alone)
      for (let i = 0; i < 3 && L.serverAsks.length; i++) L.serve();
      const rev = L.last("p1", "reveal");
      const mine = rev?.picks.find((p) => p.playerId === "p1");
      if (fen && mine?.move === worst) {
        rounds++;
        const best = Math.max(...legalMoves(fen).map((m) => truth(fen, m)));
        if ((mine.loss ?? 0) < (best - truth(fen, worst)) * 100 - 1.5) stood++;
      }
    }
    const rec = L.core.record;
    console.log(`withholding while spent: the lie stood ${stood}/${rounds} of the pair's own picks; unaudited=${JSON.stringify(rec.unaudited)} unvouched=${JSON.stringify(rec.unvouched)} ranked-able=${!rec.unaudited && !rec.unvouched}; stats single ${rec.judges!.stats.single}, serverLone ${rec.judges!.stats.serverLone}, checksSpent ${rec.judges!.checksSpent}`);
    expect(rec.unaudited ?? rec.unvouched, "an answer the engine server couldn't check, used alone, fails closed as a missed audit does").toBeDefined();
  });
});
