import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, ENGINE_SERVER, JUDGES } from "@chessroyale/core";
import { legalMoves, type MoveScore } from "@chessroyale/chess";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { queueReplay, replayList, replayVerdict } from "../src/judge-replays.ts";
import { ringMatch, truth } from "./judges-ring.ts";
import { memoryDb } from "./memory-db.ts";
import type { DeviceAsk } from "./engine-fake.ts";

/**
 * Close calls the engine server can't re-check go to players' devices (lobby.ts deviceCheck; docs/decisions/2026-12-21-host-recheck.md).
 * Before, they stood on the quick numbers. A public 50 v 50 with no audits, so the engine server is asked for re-checks alone. Someone
 * whose device never judges picks a move that loses enough to be a close call, and the judges pick nothing, so none has a stake in it. `deep` is what an honest deep search says: the quick search's number for every move
 * but one (`turn`), so the numbers a round used show whether its re-check counted.
 */
const quietly = { auditShare: 0, pairAudits: Infinity };
type Match = ReturnType<typeof ringMatch>;
const match = (o: Partial<Parameters<typeof ringMatch>[0]> = {}): Match =>
  // (p1 to pk judge; the bystanders are the ids after.)
  ringMatch({ k: 4, bystanders: 1, byHand: true, timed: true, replay: true, pick: (best, id) => (Number(id.slice(1)) > (o.k ?? 4) ? best[7]! : ""), ...o, judges: { ...quietly, ...o.judges } });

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
/** The round's one job, as its judges have it. */
const jobOf = (L: Match) => Object.values(L.core.record.judges!.tasks!)[0]!.job;
/** On until the devices are asked to re-check (`refused`: the engine server refusing all it's asked, else silent), or the round is over. */
const untilAsked = (L: Match, refused = true) => {
  for (let i = 0; i < 60 && !L.rechecks.length && phase(L) === "scoring"; i++) {
    if (refused) L.serve("refused");
    if (!L.rechecks.length) L.advance(500);
  }
  return L.rechecks.splice(0);
};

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

  it("silent: devices are asked beside it at 8.5 s, in time to end as its request gives up at 12 s; its answer still comes first; with none, theirs scores the round and is replayed after, and the next goes to them at once", async () => {
    const beside = ENGINE_SERVER.requestMs - JUDGES.deepWaitMs;
    expect(beside).toBe(8_500);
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
      expect(L.replays.map((x) => x.kind)).toEqual(["recheck"]);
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
    expect(new Set(asks.map((a) => a.id)).size).toBe(2);
    expect(asks).toHaveLength(2);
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
    L.advance(ENGINE_SERVER.requestMs - JUDGES.deepWaitMs);
    const asks = L.rechecks.splice(0);
    expect(asks).toHaveLength(2);
    for (const a of asks) answer(L, a);
    L.advance(at + 14_000 - L.now);
    expect(phase(L)).toBe("reveal");
    expect(shift(L, asks[0]!)).toBeCloseTo(DEEP, 9);
    // (The audit itself is owed as ever, with the quick pair's own numbers; the re-check is replayed under its own id, and owes nothing.)
    const owed = Object.values(L.core.record.judges!.owed!);
    expect(owed).toHaveLength(1);
    expect(owed[0]!.board.expectedAfter[turn(asks[0]!)]).toBeCloseTo(truth(asks[0]!.job.fen, turn(asks[0]!)), 9);
    expect(L.replays.map((x) => x.id.endsWith("~check"))).toEqual([true]);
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

  it("a device that let a whole window pass is never asked: with too few others, the quick numbers stand at once", async () => {
    for (const marked of [false, true]) {
      const L = match({ k: 3 });
      const [job] = await L.judgeNext();
      const [stays, leaves] = job!.judges as [string, string];
      const third = L.ids.find((id) => !job!.judges.includes(id))!;
      if (marked) L.core.record.judges!.devices[third]!.quiet = true;
      L.core.disconnect(leaves);
      L.serve("refused");
      expect(L.rechecks.map((a) => a.id).sort()).toEqual(marked ? [] : [stays, third].sort());
      expect(phase(L)).toBe(marked ? "reveal" : "scoring");
    }
  });

  it("a device that lies about a re-check: two answers that differ end it, so a friend can't be called in to win it; the quick numbers stand and nobody is struck", async () => {
    for (const liar of [0, 1]) {
      const L = match();
      await L.judgeNext();
      L.serve("refused");
      const asks = L.rechecks.splice(0);
      for (const [i, a] of asks.entries()) answer(L, a, deep(a, i === liar ? 0.2 : 0));
      expect(L.rechecks).toEqual([]);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, asks[0]!)).toBeCloseTo(0, 9);
      expect(strikes(L)).toEqual({});
      expect(L.replays).toEqual([]);
    }
  });

  it("the honest device late, two friends in the lobby: nothing they send, one drawn and one not, changes a number", async () => {
    const L = match();
    await L.judgeNext();
    L.serve("refused");
    const [friend, honest] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
    const other = L.ids.find((id) => id !== friend.id && id !== honest.id)!;
    const lie = deep(friend, 0.2);
    const both = () => {
      answer(L, friend, lie);
      answer(L, { ...friend, id: other }, lie);
    };
    both();
    L.advance(JUDGES.deepWaitMs - 1);
    both();
    expect(phase(L)).toBe("scoring");
    L.advance(1);
    expect(phase(L)).toBe("reveal");
    both();
    answer(L, honest);
    expect(L.rechecks).toEqual([]);
    expect(shift(L, friend)).toBeCloseTo(0, 9);
    expect(strikes(L)).toEqual({});
    expect(L.replays).toEqual([]);
  });

  it("junk for a re-check, or a list with a move missing, ends it on the quick numbers and strikes nobody. One nobody asked is ignored", async () => {
    for (const bad of [(a: DeviceAsk) => deep(a).map((m) => ({ ...m, expected: 7 })), (a: DeviceAsk) => [...deep(a), deep(a)[0]!], (a: DeviceAsk) => deep(a).slice(1), () => []]) {
      const L = match();
      await L.judgeNext();
      L.serve("refused");
      const [a, b] = L.rechecks.splice(0) as [DeviceAsk, DeviceAsk];
      const other = L.ids.find((id) => id !== a.id && id !== b.id)!;
      answer(L, { ...a, id: other });
      answer(L, b);
      expect(phase(L)).toBe("scoring");
      answer(L, a, bad(a));
      expect(L.rechecks).toEqual([]);
      expect(phase(L)).toBe("reveal");
      expect(shift(L, b)).toBeCloseTo(0, 9);
      expect(strikes(L)).toEqual({});
    }
  });

  it("nobody re-checks a move he has a stake in: a device whose own pick is among them is never asked; fewer than two left, the quick numbers stand", async () => {
    // (p1 picks a close call, or the best move, which is searched with them; with p2 to p4 free, two of those are asked.)
    for (const own of [7, 0]) for (const free of [3, 1]) {
      const L = match({ k: 1 + free, bystanders: 6, pick: (best, id) => (id === "p1" ? best[own]! : Number(id.slice(1)) > 1 + free ? best[7]! : "") });
      await L.judgeNext();
      const { fen, picks } = jobOf(L);
      const flagged = L.serverAsks[0]!.moves;
      expect(flagged).toContain(picks.sort((a, b) => truth(fen, a) - truth(fen, b))[0]);
      expect(flagged[0]).toBe(legalMoves(fen).sort((a, b) => truth(fen, b) - truth(fen, a))[0]);
      L.serve("refused");
      const asks = L.rechecks.splice(0);
      if (free === 1) {
        expect(asks).toEqual([]);
        expect(phase(L)).toBe("reveal");
        for (const m of flagged) expect(L.last("p1", "reveal")!.expectedAfter[m] ?? truth(fen, m)).toBeCloseTo(truth(fen, m), 9);
        continue;
      }
      expect(asks).toHaveLength(2);
      expect(asks.map((a) => a.id)).not.toContain("p1");
      answer(L, asks[0]!);
      // ("My pick was the best", from someone never asked: ignored.)
      answer(L, { ...asks[0]!, id: "p1" }, asks[0]!.job.again!.map((move) => ({ move, expected: move === picks[0] ? 1 : 0 })));
      expect(phase(L)).toBe("scoring");
      answer(L, asks[1]!);
      expect(shift(L, asks[0]!)).toBeCloseTo(DEEP, 9);
    }
  });

  it("no round waits for a re-check past its own 15 s: devices that stay silent, whenever the job settles and whatever the server does", async () => {
    for (const settled of [0, 5_000, 9_000, 13_000]) for (const refused of [true, false]) {
      const L = match();
      const t0 = L.now;
      let judges: string[] = [];
      while (!judges.length) judges = (await L.judgeNext((j) => (settled ? j : [])))[0]!.judges;
      const at = Object.values(L.core.record.judges!.tasks!)[0]!.sentAt;
      expect(at).toBeGreaterThanOrEqual(t0);
      if (settled) {
        L.advance(at + settled - L.now);
        for (const id of judges) await L.answerLate(id);
      }
      const served = L.now;
      if (refused) L.serve("refused");
      while (phase(L) === "scoring") L.advance(100);
      // (Refused: over by the round's 15 s. A silent server: by its own 14 s from when it was asked, as before.)
      expect(L.now - at, `${settled} ${refused}`).toBeLessThanOrEqual(refused ? 15_000 : Math.max(15_000, served - at + 14_000));
      expect(L.rechecks.length > 0, `${settled} ${refused}`).toBe(settled <= 9_000);
      expect(strikes(L)).toEqual({});
    }
  });

  it("silent, the quick numbers settling late and the lobby's alarm 40 ms late too: the devices are still asked", async () => {
    // (At 1.5 s the server's 12 s come first; at 4 s, the round's 15.)
    for (const [settled, beside] of [[1_500, 10_000], [4_000, 11_000]] as const) {
      const L = match();
      const [job] = await L.judgeNext((j) => j);
      const { sentAt } = Object.values(L.core.record.judges!.tasks!)[0]!;
      L.advance(sentAt + settled - L.now);
      for (const id of job!.judges) await L.answerLate(id);
      L.advance(sentAt + beside - 1 - L.now);
      expect(L.rechecks).toEqual([]);
      L.advance(41);
      const asks = L.rechecks.splice(0);
      expect(asks, `${settled}`).toHaveLength(2);
      for (const a of asks) answer(L, a);
      L.serve("none");
      expect(phase(L)).toBe("reveal");
      expect(shift(L, asks[0]!)).toBeCloseTo(DEEP, 9);
    }
  });

  /** A round judged by one device alone (its partner silent), the server's day spent, on to the devices' re-check of it (or its end). */
  const judgedAlone = async (o: Partial<Parameters<typeof ringMatch>[0]>) => {
    const L = match(o);
    const [job] = await L.judgeNext((judges) => [judges[1]!]);
    const { fen, picks } = jobOf(L);
    // (The lone check refused, then the partner's window over: the answer is used alone.)
    return { L, job: job!, fen, picks, asks: untilAsked(L) };
  };

  it("one judge's answer alone scored the job (its partner silent, the server's day spent): the round has had its time, so nobody re-checks it", async () => {
    const { L, asks } = await judgedAlone({ k: 4 });
    expect(asks).toEqual([]);
    expect(phase(L)).toBe("reveal");
  });

  it("one device left: honest quick numbers, then a lie in its own re-check, moves nothing (it was never asked): what scored the round is what's kept for its replay", async () => {
    const { L, job, fen, picks, asks } = await judgedAlone({ k: 2, judges: { auditShare: 1 } });
    // (Before: asked for its own re-check, which counted alone while the replay and the late comparison kept its quick numbers.)
    for (const a of asks) answer(L, a, deep(a, 0.25));
    for (const m of picks) L.core.message(job.judges[0]!, { t: "judgedDeep", key: L.core.record.round!.key, id: `${job.id}~check`, deep: [{ move: m, expected: 1 }] });
    expect(phase(L)).toBe("reveal");
    expect(asks).toEqual([]);
    expect(L.replays.map((r) => r.kind)).toEqual(["lone"]);
    const used = L.last("p1", "reveal")!.expectedAfter;
    for (const m of picks) {
      expect(used[m]).toBeCloseTo(truth(fen, m), 9);
      expect(L.replays[0]!.board.expectedAfter[m]).toBe(used[m]);
    }
  });

  it("two accounts working together, honest until a re-check and alike in a lie there: it's on the replay queue as they said it, over budget or silent, and strikes both; an honest pair's strikes nobody", async () => {
    for (const out of ["refused", "silent"] as const) for (const lies of [true, false]) {
      const L = match({ k: 2, judges: { auditShare: 1 } });
      await L.judgeNext();
      const asks = untilAsked(L, out === "refused");
      expect(asks).toHaveLength(2);
      // (The lie: the best of the moves asked thrown away, the one that turns the best by far.)
      const best = (a: DeviceAsk) => a.job.again!.reduce((x, y) => (truth(a.job.fen, y) > truth(a.job.fen, x) ? y : x));
      const said = (a: DeviceAsk) => (lies ? a.job.again!.map((move) => ({ move, expected: move === best(a) ? 0 : 1 })) : deep(a));
      for (const a of asks) answer(L, a, said(a));
      while (phase(L) === "scoring") L.advance(500);
      const [kept, ...more] = L.replays.filter((r) => r.kind === "recheck");
      expect(more).toEqual([]);
      expect(kept!.board.expectedAfter).toEqual(Object.fromEntries(said(asks[0]!).map((m) => [m.move, m.expected])));
      expect(kept!.moves).toEqual(asks[0]!.job.again);
      expect([...kept!.accounts].sort()).toEqual(["u1", "u2"]);
      expect(L.core.record.unaudited?.[asks[0]!.id]).toBeUndefined();
      // Replayed on the residents' host with the engine server's own numbers.
      const { sql } = memoryDb();
      await ensureSchema(sql);
      const accounts = [(await createGuest(sql, 1, "Ann")).user.id, (await createGuest(sql, 1, "Bo")).user.id];
      await queueReplay(sql, { ...kept!, accounts }, 1);
      const [ask] = (await replayList(sql, 10, 2)).jobs;
      const verdict = await replayVerdict(sql, { id: ask!.id, answers: ask!.searches.map((q) => q.moves.map((move) => ({ move, expected: truth(ask!.fen, move) }))) }, 3);
      expect(verdict, `${out} ${lies}`).toMatchObject({ ok: true, struck: 0, ...(lies ? { again: true } : {}) });
      // (Too far off: run again on the devices' own build at their node count, which an honest re-check matches.)
      const own = (await replayList(sql, 10, 4)).own;
      expect(own.map((x) => x.job.again)).toEqual(lies ? [kept!.moves] : []);
      for (const x of own) expect(await replayVerdict(sql, { id: x.id, report: { top: [], extra: [], deep: x.job.again!.map((move) => ({ move, expected: truth(x.job.fen, move) })) }, engine: duelJudgeVersion() }, 5)).toMatchObject({ ok: true, struck: 2 });
      const notes = await sql.all<{ reason: string }>("SELECT reason FROM fairplay_log WHERE by = 'judges'");
      expect(notes).toHaveLength(lies ? 2 : 0);
      for (const n of notes) expect(n.reason).toContain("its re-check of close calls on");
    }
  });

  it("every re-check used is replayed, whatever the audits' share; one that isn't used (two that differ) is not", async () => {
    for (const alike of [true, false]) {
      const L = match();
      await L.judgeNext();
      const [a, b] = untilAsked(L) as [DeviceAsk, DeviceAsk];
      answer(L, a);
      answer(L, b, deep(b, alike ? 0 : 0.2));
      while (phase(L) === "scoring") L.advance(500);
      expect(L.replays.map((x) => x.kind)).toEqual(alike ? ["recheck"] : []);
    }
  });

  it("a re-check nobody could check later is never made, and the quick numbers stand: no replay queue, a friends' lobby, or fewer than two devices with an account", async () => {
    for (const why of ["no queue", "friends", "accounts"] as const) {
      const L = match(why === "no queue" ? { replay: false } : {});
      if (why === "friends") L.core.record.auto = undefined;
      if (why === "accounts") for (const id of ["p2", "p3", "p4"]) delete L.core.record.accounts![id];
      await L.judgeNext();
      const { fen, picks } = jobOf(L);
      L.serve("refused");
      expect(L.rechecks, why).toEqual([]);
      expect(phase(L), why).toBe("reveal");
      for (const m of picks) expect(L.last("p1", "reveal")!.expectedAfter[m]).toBeCloseTo(truth(fen, m), 9);
    }
  });

  it("two accounts that say they're computers, or whose answers come at once, are drawn no more often than any two; two computers search at the server's own depth where they're fast enough", async () => {
    const claim = (id: string) => Number(id.slice(1)) <= 2;
    // (Eleven devices measured at 1.2M nodes/s, 250k nodes in about 208 ms; the first two by `ms`.)
    const play = async (computers: number, ms = 208) => {
      const L = match({ k: 11, computers });
      for (const [id, d] of Object.entries(L.core.record.judges!.devices)) Object.assign(d, { ms: [claim(id) ? ms : 208], nps: 3_000_000 });
      await L.judgeNext();
      return L;
    };
    for (const L of [await play(2), await play(0, 1)]) {
      const t = Object.values(L.core.record.judges!.tasks!)[0]!;
      const again = L.serverAsks[0]!.moves;
      const core = L.core as unknown as { drawCheckers(t: unknown, moves: string[]): string[] };
      const pairs = Array.from({ length: 2_000 }, () => core.drawCheckers(t, again));
      // (By chance: 2 of 11 places, 18%, and the pair themselves one time in 55, 2%.)
      expect(pairs.flat().filter(claim).length / 4_000).toBeLessThan(0.23);
      expect(pairs.filter((x) => x.every(claim)).length / 2_000).toBeLessThan(0.05);
    }
    // (A phone in the pair: the game's own re-check at most.)
    for (const [computers, nodes] of [[11, JUDGES.deepNodes], [0, DEFAULT_SETTINGS.recheckNodes]] as const) {
      const L = await play(computers);
      L.serve("refused");
      expect(L.rechecks[0]!.job.recheck!.recheckNodes).toBe(nodes);
    }
  });

  it("the depth goes by the slower of a device's two speeds: answers ready before the job came read as millions of nodes a second", async () => {
    const nodes = async (ms: number, nps: number) => {
      const L = match();
      for (const d of Object.values(L.core.record.judges!.devices)) Object.assign(d, { ms: [ms], nps });
      await L.judgeNext();
      L.serve("refused");
      return L.rechecks[0]!.job.recheck!.recheckNodes;
    };
    // (250k nodes in 80 ms, from a phone that said 200k a second; and one that claims 3M a second but takes a second over its jobs.)
    expect(await nodes(80, 200_000)).toBe(500_000);
    expect(await nodes(1_000, 3_000_000)).toBe(600_000);
  });
});
