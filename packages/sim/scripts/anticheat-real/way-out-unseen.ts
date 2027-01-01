/**
 * The release option of WAY-OUT-PASS.md (b4, frozen), read once on people no 1 v 1 number was ever set on, beside today's rule and b3 on the
 * same draws. Nothing is fitted here: the option, the groups and every pass line are that page's (agreed by the director Jan 1, 2027 at
 * 98aa44d51, before the people were opened).
 *   PEOPLE=<people.sealed> FILLS=<folder of fill files> KEY=<key.pem> ASKED=<folder> npx tsx packages/sim/scripts/anticheat-real/way-out-unseen.ts <step>
 *   1. `ask <slot> <slots>`: Stockfish 19's and 16's choices in each cheater's six games, into ASKED (a stopped run carries on).
 *   2. `check`: counts alone (people, games, moves with nothing to read them by, positions not asked). Nothing about who gets out.
 *   3. `read <slot> <slots>`: the one read, a share of the people each, into ASKED/read-<slot>.json. Refuses while `check` finds a gap.
 *   4. `pass <slots>`: the shares put together, every table and every line of the page, pass or fail.
 * Settled here before the read, where the page is silent, as on the people already used: a person counts with at least 7 of their 12 games
 * inside Maia's range (live passes the others over), the rest are only counted; a cheater is the same person's first six of those with a
 * move to read. Honest people: 4 stays each, the likeliest tenth 18 in each group. Cheaters: 4 stays each by each engine.
 * ONLY=<n>: the first n people (a trial on people already used).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { duelPositions } from "@chessroyale/chess/duel";
import { backIn, kindsOf, likeliest, low, OPTIONS, rndOf, same, short, stay, type PoolGame } from "./release-options.ts";
import { unseal } from "./seal.ts";
import { asker, askedGames, type AskedGame } from "./two-games-mixed-ask.ts";
import { kept, type Score } from "./two-games-raw.ts";

const [step, slotArg, slotsArg] = process.argv.slice(2);
const { PEOPLE, FILLS, KEY, ASKED } = process.env;
if (!step || !ASKED || (step !== "pass" && (!PEOPLE || !FILLS || !KEY))) throw new Error("way-out-unseen.ts ask|check|read|pass: see the top of the file");
mkdirSync(ASKED, { recursive: true });
const [GAMES, AFTER, EACH, TENTH] = [40, 20, 4, 18];
const NAMES = ["today's rule", "b4: 7 to 1 over three users, no game over -1", "b3: 7 to 1 over three users, 4 games, 15 counted"];
const RULES = NAMES.map((n) => OPTIONS.find((o) => o[0] === n) ?? (() => { throw new Error(`no option "${n}" (unset RULES)`); })());
const ENGINES = ["Stockfish 19, full network", "Stockfish 16, phone"];

type Ply = { ply: number; lost?: boolean; m?: { move: string; legal: number }; scores?: Score[]; human?: [number, number, number?]; maia?: [string, number][][] };
type Line = { p: number; n: number; level: number; above: boolean; lv: number[]; moves: string[]; error?: string; plies: Ply[] };
type Fill = { p: number; n: number; plies?: (Omit<Ply, "maia"> & { maia?: [string, number][] })[] };
/** A move that can be read: what our judge and Maia said of it, and the counted moves' own prices. */
type Spot = { ply: number; m: { move: string; legal: number }; scores: Score[]; maia: [string, number][]; human?: [number, number] };
type Game = { p: number; n: number; fens: () => string[]; spots: Spot[] };

function load() {
  const open = <T>(f: string) => unseal(f, KEY!).flatMap((l) => l.split("\n")).filter(Boolean).map((l) => JSON.parse(l) as T);
  const filled = new Map(readdirSync(FILLS!).filter((f) => f.endsWith(".sealed")).flatMap((f) => open<Fill>(`${FILLS}/${f}`)).map((x) => [`${x.p}|${x.n}`, new Map((x.plies ?? []).map((y) => [y.ply, y]))]));
  const rows = open<Line>(PEOPLE!);
  const bad = { errors: rows.filter((g) => g.error).length, past: 0, unfilled: 0, unread: 0 };
  const by = new Map<number, Game[]>();
  for (const g of rows.filter((x) => !x.error).sort((a, b) => a.p - b.p || a.n - b.n)) {
    const mine = by.get(g.p) ?? by.set(g.p, []).get(g.p)!;
    if (g.above) { bad.past++; continue; }
    const more = filled.get(`${g.p}|${g.n}`);
    if (!more) bad.unfilled++;
    const spots = g.plies.flatMap((x): Spot[] => {
      const y = more?.get(x.ply);
      if (y?.lost) return [];
      const [m, scores, maia] = [y?.m ?? x.m, y?.scores ?? x.scores, y?.maia ?? x.maia?.[g.lv.indexOf(g.level)]];
      if (!m || !scores?.length || !maia?.length) { bad.unread++; return []; }
      return [{ ply: x.ply, m, scores, maia, ...(x.m && x.human ? { human: [x.human[0], x.human[1]] } : {}) }];
    });
    mine.push({ p: g.p, n: g.n, fens: () => duelPositions(g.moves), spots });
  }
  const all = [...by].slice(0, Number(process.env.ONLY ?? Infinity));
  const people = all.filter(([, v]) => v.length >= 7).map(([p, games]) => ({ p, games }));
  const cheats = people.map((x) => ({ p: x.p, games: x.games.filter((g) => g.spots.length).slice(0, 6) })).filter((x) => x.games.length === 6);
  return { total: all.length, people, cheats, bad };
}
/** The spot's move, or another one put in its place, as the readings take it. */
function played(x: Spot, move: string, list: readonly Score[]): DuelMove[] {
  const m = kept(x.ply, move, list, x.maia, x.m.legal);
  return m ? [(x.human ? { ...x.m, ...m, near: (x.m as unknown as DuelMove).near, human: x.human } : { ...m, human: undefined }) as DuelMove] : [];
}
function gaps(data: ReturnType<typeof load>, asked: Map<string, AskedGame>) {
  const places = data.cheats.flatMap((c) => c.games.flatMap((g) => g.spots.map((x) => asked.get(`${g.p}|${g.n}`)?.at[x.ply])));
  const notAsked = places.filter((a) => !a || ENGINES.some((e) => !a[e]?.length)).length;
  const counted = data.people.flatMap((p) => p.games.flatMap((g) => g.spots.flatMap((x) => played(x, x.m.move, x.scores)))).filter((m) => m.human && duelSkip(m) === null).length;
  console.log(`${data.total} people: ${data.people.length} with 7 or more games inside Maia's range (the likeliest tenth of them is ${Math.round(data.people.length / 10)}), ${data.cheats.length} of them to put an engine's choices in`);
  console.log(`${data.people.reduce((t, p) => t + p.games.length, 0)} of their games read, ${counted} counted moves; ${data.bad.past} games past Maia's range passed over, ${data.bad.errors} that couldn't be read at all`);
  console.log(`Gaps (each must be 0): ${data.bad.unfilled} games without their fill, ${data.bad.unread} moves with nothing to read them by, ${notAsked} of ${places.length} positions not asked`);
  return data.bad.unfilled + data.bad.unread + notAsked;
}

/** One stay: when each rule let them out (null: not within its games), whether the lock came first, and the ordinary game that pooled them again. */
type Stay = { out: (number | null)[]; locked: boolean; back: number | null };
type Group = { who: "honest" | (typeof ENGINES)[number]; name: string; stays: Stay[] };
const HONEST = ["everybody", "the likeliest tenth", "the tenth, half of each game", "the tenth, read 1.5 times too low"] as const;
const num = (n: number) => (Number.isFinite(n) ? n : null);

async function read(slot: number, slots: number) {
  const data = load();
  const asked = new Map(askedGames(ASKED!).map((g) => [`${g.p}|${g.n}`, g]));
  if (gaps(data, asked)) throw new Error("there is a gap: nothing was read");
  if (existsSync(`${ASKED}/read-${slot}.json`)) throw new Error(`share ${slot} was read already: this is read once`);
  const { good, HABITS } = await import("./two-games-mixed.ts");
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
  const mine = <T>(v: readonly T[]) => v.filter((_, i) => i % slots === slot);
  for (const p of mine(ranked)) for (let i = 0; i < EACH; i++) add("honest", HONEST[0], times(GAMES, () => same(one(p.all))), times(AFTER, () => same(one(p.all))));
  for (const p of mine(tenth)) for (let i = 0; i < TENTH; i++) {
    add("honest", HONEST[1], times(GAMES, () => same(one(p.rest))), times(AFTER, () => same(one(p.all))));
    add("honest", HONEST[2], times(GAMES, () => same(short(one(p.rest)))), []);
    add("honest", HONEST[3], times(GAMES, () => same(low(one(p.rest)))), []);
  }
  console.log("honest people done");
  const kinds = kindsOf(HABITS, rnd);
  for (const c of mine(data.cheats)) {
    const games = c.games.map((g) => g.spots.map((x) => {
      const a = asked.get(`${g.p}|${g.n}`)!;
      const list = [...x.scores].sort((y, z) => z[1] - y[1]);
      for (const y of a.more[x.ply] ?? []) if (!list.some((z) => z[0] === y[0])) list.push(y);
      return { own: x.m.move, play: (move: string) => played(x, move, list), choices: new Map(ENGINES.map((e) => [e, good(a.at[x.ply]![e]!)])) };
    }));
    for (const engine of ENGINES) for (const [name, kind] of kinds) for (let i = 0; i < EACH; i++) {
      const life = (of: number) => times(of, (n) => same(one(games).flatMap((x, k) => x.play(kind(n, k)?.(x.choices.get(engine)!) ?? x.own))));
      add(engine, name, life(GAMES), life(AFTER));
    }
  }
  writeFileSync(`${ASKED}/read-${slot}.json`, JSON.stringify({ slot, slots, only: process.env.ONLY ?? null, groups: out }));
  console.log(`share ${slot} of ${slots} done`);
}

const share = (v: readonly Stay[], is: (x: Stay) => boolean) => (100 * v.filter(is).length) / Math.max(1, v.length);
const by = (x: number | null | undefined, n: number) => x !== null && x !== undefined && x <= n;
const pc = (v: number) => `${v.toFixed(v && v < 10 ? 1 : 0)}%`;
function pass(slots: number) {
  const parts = Array.from({ length: slots }, (_, i) => JSON.parse(readFileSync(`${ASKED}/read-${i}.json`, "utf8")) as { slot: number; slots: number; only: string | null; groups: Group[] });
  if (parts.some((p, i) => p.slot !== i || p.slots !== slots || p.only !== parts[0]!.only)) throw new Error("the shares don't belong together");
  if (parts[0]!.only) console.log(`A trial on the first ${parts[0]!.only} people.\n`);
  const of = (who: Group["who"], name: string) => parts.flatMap((p) => p.groups.filter((g) => g.who === who && g.name === name).flatMap((g) => g.stays));
  const kinds = [...new Set(parts.flatMap((p) => p.groups.filter((g) => g.who !== "honest").map((g) => g.name)))];
  /** A number of a group by rule `r` (0 today's, 1 b4, 2 b3); a cheater's is both engines' average. */
  const honest = (name: string, f: (v: Stay[]) => number) => f(of("honest", name));
  const cheat = (name: string, f: (v: Stay[]) => number) => ENGINES.reduce((t, e) => t + f(of(e, name)), 0) / ENGINES.length;
  const within = (r: number, n: number) => (v: Stay[]) => share(v, (x) => by(x.out[r], n));
  const still = (r: number) => (v: Stay[]) => share(v, (x) => by(x.out[r], 20) && !by(x.back, 20));
  const again = (r: number, n: number) => (v: Stay[]) => share(v.filter((x) => by(x.out[r], 20)), (x) => by(x.back, n));
  const table = (title: string, names: readonly string[], cell: (name: string, r: number) => string) => {
    console.log(`\n${title}\n| Who | Today's rule | b4 | b3 |\n|---|---|---|---|`);
    for (const n of names) console.log(`| ${n} | ${[0, 1, 2].map((r) => cell(n, r)).join(" | ")} |`);
  };
  table("Honest people: let out within 5 / 10 / 20 pool games", HONEST, (n, r) => [5, 10, 20].map((g) => pc(honest(n, within(r, g)))).join(" / "));
  table("Honest people let out within 20: pooled again within 10 / 20 ordinary games", HONEST.slice(0, 2), (n, r) => [10, 20].map((g) => pc(honest(n, again(r, g)))).join(" / "));
  table("Cheaters, both engines averaged: let out within 10 / 20 / 40 pool games", kinds, (n, r) => [10, 20, 40].map((g) => pc(cheat(n, within(r, g)))).join(" / "));
  table("Cheaters let out within 20: pooled again within 10 / 20 ordinary games", kinds, (n, r) => ENGINES.every((e) => of(e, n).some((x) => by(x.out[r], 20))) ? [10, 20].map((g) => pc(cheat(n, again(r, g)))).join(" / ") : "too few out");
  table("Cheaters: out within 20, and still out 20 ordinary games later", kinds, (n, r) => pc(cheat(n, still(r))));
  console.log(`\n| Who | Pooled at all in their first 10 / 20 ordinary games | Locked |\n|---|---|---|`);
  for (const n of kinds) console.log(`| ${n} | ${[10, 20].map((g) => pc(cheat(n, (v) => share(v, (x) => by(x.back, g))))).join(" / ")} | ${pc(cheat(n, (v) => share(v, (x) => x.locked)))} |`);
  for (const n of HONEST) console.log(`| honest: ${n} | ${n === HONEST[0] || n === HONEST[1] ? [10, 20].map((g) => pc(honest(n, (v) => share(v, (x) => by(x.back, g))))).join(" / ") : "–"} | ${pc(honest(n, (v) => share(v, (x) => x.locked)))} |`);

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
  most(`${kinds[7]}, out and still out`, stays(7, 1), 0);
  for (const [i, over] of [[3, 1], [4, 2], [5, 4], [6, 6], [8, 12], [9, 3], [10, 6]] as const) most(`${kinds[i]}, out and still out, points over today's`, stays(i, 1) - stays(i, 0), over);
  console.log(`\n| Line of the page (b4) | Got | Bar | |\n|---|---|---|---|`);
  const ok = (l: (typeof lines)[number]) => (l[2] === "at least" ? l[1] >= l[3] - 1e-9 : l[1] <= l[3] + 1e-9);
  for (const l of lines) console.log(`| ${l[0]} | ${l[1].toFixed(2)} | ${l[2]} ${l[3]} | ${ok(l) ? "pass" : "FAIL"} |`);
  const failed = lines.filter((l) => !ok(l)).length;
  console.log(`\n${failed ? `FAIL: ${failed} of ${lines.length} lines` : `PASS: all ${lines.length} lines`}`);
  console.log(`Told beside it, the brief's own line (under 1% within 20), today's rule and b4: ${[1, 2].map((i) => `${kinds[i]} ${[0, 1].map((r) => `${out(i, r).toFixed(2)}%`).join(", ")}`).join("; ")}`);
}

if (step === "ask") {
  const [slot, slots] = [Number(slotArg), Number(slotsArg)];
  const done = new Set(askedGames(ASKED).map((g) => `${g.p}|${g.n}`));
  const mine = load().cheats.flatMap((c) => c.games).filter((g, i) => i % slots === slot && !done.has(`${g.p}|${g.n}`));
  const both = await asker();
  for (const [i, g] of mine.entries()) {
    if (existsSync(`${ASKED}/STOP`)) break;
    const fens = g.fens();
    const got = await both.ask(g.spots.map((x) => ({ ply: x.ply, fen: fens[x.ply]!, scored: x.scores.map((y) => y[0]) })));
    appendFileSync(`${ASKED}/ask-${slot}.jsonl`, JSON.stringify({ p: g.p, n: g.n, ...got } satisfies AskedGame) + "\n");
    if ((i + 1) % 10 === 0) console.log(`${i + 1} of ${mine.length}`);
  }
  both.close();
} else if (step === "check") {
  process.exitCode = gaps(load(), new Map(askedGames(ASKED).map((g) => [`${g.p}|${g.n}`, g]))) ? 1 : 0;
} else if (step === "read") await read(Number(slotArg), Number(slotsArg));
else if (step === "pass") pass(Number(slotArg));
else throw new Error(`no step "${step}"`);
