/**
 * The popular openings an extra check can ask (packages/app/src/checks-openings.ts), from the measured set (the opening check's
 * positions.json: 40 openings, and the moves at least 10% of 2200+ players chose after each), kept to what the check needs.
 *   npx tsx packages/chess/scripts/build-opening-check.ts <positions.json>
 */
import { readFileSync, writeFileSync } from "node:fs";

interface Node {
  plain: string;
  known: { uci: string }[];
}
const set = JSON.parse(readFileSync(process.argv[2]!, "utf8")) as { name: string; startMoves: string[]; nodes: Record<string, Node> }[];
const known: Record<string, string> = {};
// (A leading "=": a move that tests nothing, being a check's answer, a take-back or the one move everybody plays.)
for (const o of set) for (const [epd, n] of Object.entries(o.nodes)) known[epd] ??= `${n.plain ? "=" : ""}${n.known.map((k) => k.uci).join(" ")}`;
const lines = [
  `{"openings":[`, set.map((o) => JSON.stringify({ name: o.name, moves: o.startMoves.join(" ") })).join(",\n"),
  `],"known":{`, Object.entries(known).map(([epd, moves]) => `${JSON.stringify(epd)}:${JSON.stringify(moves)}`).join(",\n"), `}}`,
];
writeFileSync(new URL("../data/opening-check.json", import.meta.url), `${lines.join("\n")}\n`);
console.log(`${set.length} openings, ${Object.keys(known).length} positions`);
