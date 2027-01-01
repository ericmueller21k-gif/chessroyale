/**
 * The bench's files read side by side (docs/fairplay-bench.md): one folder of what volunteers sent, a file each. Prints each one's two games
 * and how far apart they are, then all of them together. Nothing in a file says who it's from: name them 1.json, 2.json and so on.
 *
 *   npx tsx scripts/bench-read.ts <folder>
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BENCH } from "../packages/core/src/settings.ts";
import { isTakeback, longer, quantile, readFile, summarize, type Run } from "../packages/app/src/bench/record.ts";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npx tsx scripts/bench-read.ts <folder>");
  process.exit(1);
}
const s = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");
const pc = (x: number) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : "-");
/** The moves read, in seconds as a live game would have timed them: the line's delay added. */
const seconds = (games: readonly Run[], back?: boolean) =>
  games.flatMap((r) => r.mine.filter((m) => m.ply >= BENCH.fromPly && !m.pre && (back === undefined || isTakeback(r, m.ply) === back)).map((m) => (m.ms + (m.line ?? 0)) / 1000));

console.log("| File | Level | Device, board 2 | Kind | Games | Moves | Middle s | 10% | 90% | Spread | Under 2 s | Touch s | Dragged | Take back: middle s, 10%, n | Page left | Not passed | Line ms |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
const apart: number[] = [];
const ratio: number[] = [];
const all: Record<"own" | "copy", { back: number[]; other: number[] }> = { own: { back: [], other: [] }, copy: { back: [], other: [] } };
let skipped = 0;
for (const name of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const f = readFile(readFileSync(join(dir, name), "utf8"));
  if (!f) {
    skipped++;
    console.error(`${name}: not a bench file, left out`);
    continue;
  }
  for (const kind of ["own", "copy"] as const) {
    const games = f.runs[kind];
    if (!games.length) continue;
    const x = summarize(games, BENCH.fromPly);
    const mine = games.flatMap((g) => g.mine);
    const line = quantile(mine.flatMap((m) => m.line ?? []), 0.5);
    all[kind].back.push(...seconds(games, true));
    all[kind].other.push(...seconds(games, false));
    console.log(`| ${name} | ${f.level} | ${f.device}, ${f.second} | ${kind}${f.first === kind ? " (first)" : ""} | ${games.length} | ${x.n} | ${s(x.middle)} | ${s(x.low)} | ${s(x.high)} | ${s(x.spread)} | ${pc(x.quick)} | ${s(x.touch)} | ${pc(mine.filter((m) => m.drag).length / mine.length)} | ${s(x.takeback)}, ${s(x.takebackLow)}, ${x.takebacks} | ${pc(x.left)} | ${kind === "copy" ? f.missed || "-" : ""} | ${Number.isFinite(line) ? Math.round(line) : "-"} |`);
  }
  if (f.runs.own.length && f.runs.copy.length) {
    const [own, copy] = [seconds(f.runs.own), seconds(f.runs.copy)];
    apart.push(longer(copy, own));
    ratio.push(quantile(copy, 0.5) / quantile(own, 0.5));
  }
}
console.log(`\n${apart.length} volunteers with both kinds of game${skipped ? `, ${skipped} files left out` : ""}.`);
console.log("\n| Everybody's moves, line added | n | 10% | Middle s | 90% |\n|---|---|---|---|---|");
for (const kind of ["own", "copy"] as const)
  for (const what of ["back", "other"] as const) {
    const t = all[kind][what];
    console.log(`| ${kind}: ${what === "back" ? "plain take-backs" : "every other move"} | ${t.length} | ${s(quantile(t, 0.1))} | ${s(quantile(t, 0.5))} | ${s(quantile(t, 0.9))} |`);
  }
console.log("(Long sessions weigh more here: read each volunteer's own row before this one.)");
if (apart.length) {
  console.log(`A copied move took longer than one of their own (50% is no difference): middle volunteer ${pc(quantile(apart, 0.5))}, lowest ${pc(Math.min(...apart))}, highest ${pc(Math.max(...apart))}.`);
  console.log(`The usual copied move took ${s(quantile(ratio, 0.5))} times as long as their own (middle volunteer).`);
}
