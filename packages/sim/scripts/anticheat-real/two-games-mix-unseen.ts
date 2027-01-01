/**
 * The second reading (settings `duel.odds.mix`, for people who mix in the engine's 2nd and 3rd choices), read once on 300 real people nothing
 * here was set on, 12 games each, on this commit's frozen numbers. Nothing is fitted here. Nobody has tuned or set a 1 v 1 number on them;
 * the exam's helper ran the live rules over them for its own marks and shared nothing. 246 more of the same draw stay unopened.
 *   npx tsx packages/sim/scripts/anticheat-real/two-games-mix-unseen.ts <people.sealed> <folder of fill files> <key.pem>
 * What counts, written down before the file was opened (Jan 1, 2027):
 *   1. People the second reading pools within their 12 games, as the live rule would (their results, every run of 2, 4 or 6 in a row): none,
 *      or it doesn't ship on its own and the director hears whom it was and by how much (no name, no number set again on these people).
 *   2. Its risk carried on to 100 games the same way as on the people it was set on (each length's top 1 in 100, no lift): at most 2 in
 *      1,000 by it alone. (It was 1.0 on the people it was set on by 100-game careers; by this same sum, 0.1: the last table.)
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

/**
 * After the read (nothing set on it): each length by itself, as the bars were set (a run counts only when its later moves agree), with the
 * range from the people drawn again, the top three runs, and the same without the one person nearest the bar.
 */
console.log("\n| Reading | Games in a row | Runs | Top three runs (a person once) | Bar | Per 1,000 over 100 games | 90% range | Without the nearest person |\n|---|---|---|---|---|---|---|---|");
let seed = 3;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (const r of [0, 1]) for (const n of [2, 3, 4, 5, 6]) {
  const bar = bars(r)[n - 2];
  if (bar === null || bar === undefined) continue;
  const each = read.map((x) => x.by[r]!.odds.slice(n - 1).map((_, k) => { const v = x.by[r]!.odds.slice(k, k + n); return Math.min(v.reduce((t, y) => t + y.evidence, 0), v.reduce((t, y) => t + y.late, 0) - o.late.least + bar); })).filter((v) => v.length);
  const per = (v: number[][]) => 1000 * (1 - (1 - tail(v.flat()).past(bar)) ** 99);
  const again = Array.from({ length: 400 }, () => per(each.map(() => each[Math.floor(rnd() * each.length)]!))).sort((a, b) => a - b);
  const top = each.map((v) => Math.max(...v)).sort((a, b) => b - a);
  const rest = each.filter((v) => Math.max(...v) !== top[0]);
  console.log(`| ${r ? "second" : "first"} | ${n} | ${each.flat().length} | ${top.slice(0, 3).map((x) => x.toFixed(1)).join(", ")} | ${bar} | ${per(each).toFixed(1)} | ${again[20]!.toFixed(1)} to ${again[379]!.toFixed(1)} | ${per(rest).toFixed(1)} |`);
}

// Everybody: the people the bars were set on (DATA, EDGE, ANTICHEAT_MONTH), these, and both, by the same sums.
if (process.env.EDGE) {
  const { hardAt, input, july, users } = await import("./two-games-raw.ts");
  const old = new Map<string, DuelGameInput[]>();
  for (const g of [...hardAt(false), ...july(), ...users.get("as they played")!].sort((a, b) => a.n - b.n)) (old.get(g.who) ?? old.set(g.who, []).get(g.who)!).push(input(g));
  const sets: [string, DuelGameInput[][]][] = [["the people it was set on", [...old.values()]], ["the 300", read.map((x) => x.games.map(plain))]];
  sets.push(["both", sets.flatMap((x) => x[1])]);
  console.log("\n| People | Count | First: two games, 3 to 6, together (90% range) | Second (90% range) |\n|---|---|---|---|");
  for (const [name, all] of sets) {
    const cells = [ALONE, MIX].map((d, r) => {
      const each = all.map((games) => { const e = games.flatMap((g) => duelGameOdds(g, d) ?? []); return [2, 3, 4, 5, 6].map((n) => { const bar = bars(r)[n - 2]; return bar === null || bar === undefined ? [] : e.slice(n - 1).map((_, k) => { const v = e.slice(k, k + n); return Math.min(v.reduce((t, y) => t + y.evidence, 0), v.reduce((t, y) => t + y.late, 0) - o.late.least + bar); }); }); });
      const per = (v: number[][][]) => [0, 1, 2, 3, 4].map((i) => { const bar = bars(r)[i]; return bar === null || bar === undefined ? 0 : 1000 * (1 - (1 - tail(v.flatMap((x) => x[i]!)).past(bar)) ** 99); });
      const sum = (v: number[]) => v.reduce((t, x) => t + x, 0);
      const again = Array.from({ length: 300 }, () => sum(per(each.map(() => each[Math.floor(rnd() * each.length)]!)))).sort((a, b) => a - b);
      const now = per(each);
      return `${now[0]!.toFixed(1)} + ${sum(now.slice(1)).toFixed(1)} = ${sum(now).toFixed(1)} (${again[15]!.toFixed(1)} to ${again[284]!.toFixed(1)})`;
    });
    console.log(`| ${name} | ${all.length} | ${cells.join(" | ")} |`);
  }
}
