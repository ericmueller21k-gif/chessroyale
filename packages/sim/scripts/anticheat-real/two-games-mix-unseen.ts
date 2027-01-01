/**
 * The second reading (settings `duel.odds.mix`, for people who mix in the engine's 2nd and 3rd choices), read once on 300 real people nothing
 * here was set on, 12 games each, on this commit's frozen numbers. Nothing is fitted here. Nobody has tuned or set a 1 v 1 number on them;
 * the exam's helper ran the live rules over them for its own marks and shared nothing. 246 more of the same draw stay unopened.
 *   npx tsx packages/sim/scripts/anticheat-real/two-games-mix-unseen.ts <people.sealed> <folder of fill files> <key.pem>
 * What counts, written down before the file was opened (Jan 1, 2027):
 *   1. People the second reading pools within their 12 games, as the live rule would (their results, every run of 2, 4 or 6 in a row): none,
 *      or it doesn't ship on its own and the director hears whom it was and by how much (no name, no number set again on these people).
 *   2. Its risk carried on to 100 games the same way as on the people it was set on (each length's top 1 in 100, no lift): at most 2 in
 *      1,000 by it alone. It was 1.0 there.
 *   3. Told beside them, deciding nothing: the first reading's own catches, the games noticed by each, and each tag by itself.
 * Every game is read at the level our game reads that side at; a game past Maia's range is passed over, as live. An anchored side is read at
 * that level and not at the top of their rating, which is stricter on them than live.
 */
import { readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, duelOdds, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { ALONE, kept, tail, type Score } from "./two-games-raw.ts";
import { unseal } from "./seal.ts";

const [file, fills, key] = process.argv.slice(2);
if (!file || !fills || !key) throw new Error("two-games-mix-unseen.ts <people.sealed> <folder of fill files> <key.pem>");
type Ply = { ply: number; decided?: boolean; lost?: boolean; m?: { move: string; legal: number }; scores?: Score[]; maia?: [string, number][][] };
type Line = { p: number; n: number; rating: number; opp: number; score: number; rd: number; level: number; above: boolean; lv: number[]; tags?: string[]; error?: string; plies: Ply[] };
type Fill = { p: number; n: number; plies: (Omit<Ply, "maia"> & { maia?: [string, number][] })[] };
const open = <T>(f: string) => unseal(f, key).flatMap((l) => l.split("\n")).filter(Boolean).map((l) => JSON.parse(l) as T);
const lines = open<Line>(file).filter((x) => !x.error);
const filled = new Map(readdirSync(fills).filter((f) => f.endsWith(".sealed")).flatMap((f) => open<Fill>(`${fills}/${f}`)).map((x) => [`${x.p}|${x.n}`, new Map(x.plies.map((y) => [y.ply, y]))]));

const o = FAIRPLAY.duel.odds;
const MIX = { ...ALONE, odds: { ...o, fit: o.mix.fit, bars: o.mix.bars.map((b) => b ?? 999), notice: { ...o.notice, bar: o.mix.notice }, mix: ALONE.odds.mix } } as unknown as DuelSettings;
let missing = 0;
function gameOf(g: Line): DuelGameInput {
  const more = filled.get(`${g.p}|${g.n}`);
  const moves = g.plies.flatMap((x): DuelMove[] => {
    const y = more?.get(x.ply);
    if (y?.lost) return [];
    const [m, scores, maia] = [y?.m ?? x.m, y?.scores ?? x.scores, y?.maia ?? x.maia?.[g.lv.indexOf(g.level)]];
    // (Nothing for a counted or a won move would hide it from the rule: counted, and said. A lost one isn't read.)
    if (!m || !scores?.length || !maia?.length) {
      if (!scores || Math.max(...scores.map((s) => s[1])) > FAIRPLAY.signals.decided) missing++;
      return [];
    }
    const r = kept(x.ply, m.move, scores, maia, m.legal);
    return r ? [r] : [];
  });
  return { id: `${g.p}|${g.n}`, at: g.n + 1, moves, source: "devices", score: g.score, rating: g.rating, opp: g.opp, rd: g.rd, level: g.level, above: g.above };
}
const people = new Map<number, { tags: string[]; rating: number; games: DuelGameInput[] }>();
for (const g of lines.sort((a, b) => a.p - b.p || a.n - b.n)) (people.get(g.p) ?? people.set(g.p, { tags: g.tags ?? [], rating: g.rating, games: [] }).get(g.p)!).games.push(gameOf(g));
/** Anchoring and the results aside: each game's sums by one reading. */
const plain = (g: DuelGameInput): DuelGameInput => ({ ...g, rating: null, opp: null, score: null, level: 1500 });
const live = (g: DuelGameInput): DuelGameInput => ({ ...g, rating: 1500 + g.rating! - g.opp!, opp: 1500, rd: 60, level: 1620 });
const read = [...people].map(([p, x]) => {
  const by = [ALONE, MIX].map((d) => {
    const at = (games: DuelGameInput[]) => { for (let n = 2; n <= games.length; n++) { const r = duelOdds(games.slice(0, n).reverse(), [], d); if (r.cross) return { n, run: r.run! }; } return null; };
    return { lift: at(x.games.map(live)), none: at(x.games.map(plain)), odds: x.games.flatMap((g) => duelGameOdds(plain(g), d) ?? []), noticed: x.games.filter((g) => duelOdds([plain(g)], [], d).noticed).length };
  });
  return { p, ...x, by };
});
console.log(`${people.size} people, ${lines.length} games (${lines.filter((g) => g.above).length} past Maia's range, passed over); ${missing} moves with nothing to read them by`);
const bars = (r: number) => (r ? o.mix.bars : o.bars);
const risk = (set: typeof read, r: number) => [2, 3, 4, 5, 6].map((n, i) => {
  const bar = bars(r)[i];
  const v = set.flatMap((x) => x.by[r]!.odds.slice(n - 1).map((_, k) => x.by[r]!.odds.slice(k, k + n).reduce((t, y) => t + y.evidence, 0)));
  return bar === null || bar === undefined ? null : { top: Math.max(...v), per: 1000 * (1 - (1 - tail(v).past(bar)) ** 99) };
});
console.log(`\n| People | Count | Games read | First: pooled (no lift) | Second: pooled (no lift) | Highest pair, first / second (bars ${o.bars[0]} / ${o.mix.bars[0]}) | Games noticed, first / second | First, per 1,000 over 100 games | Second |\n|---|---|---|---|---|---|---|---|---|`);
const BANDS: [string, (x: (typeof read)[number]) => boolean][] = [["all", () => true], ...[...new Set(read.flatMap((x) => x.tags))].map((t): [string, (x: (typeof read)[number]) => boolean] => [t, (x) => x.tags.includes(t)]), ["no tag", (x) => !x.tags.length]];
for (const [name, is] of BANDS) {
  const set = read.filter(is);
  const [a, b] = [risk(set, 0), risk(set, 1)];
  const games = set.reduce((t, x) => t + x.games.length, 0);
  const n = (r: number, k: "lift" | "none") => set.filter((x) => x.by[r]![k]).length;
  const pc = (r: number) => `${((100 * set.reduce((t, x) => t + x.by[r]!.noticed, 0)) / games).toFixed(2)}%`;
  const per = (v: typeof a) => (set.length < 30 ? "–" : v.reduce((t, x) => t + (x?.per ?? 0), 0).toFixed(1));
  console.log(`| ${name} | ${set.length} | ${set.reduce((t, x) => t + x.by[0]!.odds.length, 0)} of ${games} | ${n(0, "lift")} (${n(0, "none")}) | ${n(1, "lift")} (${n(1, "none")}) | ${a[0]!.top.toFixed(1)} / ${b[0]!.top.toFixed(1)} | ${pc(0)} / ${pc(1)} | ${per(a)} | ${per(b)} |`);
}
console.log(`\nThe second reading's highest run of 2, 4 and 6 games: ${risk(read, 1).flatMap((x) => (x ? [x.top.toFixed(1)] : [])).join(", ")} (bars ${o.mix.bars.filter((x) => x !== null).join(", ")})`);
for (const x of read) for (const r of [0, 1]) if (x.by[r]!.none) console.log(`pooled by the ${r ? "second" : "first"}: rated ${Math.round(x.rating / 100) * 100}, ${x.tags.join(", ") || "no tag"}; after game ${x.by[r]!.none!.n}, ${JSON.stringify(x.by[r]!.none!.run)}; with the lift: ${x.by[r]!.lift ? "too" : "no"}`);
