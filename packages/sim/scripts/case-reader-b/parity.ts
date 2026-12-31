/** The reader against the network it was taught as: `parity.ts <weights.bin> <dir from build.ts> <scores.json from parity.py>`; the largest difference, and the time a player takes. */
import { readFileSync } from "node:fs";
import { GAME_FEATURES, MOVE_FEATURES } from "../../../anticheat/src/case-reader-b/encode.ts";
import { parseWeights, run } from "../../../anticheat/src/case-reader-b/net.ts";

const [file, dir, scores] = process.argv.slice(2) as [string, string, string];
const w = parseWeights(readFileSync(file));
const want = JSON.parse(readFileSync(scores, "utf8")) as number[][];
const cases = JSON.parse(readFileSync(dir + "/cases.json", "utf8")) as { games: number; moves: number }[];
const read = (f: string) => {
  const b = readFileSync(dir + "/" + f);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const [moves, games, start, counted] = [new Float32Array(read("moves.f32")), new Float32Array(read("games.f32")), new Int32Array(read("start.i32")), new Uint8Array(read("counted.u8"))];
let m = 0;
let g = 0;
let most = 0;
let ms = 0;
want.forEach((x, i) => {
  const c = cases[i]!;
  const e = { moves: moves.subarray(m * MOVE_FEATURES, (m + c.moves) * MOVE_FEATURES), games: games.subarray(g * GAME_FEATURES, (g + c.games) * GAME_FEATURES), start: start.subarray(g + i, g + i + c.games + 1), counted: counted.subarray(m, m + c.moves), ply: new Int16Array(c.moves) };
  const t = performance.now();
  const got = run(e, w).total;
  ms += performance.now() - t;
  x.forEach((y, k) => (most = Math.max(most, Math.abs(y - got[k]!))));
  m += c.moves;
  g += c.games;
});
console.log(`${want.length} players, largest difference ${most.toExponential(2)}, ${(ms / want.length).toFixed(1)} ms a player (${Math.round(m / want.length)} moves)`);
