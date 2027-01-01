import { describe, expect, it } from "vitest";
import { EXTRA_CHECKS as E } from "@chessroyale/core";
import { applyMove, legalMoves, sanLineToUci } from "@chessroyale/chess";
import { fenOf, ownSpots, pickSpots, plain, popularSpots, type PastGame } from "../src/checks-openings.ts";

/** The openings an extra check asks (checks-openings.ts). */
const uci = (san: string) => sanLineToUci(san.split(" "));
const game = (you: "w" | "b", san: string): PastGame => ({ you, moves: uci(san) });
const SCOTCH = "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6 b3 g6";
const none = { you: "w", moves: [] } as const;

describe("the popular openings", () => {
  it("each has its own name and position, and its usual moves go on for the longest question", () => {
    const spots = popularSpots();
    expect(new Set(spots.map((s) => s.name)).size).toBe(spots.length);
    expect(new Set(spots.map((s) => fenOf(s.moves))).size).toBe(spots.length);
    expect(pickSpots(spots.length, 4, [], none), "four moves long, and none starts with a plain take-back").toHaveLength(spots.length);
    for (const s of spots) for (const m of s.next(fenOf(s.moves))) expect(legalMoves(fenOf(s.moves)), s.name).toContain(m);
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
    expect(spot!.moves.length).toBeGreaterThan(E.openFrom);
    expect(plain(spot!.moves, spot!.next(fenOf(spot!.moves))[0]!)).toBe(false);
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

  it("own ones are asked first, those of today's side before the others, then popular ones; never this game's or one used", () => {
    const own = ownSpots([...thrice, ...[1, 2, 3].map(() => game("b", "d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8"))], []);
    const named = own.map((s, i) => ({ ...s, name: `Own ${i} ${s.moves.length % 2 ? "b" : "w"}` }));
    expect(named).toHaveLength(1);
    const two = [named[0]!, { ...ownSpots([1, 2, 3].map(() => game("b", "d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8")), [])[0]!, name: "Own b" }];
    for (const you of ["w", "b"] as const) {
      const picked = pickSpots(3, 3, two, { you, moves: [] });
      expect(picked.map((p) => p.own)).toEqual([true, true, false]);
      expect(picked[0]!.moves.length % 2 ? "b" : "w").toBe(you);
    }
    const london = popularSpots()[0]!;
    for (let i = 0; i < 20; i++) {
      expect(pickSpots(3, 3, [], { you: "w", moves: london.moves }).map((p) => p.name)).not.toContain(london.name);
      expect(pickSpots(3, 3, [], none, new Set([london.name])).map((p) => p.name)).not.toContain(london.name);
    }
  });
});
