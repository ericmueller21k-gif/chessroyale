/**
 * levels.ts's question on real people: do real 1400s and real 2200s choose the moves Maia says they do, well enough to tell them apart, and
 * does it hold when they move within PACE seconds? Moves from public games, a few a person: `slow` (blitz and rapid, over 60 s left, 5 s or
 * more spent) and `fast` (one-minute games, 15 s or more left, PACE seconds or less spent, the rating a bullet one), and `quick` (blitz and rapid, over 60 s left, PACE seconds or less spent: moves too
 * quick to pass through an engine by hand, in the games people play anyway). For each: the log of
 * Maia LOW's chance of the move over Maia HIGH's.
 *
 * `people <level> <people>`: 24 moves each (over 20 s left, at least three games) of some people of one rating: how much honest people of
 * one rating differ from each other in this reading, beyond luck. With `quick <slot> <slots>`, only moves made within PACE seconds with over
 * 60 s left; `read-people quick` reads them. TAG keeps another LOW and HIGH's reading of the same people apart.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/picks.ts run <slow|fast|quick> <positions a group> | people <level> <people> | read | read-people
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { HumanUciEngine, legalMoves } from "@chessroyale/chess";
import { duelPositions, isTheory } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { BULLET_11, chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { mean, sd } from "../anticheat-real/stats.ts";
import { DIR } from "./examiner.ts";

const LOW = Number(process.env.LOW ?? 1400);
const HIGH = Number(process.env.HIGH ?? 2200);
const PACE = 3;
type Row = [number, number, number];
const [mode, pace, n, only, slot = "0", slots = "1"] = process.argv.slice(2);

async function run(): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const fast = pace === "fast";
  const got: Record<number, { who: number; fen: string; move: string; h: number }[]> = { [LOW]: [], [HIGH]: [] };
  /** Games of each rating, and their moves of this kind. */
  const seen: Record<number, [number, number]> = { [LOW]: [0, 0], [HIGH]: [0, 0] };
  const tmp = tmpdir() + `/beyond-picks-${pace}.zst`;
  const first = Number(process.env.RANGE ?? (fast ? 90 : 140));
  for (let c = first; c < first + Number(process.env.RANGES ?? 1); c++) await chunkGames(c, fileSize(), tmp, (g) => {
    const [base, inc] = g[2].split("+").map(Number) as [number, number];
    if (fast ? g[2] !== BULLET_11 : base < 180) return;
    for (const side of [0, 1] as const) {
      const level = [LOW, HIGH].find((l) => Math.abs((g[5 + side] as number) - l) <= 100);
      if (!level || got[level]!.length > 4000) continue;
      const clk = g[12];
      const plies: number[] = [];
      for (let p = 16 + side; p < clk.length; p += 2) {
        const left = clk[p - 2]!;
        const spent = left - clk[p]! + inc;
        if (fast ? left >= 15 && spent <= PACE : left > 60 && (pace === "quick" ? spent <= PACE : spent >= 5)) plies.push(p);
      }
      if (!fast) {
        seen[level]![0]++;
        seen[level]![1] += plies.length;
      }
      if (plies.length < 3) continue;
      const moves = toUci(g[11].split(" "));
      if (!moves) continue;
      const fens = duelPositions(moves);
      const who = fnv1a((g[3 + side] as string).toLowerCase());
      // (Three moves a game, drawn by the game's id.)
      for (let i = 0; i < 3; i++) {
        const p = plies[fnv1a(`${g[0]}${i}`) % plies.length]!;
        const fen = fens[p]!;
        if (isTheory(fen) || legalMoves(fen).length < 2) continue;
        got[level]!.push({ who, fen, move: moves[p]!, h: fnv1a(g[0] + p) });
      }
    }
  }, fast);
  rmSync(tmp, { force: true });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error("Maia didn't load");
  const out: Record<string, Row[]> = {};
  for (const level of [LOW, HIGH]) {
    const rows: Row[] = [];
    for (const x of got[level]!.sort((a, b) => a.h - b.h).slice(0, Number(n))) {
      const legal = legalMoves(x.fen).length;
      const ask = async (l: number) => new Map((await maia.candidates(x.fen, l, null, { temperature: 0, topP: 1, multipv: 20 }))!.moves.map((m) => [m.move, m.p]));
      const [lo, hi] = [await ask(LOW), await ask(HIGH)];
      const p = (m: Map<string, number>, v: string) => 0.95 * (m.get(v) ?? 0) + 0.05 / legal;
      const all = [...new Set([...lo.keys(), ...hi.keys()])];
      // (How much the two strengths differ here, by Maia: to sort positions by, before the move is known.)
      const apart = all.reduce((t, v) => t + (p(lo, v) - p(hi, v)) * Math.log(p(lo, v) / p(hi, v)), 0);
      rows.push([Math.log(p(lo, x.move) / p(hi, x.move)), apart, x.who]);
    }
    out[level] = rows;
  }
  writeFileSync(DIR + `picks-${LOW}-${HIGH}-${pace}${process.env.TAG ?? ""}.json`, JSON.stringify(out));
  console.log(`${pace}: ${LOW}: ${out[LOW]!.length} of ${got[LOW]!.length}, ${HIGH}: ${out[HIGH]!.length} of ${got[HIGH]!.length}; such moves a game: ${[LOW, HIGH].map((l) => (seen[l]![1] / Math.max(1, seen[l]![0])).toFixed(1)).join(" and ")}`);
  process.exit(0);
}

/** Moves read of each person. */
const EACH = 24;
async function people(level: number, want: number): Promise<void> {
  const by = new Map<string, [string, string, number[]][]>();
  const tmp = tmpdir() + `/beyond-people-${level}-${slot}${process.env.TAG ?? ""}.zst`;
  for (let c = 140; c < 140 + Number(process.env.RANGES ?? 2); c++) await chunkGames(c, fileSize(), tmp, (g) => {
    const [base, inc] = g[2].split("+").map(Number) as [number, number];
    if (base < 180) return;
    for (const side of [0, 1] as const) {
      if (Math.abs((g[5 + side] as number) - level) > 100) continue;
      const k = (g[3 + side] as string).toLowerCase();
      if (fnv1a(k) % Number(slots) !== Number(slot)) continue;
      const plies: number[] = [];
      for (let p = 16 + side; p < g[12].length; p += 2) {
        const left = g[12][p - 2]!;
        if (only === "quick" ? left > 60 && left - g[12][p]! + inc <= PACE : left > 20) plies.push(p);
      }
      if (plies.length < (only === "quick" ? 3 : 8)) continue;
      by.set(k, [...(by.get(k) ?? []), [g[0], g[11], plies]]);
    }
  });
  rmSync(tmp, { force: true });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error("Maia didn't load");
  const out: { who: number; v: number[] }[] = [];
  for (const [k, games] of [...by].filter(([, g]) => g.length >= 3).sort((a, b) => fnv1a(a[0]) - fnv1a(b[0]))) {
    if (out.length >= want) break;
    const v: number[] = [];
    const used = new Set<string>();
    for (let i = 0; i < 90 && v.length < EACH; i++) {
      const [id, san, plies] = games[i % games.length]!;
      const p = plies[fnv1a(`${id}#${i}`) % plies.length]!;
      const moves = used.has(id + p) ? null : toUci(san.split(" "));
      used.add(id + p);
      if (!moves) continue;
      const fen = duelPositions(moves)[p]!;
      const legal = legalMoves(fen).length;
      if (isTheory(fen) || legal < 2) continue;
      const ask = async (l: number) => (await maia.candidates(fen, l, null, { temperature: 0, topP: 1, multipv: 20 }))!.moves.find((m) => m.move === moves[p])?.p ?? 0;
      v.push(Math.log((0.95 * (await ask(LOW)) + 0.05 / legal) / (0.95 * (await ask(HIGH)) + 0.05 / legal)));
    }
    if (v.length === EACH) out.push({ who: fnv1a(k), v });
  }
  writeFileSync(DIR + (only === "quick" ? `quick${process.env.TAG ?? ""}-${level}-${slot}.json` : `people-${level}.json`), JSON.stringify(out));
  console.log(`${level}: ${out.length} people of ${by.size}`);
  process.exit(0);
}

function readPeople(): void {
  const load = (l: number) =>
    readdirSync(DIR)
      .filter((x) => (pace === "quick" ? x.startsWith(`quick${process.env.TAG ?? ""}-${l}-`) : x === `people-${l}.json`))
      .flatMap((x) => JSON.parse(readFileSync(DIR + x, "utf8")) as { who: number; v: number[] }[]);
  const [lo, hi] = [load(LOW), load(HIGH)];
  const each = (g: typeof lo) => {
    const m = g.map((x) => mean(x.v));
    const luck = mean(g.map((x) => sd(x.v) ** 2)) / EACH;
    return { m: mean(m), s: sd(m), luck: Math.sqrt(luck), own: Math.sqrt(Math.max(0, sd(m) ** 2 - luck)), one: Math.sqrt(luck * EACH) };
  };
  const [L, H] = [each(lo), each(hi)];
  const d = L.m - H.m;
  const left = d ** 2 - (3.09 * H.own) ** 2;
  console.log(`${lo.length} people at ${LOW}, ${hi.length} at ${HIGH}, ${EACH} moves each: ${d.toFixed(3)} a move apart; ${HIGH}s' averages spread ${H.s.toFixed(3)}, luck alone ${H.luck.toFixed(3)}, so people differ by ${H.own.toFixed(3)} (${LOW}s: ${L.own.toFixed(3)})`);
  console.log(`  moves until half the ${LOW}s are past a mark 1 in 1,000 ${HIGH}s pass: ${Math.ceil((3.09 * H.one / d) ** 2)} by luck alone, ${left > 0 ? Math.ceil((3.09 * H.one) ** 2 / left) : "never"} with people's own differences`);
  const top = [...hi].map((x) => mean(x.v)).sort((a, b) => b - a);
  for (const k of [0, Math.floor(hi.length / 50), Math.floor(hi.length / 20)]) console.log(`  past the mark ${k} of ${hi.length} ${HIGH}s pass at ${EACH} moves: ${lo.filter((x) => mean(x.v) > top[k]!).length} of ${lo.length} ${LOW}s`);
}

function read(): void {
  for (const f of readdirSync(DIR).filter((x) => x.startsWith("picks-"))) {
    const o = JSON.parse(readFileSync(DIR + f, "utf8")) as Record<string, Row[]>;
    const [lo, hi] = Object.keys(o).map(Number).sort((a, b) => a - b) as [number, number];
    const line = (share: number) => {
      // (The most telling share of each group's positions.)
      const top = (v: Row[]) => [...v].sort((a, b) => b[1] - a[1]).slice(0, Math.ceil(v.length * share)).map((x) => x[0]);
      const [A, B] = [top(o[hi]!), top(o[lo]!)];
      const d = mean(B) - mean(A);
      const se = Math.sqrt(sd(A) ** 2 / A.length + sd(B) ** 2 / B.length);
      const need = (x: number) => (x <= 0 ? "never" : String(Math.ceil(((3.09 * sd(A)) / x) ** 2)));
      // (Maia's own expectation: the two strengths' evidence is `apart` a move apart.)
      const said = mean([...o[hi]!, ...o[lo]!].map((x) => x[1]).sort((a, b) => b - a).slice(0, Math.ceil((o[hi]!.length + o[lo]!.length) * share)));
      return `${d.toFixed(3)} ± ${(1.96 * se).toFixed(3)} a move apart (Maia's people: ${said.toFixed(3)}), ${need(d)} moves (${need(d + 1.96 * se)} to ${need(d - 1.96 * se)})`;
    };
    console.log(`${f}: ${o[lo]!.length} + ${o[hi]!.length} moves\n  any position: ${line(1)}\n  most telling fifth: ${line(0.2)}`);
  }
}
if (mode === "run") await run();
else if (mode === "people") await people(Number(pace), Number(n));
else if (mode === "read-people") readPeople();
else read();
