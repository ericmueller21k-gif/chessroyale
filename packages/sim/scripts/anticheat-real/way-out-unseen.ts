/**
 * The release option of WAY-OUT-PASS.md (b4, frozen), read once on people no 1 v 1 number was ever set on, beside today's rule and b3 on the
 * same draws. Nothing is fitted here: the option, the groups and every pass line are that page's (agreed by the director Jan 1, 2027 at
 * 98aa44d51, before the people were opened).
 *   npx tsx packages/sim/scripts/anticheat-real/way-out-unseen.ts <step> <people.sealed> <prices folder> <choices folder> <key.pem> <out folder>
 *   1. `check`: counts alone (people, games, moves with nothing to read them by, positions without an engine's choices). Nothing about who
 *      gets out, so it may run as often as needed.
 *   2. `read`: the one read, every table and every line of the page, pass or fail, on the screen and in <out folder>/result.txt. It is the
 *      first step that prints a rate, and it refuses to run where a result.txt is, or while `check` finds a gap. If it stops before the
 *      result is written it may be fixed and run again (its finished shares are kept); after that, never.
 * Settled before the read, where the page is silent, as on the people already used: a person counts with at least 7 of their 12 games inside
 * Maia's range (live passes the others over), the rest are only counted; a cheater is the same person's first six of those with a move to
 * read. Honest people: 4 stays each, the likeliest tenth 18 in each group. Cheaters: 4 stays each by each engine. The draws are fixed (SHARES, rndOf).
 * REHEARSAL=1: on people already used, where only some have an engine's choices. It says so at the top of the result.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { FAIRPLAY } from "@chessroyale/core";
import { backIn, good, habitsOf, kindsOf, likeliest, low, OPTIONS, rndOf, same, short, stay, type PoolGame } from "./release-options.ts";
import { unseal } from "./seal.ts";
import type { AskedGame } from "./two-games-mixed-ask.ts";
import { kept, type Score } from "./two-games-raw.ts";

const [step, PEOPLE, PRICES, CHOICES, KEY, OUT, shareArg] = process.argv.slice(2);
if (!step || !PEOPLE || !PRICES || !CHOICES || !KEY || !OUT) throw new Error("way-out-unseen.ts check|read <people.sealed> <prices folder> <choices folder> <key.pem> <out folder>");
const REHEARSAL = !!process.env.REHEARSAL;
const [GAMES, AFTER, EACH, TENTH, SHARES] = [40, 20, 4, 18, 16];
const NAMES = ["today's rule", "b4: 7 to 1 over three users, no game over -1", "b3: 7 to 1 over three users, 4 games, 15 counted"];
const RULES = NAMES.map((n) => OPTIONS.find((o) => o[0] === n) ?? (() => { throw new Error(`no option "${n}" (unset RULES)`); })());
const ENGINES = ["Stockfish 19, full network", "Stockfish 16, phone"];

type Ply = { ply: number; lost?: boolean; m?: { move: string; legal: number }; scores?: Score[]; human?: [number, number, number?]; maia?: [string, number][][] };
type Line = { p: number; n: number; level: number; above: boolean; lv: number[]; error?: string; plies: Ply[] };
type Fill = { p: number; n: number; plies?: (Omit<Ply, "maia"> & { maia?: [string, number][] })[] };
/** A move that can be read: what our judge and Maia said of it, and the counted moves' own prices. */
type Spot = { ply: number; m: { move: string; legal: number }; scores: Score[]; maia: [string, number][]; human?: [number, number] };
type Game = { p: number; n: number; spots: Spot[] };

function load() {
  const open = <T>(f: string) => unseal(f, KEY!).flatMap((l) => l.split("\n")).filter(Boolean).map((l) => JSON.parse(l) as T);
  const all = <T extends { p: number; n: number }>(dir: string) => new Map(readdirSync(dir).filter((f) => f.endsWith(".sealed")).flatMap((f) => open<T>(`${dir}/${f}`)).map((x) => [`${x.p}|${x.n}`, x]));
  const prices = all<Fill>(PRICES!);
  const asked = all<AskedGame>(CHOICES!);
  const rows = open<Line>(PEOPLE!);
  const bad = { errors: rows.filter((g) => g.error).length, past: 0, unread: 0 };
  const by = new Map<number, Game[]>();
  for (const g of rows.filter((x) => !x.error).sort((a, b) => a.p - b.p || a.n - b.n)) {
    const mine = by.get(g.p) ?? by.set(g.p, []).get(g.p)!;
    if (g.above) { bad.past++; continue; }
    const more = new Map((prices.get(`${g.p}|${g.n}`)?.plies ?? []).map((y) => [y.ply, y]));
    const spots = g.plies.flatMap((x): Spot[] => {
      const y = more.get(x.ply);
      if (y?.lost) return [];
      const [m, scores, maia] = [y?.m ?? x.m, y?.scores ?? x.scores, y?.maia ?? x.maia?.[g.lv.indexOf(g.level)]];
      // (Our judge's best at 0.03 or under is a lost position, which the rule never reads: passed over, and no gap. The engines weren't asked there.)
      if (scores?.length && Math.max(...scores.map((v) => v[1])) <= FAIRPLAY.signals.decided) return [];
      if (!m || !scores?.length || !maia?.length) { bad.unread++; return []; }
      return [{ ply: x.ply, m, scores, maia, ...(x.m && x.human ? { human: [x.human[0], x.human[1]] } : {}) }];
    });
    mine.push({ p: g.p, n: g.n, spots });
  }
  const people = [...by].filter(([, v]) => v.length >= 7).map(([p, games]) => ({ p, games }));
  const six = people.map((x) => ({ p: x.p, games: x.games.filter((g) => g.spots.length).slice(0, 6) })).filter((x) => x.games.length === 6);
  const cheats = six.filter((x) => x.games.some((g) => asked.has(`${g.p}|${g.n}`)));
  return { total: by.size, people, cheats, noChoices: six.length - cheats.length, bad, asked };
}
/** The spot's move, or another one put in its place, as the readings take it. */
function played(x: Spot, move: string, list: readonly Score[]): DuelMove[] {
  const m = kept(x.ply, move, list, x.maia, x.m.legal);
  return m ? [(x.human ? { ...x.m, ...m, near: (x.m as unknown as DuelMove).near, human: x.human } : { ...m, human: undefined }) as DuelMove] : [];
}
function gaps(data: ReturnType<typeof load>): number {
  const places = data.cheats.flatMap((c) => c.games.flatMap((g) => g.spots.map((x) => ({ x, a: data.asked.get(`${g.p}|${g.n}`) }))));
  const failed = [...data.asked.values()].filter((x) => (x as { error?: string }).error !== undefined || !x.at).map((x) => `player ${x.p} game ${x.n}`);
  const notAsked = places.filter(({ x, a }) => ENGINES.some((e) => !a?.at?.[x.ply]?.[e]?.length)).length;
  // (A choice our judge has no score for would read as a blunder, and the cheater as a person.)
  const noScore = places.filter(({ x, a }) => ENGINES.some((e) => good(a?.at?.[x.ply]?.[e] ?? []).some((v) => ![...x.scores, ...(a!.more?.[x.ply] ?? [])].some((y) => y[0] === v)))).length;
  const counted = data.people.flatMap((p) => p.games.flatMap((g) => g.spots.flatMap((x) => played(x, x.m.move, x.scores)))).filter((m) => m.human && duelSkip(m) === null).length;
  console.log(`${data.total} people: ${data.people.length} with 7 or more games inside Maia's range (the likeliest tenth of them is ${Math.round(data.people.length / 10)}), ${data.cheats.length} of them with an engine's choices to put in`);
  console.log(`${data.people.reduce((t, p) => t + p.games.length, 0)} of their games read, ${counted} counted moves; ${data.bad.past} games past Maia's range passed over, ${data.bad.errors} that couldn't be read at all`);
  console.log(`${failed.length} games whose engines' choices came back as an error${failed.length ? ` (a gap below where a cheater plays one): ${failed.join(", ")}` : ""}`);
  console.log(`Gaps (each must be 0): ${data.bad.unread} moves with nothing to read them by, ${notAsked} of ${places.length} positions without both engines' choices, ${noScore} with a choice our judge has no score for, ${data.noChoices} people without any${REHEARSAL ? " (left out of the cheaters: a rehearsal)" : ""}`);
  return data.bad.unread + notAsked + noScore + (REHEARSAL ? 0 : data.noChoices);
}

/** One stay: when each rule let them out (null: not within its games), whether the lock came first, and the ordinary game that pooled them again. */
type Stay = { out: (number | null)[]; locked: boolean; back: number | null };
type Group = { who: "honest" | (typeof ENGINES)[number]; name: string; stays: Stay[] };
const HONEST = ["everybody", "the likeliest tenth", "the tenth, half of each game", "the tenth, read 1.5 times too low"] as const;
const num = (n: number) => (Number.isFinite(n) ? n : null);

const file = (slot: number) => `${OUT}/share-${slot}.json`;
function share(slot: number) {
  const data = load();
  const rnd = rndOf(1000 + slot);
  const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;
  const out: Group[] = [];
  const add = (who: Group["who"], name: string, pool: PoolGame[], later: PoolGame[]) => {
    const g = out.find((x) => x.who === who && x.name === name) ?? out[out.push({ who, name, stays: [] }) - 1]!;
    const s = stay(pool, 1500, 1620, RULES);
    g.stays.push({ out: s.out.map(num), locked: s.locked, back: later.length ? num(backIn(later)) : null });
  };
  const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

  const ranked = likeliest(data.people.map((p) => p.games.map((g) => g.spots.flatMap((x) => played(x, x.m.move, x.scores)))));
  const tenth = ranked.slice(0, Math.round(ranked.length / 10));
  const mine = <T>(v: readonly T[]) => v.filter((_, i) => i % SHARES === slot);
  for (const p of mine(ranked)) for (let i = 0; i < EACH; i++) add("honest", HONEST[0], times(GAMES, () => same(one(p.all))), times(AFTER, () => same(one(p.all))));
  for (const p of mine(tenth)) for (let i = 0; i < TENTH; i++) {
    add("honest", HONEST[1], times(GAMES, () => same(one(p.rest))), times(AFTER, () => same(one(p.all))));
    add("honest", HONEST[2], times(GAMES, () => same(short(one(p.rest)))), []);
    add("honest", HONEST[3], times(GAMES, () => same(low(one(p.rest)))), []);
  }
  const kinds = kindsOf(habitsOf(rnd), rnd);
  for (const c of mine(data.cheats)) {
    const games = c.games.map((g) => g.spots.map((x) => {
      const a = data.asked.get(`${g.p}|${g.n}`)!;
      const list = [...x.scores].sort((y, z) => z[1] - y[1]);
      for (const y of a.more[x.ply] ?? []) if (!list.some((z) => z[0] === y[0])) list.push(y);
      return { own: x.m.move, play: (move: string) => played(x, move, list), choices: new Map(ENGINES.map((e) => [e, good(a.at[x.ply]![e]!)])) };
    }));
    for (const engine of ENGINES) for (const [name, kind] of kinds) for (let i = 0; i < EACH; i++) {
      const life = (of: number) => times(of, (n) => same(one(games).flatMap((x, k) => x.play(kind(n, k)?.(x.choices.get(engine)!) ?? x.own))));
      add(engine, name, life(GAMES), life(AFTER));
    }
  }
  writeFileSync(file(slot), JSON.stringify({ rehearsal: REHEARSAL, groups: out }));
}

const part = (v: readonly Stay[], is: (x: Stay) => boolean) => (100 * v.filter(is).length) / Math.max(1, v.length);
const by = (x: number | null | undefined, n: number) => x !== null && x !== undefined && x <= n;
const pc = (v: number) => `${v.toFixed(v && v < 10 ? 1 : 0)}%`;
function pass(log: (line: string) => void) {
  const parts = Array.from({ length: SHARES }, (_, i) => JSON.parse(readFileSync(file(i), "utf8")) as { rehearsal: boolean; groups: Group[] });
  if (parts.some((p) => p.rehearsal !== REHEARSAL)) throw new Error("some shares are a rehearsal's and some aren't");
  const of = (who: Group["who"], name: string) => parts.flatMap((p) => p.groups.filter((g) => g.who === who && g.name === name).flatMap((g) => g.stays));
  const kinds = [...new Set(parts.flatMap((p) => p.groups.filter((g) => g.who !== "honest").map((g) => g.name)))];
  /** A number of a group by rule `r` (0 today's, 1 b4, 2 b3); a cheater's is both engines' average. */
  const honest = (name: string, f: (v: Stay[]) => number) => f(of("honest", name));
  const cheat = (name: string, f: (v: Stay[]) => number) => ENGINES.reduce((t, e) => t + f(of(e, name)), 0) / ENGINES.length;
  const within = (r: number, n: number) => (v: Stay[]) => part(v, (x) => by(x.out[r], n));
  const still = (r: number) => (v: Stay[]) => part(v, (x) => by(x.out[r], 20) && !by(x.back, 20));
  const again = (r: number, n: number) => (v: Stay[]) => part(v.filter((x) => by(x.out[r], 20)), (x) => by(x.back, n));
  const table = (title: string, names: readonly string[], cell: (name: string, r: number) => string) => {
    log(`\n${title}\n| Who | Today's rule | b4 | b3 |\n|---|---|---|---|`);
    for (const n of names) log(`| ${n} | ${[0, 1, 2].map((r) => cell(n, r)).join(" | ")} |`);
  };
  table("Honest people: let out within 5 / 10 / 20 pool games", HONEST, (n, r) => [5, 10, 20].map((g) => pc(honest(n, within(r, g)))).join(" / "));
  table("Honest people let out within 20: pooled again within 10 / 20 ordinary games", HONEST.slice(0, 2), (n, r) => [10, 20].map((g) => pc(honest(n, again(r, g)))).join(" / "));
  table("Cheaters, both engines averaged: let out within 10 / 20 / 40 pool games", kinds, (n, r) => [10, 20, 40].map((g) => pc(cheat(n, within(r, g)))).join(" / "));
  table("Cheaters let out within 20: pooled again within 10 / 20 ordinary games", kinds, (n, r) => ENGINES.every((e) => of(e, n).some((x) => by(x.out[r], 20))) ? [10, 20].map((g) => pc(cheat(n, again(r, g)))).join(" / ") : "too few out");
  table("Cheaters: out within 20, and still out 20 ordinary games later", kinds, (n, r) => pc(cheat(n, still(r))));
  log(`\n| Who | Pooled at all in their first 10 / 20 ordinary games | Locked |\n|---|---|---|`);
  for (const n of kinds) log(`| ${n} | ${[10, 20].map((g) => pc(cheat(n, (v) => part(v, (x) => by(x.back, g))))).join(" / ")} | ${pc(cheat(n, (v) => part(v, (x) => x.locked)))} |`);
  for (const n of HONEST) log(`| honest: ${n} | ${n === HONEST[0] || n === HONEST[1] ? [10, 20].map((g) => pc(honest(n, (v) => part(v, (x) => by(x.back, g))))).join(" / ") : "–"} | ${pc(honest(n, (v) => part(v, (x) => x.locked)))} |`);

  // WAY-OUT-PASS.md, line by line.
  const lines: [string, number, "at least" | "at most", number][] = [];
  const least = (name: string, got: number, bar: number) => lines.push([name, got, "at least", bar]);
  const most = (name: string, got: number, bar: number) => lines.push([name, got, "at most", bar]);
  const h = (i: number, r: number, n: number) => honest(HONEST[i]!, within(r, n));
  least("everybody, out within 10", h(0, 1, 10), 90);
  least("everybody, out within 20", h(0, 1, 20), 97);
  least("the likeliest tenth, out within 10", h(1, 1, 10), 80);
  least("the likeliest tenth, out within 20", h(1, 1, 20), 95);
  least("the likeliest tenth, within 10, points over today's", h(1, 1, 10) - h(1, 0, 10), 10);
  least("half of each game, out within 10", h(2, 1, 10), 50);
  least("half of each game, within 10, points over today's", h(2, 1, 10) - h(2, 0, 10), 10);
  least("read 1.5 times too low, within 10, points over today's", h(3, 1, 10) - h(3, 0, 10), 3);
  most("everybody let out, pooled again within 20 ordinary games", honest(HONEST[0], again(1, 20)), 1);
  const out = (i: number, r: number) => cheat(kinds[i]!, within(r, 20));
  const stays = (i: number, r: number) => cheat(kinds[i]!, still(r));
  most(`${kinds[0]}, out within 20`, out(0, 1), 0);
  for (const [i, over] of [[1, 0.5], [2, 0.5], [3, 1], [4, 2], [5, 7], [6, 10], [8, 14], [9, 3], [10, 10]] as const) most(`${kinds[i]}, out within 20, points over today's`, out(i, 1) - out(i, 0), over);
  most(`${kinds[7]}, out within 20`, out(7, 1), 1);
  for (const [i, over] of [[3, 1], [4, 2], [5, 4], [6, 6], [7, 0.25], [8, 12], [9, 3], [10, 6]] as const) most(`${kinds[i]}, out and still out, points over today's`, stays(i, 1) - stays(i, 0), over);
  log(`\n| Line of the page (b4) | Got | Bar | |\n|---|---|---|---|`);
  const ok = (l: (typeof lines)[number]) => (l[2] === "at least" ? l[1] >= l[3] - 1e-9 : l[1] <= l[3] + 1e-9);
  for (const l of lines) log(`| ${l[0]} | ${l[1].toFixed(2)} | ${l[2]} ${l[3]} | ${ok(l) ? "pass" : "FAIL"} |`);
  const failed = lines.filter((l) => !ok(l)).length;
  log(`\n${failed ? `FAIL: ${failed} of ${lines.length} lines` : `PASS: all ${lines.length} lines`}`);
  log(`Told beside it, deciding nothing: the old line "${kinds[7]}, out and still out: nobody" would have ${[0, 1].map((i) => `${stays(7, i) === 0 ? "passed" : "failed"} for ${["today's rule", "b4"][i]} (${stays(7, i).toFixed(2)}%)`).join(" and ")}`);
  log(`Told beside it, the brief's own line (under 1% within 20), today's rule and b4: ${[1, 2].map((i) => `${kinds[i]} ${[0, 1].map((r) => `${out(i, r).toFixed(2)}%`).join(", ")}`).join("; ")}`);
}

if (step === "check") process.exitCode = gaps(load()) ? 1 : 0;
else if (step === "share") share(Number(shareArg));
else if (step === "read") {
  const result = `${OUT}/result.txt`;
  if (existsSync(result)) throw new Error(`${result} is there: these people were read already`);
  mkdirSync(OUT, { recursive: true });
  const data = load();
  if (gaps(data)) throw new Error("there is a gap: nothing was read");
  if (Math.round(data.people.length / 10) < 1 || !data.cheats.length) throw new Error("no honest people or no cheaters to read: nothing was read");
  const left = Array.from({ length: SHARES }, (_, i) => i).filter((i) => !existsSync(file(i)));
  const failed: number[] = [];
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), left.length) }, async () => {
    for (let i = left.shift(); i !== undefined; i = left.shift()) {
      const code = await new Promise((done) => spawn(process.execPath, [...process.execArgv, process.argv[1]!, "share", PEOPLE, PRICES, CHOICES, KEY, OUT, String(i)], { stdio: "inherit" }).on("close", done));
      if (code !== 0) failed.push(i);
      else console.log(`share ${i + 1} of ${SHARES} done`);
    }
  }));
  if (failed.length) throw new Error(`shares ${failed.join(", ")} stopped: no rate was printed, so this may be fixed and run again`);
  const text: string[] = [REHEARSAL ? "A REHEARSAL on people already used: it decides nothing.\n" : "The one read.\n"];
  pass((l) => text.push(l));
  writeFileSync(result, text.join("\n") + "\n", { flag: "wx" });
  console.log(text.join("\n"));
} else throw new Error(`no step "${step}"`);
