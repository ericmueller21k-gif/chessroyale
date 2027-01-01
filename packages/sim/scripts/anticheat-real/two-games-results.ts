/**
 * The one-rating risk of the two-game rule (the director, Jan 1): a player far stronger than the one rating they're read at (a blitz
 * player rated on slow games). Their results say so before any pair does, so the bar goes up by `step` for every point won over what
 * their rating expects in the (at most) ten games before the pair, past a first `free` points, at most `most`. The pair's own games never
 * count, so a cheater can't lift their own bar with the wins it is there to judge. Results are drawn: 200 times each, each game alone.
 *   GAME=order DATA=<J5's files> EDGE=<J4's even half> ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/two-games-results.ts
 */
import { edgeGames, engineGames, fitOf, type Fit, type Game, type Honest } from "./two-games.ts";
import { julyGames, pairs, pc, sum } from "./two-games-read.ts";

const ready = engineGames(process.env.DATA!).filter((g) => g.n < 2 && g.full);
const ENGINES = Object.keys(ready[0]!.by).filter((k) => k !== "own" && k !== "Stockfish 16, deep");
const MODERN = ["our judge", "Stockfish 19, full network", "Stockfish 16, phone"];
const users = pairs(ready);
const honest: Honest[] = [...edgeGames(process.env.EDGE!), ...julyGames(), ...ready.map((g) => ({ ...g, by: { own: g.by.own!, best: g.by["our judge"]! }, kind: "September" }))];
const hp = pairs(honest);
const fits = new Map<string, Fit>();
const fitFor = (e: string | null, h: number): Fit => {
  const names = e === null ? ENGINES : ENGINES.filter((x) => (MODERN.includes(e) ? !MODERN.includes(x) : x !== e));
  const k = names.join() + h;
  return fits.get(k) ?? fits.set(k, fitOf(ready.filter((g) => g.p % 2 !== h), names)).get(k)!;
};
const BAR = Number(process.env.BAR ?? 50_000);
const LATE = { after: 8, need: 1.5 };
const both = (a: readonly Game["by"][string][number][], b: typeof a, f: Fit) => sum(a, f) + sum(b, f);
const late = (a: readonly Game["by"][string][number][], b: typeof a, f: Fit) => both(a.slice(LATE.after), b.slice(LATE.after), f) > LATE.need;
/** A tail past the 99th percentile, carried to 1 in `per`. */
const tail = (v: number[]) => { const s = [...v].sort((a, b) => b - a); const k = Math.max(5, Math.round(s.length / 100)); const beta = s.slice(0, k).reduce((t, x) => t + x - s[k]!, 0) / k; return { q: s[k]!, beta, at: (per: number) => s[k]! + beta * Math.log((k / s.length) * per) }; };
/** The share past `bar`, by the same tail (the top 1 in 100, as the bar itself is set; of all the draws together). */
const over = (v: number[], bar: number) => { const s = [...v].sort((a, b) => b - a); const k = Math.max(5, Math.round(s.length / 100)); const beta = s.slice(0, k).reduce((t, x) => t + x - s[k]!, 0) / k; return bar > s[k]! ? (k / s.length) * Math.exp(-(bar - s[k]!) / beta) : s.filter((x) => x > bar).length / s.length; };
let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
/** Points over what the rating expects in `n` games against people of that rating, by somebody `by` points stronger. */
const surplus = (by: number, n = 10) => { const p = 1 / (1 + 10 ** (-by / 400)); let s = 0; for (let i = 0; i < n; i++) s += (rnd() < p ? 1 : 0) - 0.5; return s; };
const DRAWS = 200;
const whole = fitFor(null, 0);
const bar0 = tail(hp.map(([a, b]) => both(a.by.own!, b.by.own!, whole))).at(BAR);
/** Somebody settled at their weaker speed's rating who plays only their stronger one from now on: 100 games, the rating moving as they win. */
const weak = pairs(edgeGames(process.env.EDGE!, true)).filter(([a]) => a.kind.startsWith("one speed"));
const right = new Map(pairs(edgeGames(process.env.EDGE!)).map(([a, b]) => [`${a.who}|${a.n}`, { level: a.level, s: both(a.by.own!, b.by.own!, whole) }]));
const mine = new Map<string, { gap: number; weak: number; right: number }[]>();
for (const [a, b] of weak) { const r = right.get(`${a.who}|${a.n}`); if (r) (mine.get(a.who) ?? mine.set(a.who, []).get(a.who)!).push({ gap: r.level - a.level, weak: both(a.by.own!, b.by.own!, whole), right: r.s }); }
const RD2 = 60 * 60;
const q = Math.log(10) / 400;
function year(free: number, step: number, most: number): { v: number[]; after: number[] } {
  const v: number[] = [];
  const after = [0, 0, 0];
  let runs = 0;
  for (let d = 0; d < 40; d++)
    for (const ps of mine.values()) {
      runs++;
      let up = 0;
      const last: number[] = Array.from({ length: 10 }, () => (rnd() < 0.5 ? 0.5 : -0.5));
      for (let n = 0; n < 99; n++) {
        const x = ps[Math.floor(rnd() * ps.length)]!;
        const left = Math.max(0, x.gap - up);
        const s0 = last.slice(-10).reduce((t, y) => t + y, 0);
        // (Two levels were asked of Maia: between them, a straight line.)
        v.push(x.right + (x.weak - x.right) * (left / x.gap) - Math.min(most, step * Math.max(0, s0 - free)));
        const won = (rnd() < 1 / (1 + 10 ** (-left / 400)) ? 1 : 0) - 0.5;
        last.push(won);
        up += (q * RD2 * won) / (1 + q * q * RD2 * 0.25);
        if (n === 9) after[0]! += left;
        if (n === 29) after[1]! += left;
        if (n === 98) after[2]! += left;
      }
    }
  return { v, after: after.map((x) => Math.round(x / runs)) };
}
const risk = (r: number) => (1000 * (1 - (1 - r) ** 99)).toFixed(1);
const gap = [...mine.values()].map((x) => x[0]!.gap).sort((a, b) => a - b);
console.log(`Bar ${bar0.toFixed(1)} (1 honest pair in ${BAR.toLocaleString("en-US")}). ${mine.size} one-speed people, ${gap[0]} to ${gap.at(-1)} points stronger than the rating they start at\n| Free / step / most | One speed, switching to it: wrongly pooled per 1,000 over 100 games | Still behind after 10 / 30 / 99 games | Everybody | ${ENGINES.map((e) => `${e}, ten honest games before`).join(" | ")} |\n|---|---|---|---|${ENGINES.map(() => "---|").join("")}`);
for (const [free, step, most] of [[0, 0, 0], [1, 1, 5], [1, 2, 5], [1, 2, 10], [1, 3, 10]] as const) {
  const lift = (n: number) => Math.min(most, step * Math.max(0, surplus(0, n) - free));
  const y = year(free, step, most);
  const own = hp.map(([a, b]) => both(a.by.own!, b.by.own!, whole));
  const all = over(Array.from({ length: most ? DRAWS : 1 }, () => own.map((x, i) => x - lift(Math.min(10, hp[i]![0].n)))).flat(), bar0);
  const e = ENGINES.map((n) => {
    let c = 0;
    for (const half of [0, 1]) { const f = fitFor(n, half); const bar = tail(hp.map(([a, b]) => both(a.by.own!, b.by.own!, f))).at(BAR); for (const [a, b] of users) if (a.p % 2 === half && late(a.by[n]!, b.by[n]!, f)) { const s = both(a.by[n]!, b.by[n]!, f); for (let d = 0; d < DRAWS; d++) if (s > bar + lift(10)) c += 1 / DRAWS; } }
    return pc(c, users.length);
  });
  console.log(`| ${free} / ${step} / ${most} | ${risk(over(y.v, bar0))} | ${y.after.join(" / ")} | ${risk(all)} | ${e.join(" | ")} |`);
}
