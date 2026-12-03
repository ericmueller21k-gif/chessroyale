// Delta review 4 of #1194: a dispute a modified app can start at no cost, whose verdict needs 3 groups. Copy to packages/server/test/.
import { describe, expect, it } from "vitest";
import { legalMoves, type JudgeReport } from "@chessroyale/chess";
import { ringMatch, truth } from "./judges-ring.ts";

describe("delta review 4 of #1194: an unpunished dispute that costs the container three searches", () => {
  it("P6: honest numbers on a different top 8 (the best kept first): the verdict needs 3 groups and nobody is struck", async () => {
    const L = ringMatch({ k: 2, bystanders: 1, judges: { auditShare: 0 } });
    let liar: string | undefined;
    const [job] = await L.judgeNext(
      (judges) => {
        liar = judges[0];
        return [];
      },
      (r: JudgeReport, judge: string) => {
        if (judge !== liar) return r;
        const t = Object.values(L.core.record.judges!.tasks!).find((x) => x.judges.includes(judge))!;
        const fen = t.job.fen;
        const byTruth = legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a));
        const mine = [byTruth[0]!, ...byTruth.slice(-7)].map((move) => ({ move, expected: truth(fen, move) }));
        const named = new Set(mine.map((m) => m.move));
        return { ...r, top: mine, extra: t.job.picks.filter((p) => !named.has(p)).map((move) => ({ move, expected: truth(fen, move) })) };
      },
    );
    const t = L.core.record.judges!.tasks![job!.id]!;
    expect(t.server?.kind).toBe("verdict");
    L.serve();
    const sent = L.sent.at(-1)!;
    const d = L.core.record.judges!.devices;
    const liarBots = t.boards[liar!]!.botPicks.join(",");
    const honestBots = t.boards[job!.judges.find((j) => j !== liar)!]!.botPicks.join(",");
    const used = t.done!.board.botPicks.join(",");
    console.log(`P6: the bots' picks used are the ${used === liarBots ? "liar's" : used === honestBots ? "honest judge's" : "neither's"} (liar ${liarBots}; honest ${honestBots})`);
    console.log(`P6: verdict of ${sent.moves} moves in groups ${JSON.stringify(sent.groups)}; strikes ${JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.strikes])))}; done ${t.done?.how}`);
    expect(sent.groups.length).toBeLessThan(3);
  });
});
