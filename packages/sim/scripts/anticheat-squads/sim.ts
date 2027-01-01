/**
 * Squads' own reading measured on simulated people (nothing here ships): Maia's players on the fair-play bank's positions, at Squads'
 * lengths (a squad out in round 1: 23 picks; in round 2: 60; a finalist: 90, by notes/anticheat/modes.md), with teammates who pick on the
 * same board. Every way of reading gets its bar from the same honest people, so they compare at an equal honest rate.
 *
 *   npx tsx packages/sim/scripts/anticheat-squads/sim.ts <people of each kind> <matches> [seed] [teammates: 1 or 0]
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { SQUADS_LATER, duelMoveRatio, duelScoredClasses, matchSignals, skipReason, type DuelMove, squadsEvidence, squadsTally, type FairMove } from "@chessroyale/anticheat";
import type { BankGame } from "../fairplay-bank.ts";
import type { DuelMaiaEntry } from "../fairplay-duel-maia.ts";

const data = fileURLToPath(new URL("../../data/", import.meta.url));
const read = <T,>(f: string) => JSON.parse(gunzipSync(readFileSync(data + f)).toString()) as T;
const [n, matches, seed, mates] = [Number(process.argv[2] ?? 100), Number(process.argv[3] ?? 20), Number(process.argv[4] ?? 1), process.argv[5] !== "0"];
const rng = mulberry32(900 + seed);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());

interface Pos {
  base: Omit<FairMove, "move" | "loss" | "thinkMs">;
  exp: Map<string, number>;
  high: number;
  cheat: string[];
  maia: Record<string, [string, number][]>;
  near: Set<string>;
  good: Set<string>;
  nearBest: number;
}
const maia = read<Record<string, DuelMaiaEntry>>("fairplay-duel-maia.json.gz");
const games: Pos[][] = read<BankGame[]>("fairplay-bank.json.gz").map((g) =>
  g.positions
    .filter((p) => maia[p.fen] && p.legal > 1)
    .map((p) => {
      const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra), ...Object.entries(maia[p.fen]!.extra)]);
      const high = Math.max(...exp.values());
      const best = [...exp].find(([, e]) => e === high)![0];
      const losses = p.top.map(([, e]) => (high - e) * 100).sort((a, b) => a - b);
      const classes = duelScoredClasses([...exp].map(([move, expected]) => ({ move, expected })));
      return {
        base: {
          ply: p.ply, fen: p.fen, best, bestExp: high, near: losses.filter((l) => l <= FAIRPLAY.signals.nearPoints).length, gap: losses[1] ?? null,
          crowd: 0, crowdFound: 0, away: 0, legal: p.legal, ...(p.last && best.slice(2, 4) === p.last.slice(2, 4) ? { recapture: true } : {}),
        },
        exp, high, cheat: p.cheat.length ? p.cheat : [best], maia: maia[p.fen]!.r, near: new Set(classes.near), good: new Set(classes.good), nearBest: classes.near.length,
      };
    }),
);
const lossOf = (p: Pos, m: string) => Math.round(Math.max(0, (p.high - (p.exp.get(m) ?? Math.min(...p.exp.values()))) * 100) * 100) / 100;
const at = (elo: number) => String(Math.max(1000, Math.min(2600, Math.round(elo / 100) * 100)));
function person(p: Pos, elo: number): string {
  const ms = p.maia[at(elo + 100 * (rng() - 0.5))]!;
  let x = rng() * ms.reduce((t, m) => t + m[1], 0);
  for (const [m, q] of ms) if ((x -= q) < 0) return m;
  return ms[0]![0];
}
const app = (p: Pos) => (rng() < 0.85 ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));

interface Kind {
  name: string;
  honest: boolean;
  elo: number;
  /** The move played in place of their own, or null (`i`: the pick's number past the book; `run`: where this match's run starts). */
  engine?: (p: Pos, own: string, i: number, run: number) => string | null;
}
const share = (q: number, elo: number): Kind => ({ name: `engine on ${q * 100}% of picks, ${elo}`, honest: false, elo, engine: (p) => (rng() < q ? app(p) : null) });
const KINDS: Kind[] = [
  ...[1100, 1400, 1700, 2000, 2300, 2500].map((elo) => ({ name: `honest ${elo}`, honest: true, elo })),
  // (Prepared: their first picks past the book are the engine's in every match. Read beside the honest, never part of the bar.)
  ...[4, 8].map((k): Kind => ({ name: `honest 1700, first ${k} picks prepared`, honest: true, elo: 1700, engine: (p, _o, i) => (i < k && p.base.ply < 28 ? p.cheat[0]! : null) })),
  ...[1, 0.5, 0.4, 0.3, 0.2].flatMap((q) => [share(q, 1500), share(q, 2000)]),
  { name: "its 2nd or 3rd choice, 1500", honest: false, elo: 1500, engine: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[0]! },
  { name: "only when theirs is a mistake, 1500", honest: false, elo: 1500, engine: (p, own) => (lossOf(p, own) > 5 ? app(p) : null) },
  { name: "a run of 6 a match, 1500", honest: false, elo: 1500, engine: (p, _o, i, run) => (i >= run && i < run + 6 ? app(p) : null) },
];
interface Match {
  evidence: number | null;
  tally: number[];
  maia: { r: number; later: boolean }[];
  skipped: number;
  picks: number;
}
function play(k: Kind, elo: number, top: number, ref: number | null): Match & { perf: number | null } {
  const x = rng();
  // (Which squads go out when: half in round 1, a quarter in round 2. Relay alone on a board, Pairs with one partner, the final with three.)
  const rounds: [number, number][] = [[23, 0], ...(x > 0.5 ? [[37, 1] as [number, number]] : []), ...(x > 0.75 ? [[30, 3] as [number, number]] : [])];
  const moves: FairMove[] = [];
  const maiaRatios: Match["maia"] = [];
  let skipped = 0;
  for (const [count, others] of rounds) {
    const pool = games[Math.floor(rng() * games.length)]!;
    const more = games[Math.floor(rng() * games.length)]!;
    const ps = [...pool, ...more].map((p) => [rng(), p] as const).sort((a, b) => a[0] - b[0]).slice(0, count).map((p) => p[1]).sort((a, b) => a.base.ply - b.base.ply);
    let i = 0;
    const run = Math.floor(rng() * Math.max(1, count - 12));
    const team = Array.from({ length: others }, () => elo + 200 * gauss());
    for (const p of ps) {
      const own = person(p, elo);
      const move = (p.base.ply >= 8 ? k.engine?.(p, own, i++, run) : null) ?? own;
      const order = rng();
      const teammate = mates && team.some((e) => rng() < order && person(p, e) === move);
      const m: FairMove = { ...p.base, move, loss: lossOf(p, move), thinkMs: 5000, ...(teammate ? { teammate: true } : {}) };
      moves.push(m);
      if (teammate) skipped++;
      if (skipReason(m) !== null) continue;
      const sums = [0, 0];
      let all = 0;
      for (const [x, q] of p.maia[at(top)]!) {
        all += q;
        if (p.near.has(x)) sums[0]! += q;
        else if (p.good.has(x)) sums[1]! += q;
      }
      const d: DuelMove = { ply: m.ply, move, best: m.best, loss: m.loss, rank: m.loss === 0 ? 1 : 2, bestExp: m.bestExp, gap: m.gap, near: p.nearBest, legal: m.legal, thinkMs: 0, human: [sums[0]! / all, sums[1]! / all] };
      maiaRatios.push({ r: duelMoveRatio(d, top).ratio, later: m.ply >= SQUADS_LATER });
    }
  }
  const s = matchSignals(moves, ref, { ...FAIRPLAY.signals, flatMoves: 0 });
  return { evidence: s.counted >= 4 ? s.evidence : null, tally: squadsTally(moves), maia: maiaRatios, skipped, picks: moves.length, perf: s.perf };
}
const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
/** The full file's sum of ratios (claude/anticheat-full-file, full-file.ts shareEvidence). */
const shareEvidence = (rs: readonly number[]) => {
  const logs = SHARES.map((p) => rs.reduce((t, r) => t + Math.log(1 + p * (r - 1)), 0));
  const top = Math.max(...logs);
  return top + Math.log(logs.reduce((t, x) => t + Math.exp(x - top), 0) / logs.length);
};
const plus = (a: number[], b: number[]) => a.map((x, i) => x + b[i]!);
/** "+ later": the picks from move 15 on must say it too, by themselves (every lane's rule for prepared openings). */
const WAYS = ["match scores (live numbers)", "tally, any level", "tally, any level + later", "tally, rating known", "tally, rating known + later", "Maia's prices", "Maia's prices + later"] as const;
const both = (scores: number, a: number, aLater: number, k: number, kLater: number, m: number, mLater: number) => [scores, a, Math.min(a, aLater), k, Math.min(k, kLater), m, Math.min(m, mLater)];
const LOOKS = [3, 5, 10, 20].filter((m) => m <= matches);
const t0 = Date.now();
let [picks, skipped, counted] = [0, 0, 0];
const people = KINDS.flatMap((k) =>
  Array.from({ length: k.honest && !k.engine ? n * 4 : n }, () => {
    const elo = k.elo + 60 * gauss();
    // (The rating the server knows: theirs give or take 100, read 120 above as 1 v 1 reads a settled one.)
    const top = Math.min(2500, elo + 100 * gauss() + 120);
    const ev: number[] = [];
    let tally = new Array<number>(18).fill(0);
    const ratios: Match["maia"] = [];
    const perfs: number[] = [];
    const best = WAYS.map(() => -Infinity);
    const out: number[][] = [];
    for (let m = 1; m <= matches; m++) {
      const x = play(k, elo, top, perfs.length ? [...perfs].sort((a, b) => a - b)[Math.floor(perfs.length / 2)]! : null);
      if (x.evidence !== null) ev.push(x.evidence);
      if (x.perf !== null) perfs.push(x.perf);
      tally = plus(tally, x.tally);
      ratios.push(...x.maia);
      if (k.honest && !k.engine) {
        picks += x.picks;
        skipped += x.skipped;
        counted += x.maia.length;
      }
      const all = tally.slice(0, 9).map((c, i) => c + tally[9 + i]!);
      const later = tally.slice(9);
      const now = m < 2 ? WAYS.map(() => 0) : both(shareEvidence(ev.map(Math.exp)), squadsEvidence(all), squadsEvidence(later), squadsEvidence(all, top), squadsEvidence(later, top), shareEvidence(ratios.map((x) => x.r)), shareEvidence(ratios.filter((x) => x.later).map((x) => x.r)));
      // (The highest so far: how a bar read after every match would see them.)
      now.forEach((v, i) => (best[i] = Math.max(best[i]!, v)));
      if (LOOKS.includes(m)) out.push([...best]);
    }
    return { k, out };
  }),
);
console.log(`${n * 4} of each honest kind, ${n} of the others, ${matches} matches, teammates ${mates ? "on" : "off"}, seed ${seed}; ${(picks / n / 24 / matches).toFixed(0)} picks a match, ${(counted / n / 24 / matches).toFixed(1)} counted, ${((100 * skipped) / picks).toFixed(0)}% a teammate's; ${Math.round((Date.now() - t0) / 1000)} s`);
const plain = people.filter((p) => p.k.honest && !p.k.engine);
const last = LOOKS.length - 1;
for (const per of [5, 20]) {
  const bars = WAYS.map((_, w) => [...plain].map((p) => p.out[last]![w]!).sort((a, b) => b - a)[Math.floor((per * plain.length) / 1000)]! + 1e-6);
  console.log(`\nAt ${per} honest per 1,000 within ${matches} matches (bars ${bars.map((b) => b.toFixed(1)).join(", ")}); percent over the bar within ${LOOKS.join(" / ")} matches\nwho | ${WAYS.join(" | ")}`);
  for (const k of KINDS) {
    const ps = people.filter((p) => p.k === k);
    console.log(`${k.name} | ${WAYS.map((_, w) => LOOKS.map((_, l) => ((100 * ps.filter((p) => p.out[l]![w]! > bars[w]!).length) / ps.length).toFixed(k.honest && !k.engine ? 1 : 0)).join("/")).join(" | ")}`);
  }
}
console.log(`\nHonest people at 3 (20 to 1) or more at any look, per 1,000: ${WAYS.map((w, i) => `${w} ${((1000 * plain.filter((p) => p.out[last]![i]! >= 3).length) / plain.length).toFixed(0)}`).join("; ")}`);
