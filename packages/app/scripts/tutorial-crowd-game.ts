/**
 * Works out the 50 v 50 tutorial's game ahead of time (docs/areas/crowd.md): every legal move's score in each position, from
 * the judge's own Stockfish, so the tutorial needs no engine. Writes `src/tutorial/crowd/game.json`.
 *
 *   npx tsx packages/app/scripts/tutorial-crowd-game.ts      (about 15 seconds)
 *
 * Stockfish played the game against itself from the Italian opening: even to about move 24, then a weaker Black. White mates on move 43,
 * the 1 v 1's first: the last two moves before it are ours (Dec 23), so the queen taking on g8 is the only mate there is to find.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyMove, legalMoves } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";

/** The moves the opening library plays before anyone picks. */
const OPENING = "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6".split(" ");
const PLAYED = (
  "d2d3 d7d6 c2c3 c5b6 a2a4 e8g8 c1g5 h7h6 g5f6 d8f6 b1d2 a7a5 c4a2 b6a7 d2c4 c8g4 c4e3 g4f3 d1f3 f6g5 e3d5 g5d8 d5e3 g8h7 f3h3 " +
  "c6e7 a1d1 d8e8 b2b3 b7b5 a4b5 e8b5 d1d2 b5c5 e3c4 c5c6 d3d4 e5d4 c3d4 c6e4 a2b1 e4g6 b1g6 h7g8 g6b1 a8b8 h3f3 d6d5 c4e5 g7g6 " +
  "e5d7 b8b7 b1g6 c7c5 g6h7 g8h7 b3b4 a5b4 f3h3 h7g8 d7f8 b4b3 f8h7 b7b6 h7f6 b6f6 h3g4 g8h8 d2e2 b3b2 e2e7 f6e6 e7f7 e6g6 f7f8 " +
  "g6g8 g4g8"
).split(" ");
const NODES = 400_000;
const ENGINES = 3;

let fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
for (const m of OPENING) fen = applyMove(fen, m);
const fens = PLAYED.map((m) => {
  const before = fen;
  fen = applyMove(fen, m);
  return before;
});

/** Each position's moves, best first, as "move + score per thousand" ("d2d3513"). */
const scores: string[] = new Array(fens.length);
let next = 0;
await Promise.all(
  Array.from({ length: ENGINES }, async () => {
    const engine = await createNodeEngine({ nodes: NODES, hashMb: 64 });
    while (next < fens.length) {
      const i = next++;
      const moves = await engine.topMoves(fens[i]!, legalMoves(fens[i]!).length);
      scores[i] = moves.map((m) => `${m.move}${Math.round(m.expected * 1000)}`).join(" ");
    }
  }),
);

const out = fileURLToPath(new URL("../src/tutorial/crowd/game.json", import.meta.url));
writeFileSync(out, JSON.stringify({ opening: OPENING.join(" "), played: PLAYED.join(" "), scores }, null, 1) + "\n");
console.log(`wrote ${out}: ${fens.length} positions`);
process.exit(0);
