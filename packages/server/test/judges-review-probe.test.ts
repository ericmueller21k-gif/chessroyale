// Review probes for the judges' checks (branch review/anticheat-judges, never merged).
import { describe, expect, it } from "vitest";
import { JUDGES, mulberry32 } from "@chessroyale/core";
import { runJudgeJob, type JudgeJob } from "@chessroyale/chess";
import { LobbyCore } from "../src/lobby.ts";
import { honest, ringMatch } from "./judges-ring.ts";

describe("R: connections", () => {
  const back = (L: ReturnType<typeof ringMatch>, id: string) => L.core.connect(L.core.save().humans.find((h) => h.id === id)!.token, undefined, "phone");
  it("dropped at 2 s, back at 14.5 s with the job again: half a second isn't a window", async () => {
    const L = ringMatch({ k: 2, timed: true, server: false });
    await L.judgeNext(["p1", "p2"]);
    L.advance(2_000);
    L.core.disconnect("p2");
    L.advance(12_500);
    back(L, "p2");
    L.advance(600);
    L.core.disconnect("p2");
    console.log("R2", JSON.stringify(L.core.record.judges!.devices.p2));
    expect(L.core.record.judges!.devices.p2!.quiet).toBeUndefined();
  });
});

describe("S: saved and restored", () => {
  const io = (L: ReturnType<typeof ringMatch>, asks: unknown[]) => ({ now: () => L.now, send: () => undefined, judges: { ...JUDGES }, judgeRng: mulberry32(5), serverEngine: true, serverScore: (q: unknown) => void asks.push(q) });
  const restore = (L: ReturnType<typeof ringMatch>, edit: (r: any) => void = () => undefined) => {
    const r = JSON.parse(JSON.stringify(L.core.save()));
    edit(r);
    const asks: any[] = [];
    return { core: new LobbyCore(r, io(L, asks) as never, []), asks };
  };
  it("with an early check out: its fields come back, its answer scores once; lost, the job still settles in time", async () => {
    const L = ringMatch({ k: 2, timed: true, judges: { auditShare: 0 } });
    await L.judgeNext();
    L.serve();
    const [job] = await L.judgeNext(["p2"]);
    const ask = L.serverAsks[0]!;
    const before = L.core.record.judges!.tasks![job!.id]!.server;
    expect(before?.early).toBeDefined();
    const { core } = restore(L);
    expect(core.record.judges!.tasks![job!.id]!.server).toEqual(before);
    const ans = [...ask.moves, ...(ask.extra ?? [])].map((move) => ({ move, expected: 0.5 }));
    core.serverScored(ask.id, ans);
    expect(core.record.phase).not.toBe("scoring");
    core.serverScored(ask.id, ans);
    const lost = restore(L).core;
    const from = L.now;
    while (lost.record.phase === "scoring" && lost.nextAlarm && lost.nextAlarm - from < 40_000) { L.advance(Math.max(0, lost.nextAlarm - L.now)); lost.alarm(); }
    console.log("S lost: settled after", L.now - from);
    expect(lost.record.phase).not.toBe("scoring");
    expect(L.now - from).toBeLessThanOrEqual(16_000);
  });
  it("a lobby saved before this change (none of the new fields) plays on", async () => {
    const L = ringMatch({ k: 2, timed: true, judges: { auditShare: 0 } });
    await L.judgeNext();
    L.serve();
    const [job] = await L.judgeNext(["p2"]);
    const { core } = restore(L, (r) => {
      delete r.judges.rounds;
      for (const d of Object.values(r.judges.devices) as any[]) for (const k of ["open", "quiet", "misses", "round"]) delete d[k];
      const s = r.judges.tasks[job!.id].server;
      delete s.early; delete s.extra; s.id = `lone:${job!.id}`;
    });
    const m = L.last("p2", "judge")!;
    core.message("p2", { t: "judged", key: m.key, id: job!.id, report: await runJudgeJob(honest, (m.jobs as JudgeJob[])[0]!) });
    expect(core.record.judges!.stats.agreed).toBe(2);
    expect(core.record.judges!.tasks![job!.id]!.server?.kind).toBe("audit");
  });
});

