/**
 * The way into review when a game's first moves may be prepared: the live rules on real players' games (their own, with their first moves
 * prepared, and with an engine's moves planted), beside the same review kept only when the later moves say so on their own (`GUARDS`: the
 * mixture's evidence over the newest games' moves past each game's first 4 or 8 counted moves, or past move 14). The devices' numbers. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 GUARD_SLOT=<i>/<n> npx tsx packages/sim/scripts/anticheat-real/guard-read.ts   (one part, to the cache)
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/guard-read.ts tables <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelMixture, mixtureFit, type DuelMove } from "@chessroyale/anticheat";
import { CACHE, fnv1a } from "./common.ts";
import { gameInput } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { counted, own, plant, PLANTS, PREPS, valued } from "./adding-read.ts";
import { without } from "./release-rule.ts";

const D = FAIRPLAY.duel;
const LATER: Record<string, (ms: DuelMove[]) => DuelMove[]> = {
  "after 4": (ms) => without(ms, 4),
  "after 6": (ms) => without(ms, 6),
  "after 8": (ms) => without(ms, 8),
  "after 12": (ms) => without(ms, 12),
  "past move 14": (ms) => ms.filter((m) => m.ply >= 28),
};
const BARS = [2, 3, 4, 6, 7.2];
/** GUARD_WAYS=1: only the first cut, with the moves as one mixture, and with the hard moments a mixture of their own (as the main check adds them up). */
const WAYS = process.env.GUARD_WAYS === "1";
/** GUARD_EXTRA_ONLY=1: the extra kinds by themselves, on the held-out half. */
const EXTRA_ONLY = process.env.GUARD_EXTRA_ONLY === "1";
const NAME = (WAYS ? "guard-ways" : "guard") + (EXTRA_ONLY ? "-extra" : "");
interface Out {
  /** The first game the live rules review; at each guard, the first game they do and the later moves agree; on the later moves alone. */
  first: Record<string, number | null>;
}
function readAll(p: Person, moves: DuelMove[][]): Out {
  const inputs = p.games.map((g, i) => gameInput(g.side, moves[i]!));
  const review = (gs: typeof inputs) => gs.map((_, k) => duelLevel(gs.slice(0, k + 1), gs[k]!.rating, gs[k]!.at + 1000).level === "review");
  const live = review(inputs);
  const first = (f: (k: number) => boolean) => {
    const k = inputs.findIndex((_, i) => f(i));
    return k < 0 ? null : k;
  };
  const out: Out["first"] = { "live rules": first((k) => live[k]!) };
  for (const [name, later] of WAYS ? [] : Object.entries(LATER)) {
    const cut = moves.map(later);
    const ratios = cut.map((ms, i) => counted(ms).map((m) => valued(m, p.games[i]!.side.level)).map((v) => v.first / v.person[v.outcome]));
    const seconds = cut.map((ms, i) => counted(ms).map((m) => valued(m, p.games[i]!.side.level)).map((v) => v.other / v.person[v.outcome]));
    // (Worked out only where the live rules review: the guard can only take a review away.)
    const kept = new Map<number, number>();
    const says = (k: number) => {
      let most = kept.get(k);
      if (most !== undefined) return most;
      most = 0;
      for (let n = 1; n <= Math.min(D.windowGames, k + 1); n++) most = Math.max(most, ...[ratios, seconds].map((rs) => mixtureFit(rs.slice(k - n + 1, k + 1).flat()).evidence));
      kept.set(k, most);
      return most;
    };
    for (const b of BARS) out[`${name}: ${b}`] = first((k) => live[k]! && says(k) >= b);
  }
  if (WAYS) {
    const vs = moves.map((ms, i) => counted(without(ms, 4)).map((m) => valued(m, p.games[i]!.side.level)));
    const firsts = vs.map((g) => g.map((v) => ({ ratio: v.first / v.person[v.outcome], crit: v.person[2]! >= D.human.critMistake })));
    const seconds = vs.map((g) => g.map((v) => v.other / v.person[v.outcome]));
    const most = (k: number, f: (from: number) => number) => Math.max(...Array.from({ length: Math.min(D.windowGames, k + 1) }, (_, n) => f(k - n)));
    const runs = (k: number) => ({
      one: most(k, (x) => mixtureFit(firsts.slice(x, k + 1).flat().map((v) => v.ratio)).evidence),
      apart: most(k, (x) => duelMixture(firsts.slice(x, k + 1).flat()).evidence),
      second: most(k, (x) => mixtureFit(seconds.slice(x, k + 1).flat()).evidence),
    });
    const at = live.map((y, k) => (y ? runs(k) : null));
    for (const b of [3, 4, 5]) out[`as one: ${b}`] = first((k) => !!at[k] && Math.max(at[k]!.one, at[k]!.second) >= b);
    for (const b of [3, 4, 5, 6]) out[`hard moments apart: ${b}`] = first((k) => !!at[k] && Math.max(at[k]!.apart, at[k]!.second) >= b);
  }
  return { first: out };
}
interface Row {
  kind: string;
  set: string;
  split: 0 | 1;
  inRange: boolean;
  out: Out;
}
async function part(i: number, n: number): Promise<void> {
  // (GUARD_EXTRA: a local module's own kinds, `KINDS`.)
  const extra = process.env.GUARD_EXTRA ? ((await import(process.env.GUARD_EXTRA)) as { KINDS: { name: string; moves: (p: Person, seed: number) => DuelMove[][] }[] }).KINDS : [];
  const rows = load()
    .filter((p) => p.group === "clean" && (fnv1a(p.key + "#guard") >>> 16) % n === i)
    .flatMap((p): Row[] => {
      const seed = fnv1a(p.key) % 1e6;
      const row = (kind: string, moves: DuelMove[][]): Row => ({ kind, set: p.set, split: p.split, inRange: p.rating < 2380, out: readAll(p, moves) });
      if (EXTRA_ONLY) return p.set === "R" && p.split === 1 ? extra.map((k, j) => row(k.name, k.moves(p, seed + 6007 * (j + 1)))) : [];
      return [row("honest", own(p)), ...(p.set === "R" ? [...[...PREPS, ...PLANTS].map((k, j) => row(k.name, plant(p, k, seed + 7919 * j))), ...extra.map((k, j) => row(k.name, k.moves(p, seed + 6007 * (j + 1))))] : [])];
    });
  writeFileSync(CACHE + `${NAME}-${i}of${n}.json`, JSON.stringify(rows));
  console.log(`part ${i}: ${rows.length} rows`);
}
function tables(n: number): void {
  const half = process.env.GUARD_HALF;
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `${NAME}-${i}of${n}.json`, "utf8")) as Row[]).flat().filter((r) => half === undefined || r.split === Number(half));
  for (const inRange of [true, false]) {
    const here = rows.filter((r) => r.inRange === inRange);
    if (!here.length) continue;
    const kinds = [...new Set(here.map((r) => `${r.kind}${r.kind === "honest" ? ` ${r.set}` : ""}`))];
    const of = (k: string) => here.filter((r) => `${r.kind}${r.kind === "honest" ? ` ${r.set}` : ""}` === k);
    console.log(`\n${inRange ? "Within" : "Past"} Maia's range: reviewed within 5 / 10 / 20 games, %\n| who | ${Object.keys(here[0]!.out.first).join(" | ")} |\n|---|${Object.keys(here[0]!.out.first).map(() => "---|").join("")}`);
    for (const k of kinds) {
      const rs = of(k);
      console.log(`| ${k} (${rs.length}) | ${Object.keys(here[0]!.out.first).map((x) => [5, 10, 20].map((g) => Math.round((100 * rs.filter((r) => r.out.first[x] !== null && r.out.first[x]! < g).length) / rs.length)).join("/")).join(" | ")} |`);
    }
  }
}
if (process.argv[1]?.endsWith("guard-read.ts")) {
  if (process.argv[2] === "tables") tables(Number(process.argv[3] ?? 4));
  else await part(...((process.env.GUARD_SLOT ?? "0/1").split("/").map(Number) as [number, number]));
}
