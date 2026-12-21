import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, JUDGES } from "@chessroyale/core";
import type { MoveScore } from "@chessroyale/chess";
import { ringMatch, truth } from "./judges-ring.ts";
import type { DeviceAsk } from "./engine-fake.ts";

/**
 * Close calls the engine server can't re-check go to players' devices (lobby.ts deviceCheck; docs/decisions/2026-12-21-host-recheck.md).
 * Before, they stood on the quick numbers. A public 50 v 50 with no audits, so the engine server is asked for re-checks alone, everyone
 * picking a move that loses enough to be a close call. `deep` is what an honest deep search says: the quick search's number for every move
 * but one (`turn`), so the numbers a round used show whether its re-check counted.
 */
const quietly = { auditShare: 0, pairAudits: Infinity };
type Match = ReturnType<typeof ringMatch>;
const match = (o: Partial<Parameters<typeof ringMatch>[0]> = {}): Match =>
  ringMatch({ k: 4, byHand: true, timed: true, pick: (best, id) => best[7 + Number(id.slice(1)) % 4]!, ...o, judges: { ...quietly, ...o.judges } });

/** The move the deep search sees differently: the last one asked. It says 0.05 more than the quick one did. */
const turn = (a: Pick<DeviceAsk, "job">) => a.job.again!.at(-1)!;
const deep = (a: DeviceAsk, off = 0): MoveScore[] => a.job.again!.map((move) => ({ move, expected: truth(a.job.fen, move) + (move === turn(a) ? 0.05 + off : 0) }));
const answer = (L: Match, a: DeviceAsk, moves = deep(a)) => L.core.message(a.id, { t: "judgedDeep", key: a.key, id: a.job.id, deep: moves });
const phase = (L: Match) => L.core.record.phase;
const stats = (L: Match) => L.core.record.judges!.stats;
const strikes = (L: Match) => Object.fromEntries(Object.entries(L.core.record.judges!.devices).flatMap(([id, d]) => (d.strikes ? [[id, d.strikes]] : [])));
/** What the round was scored with for the move the deep search sees differently, less the quick number. */
const shift = (L: Match, a: DeviceAsk) => L.last("p1", "reveal")!.expectedAfter[turn(a)]! - truth(a.job.fen, turn(a));
const DEEP = 0.05;

describe("close calls the engine server can't re-check go to players' devices", () => {
  it("the server up: its numbers, as ever, and no device is asked", async () => {
    const L = match();
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["recheck"]);
    L.serve();
    expect(phase(L)).toBe("reveal");
    expect(L.rechecks).toEqual([]);
    expect(stats(L)).toMatchObject({ serverRecheck: 1, deepJobs: 0 });
  });

  it("over budget: two devices search the very moves the server was asked, and their numbers score the round; the server isn't asked again that day, and is the next", async () => {
    const L = match();
    await L.judgeNext();
    const asked = L.serverAsks[0]!.moves;
    L.serve("refused");
    expect(phase(L)).toBe("scoring");
    const [a, b] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
    expect(a.id).not.toBe(b.id);
    expect(a.job).toEqual(b.job);
    expect(a.job.again).toEqual(asked);
    answer(L, a);
    // One device's word alone scores nothing.
    expect(phase(L)).toBe("scoring");
    answer(L, b);
    expect(phase(L)).toBe("reveal");
    expect(shift(L, a)).toBeCloseTo(DEEP, 9);
    expect(stats(L)).toMatchObject({ deepJobs: 1, deepAgreed: 1, strikes: 0 });
    // (A refusal is no failure: the server doesn't rest, and the day's own checks aren't spent by it.)
    expect(L.core.record.judges!.restUntil).toBeUndefined();
    expect(L.core.record.judges!.checksSpent).toBeUndefined();
    const nextClose = async () => {
      for (let i = 0; i < 20; i++) {
        await L.judgeNext();
        if (L.serverAsks.length || L.rechecks.length) return;
      }
      throw new Error("no close call");
    };
    await nextClose();
    expect(L.serverAsks).toEqual([]);
    expect(L.rechecks).toHaveLength(2);
    for (const x of L.rechecks.splice(0)) answer(L, x);
    L.core.record.judges!.rechecksSpent! -= 1;
    await nextClose();
    expect(L.rechecks).toEqual([]);
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["recheck"]);
  });

  it("silent: devices are asked beside it in time to end inside its own 14 s; its answer still comes first; with none, theirs scores the round, and the next goes to them at once", async () => {
    const beside = 14_000 - JUDGES.deepWaitMs - JUDGES.refereeWaitMs;
    for (const comes of [true, false]) {
      const L = match();
      await L.judgeNext();
      const at = L.now;
      const req = L.serverAsks.splice(0)[0]!;
      L.advance(beside - 1);
      expect(L.rechecks).toEqual([]);
      L.advance(1);
      const asks = L.rechecks.splice(0);
      expect(asks).toHaveLength(2);
      for (const a of asks) answer(L, a);
      // (Both in and alike: held, as the server may still answer.)
      expect(phase(L)).toBe("scoring");
      if (comes) {
        L.advance(2_000);
        L.core.serverScored(req.id, req.moves.map((move) => ({ move, expected: truth(req.fen, move) - (move === turn(asks[0]!) ? 0.02 : 0) })));
        expect(phase(L)).toBe("reveal");
        expect(shift(L, asks[0]!)).toBeCloseTo(-0.02, 9);
        continue;
      }
      L.advance(at + 14_000 - L.now - 1);
      expect(phase(L)).toBe("scoring");
      L.advance(1);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, asks[0]!)).toBeCloseTo(DEEP, 9);
      expect(L.core.record.judges!.restUntil).toBeGreaterThan(L.now);
      // The rest: no server to wait for, the devices asked as soon as the job is settled.
      for (let i = 0; i < 20 && !L.rechecks.length; i++) await L.judgeNext();
      expect(L.rechecks).toHaveLength(2);
      expect(L.serverAsks).toEqual([]);
    }
  });

  it("the server and the devices all silent: the round ends at the server's own 14 s on the quick numbers, never later; nobody is struck", async () => {
    const L = match();
    await L.judgeNext();
    const at = L.now;
    while (L.now < at + 13_500) L.advance(500);
    L.advance(499);
    expect(phase(L)).toBe("scoring");
    const asks = L.rechecks.splice(0);
    // (The two, and a third once they're late.)
    expect(new Set(asks.map((a) => a.id)).size).toBe(3);
    L.advance(1);
    expect(phase(L)).toBe("reveal");
    expect(shift(L, asks[0]!)).toBeCloseTo(0, 9);
    expect(stats(L).deepLate).toBe(1);
    expect(strikes(L)).toEqual({});
  });

  it("an audit the server never answers, its job with a close call: the devices re-check it in the same time", async () => {
    const L = match({ judges: { auditShare: 1 } });
    await L.judgeNext();
    expect(L.serverAsks.map((r) => r.id.split(":")[0])).toEqual(["audit"]);
    const at = L.now;
    L.advance(6_000);
    const asks = L.rechecks.splice(0);
    expect(asks).toHaveLength(2);
    for (const a of asks) answer(L, a);
    L.advance(at + 14_000 - L.now);
    expect(phase(L)).toBe("reveal");
    expect(shift(L, asks[0]!)).toBeCloseTo(DEEP, 9);
    // (The audit itself is owed as ever.)
    expect(Object.keys(L.core.record.judges!.owed!)).toHaveLength(1);
  });

  it("too few devices: with two, one that lies, drops out or stays silent leaves the quick numbers, never the other's alone, and nobody can be blamed", async () => {
    for (const how of ["lies", "drops", "silent"] as const) {
      const L = match({ k: 2 });
      await L.judgeNext();
      L.serve("refused");
      const [a, b] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
      answer(L, a);
      if (how === "lies") answer(L, b, deep(b, 0.2));
      else if (how === "drops") L.core.disconnect(b.id);
      else {
        L.advance(JUDGES.deepWaitMs - 1);
        expect(phase(L)).toBe("scoring");
        L.advance(1);
      }
      expect(phase(L), how).toBe("reveal");
      expect(shift(L, a), how).toBeCloseTo(0, 9);
      expect(strikes(L), how).toEqual({});
      expect(L.rechecks, how).toEqual([]);
    }
  });

  it("a device that lies about a re-check: a third settles it, two alike score the round, and the liar is struck", async () => {
    for (const liar of [0, 1]) {
      const L = match();
      await L.judgeNext();
      L.serve("refused");
      const asks = L.rechecks.splice(0);
      for (const [i, a] of asks.entries()) answer(L, a, deep(a, i === liar ? 0.2 : 0));
      expect(phase(L)).toBe("scoring");
      const [third] = L.rechecks.splice(0) as [DeviceAsk];
      expect(asks.map((a) => a.id)).not.toContain(third.id);
      expect(third.job).toEqual(asks[0]!.job);
      answer(L, third);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, third)).toBeCloseTo(DEEP, 9);
      expect(strikes(L)).toEqual({ [asks[liar]!.id]: 1 });
    }
  });

  it("junk for a re-check is a strike, a list with a move missing is not; either way a third device is asked. One nobody asked is ignored", async () => {
    for (const [bad, struck] of [
      [(a: DeviceAsk) => deep(a).map((m) => ({ ...m, expected: 7 })), true],
      [(a: DeviceAsk) => [...deep(a), deep(a)[0]!], true],
      [(a: DeviceAsk) => deep(a).slice(1), false],
      [() => [], false],
    ] as const) {
      const L = match();
      await L.judgeNext();
      L.serve("refused");
      const [a, b] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
      const other = L.ids.find((id) => id !== a.id && id !== b.id)!;
      answer(L, { ...a, id: other });
      answer(L, a, bad(a));
      answer(L, a);
      expect(strikes(L)).toEqual(struck ? { [a.id]: 1 } : {});
      const [third] = L.rechecks.splice(0) as [DeviceAsk];
      answer(L, b);
      expect(phase(L)).toBe("scoring");
      answer(L, third);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, b)).toBeCloseTo(DEEP, 9);
    }
  });

  it("one of the two late: a third is asked at JUDGES.deepWaitMs, and either's answer completes the pair", async () => {
    for (const late of [true, false]) {
      const L = match();
      await L.judgeNext();
      L.serve("refused");
      const [a, b] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
      answer(L, a);
      L.advance(JUDGES.deepWaitMs);
      const [third] = L.rechecks.splice(0) as [DeviceAsk];
      answer(L, late ? b : third);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, a)).toBeCloseTo(DEEP, 9);
      expect(strikes(L)).toEqual({});
    }
  });

  it("one judge's answer alone scored the job (its partner silent, the server's day spent): two others re-check it; with nobody else, its own re-check alone, as its quick numbers were", async () => {
    for (const k of [4, 2]) {
      const L = match({ k });
      const [job] = await L.judgeNext((judges) => [judges[1]!]);
      // (The lone check refused, then the partner's window over: the answer is used alone.)
      for (let i = 0; i < 40 && !L.rechecks.length && phase(L) === "scoring"; i++) {
        L.serve("refused");
        L.advance(500);
      }
      const asks = L.rechecks.splice(0);
      expect(asks).toHaveLength(k === 4 ? 2 : 1);
      expect(asks.map((a) => a.id)).not.toContain(job!.judges[1]);
      if (k === 2) expect(asks[0]!.id).toBe(job!.judges[0]);
      for (const a of asks) answer(L, a);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, asks[0]!)).toBeCloseTo(DEEP, 9);
    }
  });

  it("computers before phones, at the server's own depth where they're fast enough; two accounts claiming to be computers in a lobby of phones aren't made the pair", async () => {
    const draws = async (k: number, computers: number, rounds: number) => {
      const pairs: { ids: string[]; nodes: number }[] = [];
      for (let seed = 1; seed <= rounds; seed++) {
        const L = match({ k, computers, judgeSeed: seed });
        // (Each measured at 1.2M nodes/s: 250k nodes in about 208 ms.)
        for (const d of Object.values(L.core.record.judges!.devices)) d.ms = [208];
        await L.judgeNext();
        L.serve("refused");
        pairs.push({ ids: L.rechecks.map((a) => a.id), nodes: L.rechecks[0]!.job.recheck!.recheckNodes });
      }
      return pairs;
    };
    const isComputer = (n: number) => (id: string) => Number(id.slice(1)) <= n;
    for (const p of await draws(12, 5, 8)) {
      expect(p.ids.filter(isComputer(5))).toHaveLength(2);
      expect(p.nodes).toBe(JUDGES.deepNodes);
    }
    const claimed = await draws(12, 2, 12);
    expect(claimed.filter((p) => p.ids.every(isComputer(2))).length).toBeLessThan(4);
    // (A phone in the pair: the game's own re-check at most.)
    for (const p of claimed) if (!p.ids.every(isComputer(2))) expect(p.nodes).toBe(DEFAULT_SETTINGS.recheckNodes);
  });
});
