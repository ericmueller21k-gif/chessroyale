// Best-move tickets: how often a position after move 8 has one move that beats the second best by a gap, measured on the
// fair-play sim's bank of real positions (packages/sim/data/fairplay-bank.json.gz: 30 games, 1,440 positions, each with the
// judge's top 8 moves as expected scores for the side to move, and the move played). Maia-2200's move odds for the same
// positions (fairplay-maia.json.gz) give how often a strong club player finds the best one.
// Run: node mockups/tower-shop-v2/best-move-gap.mjs
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Chess } from "chess.js";

const load = (f) => JSON.parse(gunzipSync(readFileSync(new URL(`../../packages/sim/data/${f}`, import.meta.url))).toString());
const bank = load("fairplay-bank.json.gz");
const maia = load("fairplay-maia.json.gz");

const FROM_PLY = 16; // after move 8: your 9th move on
const GAPS = [0.05, 0.08, 0.1, 0.15, 0.2];

function qualifies(p, gap, { decided = true } = {}) {
  if (p.ply < FROM_PLY || p.top.length < 2) return false;
  const [best, second] = p.top;
  if (best[1] - second[1] < gap) return false;
  // A recapture on the square just taken on is obvious.
  if (p.lastCap && p.last && best[0].slice(2, 4) === p.last.slice(2, 4)) return false;
  const c = new Chess(p.fen);
  if (c.inCheck()) return false; // out of check: few moves, often obvious
  if (decided && (best[1] > 0.95 || best[1] < 0.05)) return false; // already decided
  return true;
}

const all = bank.flatMap((g) => g.positions.map((p) => ({ ...p, g: g.g })));
const after8 = all.filter((p) => p.ply >= FROM_PLY);
const movesPerSide = after8.length / bank.length / 2;
console.log(`positions ${all.length}; after move 8: ${after8.length}; about ${movesPerSide.toFixed(1)} moves a side a game after move 8`);
console.log("");
console.log("| gap (points of expected score) | positions that qualify | of which a recapture or check left out | Maia-2200 finds it | the game's own move was it |");
console.log("| --- | --- | --- | --- | --- |");
for (const gap of GAPS) {
  const raw = after8.filter((p) => p.top.length >= 2 && p.top[0][1] - p.top[1][1] >= gap);
  const q = after8.filter((p) => qualifies(p, gap));
  let maiaFind = 0;
  let played = 0;
  for (const p of q) {
    const r = maia[p.fen]?.r?.["2200"];
    if (r) maiaFind += r.find(([m]) => m === p.top[0][0])?.[1] ?? 0;
    if (p.played === p.top[0][0]) played++;
  }
  console.log(
    `| ${Math.round(gap * 100)} | ${q.length} (${((100 * q.length) / after8.length).toFixed(1)}%) | ${raw.length - q.length} | ${((100 * maiaFind) / q.length).toFixed(0)}% | ${((100 * played) / q.length).toFixed(0)}% |`,
  );
}
// A floor: about 25 of your moves after move 8 (estimate for a won tower floor). Expected best-move tickets, capped at 3.
console.log("");
console.log("Expected best-move tickets a won floor (25 of your moves after move 8, capped at 3), by how often the player finds the move:");
console.log("| gap | share of moves that qualify | finds 30% | finds 45% | finds 60% |");
console.log("| --- | --- | --- | --- | --- |");
const binomCap = (n, p, cap) => {
  // E[min(X, cap)], X ~ Binomial(n, p)
  let e = 0;
  let pk = Math.pow(1 - p, n);
  for (let k = 0; k <= n; k++) {
    if (k > 0) pk *= ((n - k + 1) / k) * (p / (1 - p));
    e += Math.min(k, cap) * pk;
  }
  return e;
};
for (const gap of GAPS) {
  const share = after8.filter((p) => qualifies(p, gap)).length / after8.length;
  const row = [0.3, 0.45, 0.6].map((f) => binomCap(25, share * f, 3).toFixed(2));
  console.log(`| ${Math.round(gap * 100)} | ${(share * 100).toFixed(1)}% | ${row.join(" | ")} |`);
}
