import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY, SQUADS, SQUADS_LOBBY } from "@chessroyale/core";
import { HELD_LINE, WOULD_HOLD, foundBest, matchSignals, skipReason, type FairMove } from "@chessroyale/anticheat";
import { applyMove, type MoveScore } from "@chessroyale/chess";
import { halfDuties, squadsLegalMoves, type SquadsMatch } from "@chessroyale/chess/squads";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { caseDetail, caseLine, fairPlayDigest, handleAdmin } from "../src/admin.ts";
import { caseOf, relevel } from "../src/fairplay.ts";
import { fallbackTop } from "../src/squads-bots.ts";
import { fileNow } from "../src/fairplay-file.ts";
import { fairBoards, fairMoveOf, positionAfter, type FairBoard } from "../src/squads-fair.ts";
import { type FairAsk, type LiveMatch, type SquadsReward } from "../src/squads-lobby.ts";
import { squadsLobby } from "./squads-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ serverScoreAt: async () => null }));
const { heldUntil, writeReward, writeRewardQueue } = await import("../src/squads-do.ts");

/**
 * Squads' fair play (docs/decisions/2026-12-02-squads-fairplay.md): every person's pick recorded as a 50 v 50 pick is, judged on
 * players' devices (the top moves, then the position after a pick outside them), with Squads' own skips (a Stockfish token's lines,
 * blocks that took moves away, a teammate's pick first, the test controls), never on their own party's devices alone, and written with
 * their result, where the existing crowd-mode score reads it and the review page shows it.
 */

type Lobby = ReturnType<typeof squadsLobby>;
const mineIn = (lm: LiveMatch, id: string) => lm.m.sides.some((x) => x.seats.includes(id));

/**
 * A Pairs test lobby (round 2), recorded as a real lobby's from its first half (a test lobby records nothing): a party of four people
 * in one squad, A to D (their devices take work when `party`), and Sol on their own, whose device takes work unless `sol` is false;
 * with `tia`, Tia on her own too, whose device takes work (Sol and Tia both outside the party's match). Everyone signed in (an account
 * each: only accounts' picks are recorded) unless `guest` names one by letter. `buy`: A buys a Stockfish token for the squad in the
 * shop (Mercenary).
 */
function pairsLobby(opts: { mode?: "classic" | "mercenary"; party?: boolean; sol?: boolean; tia?: boolean; buy?: boolean; guest?: string } = {}) {
  const mode = opts.mode ?? "classic";
  const L = squadsLobby({ seed: 7, test: { start: 1, mode }, fillInMs: 5_000 });
  L.core.reserve([{ size: 4, pass: "four" }], 60_000);
  const account = (n: string) => (opts.guest === n ? {} : { userId: `u-${n}` });
  const party = ["A", "B", "C", "D"].map((n) => L.join(n, { party: "four", ...account(n) }));
  const sol = L.join("Sol", account("Sol"));
  const tia = opts.tia ? L.join("Tia", account("Tia")) : "";
  if (opts.sol !== false) L.core.message(sol, { t: "speed", nps: 2_000_000 });
  if (tia) L.core.message(tia, { t: "speed", nps: 1_500_000 });
  if (opts.party) party.forEach((id, i) => L.core.message(id, { t: "speed", nps: 1_000_000 + i }));
  L.runUntil(() => L.core.allMatches().some((m) => mineIn(m, party[0]!)), 10 * 60_000, "the bracket");
  const lm = L.core.allMatches().find((m) => mineIn(m, party[0]!))!;
  if (opts.buy) L.core.message(party[0]!, { t: "buy", item: "stockfish" });
  L.runUntil(() => lm.state === "half", 10 * 60_000, "the first half");
  delete L.core.record.test;
  const duties = halfDuties(lm.m).duties.filter((d) => party.includes(d.players[0]!));
  const duty = duties.find((d) => d.players.includes(party[0]!))!;
  const choose = (id: string, move: string) => {
    L.core.message(id, { t: "choose", key: lm.key, seq: lm.half!.seq, move });
    L.core.message(id, { t: "lock", key: lm.key, seq: lm.half!.seq });
  };
  return { L, party, sol, tia, lm, duty, duties, fen: lm.m.boards[duty.board]!.fen, choose };
}

/**
 * A device that answers every job it's been given, each once: `top` for a position (null: the quick look's moves, as any honest
 * device's), and only the jobs `take` takes.
 */
function device(L: Lobby, id: string, top: (fen: string) => MoveScore[] | null = () => null, take: (jobId: string) => boolean = () => true) {
  const done = new Set<string>();
  return () => {
    for (let more = true; more; ) {
      more = false;
      for (const j of L.all(id, "botWork").flatMap((w) => w.jobs)) {
        if (done.has(j.id) || !take(j.id)) continue;
        done.add(j.id);
        more = true;
        L.core.message(id, { t: "botTop", id: j.id, top: top(j.fen) ?? fallbackTop(j.fen, j.n) });
      }
    }
  };
}

const fairJobsSent = (L: Lobby, id: string) => L.all(id, "botWork").flatMap((w) => w.jobs).filter((j) => j.id.includes("/f/"));
const plyOf = (fen: string) => (Number(fen.split(" ")[5]) - 1) * 2 + (fen.split(" ")[1] === "b" ? 1 : 0);

describe("Squads fair play in the lobby: each person's pick, judged on another party's device", () => {
  it("a pick is recorded as a 50 v 50 pick is: the judge's best, its loss, the top moves, no crowd, its time", () => {
    const { L, party, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y, z] = squadsLegalMoves(fen) as [string, string, string];
    L.advance(3_000);
    choose(p, x);
    L.advance(2_000);
    choose(q, y);
    const at = { ...lm.half!.at };
    const top = [
      { move: x, expected: 0.6 },
      { move: z, expected: 0.55 },
      { move: y, expected: 0.5 },
    ];
    const answer = device(L, sol, (f) => (f === fen ? top : null));
    L.runUntil(() => (answer(), L.core.fairMoves(p).length > 0), 10 * 60_000, "the pick recorded");
    // Asked of Sol's device (another party's), as a bot's work is: the position, the bots' search.
    expect(fairJobsSent(L, sol)[0]).toMatchObject({ id: `${lm.key}/f/1`, fen, n: SQUADS.bots.candidates, nodes: SQUADS_LOBBY.botWork.nodes });
    // Nobody in the party has a device: none of theirs was asked.
    for (const id of party) expect(fairJobsSent(L, id)).toEqual([]);
    const base = { ply: plyOf(fen), fen, best: x, bestExp: 0.6, near: 1, gap: 5, crowd: 0, crowdFound: 0, away: 0, legal: squadsLegalMoves(fen).length, top: [x, z, y] };
    expect(L.core.fairMoves(p)).toEqual([{ ...base, move: x, loss: 0, thinkMs: at[p] }]);
    expect(L.core.fairMoves(q)).toEqual([{ ...base, move: y, loss: 10, thinkMs: at[q] }]);
    expect(at[q]! - at[p]!).toBe(2_000);
    // Recorded once: the board's work is done.
    expect(lm.fair).toBeUndefined();
    expect(L.core.record.fairV).toBe(1);
  }, 60_000);

  it("a pick outside the top moves is scored from the position after it (the mover's expected score is 1 less the reply's)", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y, z] = squadsLegalMoves(fen) as [string, string, string];
    choose(p, x);
    choose(q, y);
    const after = applyMove(fen, y);
    const reply = squadsLegalMoves(after)[0]!;
    const answer = device(L, sol, (f) =>
      f === fen
        ? [
            { move: x, expected: 0.6 },
            { move: z, expected: 0.55 },
          ]
        : f === after
          ? [{ move: reply, expected: 0.7 }]
          : null,
    );
    L.runUntil(() => (answer(), L.core.fairMoves(q).length > 0), 10 * 60_000, "the pick recorded");
    expect(fairJobsSent(L, sol).map((j) => [j.id, j.fen])).toEqual([
      [`${lm.key}/f/1`, fen],
      [`${lm.key}/f/1/${y}`, after],
    ]);
    expect(L.core.fairMoves(q)[0]).toMatchObject({ move: y, best: x, loss: 30, gap: 5, top: [x, z, y] });
    expect(L.core.fairMoves(p)[0]).toMatchObject({ move: x, loss: 0 });
  }, 60_000);

  it("a pick outside the top moves whose position after goes unjudged is still recorded, the top's lowest a lower bound on its loss (the review's M1)", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y, z] = squadsLegalMoves(fen) as [string, string, string];
    choose(p, x);
    choose(q, y);
    // Sol's device gives the top moves (q's pick outside them) and never answers for the position after q's pick (a locked phone).
    const top = [
      { move: x, expected: 0.6 },
      { move: z, expected: 0.52 },
    ];
    const answer = device(L, sol, (f) => (f === fen ? top : null), (id) => id !== `${lm.key}/f/1/${y}`);
    L.runUntil(() => (answer(), L.core.fairMoves(p).length > 0), 10 * 60_000, "the board recorded");
    expect(fairJobsSent(L, sol).map((j) => j.id)).toEqual([`${lm.key}/f/1`, `${lm.key}/f/1/${y}`]);
    // q's miss stays on the record: at least the 8 points the lowest top move gives away, never a find. (Before: dropped, while p's find
    // was kept.)
    expect(L.core.fairMoves(q)).toEqual([expect.objectContaining({ move: y, best: x, loss: 8, top: [x, z] })]);
    expect(foundBest(L.core.fairMoves(q)[0]!)).toBe(false);
    expect(L.core.fairMoves(p)).toEqual([expect.objectContaining({ move: x, loss: 0 })]);
  }, 60_000);

  it("fair play's work goes to idle devices only, one job each at a time, so the bots' work never waits for it; the rest wait their turn", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y, z] = squadsLegalMoves(fen) as [string, string, string];
    choose(p, x);
    choose(q, y);
    // The top moves leave both picks out: two positions after them to score, and one device.
    const tops = device(L, sol, (f) => (f === fen ? [{ move: z, expected: 0.6 }] : null), (id) => !id.startsWith(`${lm.key}/f/1/`));
    L.runUntil(() => (tops(), !!lm.fair?.[1]?.after), 10 * 60_000, "the top moves in");
    tops();
    const [a, b] = [x, y].sort() as [string, string];
    expect(fairJobsSent(L, sol).map((j) => j.id)).toEqual([`${lm.key}/f/1`, `${lm.key}/f/1/${a}`]);
    expect(lm.fair![1]!.after![b]!.queued).toBe(true);
    // Once its device has answered, the next goes out.
    const answer = device(L, sol);
    L.runUntil(() => (answer(), !lm.fair), 60_000, "both picks scored");
    expect(fairJobsSent(L, sol).map((j) => j.id)).toEqual([`${lm.key}/f/1`, `${lm.key}/f/1/${a}`, `${lm.key}/f/1/${b}`]);
    expect(L.core.fairMoves(p)[0]).toMatchObject({ move: x, best: z });
    expect(L.core.fairMoves(q)[0]).toMatchObject({ move: y, best: z });
  }, 60_000);
});

describe("Squads fair play: Squads' own skips", () => {
  it("a pick a teammate on the same move had made first is recorded and never counts (it may be theirs); the first one counts", () => {
    const { L, sol, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const x = squadsLegalMoves(fen)[0]!;
    choose(p, x);
    L.advance(1_500);
    // (The same move as the partner's: Classic's same-move token.)
    choose(q, x);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.fairMoves(q).length > 0), 10 * 60_000, "the picks recorded");
    const [mp, mq] = [L.core.fairMoves(p)[0]!, L.core.fairMoves(q)[0]!];
    expect(mp.teammate).toBeUndefined();
    expect(mq.teammate).toBe(true);
    expect(skipReason(mq)).toBe("teammate");
    expect(skipReason({ ...mp, ply: 30, legal: 30, bestExp: 0.5, gap: 1 })).toBeNull();
  }, 60_000);

  it("a pick with a Stockfish token's lines on the picker's screen is engineToken; their partner, who didn't see them, counts", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby({ mode: "mercenary", buy: true });
    const [p, q] = duty.players as [string, string];
    L.core.message(p, { t: "assist", key: lm.key, seq: lm.half!.seq });
    expect(L.last(p, "assist")!.use.shownTo).toEqual([p]);
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.fairMoves(q).length > 0), 10 * 60_000, "the picks recorded");
    expect(L.core.fairMoves(p)[0]).toMatchObject({ move: x, engineToken: true });
    expect(skipReason(L.core.fairMoves(p)[0]!)).toBe("engineToken");
    expect(L.core.fairMoves(q)[0]!.engineToken).toBeUndefined();
  }, 60_000);

  it("an admin (the test controls' Cheat lines, which never reach the server) isn't recorded; their partner is", () => {
    const { L, sol, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    // (An admin, as they connected.)
    L.core.record.humans.find((h) => h.id === p)!.admin = true;
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.fairMoves(q).length > 0), 10 * 60_000, "the partner recorded");
    expect(L.core.fairMoves(p)).toEqual([]);
  }, 60_000);

  it("only people with an account are recorded (nowhere to write a guest's): their partner is (the review's m5)", () => {
    const { L, party, sol, duty, fen, choose } = pairsLobby({ guest: "A" });
    const guest = party[0]!;
    const [p, q] = duty.players as [string, string];
    const other = p === guest ? q : p;
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.fairMoves(other).length > 0), 10 * 60_000, "the partner recorded");
    expect(L.core.record.fair?.[guest]).toBeUndefined();
  }, 60_000);

  it("resigning with a pick still with the judge: the result is queued with its time and waits for it (fairOpen), then goes with it (the known gap)", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    L.runUntil(() => !!lm.fair?.[1], 10 * 60_000, "the board asked");
    L.core.message(p, { t: "leave" });
    expect(L.core.record.rewardQueue.find((r) => r.playerId === p)).toMatchObject({ resigned: true, queuedAt: L.now });
    expect(L.core.fairOpen(p)).toBe(true);
    expect(L.core.fairOpen(sol)).toBe(false);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), !lm.fair), 60_000, "the board judged");
    expect(L.core.fairOpen(p)).toBe(false);
    expect(L.core.fairMoves(p)).toEqual([expect.objectContaining({ move: x })]);
  }, 60_000);

  it("a pick judged after its person's result was written goes nowhere: the record doesn't grow again (the review's m5)", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    L.runUntil(() => !!lm.fair?.[1], 10 * 60_000, "the board asked");
    L.core.message(p, { t: "leave" });
    // (Written meanwhile, the hold run out: out of the queue, as the lobby's object takes it.)
    expect(L.core.takeRewards().map((r) => r.playerId)).toEqual([p]);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), !lm.fair), 60_000, "the board judged");
    expect(L.core.fairMoves(q)).toEqual([expect.objectContaining({ move: y })]);
    expect(L.core.record.fair?.[p]).toBeUndefined();
  }, 60_000);

  it("a test lobby records nothing: no fair-play work at all", () => {
    const L = squadsLobby({ seed: 7, test: { start: 1 }, fillInMs: 5_000 });
    L.core.reserve([{ size: 4, pass: "four" }], 60_000);
    const party = ["A", "B", "C", "D"].map((n) => L.join(n, { party: "four" }));
    const sol = L.join("Sol");
    L.core.message(sol, { t: "speed", nps: 2_000_000 });
    for (const id of party) L.players.add(id);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.allMatches().some((m) => mineIn(m, party[0]!) && m.m.turn >= 2)), 30 * 60_000, "two turns");
    expect(fairJobsSent(L, sol)).toEqual([]);
    expect(L.core.allMatches().every((m) => !m.fair)).toBe(true);
    expect(L.core.record.fair).toBeUndefined();
  }, 60_000);
});

describe("Squads fair play: never on their own party's devices alone", () => {
  it("with only their own party's devices up, their picks aren't even asked (nothing those devices say could count)", () => {
    const { L, party, lm, duty, fen, choose } = pairsLobby({ sol: false, party: true });
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    const answers = party.map((id) => device(L, id));
    L.runUntil(() => (answers.forEach((a) => a()), lm.state === "show"), 10 * 60_000, "the half played");
    answers.forEach((a) => a());
    expect(lm.fair).toBeUndefined();
    for (const id of party) expect(fairJobsSent(L, id)).toEqual([]);
    expect(L.core.fairMoves(p)).toEqual([]);
  }, 60_000);

  it("their own party's devices are never asked, so a late answer from one can't take their picks off the record (the review's M2)", () => {
    const { L, party, sol, lm, duty, fen, choose } = pairsLobby({ party: true });
    const [p, q] = duty.players as [string, string];
    const [x, y, z] = squadsLegalMoves(fen) as [string, string, string];
    choose(p, x);
    choose(q, y);
    // Sol's device gives the top moves at once (q's pick outside them) and the position after q's pick only once they're settled; the
    // party's devices do the bots' work, and would answer fair play's only as late as they can.
    let ask: FairAsk | undefined;
    const settled = () => !!ask?.top.how;
    const solAll = device(L, sol, (f) => (f === fen ? [{ move: x, expected: 0.6 }, { move: z, expected: 0.55 }] : null), (id) => !id.startsWith(`${lm.key}/f/1/`) || settled());
    const answers = party.map((id) => device(L, id, () => null, (j) => !j.includes("/f/") || settled()));
    L.runUntil(() => ((ask ??= lm.fair?.[1]), solAll(), answers.forEach((a) => a()), !!ask && !lm.fair), 10 * 60_000, "the board recorded");
    for (const id of party) expect(fairJobsSent(L, id)).toEqual([]);
    // Sol's alone (the only other party up), and its word stands: settled on Sol's answer, as it stood then.
    expect(ask!.top).toMatchObject({ devices: [sol], how: "one", by: [sol] });
    expect(fairJobsSent(L, sol).map((j) => j.id)).toEqual([`${lm.key}/f/1`, `${lm.key}/f/1/${y}`]);
    expect(L.core.fairMoves(p)).toEqual([expect.objectContaining({ move: x, best: x, loss: 0 })]);
    expect(L.core.fairMoves(q)).toEqual([expect.objectContaining({ move: y })]);
  }, 60_000);

  it("asked of two other parties' devices, it waits for both (up to answerMs); then one's word stands for them, being another party's", () => {
    const { L, sol, tia, lm, duty, fen, choose } = pairsLobby({ tia: true });
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    // Tia's device does the bots' work and never answers fair play's.
    const solAll = device(L, sol);
    const tiaBots = device(L, tia, () => null, (id) => !id.includes("/f/"));
    L.runUntil(() => (solAll(), tiaBots(), !!lm.fair?.[1] && fairJobsSent(L, tia).length > 0), 10 * 60_000, "the board asked");
    const job = lm.fair![1]!.top;
    expect([...job.devices].sort()).toEqual([sol, tia].sort());
    solAll();
    // Past the bots' grace, still waiting for Tia's answer (it isn't urgent).
    L.advance(SQUADS_LOBBY.botWork.graceMs * 3);
    expect(lm.fair?.[1]?.top.how).toBeUndefined();
    L.runUntil(() => (solAll(), tiaBots(), !lm.fair), 60_000, "settled without Tia");
    expect(job).toMatchObject({ how: "one", by: [sol] });
    expect(L.core.fairMoves(p)).toEqual([expect.objectContaining({ move: x })]);
    expect(L.core.fairMoves(q)).toEqual([expect.objectContaining({ move: y })]);
  }, 60_000);

  it("a board's bot work that took a twin's answer is never reused for fair play: devices judge it (the review's m3)", () => {
    const { L, sol, lm, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    // (As if a bot sat at this board: its work followed a twin in another match, with no devices of its own to say whose word it is.)
    const half = lm.half!;
    const twinTop = [
      { move: x, expected: 0.6 },
      { move: y, expected: 0.5 },
    ];
    half.work[duty.board] = { id: `${lm.key}/${half.seq}/${duty.board}`, fen, devices: [], sentAt: 0, answers: {}, follows: "r1m0/0/0", how: "agreed", top: twinTop };
    choose(p, x);
    choose(q, y);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.fairMoves(p).length > 0), 10 * 60_000, "the picks recorded");
    expect(fairJobsSent(L, sol)[0]).toMatchObject({ id: `${lm.key}/f/1`, fen });
  }, 60_000);

  it("a board's bot work settled on another party's word is reused, though a picker's own party's device answered it after: whose word it rests on is read as it was settled (`by`; the delta review's N1)", () => {
    const { L, party, sol, lm, duty, fen, choose } = pairsLobby({ party: true });
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    // (As if a bot sat at this board: its work settled on Sol's answer alone, then a device of the pickers' own party answered it too,
    // before the half was played.)
    const half = lm.half!;
    const top = [
      { move: x, expected: 0.6 },
      { move: y, expected: 0.5 },
    ];
    const late = party.find((id) => id !== p && id !== q)!;
    half.work[duty.board] = { id: `${lm.key}/${half.seq}/${duty.board}`, fen, devices: [sol, late], sentAt: 0, answers: { [sol]: top, [late]: top }, how: "one", by: [sol], top };
    choose(p, x);
    choose(q, y);
    const answers = [sol, ...party].map((id) => device(L, id));
    L.runUntil(() => (answers.forEach((a) => a()), L.core.fairMoves(p).length > 0), 10 * 60_000, "the picks recorded");
    // Its numbers stand for both pickers (Sol's word, as settled): nothing asked of any device.
    for (const id of [sol, ...party]) expect(fairJobsSent(L, id)).toEqual([]);
    expect(L.core.fairMoves(p)).toEqual([expect.objectContaining({ move: x, best: x, loss: 0, gap: 10 })]);
    expect(L.core.fairMoves(q)).toEqual([expect.objectContaining({ move: y, best: x, loss: 10 })]);
  }, 60_000);
});

describe("Squads fair play never costs the bots' work", () => {
  it("wrong answers to fair play's work stop only that device's fair-play work, never the bots' (the review's m1)", () => {
    const { L, party, sol, lm } = pairsLobby();
    for (const id of party) L.players.add(id);
    // Sol's device answers the bots' work honestly and fair play's with answers that don't hold together.
    const seen = new Set<string>();
    const answer = () => {
      for (const j of L.all(sol, "botWork").flatMap((w) => w.jobs)) {
        if (seen.has(j.id)) continue;
        seen.add(j.id);
        L.core.message(sol, { t: "botTop", id: j.id, top: j.id.includes("/f/") ? [] : fallbackTop(j.fen, j.n) });
      }
    };
    L.runUntil(() => (answer(), (L.core.record.devices[sol]!.fairStrikes ?? 0) >= 2), 30 * 60_000, "two wrong answers");
    const botJobs = () => L.all(sol, "botWork").flatMap((w) => w.jobs).filter((j) => !j.id.includes("/f/")).length;
    const [turn, before] = [lm.m.turn, botJobs()];
    L.runUntil(() => (answer(), lm.m.turn >= turn + 4 || !!lm.m.result), 30 * 60_000, "four more turns");
    // Still doing the bots' work (no strike there); no more fair play's.
    expect(L.core.record.devices[sol]!.strikes).toBe(0);
    expect(botJobs()).toBeGreaterThan(before);
    expect(fairJobsSent(L, sol)).toHaveLength(2);
    expect(L.core.allMatches().every((m) => !m.fair)).toBe(true);
  }, 60_000);

  it("a device holding fair play's work is asked for the bots' work after the others in its place (the review's m2)", () => {
    const { L, sol, tia, lm, duty, fen, choose } = pairsLobby({ tia: true });
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    expect(mineIn(lm, sol) || mineIn(lm, tia)).toBe(false);
    choose(p, x);
    choose(q, y);
    // Tia answers everything; Sol everything but fair play's: Sol holds the board's job.
    const tiaAll = device(L, tia);
    const solBots = device(L, sol, () => null, (id) => !id.includes("/f/"));
    L.runUntil(() => (tiaAll(), solBots(), !!lm.fair?.[1]?.top.answers[tia]), 10 * 60_000, "Tia's answer in");
    expect(lm.fair![1]!.top.devices).toContain(sol);
    // (Tia has done far more work: on every other count she'd come after Sol.)
    L.core.record.devices[tia]!.jobs += 1_000;
    const pick = () => (L.core as unknown as { pickDevices(lm: LiveMatch, n: number): string[] }).pickDevices(lm, 1);
    expect(pick()).toEqual([tia]);
    // Its fair-play job answered, Sol is first again.
    device(L, sol)();
    expect(pick()).toEqual([sol]);
  }, 60_000);
});

describe("Squads fair play, pure (squads-fair.ts)", () => {
  // (A Pairs match's first half, the party's board: from the lobby above, made once.)
  let made: ReturnType<typeof pairsLobby> | null = null;
  const world = () => {
    made ??= pairsLobby();
    const { lm, duty } = made;
    const m: SquadsMatch = lm.m;
    const fen = m.boards[duty.board]!.fen;
    const [p, q] = duty.players as [string, string];
    const [x, y, z] = squadsLegalMoves(fen) as [string, string, string];
    return { m, duty, fen, p, q, x, y, z };
  };
  const inputs = (choices: Record<string, string>) => ({ choices, locked: {}, blocks: [] });

  it("a person's own choice only: a choice nobody made by hand (a bot playing their seat) isn't theirs; whose to record decides", () => {
    const { m, duty, fen, p, q, x, y } = world();
    const boards = fairBoards(m, inputs({ [p]: x, [q]: y }), { [p]: 1000, [q]: 2000 }, { [p]: { [x]: 1000 } }, () => true);
    expect(boards).toEqual([{ board: duty.board, fen, side: duty.side, last: m.boards[duty.board]!.moves.at(-1) ?? null, picks: [{ player: p, move: x, thinkMs: 1000 }] }]);
    expect(fairBoards(m, inputs({ [p]: x }), { [p]: 1000 }, { [p]: { [x]: 1000 } }, (id) => id !== p)).toEqual([]);
  });

  it("a teammate first: a partner's (or a bot partner's) same move picked before (not at the same moment); a pick changed back keeps its first time", () => {
    const { m, p, q, x, y } = world();
    const at = { [p]: 5000, [q]: 3000 };
    // q picked x at 3 s; p picked x at 1 s, then y, then x again at 5 s: p was first.
    const first = fairBoards(m, inputs({ [p]: x, [q]: x }), at, { [p]: { [x]: 1000, [y]: 2000 }, [q]: { [x]: 3000 } }, () => true)[0]!;
    expect(first.picks).toEqual([
      { player: p, move: x, thinkMs: 5000 },
      { player: q, move: x, thinkMs: 3000, teammate: true },
    ]);
    // A bot partner's pick at 0.5 s (its one choice): on p's screen before theirs.
    const bot = fairBoards(m, inputs({ [p]: x, [q]: x }), { [p]: 1000, [q]: 500 }, { [p]: { [x]: 1000 } }, () => true)[0]!;
    expect(bot.picks).toEqual([{ player: p, move: x, thinkMs: 1000, teammate: true }]);
    // A partner who had it once and moved off it still showed it first.
    const moved = fairBoards(m, inputs({ [p]: x, [q]: y }), { [p]: 4000, [q]: 3000 }, { [p]: { [x]: 4000 }, [q]: { [x]: 1000, [y]: 3000 } }, () => true)[0]!;
    expect(moved.picks[0]).toMatchObject({ player: p, teammate: true });
    expect(moved.picks[1]).toEqual({ player: q, move: y, thinkMs: 3000 });
    // Picked at the same moment (two messages handled back to back can share a millisecond): neither on the other's screen first, and
    // two picks sent together can't hide each other (the review's m4).
    const tie = fairBoards(m, inputs({ [p]: x, [q]: x }), { [p]: 2000, [q]: 2000 }, { [p]: { [x]: 2000 }, [q]: { [x]: 2000 } }, () => true)[0]!;
    expect(tie.picks).toEqual([
      { player: p, move: x, thinkMs: 2000 },
      { player: q, move: x, thinkMs: 2000 },
    ]);
  });

  it("blocks in effect that take a legal move away make it a power turn (never counted); a block on a move nobody can make doesn't", () => {
    const { m, duty, fen, p, x, z } = world();
    const blocked: SquadsMatch = { ...m, blocks: [{ board: duty.board, side: duty.side === 0 ? 1 : 0, by: "x", move: z.slice(0, 4), piece: "p", cost: 1 }] };
    expect(fairBoards(blocked, inputs({ [p]: x }), { [p]: 1 }, { [p]: { [x]: 1 } }, () => true)[0]!.power).toBe(true);
    const idle: SquadsMatch = { ...m, blocks: [{ board: duty.board, side: duty.side === 0 ? 1 : 0, by: "x", move: "a1a8", piece: "r", cost: 1 }] };
    expect(fairBoards(idle, inputs({ [p]: x }), { [p]: 1 }, { [p]: { [x]: 1 } }, () => true)[0]!.power).toBeUndefined();
    const move = fairMoveOf({ board: 0, fen, side: 0, last: null, power: true, picks: [{ player: p, move: x, thinkMs: 1 }] }, { player: p, move: x, thinkMs: 1 }, [{ move: x, expected: 0.5 }], {})!;
    expect(skipReason(move)).toBe("bossPower");
  });

  it("the best is the highest of the judge's best and the board's picks; an unscored pick is bounded by the top's lowest, recorded only as a miss; a recapture is marked", () => {
    const { fen, p, q, x, y, z } = world();
    const b: FairBoard = { board: 0, fen, side: 0, last: null, picks: [{ player: p, move: x, thinkMs: 1 }, { player: q, move: y, thinkMs: 2 }] };
    const top = [{ move: x, expected: 0.6 }];
    // y, scored from the position after it, came out above the judge's best: it's the best, x loses 5.
    expect(fairMoveOf(b, b.picks[0]!, top, { [y]: 0.65 })).toMatchObject({ best: y, loss: 5, bestExp: 0.65, top: [y, x] });
    // y unscored, outside the top moves: below every one of them, so at least the lowest's loss (the review's M1), and only there (the
    // other picks' numbers, the near count and the gap are the scored moves').
    const two = [{ move: x, expected: 0.6 }, { move: z, expected: 0.5 }];
    expect(fairMoveOf(b, b.picks[1]!, two, {})).toMatchObject({ move: y, best: x, loss: 10, near: 1, gap: 10, top: [x, z] });
    expect(fairMoveOf(b, b.picks[0]!, two, {})).toMatchObject({ move: x, loss: 0, near: 1, gap: 10, top: [x, z] });
    // A top that flat (or that short) can't tell a miss from a find: not recorded.
    expect(fairMoveOf(b, b.picks[1]!, top, {})).toBeNull();
    expect(fairMoveOf(b, b.picks[1]!, [{ move: x, expected: 0.6 }, { move: z, expected: 0.595 }], {})).toBeNull();
    expect(fairMoveOf(b, b.picks[0]!, [], { [x]: 0.5 })).toBeNull();
    const last = `${x.slice(2, 4)}${x.slice(2, 4)}`;
    expect(fairMoveOf({ ...b, last }, b.picks[0]!, top, {})!.recapture).toBe(true);
  });

  it("a pick that ends the game is scored at once: a mate 1, any other end ½", () => {
    const { fen, x } = world();
    expect(positionAfter("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "a1a8")).toEqual({ expected: 1 });
    expect(positionAfter("k7/8/1K6/8/8/8/8/2Q5 w - - 0 1", "c1c7")).toEqual({ expected: 0.5 });
    expect(positionAfter(fen, x)).toEqual({ fen: applyMove(fen, x) });
  });
});

describe("Squads fair play, written with each result and read by the existing score", () => {
  const T0 = Date.UTC(2026, 11, 2, 12, 0);
  const TOKEN = "test-review-token-0123456789";
  async function world() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const cheat = await signInWithIdentity(sql, (await createGuest(sql, T0, "Cheat")).user, "email", "cheat@example.com", {}, T0);
    return { sql, d1, cheat };
  }
  const reward = (userId: string, over: Partial<SquadsReward> = {}): SquadsReward => ({ playerId: "p1", userId, squadId: 0, placement: 5, coins: 0, crates: 0, recorded: true, moves: 20, playMs: 600_000, ...over });
  /** A Squads cheater's picks: the engine's best every time, in positions with a choice (no crowd: teammates). */
  const engine = (n: number, over: Partial<FairMove> = {}): FairMove[] =>
    Array.from({ length: n }, (_, i) => ({ ply: 20 + i, fen: `8/8/8/8/8/8/8/K6k w - - 0 ${11 + i}`, move: "a1a2", best: "a1a2", loss: 0, bestExp: 0.55, near: 2, gap: 6, crowd: 0, crowdFound: 0, thinkMs: 4000, away: 0, legal: 30, top: ["a1a2", "a1b1"], ...over }));

  it("a reward writes its person's picks first (mode squads, once a lobby: a retry adds nothing); none recorded, no row", async () => {
    const { sql, cheat } = await world();
    const moves = engine(20);
    await writeReward(sql, "SQUAD", T0, reward(cheat.id), T0 + 60_000, true, false, false, { moves });
    await writeReward(sql, "SQUAD", T0, reward(cheat.id), T0 + 120_000, true, false, false, { moves: [...moves, ...engine(5)] });
    const rows = await sql.all<{ lobby: string; mode: string; counted: number; moves: string }>("SELECT lobby, mode, counted, moves FROM fairplay_matches WHERE user_id = ?", cheat.id);
    expect(rows.map((r) => [r.lobby, r.mode, r.counted, JSON.parse(r.moves).length])).toEqual([["SQUAD", "squads", 20, 20]]);
    // The queue passes each reward its person's picks from the record.
    const bo = await signInWithIdentity(sql, (await createGuest(sql, T0, "Bo")).user, "email", "bo@example.com", {}, T0);
    const rec = { code: "SQUAB", createdAt: T0, rewardQueue: [reward(bo.id, { playerId: "p2" }), reward(cheat.id, { playerId: "p3" })], fair: { p2: engine(9) }, fairV: 4 };
    expect(await writeRewardQueue(sql, rec, true, false)).toEqual({ written: 2, refused: [], failure: null });
    expect(await sql.all("SELECT user_id, lobby FROM fairplay_matches WHERE lobby = 'SQUAB'")).toEqual([{ user_id: bo.id, lobby: "SQUAB" }]);
    // Written, they leave the lobby's record (stored again: its count moved), which no longer grows with every result (the review's m5).
    expect(rec.fair).toEqual({});
    expect(rec.fairV).toBe(5);
  });

  it("a result waits while its person still has picks with the judge, up to fairHoldMs after it was queued, then goes with them (the known gap)", async () => {
    const { sql, cheat } = await world();
    const now = Date.now();
    const rec = { code: "SQUAH", createdAt: T0, rewardQueue: [reward(cheat.id, { queuedAt: now })], fair: { p1: engine(18) } };
    // Their last half still with the judge: it waits (nothing written, nothing failed), and the lobby's wake is set for when it may go.
    expect(await writeRewardQueue(sql, rec, true, false, undefined, (id) => id === "p1")).toEqual({ written: 0, refused: [], failure: null });
    expect(rec.rewardQueue).toHaveLength(1);
    expect(heldUntil(rec, now)).toBe(now + SQUADS_LOBBY.fairHoldMs);
    // The judge's numbers in: it goes, with them.
    rec.fair.p1.push(...engine(2, { ply: 60 }));
    expect(await writeRewardQueue(sql, rec, true, false, undefined, () => false)).toMatchObject({ written: 1, failure: null });
    const rows = await sql.all<{ moves: string }>("SELECT moves FROM fairplay_matches WHERE user_id = ? AND lobby = 'SQUAH'", cheat.id);
    expect(JSON.parse(rows[0]!.moves)).toHaveLength(20);
    // Held past fairHoldMs (the devices gone quiet): it goes anyway, and a reward from before this (no queuedAt) never waits.
    const bo = await signInWithIdentity(sql, (await createGuest(sql, T0, "Bo")).user, "email", "bo@example.com", {}, T0);
    const late = { code: "SQUAL", createdAt: T0, rewardQueue: [reward(bo.id, { playerId: "p2", queuedAt: now - SQUADS_LOBBY.fairHoldMs - 1 }), reward(cheat.id, { playerId: "p3" })] };
    expect(heldUntil(late, now)).toBeNull();
    expect(await writeRewardQueue(sql, late, true, false, undefined, () => true)).toMatchObject({ written: 2, failure: null });
  });

  it("a Squads cheater: the crowd-mode score reads strength and the no-crowd evidence; watch after a lobby of 20 and review after the next, on the review page as squads", async () => {
    const { sql, d1, cheat } = await world();
    // (What the score makes of it: strength at the top of the scale, evidence, a streak.)
    const s = matchSignals(engine(20), null);
    expect(s.counted).toBe(20);
    expect(s.score).toBeGreaterThanOrEqual(FAIRPLAY.levels.reviewAverage * 2);
    // A teammate's pick and a token's never count.
    expect(matchSignals([...engine(20), ...engine(10, { teammate: true }), ...engine(10, { engineToken: true })], null).counted).toBe(20);
    await writeReward(sql, "SQUAD", T0, reward(cheat.id), Date.now(), true, false, false, { moves: [...engine(20), ...engine(1, { teammate: true })] });
    expect((await caseOf(sql, cheat.id))?.status).toBe("watch");
    await writeReward(sql, "SQUAE", T0 + 1, reward(cheat.id), Date.now() + 1, true, false, false, { moves: engine(20) });
    expect((await caseOf(sql, cheat.id))?.status).toBe("review");
    const call = (path: string) => handleAdmin(new Request(`https://hunchess.test${path}`, { headers: { authorization: `Bearer ${TOKEN}` } }), { DB: d1, FAIRPLAY_REVIEW_TOKEN: TOKEN });
    const list = (await (await call("/api/admin/fairplay/cases"))!.json()) as { cases: { userId: string; status: string }[] };
    expect(list.cases).toEqual([expect.objectContaining({ userId: cheat.id, status: "review" })]);
    const detail = (await (await call(`/api/admin/fairplay/cases/${cheat.id}`))!.json()) as { matches: { mode: string; moves: { counted: boolean; skip: string | null }[] }[] };
    expect(detail.matches[0]!.mode).toBe("squads");
    expect(detail.matches.at(-1)!.moves.at(-1)).toMatchObject({ counted: false, skip: "teammate" });
    // The full file reads both lobbies pick by pick, once their picks are deleted too.
    await sql.run("UPDATE fairplay_matches SET moves = NULL");
    const read = (await fileNow(sql, cheat.id, Date.now()))!.readings.find((r) => r.name === "Squads, every pick");
    expect(read).toMatchObject({ games: 2, moves: 40 });
    expect(read!.evidence).toBeGreaterThan(3);
  });

  describe("a Squads review opens only while Squads' own reading leans to an engine (squadsHold, Jan 1)", () => {
    const set = (on: boolean) => void Object.assign(FAIRPLAY.levels as object, { squadsHold: on });
    beforeEach(() => set(true));
    afterEach(() => set(false));
    /** Picks the match score reads as strong, and the reading as a strong person's: close positions, often the 2nd or 3rd move. */
    const person = (n = 20): FairMove[] => engine(n).map((m, i) => ({ ...m, ply: 30 + i, gap: 1, near: 3, loss: [0, 4, 0, 4, 9][i % 5]!, move: i % 5 ? "a1b1" : "a1a2" }));
    /** A stored Squads match at `score`, as the schedule would find it. */
    const store = async (sql: Sql, userId: string, n: number, moves: FairMove[], at: number, over: { mode?: string; tally?: boolean } = {}) => {
      const { tally, ...rest } = matchSignals(moves, null);
      await sql.run(
        "INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, keep_until) VALUES (?, ?, ?, ?, ?, ?, 6, 'watch', ?, NULL, ?)",
        userId, `M${n}`, over.mode ?? "squads", at, rest.counted, 2000, JSON.stringify(over.tally === false ? rest : { ...rest, tally }), at + 1e10,
      );
    };
    const log = (sql: Sql, userId: string) => sql.all<{ action: string; reason: string }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", userId);

    it("at 0 or below it's held at watch, logged once a match, and shown on the case page and in the digest", async () => {
      const { sql, cheat } = await world();
      const now = Date.now();
      for (let i = 0; i < 5; i++) await store(sql, cheat.id, i, person(), now - 5000 + i);
      expect((await relevel(sql, cheat.id, now)).acted).toBe("watch");
      await relevel(sql, cheat.id, now + 1);
      expect((await caseOf(sql, cheat.id))?.status).toBe("watch");
      const lines = (await log(sql, cheat.id)).filter((l) => l.reason.startsWith(HELD_LINE));
      expect(lines).toHaveLength(1);
      expect(lines[0]!.reason).toMatch(/^review held back: 5 matches averaged 6, .*5 Squads matches there don't lean to an engine \(evidence -/);
      expect(await fairPlayDigest(sql, now + 2)).toContain(`Squads reviews held back in the last day: 1: <https://hunchess.com/admin/fairplay/case/${cheat.id}>.`);
      const d = (await caseDetail(sql, cheat.id))!;
      expect(caseLine(d, null, false, now + 2)).toMatch(/review held back: 5 matches averaged 6.* A review was held back after 1 match since the last decision\./s);
    });

    it("with the setting off, as it ships, the review opens, and its log, the case page and the digest say it would have been held", async () => {
      set(false);
      const { sql, cheat } = await world();
      const now = Date.now();
      for (let i = 0; i < 5; i++) await store(sql, cheat.id, i, person(), now - 5000 + i);
      expect((await relevel(sql, cheat.id, now)).acted).toBe("review");
      expect((await caseOf(sql, cheat.id))?.status).toBe("review");
      expect((await log(sql, cheat.id)).at(-1)!.reason.startsWith(`5 matches averaged 6; ${WOULD_HOLD}: pick by pick`)).toBe(true);
      expect(caseLine((await caseDetail(sql, cheat.id))!, null, false, now + 2)).toContain(WOULD_HOLD);
      const digest = await fairPlayDigest(sql, now + 2);
      expect(digest).toContain(`Squads reviews the hold would have kept back in the last day (only logged): 1: <https://hunchess.com/admin/fairplay/case/${cheat.id}>.`);
      expect(digest).not.toContain("Squads reviews held back");
    });

    it("once the reading crosses 0 it opens, from the matches already scored", async () => {
      const { sql, cheat } = await world();
      const now = Date.now();
      for (let i = 0; i < 3; i++) await store(sql, cheat.id, i, person(), now - 9000 + i);
      await relevel(sql, cheat.id, now);
      expect((await caseOf(sql, cheat.id))?.status).toBe("watch");
      for (let i = 0; i < 3; i++) await store(sql, cheat.id, 10 + i, engine(40), now + i);
      expect((await relevel(sql, cheat.id, now + 10)).acted).toBe("review");
      expect((await caseOf(sql, cheat.id))?.status).toBe("review");
      expect((await log(sql, cheat.id)).at(-1)).toEqual({ action: "review", reason: "6 matches averaged 6" });
      // Open, it waits for a person: a later reading below 0 neither closes it nor says it was held.
      for (let i = 0; i < 8; i++) await store(sql, cheat.id, 20 + i, person(40), now + 20 + i);
      await relevel(sql, cheat.id, now + 40);
      expect((await caseOf(sql, cheat.id))?.status).toBe("review");
      expect((await log(sql, cheat.id)).filter((l) => l.reason.startsWith(HELD_LINE))).toHaveLength(1);
    });

    it("opens as before when the reading can't be made: a match with no counts kept, or too few picks", async () => {
      const { sql, cheat } = await world();
      const now = Date.now();
      for (let i = 0; i < 5; i++) await store(sql, cheat.id, i, person(), now - 5000 + i, { tally: i > 0 });
      expect((await relevel(sql, cheat.id, now)).acted).toBe("review");
      const bo = await signInWithIdentity(sql, (await createGuest(sql, T0, "Bo")).user, "email", "bo@example.com", {}, T0);
      for (let i = 0; i < 4; i++) await store(sql, bo.id, 100 + i, person(4), now - 5000 + i);
      expect((await relevel(sql, bo.id, now)).acted).toBe("review");
    });

    it("holds nothing in other modes, nor when the other modes' matches are at the bar by themselves", async () => {
      const { sql, cheat } = await world();
      const now = Date.now();
      for (let i = 0; i < 5; i++) await store(sql, cheat.id, i, person(), now - 5000 + i);
      for (let i = 0; i < 5; i++) await store(sql, cheat.id, 50 + i, person(), now - 4000 + i, { mode: "crowd" });
      expect((await relevel(sql, cheat.id, now)).acted).toBe("review");
    });
  });
});
