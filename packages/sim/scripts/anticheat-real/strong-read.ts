/**
 * Do players far stronger than a rating stand out among the players of that rating, past Maia's range? Real players rated 2700 and up read
 * as if they were rated 2450, beside the ones who are (2400 to 2550): the live rules' levels, and how many more near-best moves they find
 * than the level's own chances say, as a z-score over their first games. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/strong-read.ts
 */
import { duelHumanClasses, duelOutcome } from "@chessroyale/anticheat";
import { gameInput, replay } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { counted, own } from "./adding-read.ts";

const AS = 2450;
const GAMES = [5, 10, 20];
function read(p: Person) {
  const moves = own(p);
  const like = p.games.find((g) => g.side.above)?.side ?? p.games[0]!.side;
  const as = p.games.map((g, i) => gameInput({ ...g.side, rating: AS, level: like.level, above: true }, moves[i]!));
  const z = GAMES.map((n) => {
    const ms = moves.slice(0, n).flatMap(counted);
    const ps = ms.map((m) => duelHumanClasses(m, like.level)[0]);
    const more = ms.filter((m) => duelOutcome(m) === 0).length - ps.reduce((a, b) => a + b, 0);
    return more / Math.sqrt(ps.reduce((t, x) => t + x * (1 - x), 1e-9));
  });
  return { z, r: replay(as), n: p.games.length };
}
const people = load().filter((p) => p.group === "clean" && p.set === "R" && p.games.length >= 10);
const at = people.filter((p) => p.rating >= 2400 && p.rating < 2550).map(read);
const over = people.filter((p) => p.rating >= 2700).map(read);
const pct = (n: number, of: number) => `${Math.round((100 * n) / Math.max(1, of))}%`;
console.log(`${at.length} players rated 2400 to 2550, ${over.length} rated 2700 and up read as ${AS}`);
for (const [name, xs] of [["2400 to 2550", at], ["2700 and up", over]] as const)
  console.log(`live rules, ${name}: watch ${pct(xs.filter((x) => x.r.watch !== null).length, xs.length)}, review ${pct(xs.filter((x) => x.r.review !== null).length, xs.length)}`);
GAMES.forEach((n, i) => {
  const a = at.filter((x) => x.n >= n).map((x) => x.z[i]!).sort((x, y) => x - y);
  const b = over.filter((x) => x.n >= n).map((x) => x.z[i]!);
  if (!a.length || !b.length) return;
  const auc = b.reduce((t, y) => t + a.filter((x) => x < y).length, 0) / (a.length * b.length);
  const bar = a[Math.min(a.length - 1, Math.floor(0.95 * a.length))]!;
  console.log(`first ${n} games: a 2700+ player finds more than a 2450's in ${pct(auc, 1)} of pairs (50%: no difference); past 19 in 20 of the 2450s: ${pct(b.filter((y) => y > bar).length, b.length)} of ${b.length}`);
});
