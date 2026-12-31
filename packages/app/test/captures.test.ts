import { fileURLToPath } from "node:url";
import type { Base } from "@chessroyale/chess";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { PIECE_INK, ROOM, ROW, layTaken, plyOf, takenAt, takenIn, type TakenKind } from "../src/captures.ts";
import { emblemInk } from "../src/emblems/emblem-ink.ts";
import { EMBLEMS, EMBLEM_SHEET, EMBLEM_SIZE } from "../src/emblems/rank-emblems.ts";
import type { PieceType } from "../src/move-list.ts";
import { newPlyCache, plyRows } from "../src/move-list.ts";

/** What each side took, in the order shown from the clock: "n p2". */
const taken = (moves: string, bases?: readonly Base[]) => {
  const { w, b } = takenIn(plyRows(newPlyCache(), "k", moves ? moves.split(" ") : [], bases));
  const words = (kinds: typeof w) => kinds.map((k) => `${k.piece}${k.n > 1 ? k.n : ""}`).join(" ");
  return { w: words(w), b: words(b) };
};

describe("the pieces taken (Eric, Dec 30)", () => {
  it("nothing yet: both sides empty", () => {
    expect(taken("")).toEqual({ w: "", b: "" });
    expect(taken("e2e4 e7e5")).toEqual({ w: "", b: "" });
  });

  it("each side's own, one entry a kind, in the order the kinds were first taken", () => {
    // (Black takes a pawn, then a bishop; White a knight.)
    expect(taken("e2e4 g8f6 f1a6 f6e4 b1c3 b7a6 c3e4 d7d5 e4c3")).toEqual({ w: "n", b: "p b" });
    expect(taken("b1c3 g8f6 c3d5 e7e6 d5f6 d8f6 g1f3 f6b2 c1b2 a7a6 b2g7")).toEqual({ w: "n q p", b: "n p" });
  });

  it("en passant takes a pawn", () => {
    expect(taken("e2e4 a7a6 e4e5 d7d5 e5d6")).toEqual({ w: "p", b: "" });
  });

  it("a promoted piece counts as what it was when it was taken: a queen", () => {
    const promo = "h2h4 g7g5 h4g5 h7h6 g5h6 f8g7 h6g7 g8f6 g7h8q";
    expect(taken(promo)).toEqual({ w: "p2 b r", b: "" });
    // (King to e7, a pawn's move, and the king's side opens: the queen on h8 is taken by Black's.)
    expect(taken(`${promo} f6g8 a2a3 e7e6 a3a4 d8f6 a4a5 f6h8`)).toEqual({ w: "p2 b r", b: "q" });
  });

  it("a piece a power removed between moves was never taken", () => {
    // (White's b1 knight is gone from the board before White's third move.)
    const base = { ply: 4, fen: "rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/R1BQKBNR w KQkq - 0 3" };
    expect(taken("e2e4 d7d5 e4d5 d8d5 g1f3", [base])).toEqual({ w: "p", b: "p" });
  });

  it("on a match's board: up to the move looked at, and the move being played on it", () => {
    const board = { id: "main", history: "e2e4 d7d5 e4d5 d8d5 b1c3".split(" ") };
    const match = {};
    const at = (ply?: number, move?: string | null) => takenAt(match, board, ply, move);
    const p = [{ piece: "p", n: 1 }];
    expect(at()).toEqual({ w: p, b: p });
    expect(at(3)).toEqual({ w: p, b: [] });
    expect(at(2)).toEqual({ w: [], b: [] });
    expect(at(5, "d5g2")).toEqual({ w: p, b: [{ piece: "p", n: 2 }] });
    // (The same object while nothing changes, so what shows it isn't drawn again.)
    expect(at()).toBe(at());
  });

  it("on a replay's position: as many moves as had been played, by the move played there, or by the position's own count", () => {
    const board = { id: "main", history: "e2e4 d7d5 e4d5 d8d5".split(" ") };
    const rows = plyRows(newPlyCache(), "k", board.history);
    expect(rows.map((r) => plyOf(board, r.fenBefore))).toEqual([0, 1, 2, 3]);
    expect(plyOf(board, rows[3]!.fenAfter)).toBe(4);
    expect(plyOf(board, "8/8/8/8/8/8/8/K6k b - - 0 2")).toBe(3);
  });

  it("what Folio crossed out was never taken: the moves from its first on, once the page is turned back", () => {
    // (After move 2 its last two plies are crossed out, White's capture with them: the board is as it was after 1... d5.)
    const board = { id: "main", history: "e2e4 d7d5 e4d5 g8f6 b1c3".split(" "), bases: [{ ply: 4, from: 2, fen: "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2" }] };
    expect(takenAt({}, board)).toEqual({ w: [], b: [] });
    expect(takenAt({}, board, 3)).toEqual({ w: [{ piece: "p", n: 1 }], b: [] });
  });
});

/** A picture's drawn box in `at`, in its pixels: every one that isn't nearly clear. */
async function drawn(file: string, at?: { left: number; top: number; width: number; height: number }, size?: number) {
  let pic = sharp(fileURLToPath(new URL(`../src/${file}`, import.meta.url)), { density: 300 });
  if (size) pic = pic.resize(size, size);
  if (at) pic = pic.extract(at);
  const { data, info } = await pic.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = { l: info.width, r: 0, t: info.height, b: 0 };
  for (let i = 0; i < info.width * info.height; i++) {
    if (data[i * 4 + 3]! <= 60) continue;
    const [x, y] = [i % info.width, Math.floor(i / info.width)];
    box.l = Math.min(box.l, x);
    box.r = Math.max(box.r, x + 1);
    box.t = Math.min(box.t, y);
    box.b = Math.max(box.b, y + 1);
  }
  return box;
}

describe("where the pieces taken go", () => {
  it("each piece's and medal's drawing is where the constants say, in the real pictures", async () => {
    for (const [k, [l, r, height]] of Object.entries(PIECE_INK))
      for (const c of ["w", "b"]) {
        const at = await drawn(`board/pieces/hunchess/${c}${k}.svg`, undefined, 400);
        const off = [at.l / 400 - l, at.r / 400 - r, (at.b - at.t) / 400 - height, at.b / 400 - 0.9].map(Math.abs);
        expect(Math.max(...off), `${c}${k}: ${JSON.stringify(at)}`).toBeLessThanOrEqual(0.006);
      }
    expect(EMBLEM_SHEET.w % EMBLEM_SIZE).toBe(0);
    for (const [id, { x, y, frames }] of Object.entries(EMBLEMS)) {
      const at = await drawn("emblems/rank-emblems.png", { left: x, top: y, width: frames * EMBLEM_SIZE, height: EMBLEM_SIZE });
      expect(emblemInk(id), id).toEqual([at.t, at.b]);
    }
  });

  const kinds = (words: string): TakenKind[] => words.split(" ").map((w) => ({ piece: w[0] as PieceType, n: Number(w.slice(1)) }));
  /** The drawings' edges, from the row's right end: each kind's, with its count's room. */
  const edges = (words: string) =>
    layTaken(kinds(words)).map(({ piece, pieces, count }) => {
      const [l, r] = PIECE_INK[piece];
      return { from: count ?? Math.min(...pieces.map((p) => p.at + (1 - r) * p.size)), to: Math.max(...pieces.map((p) => p.at + (1 - l) * p.size)) };
    });

  it("one is the piece, two a stack of two, three or more the stack and its count at the clock's side", () => {
    const [q, n, p] = layTaken(kinds("q1 n2 p3"));
    expect([q!.pieces.length, n!.pieces.length, p!.pieces.length]).toEqual([1, 2, 2]);
    expect([q!.count, n!.count]).toEqual([null, null]);
    const [back, front] = p!.pieces;
    expect(p!.count).toBeLessThan(back!.at);
    // (The back one up and to the right, its top the row's.)
    expect(back!.at).toBeLessThan(front!.at);
    expect(back!.bottom).toBeGreaterThan(front!.bottom);
    expect(back!.bottom + 0.1 * back!.size + PIECE_INK.p[2] * back!.size).toBeCloseTo(ROW, 5);
  });

  it("the first kind is at the clock, and every gap between two drawings is the same, thin pieces and wide", () => {
    for (const words of ["p1 q1 r1 n1 b1", "p8 n2 b2 r2 q1", "q1 p3 b1 n2"]) {
      const at = edges(words);
      expect(at[0]!.from, words).toBeCloseTo(0, 5);
      for (let i = 1; i < at.length; i++) expect(at[i]!.from - at[i - 1]!.to, `${words}: gap ${i}`).toBeCloseTo(0.18, 5);
    }
  });

  it("at a board's left edge the row is as long, its first piece's drawing at the edge, each count still at its kind's right", () => {
    for (const words of ["p1 q1", "p8 n2 b2 r2 q1", "q1 p3"]) {
      const row = layTaken(kinds(words), "left");
      const first = row[0]!;
      expect(Math.min(...first.pieces.map((p) => p.at + PIECE_INK[first.piece][0] * p.size)), words).toBeCloseTo(0, 5);
      const ends = row.map((k) => Math.max(k.count === null ? 0 : k.count + 0.5, ...k.pieces.map((p) => p.at + PIECE_INK[k.piece][1] * p.size)));
      expect(ends.at(-1), words).toBeLessThanOrEqual(ROOM + 1e-6);
      expect(ends.at(-1), words).toBeCloseTo(edges(words).at(-1)!.to, 1);
    }
  });

  it("all fifteen fill its room; with promoted pieces taken too it's a little smaller, never past it", () => {
    expect(edges("p8 n2 b2 r2 q1").at(-1)!.to).toBeCloseTo(ROOM, 5);
    expect(edges("p3 n3 b3 r3 q3").at(-1)!.to).toBeLessThanOrEqual(ROOM + 1e-9);
    expect(edges("p1 q1").at(-1)!.to).toBeLessThan(ROOM / 2);
  });
});
