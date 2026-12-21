/**
 * Does the scoring engine's misjudging change who gets cut? Replays a 100-player crowd match many times on the
 * positions measured by judge-accuracy.ts (reports/judge-accuracy/*.jsonl): every player picks among each
 * position's 12 moves by their skill (judged on the referee's losses, the truth), plus an occasional random
 * blunder, and the same picks are scored by each judge. The cut schedule is the 50 v 50 one (no cuts for 10
 * moves, then 16, 14, 12, 10, 8, 8, 6, 6, 4, 4 out, down to the final 8). Scores are relative to everyone who
 * picked that turn, as in the game.
 *
 *   npx tsx packages/sim/scripts/judge-cuts.ts [matches]
 *   npx tsx packages/sim/scripts/judge-cuts.ts people <how many> [matches]   (the devices' re-check by lobby size: `people` below)
 */
import { DEFAULT_SETTINGS, mulberry32 } from "@chessroyale/core";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const dir = root + "reports/judge-accuracy/";
type Row = {
  fen: string;
  picks: string[];
  lite: Record<string, number>;
  lite1m: Record<string, number>;
  full: Record<string, number>;
  ref: Record<string, number>;
  /** The re-check as the game runs it (deep-accuracy.ts): the lite build at 2M nodes (a computer), the full network at 2M (the server). */
  liteDeep?: Record<string, number>;
  fullDeep?: Record<string, number>;
  /** The same re-check by the engine server's own binary, native Stockfish 17.1 (container-accuracy.ts). */
  serverDeep?: Record<string, number>;
  /** The same re-check by two players' devices with a phone among them: the lite build at `recheckNodes` (deep-accuracy.ts phones). */
  phoneDeep?: Record<string, number>;
};
const rows: Row[] = readdirSync(dir).filter((f) => f.endsWith(".jsonl")).flatMap((f) => readFileSync(dir + f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)));
try {
  const deep = new Map(readFileSync(root + "reports/deep-accuracy.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row).map((d) => [d.fen, d]));
  for (const r of rows) Object.assign(r, { liteDeep: deep.get(r.fen)?.liteDeep, fullDeep: deep.get(r.fen)?.fullDeep });
} catch {
  // No deep-accuracy run yet.
}
try {
  const server = new Map(readFileSync(root + "reports/container-accuracy.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row).map((d) => [d.fen, d.serverDeep]));
  for (const r of rows) r.serverDeep = server.get(r.fen);
} catch {
  // No container-accuracy run yet.
}
try {
  const phones = new Map(readFileSync(root + "reports/deep-accuracy-phones.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row).map((d) => [d.fen, d.phoneDeep]));
  for (const r of rows) r.phoneDeep = phones.get(r.fen);
} catch {
  // No run of the phones' re-check yet.
}

const N = 100;
const FIRST = 10;
const CUTS = [16, 14, 12, 10, 8, 8, 6, 6, 4, 4];
const RANDOM_MOVE = 0.05;
const skills = Array.from({ length: N }, (_, i) => 0.5 * Math.pow(60, i / (N - 1))); // 0 = strongest

/** Judges: a name and how it turns a row into each pick's loss. */
const band = (o: Record<string, number>, b: number) => Object.fromEntries(Object.entries(o).map(([m, v]) => [m, v < b ? 0 : v]));
/** Picks the judge `k` scores `at`+ are searched again by `by` (a deeper search), and that score is used. */
const recheck = (r: Row, k: "lite" | "lite1m", at: number, by: "ref" | "lite1m" | "full" = "ref") =>
  Object.fromEntries(r.picks.map((m) => [m, r[k][m]! >= at ? r[by][m]! : r[k][m]!]));
/** The judge "lite" with its picks losing between `range` points searched again by `by` (where it has a number). */
const recheckIn = (r: Row, [lo, hi]: [number, number], by: "ref" | "lite1m" | "liteDeep" | "fullDeep" | "serverDeep" | "phoneDeep") =>
  Object.fromEntries(r.picks.map((m) => [m, r.lite[m]! >= lo && r.lite[m]! <= hi && r[by]?.[m] !== undefined ? r[by]![m]! : r.lite[m]!]));
const JUDGES: [string, (r: Row) => Record<string, number>][] = [
  ["Referee (truth)", (r) => r.ref],
  ["Today: lite 250k", (r) => r.lite],
  ["Lite 1M (4x time)", (r) => r.lite1m],
  ["Full net 250k", (r) => r.full],
  ["Today + 3-point good-move band", (r) => band(r.lite, 3)],
  ["Today + deep re-check of picks it calls 8+", (r) => recheck(r, "lite", 8)],
  ["Today + band + re-check", (r) => band(recheck(r, "lite", 8), 3)],
  ["Today + re-check 8+ with lite 1M (phone can do)", (r) => recheck(r, "lite", 8, "lite1m")],
  ["Today + re-check 5+ with lite 1M (phone can do)", (r) => recheck(r, "lite", 5, "lite1m")],
  ["Lite 1M + re-check 8+ with the referee (a server)", (r) => recheck(r, "lite1m", 8, "ref")],
  // The re-check as it runs online (picks losing 5-60 points): on the engine server (the referee stands in for it),
  // or on two players' computers (the lite build at 1M+ nodes; see DECISIONS.md, "Deep checks on players' computers").
  ["Online: re-check 5-60 on the engine server", (r) => recheckIn(r, [5, 60], "ref")],
  ["Online: re-check 5-60 on computers (lite 1M)", (r) => recheckIn(r, [5, 60], "lite1m")],
  ["As the game runs it: re-check 5-60, full network 2M (the engine server)", (r) => recheckIn(r, [5, 60], "fullDeep")],
  ["As the game runs it: re-check 5-60, lite 2M (two computers)", (r) => recheckIn(r, [5, 60], "liteDeep")],
  ["As deployed: re-check 5-60, native Stockfish 17.1 2M (the engine server's own binary)", (r) => recheckIn(r, [5, 60], "serverDeep")],
  ["The server can't: re-check 5-60, lite 700k (two devices, a phone among them)", (r) => recheckIn(r, [5, 60], "phoneDeep")],
];

/** A pick of a row's moves by someone of skill `T` (judged on the referee's losses), or a random blunder. */
function pickOf(row: Row, T: number, rng: () => number): string {
  if (rng() < RANDOM_MOVE) return row.picks[8 + Math.floor(rng() * (row.picks.length - 8))] ?? row.picks[row.picks.length - 1]!;
  const w = row.picks.map((m) => Math.exp(-row.ref[m]! / T));
  let x = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]!) <= 0) return row.picks[i]!;
  return row.picks[0]!;
}

function match(seed: number) {
  const rng = mulberry32(seed);
  const turns = FIRST + CUTS.length;
  // Everyone's pick each turn, decided once (by true quality), then scored by every judge.
  const plan = Array.from({ length: turns }, () => {
    const row = rows[Math.floor(rng() * rows.length)]!;
    const picks = skills.map((T) => pickOf(row, T, rng));
    return { row, picks };
  });
  // The truth's running score (the referee's losses), to ask how good a cut player's game really was.
  const trueScore: number[][] = [];
  {
    const sc = new Array(N).fill(0);
    plan.forEach(({ row, picks }) => {
      const avg = picks.reduce((s, m) => s + row.ref[m]!, 0) / N;
      picks.forEach((m, i) => (sc[i] += avg - row.ref[m]!));
      trueScore.push([...sc]);
    });
  }
  return JUDGES.map(([, judge]) => {
    let strongCut = 0;
    let topQuarterCut = 0;
    const score = new Array(N).fill(0);
    const alive = new Set(skills.map((_, i) => i));
    const outAt = new Array(N).fill(99);
    plan.forEach(({ row, picks }, t) => {
      const loss = judge(row);
      const ids = [...alive];
      const avg = ids.reduce((s, i) => s + loss[picks[i]!]!, 0) / ids.length;
      for (const i of ids) score[i] += avg - loss[picks[i]!]!;
      const c = t - FIRST + 1;
      if (c >= 0 && c < CUTS.length) {
        const order = ids.sort((a, b) => score[a] - score[b]);
        // How each cut player really ranked among those alive (by the truth's score so far).
        const trueRank = [...ids].sort((a, b) => trueScore[t]![b]! - trueScore[t]![a]!);
        for (const i of order.slice(0, CUTS[c]!)) {
          const r = trueRank.indexOf(i) / ids.length;
          if (r < 0.5) strongCut++;
          if (r < 0.25) topQuarterCut++;
          alive.delete(i);
          outAt[i] = c;
        }
      }
    });
    return { finalists: new Set(alive), outAt, strongCut, topQuarterCut };
  });
}

/**
 * The re-check on players' devices by how many people are in a 50 v 50 (bots in the other seats), as the game makes it: the team on turn
 * picks, a job with no person's pick gets none, the moves are the game's own choice (at most recheckMax, the picks of people near their
 * team's cut line first), and each team has its own cut line. `free`: nobody re-checks a move he has a stake in (a device whose own pick is
 * among them), and with fewer than two others the quick numbers stand. People who are cut leave, the hardest case for it.
 */
type Way = { name: string; by: "phoneDeep" | "serverDeep" | null; free?: true };
const WAYS: Way[] = [
  { name: "No re-check", by: null },
  { name: "Two devices, anyone", by: "phoneDeep" },
  { name: "Two devices with no stake", by: "phoneDeep", free: true },
  { name: "The engine server", by: "serverDeep" },
];

function peopleMatch(seed: number, people: number) {
  const rng = mulberry32(seed);
  const s = DEFAULT_SETTINGS;
  // (Seats in a random order: odd and even ones are the two teams, the first `people` of them people.)
  const seats = skills.map((_, i) => ({ i, at: rng() })).sort((a, b) => a.at - b.at).map((x) => x.i);
  const team = seats.reduce<number[][]>((t, i, n) => (t[n % 2]!.push(i), t), [[], []]);
  const person = new Set(seats.slice(0, people));
  const plan = Array.from({ length: FIRST + CUTS.length }, () => team.map(() => rows[Math.floor(rng() * rows.length)]!).map((row) => ({ row, picks: skills.map((T) => pickOf(row, T, rng)) })));
  return WAYS.map((way) => {
    const out = { cuts: 0, topQ: 0, mineCuts: 0, mineTopQ: 0, jobs: 0, made: 0 };
    const score = new Array<number>(N).fill(0);
    const truth = new Array<number>(N).fill(0);
    const alive = new Set(seats);
    plan.forEach((turns, t) => {
      const cut = (CUTS[t - FIRST + 1] ?? 0) / 2;
      turns.forEach(({ row, picks }, side) => {
        const ids = team[side]!.filter((i) => alive.has(i));
        const mine = ids.filter((i) => person.has(i));
        const order = () => [...ids].sort((a, b) => score[a]! - score[b]!);
        const loss = { ...row.lite };
        const line = cut ? (([a, b]) => (score[a!]! + score[b!]!) / 2)(order().slice(cut - 1, cut + 1)) : NaN;
        const near = new Set(mine.filter((i) => Math.abs(score[i]! - line) <= s.recheckCutPoints).map((i) => picks[i]!));
        const count = new Map<string, number>();
        for (const i of ids) count.set(picks[i]!, (count.get(picks[i]!) ?? 0) + 1);
        const within = ([lo, hi]: readonly [number, number]) => [...count.keys()].filter((m) => row.lite[m]! >= lo && row.lite[m]! <= hi).sort((a, b) => count.get(b)! - count.get(a)! || (a < b ? -1 : 1));
        const first = within(s.recheckCutLoss).filter((m) => near.has(m)).slice(0, s.recheckCutMax);
        const flagged = mine.length ? [...first, ...within(s.recheckLoss).filter((m) => !first.includes(m)).slice(0, Math.max(0, s.recheckMax - first.length))] : [];
        if (flagged.length && way.by) {
          out.jobs++;
          const asked = [row.picks.reduce((a, b) => (row.lite[b]! < row.lite[a]! ? b : a)), ...flagged];
          const checkers = [...person].filter((i) => alive.has(i) && !(way.free && team[side]!.includes(i) && asked.includes(picks[i]!)));
          if (checkers.length >= 2) {
            out.made++;
            // (Measured for picks losing 5 points or more: a closer one near the cut line keeps its quick number here.)
            for (const m of flagged) loss[m] = row[way.by]?.[m] ?? loss[m]!;
          }
        }
        const mean = (of: Record<string, number>) => ids.reduce((x, i) => x + of[picks[i]!]!, 0) / ids.length;
        const [avg, real] = [mean(loss), mean(row.ref)];
        for (const i of ids) {
          score[i]! += avg - loss[picks[i]!]!;
          truth[i]! += real - row.ref[picks[i]!]!;
        }
        const ranked = [...ids].sort((a, b) => truth[b]! - truth[a]!);
        for (const i of order().slice(0, cut)) {
          const top = ranked.indexOf(i) / ids.length < 0.25 ? 1 : 0;
          out.cuts++;
          out.topQ += top;
          if (person.has(i)) out.mineCuts++, (out.mineTopQ += top);
          alive.delete(i);
        }
      });
    });
    return out;
  });
}

if (process.argv[2] === "people") {
  const people = Number(process.argv[3]);
  const n = Number(process.argv[4] ?? 2000);
  const sum = WAYS.map(() => ({ cuts: 0, topQ: 0, mineCuts: 0, mineTopQ: 0, jobs: 0, made: 0 }));
  for (let seed = 1; seed <= n; seed++) peopleMatch(seed, people).forEach((r, w) => Object.entries(r).forEach(([k, v]) => (sum[w]![k as keyof typeof r] += v)));
  const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(2)}%`;
  WAYS.forEach((way, w) => {
    const x = sum[w]!;
    console.log(`| ${people} | ${way.name} | ${pct(x.topQ, x.cuts)} | ${pct(x.mineTopQ, x.mineCuts)} | ${way.by ? pct(x.made, x.jobs) : "–"} | ${way.by ? (x.made / n).toFixed(1) : "–"} |`);
  });
  process.exit(0);
}

const matches = Number(process.argv[2] ?? 400);
const tally = JUDGES.map(() => ({ wrongCuts: 0, cuts: 0, finalistsDiff: 0, top10Early: 0, top10Final: 0, strong: 0, topQ: 0 }));
for (let s = 1; s <= matches; s++) {
  const res = match(s);
  const truth = res[0]!;
  res.forEach((r, j) => {
    const t = tally[j]!;
    // A wrong cut: someone this judge cut at a cut where the truth kept them.
    for (let i = 0; i < N; i++) {
      if (r.outAt[i] < 99) t.cuts++;
      if (r.outAt[i] < 99 && truth.outAt[i] > r.outAt[i]) t.wrongCuts++;
    }
    t.strong += r.strongCut;
    t.topQ += r.topQuarterCut;
    t.finalistsDiff += [...r.finalists].filter((i) => !truth.finalists.has(i)).length;
    t.top10Early += r.outAt.slice(0, 10).filter((c) => c <= 1).length;
    t.top10Final += [...r.finalists].filter((i) => i < 10).length;
  });
}
console.log(`${rows.length} positions, ${matches} matches of ${N} players`);
console.log("| Judge | Cut while really in the top half | Cut while really in the top quarter | Any swap at the cut line | Top-10 players in the final 8 |");
console.log("| --- | --- | --- | --- | --- |");
JUDGES.forEach(([name], j) => {
  const t = tally[j]!;
  console.log(`| ${name} | ${((100 * t.strong) / t.cuts).toFixed(2)}% | ${((100 * t.topQ) / t.cuts).toFixed(2)}% | ${((100 * t.wrongCuts) / t.cuts).toFixed(1)}% | ${(t.top10Final / matches).toFixed(2)} |`);
});
