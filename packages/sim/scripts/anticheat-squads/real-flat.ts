/**
 * Flat positions in the crowd modes' match scores (anticheat scoreSkip), on real people's moves (real.ts judge, then room): the same picks
 * scored three ways, in Squads (no crowd) and in a 50 v 50 room of 49 others played by Maia (nothing here ships): flat positions counted,
 * left out, and counted with an honest person's chance of finding the best that rises with how many moves are near it (fitted on the
 * players of `--but`, read on the rest). Before any deep check: these moves have none.
 *
 *   npx tsx packages/sim/scripts/anticheat-squads/real-flat.ts <judged.jsonl>... [--but <a file whose players are left out>]
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { crowdRate, flatPosition, matchSignals, moveEvidence, playerLevel, referenceStrength, type FairMove, type FairSummary, type LevelInput } from "@chessroyale/anticheat";
import { ROOM, type RealMove } from "./real.ts";

const args = process.argv.slice(2);
const cut = args.indexOf("--but");
const load = (fs: string[]) => fs.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as RealMove));
const used = new Set(cut < 0 ? [] : load([args[cut + 1]!]).map((r) => r.p));
const by = new Map<number, RealMove[]>();
for (const r of load(cut < 0 ? args : args.slice(0, cut))) if (!used.has(r.p)) by.set(r.p, [...(by.get(r.p) ?? []), r]);
for (const rs of by.values()) rs.sort((a, b) => a.g - b.g || a.ply - b.ply);

let rng = mulberry32(5);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const draw = (ms: readonly [string, number][]) => {
  let x = rng() * ms.reduce((t, m) => t + m[1], 0);
  return (ms.find((m) => (x -= m[1]) < 0) ?? ms[0]!)[0];
};
/** The pick as the lobby would store it, `others` people picking in the same position. (Marked a premove: these moves have no times.) */
function pick(r: RealMove, move: string, others: number): FairMove {
  const scored = new Map(r.top);
  if (!scored.has(r.move)) scored.set(r.move, r.mine);
  const high = Math.max(...scored.values());
  const judge = r.top.map(([, e]) => Math.max(0, (high - e) * 100)).sort((a, b) => a - b);
  const loss = (m: string) => (scored.has(m) ? Math.max(0, (high - scored.get(m)!) * 100) : Math.max(FAIRPLAY.signals.foundLoss + 0.01, judge.at(-1)!));
  let found = 0;
  for (let i = 0; i < others; i++) {
    const elo = 1500 + 350 * gauss();
    const level = ROOM.reduce((b, x, k) => (Math.abs(x - elo) < Math.abs(ROOM[b]! - elo) ? k : b), 0);
    if (loss(draw(r.room![level]!)) <= FAIRPLAY.signals.foundLoss) found++;
  }
  const best = [...scored].find(([, e]) => e === high)![0];
  return { ply: r.ply, fen: "", move, best, loss: Math.round(loss(move) * 100) / 100, bestExp: high, near: judge.filter((l) => l <= FAIRPLAY.signals.nearPoints).length, gap: judge[1] ?? null, crowd: others, crowdFound: found, thinkMs: 0, away: 0, premove: true, legal: r.legal };
}
type Plan = (r: RealMove, i: number, inGame: number) => boolean;
const WHO: [string, Plan][] = [
  ["Honest", () => false],
  ["Honest, first 4 of every game prepared", (_r, _i, n) => n < 4],
  ["Engine on every pick", () => true],
  ...[0.5, 0.4, 0.3, 0.2].map((q): [string, Plan] => [`Engine on ${q * 100}%`, () => rng() < q]),
  ["A run of 6 a match", (_r, i) => i % 20 >= 7 && i % 20 < 13],
  ["Only when their own pick loses 5 or more", (r) => (Math.max(r.mine, ...r.top.map((x) => x[1])) - r.mine) * 100 > FAIRPLAY.duel.goodLoss],
];
const solo = (near: number, rating: number, c: readonly number[]) => 1 / (1 + Math.exp(-(c[0]! + (c[1]! * (rating - 1500)) / 400 + c[2]! * Math.log(Math.max(1, near)))));
/** An honest person's chance of finding the best with no crowd, from the `--but` players' own picks (gradient steps on the log-likelihood). */
function fit(rows: readonly RealMove[]): number[] {
  const xs = rows.map((r) => ({ m: pick(r, r.move, 0), elo: r.elo }));
  let c = [-0.53, 0.24, 0];
  for (let k = 0; k < 4000; k++) {
    const g = [0, 0, 0];
    for (const { m, elo } of xs) {
      const e = (m.loss <= FAIRPLAY.signals.foundLoss ? 1 : 0) - solo(m.near, elo, c);
      [1, (elo - 1500) / 400, Math.log(Math.max(1, m.near))].forEach((x, i) => (g[i]! += (e * x) / xs.length));
    }
    c = c.map((x, i) => x + 0.5 * g[i]!);
  }
  return c;
}
const fitted = cut < 0 ? null : fit(load([args[cut + 1]!]));
console.log(`fitted with no crowd: ${fitted?.map((x) => x.toFixed(2)).join(", ") ?? "none"}`);
const off = { ...FAIRPLAY.signals, flatMoves: 0 };
type Way = (ms: readonly FairMove[], ref: number | null) => FairSummary;
const WAYS: [string, Way][] = [
  ["counted", (ms, ref) => matchSignals(ms, ref, off)],
  ["left out", (ms, ref) => matchSignals(ms, ref, { ...off, flatMoves: 8 })],
];
if (fitted)
  WAYS.push(["priced", (ms, ref) => {
    const s = matchSignals(ms, ref, off);
    const strength = Math.min(FAIRPLAY.signals.strengthCap, Math.max(ref ?? 1500, s.perf ?? 1500));
    let evidence = 0;
    for (const m of ms) {
      if (crowdRate(m) !== null) {
        evidence += moveEvidence(m, strength).evidence;
        continue;
      }
      const p = Math.min(0.98, Math.max(0.02, solo(m.near, strength, fitted)));
      const q = Math.max(p, FAIRPLAY.signals.cheatFind);
      evidence += m.loss <= FAIRPLAY.signals.foundLoss ? Math.log(q / p) : Math.log((1 - q) / (1 - p));
    }
    return { ...s, evidence, score: s.score - s.parts.evidence + Math.min(FAIRPLAY.score.evidenceMax, Math.max(0, evidence)) };
  }]);
const ROUNDS = 5;
const pct = (x: number) => (100 * x).toFixed(1);
for (const [mode, others, per] of [["Squads", 0, 20], ["50 v 50", 49, 12]] as const) {
  const people = [...by.values()].filter((rs) => rs.length >= 3 * per);
  const share = people.flat().filter((r) => flatPosition(pick(r, r.move, 0))).length / people.flat().length;
  console.log(`\n${mode}, ${per} picks a match: ${people.length} people, ${people.reduce((t, rs) => t + Math.floor(rs.length / per), 0)} matches, ${ROUNDS} times over; ${(100 * share).toFixed(0)}% of picks in flat positions`);
  const read = WHO.map(([name, plan]) => {
    rng = mulberry32(11);
    const scores: number[][] = WAYS.map(() => []);
    /** Each score's person (the same for every way). */
    const whose: number[] = [];
    const watched = WAYS.map(() => 0);
    const review = WAYS.map(() => 0);
    for (let k = 0; k < ROUNDS; k++)
      for (const [w, rs] of people.entries()) {
        const seen = new Map<number, number>();
        const ms = rs.map((r, i) => {
          const n = seen.get(r.g) ?? 0;
          seen.set(r.g, n + 1);
          return pick(r, plan(r, i, n) ? r.e : r.move, others);
        });
        WAYS.forEach(([, way], v) => {
          const past: LevelInput[] = [];
          for (let m = 0; (m + 1) * per <= ms.length; m++) {
            const s = way(ms.slice(m * per, (m + 1) * per), referenceStrength(past.map((x) => x.perf), rs[0]!.elo));
            scores[v]!.push(s.score);
            if (!v) whose.push(w);
            past.push({ ...s, at: m + 1 });
          }
          if (past.some((x) => x.score >= FAIRPLAY.levels.watch)) watched[v]!++;
          if (["review", "ban"].includes(playerLevel(past, 100).level)) review[v]!++;
        });
      }
    return { name, scores, whose, watched: watched.map((x) => x / (ROUNDS * people.length)), review: review.map((x) => x / (ROUNDS * people.length)) };
  });
  const over = (xs: readonly number[], bar: number) => xs.filter((x) => x >= bar).length / xs.length;
  console.log(`ways: ${WAYS.map((w) => w[0]).join(", ")}\nwho | matches at watch (3) | people with one | people at review`);
  for (const r of read) console.log(`${r.name} | ${r.scores.map((x) => pct(over(x, FAIRPLAY.levels.watch))).join(", ")} | ${r.watched.map(pct).join(", ")} | ${r.review.map(pct).join(", ")}`);
  // Each way at the bar that flags this share of the same honest matches (the matches at the bar itself counted in part, so both ways flag
  // exactly as many), and how far the second way's catch is from the first's over people drawn again (95 of 100 draws).
  const caught = (honest: number[], user: number[], rate: number) => {
    const bar = [...honest].sort((a, b) => b - a)[Math.floor(rate * honest.length)]!;
    const [above, at] = [honest.filter((x) => x > bar).length, honest.filter((x) => x === bar).length];
    const part = (rate * honest.length - above) / at;
    return (user.filter((x) => x > bar).length + part * user.filter((x) => x === bar).length) / user.length;
  };
  for (const rate of [0.02, 0.05]) {
    console.log(`the same honest rate, ${100 * rate}% of matches: caught, and left out minus counted`);
    for (const r of read.slice(1)) {
      const all = WAYS.map((_, v) => caught(read[0]!.scores[v]!, r.scores[v]!, rate));
      const of = (x: (typeof read)[number], v: number) => {
        const o: number[][] = people.map(() => []);
        x.scores[v]!.forEach((y, i) => o[x.whose[i]!]!.push(y));
        return o;
      };
      const [h, u] = [[of(read[0]!, 0), of(read[0]!, 1)], [of(r, 0), of(r, 1)]];
      const gaps = Array.from({ length: 400 }, () => {
        const ps = people.map(() => Math.floor(rng() * people.length));
        const [a, b] = [0, 1].map((v) => caught(ps.flatMap((p) => h[v]![p]!), ps.flatMap((p) => u[v]![p]!), rate));
        return b! - a!;
      }).sort((a, b) => a - b);
      console.log(`  ${r.name} | ${all.map(pct).join(", ")} | ${pct(all[1]! - all[0]!)} (${pct(gaps[10]!)} to ${pct(gaps[389]!)})`);
    }
  }
}
