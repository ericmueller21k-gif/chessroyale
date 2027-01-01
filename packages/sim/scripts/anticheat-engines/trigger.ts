/**
 * Eric's two-step rule (Jan 1), measured. The trigger: in one game, some RUN of a player's own moves in a row after the opening with 80 or
 * 90% of them our judge's first choice, or among its top 3. Once it fires, every later move counts, in won and lost positions too, for
 * the rest of that game and all of the next. Pooled: the share of engine moves among the trigger's own run and every later move is over
 * the bar (or the trigger fires again in the next game). Before it fires, won positions count too (`won`, the rule); beside it, moves as
 * today (`today`) and with only moves and recaptures (`easy`). The bar is the lowest that pools no honest pair of MIN_LATER moves or more. Honest people as they played, every pair of games in a row; each engine on every move, games 1 and 2.
 *
 *   ANTICHEAT_MONTH=2026-09 IDEAS_SET=run npx tsx packages/sim/scripts/anticheat-engines/trigger.ts
 */
import { readFileSync, readdirSync } from "node:fs";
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
type Plies<P> = { key: string; g: string; plies: P[] };
const idOf = (x: { key: string; g: string }) => x.key + ":" + x.g;
const judged = new Map(rows<Plies<Judged & { other?: string[] }>>(/^judged-\d+\.jsonl$/).map((x) => [idOf(x), x.plies]));
const asked = new Map(rows<Asked>(/^engines-\d+\.jsonl$/).map((x) => [idOf(x), x]));
const extra = new Map<string, Map<number, WonPly>>();
const has = { won: new Set<string>(), lost: new Set<string>() };
for (const [re, lost] of [[/^won-\d+\.jsonl$/, false], [/^lost-\d+\.jsonl$/, true], [/^own-\d+\.jsonl$/, null]] as [RegExp, boolean | null][])
  for (const x of rows<Plies<WonPly>>(re)) {
    const m = extra.get(idOf(x)) ?? new Map<number, WonPly>();
    for (const p of x.plies) m.set(p.ply, p);
    extra.set(idOf(x), m);
    if (lost !== true) has.won.add(idOf(x));
    if (lost !== false) has.lost.add(idOf(x));
  }
const labels = JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, { tos: boolean; closed: boolean } | undefined>;
const numbers = JSON.parse(readFileSync(DIR + "numbers.json", "utf8")) as string[];
const sides = rows<Side & { set: string }>(/^sides\.jsonl$/).filter((s) => s.split === 1 && !s.above && labels[s.key] && !labels[s.key]!.tos && !labels[s.key]!.closed && judged.has(idOf(s)) && asked.has(idOf(s)));

const FULL = "Stockfish 19, full network";
const WHO = ["our judge's own", FULL, ...ENGINES.filter((e) => !e.every).map((e) => e.name)];
type Why = "counted" | WonPly["why"];
/** One move: where it stands among our judge's choices (0: its first). */
interface M { why: Why; rank: number }

function movesOf(s: Side, who: string | null): M[] {
  const id = idOf(s);
  const out: M[] = [];
  for (const j of judged.get(id)!) {
    const x = extra.get(id)?.get(j.ply);
    const real = duelMove(s, j);
    const skip = real ? duelSkip(real) : null;
    if (real && skip === null) {
      const order = [...j.scores!].sort((p, q) => q[1] - p[1]).map((y) => y[0]);
      const move = who === null ? s.moves[j.ply]! : who === WHO[0] ? order[0]! : who === FULL ? j.other![0]! : asked.get(id)!.at[j.ply]![who]![0]!;
      const at = order.indexOf(move);
      out.push({ why: "counted", rank: at < 0 ? 99 : at });
    } else if (x && x.legal > 1) {
      const move = who === null ? x.played : who === WHO[0] ? x.scores[0]![0] : x.at[who]!;
      out.push({ why: x.why === "open" ? "won" : x.why, rank: x.scores.findIndex((y) => y[0] === move) });
    }
  }
  return out;
}
const BEFORE: Record<string, Set<Why>> = { today: new Set<Why>(["counted"]), easy: new Set<Why>(["counted", "only", "recapture"]), won: new Set<Why>(["counted", "only", "recapture", "won"]) };
const NEED: [run: number, of: number, label: string][] = [8, 10, 12].flatMap((n) => [0.8, 0.9].map((q): [number, number, string] => [n, Math.ceil(n * q - 1e-9), `${Math.ceil(n * q - 1e-9)} of ${n}`]));
/** The first run that fires it, by the game's moves: where it begins, and the move after it; or null. */
function fires(g: M[], before: Set<Why>, run: number, of: number, top: number): [from: number, after: number] | null {
  const at = g.flatMap((m, i) => (before.has(m.why) ? [i] : []));
  for (let k = run; k <= at.length; k++) if (at.slice(k - run, k).filter((i) => g[i]!.rank < top).length >= of) return [at[k - run]!, at[k - 1]! + 1];
  return null;
}
const people = new Map<string, (Side & { set: string })[]>();
for (const s of sides.sort((a, b) => a.n - b.n)) if (s.n === (people.get(s.key)?.length ?? 0)) people.set(s.key, [...(people.get(s.key) ?? []), s]);
const ALL = [...people].filter(([, v]) => v.length >= 2 && v.length);
const pc = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(a / b < 0.1 ? 1 : 0)}%` : "-");
const MIN_LATER = Number(process.env.MIN_LATER ?? 20);
const cache = new Map<string, M[]>();
const get = (s: Side, who: string | null) => {
  const k = `${idOf(s)}|${who}`;
  if (!cache.has(k)) cache.set(k, movesOf(s, who));
  return cache.get(k)!;
};
for (const [name, before] of Object.entries(BEFORE)) {
  const ready = (s: Side) => name === "today" || has.won.has(idOf(s));
  const full = (s: Side) => has.won.has(idOf(s)) && has.lost.has(idOf(s));
  const first = ALL.filter(([, v]) => ready(v[0]!));
  const every = ALL.flatMap(([key, v]) => v.filter(ready).map((s) => ({ key, s })));
  if (!first.length) continue;
  const enough = (n: number) => pc(every.filter((x) => get(x.s, null).filter((m) => before.has(m.why)).length >= n).length, every.length);
  console.log(`\n## Before the trigger, counting: ${name}\n\n${first.length} people; ${every.length} honest games. Games long enough for a run of 8 / 10 / 12: ${enough(8)} / ${enough(10)} / ${enough(12)}\n`);
  console.log(`| Engine move | Run | ${WHO.join(" | ")} | Honest, game 1 | Honest, any game | Honest people with one |\n|---|---|${WHO.map(() => "---|").join("")}---|---|---|`);
  for (const top of [1, 3])
    for (const [run, of, label] of NEED) {
      const hit = (s: Side, who: string | null) => fires(get(s, who), before, run, of, top) !== null;
      const h = every.filter((x) => hit(x.s, null));
      console.log(`| ${top === 1 ? "first choice" : "top 3"} | ${label} | ${WHO.map((w) => { const v = w === WHO[0] || ready(first[0]![1][0]!) ? first : []; return pc(v.filter(([, g]) => hit(g[0]!, w)).length, v.length); }).join(" | ")} | ${pc(first.filter(([, g]) => hit(g[0]!, null)).length, first.length)} | ${pc(h.length, every.length)} | ${new Set(h.map((x) => x.key)).size} |`);
    }
  // What the second step costs: the games it reads in full for honest people (the one it fires in and the next), and their moves today's
  // reading doesn't judge (won and lost ones after the trigger).
  console.log(`\nServer looks for honest people, per 1,000 games:\n\n| Engine move | Run | Triggers | Games read in full | Extra positions |\n|---|---|---|---|---|`);
  for (const top of [1, 3])
    for (const [run, of, label] of NEED) {
      let [n, fired, read, moves] = [0, 0, 0, 0];
      for (const [, v] of ALL) {
        const ok = v.filter((s) => full(s));
        let open = false;
        for (const s of ok) {
          const g = get(s, null);
          const f = fires(g, before, run, of, top);
          n++;
          if (f) fired++;
          if (f || open) read++;
          moves += (open ? g : f ? g.slice(f[1]) : []).filter((m) => m.why !== "counted").length;
          open = !!f;
        }
      }
      if (n) console.log(`| ${top === 1 ? "first choice" : "top 3"} | ${label} | ${Math.round((1000 * fired) / n)} | ${Math.round((1000 * read) / n)} | ${Math.round((1000 * moves) / n)} |`);
    }
  const pairsOf = (v: (Side & { set: string })[]) => v.slice(1).flatMap((b, i) => (full(v[i]!) && full(b) ? [[v[i]!, b] as const] : []));
  const one = ALL.filter(([, v]) => pairsOf(v.slice(0, 2)).length);
  const honest = ALL.flatMap(([key, v]) => pairsOf(v).map(([a, b]) => ({ key, a, b })));
  if (!one.length) continue;
  console.log(`\nPooled after game 2: ${one.length} people with each engine, ${honest.length} honest pairs of games in a row (${new Set(honest.map((x) => x.key)).size} people). The trigger's moves and the later ones need ${MIN_LATER}.\n`);
  console.log(`| Engine move | Run | Honest pairs past the trigger | Bar | ${WHO.join(" | ")} | Fires in both games: honest pairs (people) | ${WHO.join(" | ")} |\n|---|---|---|---|${WHO.map(() => "---|").join("")}---|${WHO.map(() => "---|").join("")}`);
  const near: string[] = [];
  for (const top of [1, 3])
    for (const [run, of, label] of NEED) {
      const later = (a: Side, b: Side, who: string | null): [hit: number, n: number] | null => {
        const ga = get(a, who);
        const at = fires(ga, before, run, of, top);
        if (at === null) return null;
        const own = ga.slice(at[0], at[1]).filter((m) => before.has(m.why));
        const v = [...own, ...ga.slice(at[1]), ...get(b, who)];
        return [v.filter((m) => m.rank < top).length, v.length];
      };
      const share = (x: [number, number] | null) => (x && x[1] >= MIN_LATER ? x[0] / x[1] : -1);
      const got = honest.map((x) => ({ ...x, l: later(x.a, x.b, null) })).filter((x) => x.l);
      const bar = Math.max(0, ...got.map((x) => share(x.l)));
      const both = (a: Side, b: Side, who: string | null) => fires(get(a, who), before, run, of, top) !== null && fires(get(b, who), before, run, of, top) !== null;
      const hb = honest.filter((x) => both(x.a, x.b, null));
      console.log(`| ${top === 1 ? "first choice" : "top 3"} | ${label} | ${got.length} | over ${pc(bar, 1)} | ${WHO.map((w) => pc(one.filter(([, v]) => share(later(v[0]!, v[1]!, w)) > bar).length, one.length)).join(" | ")} | ${hb.length} (${new Set(hb.map((x) => x.key)).size}) | ${WHO.map((w) => pc(one.filter(([, v]) => both(v[0]!, v[1]!, w)).length, one.length)).join(" | ")} |`);
      if (run === 10) {
        const seen = new Set<string>();
        for (const x of got.sort((p, q) => share(q.l) - share(p.l)).filter((y) => !seen.has(y.key) && seen.add(y.key)).slice(0, 5))
          near.push(`| ${top === 1 ? "first choice" : "top 3"}, ${label} | ${numbers.indexOf(x.key)}${x.a.set === "I" ? " (improving)" : ""} | ${x.a.level} | ${x.a.n + 1} and ${x.b.n + 1} | ${x.l![0]} of ${x.l![1]} | ${pc(x.l![0], x.l![1])} |`);
      }
    }
  console.log(`\nClosest honest people (their highest pair):\n\n| Trigger | Person | Read at | Games | Engine moves | Share |\n|---|---|---|---|---|---|\n${near.join("\n")}`);
}
