// Review probe for PR #1215: legalMoves (new: chess.js's _moves) vs the old public-API expression, move for move, in order.
import { Chess } from "chess.js";
import { readFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { legalMoves, applyMove, START_FEN, gameEnd, internals } from "./src/index.ts";
import { newSquadsBoard, squadsLegalMoves, playOnBoard } from "./src/squads/index.ts";

const oldLegal = (fen: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
let compared = 0, mismatches = 0;
const tags: Record<string, number> = {};
const cmp = (fen: string, label: string) => {
  const a = legalMoves(fen), b = oldLegal(fen);
  compared++;
  const c = new Chess(fen);
  const vm = c.moves({ verbose: true });
  if (vm.some((m) => m.isKingsideCastle())) tags.castleK = (tags.castleK ?? 0) + 1;
  if (vm.some((m) => m.isQueensideCastle())) tags.castleQ = (tags.castleQ ?? 0) + 1;
  if (vm.some((m) => m.isEnPassant())) tags.enPassant = (tags.enPassant ?? 0) + 1;
  if (vm.some((m) => m.isPromotion() && m.isCapture())) tags.promoCapture = (tags.promoCapture ?? 0) + 1;
  if (vm.some((m) => m.isPromotion())) tags.promo = (tags.promo ?? 0) + 1;
  if (c.inCheck()) tags.check = (tags.check ?? 0) + 1;
  if (c.isCheckmate()) tags.mate = (tags.mate ?? 0) + 1;
  if (c.isStalemate()) tags.stalemate = (tags.stalemate ?? 0) + 1;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    mismatches++;
    if (mismatches < 10) console.log("MISMATCH", label, fen, "\n new", a.join(" "), "\n old", b.join(" "));
  }
  return a;
};

// 1. Hand-made positions.
const fixed: [string, string][] = [
  ["start", START_FEN],
  ["castle both sides w", "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1"],
  ["castle empty w", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"],
  ["castle empty b", "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1"],
  ["castle through check (f1 attacked)", "r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1"],
  ["castle through check (d1 attacked)", "r3k2r/8/8/8/6b1/8/8/R3K2R w KQkq - 0 1"],
  ["castle into check (g1 attacked)", "r3k2r/8/8/8/8/8/7b/R3K2R w KQkq - 0 1"],
  ["castle while in check", "r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1"],
  ["b1 attacked only (O-O-O legal)", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"],
  ["queenside b1 attacked", "r3k2r/8/8/8/8/8/1r6/R3K2R w KQkq - 0 1"],
  ["rights claimed, h-rook missing", "r3k2r/8/8/8/8/8/8/R3K3 w KQkq - 0 1"],
  ["rights but piece between", "r3k2r/8/8/8/8/8/8/RN2K1NR w KQkq - 0 1"],
  ["only K rights", "r3k2r/8/8/8/8/8/8/R3K2R w Kk - 0 1"],
  ["ep simple", "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2"],
  ["ep both sides", "4k3/8/8/2PpP3/8/8/8/4K3 w - d6 0 2"],
  ["ep horizontal pin", "8/8/8/K2pP2r/8/8/8/7k w - d6 0 1"],
  ["ep diagonal pin", "8/8/8/3pP3/8/8/8/K5bk w - d6 0 1"],
  ["ep pinned pawn diag", "7k/8/8/3pP3/8/2B5/8/K7 b - - 0 1"],
  ["ep answers check", "8/8/8/2k5/3Pp3/8/8/4K3 b - d3 0 1"],
  ["ep discovered check pin", "8/8/3k4/8/2pP4/8/B7/4K3 b - d3 0 1"],
  ["ep black", "4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1"],
  ["promotions w", "1n2k3/P1P5/8/8/8/8/5p1p/K5N1 w - - 0 1"],
  ["promotions b", "1n2k3/P1P5/8/8/8/8/5p1p/K5N1 b - - 0 1"],
  ["promotion with check", "3k4/1P6/8/8/8/8/8/4K3 w - - 0 1"],
  ["promotion capture only", "rn2k3/1P6/8/8/8/8/8/4K3 w - - 0 1"],
  ["promotion pinned", "3n4/K1P3rk/8/8/8/8/8/8 w - - 0 1"],
  ["check by queen", "4k3/8/8/8/8/8/3q4/4K3 w - - 0 1"],
  ["double check", "4k3/8/8/8/1b6/8/8/r3K3 w - - 0 1"],
  ["double check knight+rook", "4k3/8/8/8/8/5n2/8/r3K2R w K - 0 1"],
  ["checkmate", "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3"],
  ["stalemate", "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"],
  ["stalemate 2", "k7/P7/1K6/8/8/8/8/8 b - - 0 1"],
  ["kiwipete", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"],
  ["perft pos3", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"],
  ["perft pos4", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1"],
  ["perft pos5", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8"],
  ["perft pos6", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10"],
  ["ep square set, no capture", "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1"],
];
for (const [label, fen] of fixed) cmp(fen, label);
const handMade = compared;

// Castling after rook moves, by play (rights lost through history): Ra1-a2-a1, Rh1-h2-h1.
{
  let fen = "r3k2r/p6p/8/8/8/8/P6P/R3K2R w KQkq - 0 1";
  for (const m of ["a1b1", "a8b8", "b1a1", "b8a8"]) { fen = applyMove(fen, m); cmp(fen, "after rook moves " + m); }
  const l = legalMoves(fen);
  console.log("after a-rooks moved, white castles:", l.filter((m) => m === "e1g1" || m === "e1c1").join(","), "| FEN", fen);
  let fen2 = "r3k2r/7p/8/8/8/8/7P/R3K2R w KQkq - 0 1";
  for (const m of ["a1a8"]) { fen2 = applyMove(fen2, m); cmp(fen2, "rook captures rook"); }
  console.log("after Rxa8, black castles:", legalMoves(fen2).filter((m) => m.startsWith("e8g8") || m.startsWith("e8c8")).join(","), "| FEN", fen2);
}

// 2. Random games (a bias toward promotions and endgames by playing long).
const rng = mulberry32(1215);
let games = 0;
for (; games < 120; games++) {
  let fen = START_FEN;
  for (let ply = 0; ply < 400; ply++) {
    const legal = cmp(fen, `random g${games} p${ply}`);
    if (!legal.length || new Chess(fen).isGameOver()) break;
    // prefer captures/promotions sometimes to reach endgames quicker
    const pick = legal[Math.floor(rng() * legal.length)]!;
    fen = applyMove(fen, pick);
  }
}
const randomCount = compared - handMade;

// 3. Opening book: every opening's last position.
const book = JSON.parse(readFileSync(new URL("./data/openings.json", import.meta.url), "utf8"));
const list: any[] = Array.isArray(book) ? book : book.openings ?? Object.values(book);
let bookN = 0;
for (const o of list) {
  let fen = START_FEN;
  for (const m of o.moves as string[]) { fen = applyMove(fen, m); cmp(fen, "book " + o.id); bookN++; }
}

// 4. Squads boards: squadsLegalMoves vs old public API, played through playOnBoard.
let squadsN = 0;
const srng = mulberry32(99);
for (let g = 0; g < 30; g++) {
  let b = newSquadsBoard(0, { fen: START_FEN, openingId: null }, 0);
  while (!b.result && b.moves.length < 300) {
    const legal = squadsLegalMoves(b.fen);
    squadsN++; compared++;
    if (JSON.stringify(legal) !== JSON.stringify(oldLegal(b.fen))) { mismatches++; console.log("SQUADS MISMATCH", b.fen); }
    b = playOnBoard(b, legal[Math.floor(srng() * legal.length)]!);
  }
}

// 5. Perft through legalMoves + applyMove against the published numbers.
const perft = (fen: string, d: number): number => (d === 0 ? 1 : legalMoves(fen).reduce((n, m) => n + perft(applyMove(fen, m), d - 1), 0));
const perfts: [string, string, number, number][] = [
  ["start", START_FEN, 3, 8902],
  ["kiwipete", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 2, 2039],
  ["pos3", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 4, 43238],
  ["pos4", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 3, 9467],
  ["pos5", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 2, 1486],
  ["pos6", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", 2, 2079],
];
for (const [n, fen, d, want] of perfts) { const got = perft(fen, d); console.log(`perft ${n} d${d}: ${got} (published ${want}) ${got === want ? "OK" : "WRONG"}`); }

// 6. The fast path is really taken (not the fallback).
console.log("internals present:", internals(new Chess()) !== null);

// 7. Speed.
const fens: string[] = [];
{ let f = START_FEN; const r = mulberry32(5); for (let i = 0; i < 2000; i++) { const l = legalMoves(f); if (!l.length || new Chess(f).isGameOver()) f = START_FEN; else f = applyMove(f, l[Math.floor(r() * l.length)]!); fens.push(f); } }
let t = performance.now(); for (const f of fens) legalMoves(f); const tNew = performance.now() - t;
t = performance.now(); for (const f of fens) oldLegal(f); const tOld = performance.now() - t;
console.log(`speed over ${fens.length} positions: new ${tNew.toFixed(0)} ms, old ${tOld.toFixed(0)} ms`);

console.log(JSON.stringify({ compared, handMade, randomGames: games, randomPositions: randomCount, bookPositions: bookN, squadsPositions: squadsN, mismatches, coverage: tags }));
