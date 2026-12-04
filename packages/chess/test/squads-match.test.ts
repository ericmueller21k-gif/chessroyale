import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SQUADS, TIMEOUT_MOVE, mulberry32, timeoutRandom, type SquadsSettings } from "@chessroyale/core";
import { START_FEN, gameEnd, inCheck, legalMoves, timeoutChoices, type Opening } from "../src/index.ts";
import {
  NO_INPUTS,
  allowsMateInOne,
  allowsMateInOneSlow,
  armageddonStart,
  bankRunsOut,
  choose,
  createSquadsMatch,
  decideByMaterial,
  drawOpenings,
  endByMaterial,
  formSquads,
  halfDuties,
  halfReady,
  liveCutoff,
  lockIn,
  materialCount,
  matchClocks,
  matchResultOf,
  newSquadsBoard,
  noteActions,
  openingStart,
  planLobby,
  planMatch,
  playOnBoard,
  resolveHalf,
  settleTeamClocks,
  squadBotThinkMs,
  squadsLegalMoves,
  squadsOpenings,
  squadsRng,
  startTeamClocks,
  teamClocks,
  upgradeMatch,
  winnerSquad,
  type HalfInputs,
  type Lineup,
  type MatchSetup,
  type Side,
  type SquadsEvent,
  type SquadsMatch,
} from "../src/squads/index.ts";

const library = JSON.parse(readFileSync(new URL("../data/openings.json", import.meta.url), "utf8")) as Opening[];
const sides: [Lineup, Lineup] = [
  { squadId: 0, seats: ["a0", "a1", "a2", "a3"] },
  { squadId: 1, seats: ["b0", "b1", "b2", "b3"] },
];
const BANK = 240_000;
const DELAY = 3_000;
/** The tests' own cap on a move (each Clock option has its own: tested below). */
const CEILING = 20_000;
/** White mates in one: Ra8#. */
const WHITE_MATES = "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1";
/** White stalemates in one: Qf7. */
const WHITE_STALEMATES = "7k/8/6Q1/8/8/8/8/K7 w - - 0 1";
/** Every White move but Nc2 allows mate in one (Re1#). */
const MERCY = "4r1k1/1b3ppp/3q4/2b5/8/N7/3n1PPP/6K1 w - - 0 1";
/** White's only legal move is Kxb2. */
const ONE_MOVE = "k7/8/8/8/8/8/1q6/K7 w - - 0 1";
/** White a pawn up. */
const PAWN_UP = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1";
const NORMAL = SQUADS.clocks.find((c) => c.id === SQUADS.clockDefault)!;
const rules = (start: "standard" | "same" | "random") => ({ start, clock: NORMAL });

function match(format: "relay" | "pairs", starts: string[], o: Partial<MatchSetup> = {}, s?: SquadsSettings): SquadsMatch {
  return createSquadsMatch(
    {
      key: "r0m0",
      seed: 11,
      round: format === "relay" ? 0 : 1,
      format,
      sides,
      starts: starts.map((fen) => ({ fen, openingId: null })),
      whites: starts.map((_, k) => (k % 2) as Side),
      banksMs: [BANK, BANK],
      delayMs: DELAY,
      incrementMs: 0,
      capMs: CEILING,
      ...o,
    },
    s,
  );
}
const relay = (starts = Array(4).fill(START_FEN), o: Partial<MatchSetup> = {}, s?: SquadsSettings) => match("relay", starts, o, s);
const pairs = (starts = Array(2).fill(START_FEN), o: Partial<MatchSetup> = {}, s?: SquadsSettings) => match("pairs", starts, o, s);

/** Inputs from moves by player id, through the real `choose` (so they're checked as a player's would be). */
function inputs(m: SquadsMatch, moves: Record<string, string>): HalfInputs {
  let inp = NO_INPUTS;
  for (const [id, mv] of Object.entries(moves)) {
    const r = choose(m, inp, id, mv);
    if ("error" in r) throw new Error(`${id} ${mv}: ${r.error}`);
    inp = lockIn(r.inputs, id);
  }
  return inp;
}
/** Plays a half with each duty's player choosing the first legal move (or the given move); nobody misses. */
function playHalf(m: SquadsMatch, moves: Record<string, string> = {}, think: Record<string, number> = {}) {
  const all: Record<string, string> = {};
  for (const d of halfDuties(m).duties) {
    const legal = legalMoves(m.boards[d.board]!.fen);
    d.players.forEach((p, i) => (all[p] = moves[p] ?? legal[i]!));
  }
  return resolveHalf(m, inputs(m, all), think);
}
const ofKind = <K extends SquadsEvent["kind"]>(events: SquadsEvent[], kind: K) => events.filter((e): e is Extract<SquadsEvent, { kind: K }> => e.kind === kind);
const bots32 = () => formSquads([], Array.from({ length: 32 }, (_, i) => ({ id: `bot${i}`, name: `B${i}`, isBot: true, skill: 1 })), squadsRng(5, "seats")).squads;
/** Every move of the half chosen: White's first legal move on each board, after `think` ms each (by player). */
const firstMoves = (m: SquadsMatch) => Object.fromEntries(halfDuties(m).duties.map((d) => [d.players[0]!, legalMoves(m.boards[d.board]!.fen)[0]!]));

describe("Squads boards", () => {
  it("ends by the rules of chess the same way gameEnd does, without replaying the game; its fast moves match legalMoves", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = squadsRng(seed, "random-game");
      let b = newSquadsBoard(0, { fen: START_FEN, openingId: null }, 0);
      while (!b.result && b.moves.length < 300) {
        const legal = squadsLegalMoves(b.fen);
        // (The same moves, in the same order, as legalMoves; rules.test.ts holds both to chess.js's public API.)
        if (b.moves.length % 3 === 0) expect(legal).toEqual(legalMoves(b.fen));
        const move = legal[Math.floor(rng() * legal.length)]!;
        if (b.moves.length % 7 === 0) expect(allowsMateInOne(b.fen, move)).toBe(allowsMateInOneSlow(b.fen, move));
        b = playOnBoard(b, move);
        expect(b.result?.reason ?? null).toBe(gameEnd(START_FEN, b.moves));
      }
    }
    expect(squadsLegalMoves(MERCY)).toEqual(legalMoves(MERCY));
    // (A position with both answers, so the comparison isn't all "no".)
    expect(squadsLegalMoves(MERCY).map((m) => allowsMateInOne(MERCY, m))).toEqual(squadsLegalMoves(MERCY).map((m) => allowsMateInOneSlow(MERCY, m)));
    expect(squadsLegalMoves(MERCY).filter((m) => !allowsMateInOne(MERCY, m))).toEqual(["a3c2"]);
  });

  it("counts material (kings don't count) for the safety cap and Next round: a lead wins, level is a draw", () => {
    expect(materialCount(START_FEN)).toEqual({ w: 39, b: 39 });
    const up = newSquadsBoard(0, { fen: PAWN_UP, openingId: null }, 1);
    expect(decideByMaterial(up, "safety_cap").result).toEqual({ winner: "w", reason: "safety_cap", material: { w: 1, b: 0 } });
    expect(decideByMaterial(newSquadsBoard(0, { fen: START_FEN, openingId: null }, 0), "admin").result?.winner).toBeNull();
    expect(decideByMaterial(up, "safety_cap", { ...SQUADS, materialLead: 2 }).result?.winner).toBeNull();
  });

  it("refuses an illegal move", () => {
    expect(() => playOnBoard(newSquadsBoard(0, { fen: START_FEN, openingId: null }, 0), "e2e5")).toThrow();
  });
});

describe("Squads starts and setup", () => {
  it("no opening start leaves the side to move in check (Eric, Nov 25: the Steinitz Gambit's forced Ke2 dropped)", () => {
    const pool = squadsOpenings(library);
    const steinitz = "4-vienna-gambit-with-max-lange-defense-steinitz-gambit-main-line-d8h4e1e2";
    expect(library.some((o) => o.id === steinitz)).toBe(true);
    expect(pool.some((o) => o.id === steinitz)).toBe(false);
    for (const o of pool) expect(inCheck(openingStart(o).fen), o.name).toBe(false);
    // Enough distinct classic families left for the most boards a match draws (two openings, Relay's three boards).
    expect(new Set(pool.filter((o) => !o.unusual).map((o) => o.family)).size).toBeGreaterThan(20);
    for (let seed = 0; seed < 200; seed++) {
      for (const st of drawOpenings(library, 2, mulberry32(seed))) expect(inCheck(st.fen)).toBe(false);
    }
  });

  it("random openings: each opening on two boards of a match, colors swapped (Relay's third board its own)", () => {
    const plan = planLobby(5, rules("random"), library);
    const squads = startTeamClocks(bots32(), NORMAL);
    const m = planMatch(plan, 0, 0, [squads[0]!, squads[1]!], library);
    const ids = m.boards.map((b) => b.start.openingId);
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[0]).not.toBe(ids[2]);
    expect(m.boards.map((b) => b.white)).toEqual([0, 1, 0]);
    expect(m.boards.every((b) => b.fen.split(" ")[1] === "w")).toBe(true);
    expect(m.safetyMoves).toBe(SQUADS.safetyCap);
    const r2 = planMatch(plan, 1, 0, [squads[0]!, squads[1]!], library);
    expect(r2.boards).toHaveLength(2);
    expect(r2.boards[0]!.start).toEqual(r2.boards[1]!.start);
    expect(r2.boards.map((b) => b.white)).toEqual([0, 1]);
    const fin = planMatch(plan, 2, 0, [squads[0]!, squads[1]!], library);
    expect(fin.boards).toHaveLength(1);
    expect(fin.format).toBe("final");
  });

  it("one opening: every board in every round (and Armageddon) starts from the lobby's opening", () => {
    const plan = planLobby(8, { start: "same", clock: SQUADS.clocks[0]! }, library);
    expect(plan.start?.openingId).toBeTruthy();
    const squads = bots32();
    for (const round of [0, 1, 2] as const) {
      const m = planMatch(plan, round, 0, [squads[0]!, squads[1]!], library);
      expect(m.boards.every((b) => b.start.openingId === plan.start!.openingId)).toBe(true);
    }
    expect(armageddonStart(plan, { key: "r2m0" }, library)).toEqual(plan.start);
  });

  it("the normal start: the starting position everywhere", () => {
    const plan = planLobby(3, rules("standard"), library);
    expect(plan.start).toBeNull();
    expect(armageddonStart(plan, { key: "r2m0" }, library).fen).toBe(START_FEN);
  });

  it("the same seed plans the same matches", () => {
    const squads = bots32();
    const a = planMatch(planLobby(77, rules("random"), library), 2, 0, [squads[0]!, squads[1]!], library);
    const b = planMatch(planLobby(77, rules("random"), library), 2, 0, [squads[0]!, squads[1]!], library);
    expect(a).toEqual(b);
  });
});

describe("Squads team clocks across the tournament", () => {
  it("every squad starts with the option's bank; a match brings each squad's bank in, topped up after round 1", () => {
    for (const clock of SQUADS.clocks) {
      const squads = startTeamClocks(bots32(), clock);
      expect(squads.every((sq) => sq.bankMs === clock.bankSeconds * 1000)).toBe(true);
      const plan = planLobby(4, { start: "standard", clock }, library);
      const r1 = planMatch(plan, 0, 0, [squads[0]!, squads[1]!], library);
      expect(r1.banks).toEqual([clock.bankSeconds * 1000, clock.bankSeconds * 1000]);
      expect(r1.delayMs).toBe(clock.delaySeconds * 1000);
      expect(r1.incrementMs).toBe(clock.incrementSeconds * 1000);
      const tired = [{ ...squads[0]!, bankMs: 12_000 }, { ...squads[1]!, bankMs: 0 }] as const;
      const r2 = planMatch(plan, 1, 0, tired, library);
      expect(r2.banks).toEqual([12_000 + clock.topUpSeconds * 1000, clock.topUpSeconds * 1000]);
      const fin = planMatch(plan, 2, 0, tired, library);
      expect(fin.banks).toEqual(r2.banks);
    }
  });

  it("what's left carries over: a fast winner arrives at the next round with more bank", () => {
    let squads = startTeamClocks(bots32(), NORMAL);
    const plan = planLobby(4, { start: "standard", clock: NORMAL }, library);
    let m = planMatch(plan, 0, 0, [squads[0]!, squads[1]!], library);
    // Squad 0's movers take 10 s each (past the free seconds), squad 1's no time at all.
    const slow = Object.fromEntries(halfDuties(m).duties.map((d) => [d.players[0]!, d.side === 0 ? 10_000 : 0]));
    m = resolveHalf(m, inputs(m, firstMoves(m)), slow).match;
    // (Relay on 3 boards: squad 0 White on two, squad 1 on one. Every move was made in time: each earns the increment.)
    const [n0 = 0, n1 = 0] = [0, 1].map((side) => halfDuties(planMatch(plan, 0, 0, [squads[0]!, squads[1]!], library)).duties.filter((d) => d.side === side).length);
    expect([n0, n1]).toEqual([2, 1]);
    const drained = n0 * (10_000 - NORMAL.delaySeconds * 1000) - n0 * NORMAL.incrementSeconds * 1000;
    const earned = n1 * NORMAL.incrementSeconds * 1000;
    expect(m.banks).toEqual([NORMAL.bankSeconds * 1000 - drained, NORMAL.bankSeconds * 1000 + earned]);
    squads = settleTeamClocks(squads, m);
    expect(squads[0]!.bankMs).toBe(NORMAL.bankSeconds * 1000 - drained);
    expect(squads[1]!.bankMs).toBe(NORMAL.bankSeconds * 1000 + earned);
    expect(squads[2]!.bankMs).toBe(NORMAL.bankSeconds * 1000);
    expect(planMatch(plan, 1, 0, [squads[0]!, squads[1]!], library).banks[0]).toBe(NORMAL.bankSeconds * 1000 - drained + NORMAL.topUpSeconds * 1000);
  });

  it("every player sees each squad's bank and whether it's in sudden death", () => {
    const squads = startTeamClocks(bots32(), NORMAL).map((sq, i) => (i === 3 ? { ...sq, bankMs: 0 } : sq));
    const view = teamClocks(squads);
    expect(view).toHaveLength(8);
    expect(view[0]).toEqual({ squadId: 0, bankMs: NORMAL.bankSeconds * 1000, suddenDeath: false });
    expect(view[3]).toEqual({ squadId: 3, bankMs: 0, suddenDeath: true });
    expect(matchClocks(relay(undefined, { banksMs: [5_000, 0] }))).toEqual([
      { squadId: 0, bankMs: 5_000, suddenDeath: false },
      { squadId: 1, bankMs: 0, suddenDeath: true },
    ]);
  });
});

describe("Squads team clock: draining", () => {
  it("free seconds first: a move made within them drains nothing", () => {
    const m = relay();
    const out = resolveHalf(m, inputs(m, firstMoves(m)), { a0: DELAY, a2: 1_000, b1: 0, b3: DELAY - 1 });
    expect(out.match.banks).toEqual([BANK, BANK]);
  });

  it("the double drain: two of a squad's movers thinking at once drain its bank twice as fast", () => {
    const m = relay();
    // Squad 0 moves on boards 1 and 3 (White), squad 1 on boards 2 and 4.
    const out = resolveHalf(m, inputs(m, firstMoves(m)), { a0: DELAY + 2_000, a2: DELAY + 6_000, b1: DELAY + 4_000, b3: 0 });
    expect(out.match.banks).toEqual([BANK - 8_000, BANK - 4_000]);
    expect(ofKind(out.events, "bank")).toEqual([
      { kind: "bank", turn: 0, half: "w", side: 0, drainedMs: 8_000, leftMs: BANK - 8_000, suddenDeath: false },
      { kind: "bank", turn: 0, half: "w", side: 1, drainedMs: 4_000, leftMs: BANK - 4_000, suddenDeath: false },
    ]);
  });

  it("when the bank runs out", () => {
    // Two moves ending at 8 s and 12 s, 2 s free: both drain from 2 s, so a 6 s bank lasts until 5 s.
    expect(bankRunsOut([8_000, 12_000], 2_000, 6_000)).toBe(5_000);
    // A 13 s bank: 12 s gone by 8 s (two at once), then one alone for 1 s more.
    expect(bankRunsOut([8_000, 12_000], 2_000, 13_000)).toBe(9_000);
    // Exactly enough: it runs out as the last move is made (still in time).
    expect(bankRunsOut([8_000, 12_000], 2_000, 16_000)).toBe(12_000);
    expect(bankRunsOut([8_000, 12_000], 2_000, 17_000)).toBe(Infinity);
    expect(bankRunsOut([1_000], 2_000, 1)).toBe(Infinity);
  });

  it("a bank running out in the middle of a half cuts off the moves still being thought about (random moves); then sudden death", () => {
    const m = relay(undefined, { banksMs: [13_000 - 2 * 1_000, BANK], delayMs: 2_000 });
    // 11 s left: 12 s would be gone by 8 s, so it runs out at 7.5 s: a0 (5 s) is in time, a2 (12 s) isn't.
    const out = resolveHalf(m, inputs(m, firstMoves(m)), { a0: 5_000, a2: 12_000, b1: 1_000, b3: 1_000 });
    expect(out.match.banks[0]).toBe(0);
    const moves = ofKind(out.events, "relay");
    expect(moves.find((e) => e.player === "a0")!.missed).toBe(false);
    expect(moves.find((e) => e.player === "a2")!.missed).toBe(true);
    expect(out.missed).toEqual(["a2"]);
    expect(out.timeouts).toEqual(["a2"]);
    expect(ofKind(out.events, "sudden_death")).toEqual([{ kind: "sudden_death", turn: 0, half: "w", side: 0 }]);
    expect(matchClocks(out.match)[0].suddenDeath).toBe(true);
  });

  it("sudden death: at zero every move must come within the free seconds, or it's missed (a random move); no flag falls", () => {
    const m = relay(undefined, { banksMs: [0, BANK] });
    expect(halfDuties(m).duties.map((d) => [d.side, d.deadlineMs])).toEqual([
      [0, DELAY],
      [1, CEILING],
      [0, DELAY],
      [1, CEILING],
    ]);
    const out = resolveHalf(m, inputs(m, firstMoves(m)), { a0: DELAY, a2: DELAY + 1, b1: 1_000, b3: 1_000 });
    const moves = ofKind(out.events, "relay");
    expect(moves.find((e) => e.player === "a0")!.missed).toBe(false);
    expect(moves.find((e) => e.player === "a2")!.missed).toBe(true);
    expect(out.timeouts).toEqual(["a2"]);
    expect(out.match.boards.every((b) => b.moves.length === 1 && !b.result)).toBe(true);
    expect(out.match.banks).toEqual([0, BANK]);
    expect(ofKind(out.events, "bank")[0]).toMatchObject({ side: 0, drainedMs: 0, leftMs: 0, suddenDeath: true });
    // A match in sudden death plays on: nobody loses on time.
    expect(out.match.result).toBeNull();
  });

  it("the per-move ceiling while the bank lasts: a mover who hasn't moved by then misses, the bank draining meanwhile", () => {
    const m = relay();
    const d = halfDuties(m).duties;
    expect(d.every((x) => x.deadlineMs === CEILING)).toBe(true);
    const moves = firstMoves(m);
    delete moves[d[2]!.players[0]!];
    const a = resolveHalf(m, inputs(m, moves));
    expect(resolveHalf(m, inputs(m, moves))).toEqual(a);
    const missed = ofKind(a.events, "relay").find((e) => e.board === 2)!;
    expect(missed.missed).toBe(true);
    expect(legalMoves(START_FEN)).toContain(missed.move);
    expect(a.missed).toEqual([d[2]!.players[0]]);
    // Absent, not out of time: not a timeout.
    expect(a.timeouts).toEqual([]);
    expect(a.match.banks[0]).toBe(BANK - (CEILING - DELAY));
    expect(halfDuties({ ...m, capMs: 60_000 }).duties[0]!.deadlineMs).toBe(60_000);
  });

  it("a missed move is the timeout move (TIMEOUT_MOVE; Eric, Dec 2: safe, never a strong one; a random legal move until then): here the only move that doesn't allow mate in one", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const out = resolveHalf(relay(Array(4).fill(MERCY), { seed }), NO_INPUTS);
      expect(ofKind(out.events, "relay").map((e) => [e.missed, e.move])).toEqual(Array(4).fill([true, "a3c2"]));
    }
  });

  it("the timeout limit (Eric, Dec 3): your first two misses in a match get the safe move, every one after a legal move at random; Relay and Pairs; counted in the match, seeded", () => {
    const run = (format: "relay" | "pairs", seed: number) => {
      let m = format === "relay" ? relay(undefined, { seed }) : pairs(undefined, { seed });
      const counts: Record<string, number> = {};
      let random = 0;
      for (let h = 0; h < 10 && !m.result; h++) {
        const before = m;
        const out = resolveHalf(m, NO_INPUTS);
        for (const e of out.events) {
          if (e.kind !== "relay" && e.kind !== "pair") continue;
          const b = before.boards[e.board]!;
          const safe = timeoutChoices(b.fen, legalMoves(b.fen), [], TIMEOUT_MOVE, { lastTo: b.moves.at(-1)?.slice(2, 4) ?? null });
          const slots = e.kind === "relay" ? [{ player: e.player, move: e.move, any: !!e.anyMove }] : e.players.map((player, i) => ({ player, move: e.picks[i]!, any: !!e.anyMove?.[i] }));
          for (const x of slots) {
            counts[x.player] = (counts[x.player] ?? 0) + 1;
            expect(x.any, `${x.player}'s miss ${counts[x.player]}`).toBe(timeoutRandom(counts[x.player]!));
            if (!x.any) expect(safe).toContain(x.move);
            else {
              expect(legalMoves(b.fen)).toContain(x.move);
              random++;
            }
          }
        }
        m = out.match;
      }
      expect(m.misses).toEqual(counts);
      return { m, random };
    };
    for (const format of ["relay", "pairs"] as const) {
      let random = 0;
      for (const seed of [1, 2, 3]) {
        const a = run(format, seed);
        random += a.random;
        expect(run(format, seed).m).toEqual(a.m);
      }
      expect(random, format).toBeGreaterThan(0);
    }
  });

  it("a missed move takes back a piece the other side just took (the timeout move's recapture, by the board's last move)", () => {
    // (4...Bxf3: White must take back on f3, by the queen or the g-pawn, or be a piece down.)
    const fen = "rn1qkbnr/ppp2ppp/3p4/4P3/4P3/5b2/PPP2PPP/RNBQKB1R w KQkq - 0 5";
    const played = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const m = relay(Array(4).fill(fen), { seed });
      const out = resolveHalf({ ...m, boards: m.boards.map((b) => ({ ...b, moves: ["g4f3"] })) }, NO_INPUTS);
      for (const e of ofKind(out.events, "relay")) {
        expect(e.missed).toBe(true);
        expect(["d1f3", "g2f3"]).toContain(e.move);
        played.add(e.move);
      }
      // (Without the last move the board can't tell, and a safe move at random may leave the piece.)
      for (const e of ofKind(resolveHalf(m, NO_INPUTS).events, "relay")) played.add(e.move);
    }
    expect([...played].some((mv) => mv !== "d1f3" && mv !== "g2f3")).toBe(true);
  });

  it("an increment (a setting) is credited for each move made in time, not for a miss", () => {
    const m = relay(undefined, { incrementMs: 1_000 });
    const moves = firstMoves(m);
    delete moves.a2;
    const out = resolveHalf(m, inputs(m, moves), { a0: DELAY + 4_000, b1: 0, b3: 0 });
    expect(out.match.banks).toEqual([BANK - 4_000 - (CEILING - DELAY) + 1_000, BANK + 2_000]);
    // An increment can lift a squad out of sudden death.
    const zero = relay(undefined, { banksMs: [0, BANK], incrementMs: 1_000 });
    expect(resolveHalf(zero, inputs(zero, firstMoves(zero)), { a0: 1_000, a2: 1_000 }).match.banks[0]).toBe(2_000);
  });
});

describe("Squads: three chess time controls (Eric, Oct 13)", () => {
  const ms = (x: number) => x * 1000;

  it("each option: its bank, top-up, free seconds, increment and cap come into every match; the cap is each move's deadline while the bank lasts, the free seconds in sudden death", () => {
    for (const clock of SQUADS.clocks) {
      const squads = startTeamClocks(bots32(), clock);
      const plan = planLobby(4, { start: "standard", clock }, library);
      for (const round of [0, 1, 2] as const) {
        const m = planMatch(plan, round, 0, [squads[0]!, squads[1]!], library);
        expect(m).toMatchObject({ delayMs: ms(clock.delaySeconds), incrementMs: ms(clock.incrementSeconds), capMs: ms(clock.capSeconds) });
        expect(m.banks).toEqual([0, 1].map(() => ms(clock.bankSeconds) + (round > 0 ? ms(clock.topUpSeconds) : 0)));
        expect(halfDuties(m).duties.every((d) => d.deadlineMs === ms(clock.capSeconds))).toBe(true);
        expect(halfDuties({ ...m, banks: [0, m.banks[1]] }).duties.map((d) => d.deadlineMs)).toEqual(
          halfDuties(m).duties.map((d) => (d.side === 0 ? ms(clock.delaySeconds) : ms(clock.capSeconds))),
        );
      }
    }
  });

  it("the increment banks: a move quicker than the free seconds and the increment earns time back; a slower one costs what's past them", () => {
    const m = relay(undefined, { incrementMs: 2_000, capMs: 15_000 });
    // Squad 0's movers 1 s each (inside the free seconds): +2 s each. Squad 1's 8 s each: 5 s past them each, +2 each.
    const out = resolveHalf(m, inputs(m, firstMoves(m)), { a0: 1_000, a2: 1_000, b1: 8_000, b3: 8_000 });
    expect(out.match.banks).toEqual([BANK + 4_000, BANK - 10_000 + 4_000]);
    expect(ofKind(out.events, "bank")).toEqual([
      { kind: "bank", turn: 0, half: "w", side: 0, drainedMs: 0, leftMs: BANK + 4_000, suddenDeath: false },
      { kind: "bank", turn: 0, half: "w", side: 1, drainedMs: 10_000, leftMs: BANK - 6_000, suddenDeath: false },
    ]);
    // Exactly the free seconds plus the increment: even.
    const even = resolveHalf(m, inputs(m, firstMoves(m)), { a0: DELAY + 2_000, a2: DELAY + 2_000, b1: 0, b3: 0 });
    expect(even.match.banks[0]).toBe(BANK);
    // The bank isn't capped at its start: quick moves take it past it, as on a chess clock (each half, each squad's two
    // moves earn 2 s each).
    let q = relay(undefined, { incrementMs: 2_000, capMs: 15_000 });
    for (let i = 0; i < 6; i++) q = resolveHalf(q, inputs(q, firstMoves(q)), Object.fromEntries(halfDuties(q).duties.map((d) => [d.players[0]!, 500]))).match;
    expect(q.banks).toEqual([BANK + 24_000, BANK + 24_000]);
  });

  it("the cap: a move not made by it is missed (a random move) and earns nothing; the bank drains up to the cap", () => {
    const m = relay(undefined, { incrementMs: 1_000, capMs: 10_000 });
    const d = halfDuties(m).duties;
    expect(d.every((x) => x.deadlineMs === 10_000)).toBe(true);
    const moves = firstMoves(m);
    const absent = d[2]!.players[0]!;
    delete moves[absent];
    const out = resolveHalf(m, inputs(m, moves), { a0: 2_000, b1: 0, b3: 0 });
    expect(out.missed).toEqual([absent]);
    expect(ofKind(out.events, "relay").find((e) => e.player === absent)!.missed).toBe(true);
    // a0 in time (+1 s); the absent mover drained to the cap (7 s past the free seconds) and earned nothing.
    expect(out.match.banks[0]).toBe(BANK - (10_000 - DELAY) + 1_000);
    // A move chosen after the cap doesn't count (out of time).
    const late = resolveHalf(m, inputs(m, firstMoves(m)), { a0: 2_000, a2: 10_001, b1: 0, b3: 0 });
    expect(late.timeouts).toEqual(["a2"]);
  });

  it("sudden death with an increment: at zero the free seconds; a move made in time earns it and lifts the squad out; one missed leaves it at zero", () => {
    const zero = relay(undefined, { banksMs: [0, BANK], incrementMs: 1_000, capMs: 10_000 });
    expect(halfDuties(zero).duties.filter((d) => d.side === 0).every((d) => d.deadlineMs === DELAY)).toBe(true);
    const lifted = resolveHalf(zero, inputs(zero, firstMoves(zero)), { a0: 1_000, a2: DELAY, b1: 0, b3: 0 });
    expect(lifted.match.banks[0]).toBe(2_000);
    expect(ofKind(lifted.events, "bank")[0]).toMatchObject({ side: 0, drainedMs: 0, leftMs: 2_000, suddenDeath: false });
    expect(ofKind(lifted.events, "sudden_death")).toEqual([]);
    expect(matchClocks(lifted.match)[0].suddenDeath).toBe(false);
    // Lifted out, the next move has the cap again, and is cut off when the bank runs out (the free seconds and 1 s each).
    const next = { ...lifted.match, turn: 1, half: "w" as const };
    expect(halfDuties(next).duties.filter((d) => d.side === 0).every((d) => d.deadlineMs === 10_000)).toBe(true);
    // One past the free seconds in sudden death: missed (a random move), no increment for it; the bank stays at zero.
    const one = resolveHalf(zero, inputs(zero, firstMoves(zero)), { a0: 1_000, a2: DELAY + 1, b1: 0, b3: 0 });
    expect(one.timeouts).toEqual(["a2"]);
    expect(one.match.banks[0]).toBe(1_000);
    const both = resolveHalf(zero, inputs(zero, firstMoves(zero)), { a0: DELAY + 1, a2: DELAY + 1, b1: 0, b3: 0 });
    expect(both.match.banks[0]).toBe(0);
    expect(ofKind(both.events, "bank")[0]).toMatchObject({ side: 0, leftMs: 0, suddenDeath: true });
    // (Already in sudden death: no new "sudden_death".)
    expect(ofKind(both.events, "sudden_death")).toEqual([]);
  });

  it("a bank that runs out mid-half is sudden death only if the half's increments don't lift it again", () => {
    // 1 s left, 3 s free, two movers: out at 3.5 s. a0 moves at 3.2 s (in time), a2 thinks on (cut off).
    const m = relay(undefined, { banksMs: [1_000, BANK], incrementMs: 1_000, capMs: 10_000 });
    const think = { a0: 3_200, a2: 9_000, b1: 0, b3: 0 };
    const lifted = resolveHalf(m, inputs(m, firstMoves(m)), think);
    expect(lifted.timeouts).toEqual(["a2"]);
    expect(lifted.match.banks[0]).toBe(1_000);
    expect(ofKind(lifted.events, "sudden_death")).toEqual([]);
    // Without an increment it stays empty: sudden death.
    const plain = resolveHalf({ ...m, incrementMs: 0 }, inputs(m, firstMoves(m)), think);
    expect(plain.match.banks[0]).toBe(0);
    expect(ofKind(plain.events, "sudden_death")).toEqual([{ kind: "sudden_death", turn: 0, half: "w", side: 0 }]);
  });

  it("living on the increment: a squad near zero that moves before its bank runs out never reaches sudden death", () => {
    for (const clock of SQUADS.clocks) {
      let m = relay(undefined, { banksMs: [500, 500], delayMs: ms(clock.delaySeconds), incrementMs: ms(clock.incrementSeconds), capMs: ms(clock.capSeconds) });
      for (let i = 0; i < 24 && !m.result; i++) {
        // Each of a squad's two movers takes the free seconds and its share of the bank, at most the increment.
        const think = Object.fromEntries(halfDuties(m).duties.map((d) => [d.players[0]!, ms(clock.delaySeconds) + Math.min(ms(clock.incrementSeconds), m.banks[d.side] / 2) - 100]));
        const out = resolveHalf(m, inputs(m, firstMoves(m)), think);
        expect(out.missed).toEqual([]);
        expect(ofKind(out.events, "sudden_death")).toEqual([]);
        m = out.match;
        expect(Math.min(...m.banks)).toBeGreaterThan(0);
      }
    }
  });

  it("bots on Bullet (every option): living near zero they move before their squad's bank runs out, so they don't time out", () => {
    // Every seat a bot, thinking by `squadBotThinkMs` with when its squad's bank would run out (as the server asks).
    const run = (clock: (typeof SQUADS.clocks)[number], format: "relay" | "pairs", withCutoff: boolean) => {
      const o = { banksMs: [1_000, 1_000] as [number, number], delayMs: ms(clock.delaySeconds), incrementMs: ms(clock.incrementSeconds), capMs: ms(clock.capSeconds) };
      let m = format === "relay" ? relay(undefined, o) : pairs(undefined, o);
      const rng = mulberry32(9);
      let timeouts = 0;
      let halves = 0;
      for (; halves < 60 && !m.result; halves++) {
        const think: Record<string, number> = {};
        const moves: Record<string, string> = {};
        for (const d of halfDuties(m).duties) {
          const cutoffMs = liveCutoff(m, NO_INPUTS, d);
          const legal = legalMoves(m.boards[d.board]!.fen);
          d.players.forEach((p, i) => {
            think[p] = squadBotThinkMs(rng, { bankMs: m.banks[d.side], incrementMs: m.incrementMs, delayMs: m.delayMs, deadlineMs: d.deadlineMs, ...(withCutoff ? { cutoffMs } : {}) });
            moves[p] = legal[i % legal.length]!;
          });
        }
        const out = resolveHalf(m, inputs(m, moves), think);
        timeouts += out.timeouts.length;
        m = out.match;
      }
      return { timeouts, halves, banks: m.banks };
    };
    for (const clock of SQUADS.clocks) {
      for (const format of ["relay", "pairs"] as const) {
        const r = run(clock, format, true);
        expect(r.halves).toBeGreaterThan(10);
        expect(r.timeouts, `${clock.id} ${format}`).toBe(0);
      }
    }
    // Without knowing when the bank runs out (only the cap), bots near zero are cut off now and then.
    const without = SQUADS.clocks.flatMap((c) => (["relay", "pairs"] as const).map((f) => run(c, f, false).timeouts));
    expect(without.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  it("a match stored before the time controls keeps playing on its old ceiling (20 s); one planned from an old clock keeps that clock's numbers", () => {
    const { capMs: _gone, ...old } = relay();
    const up = upgradeMatch(old as never);
    expect(up.capMs).toBe(SQUADS.legacyCapSeconds * 1000);
    expect(halfDuties(up).duties.every((d) => d.deadlineMs === 20_000)).toBe(true);
    expect(upgradeMatch(up)).toBe(up);
    // Its half plays as it would have: a mover absent all half drains the bank to the old ceiling.
    const moves = firstMoves(up);
    delete moves.a2;
    expect(resolveHalf(up, inputs(up, moves)).match.banks[0]).toBe(BANK - (20_000 - DELAY));
    const normal = { id: "normal", label: "Normal", bankSeconds: 240, topUpSeconds: 60, delaySeconds: 3, incrementSeconds: 0 } as never;
    const squads = startTeamClocks(bots32(), normal);
    const plan = planLobby(4, { start: "standard", clock: normal }, library);
    const r2 = planMatch(plan, 1, 0, [squads[0]!, squads[1]!], library);
    expect(r2).toMatchObject({ banks: [300_000, 300_000], delayMs: 3_000, incrementMs: 0, capMs: 20_000 });
  });
});

describe("Squads round 1: Relay", () => {
  it("each half, every board's side to move moves: two of each squad move and two wait; everyone moves once a turn", () => {
    const m = relay();
    for (let turn = 0; turn < 6; turn++) {
      const moved: string[] = [];
      for (const half of ["w", "b"] as const) {
        const d = halfDuties({ ...m, turn, half }).duties;
        expect(d.map((x) => x.side)).toEqual(half === "w" ? [0, 1, 0, 1] : [1, 0, 1, 0]);
        expect(d.filter((x) => x.side === 0)).toHaveLength(2);
        moved.push(...d.flatMap((x) => x.players));
      }
      expect(moved.sort()).toEqual([...sides[0].seats, ...sides[1].seats].sort());
    }
  });

  it("everyone shifts one board along each turn, and so alternates colors", () => {
    let m = relay();
    const boardOf = (mm: SquadsMatch, id: string) => {
      for (const half of ["w", "b"] as const) for (const d of halfDuties({ ...mm, half }).duties) if (d.players.includes(id)) return d.board;
      return -1;
    };
    const path: number[] = [];
    for (let turn = 0; turn < 5; turn++) {
      path.push(boardOf(m, "a1"));
      m = playHalf(playHalf(m).match).match;
    }
    expect(path).toEqual([1, 2, 3, 0, 1]);
  });

  it("a move is made once; an illegal move or a player without a duty is refused", () => {
    const m = relay();
    const [first] = halfDuties(m).duties;
    const p = first!.players[0]!;
    const r = choose(m, NO_INPUTS, p, "e2e4");
    expect("inputs" in r).toBe(true);
    if (!("inputs" in r)) return;
    expect(choose(m, r.inputs, p, "d2d4")).toEqual({ error: "already_moved" });
    expect(choose(m, NO_INPUTS, p, "e2e5")).toEqual({ error: "illegal" });
    const waiting = sides[0].seats.find((id) => !halfDuties(m).duties.some((x) => x.players.includes(id)))!;
    expect(choose(m, NO_INPUTS, waiting, "e2e4")).toEqual({ error: "no_duty" });
    expect(halfReady(m, r.inputs)).toBe(false);
  });

  it("a board finishing mid-rotation: whoever's turn it would be there sits out (scouts); the rotation carries on", () => {
    let m = relay([WHITE_MATES, START_FEN, START_FEN, START_FEN]);
    const first = playHalf(m, { a0: "a1a8" });
    expect(first.match.boards[0]!.result).toEqual({ winner: "w", reason: "checkmate" });
    expect(first.match.result).toBeNull();
    m = first.match;
    const black = playHalf(m);
    expect(ofKind(black.events, "scout")).toEqual([{ kind: "scout", turn: 0, half: "b", board: 0, side: 1, players: ["b0"] }]);
    expect(ofKind(black.events, "relay")).toHaveLength(3);
    m = black.match;
    const d = halfDuties(m);
    expect(d.scouts.map((x) => x.players[0])).toEqual(["a3"]);
    expect(d.duties.find((x) => x.board === 1)?.players).toEqual(["b0"]);
    expect(halfDuties({ ...m, half: "b" }).duties.find((x) => x.board === 1)?.players).toEqual(["a0"]);
    expect(m.boards.slice(1).every((b) => b.moves.length === 2)).toBe(true);
  });

  it("clinch: passing half the points (2.5 of 4) ends the match at once, boards still going", () => {
    const m = relay([WHITE_MATES, WHITE_STALEMATES, WHITE_MATES, START_FEN]);
    const out = playHalf(m, { a0: "a1a8", b1: "g6f7", a2: "a1a8" });
    expect(out.match.result).toEqual({ winner: 0, points: [2.5, 0.5], how: "clinch" });
    expect(out.match.boards[3]!.result).toBeNull();
    expect(winnerSquad(out.match)).toBe(0);
    expect(() => resolveHalf(out.match, NO_INPUTS)).toThrow();
    expect(halfDuties(out.match).duties).toEqual([]);
  });

  it("a 2-2 tie goes to the squad with more team bank left (no Armageddon)", () => {
    const m = relay([WHITE_MATES, WHITE_MATES, WHITE_MATES, WHITE_MATES]);
    const moves = Object.fromEntries(halfDuties(m).duties.map((x) => [x.players[0]!, "a1a8"]));
    const out = resolveHalf(m, inputs(m, moves), { a0: DELAY + 9_000, a2: DELAY + 9_000, b1: DELAY + 2_000, b3: DELAY + 2_000 });
    const left = [BANK - 18_000, BANK - 4_000];
    expect(out.match.banks).toEqual(left);
    expect(out.match.result).toEqual({ winner: 1, points: [2, 2], how: "time", timeLeft: left });
    expect(winnerSquad(out.match)).toBe(1);
  });

  it("exactly level on points and bank: a seeded coin decides (both ways happen)", () => {
    const seen = new Set<Side>();
    for (let seed = 1; seed < 30; seed++) {
      const m = { ...relay([WHITE_MATES, WHITE_MATES, WHITE_MATES, WHITE_MATES]), seed };
      const moves = Object.fromEntries(halfDuties(m).duties.map((x) => [x.players[0]!, "a1a8"]));
      const out = resolveHalf(m, inputs(m, moves), { a0: 1_000, a2: 1_000, b1: 1_000, b3: 1_000 });
      expect(out.match.result).toMatchObject({ points: [2, 2], how: "coin" });
      expect(resolveHalf(m, inputs(m, moves), { a0: 1_000, a2: 1_000, b1: 1_000, b3: 1_000 }).match.result).toEqual(out.match.result);
      seen.add(out.match.result!.winner!);
    }
    expect([...seen].sort()).toEqual([0, 1]);
  });

  it("the silent safety cap: material decides a board still going at move 120 (here 1, from settings)", () => {
    const s = { ...SQUADS, safetyCap: 1 };
    const m = relay([PAWN_UP, START_FEN, START_FEN, START_FEN], {}, s);
    expect(m.safetyMoves).toBe(1);
    const once = resolveHalf(m, inputs(m, { a0: "e1d1", b1: "e2e4", a2: "e2e4", b3: "e2e4" }), {}, s);
    const out = resolveHalf(once.match, inputs(once.match, { b0: "e8d8", a1: "e7e5", b2: "e7e5", a3: "e7e5" }), {}, s);
    expect(out.match.boards.map((b) => b.result?.reason)).toEqual(["safety_cap", "safety_cap", "safety_cap", "safety_cap"]);
    expect(out.match.boards[0]!.result?.winner).toBe("w");
    expect(out.match.result).toMatchObject({ winner: 0, points: [2.5, 1.5], how: "boards" });
  });

  it("the test-only Next round: material decides every live board; level goes to bank left, then a coin", () => {
    const m = relay([START_FEN, PAWN_UP, START_FEN, START_FEN]);
    const { match, events } = endByMaterial(m);
    expect(match.boards.every((b) => b.result?.reason === "admin")).toBe(true);
    // Board 2 (side 1 White) is a pawn up: side 1 wins it, the three level boards are draws.
    expect(match.result).toEqual({ winner: 1, points: [1.5, 2.5], how: "admin" });
    expect(ofKind(events, "board_end")).toHaveLength(4);
    const played = playHalf(relay(), {}, { a0: DELAY + 9_000 }).match;
    expect(endByMaterial(played).match.result).toMatchObject({ winner: 1, how: "admin" });
    expect(endByMaterial(relay()).match.result?.winner).not.toBeNull();
  });

  it("missed moves reach the players' records through noteActions", () => {
    const squads = formSquads(
      [{ id: "p", members: sides[0].seats.map((id) => ({ id, name: id, isBot: false, skill: null })) }],
      Array.from({ length: 28 }, (_, i) => ({ id: `bot${i}`, name: `B${i}`, isBot: true, skill: 1 })),
      squadsRng(1, "x"),
    ).squads;
    const out = resolveHalf(relay(), NO_INPUTS);
    const after = noteActions(squads, out.acted, out.missed);
    expect(out.missed).toContain("a0");
    expect(after.flatMap((s) => s.players).find((p) => p.id === "a0")!.misses).toBe(1);
  });
});

describe("Squads round 2: Pairs", () => {
  it("partners change every turn, each player picks once a turn, and their board alternates as the schedule says", () => {
    const m = pairs();
    const at = (turn: number, half: "w" | "b") => halfDuties({ ...m, turn, half }).duties.map((d) => [d.board, d.side, ...d.players]);
    expect(at(0, "w")).toEqual([
      [0, 0, "a0", "a1"],
      [1, 1, "b2", "b3"],
    ]);
    expect(at(0, "b")).toEqual([
      [0, 1, "b0", "b1"],
      [1, 0, "a2", "a3"],
    ]);
    expect(at(1, "w")).toEqual([
      [0, 0, "a1", "a3"],
      [1, 1, "b0", "b2"],
    ]);
    for (let turn = 0; turn < 6; turn++) {
      const all = [...at(turn, "w"), ...at(turn, "b")].flatMap((d) => d.slice(2));
      expect(all.sort()).toEqual([...sides[0].seats, ...sides[1].seats].sort());
    }
  });

  it("the pair rule: both pick, your partner's move only with a same-move token left, a change unlocks, everyone locked resolves", () => {
    const m = pairs();
    expect(m.tokens).toEqual([SQUADS.tokens.perMatch, SQUADS.tokens.perMatch]);
    let inp = NO_INPUTS;
    const step = (id: string, mv: string, mm: SquadsMatch = m) => {
      const r = choose(mm, inp, id, mv);
      if ("error" in r) return r.error;
      inp = r.inputs;
      return "ok";
    };
    expect(step("a0", "e2e4")).toBe("ok");
    expect(step("a1", "e2e4", { ...m, tokens: [0, 5] })).toBe("no_tokens");
    expect(step("a1", "e2e4")).toBe("ok");
    expect(step("a1", "d2d4")).toBe("ok");
    inp = lockIn(lockIn(inp, "a0"), "a1");
    expect(step("a1", "c2c4")).toBe("ok");
    expect(inp.locked.a1).toBe(false);
    inp = lockIn(inp, "a1");
    expect(halfReady(m, inp)).toBe(false);
    expect(step("b2", "g1f3")).toBe("ok");
    expect(step("b3", "g1f3", { ...m, tokens: [5, 0] })).toBe("no_tokens");
    expect(step("b3", "b1c3")).toBe("ok");
    inp = lockIn(lockIn(inp, "b2"), "b3");
    expect(halfReady(m, inp)).toBe(true);
  });

  it("a pair drains its squad's bank once, while the slower picker thinks", () => {
    const m = pairs();
    const out = resolveHalf(m, inputs(m, { a0: "e2e4", a1: "d2d4", b2: "g1f3", b3: "b1c3" }), { a0: 3_000, a1: DELAY + 7_000, b2: DELAY + 2_000, b3: 1_000 });
    expect(out.match.banks).toEqual([BANK - 7_000, BANK - 2_000]);
  });

  it("a coin picks which of the two plays (both happen, the same for the same seed)", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
      const m = { ...pairs(), seed };
      const out = resolveHalf(m, inputs(m, { a0: "e2e4", a1: "d2d4", b2: "g1f3", b3: "b1c3" }));
      const e = ofKind(out.events, "pair").find((x) => x.board === 0)!;
      expect(e.picks).toEqual(["e2e4", "d2d4"]);
      expect(e.move).toBe(e.picks[e.coin!]);
      expect(e.same).toBe(false);
      expect(out.match.boards[0]!.moves).toEqual([e.move]);
      seen.add(e.move);
      expect(resolveHalf(m, inputs(m, { a0: "e2e4", a1: "d2d4", b2: "g1f3", b3: "b1c3" }))).toEqual(out);
    }
    expect([...seen].sort()).toEqual(["d2d4", "e2e4"]);
  });

  it("a missed pick becomes a random legal move (never the partner's); the bank drains to the ceiling", () => {
    for (let seed = 1; seed < 30; seed++) {
      const m = { ...pairs(), seed };
      const out = resolveHalf(m, inputs(m, { a0: "e2e4", b2: "g1f3", b3: "b1c3" }), { a0: 2_000 });
      const e = ofKind(out.events, "pair").find((x) => x.board === 0)!;
      expect(e.missed).toEqual([false, true]);
      expect(e.picks[0]).toBe("e2e4");
      expect(e.picks[1]).not.toBe("e2e4");
      expect(legalMoves(START_FEN)).toContain(e.picks[1]);
      expect(out.missed).toEqual(["a1"]);
      expect(out.match.banks[0]).toBe(BANK - (CEILING - DELAY));
    }
    const both = ofKind(resolveHalf(pairs(), NO_INPUTS).events, "pair");
    for (const e of both) expect(e.picks[0]).not.toBe(e.picks[1]);
  });

  it("sudden death in Pairs: a picker who isn't within the free seconds misses; the partner's pick stands", () => {
    const m = pairs(undefined, { banksMs: [0, BANK] });
    const out = resolveHalf(m, inputs(m, { a0: "e2e4", a1: "d2d4", b2: "g1f3", b3: "b1c3" }), { a0: DELAY - 500, a1: DELAY + 500 });
    const e = ofKind(out.events, "pair").find((x) => x.board === 0)!;
    expect(e.missed).toEqual([false, true]);
    expect(e.picks[0]).toBe("e2e4");
    expect(out.timeouts).toEqual(["a1"]);
    expect(out.match.banks).toEqual([0, BANK]);
  });

  it("a board's coin doesn't depend on what happened on the other board (each draw has its own stream)", () => {
    const m = pairs();
    const a = resolveHalf(m, inputs(m, { a0: "e2e4", a1: "d2d4", b2: "g1f3", b3: "b1c3" }));
    const b = resolveHalf(m, inputs(m, { a0: "e2e4", a1: "d2d4", b2: "g1f3" }));
    const coin = (o: typeof a) => ofKind(o.events, "pair").find((x) => x.board === 0)!.coin;
    expect(coin(b)).toBe(coin(a));
  });

  it("only one legal move: it plays itself, with no coin, no misses and no time used", () => {
    const m = pairs([ONE_MOVE, START_FEN]);
    expect(halfDuties(m).forced).toEqual([0]);
    expect(halfDuties(m).duties.map((d) => d.board)).toEqual([1]);
    expect(choose(m, NO_INPUTS, "a0", "a1b2")).toEqual({ error: "no_duty" });
    const out = resolveHalf(m, inputs(m, { b2: "g1f3", b3: "b1c3" }));
    expect(ofKind(out.events, "forced")).toEqual([{ kind: "forced", turn: 0, half: "w", board: 0, side: 0, move: "a1b2" }]);
    expect(out.missed).toEqual([]);
    expect(out.match.banks[0]).toBe(BANK);
  });

  it("1-1 goes to the squad with more bank left; 1.5 of 2 wins outright", () => {
    let tie: SquadsMatch | null = null;
    for (let seed = 1; seed < 60 && !tie; seed++) {
      const m = { ...pairs([WHITE_MATES, WHITE_MATES]), seed };
      const out = resolveHalf(m, inputs(m, { a0: "a1a8", a1: "a1a7", b2: "a1a8", b3: "a1a7" }), { a0: 1_000, a1: 1_000, b2: DELAY + 6_000, b3: 1_000 });
      if (out.match.boards.every((b) => b.result?.reason === "checkmate")) tie = out.match;
    }
    expect(tie?.result).toMatchObject({ winner: 0, points: [1, 1], how: "time" });
    let win: SquadsMatch | null = null;
    for (let seed = 1; seed < 60 && !win; seed++) {
      const m = { ...pairs([WHITE_MATES, WHITE_STALEMATES]), seed };
      const out = resolveHalf(m, inputs(m, { a0: "a1a8", a1: "a1a7", b2: "g6f7", b3: "g6g5" }));
      if (out.match.result) win = out.match;
    }
    expect(win?.result).toEqual({ winner: 0, points: [1.5, 0.5], how: "boards" });
  });

  it("a board ends while the other plays on: its pair scouts", () => {
    let m: SquadsMatch | null = null;
    for (let seed = 1; seed < 60 && !m; seed++) {
      const x = { ...pairs([WHITE_MATES, START_FEN]), seed };
      const out = resolveHalf(x, inputs(x, { a0: "a1a8", a1: "a1a7", b2: "g1f3", b3: "b1c3" }));
      if (out.match.boards[0]!.result) m = out.match;
    }
    expect(m).not.toBeNull();
    const d = halfDuties(m!);
    expect(d.scouts.map((x) => [x.board, x.side, ...x.players])).toEqual([[0, 1, "b0", "b1"]]);
    expect(d.duties.map((x) => [x.board, x.side, ...x.players])).toEqual([[1, 0, "a2", "a3"]]);
    expect(matchResultOf(m!)).toBeNull();
  });
});
