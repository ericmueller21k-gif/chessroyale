import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, cpFromExpected, expectedFromCp, mulberry32, type RideResult, type Settings } from "@chessroyale/core";
import {
  MatchRunner,
  POWER_BANNERS,
  POWER_FX,
  RIDE_STAY,
  SLEIGH_RIDE,
  fenAtPly,
  hangingValue,
  kingAttacked,
  legalMoves,
  matingMoves,
  pickRide,
  pieceAt,
  queenSlain,
  rideCandidates,
  rideDue,
  rideFrom,
  rideGain,
  rideHop,
  rideStay,
  sideToMove,
  stockfishRefuses,
  type EngineLike,
  type RideCandidate,
} from "../src/index.ts";
import { KIT_OPENING, crowdPick, fakeEngine } from "./boss-kit-lib.ts";
import { dueKind, landDue, playDue } from "./steps-lib.ts";

/**
 * Santa's Ultimate Sleigh Ride (bosses/santa.ts; Eric's brief, Dec 17): at the start of his turn two of his pawns and one other piece
 * of his ride to quiet empty squares in your half, the engine's pick for a small edge; then he plays his move.
 */

const S = BOSS_POWERS.santa;

/** Positions from real-ish games, him (Black) to move: you (White) have just moved. */
const BLACK = [
  "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5",
  "r2q1rk1/pp2bppp/2n1bn2/3p4/3P4/2NBBN2/PP3PPP/R2Q1RK1 b - - 5 11",
  "2r2rk1/1p1q1ppp/p2p1n2/4p3/4P3/1PN1QP2/P1P3PP/2KR3R b - - 2 18",
  "r3k2r/pppq1ppp/2n2n2/3pp3/3PP3/2N2N2/PPPQ1PPP/R3K2R b KQkq - 0 8",
  // (Your pawn has just made its double step: the en passant square must go.)
  "rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 3",
];
/** The same, him (White) to move. */
const WHITE = [
  "r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 6",
  "r2q1rk1/pp2bppp/2n1bn2/3p4/3P4/2NBBN2/PP3PPP/R2Q1RK1 w - - 6 12",
  "2r2rk1/1p1q1ppp/p2p1n2/4p3/4P3/1PN1QP2/P1P3PP/2KR3R w - - 3 19",
  "r3k2r/pppq1ppp/2n2n2/3pp3/3PP3/2N2N2/PPPQ1PPP/R3K2R w KQkq - 1 9",
];
const CASES = [...BLACK.map((fen) => ({ fen, his: "b" as const })), ...WHITE.map((fen) => ({ fen, his: "w" as const }))];
const SEEDS = Array.from({ length: 12 }, (_, i) => (i * 2654435761 + 17) >>> 0);

const SQUARES = [..."abcdefgh"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`));
const board = (fen: string) => new Map(SQUARES.flatMap((sq) => (pieceAt(fen, sq) ? [[sq, pieceAt(fen, sq)!] as const] : [])));
const isLight = (sq: string) => (sq.charCodeAt(0) - 97 + Number(sq[1])) % 2 === 0;
const inYourHalf = (sq: string, his: "w" | "b") => (his === "b" ? Number(sq[1]) <= 4 : Number(sq[1]) >= 5);
const promotions = (fen: string) => legalMoves(fen).filter((m) => m.length === 5);
/** He can play on from it: he has a move, and nobody has a mate in one (the ride played is checked for both). */
const sound = (fen: string) => legalMoves(fen).length > 0 && matingMoves(fen).length === 0;
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
/** The squares a pawn or a knight attacks from `sq` (neither depends on what else is on the board). */
function aims(sq: string, piece: string, his: "w" | "b"): string[] {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]);
  const steps = piece === "p" ? [[-1, his === "w" ? 1 : -1], [1, his === "w" ? 1 : -1]] : KNIGHT;
  return steps.map(([df, dr]) => [f + df!, r + dr!] as const).filter(([ff, rr]) => ff >= 0 && ff < 8 && rr >= 1 && rr <= 8).map(([ff, rr]) => `${String.fromCharCode(97 + ff)}${rr}`);
}
/** The list's rides, without the hop it ends with (the riders one rank forward: its own rules, checked apart). */
function ridesOf(fen: string, his: "w" | "b", seed: number, at: number, naughty: string | null = null) {
  const list = rideCandidates(fen, his, seed, at, naughty);
  const hop = rideHop(fen, his, seed, at, naughty);
  return { list, hop, rides: list.filter((c) => c.fen !== hop?.fen) };
}

/** Everything a ride must keep, checked on one candidate. */
function holds(fen: string, his: "w" | "b", c: RideCandidate, naughty: string | null, label: string) {
  const you = his === "w" ? "b" : "w";
  const before = board(fen);
  const after = board(c.fen);
  // Who rode: at most two pawns and one other piece, in that order, never his king or his naughty pawn, each from its own square.
  const pawns = c.moves.filter((m) => m.piece === "p");
  const others = c.moves.filter((m) => m.piece !== "p");
  expect(pawns.length, label).toBeLessThanOrEqual(S.ridePawns);
  expect(others.length, label).toBeLessThanOrEqual(S.ridePieces);
  expect(c.moves.length, label).toBeGreaterThan(0);
  expect(c.moves.map((m) => m.piece), label).toEqual([...pawns, ...others].map((m) => m.piece));
  expect(new Set(c.moves.map((m) => m.from)).size, label).toBe(c.moves.length);
  expect(new Set(c.moves.map((m) => m.to)).size, label).toBe(c.moves.length);
  for (const m of c.moves) {
    expect(before.get(m.from), label).toEqual({ color: his, type: m.piece });
    expect(m.piece, label).not.toBe("k");
    expect(m.from, label).not.toBe(naughty);
    // Where it landed: an empty square in your half (so never its own); a pawn on his fifth or sixth rank; a bishop on its own color.
    expect(before.has(m.to), `${label} ${m.to} was empty`).toBe(false);
    expect(inYourHalf(m.to, his), `${label} ${m.to}`).toBe(true);
    if (m.piece === "p") expect(m.to[1], label).toMatch(his === "b" ? /[43]/ : /[56]/);
    if (m.piece === "b") expect(isLight(m.to), label).toBe(isLight(m.from));
    expect(after.get(m.to), label).toEqual({ color: his, type: m.piece });
    expect(after.has(m.from), label).toBe(c.moves.some((x) => x.to === m.from));
    // A quiet square: a pawn or a knight lands attacking nothing of yours worth more than itself (so it never forks or gives check).
    if (m.piece === "p" || m.piece === "n")
      for (const sq of aims(m.to, m.piece, his)) {
        const x = after.get(sq);
        if (x && x.color === you) expect(VALUE[x.type]!, `${label} ${m.to} attacks ${sq}`).toBeLessThanOrEqual(VALUE[m.piece]!);
      }
  }
  // Nothing else moved.
  const touched = new Set(c.moves.flatMap((m) => [m.from, m.to]));
  for (const sq of SQUARES) if (!touched.has(sq)) expect(after.get(sq), `${label} ${sq}`).toEqual(before.get(sq));
  // Still his move; no en passant square; neither king attacked; the engine plays it.
  expect(sideToMove(c.fen), label).toBe(his);
  expect(c.fen.split(" ")[3], label).toBe("-");
  expect(kingAttacked(c.fen, you), `${label} gives check`).toBe(false);
  expect(kingAttacked(c.fen, his), `${label} leaves his king in check`).toBe(false);
  expect(stockfishRefuses(c.fen), label).toBeNull();
  // No promotion he didn't have; neither side has more hanging than before. (Whether he can play on from it is the search's to
  // throw out, and the ride played is checked once more: "in a battle" below.)
  const had = new Set(promotions(fen));
  expect(promotions(c.fen).filter((m) => !had.has(m)), label).toEqual([]);
  expect(hangingValue(c.fen, his), label).toBeLessThanOrEqual(hangingValue(fen, his));
  expect(hangingValue(c.fen, you), label).toBeLessThanOrEqual(hangingValue(fen, you));
}

describe("Santa's Sleigh Ride: who rides, and where they land", () => {
  it("every candidate keeps the rules, for either side, and the list is the same for the same seed", () => {
    let checked = 0;
    for (const { fen, his } of CASES)
      for (const seed of SEEDS) {
        const { list, hop, rides } = ridesOf(fen, his, seed, 7);
        expect(rides.length, `${fen} ${seed}`).toBeLessThanOrEqual(S.rideCandidates);
        expect(new Set(list.map((c) => c.fen.split(" ")[0])).size).toBe(list.length);
        for (const c of rides) holds(fen, his, c, null, `${fen} ${seed} ${c.moves.map((m) => m.from + m.to).join(",")}`);
        // The hop is the list's last candidate, so the search looks at it like any other.
        if (hop) expect(list.at(-1), `${fen} ${seed}`).toEqual(hop);
        expect(list.length).toBe(rides.length + (hop ? 1 : 0));
        expect(rideCandidates(fen, his, seed, 7)).toEqual(list);
        checked += rides.length;
      }
    expect(checked).toBeGreaterThan(500);
  });

  it("a pawn lands on his fifth rank more often than on his sixth", () => {
    let fifth = 0;
    let sixth = 0;
    for (const { fen, his } of CASES)
      for (const seed of SEEDS)
        for (const c of ridesOf(fen, his, seed, 7).rides)
          for (const m of c.moves) if (m.piece === "p") (m.to[1] === (his === "w" ? "5" : "4") ? fifth++ : sixth++);
    expect(sixth).toBeGreaterThan(0);
    expect(fifth).toBeGreaterThan(sixth * 2);
  });

  it("no rider lands where it wins something at once: his knight never lands on a fork or a check", () => {
    // (Your queen on d3, your rook on b1 and your king on g1: these are the squares his knight would attack one of them from.)
    const fen = "4k3/pp3ppp/2n5/8/8/3Q4/P4PPP/1R4K1 b - - 0 30";
    const loud = ["b2", "b4", "c1", "e1", "f4", "a3", "c3", "d2", "e2", "f3", "h3"];
    let knights = 0;
    for (const seed of SEEDS)
      for (const c of ridesOf(fen, "b", seed, 5).rides)
        for (const m of c.moves) {
          if (m.piece !== "n") continue;
          knights++;
          expect(loud, `${seed} ${m.to}`).not.toContain(m.to);
        }
    expect(knights).toBeGreaterThan(0);
  });

  it("differs by the seed and by the turn", () => {
    const { fen, his } = CASES[1]!;
    const a = rideCandidates(fen, his, 5, 7).map((c) => c.fen);
    expect(a.length).toBeGreaterThan(5);
    expect(rideCandidates(fen, his, 6, 7).map((c) => c.fen)).not.toEqual(a);
    expect(rideCandidates(fen, his, 5, 8).map((c) => c.fen)).not.toEqual(a);
  });

  it("his naughty pawn never rides, and his nice pawn may", () => {
    const { fen, his } = CASES[1]!;
    let nice = 0;
    for (const seed of SEEDS) {
      for (const c of ridesOf(fen, his, seed, 3, "a7").list) {
        expect(c.moves.some((m) => m.from === "a7")).toBe(false);
        expect(pieceAt(c.fen, "a7")).toEqual({ color: "b", type: "p" });
        if (c.moves.some((m) => m.from === "b7")) nice++;
      }
    }
    expect(nice).toBeGreaterThan(0);
  });

  it("fewer ride when he has fewer: one pawn and no other piece, or nobody but his king", () => {
    const onePawn = "4k3/4p3/8/8/8/8/3PPP2/4K3 b - - 0 30";
    const list = rideCandidates(onePawn, "b", 3, 9);
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) expect(c.moves.map((m) => m.piece)).toEqual(["p"]);
    expect(rideCandidates("4k3/8/8/8/8/8/3PPP2/4K3 b - - 0 30", "b", 3, 9)).toEqual([]);
    expect(rideHop("4k3/8/8/8/8/8/3PPP2/4K3 b - - 0 30", "b", 3, 9)).toBeNull();
  });

  it("his castling right goes with a rook that rides off its corner", () => {
    const fen = BLACK[3]!;
    let rode = 0;
    for (let seed = 0; seed < 40; seed++)
      for (const c of rideCandidates(fen, "b", seed, 3)) {
        const rights = c.fen.split(" ")[2]!;
        expect(rights.includes("q")).toBe(!c.moves.some((m) => m.from === "a8"));
        expect(rights.includes("k")).toBe(!c.moves.some((m) => m.from === "h8"));
        expect(rights).toContain("K");
        expect(rights).toContain("Q");
        if (c.moves.some((m) => m.from === "a8" || m.from === "h8")) rode++;
      }
    expect(rode).toBeGreaterThan(0);
  });

  it("no candidate while he is in check (a ride never blocks one)", () => {
    // (Your queen gives check down the file: no rider may land between, as no rider takes a move.)
    const fen = "4k3/pppp1ppp/8/8/8/8/PPPP1PPP/4QK2 b - - 0 20";
    expect(kingAttacked(fen, "b")).toBe(true);
    for (const c of rideCandidates(fen, "b", 3, 9)) expect(kingAttacked(c.fen, "b")).toBe(false);
  });
});

describe("Santa's Sleigh Ride: the hop, when nothing was searched", () => {
  it("the first try's riders each hop one rank forward where that holds together; a bishop stays", () => {
    let hopped = 0;
    for (const { fen, his } of CASES)
      for (const seed of SEEDS) {
        const hop = rideHop(fen, his, seed, 7);
        expect(rideHop(fen, his, seed, 7)).toEqual(hop);
        if (!hop) continue;
        hopped++;
        const label = `${fen} ${seed}`;
        expect(hop.moves.length, label).toBeLessThanOrEqual(S.ridePawns + S.ridePieces);
        for (const m of hop.moves) {
          expect(m.to[0], label).toBe(m.from[0]);
          expect(Number(m.to[1]) - Number(m.from[1]), label).toBe(his === "w" ? 1 : -1);
          expect(m.piece, label).not.toBe("b");
          expect(m.piece, label).not.toBe("k");
          // (A pawn never hops onto his seventh rank.)
          if (m.piece === "p") expect(Number(m.to[1]), label).toBeGreaterThanOrEqual(3);
          if (m.piece === "p") expect(Number(m.to[1]), label).toBeLessThanOrEqual(6);
          expect(pieceAt(hop.fen, m.to), label).toEqual({ color: his, type: m.piece });
        }
        const you = his === "w" ? "b" : "w";
        expect(sideToMove(hop.fen), label).toBe(his);
        expect(kingAttacked(hop.fen, you), label).toBe(false);
        expect(kingAttacked(hop.fen, his), label).toBe(false);
        expect(stockfishRefuses(hop.fen), label).toBeNull();
        expect(sound(hop.fen), label).toBe(true);
        const had = new Set(promotions(fen));
        expect(promotions(hop.fen).filter((m) => !had.has(m)), label).toEqual([]);
        expect(hangingValue(hop.fen, his), label).toBeLessThanOrEqual(hangingValue(fen, his));
      }
    expect(hopped).toBeGreaterThan(40);
  });

  it("his naughty pawn never hops", () => {
    for (const seed of SEEDS) {
      const hop = rideHop(BLACK[1]!, "b", seed, 3, "a7");
      expect(hop?.moves.some((m) => m.from === "a7") ?? false).toBe(false);
    }
  });

  it("his nice pawn stays off the sleigh too: it never hops and is in no candidate (the review of Dec 19)", () => {
    const fen = BLACK[1]!;
    const pawns = [..."abcdefgh"].map((f) => `${f}7`).filter((sq) => pieceAt(fen, sq)?.type === "p");
    expect(pawns.length).toBeGreaterThanOrEqual(4);
    const [naughty, nice] = [pawns[0]!, pawns[1]!];
    let rides = 0;
    for (const seed of SEEDS) {
      const stay = rideStay({ naughty, nice });
      const hop = rideHop(fen, "b", seed, 3, stay);
      expect(hop?.moves.some((m) => m.from === naughty || m.from === nice) ?? false).toBe(false);
      for (const c of rideCandidates(fen, "b", seed, 3, stay)) {
        rides++;
        expect(c.moves.some((m) => m.from === naughty || m.from === nice), c.fen).toBe(false);
      }
    }
    expect(rides).toBeGreaterThan(100);
    // (Without the list his nice pawn does ride in some of them: the rule is what keeps it off.)
    const loose = SEEDS.flatMap((seed) => rideCandidates(fen, "b", seed, 3, naughty));
    expect(loose.some((c) => c.moves.some((m) => m.from === nice))).toBe(true);
    // (No hats, or a hat gone: nothing stays off for it.)
    expect(rideCandidates(fen, "b", SEEDS[0]!, 3, rideStay(null))).toEqual(rideCandidates(fen, "b", SEEDS[0]!, 3));
    expect(rideCandidates(fen, "b", SEEDS[0]!, 3, rideStay({ naughty, nice: null }))).toEqual(rideCandidates(fen, "b", SEEDS[0]!, 3, naughty));
  });
});

describe("Santa's Sleigh Ride: the pick", () => {
  /** His expected score at an edge of `cp` centipawns. */
  const at = (cp: number) => expectedFromCp(cp);
  const c = (fen: string, cp: number, mate = false) => ({ fen, his: at(cp), ...(mate ? { mate } : {}) });

  it("centipawns and expected scores convert both ways", () => {
    for (const cp of [-600, -150, 0, 60, 100, 250, 900]) expect(cpFromExpected(expectedFromCp(cp))).toBeCloseTo(cp, 6);
    expect(rideGain(at(0), at(100))).toBeCloseTo(100, 6);
    expect(rideGain(at(-300), at(-200))).toBeCloseTo(100, 6);
  });

  it("takes the gain nearest the target inside the band", () => {
    expect(pickRide(at(0), [c("a", 65), c("b", 110), c("c", 145), c("d", 400)])).toEqual({ fen: "b", gain: 110 });
    expect(pickRide(at(-200), [c("a", -135), c("b", -95), c("c", 60)])).toEqual({ fen: "b", gain: 105 });
  });

  it("with none in the band, the nearest below it, down to a ride that costs him rideWorst, never one past the band", () => {
    expect(pickRide(at(0), [c("worse", -30), c("ten", 10), c("forty", 40), c("big", 300)])).toEqual({ fen: "forty", gain: 40 });
    expect(pickRide(at(0), [c("worse", -30), c("big", 300)])).toEqual({ fen: "worse", gain: -30 });
    expect(pickRide(at(0), [c("edge", -S.rideWorst), c("big", 300)])).toEqual({ fen: "edge", gain: -S.rideWorst });
    expect(pickRide(at(0), [c("bad", -S.rideWorst - 1), c("big", 300)])).toBeNull();
    expect(pickRide(at(0), [c("big", 151)])).toBeNull();
    expect(pickRide(at(0), [])).toBeNull();
  });

  it("never past the cap: his edge after at most rideCap, or his edge before plus the band's low end when he was already ahead", () => {
    // From +150: +250 is the cap, so a gain of 100 is taken and one of 130 isn't.
    expect(pickRide(at(150), [c("a", 250), c("b", 280)])).toEqual({ fen: "a", gain: 100 });
    expect(pickRide(at(150), [c("b", 280)])).toBeNull();
    // From +400 (past the cap already): only the band's low end, or a smaller step.
    expect(pickRide(at(400), [c("a", 460), c("b", 500)])).toEqual({ fen: "a", gain: 60 });
    expect(pickRide(at(400), [c("b", 500), c("s", 430)])).toEqual({ fen: "s", gain: 30 });
    // Far behind, a band's gain is always under the cap.
    expect(pickRide(at(-500), [c("a", -400)])).toEqual({ fen: "a", gain: 100 });
  });

  it("never a line with a forced mate, either way; ties by the position's text", () => {
    expect(pickRide(at(0), [c("mate", 100, true), c("forty", 40)])).toEqual({ fen: "forty", gain: 40 });
    expect(pickRide(at(0), [c("z", 100), c("m", 100)])).toEqual({ fen: "m", gain: 100 });
  });
});

describe("Santa's Sleigh Ride: the search", () => {
  const fen = BLACK[1]!;
  const cands = rideCandidates(fen, "b", 11, 9).map((x) => x.fen);
  // His edge in the real position: level; a candidate's is 25 cp a step better (25, 50 ... ).
  const his = (f: string) => (f === fen ? 0.5 : expectedFromCp((cands.indexOf(f) + 1) * 25));
  const engineFor = (asked: [string, number][]): EngineLike => ({
    ...fakeEngine(),
    topMoves: async () => {
      throw new Error("the ride asks for its own budget");
    },
    topMovesAt: async (f, n, nodes) => {
      asked.push([f, nodes]);
      return [{ move: legalMoves(f)[0]!, expected: his(f) }].slice(0, n);
    },
  });

  it("glances at every candidate, then looks properly at the few nearest the target, and picks from those", async () => {
    expect(cands.length).toBeGreaterThanOrEqual(8);
    const asked: [string, number][] = [];
    const pick = await rideFrom([engineFor(asked), engineFor(asked)], fen, cands);
    // Gains 25, 50, 75, 100 ...: the 4th is the target.
    expect(pick).toEqual({ fen: cands[3], gain: 100 });
    const glance = asked.filter(([, n]) => n === S.rideScreenNodes).map(([f]) => f);
    const look = asked.filter(([, n]) => n === S.rideNodes).map(([f]) => f);
    expect(glance.sort()).toEqual([fen, ...cands].sort());
    // (The four nearest 100: 100, then 75 and 125, then 50 or 150 by the position's text.)
    expect(look).toHaveLength(1 + S.rideConfirm);
    expect(look).toEqual(expect.arrayContaining([fen, cands[2]!, cands[3]!, cands[4]!]));
  });

  it("stops glancing once its time has passed, and picks from what it has seen", async () => {
    const asked: [string, number][] = [];
    // (A clock that jumps past the budget after the position before and three candidates have been asked.)
    const now = () => (asked.length >= 4 ? S.rideTimeMs + 1 : 0);
    const pick = await rideFrom([engineFor(asked)], fen, cands, BOSS_POWERS, now);
    expect(asked.map(([f]) => f)).toEqual([fen, cands[0], cands[1], cands[2]]);
    expect(asked.every(([, n]) => n === S.rideScreenNodes)).toBe(true);
    // Gains 25, 50, 75: none of the three seen is over the band's low end but 75, which is.
    expect(pick).toEqual({ fen: cands[2], gain: 75 });
  });

  it("the proper look is inside the same time: nothing new is asked past it, and the pick is made from the glance", async () => {
    const asked: [string, number][] = [];
    // (A clock that jumps past the deadline once the glance is done and two positions have been looked at properly.)
    const now = () => (asked.filter(([, n]) => n === S.rideNodes).length >= 2 ? S.rideTimeMs + 1 : 0);
    const pick = await rideFrom([engineFor(asked)], fen, cands, BOSS_POWERS, now);
    expect(asked.filter(([, n]) => n === S.rideScreenNodes)).toHaveLength(1 + cands.length);
    expect(asked.filter(([, n]) => n === S.rideNodes)).toHaveLength(2);
    // (The glance's own pick: gains 25, 50, 75, 100 ...; the 4th is the target.)
    expect(pick).toEqual({ fen: cands[3], gain: 100 });
  });

  it("a proper look still running at the deadline is not waited for: the glance's pick, on time", async () => {
    const asked: [string, number][] = [];
    const fast = engineFor(asked);
    // (An engine whose proper looks never come back.)
    const stuck: EngineLike = { ...fast, topMovesAt: (f, n, nodes) => (nodes === S.rideNodes ? new Promise(() => undefined) : fast.topMovesAt!(f, n, nodes)) };
    const short = { santa: { ...S, rideTimeMs: 60 } } as unknown as Pick<typeof BOSS_POWERS, "santa">;
    const t0 = Date.now();
    const pick = await rideFrom([stuck], fen, cands, short);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(pick).toEqual({ fen: cands[3], gain: 100 });
  });

  it("nothing searched (no engine, no candidate, no score for the position before): null, which lands as the hop", async () => {
    const asked: [string, number][] = [];
    expect(await rideFrom([], fen, cands)).toBeNull();
    expect(await rideFrom([engineFor(asked)], fen, [])).toBeNull();
    const silent: EngineLike = { ...fakeEngine(), topMovesAt: async () => [] };
    expect(await rideFrom([silent], fen, cands)).toBeNull();
  });

  it("it looked and no ride is small enough, or the position before has a forced mate: nobody rides", async () => {
    const stay = { fen: null, gain: null };
    const mated: EngineLike = { ...fakeEngine(), topMovesAt: async (f) => [{ move: legalMoves(f)[0]!, expected: 0.99, mate: 3 }] };
    expect(await rideFrom([mated], fen, cands)).toEqual(stay);
    // Every ride is worth six pawns to him: all past the band.
    const huge: EngineLike = { ...fakeEngine(), topMovesAt: async (f) => [{ move: legalMoves(f)[0]!, expected: f === fen ? 0.5 : expectedFromCp(600) }] };
    expect(await rideFrom([huge], fen, cands)).toEqual(stay);
    // Every ride leaves a forced mate: none is picked.
    const mates: EngineLike = { ...fakeEngine(), topMovesAt: async (f) => [{ move: legalMoves(f)[0]!, expected: f === fen ? 0.5 : expectedFromCp(100), ...(f === fen ? {} : { mate: 4 }) }] };
    expect(await rideFrom([mates], fen, cands)).toEqual(stay);
  });
});

describe("Santa's Sleigh Ride in a battle", () => {
  const settings = (patch: Partial<Settings> = {}) => ({ ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: "santa", bossAloneMaia: 1800, bossDifficulty: 0, bossUnfinished: false, bossHidden: false, bossPowerTest: "", maxMoves: 60, ...patch }) as Settings;
  const start = (seed: number, patch: Partial<Settings> = {}, raidSide: "w" | "b" = "w") =>
    new MatchRunner({ settings: settings(patch), rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide });
  const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
  async function crowdMove(r: MatchRunner) {
    r.deal();
    const fen = fenOf(r);
    const allowed = r.crowdAllowed() ?? legalMoves(fen);
    await r.score(new Map([["h0", { move: crowdPick(fen, allowed, mulberry32(fen.length * 31 + allowed.length)), thinkMs: 1000 }]]));
  }
  /** A battle at the start of his turn with the ride due: one turn played, then the trigger, then your move. */
  async function atRide(seed: number, raidSide: "w" | "b" = "w") {
    const r = start(seed, {}, raidSide);
    // (He plays White when you play Black: his first move comes before yours.)
    if (r.bossToMove()) await r.playBoss();
    await crowdMove(r);
    await r.playBoss();
    expect(r.triggerUltimate()).toBe(true);
    await crowdMove(r);
    expect(dueKind(r)).toBe("sleigh");
    return r;
  }
  const listOf = (r: MatchRunner) => rideCandidates(fenOf(r), r.boss!.crowdSide === "w" ? "b" : "w", r.boss!.powers!.seed, r.boss!.crowdMoves, rideStay(r.boss!.powers!.santa));

  it("his battles have the meter: no `noUlt` from his opening", () => {
    const r = start(3);
    expect(r.boss!.powers!.noUlt).toBeUndefined();
    expect(rideDue(r.boss)).toBe(false);
  });

  it("the meter full: RAGE! as a turn begins; after your move, the ride at the start of his turn, then his move", async () => {
    const r = start(5, { bossPowerTest: "sleighride" });
    await crowdMove(r);
    await r.playBoss();
    const b = r.boss!;
    expect(b.powers!.turn).toBe(2);
    expect(b.powers!.warnAt).toBe(2);
    expect(b.powers!.events.map((e) => e.kind)).toContain("warn");
    expect(r.bossView()!.powers!.warned).toBe(true);
    await crowdMove(r);
    expect(dueKind(r)).toBe("sleigh");
    expect(rideDue(r.boss)).toBe(true);
    const before = fenOf(r);
    const id = r.state.boards[0]!;
    const ply = r.boards.get(id)!.history.length;
    const list = listOf(r);
    expect((r.stepAsk() as { candidates: string[] }).candidates).toEqual(list.map((c) => c.fen));
    const res = (await playDue(r, "sleigh")) as RideResult;
    expect(res.at).toBe(2);
    expect(res.before).toBe(before);
    const after = fenOf(r);
    if (res.moves.length) {
      expect(after).not.toBe(before);
      // A base where the position changed: replays keep his riders where they landed.
      expect(r.boards.get(id)!.bases).toContainEqual({ ply, fen: after });
      expect(fenAtPly(r.boards.get(id)!.history, ply, r.boards.get(id)!.bases)).toBe(after);
      for (const m of res.moves) expect(pieceAt(after, m.to)).toEqual({ color: "b", type: m.piece });
    } else expect(after).toBe(before);
    expect(dueKind(r)).toBeNull();
    expect(rideDue(r.boss)).toBe(false);
    expect(r.boss!.powers!.ultAt).toBe(2);
    expect(r.boss!.powers!.ults).toBe(1);
    expect(r.boss!.powers!.events.at(-1)).toEqual(res.moves.length ? { kind: "sleigh", turn: 2 } : { kind: "sleigh", turn: 2, empty: true });
    expect(r.bossView()!.powers!.ride).toEqual(res);
    // (The ride has played before his move: your banner for his queen isn't waited for a second time.)
    expect(queenSlain({ ...r.bossView()!, board: r.boards.get(id)! } as never)).toBe(false);
    // Then his move, as usual, from the position the ride left.
    expect(sideToMove(after)).toBe("b");
    await r.playBoss();
    expect(r.boards.get(id)!.history.length).toBe(ply + 1);
    expect(sideToMove(fenOf(r))).toBe("w");
    // The next turn: not due again, and the warning is gone.
    await crowdMove(r);
    expect(dueKind(r)).toBeNull();
    expect(r.boss!.powers!.warnAt).toBeUndefined();
  });

  it("online: the host's pick lands when it is one of the candidates, and neither hatted pawn rides", async () => {
    let landed = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = await atRide(seed);
      const hats = r.boss!.powers!.santa!;
      const list = listOf(r);
      if (!list.length) continue;
      // (No candidate takes a hatted pawn along: his naughty pawn and his nice one stay off the sleigh.)
      for (const c of list) expect(c.moves.some((m) => m.from === hats.nice || m.from === hats.naughty), c.fen).toBe(false);
      const pick = list[0]!;
      if (!sound(pick.fen)) continue;
      const res = landDue(r, "sleigh", pick.fen) as RideResult;
      expect(fenOf(r)).toBe(pick.fen);
      expect(res.moves).toEqual(pick.moves);
      expect(res.gain).toBeNull();
      // (So the hats are where they were, each still on its pawn.)
      const now = r.boss!.powers!.santa!;
      expect(now).toEqual(hats);
      if (now.nice) expect(pieceAt(fenOf(r), now.nice)).toEqual({ color: "b", type: "p" });
      expect(pieceAt(fenOf(r), now.naughty!)).toEqual({ color: "b", type: "p" });
      landed++;
      await r.playBoss();
    }
    expect(landed).toBeGreaterThan(0);
  });

  it("online: no answer, or one that isn't a candidate, and the riders hop a rank (or nobody rides); the sleigh still crosses", async () => {
    for (const answer of [null, "", "8/8/8/8/8/8/8/8 b - - 0 1"]) {
      const r = await atRide(4);
      const before = fenOf(r);
      const hop = rideHop(before, "b", r.boss!.powers!.seed, r.boss!.crowdMoves, rideStay(r.boss!.powers!.santa));
      const res = landDue(r, "sleigh", answer) as RideResult;
      expect(res.moves).toEqual(hop?.moves ?? []);
      expect(res.gain).toBeNull();
      expect(fenOf(r)).toBe(hop?.fen ?? before);
      expect(dueKind(r)).toBeNull();
      expect(r.boss!.powers!.events.at(-1)).toEqual(res.moves.length ? { kind: "sleigh", turn: r.boss!.powers!.turn } : { kind: "sleigh", turn: r.boss!.powers!.turn, empty: true });
      await r.playBoss();
    }
  });

  it("online: the host's engines looked and found no ride small enough: nobody rides, and the sleigh still crosses", async () => {
    const r = await atRide(4);
    const before = fenOf(r);
    const hats = r.boss!.powers!.santa;
    const res = landDue(r, "sleigh", RIDE_STAY) as RideResult;
    expect(res).toEqual({ at: r.boss!.crowdMoves, before, moves: [], gain: null });
    expect(fenOf(r)).toBe(before);
    expect(r.boss!.powers!.santa).toEqual(hats);
    expect(dueKind(r)).toBeNull();
    expect(r.boss!.powers!.ultAt).toBe(r.boss!.crowdMoves);
    // (Its event says nobody rode: the screen's dock line.)
    expect(r.boss!.powers!.events.at(-1)).toEqual({ kind: "sleigh", turn: r.boss!.powers!.turn, empty: true });
    expect(r.bossView()!.powers!.ride).toEqual(res);
    await r.playBoss();
  });

  it("online: a candidate he couldn't play on from never lands (the hop instead)", async () => {
    const r = await atRide(4);
    const before = fenOf(r);
    const list = listOf(r);
    const hop = rideHop(before, "b", r.boss!.powers!.seed, r.boss!.crowdMoves, rideStay(r.boss!.powers!.santa));
    for (const c of list) expect(sound(c.fen) || c.fen !== hop?.fen).toBe(true);
    const res = landDue(r, "sleigh", list.find((c) => !sound(c.fen))?.fen ?? "") as RideResult;
    expect(fenOf(r)).toBe(hop?.fen ?? before);
    expect(res.moves).toEqual(hop?.moves ?? []);
  });

  it("when you play Black, his riders land on ranks 5 to 8", async () => {
    const r = await atRide(6, "b");
    const hop = rideHop(fenOf(r), "w", r.boss!.powers!.seed, r.boss!.crowdMoves, rideStay(r.boss!.powers!.santa));
    const list = listOf(r).filter((c) => c.fen !== hop?.fen);
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) for (const m of c.moves) expect(Number(m.to[1])).toBeGreaterThanOrEqual(5);
    const res = (await playDue(r, "sleigh")) as RideResult;
    for (const m of res.moves) expect(pieceAt(fenOf(r), m.to)).toEqual({ color: "w", type: m.piece });
    await r.playBoss();
  });

  it("a runner restored from its snapshot works out the same ride (the lobby server restores it on every event)", async () => {
    const r = await atRide(7);
    const restored = MatchRunner.restore(structuredClone(r.snapshot()), { settings: settings(), rng: mulberry32(7), engines: [fakeEngine()], library: [KIT_OPENING] });
    expect(dueKind(restored)).toBe("sleigh");
    expect(restored.stepAsk()).toEqual(r.stepAsk());
  });
});

describe("Santa's Sleigh Ride: its beats", () => {
  it("runs in order, three riders at most, and its moment is its whole length", () => {
    const t = SLEIGH_RIDE;
    expect(POWER_FX.sleigh).toBe(t.total);
    expect(POWER_BANNERS.sleigh).toEqual([[0, t.inAt]]);
    expect(t.hopAt).toHaveLength(S.ridePawns + S.ridePieces);
    expect(t.dropAt).toHaveLength(S.ridePawns + S.ridePieces);
    const order = [0, t.inAt, t.stopAt, t.boardAt, t.boardAt + t.boardMs, ...t.hopAt, t.hopAt.at(-1)! + t.hopMs, t.offAt, t.goneAt, t.backAt, ...t.dropAt, t.dropAt.at(-1)! + t.dropMs, t.outAt, t.homeAt, t.total];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (let i = 1; i < t.hopAt.length; i++) expect(t.hopAt[i]! - t.hopAt[i - 1]!).toBeLessThan(t.hopMs + 1);
  });
});
