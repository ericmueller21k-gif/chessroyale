/**
 * The blunt rule (the director, Jan 1): over two games in a row, the share of a player's own moves after the opening, won positions
 * included, that are our judge's first choice, or lose almost nothing. Real held-out players as they played, every pair of games in a
 * row, and the same players with each engine on every move. Lost positions and moves with one legal reply aren't counted.
 * A move's loss is in points (expected score) in an open position and in centipawns in a won one, where the expected score is flat.
 * The bar is the lowest that catches no honest pair of MIN or more moves; `other half`: the bar set on half the people, counted on the rest.
 *
 *   ANTICHEAT_MONTH=2026-09 IDEAS_SET=run npx tsx packages/sim/scripts/anticheat-engines/blunt.ts
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { duelSkip } from "@chessroyale/anticheat";
import { DIR } from "../anticheat-ideas/data.ts";
import { duelMove } from "../anticheat-real/analyze.ts";
import type { Judged, Side } from "../anticheat-real/judge.ts";
import { ENGINES, type Asked } from "./engines.ts";
import type { WonPly } from "./won.ts";

const rows = <T>(re: RegExp): T[] => readdirSync(DIR).filter((f) => re.test(f)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter(Boolean).flatMap((l) => {
  try {
    return [JSON.parse(l) as T];
  } catch {
    return [];
  }
}));
const byId = <T extends { key: string; g: string }>(v: T[]) => new Map(v.map((x) => [x.key + ":" + x.g, x]));
type J = Judged & { other?: string[] };
const judged = byId(rows<{ key: string; g: string; plies: J[] }>(/^judged-\d+\.jsonl$/));
const asked = byId(rows<Asked>(/^engines-\d+\.jsonl$/));
const won = byId(rows<{ key: string; g: string; plies: WonPly[] }>(/^(won|own)-\d+\.jsonl$/));
const labels = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, { tos: boolean; closed: boolean } | undefined>;
const numbers = existsSync(DIR + "numbers.json") ? (JSON.parse(readFileSync(DIR + "numbers.json", "utf8")) as string[]) : [];
const sides = rows<Side & { set: string }>(/^sides\.jsonl$/).filter((s) => s.split === 1 && !s.above && labels[s.key] && !labels[s.key]!.tos && !labels[s.key]!.closed);

const FULL = "Stockfish 19, full network";
const WHO = ["our judge's own", FULL, ...ENGINES.filter((e) => !e.every).map((e) => e.name)];
/** Counted moves, those our judge's first choice, and those within each limit. */
const LIMITS: [string, number, number][] = [["within 0.5 points / 10 centipawns", 0.5, 10], ["within 1 point / 20 centipawns", 1, 20], ["within 2 points / 40 centipawns", 2, 40]];
const HOW = ["our judge's first choice", ...LIMITS.map((x) => x[0])];
type Count = [n: number, ...hits: number[]];
const none = (): Count => [0, ...HOW.map(() => 0)] as Count;
const add = (a: Count, b: Count): Count => a.map((x, i) => x + b[i]!) as Count;

let unscored = 0;
/** A game's moves as played (`who` null) or an engine's, one at a time: first choice, points lost, centipawns lost (won positions). */
function game(id: string, who: string | null, skipEasy: boolean): Count {
  const w = new Map((won.get(id)?.plies ?? []).map((x) => [x.ply, x]));
  const s = byKey.get(id)!;
  const c = none();
  const put = (best: string, move: string, points: number, cents: number | null) => {
    c[0]++;
    if (move === best) c[1]!++;
    LIMITS.forEach(([, p, k], i) => ((cents === null ? points <= p : cents <= k) ? c[i + 2]!++ : 0));
  };
  for (const j of judged.get(id)!.plies) {
    const x = w.get(j.ply);
    if (x) {
      if (x.legal <= 1 || x.why === "lost" || (skipEasy && (x.why === "only" || x.why === "recapture"))) continue;
      const top = x.scores[0]!;
      const move = who === null ? x.played : who === WHO[0] ? top[0] : x.at[who]!;
      const it = x.scores.find((y) => y[0] === move)!;
      // (A mate counts as a won position's best: shorter or longer, nothing lost.)
      const cents = x.why !== "won" ? null : it[3] !== null && it[3] > 0 ? 0 : top[3] !== null && top[3] > 0 ? ((it[2] ?? -1e4) >= 1000 ? 0 : 1e4) : (top[2] ?? 0) - (it[2] ?? -1e4);
      put(top[0], move, Math.max(0, (top[1] - it[1]) * 100), cents);
      continue;
    }
    const real = duelMove(s, j);
    if (!real || duelSkip(real) !== null) continue;
    const a = asked.get(id)!;
    const scores = [...j.scores!].sort((p, q) => q[1] - p[1]);
    const top = scores[0]!;
    const move = who === null ? s.moves[j.ply]! : who === WHO[0] ? top[0] : who === FULL ? j.other?.[0] : a.at[j.ply]?.[who]?.[0];
    const it = move && [...scores, ...(a.more[j.ply] ?? [])].find((y) => y[0] === move);
    if (!it) {
      // (The full network's move outside our judge's top 8 was never scored: a miss in every column.)
      if (who !== FULL) throw new Error(`no score for a move at ply ${j.ply}`);
      c[0]++;
      unscored++;
      continue;
    }
    put(top[0], move, Math.max(0, (top[1] - it[1]) * 100), null);
  }
  return c;
}
const byKey = new Map(sides.map((s) => [s.key + ":" + s.g, s]));
const games = new Map<string, string[]>();
for (const s of sides.sort((a, b) => a.n - b.n)) {
  const id = s.key + ":" + s.g;
  // (Only games in a row: a game not scored yet ends the player's list.)
  const have = games.get(s.key) ?? [];
  if (judged.has(id) && asked.has(id) && won.has(id) && s.n === have.length) games.set(s.key, [...have, id]);
}
const people = [...games].filter(([, g]) => g.length >= 2).sort((a, b) => numbers.indexOf(a[0]) - numbers.indexOf(b[0]));
interface Pair { p: number; n: number; level: number; c: Count; improver: boolean; each: [Count, Count] }
const pairs = (who: string | null, easy: boolean): Pair[] => people.flatMap(([key, ids]) => {
  const use = who === null ? ids : ids.filter((id) => won.get(id)!.plies.every((x) => x.at[FULL])).slice(0, 2);
  const c = use.map((id) => game(id, who, easy));
  return c.slice(1).map((y, i) => ({ p: numbers.indexOf(key), n: i + 1, level: byKey.get(use[i]!)!.level, improver: byKey.get(use[i]!)!.set === "I", c: add(c[i]!, y), each: [c[i]!, y] }));
});
const pc = (x: number) => `${(100 * x).toFixed(0)}%`;
for (const easy of [false, true]) {
  const honest = pairs(null, easy);
  const users = WHO.map((w) => pairs(w, easy));
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
  console.log(`\n## ${easy ? "Without only moves and recaptures" : "Only moves and recaptures counted too"}`);
  console.log(`${people.length} people, ${honest.length} honest pairs of games in a row, ${med(honest.map((x) => x.c[0]))} moves a pair in the middle; ${users[0]!.length} pairs an engine`);
  console.log(`\n| | ${HOW.join(" | ")} |\n|---|${HOW.map(() => "---|").join("")}`);
  for (const [name, v] of [["Honest", honest], ...WHO.map((w, i) => [w, users[i]!])] as [string, Pair[]][])
    console.log(`| ${name}: share of all moves | ${HOW.map((_, h) => pc(v.reduce((t, x) => t + x.c[h + 1]!, 0) / Math.max(1, v.reduce((t, x) => t + x.c[0], 0)))).join(" | ")} |`);
  console.log(`\n| Counted as | Moves needed | Bar (lowest with no honest pair) | ${WHO.join(" | ")} | Honest pairs over the other half's bar |\n|---|---|---|${WHO.map(() => "---|").join("")}---|`);
  for (const [h, how] of HOW.entries())
    for (const min of [10, 15, 20, 30]) {
      const share = (x: Pair) => (x.c[0] >= min ? x.c[h + 1]! / x.c[0] : -1);
      const most = (v: Pair[]) => Math.max(-1, ...v.map(share));
      const bar = most(honest);
      const half = (k: number) => (x: Pair) => x.p % 2 === k;
      const over = [0, 1].map((k) => honest.filter(half(k)).filter((x) => share(x) > most(honest.filter(half(1 - k))))).flat();
      console.log(`| ${how} | ${min} | over ${pc(bar)} | ${users.map((v) => pc(v.filter((x) => share(x) > bar).length / Math.max(1, v.length))).join(" | ")} | ${over.length} of ${honest.filter((x) => x.c[0] >= min).length} (${new Set(over.map((x) => x.p)).size} people) |`);
    }
  for (const [h, how] of HOW.entries()) {
    const seen = new Set<number>();
    const top = honest.filter((x) => x.c[0] >= 15).sort((a, b) => b.c[h + 1]! / b.c[0] - a.c[h + 1]! / a.c[0]).filter((x) => !seen.has(x.p) && seen.add(x.p)).slice(0, 8);
    console.log(`\nClosest honest people, ${how}, 15 moves or more (one line a person, their highest pair):\n\n| Person | Read at | Games | Of moves | Share | Each game |\n|---|---|---|---|---|---|`);
    for (const x of top) console.log(`| ${x.p}${x.improver ? " (improving)" : ""} | ${x.level} | ${x.n} and ${x.n + 1} | ${x.c[h + 1]} of ${x.c[0]} | ${pc(x.c[h + 1]! / x.c[0])} | ${x.each.map((y) => `${y[h + 1]} of ${y[0]}`).join(", ")} |`);
  }
}
console.log(`\nthe full network's moves never scored: ${unscored}`);
