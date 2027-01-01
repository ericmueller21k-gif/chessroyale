/**
 * The bench's files read side by side (docs/fairplay-bench.md): one folder of what volunteers sent, a file each. Prints each one's two kinds of
 * game, each kind of move apart, then everybody. Seconds are the device's own; a live game's are about the line's delay longer, which
 * has its own column. Nothing in a file says who it's from: name them 1.json, 2.json and so on.
 *
 *   npx tsx scripts/bench-read.ts <folder>
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { applyMove, legalMoves } from "../packages/chess/src/index.ts";
import { BENCH } from "../packages/core/src/settings.ts";
import { isTakeback, longer, quantile, readFile, summarize, type Run, type RunKind } from "../packages/app/src/bench/record.ts";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npx tsx scripts/bench-read.ts <folder>");
  process.exit(1);
}
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const KINDS: RunKind[] = ["own", "copy"];
/** Kinds of move, each in only one: a plain take-back, a move with no other legal one, an ordinary one (10 legal moves or more), the rest. */
const SORTS = ["take-back", "only move", "ordinary", "other"] as const;
type Sort = (typeof SORTS)[number];
const s = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");
const pc = (x: number) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : "-");

/** The moves read (past the opening, premoves left out), in seconds by kind of move. */
function bySort(games: readonly Run[]): Record<Sort, number[]> {
  const out: Record<Sort, number[]> = { "take-back": [], "only move": [], ordinary: [], other: [] };
  for (const g of games) {
    const fens = [START];
    for (const m of g.moves) fens.push(applyMove(fens.at(-1)!, m));
    for (const m of g.mine) {
      if (m.ply < BENCH.fromPly || m.pre) continue;
      const legal = legalMoves(fens[m.ply]!).length;
      out[legal === 1 ? "only move" : isTakeback(g, m.ply) ? "take-back" : legal >= 10 ? "ordinary" : "other"].push(m.ms / 1000);
    }
  }
  return out;
}
const numbers = (t: readonly number[]) => {
  const [low, middle, high] = [quantile(t, 0.1), quantile(t, 0.5), quantile(t, 0.9)];
  return `${t.length} | ${s(low)} | ${s(middle)} | ${s(high)} | ${s((high - low) / middle)}`;
};

const people: { name: string; missed: string; sorts: Partial<Record<RunKind, Record<Sort, number[]>>>; /** Seconds of the moves begun with over a minute left. */ calm: Partial<Record<RunKind, number[]>> }[] = [];
console.log("| File | Level | Device, board 2 | Kind | Games | Moves | Premoves | Within 3 s | First touch s | Dragged | Page left | Not passed | Line ms |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const name of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const f = readFile(readFileSync(join(dir, name), "utf8"));
  if (!f) {
    console.error(`${name}: not a bench file, left out`);
    continue;
  }
  const person: (typeof people)[number] = { name, missed: f.missed, sorts: {}, calm: {} };
  for (const kind of KINDS) {
    const games = f.runs[kind];
    if (!games.length) continue;
    try {
      person.sorts[kind] = bySort(games);
    } catch {
      console.error(`${name}: a game in it can't be played through, its ${kind} games left out`);
      continue;
    }
    person.calm[kind] = games.flatMap((g) => g.mine.filter((m) => m.ply >= BENCH.fromPly && !m.pre && m.clock > 60_000).map((m) => m.ms / 1000));
    const x = summarize(games, BENCH.fromPly);
    const mine = games.flatMap((g) => g.mine);
    console.log(`| ${name} | ${f.level} | ${f.device}, ${f.second} | ${kind}${f.first === kind ? " (first)" : ""} | ${games.length} | ${x.n} | ${x.premoves} | ${pc(x.quick)} | ${s(x.touch)} | ${pc(mine.filter((m) => m.drag).length / mine.length)} | ${pc(x.left)} | ${kind === "copy" ? f.missed : ""} | ${Math.round(quantile(mine.flatMap((m) => m.line ?? []), 0.5))} |`);
  }
  people.push(person);
}

console.log("\n| File | Kind | Moves of this sort | n | 10% s | Middle s | 90% s | Spread |\n|---|---|---|---|---|---|---|---|");
for (const p of people) for (const kind of KINDS) for (const sort of SORTS) if (p.sorts[kind]?.[sort].length) console.log(`| ${p.name} | ${kind} | ${sort} | ${numbers(p.sorts[kind]![sort])} |`);

console.log("\n| Everybody | Moves of this sort | People | n | 10% s | Middle s | 90% s | Spread | The middle person's own middle s |\n|---|---|---|---|---|---|---|---|---|");
for (const kind of KINDS)
  for (const sort of SORTS) {
    const lists = people.flatMap((p) => (p.sorts[kind]?.[sort].length ? [p.sorts[kind]![sort]] : []));
    if (lists.length) console.log(`| ${kind} | ${sort} | ${lists.length} | ${numbers(lists.flat())} | ${s(quantile(lists.map((l) => quantile(l, 0.5)), 0.5))} |`);
  }
console.log("\n| With over a minute left | Kind | Moves | Within 2 s | 3 s | 4 s | 5 s |\n|---|---|---|---|---|---|---|");
for (const [who, kind, t] of [...people.flatMap((p) => KINDS.map((k) => [p.name, k, p.calm[k]] as const)), ...KINDS.map((k) => ["Everybody", k, people.flatMap((p) => p.calm[k] ?? [])] as const)])
  if (t?.length) console.log(`| ${who} | ${kind} | ${t.length} | ${[2, 3, 4, 5].map((x) => pc(t.filter((y) => y <= x).length / t.length)).join(" | ")} |`);
const apart = people.flatMap((p) => (p.sorts.own && p.sorts.copy ? [longer(SORTS.flatMap((k) => p.sorts.copy![k]), SORTS.flatMap((k) => p.sorts.own![k]))] : []));
console.log(`\n${people.length} files read, ${apart.length} with both kinds of game.`);
if (apart.length) console.log(`A copied move took longer than one of their own (50% is no difference): middle person ${pc(quantile(apart, 0.5))}, lowest ${pc(Math.min(...apart))}, highest ${pc(Math.max(...apart))}.`);
