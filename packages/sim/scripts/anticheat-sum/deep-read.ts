/**
 * Adding up: does the deep check say something the devices' numbers don't? On ../anticheat-ideas/deep.ts's sides (AT_RANDOM=1): how far the
 * two go together among honest people's sides, and how well each, and both together, tell a side with an engine's moves in it.
 *
 *   ANTICHEAT_MONTH=2026-10 npx tsx packages/sim/scripts/anticheat-sum/deep-read.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { DIR } from "../anticheat-ideas/data.ts";
import { auc, mean, spearman } from "../anticheat-real/stats.ts";

interface Row { id: string; kind: "people" | "part engine" | "engine"; level: number; seconds: number[]; moves: { r: number; crit: boolean; deep: { r: number }[] }[] }
const rows = readdirSync(DIR).filter((x) => /^deep-\d+\.jsonl$/.test(x)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row));
const SHARES = [0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1];
/** The averaged-share evidence of a side from its log ratios. */
const ev = (l: number[]) => Math.log(mean(SHARES.map((p) => Math.exp(l.reduce((t, x) => t + Math.log(1 - p + p * Math.exp(x)), 0)))));
const READ: Record<string, (r: Row) => number> = {
  devices: (r) => ev(r.moves.map((m) => m.r)),
  deep: (r) => ev(r.moves.map((m) => m.deep[0]!.r)),
  "both averaged, move by move": (r) => ev(r.moves.map((m) => (m.r + m.deep[0]!.r) / 2)),
  "both added": (r) => ev(r.moves.map((m) => m.r)) + ev(r.moves.map((m) => m.deep[0]!.r)),
};
const people = rows.filter((r) => r.kind === "people");
console.log(`${people.length} honest sides, ${rows.length - people.length} with an engine's moves; ${mean(rows.map((r) => r.seconds[0]!)).toFixed(0)} s a side`);
const both = (g: Row[]) => `sides ${spearman(g.map(READ.devices!), g.map(READ.deep!)).toFixed(2)}, moves ${spearman(g.flatMap((r) => r.moves.map((m) => m.r)), g.flatMap((r) => r.moves.map((m) => m.deep[0]!.r))).toFixed(2)}`;
console.log(`Devices and deep check together (rank correlation), honest people: ${both(people)}`);
for (const kind of ["part engine", "engine"] as const) {
  const g = rows.filter((r) => r.kind === kind);
  console.log(`${kind} (${g.length}): a side with it reads above an honest one in ${Object.entries(READ).map(([n, f]) => `${n} ${(100 * auc([...people, ...g].map(f), [...people, ...g].map((r) => r.kind === kind)).auc).toFixed(0)}%`).join(", ")}`);
}
