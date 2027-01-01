import { readFileSync, readdirSync } from "node:fs";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../src/maia-process.ts";
import { deepSide } from "../../../scripts/residents/deep-check.ts";
import { priceSide } from "../../../scripts/residents/human-price.ts";
const mb = () => { const kids = (process.memoryUsage().rss / 1e6) | 0; return kids; };
const t0 = Date.now(); const say = (w: string) => console.log(((Date.now() - t0) / 1000).toFixed(1), w, "this process MB", mb());
say("start");
const maia = new HumanUciEngine(maiaProcess()); if (!(await maia.init(60000))) { console.log("maia:", maia.error); process.exit(1); } say("maia (own process) loaded");
const judge = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb }); say("+ judge");
const deep = await createNodeEngine({ nodes: FAIRPLAY.deep.nodes, hashMb: 128 }, STOCKFISH_FULL_BUILD); say("+ deep");
const moves = "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6a5 b3c2 c7c5 d2d4 d8c7 b1d2 c5d4 c3d4 a5c6 d2b3 a6a5 c1e3 a5a4 b3d2 c8d7".split(" ");
const plies = [24, 28, 30].map((ply) => ({ ply, best: null }));
console.log("plies", plies.map((p) => p.ply));
const ask = (p: typeof plies) => ({ game: "x", side: "w" as const, moves, level: 1800, plies: p });
let a = Date.now(); const whole = await deepSide(maia, deep, ask(plies)); say(`deep, 3 moves in a row: ${Date.now() - a} ms`);
await maia.candidates("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 1500, null, { temperature: 0, topP: 1, multipv: 20 });
let same = 0, d = 0, n = 0;
for (const p of plies) {
  a = Date.now(); const one = await deepSide(maia, deep, ask([p])); d += Date.now() - a;
  for (let i = 0; i < 10; i++) await maia.candidates("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", 1500 + i * 50, null, { temperature: 0, topP: 1, multipv: 20 });
  await judge.scoreMoves("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", ["f1b5", "f1c4", "d2d4"]);
  n++; if (JSON.stringify(one.scores[p.ply]) === JSON.stringify(whole.scores[p.ply])) same++;
}
say(`deep, with pricing between moves: ${d} ms of deep; same scores on ${same} of ${n}`);
void priceSide; void readFileSync; void readdirSync;
process.exit(0);
