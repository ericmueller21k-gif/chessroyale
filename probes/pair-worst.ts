import { pairRound, type SwissPlayer, type SwissColor } from "../packages/core/src/weekly-cup.ts";
// Worst case for the budget: a field where no pairing exists, and the player who can't be paired is ranked last,
// so the search explores the others' pairings before failing. Odd and even fields, with and without the look-ahead.
for (const n of [8, 9, 12, 15, 16, 17, 31, 64, 129, 261, 511]) {
  const ps: SwissPlayer[] = Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(3, "0")}`, seed: 2000 - i, points: 0, met: [] as string[], colors: [] as SwissColor[], hadBye: n % 2 === 1 }));
  const last = ps[n - 1]!;
  // (The last-ranked has met everyone; everyone has had a bye in an odd field, so a second bye is the only way.)
  for (const p of ps.slice(0, n - 1)) { (p.met as string[]).push(last.id); (last.met as string[]).push(p.id); }
  for (const roundsLeft of [1, 3]) {
    const t = performance.now();
    const r = pairRound(ps, roundsLeft);
    const ms = performance.now() - t;
    console.log(`n=${n} roundsLeft=${roundsLeft}: ${ms.toFixed(0)} ms, pairs=${r.pairs.length}, bye=${r.bye}`);
  }
}
