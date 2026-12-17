/**
 * How much a judges' request loses by searching its groups at fewer nodes (the delta review 4 of #1194, M1: a split request's groups now
 * share ENGINE_SERVER.splitSearches searches' nodes, so two fit the container's 12 s). For positions from the opening library played on
 * 8 to 20 plies, the full-network Stockfish (the WebAssembly build of the container's engine family) scores the same 8 moves (the anchor,
 * the position's best, and 7 others) restricted, at 2M nodes (one search) and at the node counts a 2- and 3-group request now gets.
 * Prints, for each count, how far each move's loss (points, against the anchor) moves from the 2M search's: the median and worst, with a
 * device's 250k and twice the server's 4M for scale. About 10 minutes. `npx tsx packages/sim/scripts/group-nodes.ts [positions]`.
 */
import { ENGINE_SERVER } from "@chessroyale/core";
import { applyMove, legalMoves, type MoveScore } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "../../chess/src/node.ts";
import { groupNodes, serveNodes } from "../../server/src/judges.ts";
import openings from "../../chess/data/openings.json" with { type: "json" };

const count = Number(process.argv[2] ?? 12);
const full = serveNodes(1);
// (For scale: a device's search (250k, the judges' engineNodes) and twice the server's (how far its own 2M number is from a deeper one).)
const counts = [250_000, ...new Set([2, 3].map((g) => groupNodes(full, g))), 2 * full];
const label = (n: number) => (n === 250_000 ? "a device's" : n === 2 * full ? "twice the server's" : n === groupNodes(full, 2) ? "2 groups" : "3 groups");
const engine = await createNodeEngine({ nodes: 250_000, hashMb: 16 }, STOCKFISH_FULL_BUILD);
const lines = (openings as { moves: string[] }[]).filter((o) => o.moves.length >= 8).filter((_, i) => i % 37 === 0).slice(0, count);
const diffs = new Map<number, number[]>(counts.map((n) => [n, []]));
const lossesOf = (list: readonly MoveScore[], anchor: string) => {
  const a = list.find((m) => m.move === anchor)!.expected;
  return new Map(list.map((m) => [m.move, (a - m.expected) * 100]));
};
for (const o of lines) {
  let fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  for (const m of o.moves) fen = applyMove(fen, m);
  const top = await engine.topMoves(fen, 4);
  const anchor = top[0]!.move;
  const others = legalMoves(fen).filter((m) => m !== anchor);
  // (The anchor, the next 3 best and 4 others spread over the rest: a verdict's mix of good moves and picks.)
  const rest = others.filter((m) => !top.some((t) => t.move === m));
  const moves = [anchor, ...top.slice(1).map((t) => t.move), ...[0, 1, 2, 3].map((i) => rest[Math.floor((i * rest.length) / 4)]!)].filter(Boolean);
  const base = lossesOf(await engine.scoreMovesAt!(fen, moves, full), anchor);
  for (const n of counts) {
    const at = lossesOf(await engine.scoreMovesAt!(fen, moves, n), anchor);
    for (const m of moves) if (m !== anchor) diffs.get(n)!.push(Math.abs(at.get(m)! - base.get(m)!));
  }
  process.stdout.write(".");
}
engine.close();
console.log(`\n${lines.length} positions, 7 moves each against the anchor; |loss at N - loss at ${full / 1e6}M| in points (ENGINE_SERVER.splitSearches ${ENGINE_SERVER.splitSearches}):`);
for (const [n, d] of diffs) {
  const s = [...d].sort((a, b) => a - b);
  console.log(`  ${(n / 1e6).toFixed(2)}M (${label(n)}): median ${s[Math.floor(s.length / 2)]!.toFixed(2)}, 90th ${s[Math.floor(s.length * 0.9)]!.toFixed(2)}, worst ${s.at(-1)!.toFixed(2)}`);
}
