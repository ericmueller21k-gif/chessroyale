import { describe, expect, it } from "vitest";
import { EXTRA_CHECKS as E } from "@chessroyale/core";
import { applyMove, legalMoves, sanLineToUci } from "@chessroyale/chess";
import popular from "@chessroyale/chess/data/opening-check.json";
import { fenOf, goesOn, madeUpSpots, openingSum, ownSpots, pickSpots, plain, popularSpots, type PastGame } from "../src/checks-openings.ts";

/** The openings an extra check asks (checks-openings.ts). */
const uci = (san: string) => sanLineToUci(san.split(" "));
const game = (you: "w" | "b", san: string): PastGame => ({ you, moves: uci(san) });
const SCOTCH = "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6 b3 g6";
const pickable = (moves: number) => popularSpots().filter((s) => goesOn(s, fenOf(s.moves), moves)).length;
const none = { you: "w", moves: [] } as const;

describe("the popular openings", () => {
  it("each has its own name and position, every known move is legal, and nearly all have a question of three moves from six half-moves deep", () => {
    const spots = popularSpots();
    expect(new Set(spots.map((s) => s.name)).size).toBe(spots.length);
    expect(new Set(spots.map((s) => fenOf(s.moves))).size).toBe(spots.length);
    for (const s of spots) {
      const fen = fenOf(s.moves);
      expect(s.moves.length, s.name).toBeGreaterThanOrEqual(E.openFrom);
      expect(plain(s.moves, fen, s.next(fen)[0]!), s.name).toBe(false);
    }
    // (One opening's line is too short at that depth, and another has one question only.)
    expect([1, 3].map((n) => pickable(n))).toEqual([39, 38]);
    const found = new Set<string>();
    const walk = (fen: string, next: (fen: string) => readonly string[]) => {
      const key = fen.split(" ").slice(0, 4).join(" ");
      if (found.has(key) || !next(fen).length) return;
      found.add(key);
      const legal = legalMoves(fen);
      for (const m of next(fen)) {
        expect(legal, key).toContain(m);
        walk(applyMove(fen, m), next);
      }
    };
    for (const o of popular.openings) walk(fenOf(o.moves.split(" ")), spots[0]!.next);
    expect(found.size, "every position of the set is reached").toBe(Object.keys(popular.known).length);
    for (let i = 0; i < 50; i++) expect(new Set(pickSpots(3, 1, [], none).map((p) => p.name.split(",")[0])).size, "three families").toBe(3);
  });
});

describe("the player's own openings", () => {
  const thrice = [1, 2, 3].map(() => game("w", SCOTCH));

  it("a line they've played three times is asked from its deepest position, and two times isn't enough", () => {
    expect(ownSpots(thrice.slice(1), [])).toEqual([]);
    const [spot, ...more] = ownSpots(thrice, []);
    expect(more).toEqual([]);
    expect(spot).toMatchObject({ own: true, seen: 3, name: "An opening you play" });
    expect(spot!.moves.length % 2, "their own move to make").toBe(0);
    expect(spot!.moves).toEqual(uci(SCOTCH).slice(0, spot!.moves.length));
    expect(spot!.moves.length).toBeGreaterThanOrEqual(E.openFrom);
    expect(plain(spot!.moves, fenOf(spot!.moves), spot!.next(fenOf(spot!.moves))[0]!)).toBe(false);
  });

  it("their usual move comes first; another of their own and a move into theory count as known, a random one doesn't", () => {
    const san = "e4 e5 Nf3 Nc6 Bb5 a6";
    const games = [game("w", `${san} Ba4 Nf6 O-O`), game("w", `${san} Ba4 Nf6 O-O`), game("w", `${san} Ba4 Nf6 O-O`), game("w", `${san} Bxc6 dxc6 h4`)];
    const next = ownSpots(games, [])[0]!.next(fenOf(uci(san)));
    expect(next.slice(0, 2)).toEqual(["b5a4", "b5c6"]);
    expect(next).not.toContain("h2h4");
    const after = applyMove(fenOf(uci(san)), "b5c6");
    expect(ownSpots(games, [])[0]!.next(after), "the other take-back is theory, never played by them").toContain("b7c6");
  });

  it("own ones are asked first, then made-up ones, then popular ones; today's color first; never this game's position or one used", () => {
    const made = madeUpSpots();
    expect(made).toHaveLength(8);
    const own = ownSpots(thrice, []);
    for (const you of ["w", "b"] as const) {
      const picked = pickSpots(3, 1, [...made, ...own], { you, moves: [] });
      expect(picked[0]).toMatchObject({ own: true, seen: 3, moves: own[0]!.moves });
      expect(picked.slice(1).map((p) => [p.made, p.moves.length % 2 ? "b" : "w"])).toEqual([[true, you], [true, you]]);
    }
    expect(pickSpots(3, 1, own, none).map((p) => p.own)).toEqual([true, false, false]);
    const london = popularSpots().find((s) => s.name === "London System")!;
    for (let i = 0; i < 20; i++) {
      expect(pickSpots(3, 1, [], { you: "b", moves: london.moves }).map((p) => p.name)).not.toContain(london.name);
      expect(pickSpots(3, 1, [], { you: "b", moves: [] }, new Set([london.name])).map((p) => p.name)).not.toContain(london.name);
    }
  });
});

describe("how an opening's answers add up", () => {
  const a = (own: boolean, mine: boolean, known: boolean, more = {}) => ({ own, mine, known, out: false, plain: false, ...more });
  const sum = (answers: Parameters<typeof openingSum>[0]) => openingSum(answers, E.openNever[1400]).sum;
  const mark = Math.log(20);

  it("two misses of three on your own side is the mark; one isn't", () => {
    expect(sum([a(true, true, false), a(true, true, false), a(true, true, true)])).toBeGreaterThan(mark);
    expect(sum([a(true, true, false), a(true, true, true), a(true, true, true)])).toBeLessThan(mark);
    expect(sum([a(true, true, true), a(true, true, true), a(true, true, true)])).toBeLessThan(0);
  });

  it("the other side and popular openings never reach it alone, however many are missed; out of time and plain moves don't count", () => {
    const soft = Array.from({ length: 12 }, (_, i) => a(i % 2 === 0, false, false));
    expect(sum(soft)).toBe(E.softMost);
    expect(E.softMost).toBeLessThan(mark);
    const { hits, sum: none } = openingSum([a(true, true, false, { out: true }), a(true, true, false, { plain: true })], 0.5);
    expect([hits.own, none]).toEqual([[0, 0], 0]);
    expect(openingSum([a(true, false, true), a(false, true, false)], 0.5).hits).toEqual({ own: [0, 0], other: [1, 1], popular: [0, 1] });
  });
});
