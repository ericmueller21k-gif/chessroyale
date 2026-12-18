/**
 * How much of Maia's chance falls on moves the judge didn't score (1 v 1 fair play; Fable's fresh look, point 7): the judge scores its
 * top 8 and the move played, and the human-move check prices Maia's chances over the scored moves near the engine's best and good, so
 * Maia's chance on a sound move outside the 8 is read as a mistake's. Over the bank's counted positions, at every level of Maia's grid:
 * Maia's chance outside the scored 8 (any move), and on sound moves outside them (near the best or good by the judge's own numbers).
 *
 *   npx tsx packages/sim/scripts/fairplay-duel-unscored.ts   # prints a table (the numbers are in reports/fairplay-duel.md)
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY } from "@chessroyale/core";
import { duelScoredClasses, duelSkip } from "@chessroyale/anticheat";
import type { BankGame } from "./fairplay-bank.ts";
import { DUEL_MAIA_GRID, loadDuelMaia } from "./fairplay-duel-maia.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const games = JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[];
const maia = loadDuelMaia();
if (!maia) throw new Error("No Maia grid: run packages/sim/scripts/fairplay-duel-maia.ts first");
const D = FAIRPLAY.duel;
const rows: string[] = [];
let counted = 0;
const stats = new Map<number, { out: number[]; sound: number[] }>(DUEL_MAIA_GRID.map((l) => [l, { out: [], sound: [] }]));
/** Positions whose judge's top 8 are all sound (core duelFullTop), and Maia's weight on unscored sound moves there and elsewhere. */
const split = { full: 0, fullSound: [] as number[], restSound: [] as number[] };
for (const g of games)
  for (const p of g.positions) {
    const m = maia[p.fen];
    if (!m) continue;
    // (The judge's own numbers first, as fairplay-duel-sim.ts reads them; Maia's extra scores only for moves the bank lacks.)
    const exp = new Map<string, number>([...p.top, ...Object.entries(p.extra)]);
    for (const [x, e] of Object.entries(m.extra)) if (!exp.has(x)) exp.set(x, e);
    const top = p.top.map(([x]) => x);
    let best = top[0]!;
    for (const x of top) if (exp.get(x)! > exp.get(best)!) best = x;
    const bestExp = exp.get(best)!;
    const losses = top.map((x) => Math.max(0, (bestExp - exp.get(x)!) * 100)).sort((a, b) => a - b);
    const near = losses.filter((l) => l <= FAIRPLAY.deep.nearBestLoss).length;
    const skip = duelSkip({ ply: p.ply, move: best, best, loss: 0, rank: 1, bestExp, gap: losses.length > 1 ? losses[1]! : null, near, legal: p.legal, thinkMs: 0, ...(p.last && best.slice(2, 4) === p.last.slice(2, 4) ? { recapture: true } : {}) });
    if (skip !== null) continue;
    counted++;
    const scored = new Set(top);
    const c = duelScoredClasses(top.map((x) => ({ move: x, expected: exp.get(x)! })));
    // (Different moves: a few bank positions list one move twice among the judge's top 8.)
    const full = new Set(c.near).size + new Set(c.good).size >= D.human.fullTop && p.legal > D.human.fullTop;
    if (full) split.full++;
    for (const level of DUEL_MAIA_GRID) {
      let out = 0;
      let sound = 0;
      for (const [x, q] of m.r[level] ?? []) {
        if (scored.has(x)) continue;
        out += q;
        const e = exp.get(x);
        if (e !== undefined && (bestExp - e) * 100 <= D.goodLoss) sound += q;
      }
      stats.get(level)!.out.push(out);
      stats.get(level)!.sound.push(sound);
      (full ? split.fullSound : split.restSound).push(sound);
    }
  }
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const share = (xs: number[], t: number) => xs.filter((x) => x > t).length / xs.length;
const pc = (x: number) => `${(100 * x).toFixed(1)}%`;
rows.push(`${counted} counted positions (the judge's numbers), Maia at each level:`);
rows.push("| Level | Maia's chance outside the scored 8 (mean) | Positions where it's above 20% | On sound moves outside them (mean) | Positions where that's above 20% |");
rows.push("| --- | --- | --- | --- | --- |");
for (const [level, s] of stats) rows.push(`| ${level} | ${pc(mean(s.out))} | ${pc(share(s.out, 0.2))} | ${pc(mean(s.sound))} | ${pc(share(s.sound, 0.2))} |`);
rows.push(`Where the judge's top 8 are all sound (${pc(split.full / counted)} of counted positions): sound and outside ${pc(mean(split.fullSound))} on average, above 20% in ${pc(share(split.fullSound, 0.2))}; elsewhere ${pc(mean(split.restSound))} (${pc(share(split.restSound, 0.2))}).`);
console.log(rows.join("\n"));
