/**
 * Probe: how often a round's pairing blows past a Durable Object's CPU allowance (30 s by default), by field size and drop-out rate.
 * Run from the repo root: npx tsx probes/pairing-slow.ts
 * Each pairing is cut off at LIMIT_MS of wall time here by counting it as slow (the pairing itself can't be interrupted, so a slow one
 * is measured in full).
 */
import { mulberry32, pairRound, roundsFor, type SwissPlayer } from "@chessroyale/core";

type P = SwissPlayer & { met: string[]; colors: ("w" | "b")[]; out: boolean };
const SLOW_MS = 2000;

function run(n: number, dropPerRound: number, seed: number) {
  const rng = mulberry32(seed);
  const ps: P[] = Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(3, "0")}`, seed: 2400 - i * 2, points: 0, met: [], colors: [], hadBye: false, out: false }));
  const rounds = roundsFor(n);
  const slow: { round: number; live: number; ms: number }[] = [];
  for (let r = 1; r <= rounds; r++) {
    const live = ps.filter((p) => !p.out);
    const t = performance.now();
    const plan = pairRound(live, rounds - r + 1);
    const ms = performance.now() - t;
    if (ms > SLOW_MS) slow.push({ round: r, live: live.length, ms: Math.round(ms) });
    if (!plan.pairs.length) break;
    const by = new Map(ps.map((p) => [p.id, p]));
    for (const { white, black } of plan.pairs) {
      const w = by.get(white)!;
      const b = by.get(black)!;
      w.met.push(b.id);
      b.met.push(w.id);
      w.colors.push("w");
      b.colors.push("b");
      const x = rng();
      if (x < 0.1) (w.points += 0.5), (b.points += 0.5);
      else if ((x < 0.75) === w.seed > b.seed) w.points += 1;
      else b.points += 1;
    }
    if (plan.bye) {
      const p = by.get(plan.bye)!;
      p.points += 1;
      p.hadBye = true;
    }
    for (const p of ps) if (!p.out && rng() < dropPerRound) p.out = true;
  }
  return slow;
}

const [nArg, dropArg, seedsArg] = process.argv.slice(2);
const n = Number(nArg ?? 301);
const drop = Number(dropArg ?? 0.1);
const seeds = Number(seedsArg ?? 6);
let events = 0;
for (let s = 1; s <= seeds; s++) {
  const slow = run(n, drop, s * 7919);
  if (slow.length) events++;
  for (const x of slow) console.log(`${n} players, seed ${s * 7919}: round ${x.round} with ${x.live} left took ${x.ms} ms to pair`);
}
console.log(`${n} players, ${drop * 100}% leaving each round: ${events} of ${seeds} events had a pairing slower than ${SLOW_MS} ms`);
