/** The decoy move: what finding a game's plain blunders and recaptures costs (no engine: the moves and times are stored already). */
import { readFileSync } from "node:fs";
import { toUci } from "../anticheat-real/judge.ts";
import { exchange, look, play, sq, start } from "./board.ts";
import { DIR, type Kept } from "./find.ts";

const games = readFileSync(DIR + "kept.jsonl", "utf8").split("\n").slice(0, 12).flatMap((l) => (JSON.parse(l) as Kept).games.slice(0, 40)).map((g) => toUci(g.san.split(" "))).filter((u) => u !== null);
const t0 = performance.now();
let found = 0;
for (const u of games) {
  const b = start();
  let took = 0;
  u.forEach((m, i) => {
    const s = i % 2 ? -1 : 1;
    if (look(b, s).mate) found++;
    else for (let q = 0; q < 64; q++) if (b[q]! * -s === 5 || b[q]! * -s === 4 || (took >= 3 && q === sq(u[i - 1]!.slice(2)))) { if (exchange(b, q, s).gain - took > 2) found++; }
    took = play(b, m);
  });
}
const ms = (performance.now() - t0) / games.length;
console.log(`${games.length} games, both sides: ${ms.toFixed(2)} ms a game, ${(ms * 1000 / 1000).toFixed(1)} s of processor time for 1,000 games (${found} found)`);
