import { beforeEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY, SQUADS, SQUADS_LOBBY, matchSignals, skipReason, type FairMove } from "@chessroyale/core";
import { applyMove, type MoveScore } from "@chessroyale/chess";
import { halfDuties, squadsLegalMoves, type SquadsMatch } from "@chessroyale/chess/squads";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { handleAdmin } from "../src/admin.ts";
import { caseOf } from "../src/fairplay.ts";
import { fallbackTop } from "../src/squads-bots.ts";
import { fairBoards, fairMoveOf, positionAfter, type FairBoard } from "../src/squads-fair.ts";
import { clearTopCache, type LiveMatch, type SquadsReward } from "../src/squads-lobby.ts";
import { squadsLobby } from "./squads-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ serverScoreAt: async () => null }));
const { writeReward, writeRewardQueue } = await import("../src/squads-do.ts");

/**
 * Squads' fair play (docs/decisions/2026-12-02-squads-fairplay.md): every person's pick recorded as a 50 v 50 pick is, judged on
 * players' devices (the top moves, then the position after a pick outside them), with Squads' own skips (a Stockfish token's lines,
 * blocks that took moves away, a teammate's pick first, the test controls), never on their own party's devices alone, and written with
 * their result, where the existing crowd-mode score reads it and the review page shows it.
 */

beforeEach(() => clearTopCache());

type Lobby = ReturnType<typeof squadsLobby>;
const mineIn = (lm: LiveMatch, id: string) => lm.m.sides.some((x) => x.seats.includes(id));

/**
 * A Pairs test lobby (round 2), recorded as a real lobby's from its first half (a test lobby records nothing): a party of four people
 * in one squad, A to D (their devices take work when `party`), and Sol on their own, whose device takes work unless `sol` is false.
 * `buy`: A buys a Stockfish token for the squad in the shop (Mercenary).
 */
function pairsLobby(opts: { mode?: "classic" | "mercenary"; party?: boolean; sol?: boolean; buy?: boolean } = {}) {
  const mode = opts.mode ?? "classic";
  const L = squadsLobby({ seed: 7, test: { start: 1, mode }, fillInMs: 5_000 });
  L.core.reserve([{ size: 4, pass: "four" }], 60_000);
  const party = ["A", "B", "C", "D"].map((n) => L.join(n, { party: "four" }));
  const sol = L.join("Sol");
  if (opts.sol !== false) L.core.message(sol, { t: "speed", nps: 2_000_000 });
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
  return { L, party, sol, lm, duty, duties, fen: lm.m.boards[duty.board]!.fen, choose };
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

  it("someone who may use the test controls (their Cheat lines never reach the server) isn't recorded; their partner is", () => {
    const { L, sol, duty, fen, choose } = pairsLobby();
    const [p, q] = duty.players as [string, string];
    // (An admin, or SQUADS_TEST where it's on: as they connected.)
    L.core.record.humans.find((h) => h.id === p)!.test = true;
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    const answer = device(L, sol);
    L.runUntil(() => (answer(), L.core.fairMoves(q).length > 0), 10 * 60_000, "the partner recorded");
    expect(L.core.fairMoves(p)).toEqual([]);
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

  it("asked of two parties' devices, it waits for both; when only their own party's answers, nothing is recorded", () => {
    const { L, party, sol, lm, duty, fen, choose } = pairsLobby({ party: true });
    const [p, q] = duty.players as [string, string];
    const [x, y] = squadsLegalMoves(fen) as [string, string];
    choose(p, x);
    choose(q, y);
    // Sol's device does the bots' work and never answers fair play's; the party's devices answer everything.
    const solBots = device(L, sol, () => null, (id) => !id.includes("/f/"));
    const answers = party.map((id) => device(L, id));
    L.runUntil(() => (solBots(), answers.forEach((a) => a()), !!lm.fair?.[1] && fairJobsSent(L, sol).length > 0), 10 * 60_000, "the board asked");
    const job = lm.fair![1]!.top;
    // Two parties' devices: Sol's first (outside the party), then one of the party's.
    expect(job.devices[0]).toBe(sol);
    expect(party).toContain(job.devices[1]);
    answers.forEach((a) => a());
    // Past the bots' grace, still waiting for Sol's answer (it isn't urgent).
    L.advance(SQUADS_LOBBY.botWork.graceMs * 3);
    expect(lm.fair?.[1]?.top.how).toBeUndefined();
    L.runUntil(() => (solBots(), answers.forEach((a) => a()), !lm.fair), 60_000, "settled without Sol");
    expect(job.how).toBe("one");
    expect(L.core.fairMoves(p)).toEqual([]);
    expect(L.core.fairMoves(q)).toEqual([]);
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

  it("a teammate first: a partner's (or a bot partner's) same move picked before or at once; a pick changed back keeps its first time", () => {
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

  it("the best is the highest of the judge's best and the board's picks; an unscored pick isn't recorded; a recapture is marked", () => {
    const { fen, p, q, x, y } = world();
    const b: FairBoard = { board: 0, fen, side: 0, last: null, picks: [{ player: p, move: x, thinkMs: 1 }, { player: q, move: y, thinkMs: 2 }] };
    const top = [{ move: x, expected: 0.6 }];
    // y, scored from the position after it, came out above the judge's best: it's the best, x loses 5.
    expect(fairMoveOf(b, b.picks[0]!, top, { [y]: 0.65 })).toMatchObject({ best: y, loss: 5, bestExp: 0.65, top: [y, x] });
    expect(fairMoveOf(b, b.picks[1]!, top, {})).toBeNull();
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
    const rec = { code: "SQUAB", createdAt: T0, rewardQueue: [reward(bo.id, { playerId: "p2" }), reward(cheat.id, { playerId: "p3" })], fair: { p2: engine(9) } };
    expect(await writeRewardQueue(sql, rec, true, false)).toEqual({ written: 2, refused: [], failure: null });
    expect(await sql.all("SELECT user_id, lobby FROM fairplay_matches WHERE lobby = 'SQUAB'")).toEqual([{ user_id: bo.id, lobby: "SQUAB" }]);
  });

  it("a Squads cheater: the crowd-mode score reads strength and the no-crowd evidence; review after a lobby of 20, on the review page as squads", async () => {
    const { sql, d1, cheat } = await world();
    // (What the score makes of it: strength at the top of the scale, evidence, a streak.)
    const s = matchSignals(engine(20), null);
    expect(s.counted).toBe(20);
    expect(s.score).toBeGreaterThanOrEqual(FAIRPLAY.levels.reviewOne);
    // A teammate's pick and a token's never count.
    expect(matchSignals([...engine(20), ...engine(10, { teammate: true }), ...engine(10, { engineToken: true })], null).counted).toBe(20);
    await writeReward(sql, "SQUAD", T0, reward(cheat.id), Date.now(), true, false, false, { moves: [...engine(20), ...engine(1, { teammate: true })] });
    expect((await caseOf(sql, cheat.id))?.status).toBe("review");
    const call = (path: string) => handleAdmin(new Request(`https://hunchess.test${path}`, { headers: { authorization: `Bearer ${TOKEN}` } }), { DB: d1, FAIRPLAY_REVIEW_TOKEN: TOKEN });
    const list = (await (await call("/api/admin/fairplay/cases"))!.json()) as { cases: { userId: string; status: string }[] };
    expect(list.cases).toEqual([expect.objectContaining({ userId: cheat.id, status: "review" })]);
    const detail = (await (await call(`/api/admin/fairplay/cases/${cheat.id}`))!.json()) as { matches: { mode: string; moves: { counted: boolean; skip: string | null }[] }[] };
    expect(detail.matches[0]!.mode).toBe("squads");
    expect(detail.matches[0]!.moves.at(-1)).toMatchObject({ counted: false, skip: "teammate" });
  });
});
