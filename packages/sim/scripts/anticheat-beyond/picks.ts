/**
 * levels.ts's question on real people: do real 1400s and real 2200s choose the moves Maia says they do, well enough to tell them apart, and
 * does it hold when they move within PACE seconds? Moves from public games, a few a person: `slow` (blitz and rapid, over 60 s left, 5 s or
 * more spent) and `fast` (one-minute games, 15 s or more left, PACE seconds or less spent, the rating a bullet one), and `quick` (blitz and rapid, over 60 s left, PACE seconds or less spent: moves too
 * quick to pass through an engine by hand, in the games people play anyway). For each: the log of
 * Maia LOW's chance of the move over Maia HIGH's.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/picks.ts run <slow|fast|quick> <positions a group> | read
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
const [mode, pace, n] = process.argv.slice(2);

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
else read();
