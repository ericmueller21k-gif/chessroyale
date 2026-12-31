/**
 * The way into review when a game's first moves may be prepared: the live rules on real players' games (their own, with their first moves
 * prepared, and with an engine's moves planted), beside the same review kept only when the later moves say so on their own (`GUARDS`: the
 * mixture's evidence over the newest games' moves past each game's first 4 or 8 counted moves, or past move 14), and beside the live rules
 * reading only those later moves. The devices' numbers. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 GUARD_SLOT=<i>/<n> npx tsx packages/sim/scripts/anticheat-real/guard-read.ts   (one part, to the cache)
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/guard-read.ts tables <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, mixtureFit, type DuelMove } from "@chessroyale/anticheat";
import { CACHE, fnv1a } from "./common.ts";
import { gameInput } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { counted, own, plant, PLANTS, PREPS, valued } from "./adding-read.ts";
import { without } from "./release-rule.ts";

const D = FAIRPLAY.duel;
/**
 * A game's moves without the run it opens on, up to `most` counted moves: preparation starts with the first move past theory, so a run of
 * strong moves that starts after moves of the player's own stays. The run ends where its evidence is highest.
 */
const pastRun = (most: number) => (ms: DuelMove[], level: number): DuelMove[] => {
  let [sum, top, end] = [0, 0, 0];
  counted(ms).slice(0, most).forEach((m, i) => {
    const v = valued(m, level);
    if ((sum += Math.log(v.first / v.person[v.outcome])) > top) [top, end] = [sum, i + 1];
  });
  return without(ms, end);
};
const LATER: Record<string, (ms: DuelMove[], level: number) => DuelMove[]> = {
  "past an opening run of 8": pastRun(8),
  "past an opening run of 12": pastRun(12),
  "after 8": (ms) => without(ms, 8),
  "after 12": (ms) => without(ms, 12),
  "past move 14": (ms) => ms.filter((m) => m.ply >= 28),
};
const BARS = [2, 3, 4, 6, 7.2];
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
  for (const [name, later] of Object.entries(LATER)) {
    const cut = moves.map((ms, i) => later(ms, p.games[i]!.side.level));
    const ratios = cut.map((ms, i) => counted(ms).map((m) => valued(m, p.games[i]!.side.level)).map((v) => v.first / v.person[v.outcome]));
    const seconds = cut.map((ms, i) => counted(ms).map((m) => valued(m, p.games[i]!.side.level)).map((v) => v.other / v.person[v.outcome]));
    const says = inputs.map((_, k) => {
      let most = 0;
      for (let n = 1; n <= Math.min(D.windowGames, k + 1); n++) most = Math.max(most, ...[ratios, seconds].map((rs) => mixtureFit(rs.slice(k - n + 1, k + 1).flat()).evidence));
      return most;
    });
    for (const b of BARS) out[`${name}: ${b}`] = first((k) => live[k]! && says[k]! >= b);
    const alone = review(inputs.map((g, i) => ({ ...g, moves: cut[i]! })));
    out[`${name} alone`] = first((k) => alone[k]!);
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
      return [row("honest", own(p)), ...(p.set === "R" ? [...[...PREPS, ...PLANTS].map((k, j) => row(k.name, plant(p, k, seed + 7919 * j))), ...extra.map((k, j) => row(k.name, k.moves(p, seed + 6007 * (j + 1))))] : [])];
    });
  writeFileSync(CACHE + `guard-${i}of${n}.json`, JSON.stringify(rows));
  console.log(`part ${i}: ${rows.length} rows`);
}
function tables(n: number): void {
  const half = process.env.GUARD_HALF;
  const rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `guard-${i}of${n}.json`, "utf8")) as Row[]).flat().filter((r) => half === undefined || r.split === Number(half));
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
