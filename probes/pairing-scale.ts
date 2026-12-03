/**
 * Probe: how long one round's pairing takes at a full field, with players dropping out as real events do.
 * Run from the repo root: npx tsx probes/pairing-scale.ts
 * The clock (EventRoom) pairs inside one Durable Object alarm; a pairing that takes tens of seconds of CPU fails the alarm, and the
 * step retries the same pairing every 30 s (event-do.ts:72-74).
 */
import { mulberry32, pairRound, roundsFor, type SwissPlayer } from "@chessroyale/core";

type P = SwissPlayer & { met: string[]; colors: ("w" | "b")[]; out: boolean };

function run(n: number, dropPerRound: number, seed: number, drawRate = 0.1) {
  const rng = mulberry32(seed);
  const ps: P[] = Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(3, "0")}`, seed: 2400 - i * 2, points: 0, met: [], colors: [], hadBye: false, out: false }));
  const rounds = roundsFor(n);
  let worst = 0;
  for (let r = 1; r <= rounds; r++) {
    const live = ps.filter((p) => !p.out);
    const t = performance.now();
    const plan = pairRound(live, rounds - r + 1);
    const ms = performance.now() - t;
    worst = Math.max(worst, ms);
    if (!plan.pairs.length) return { n, seed, rounds, endedAt: r, worst };
    const by = new Map(ps.map((p) => [p.id, p]));
    for (const { white, black } of plan.pairs) {
      const w = by.get(white)!;
      const b = by.get(black)!;
      if (w.met.includes(b.id)) throw new Error(`rematch in round ${r}`);
      w.met.push(b.id);
      b.met.push(w.id);
      w.colors.push("w");
      b.colors.push("b");
      const x = rng();
      // (The higher seed usually wins; some draws.)
      if (x < drawRate) (w.points += 0.5), (b.points += 0.5);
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
  return { n, seed, rounds, endedAt: null as number | null, worst };
}

let top = 0;
for (const [n, drop, draws] of [
  [512, 0, 0.1],
  [511, 0.03, 0.1],
  [511, 0.1, 0.1],
  [257, 0.1, 0.1],
  [129, 0.15, 0.1],
  [64, 0.15, 0.1],
  [33, 0.2, 0.1],
  [24, 0.2, 0.5],
  [19, 0.1, 0.5],
  [17, 0.05, 0.9],
] as const) {
  let worst = 0;
  let ended = 0;
  for (let s = 1; s <= (n > 200 ? 4 : 40); s++) {
    const r = run(n, drop, s * 7919, draws);
    worst = Math.max(worst, r.worst);
    if (r.endedAt) ended++;
  }
  top = Math.max(top, worst);
  console.log(`${n} players, ${drop * 100}% leave each round, ${draws * 100}% draws: slowest round's pairing ${worst.toFixed(0)} ms; events that ended early ${ended}`);
}
console.log(`slowest pairing overall: ${top.toFixed(0)} ms`);
