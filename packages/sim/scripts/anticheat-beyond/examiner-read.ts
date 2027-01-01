/**
 * The examiner, read (examiner.ts's games): how much a game tells with each opponent, by two readings of the same answers:
 *   - `today`: the live check's own evidence for a move (anticheat duelMoveRatio at the level a rating of LEVEL is read at);
 *   - `move`: which move it was: a careful engine user's chance of it over a person's (examiner.ts engineChances, personChance).
 * A game's evidence is the sum of its counted moves' logs. Games needed: how many games until half the players of a kind pass a bar that
 * 1 honest person in 1,000 passes, by the normal curve through each kind's mean and spread; the honest row is `person` against the same
 * opponent, or the worst of the honest kinds. The same turned round says how many games clear an honest person.
 */
import { RANKED_1V1, mulberry32 } from "@chessroyale/core";
import { duelAnchor, duelMoveRatio, duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { mean, sd } from "../anticheat-real/stats.ts";
import { LEVEL, engineChances, lossOf, loadGames, personChance, type Answer } from "./examiner.ts";

const level = duelAnchor({ r: LEVEL, rd: RANKED_1V1.rating.minRd }, null).level;
const legalOf = (a: Answer) => Math.max(a.top.length, a.maia.length);
function today(a: Answer): number | null {
  const best = Math.max(...a.top.map((x) => x[1]));
  const near = a.maia.reduce((t, [m, p]) => t + ((a.top.find((x) => x[0] === m)?.[1] ?? -1) >= best - 0.02 ? p : 0), 0);
  const good = a.maia.reduce((t, [m, p]) => t + ((a.top.find((x) => x[0] === m)?.[1] ?? -1) >= best - 0.05 ? p : 0), 0) - near;
  const sorted = [...a.top].sort((x, y) => y[1] - x[1]);
  const own = a.top.find((x) => x[0] === a.move)![1];
  const m = { ply: a.ply, move: a.move, best: sorted[0]![0], loss: lossOf(a), rank: 1 + a.top.filter((x) => x[1] > own + 1e-9).length, bestExp: best, gap: sorted.length > 1 ? (best - sorted[1]![1]) * 100 : null, near: a.top.filter((x) => x[1] >= best - 0.02).length, legal: legalOf(a), human: [near, good], thinkMs: 5000 } as unknown as DuelMove;
  return duelSkip(m) === null ? Math.log(duelMoveRatio(m, level).ratio) : null;
}
const byMove = (a: Answer) => Math.log((engineChances(a.top, legalOf(a)).get(a.move) ?? 0.05 / legalOf(a)) / personChance(a.maia, a.move, legalOf(a)));

const games = loadGames();
const kinds = [...new Set(games.map((g) => g.kind))];
const opps = [...new Set(games.map((g) => g.opp))];
const honest = (k: string) => k.startsWith("person") || k === "prepared";
const READ = { today: (a: Answer) => today(a), move: (a: Answer) => byMove(a) as number | null };
console.log(`${games.length} games, rated ${LEVEL}, read at ${level}`);
console.log("| Player | Opponent | Games | Counted moves | Score | Points lost a move | Opponent's points lost | Opponent's move, Maia's chance | today: a game, spread | move: a game, spread |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
const ev: Record<string, number[]> = {};
for (const k of kinds)
  for (const o of opps) {
    const g = games.filter((x) => x.kind === k && x.opp === o);
    if (g.length < 5) continue;
    const c = g.map((x) => x.answers.filter((a) => a.counts));
    const cells = Object.entries(READ).map(([name, f]) => {
      const v = c.map((as) => as.reduce((t, a) => t + (f(a) ?? 0), 0));
      ev[`${name}|${k}|${o}`] = v;
      return `${mean(v).toFixed(2)}, ${sd(v).toFixed(2)}`;
    });
    console.log(`| ${k} | ${o} | ${g.length} | ${mean(c.map((x) => x.length)).toFixed(1)} | ${mean(g.map((x) => x.score)).toFixed(2)} | ${mean(c.flat().map(lossOf)).toFixed(2)} | ${mean(g.flatMap((x) => x.other.map((y) => y[0]))).toFixed(2)} | ${mean(g.flatMap((x) => x.other.map((y) => y[1]))).toFixed(2)} | ${cells.join(" | ")} |`);
  }
/** Games until half of `v`'s players pass the bar 1 in 1,000 of `h`'s pass (z 3.09); null when they never do. */
const needed = (v: number[], h: number[]) => {
  const d = mean(v) - mean(h);
  return d <= 0 ? null : Math.ceil(((3.09 * sd(h)) / d) ** 2);
};
/** Games until half the honest people fall below a mark 1 in 20 of these engine users falls below. */
const cleared = (v: number[], h: number[]) => {
  const d = mean(v) - mean(h);
  return d <= 0 ? null : Math.ceil(((1.645 * sd(v)) / d) ** 2);
};
for (const name of Object.keys(READ)) {
  console.log(`\n${name}: games until half are past a bar 1 honest person in 1,000 passes / games until half the honest people are cleared (1 in 20 engine users cleared with them)`);
  for (const k of kinds.filter((x) => !honest(x)))
    console.log(`  ${k}: ${opps.map((o) => (ev[`${name}|${k}|${o}`] && ev[`${name}|person|${o}`] ? `${o} ${needed(ev[`${name}|${k}|${o}`]!, ev[`${name}|person|${o}`]!) ?? "never"} / ${cleared(ev[`${name}|${k}|${o}`]!, ev[`${name}|person|${o}`]!) ?? "never"}` : "")).join("; ")}`);
}

/** How many times fewer games the examiner needs, with the middle 90% of 2,000 redraws of the games. */
if (opps.includes("usual"))
  for (const o of opps.filter((x) => x !== "usual")) {
    const rnd = mulberry32(11);
    const again = (v: number[]) => v.map(() => v[Math.floor(rnd() * v.length)]!);
    const rate = (v: number[], h: number[], z: (v: number[], h: number[]) => number) => ((mean(v) - mean(h)) / z(v, h)) ** 2;
    console.log(`\nGames needed with usual ÷ with ${o} (middle 90% of redraws): to find them / to clear an honest person`);
    for (const name of Object.keys(READ))
      for (const k of kinds.filter((x) => !honest(x))) {
        const e = [ev[`${name}|${k}|${o}`], ev[`${name}|person|${o}`], ev[`${name}|${k}|usual`], ev[`${name}|person|usual`]];
        if (e.some((x) => !x)) continue;
        const q = [(_: number[], h: number[]) => sd(h), (v: number[]) => sd(v)].map((z) => {
          const r = Array.from({ length: 2000 }, () => {
            const [a, b, c, d] = e.map((x) => again(x!)) as [number[], number[], number[], number[]];
            return mean(a) <= mean(b) ? 0 : mean(c) <= mean(d) ? 99 : rate(a, b, z) / rate(c, d, z);
          }).sort((x, y) => x - y);
          return `${r[1000]!.toFixed(1)} (${r[100]!.toFixed(1)} to ${r[1900]!.toFixed(1)})`;
        });
        console.log(`  ${name}, ${k}: ${q.join(" / ")}`);
      }
  }
