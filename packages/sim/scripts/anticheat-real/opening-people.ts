/**
 * Whether single players prepare past the opening book (opening-read.ts has the average): each clean player's near-best moves in a stretch
 * of every game's counted moves, against what Maia gives a person there, as a z-score; the spread over players for the early stretch beside
 * the later ones, and the games a player opens on a run of near-best moves. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 OPENING_FROM=2380 npx tsx packages/sim/scripts/anticheat-real/opening-people.ts
 */
import { duelHumanClasses, duelOutcome } from "@chessroyale/anticheat";
import { load } from "./choice-read.ts";
import { counted, own } from "./adding-read.ts";

const FROM = Number(process.env.OPENING_FROM ?? 2380);
const TO = Number(process.env.OPENING_TO ?? 9999);
const people = load().filter((p) => p.group === "clean" && p.set === "R" && p.rating >= FROM && p.rating < TO);
const moves = people.map((p) => {
  const ms = own(p);
  return p.games.map((g, i) => counted(ms[i]!).map((m) => ({ near: duelOutcome(m) === 0 ? 1 : 0, chance: duelHumanClasses(m, g.side.level)[0] })));
});
// (Maia's chances a little off for everybody alike: each stretch's z is taken against all the players' own rate there.)
console.log(`${people.length} clean players rated ${FROM} to ${TO}\n| counted moves | near-best, seen | Maia's | players' z: 90th | 95th | highest | over 2 | over 3 | moves a player |\n|---|---|---|---|---|---|---|---|---|`);
for (const [name, a, b] of [["1 to 4", 0, 4], ["1 to 8", 0, 8], ["5 to 8", 4, 8], ["9 to 16", 8, 16], ["17 on", 16, 999]] as [string, number, number][]) {
  const per = moves.map((gs) => gs.flatMap((g) => g.slice(a, b))).filter((ms) => ms.length >= 20);
  const all = per.flat();
  const seen = all.reduce((t, m) => t + m.near, 0) / all.length;
  const maia = all.reduce((t, m) => t + m.chance, 0) / all.length;
  const z = per.map((ms) => ms.reduce((t, m) => t + m.near - m.chance - (seen - maia), 0) / Math.sqrt(ms.reduce((t, m) => t + m.chance * (1 - m.chance), 0))).sort((x, y) => x - y);
  const q = (p: number) => z[Math.min(z.length - 1, Math.floor(p * z.length))]!.toFixed(2);
  const over = (k: number) => `${((100 * z.filter((x) => x > k).length) / z.length).toFixed(1)}%`;
  console.log(`| ${name} | ${(100 * seen).toFixed(1)}% | ${(100 * maia).toFixed(1)}% | ${q(0.9)} | ${q(0.95)} | ${q(1)} | ${over(2)} | ${over(3)} | ${(all.length / per.length).toFixed(0)} |`);
}
for (const k of [4, 6, 8, 10]) {
  const share = moves.map((gs) => gs.filter((g) => g.length >= k)).filter((gs) => gs.length >= 5).map((gs) => gs.filter((g) => g.slice(0, k).every((m) => m.near)).length / gs.length);
  const like = moves.map((gs) => gs.filter((g) => g.length >= k)).filter((gs) => gs.length >= 5).map((gs) => gs.reduce((t, g) => t + g.slice(0, k).reduce((c, m) => c * m.chance, 1), 0) / gs.length);
  const mean = (x: number[]) => `${((100 * x.reduce((s, y) => s + y, 0)) / x.length).toFixed(1)}%`;
  console.log(`first ${k} all near-best: ${mean(share)} of games, by Maia ${mean(like)}; players with it in 3 games of 10 or more: ${share.filter((x) => x >= 0.3).length} of ${share.length}, in half: ${share.filter((x) => x >= 0.5).length}`);
}
