import { gunzipSync } from "node:zlib"; import { readFileSync } from "node:fs"; import { legalMoves } from "/home/user/chessroyale/packages/chess/src/index.ts";
import { moveGroups } from "/home/user/chessroyale/packages/server/src/judges.ts";
const b = gunzipSync(readFileSync("/home/user/chessroyale/packages/sim/data/fairplay-bank.json.gz")).toString();
const fens = [...new Set([...b.matchAll(/"([1-8pnbrqkPNBRQK\/]+ [wb] [KQkqA-Ha-h-]+ [a-h1-8-]+ \d+ \d+)"/g)].map((m) => m[1]!))];
let g = 0, l = 0, n = 0; for (const f of fens) { const lm = legalMoves(f); if (lm.length < 2) continue; n++; l += lm.length; g += moveGroups(lm, lm[0]!).length; }
console.log(fens.length, n, "legal", l / n, "searches", g / n);
