/**
 * How long a 1 v 1 game waits for its check, and what the host's hours go to (Dec 31): ranked games arrive over the day, both devices score
 * them, and the residents' host (one processor) scores what a device never sent, prices the sides (Maia) and runs the deep check. Today's
 * order against others, on the same games.
 *
 *   npx tsx packages/sim/scripts/anticheat-speed.ts [players a day for each host processor = 500,1000,2000] [days = 3]
 *
 * Measured (reports/fairplay-duel.md, docs/areas/ops.md): a side's pricing 2 s of Maia and 2 s of the judge, a deep check's search 7.6 s and
 * 19 moves a side, a whole game scored by our program 60 plies at 0.4 s. Assumed: 4 ranked games a player a day, twice as many at the peak
 * hour as on average, a device that never answers 1 side in 10, the residents' own play 0.15 of the processor. The host is one queue:
 * the deep check has what the other work leaves, so at 10,000 players one host stands for a tenth of them; a job runs to its end unless `slice` lets a pricing go between the deep check's moves.
 */
const PLAYERS = (process.argv[2] ?? "500,1000,2000").split(",").map(Number);
const DAYS = Number(process.argv[3] ?? 3);
const GAMES = 4;
const SILENT = 0.1;
const HOST = 0.85;
const PRICE = 4 / HOST;
const JUDGE = 24 / HOST;
const DEEP_MOVE = 7.6 / HOST;
const DEEP_MOVES = 19;
/** The share of sides the deep check is asked to read (reports/fairplay-duel.md, "The deep check's queue": 1,262 of 2,000 a day). */
const DEEP_SHARE = Number(process.env.DEEP_SHARE ?? 0.6);

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Way {
  name: string;
  /** Minutes before our program scores what a device never sent. */
  settle: number;
  /** Sides the devices' own numbers mark as worth a look go first (and their games are scored by our program at once). */
  first: boolean;
  slice: boolean;
  poll: number;
}
const WAYS: Way[] = [
  { name: "Today", settle: 30, first: false, slice: false, poll: 30 },
  { name: "Our program after 5 minutes", settle: 5, first: false, slice: false, poll: 30 },
  { name: "Pricing between the deep check's moves", settle: 30, first: false, slice: true, poll: 30 },
  { name: "Most unusual sides first", settle: 30, first: true, slice: false, poll: 30 },
  { name: "All three, asked every 10 s", settle: 5, first: true, slice: true, poll: 10 },
];
/** The share of ordinary sides, and of an engine user's, that the quick read marks (fairplay-report-sim.ts's `spread`). */
const MARK = { honest: Number(process.env.MARK_HONEST ?? 0.05), engine: Number(process.env.MARK_ENGINE ?? 0.85) };

interface Side {
  t: number;
  engine: boolean;
  marked: boolean;
  silent: boolean;
  deep: boolean;
}
function sides(players: number, r: () => number): Side[] {
  const out: Side[] = [];
  const n = (players * GAMES * DAYS) / 2;
  for (let i = 0; i < n; i++) {
    // The day's curve: a sine, twice the average at its peak.
    let t: number;
    do t = r() * 86400;
    while (r() * 2 > 1 + Math.sin((2 * Math.PI * t) / 86400));
    t += Math.floor(r() * DAYS) * 86400;
    const silent = r() < 1 - (1 - SILENT) ** 2;
    const scored = t + 20 + 40 * r();
    for (const _ of [0, 1]) {
      const engine = r() < 0.02;
      out.push({ t: scored, engine, marked: r() < (engine ? MARK.engine : MARK.honest), silent, deep: r() < (engine ? 0.5 : DEEP_SHARE) });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** One processor: judging, pricing, then the deep check, each job at most `slice` long. Returns each side's seconds from the game's end. */
function run(way: Way, all: Side[], r: () => number) {
  interface Job { at: number; s: Side; kind: "judge" | "price" | "deep"; left: number }
  const later: Job[] = all.map((s) => ({ at: s.t + (s.silent ? (way.first && s.marked ? 0 : way.settle * 60) : 0), s, kind: s.silent ? "judge" : "price", left: 0 }));
  later.sort((a, b) => a.at - b.at);
  const ready: Record<Job["kind"], Job[]> = { judge: [], price: [], deep: [] };
  const waits: { engine: boolean; silent: boolean; s: number }[] = [];
  let now = 0;
  let busy = 0;
  let k = 0;
  let deepDone = 0;
  const pull = () => {
    while (k < later.length && later[k]!.at <= now) ready[later[k]!.kind].push(later[k++]!);
  };
  const take = (q: Job[]): Job | undefined => {
    if (!way.first) return q.shift();
    const i = q.findIndex((j) => j.s.marked);
    return q.splice(Math.max(0, i), 1)[0];
  };
  while (k < later.length || ready.judge.length || ready.price.length || ready.deep.length) {
    if (now > DAYS * 86400 && !ready.judge.length && !ready.price.length && k >= later.length) break;
    pull();
    const job = (ready.judge.length ? take(ready.judge) : undefined) ?? (ready.price.length ? take(ready.price) : undefined);
    if (job) {
      const cost = job.kind === "judge" ? JUDGE / 2 : PRICE;
      now += cost;
      busy += cost;
      if (job.kind === "judge") ready.price.push({ ...job, kind: "price" });
      else {
        waits.push({ engine: job.s.engine, silent: job.s.silent, s: now - job.s.t });
        if (job.s.deep) ready.deep.push({ ...job, kind: "deep", left: DEEP_MOVES });
      }
      continue;
    }
    const deep = ready.deep[0];
    if (deep) {
      const moves = way.slice ? 1 : deep.left;
      now += moves * DEEP_MOVE;
      busy += moves * DEEP_MOVE;
      if ((deep.left -= moves) <= 0) {
        ready.deep.shift();
        deepDone++;
      }
      continue;
    }
    // Idle: the next ask of the list is up to `poll` seconds after the next side is ready.
    if (k < later.length) now = Math.max(now, later[k]!.at) + r() * way.poll;
  }
  return { waits, busy: busy / (DAYS * 86400), deepDone: deepDone / DAYS, deepLeft: ready.deep.length };
}

const q = (xs: number[], p: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]! : NaN);
const m = (s: number) => (s / 60).toFixed(1);
for (const players of PLAYERS) {
  const all = sides(players, random(7));
  console.log(`\n${players} players a day (${players * GAMES} sides), ${DAYS} days. Minutes from the game's end to its evidence: the middle one / 1 in 10 longer / 1 in 100 longer\n`);
  console.log("| Way | An engine user's side, both devices answer | ... one device silent | Everybody | Host busy | Deep checks a day | Left waiting |");
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const way of WAYS) {
    const o = run(way, all, random(11));
    const f = (w: typeof o.waits) => [0.5, 0.9, 0.99].map((p) => m(q(w.map((x) => x.s), p))).join(" / ");
    console.log(`| ${way.name} | ${f(o.waits.filter((w) => w.engine && !w.silent))} | ${f(o.waits.filter((w) => w.engine && w.silent))} | ${f(o.waits)} | ${(100 * o.busy).toFixed(0)}% | ${o.deepDone.toFixed(0)} | ${o.deepLeft} |`);
  }
}
