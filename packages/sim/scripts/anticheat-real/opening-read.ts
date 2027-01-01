/**
 * What preparation past the opening book adds in real play: how often clean players make the judge's first choice at each stretch of a
 * game's counted moves, beside what the same players do in positions as hard for a person (Maia's chance of a near-best move there) from
 * the 13th counted move on; and the share of games that open with a run of first choices longer than those chances allow. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 OPENING_FROM=2380 npx tsx packages/sim/scripts/anticheat-real/opening-read.ts
 */
import { duelHumanClasses } from "@chessroyale/anticheat";
import { mulberry32 } from "@chessroyale/core";
import { ranked } from "./analyze.ts";
import { load } from "./choice-read.ts";
import { counted, own } from "./adding-read.ts";

const FROM = Number(process.env.OPENING_FROM ?? 2380);
const TO = Number(process.env.OPENING_TO ?? 9999);
const STRETCH: [string, number, number][] = [["1 to 4", 0, 4], ["5 to 8", 4, 8], ["9 to 12", 8, 12], ["13 on", 12, 999]];
const BINS = 8;
interface M {
  n: number;
  first: number;
  bin: number;
  person: number;
}
const people = load().filter((p) => p.group === "clean" && p.set === "R" && p.rating >= FROM && p.rating < TO);
const games: M[][][] = people.map((p) => {
  const moves = own(p);
  return p.games.map((g, i) =>
    counted(moves[i]!).flatMap((m, n) => {
      const j = g.judged.find((y) => y.ply === m.ply);
      const top = j ? ranked(j) : [];
      const played = g.side.moves[m.ply];
      if (!top.length) return [];
      const chance = duelHumanClasses(m, g.side.level)[0];
      return [{ n, first: top.some((x) => x.move === played && x.rank === 1) ? 1 : 0, bin: Math.min(BINS - 1, Math.floor(chance * BINS)), person: chance }];
    }),
  );
});
/** The rate of first choices by how hard the position is, over the moves given. */
const later = (ps: M[][][]) => {
  const at = Array.from({ length: BINS }, () => [0, 0] as [number, number]);
  for (const m of ps.flat(2)) if (m.n >= 12) (at[m.bin]![0] += m.first), at[m.bin]![1]++;
  const all = at.reduce((t, [a, b]) => [t[0]! + a, t[1]! + b], [0, 0]);
  return at.map(([a, b]) => (a + (4 * all[0]!) / Math.max(1, all[1]!)) / (b + 4));
};
const extra = (ps: M[][][]) => {
  const base = later(ps);
  return STRETCH.map(([, a, b]) => {
    const ms = ps.flat(2).filter((m) => m.n >= a && m.n < b);
    const got = ms.reduce((t, m) => t + m.first, 0) / ms.length;
    const like = ms.reduce((t, m) => t + base[m.bin]!, 0) / ms.length;
    return { n: ms.length, got, like };
  });
};
const all = extra(games);
const rnd = mulberry32(7);
const boots = Array.from({ length: 200 }, () => extra(games.map(() => games[Math.floor(rnd() * games.length)]!)).map((x) => x.got - x.like));
const p1 = (x: number) => `${(100 * x).toFixed(1)}%`;
console.log(`${people.length} clean players rated ${FROM} and up, ${games.flat().length} games\n| counted moves | moves | first choice | in positions as hard later | extra (95% range, by player) |\n|---|---|---|---|---|`);
STRETCH.forEach(([name], i) => {
  const s = boots.map((b) => b[i]!).sort((a, b) => a - b);
  console.log(`| ${name} | ${all[i]!.n} | ${p1(all[i]!.got)} | ${p1(all[i]!.like)} | ${p1(all[i]!.got - all[i]!.like)} (${p1(s[5]!)} to ${p1(s[194]!)}) |`);
});
const base = later(games);
console.log("| a game's first counted moves all first choices | games | seen | by the later rates |\n|---|---|---|---|");
for (const k of [2, 4, 6, 8, 12]) {
  const gs = games.flat().filter((g) => g.length >= k);
  const seen = gs.filter((g) => g.slice(0, k).every((m) => m.first)).length / gs.length;
  const by = gs.reduce((t, g) => t + g.slice(0, k).reduce((q, m) => q * base[m.bin]!, 1), 0) / gs.length;
  console.log(`| ${k} | ${gs.length} | ${p1(seen)} | ${p1(by)} |`);
}
