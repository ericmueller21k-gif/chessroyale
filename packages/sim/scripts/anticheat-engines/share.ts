/**
 * The many engines' games for other lanes' readings, with a random number in place of each player: no names, game ids, dates or marks.
 * One line a side: the game's moves and times, our judge's plies (judge.ts Judged, `other` the full network's best three), each engine's
 * moves on the counted ones (`at`, best first; `more` the judge's score of those outside its top 8). `won`: in another file, by the same
 * numbers, won.ts's plies, the positions dropped as won (`lost`: as lost; `own`: both in the later games, our judge and Maia alone). Held-out players only, nobody marked or closed.
 *
 *   ANTICHEAT_MONTH=2026-09 IDEAS_SET=run npx tsx packages/sim/scripts/anticheat-engines/share.ts games|won|own|lost <out.jsonl.gz>
 */
import { randomInt } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { DIR } from "../anticheat-ideas/data.ts";
import type { Judged, Side } from "../anticheat-real/judge.ts";
import type { Asked } from "./engines.ts";
import type { WonPly } from "./won.ts";

const rows = <T>(re: RegExp): T[] => readdirSync(DIR).filter((f) => re.test(f)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T));
const byId = <T extends { key: string; g: string }>(v: T[]) => new Map(v.map((x) => [x.key + ":" + x.g, x]));
const judged = byId(rows<{ key: string; g: string; plies: Judged[] }>(/^judged-\d+\.jsonl$/));
const asked = byId(rows<Asked>(/^engines-\d+\.jsonl$/));
const won = byId(rows<{ key: string; g: string; plies: WonPly[] }>(new RegExp(`^${process.argv[2]}-\\d+\\.jsonl$`)));
// (A later game with every engine's moves is in `won`: `own` leaves it out.)
if (process.argv[2] === "own") for (const x of rows<{ key: string; g: string }>(/^won-\d+\.jsonl$/)) won.delete(x.key + ":" + x.g);
const labels = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, { tos: boolean; closed: boolean } | undefined>;
const sides = rows<Side & { set: string }>(/^sides\.jsonl$/).filter((s) => s.split === 1 && !s.above && labels[s.key] && !labels[s.key]!.tos && !labels[s.key]!.closed);
// (Who has which number stays in the cache, so both files agree.)
const file = DIR + "numbers.json";
if (!existsSync(file)) {
  const keys = [...new Set(sides.map((s) => s.key))];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [keys[i], keys[j]] = [keys[j]!, keys[i]!];
  }
  writeFileSync(file, JSON.stringify(keys));
}
const keys = JSON.parse(readFileSync(file, "utf8")) as string[];
const [mode, to] = process.argv.slice(2);
if (!["games", "won", "own", "lost"].includes(mode!)) throw new Error("games | won | own | lost");
const lines: string[] = [];
for (const [p, key] of keys.entries())
  for (const s of sides.filter((x) => x.key === key).sort((a, b) => a.n - b.n)) {
    const id = s.key + ":" + s.g;
    const j = judged.get(id);
    const a = asked.get(id);
    if (!j || !a) break;
    if (mode !== "games") {
      // (`own` has no engine's move: our judge's first stands in `at`, so two-games.ts has its best move in every position.)
      if (won.has(id)) lines.push(JSON.stringify({ p, n: s.n, plies: won.get(id)!.plies.map((x) => (mode === "own" ? { ...x, at: { first: x.scores[0]![0] } } : x)) }));
      continue;
    }
    const plies = j.plies.map((x) => ({ ...x, ...(a.at[x.ply] ? { at: a.at[x.ply] } : {}), ...(a.more[x.ply] ? { more: a.more[x.ply] } : {}) }));
    lines.push(JSON.stringify({ p, set: s.set, n: s.n, side: s.side, tc: s.tc, rating: s.rating, opp: s.opp, score: s.score, level: s.level, rd: s.rd, moves: s.moves, think: s.think, clock: s.clock, plies }));
  }
writeFileSync(to!, gzipSync(lines.join("\n") + "\n", { level: 9 }));
console.log(`${keys.length} players, ${lines.length} sides`);
