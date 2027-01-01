/**
 * Does Maia at the game's level say what real honest people play? Seen against expected, over the moves the reader counts: mistakes, moves
 * near the best, and how surprising the played move was, by how likely a mistake she calls it, by ply, level, speed and tag. The reader's
 * person is Maia alone, so where these part, its evidence is wrong for honest people.
 *
 *   npx tsx packages/sim/scripts/case-reader/calibration.ts <players.jsonl[.gz]> <answers…> [--set learn]
 */
import { parseArgs } from "node:util";
import { FAIRPLAY } from "@chessroyale/core";
import { caseCounts } from "../../../anticheat/src/case-reader/plain.ts";
import { answersIn, playersIn } from "./lines.ts";

interface Sum { n: number; bad: number; badE: number; near: number; nearE: number; surprise: number; surpriseE: number }
const { values, positionals } = parseArgs({ allowPositionals: true, options: { set: { type: "string", default: "learn" } } });
const [file, ...answerFiles] = positionals;
if (!file || !answerFiles.length) throw new Error("calibration.ts <players> <answers…> [--set learn]");
const answers = answersIn(answerFiles);
const sums = new Map<string, Sum>();
const people = new Set<string>();
const add = (key: string, v: Omit<Sum, "n">) => {
  const t = sums.get(key) ?? { n: 0, bad: 0, badE: 0, near: 0, nearE: 0, surprise: 0, surpriseE: 0 };
  t.n++;
  for (const k of Object.keys(v) as (keyof typeof v)[]) t[k] += v[k];
  sums.set(key, t);
};
for await (const p of playersIn(file)) {
  const a = answers.get(p.id);
  if (a?.set !== values.set || a.truth !== "real") continue;
  people.add(p.id);
  for (const g of p.games)
    for (const m of g.moves) {
      if (!m.maia || !caseCounts(m)) continue;
      const chance = m.maia[g.own]!.map((x) => x / 10_000);
      const within = (points: number) => chance.reduce((t, c, i) => (m.loss[i]! <= points ? t + c : t), 0);
      // (The moves nobody scored count as mistakes; for the surprise, they share what's left evenly.)
      const left = Math.max(0, 1 - chance.reduce((t, c) => t + c, 0));
      const others = m.legal - chance.length;
      const bits = (c: number, of = 1) => (c > 0 ? -c * Math.log(c / of) : 0);
      const loss = m.loss[m.at]!;
      const badE = Math.max(0, 1 - within(FAIRPLAY.duel.goodLoss));
      const v = {
        bad: +(loss > FAIRPLAY.duel.goodLoss),
        badE,
        near: +(loss <= FAIRPLAY.signals.nearPoints),
        nearE: within(FAIRPLAY.signals.nearPoints),
        surprise: -Math.log(Math.max(1e-4, chance[m.at]!)),
        surpriseE: chance.reduce((t, c) => t + bits(c), 0) + (others > 0 ? bits(left, others) : 0),
      };
      const ply = m.ply < 24 ? "ply 0-23" : m.ply < 48 ? "ply 24-47" : "ply 48+";
      const keys = ["all", `mistake expected ${Math.min(9, Math.floor(badE * 10))}0%+`, ply, `level ${String(Math.floor(g.levels[g.own]! / 400) * 400).padStart(4)}+`, `speed ${g.speed}`];
      for (const t of a.tags.length ? a.tags : ["none"]) keys.push(`tag ${t}`, `tag ${t}, ${ply}`);
      for (const k of keys) add(k, v);
    }
}
console.log(`${people.size} real honest players, seen / expected from Maia at the game's level`);
const pct = (x: number, n: number) => ((100 * x) / n).toFixed(1).padStart(5);
for (const [k, t] of [...sums].sort(([a], [b]) => a.localeCompare(b)))
  console.log(`${k.padEnd(26)} ${String(t.n).padStart(7)} moves   mistakes ${pct(t.bad, t.n)} / ${pct(t.badE, t.n)}   near the best ${pct(t.near, t.n)} / ${pct(t.nearE, t.n)}   surprise ${(t.surprise / t.n).toFixed(3)} / ${(t.surpriseE / t.n).toFixed(3)}`);
