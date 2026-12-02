// Scratch probe for review/fable-duel-ideas (not product code; deleted after the run).
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { pickDepth, randUint, skillPick } from "../src/skill.ts";
import type { BankGame, BankPosition } from "./fairplay-bank.ts";
import { DUEL_MAIA_GRID, loadDuelMaia } from "./fairplay-duel-maia.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const rng = mulberry32(77);
const rand = randUint(rng);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const D = FAIRPLAY.duel;
const NEAR = FAIRPLAY.deep.nearBestLoss;
const maiaGrid = loadDuelMaia()!;
interface Pos { ply: number; exp: Map<string, number>; best: string; bestExp: number; sh: BankPosition["sh"]; maxDepth: number; cheat: string[]; top: string[]; mg: Record<number, [string, number][]>; pm: Record<number, Map<string, number>> }
function prepare(p: BankPosition): Pos {
  const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
  for (const [m, x] of Object.entries(maiaGrid[p.fen]?.extra ?? {})) if (!exp.has(m)) exp.set(m, x);
  const top = p.top.map(([m]) => m);
  let best = top[0]!;
  for (const m of top) if (exp.get(m)! > exp.get(best)!) best = m;
  const mg = maiaGrid[p.fen]!.r;
  const pm: Record<number, Map<string, number>> = {};
  for (const g of DUEL_MAIA_GRID) pm[g] = new Map(mg[g]!);
  return { ply: p.ply, exp, best, bestExp: exp.get(best)!, sh: p.sh, maxDepth: Math.max(...Object.keys(p.sh).map(Number)), cheat: p.cheat.length ? p.cheat : [best], top, mg, pm };
}
const loss = (pos: Pos, move: string) => { const e = pos.exp.get(move); return e === undefined ? Math.max(0, (pos.bestExp - Math.min(...pos.exp.values())) * 100) : Math.max(0, (pos.bestExp - e) * 100); };
const gridOf = (l: number) => Math.max(1000, Math.min(2600, Math.round(l / 100) * 100));
function maiaPick(pos: Pos, level: number) { const ms = pos.mg[gridOf(level)]!; const tot = ms.reduce((t, [, p]) => t + p, 0); let x = rng() * tot; for (const [m, p] of ms) if ((x -= p) < 0) return m; return ms.at(-1)![0]; }
function skillMove(pos: Pos, elo: number) { let d = Math.min(pickDepth(elo), pos.maxDepth); while (d > 1 && !pos.sh[d]) d--; return skillPick(pos.sh[d] ?? pos.sh[pos.maxDepth]!, elo, rand); }
const bank = (JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[]).sort((a, b) => a.g - b.g).map((g) => g.positions.map(prepare));
const engineMove = (p: Pos) => (rng() < 0.85 ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));
const BOOK = FAIRPLAY.signals.bookPlies;

interface Kind { name: string; honest: boolean; level: number; rating: number; pick: "maia" | "skill"; cheat?: (p: Pos) => string | null }
const lerp = (b: number, x: number) => b + x * (2900 - b);
const part = (b: number, x: number): Kind => ({ name: `engine ${100 * x}% at ${b}`, honest: false, level: b, rating: lerp(b, x), pick: "maia", cheat: (p) => (rng() < x ? engineMove(p) : null) });
const KINDS: Kind[] = [
  ...[1500, 1800, 2100, 2400].map((l): Kind => ({ name: `held-out ${l}`, honest: true, level: l, rating: l, pick: "skill" })),
  ...[1500, 1900, 2300].map((l): Kind => ({ name: `Maia person ${l}`, honest: true, level: l, rating: l, pick: "maia" })),
  part(1500, 0.2), part(1500, 0.3), part(1500, 0.4), part(1800, 0.3), part(2100, 0.2), part(2100, 0.3), part(2100, 0.4),
  { name: "engine 2nd/3rd every move at 1500", honest: false, level: 1500, rating: 2300, pick: "maia", cheat: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[1] ?? p.cheat[0]! },
  { name: "engine top-3 at random every move", honest: false, level: 1500, rating: 2500, pick: "maia", cheat: (p) => p.cheat[Math.floor(rng() * 3)] ?? p.cheat[0]! },
  { name: "engine 2nd/3rd on 30% at 1500", honest: false, level: 1500, rating: 1800, pick: "maia", cheat: (p) => (rng() < 0.3 ? (p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[0]!) : null) },
];
interface Mv { pos: Pos; move: string; eng: boolean }
function career(k: Kind, games = 30): Mv[] {
  const out: Mv[] = [];
  for (let n = 0; n < games; n++) {
    const color = rng() < 0.5 ? 0 : 1;
    const first = bank[Math.floor(rng() * bank.length)]!;
    const game = [...first, ...bank[Math.floor(rng() * bank.length)]!.filter((p) => p.ply >= BOOK)];
    const own = Math.max(800, Math.min(2600, k.level + 100 * gauss()));
    for (const pos of game.filter((p) => p.ply % 2 === color && p.ply >= BOOK)) {
      const mine = k.pick === "skill" ? skillMove(pos, own) : maiaPick(pos, own);
      const e = k.cheat ? k.cheat(pos) : null;
      out.push({ pos, move: e ?? mine, eng: e !== null });
    }
  }
  return out;
}
const q = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]!; };
const f = (x: number, d = 2) => x.toFixed(d);

// --- A: the level their mistakes are a person's at, against their rating ---
function errLevel(ms: Mv[], onlyErrors: boolean): number {
  let bestG = 1000, bestL = -Infinity;
  for (const g of DUEL_MAIA_GRID) {
    let L = 0;
    for (const { pos, move } of ms) {
      const isErr = loss(pos, move) > D.goodLoss;
      if (onlyErrors && !isErr) continue;
      let z = 0;
      if (onlyErrors) { for (const [m, p] of pos.mg[g]!) if (loss(pos, m) > D.goodLoss) z += p; } else z = 1;
      L += Math.log(Math.max(1e-4, pos.pm[g]!.get(move) ?? 0) / Math.max(1e-3, z));
    }
    if (L > bestL) { bestL = L; bestG = g; }
  }
  return bestG;
}
// --- B: the shape of their ranks: best moves against mistakes ---
function shape(ms: Mv[]) {
  let best = 0, mid = 0, bad = 0, top3 = 0;
  for (const { pos, move } of ms) {
    const l = loss(pos, move);
    if (l <= NEAR) best++; else if (l <= D.goodLoss) mid++; else bad++;
    const mine = pos.exp.get(move) ?? -1;
    if (pos.top.filter((m) => pos.exp.get(m)! > mine + 1e-9).length < 3) top3++;
  }
  const n = ms.length;
  return { best: best / n, mid: mid / n, bad: bad / n, top3: top3 / n };
}
const N = Number(process.argv[2] ?? 300);
const rows: { k: Kind; gapErr: number[]; gapAll: number[]; sh: ReturnType<typeof shape>[] }[] = [];
for (const k of KINDS) {
  const r = { k, gapErr: [] as number[], gapAll: [] as number[], sh: [] as ReturnType<typeof shape>[] };
  for (let i = 0; i < N; i++) { const c = career(k); r.gapErr.push(k.rating - errLevel(c, true)); r.gapAll.push(k.rating - errLevel(c, false)); r.sh.push(shape(c)); }
  rows.push(r);
}
console.log("\nA. rating minus the Maia level that fits their MISTAKES best (and: that fits all their moves) over 30 games: median [5%, 95%]");
for (const r of rows) console.log(`${r.k.name.padEnd(38)} mistakes ${f(q(r.gapErr, 0.5), 0)} [${f(q(r.gapErr, 0.05), 0)}, ${f(q(r.gapErr, 0.95), 0)}]   all ${f(q(r.gapAll, 0.5), 0)} [${f(q(r.gapAll, 0.05), 0)}, ${f(q(r.gapAll, 0.95), 0)}]`);
const honestErr = rows.filter((r) => r.k.honest).flatMap((r) => r.gapErr);
for (const bar of [q(honestErr, 0.99), q(honestErr, 0.995)]) {
  console.log(`  bar: gap > ${bar} (honest pooled)`);
  for (const r of rows) console.log(`    ${r.k.name.padEnd(38)} ${f((100 * r.gapErr.filter((x) => x > bar).length) / N, 1)}%`);
}
console.log("\nB. shares over 30 games (median): near best / good / mistake / in the judge's top 3");
for (const r of rows) console.log(`${r.k.name.padEnd(38)} ${f(q(r.sh.map((s) => s.best), 0.5))} / ${f(q(r.sh.map((s) => s.mid), 0.5))} / ${f(q(r.sh.map((s) => s.bad), 0.5))} / ${f(q(r.sh.map((s) => s.top3), 0.5))}`);
// The honest line: the good-but-not-best share expected from the mistake share (a quadratic fit over honest careers), and its residual.
const H = rows.filter((r) => r.k.honest).flatMap((r) => r.sh);
// simple binned fit: mean and sd of mid by bad-share bin of 0.02
const bins = new Map<number, number[]>();
for (const s of H) { const b = Math.round(s.bad / 0.02); (bins.get(b) ?? bins.set(b, []).get(b)!).push(s.mid); }
const stat = (s: { mid: number; bad: number }) => { let b = Math.round(s.bad / 0.02); const ks = [...bins.keys()].sort((x, y) => Math.abs(x - b) - Math.abs(y - b)); b = ks[0]!; const xs = bins.get(b)!; const m = xs.reduce((t, x) => t + x, 0) / xs.length; const sd = Math.sqrt(xs.reduce((t, x) => t + (x - m) ** 2, 0) / xs.length) || 0.01; return (s.mid - m) / sd; };
const hz = H.map(stat);
const barB = q(hz, 0.995);
console.log(`  z of the good-but-not-best share given their mistake share; bar ${f(barB)} (honest 99.5%)`);
for (const r of rows) { const z = r.sh.map(stat); console.log(`    ${r.k.name.padEnd(38)} z median ${f(q(z, 0.5))}  over the bar ${f((100 * z.filter((x) => x > barB).length) / N, 1)}%`); }

// --- C: what one engine move tells, by position: trap positions ---
const all = bank.flat().filter((p) => p.ply >= BOOK);
for (const lvl of [1500, 2100]) {
  const info = all.map((p) => Math.log(0.85 / Math.max(0.005, p.pm[lvl]!.get(p.cheat[0]!) ?? 0)));
  const s = [...info].sort((a, b) => a - b);
  const mean = info.reduce((t, x) => t + x, 0) / info.length;
  const topDec = s.slice(Math.floor(0.9 * s.length));
  console.log(`\nC. at ${lvl}: ln(engine's chance / a person's chance) of the engine's first move: mean ${f(mean)}, median ${f(q(info, 0.5))}, top tenth of positions mean ${f(topDec.reduce((t, x) => t + x, 0) / topDec.length)} (${all.length} positions); share of positions where a person plays it under 5%: ${f((100 * info.filter((x) => x > Math.log(0.85 / 0.05)).length) / info.length, 1)}%`);
}
// KL per move between levels
for (const [a, b] of [[1500, 1900], [1500, 2100], [2100, 2500]] as const) {
  let kl = 0;
  for (const p of all) for (const [m, pa] of p.mg[a]!) if (pa > 0) kl += pa * Math.log(pa / Math.max(1e-4, p.pm[b]!.get(m) ?? 0));
  console.log(`KL(Maia ${a} || Maia ${b}) per move: ${f(kl / all.length, 4)} nats`);
}
