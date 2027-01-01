// Checker: decoy/find.ts's kept players as the ideas lane's sides (June 2026). Names stay in the cache.
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { RANKED_1V1 } from "@chessroyale/core";
import { duelAnchor } from "@chessroyale/anticheat";
import { speedOf, splitOf, fnv1a } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { DIR } from "../anticheat-ideas/data.ts";
const SRC = process.argv[2]!, PEOPLE = Number(process.argv[3] ?? 80), G = Number(process.argv[4] ?? 12);
mkdirSync(DIR, { recursive: true });
const kept = readFileSync(SRC + "kept.jsonl", "utf8").split("\n").slice(0, -1).map((l) => JSON.parse(l));
const marks = JSON.parse(readFileSync(SRC + "marks.json", "utf8"));
const rd = RANKED_1V1.rating.minRd;
const out: string[] = [], labels: Record<string, unknown> = {};
const per: Record<number, number> = {};
let n = 0;
for (const k of kept) {
  if (n >= PEOPLE || k.set !== "random") continue;
  const sides = k.games.filter((g: any) => speedOf(g.tc)).slice(0, G).flatMap((g: any, i: number) => {
    const moves = toUci(g.san.split(" "));
    if (!moves || moves.length < 24) return [];
    const [base, inc] = g.tc.split("+").map(Number);
    const a = duelAnchor({ r: g.rating, rd }, null);
    const clock = moves.map((_: string, t: number) => (t >= 2 ? g.clk[t - 2] : base));
    const think = moves.map((_: string, t: number) => Math.max(0, Math.round((clock[t] - g.clk[t] + (t >= 2 ? inc : 0)) * 1000)));
    return [{ key: k.key, group: "clean", split: splitOf(k.key), title: "", g: `${fnv1a(k.key).toString(36)}-${i}`, at: g.at, tc: g.tc, side: g.side, n: i, rating: g.rating, opp: g.opp, score: g.res, then: null, level: a.level, above: a.above, rd, moves, think, clock, ev: null, term: "", set: "R", band: k.band }];
  });
  if (sides.length < 8 || sides.some((s: any) => s.above) || sides[0].rating < 1000) continue;
  if ((per[k.band] ?? 0) >= Math.ceil(PEOPLE / 4)) continue;
  per[k.band] = (per[k.band] ?? 0) + 1;
  n++;
  labels[k.key] = { tos: !!marks[k.key]?.tos, closed: !!marks[k.key]?.closed };
  sides.forEach((s: any, i: number) => out.push(JSON.stringify({ ...s, n: i })));
}
writeFileSync(DIR + "sides.tmp", out.join("\n") + "\n"); renameSync(DIR + "sides.tmp", DIR + "sides.jsonl");
writeFileSync(DIR + "labels.json", JSON.stringify(labels));
console.log(n, "people", out.length, "sides", JSON.stringify(per));
