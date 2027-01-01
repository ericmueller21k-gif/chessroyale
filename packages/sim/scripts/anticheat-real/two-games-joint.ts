/**
 * Both readings together (the director, Jan 1: a second one, fitted on people who mix, beside the two-game rule): what honest people pay for
 * the two as one rule, and who it pools. Each honest person's 100-game careers as two-games-runs.ts draws them (their results lift both bars);
 * a run counts once however many readings it passes. Engine users: each half of J5's people by a fit of the other half.
 *   DATA=… EDGE=… ASKED=… ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/two-games-joint.ts "<second's bars>" ["<first's bars>"]
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, duelOdds, type DuelSettings } from "@chessroyale/anticheat";
import { HABITS, rnd, whole, type Person as User } from "./two-games-mixed.ts";
import { ENGINES, fitOn, gamesOf, live } from "./two-games-second.ts";
import { pc } from "./two-games-read.ts";
import { ALONE, hardAt, input, tail, users, type Side } from "./two-games-raw.ts";

const D = ALONE;
const o = D.odds;
const KINDS = Object.keys(HABITS);
const MIX = KINDS.filter((h) => !h.startsWith("always"));
const fitted = (people: readonly User[], habits = MIX) => ({ ...D, odds: { ...o, fit: fitOn(people, habits) } }) as unknown as DuelSettings;
const withBars = (d: DuelSettings, bars: readonly number[]) => ({ ...d, odds: { ...d.odds, bars } }) as unknown as DuelSettings;
const all = fitted(whole);
const LENGTHS = [2, 3, 4, 5, 6];
type Odds = [all: number, late: number];
type Two = [Odds, Odds];
const both = (g: Side): Two | null => { const a = duelGameOdds(input(g)); const b = duelGameOdds(input(g), all); return a && b && [[a.evidence, a.late], [b.evidence, b.late]]; };
const by = (v: readonly Side[]) => { const m = new Map<string, Side[]>(); for (const g of v) (m.get(g.who) ?? m.set(g.who, []).get(g.who)!).push(g); return m; };

interface Person { kind: string; games: { low: Two; right: Two; gap: number }[] }
const people: Person[] = [];
const other = new Map(hardAt(true).map((g) => [`${g.who}|${g.n}`, g]));
const add = (kind: string, v: readonly Side[], low?: Map<string, Side>) => {
  const games = v.flatMap((g) => { const r = both(g); const w = low?.get(`${g.who}|${g.n}`); const l = low ? w && both(w) : r; return r && l ? [{ right: r, low: l, gap: w ? g.level! - w.level! : 0 }] : []; });
  if (games.length >= 6) people.push({ kind, games });
};
for (const v of by(hardAt(false)).values()) { add(v[0]!.kind, v); if (v[0]!.kind === "one speed") add("one speed, switching", v, other); }
for (const v of by(users.get("as they played")!).values()) add("September", v);

const q = Math.log(10) / 400;
const RD2 = 60 * 60;
/** A career's runs by reading and length, before the bars: how far past a bar of 0 (the lift and the later moves' least taken off). [sum - lift, late - least] */
function career(p: Person): [number, number][][][] {
  const out: [number, number][][][] = [0, 1].map(() => LENGTHS.map(() => []));
  const last: number[] = Array.from({ length: 10 }, () => (rnd() < 0.5 ? 0.5 : -0.5));
  const e: Two[] = [];
  let up = 0;
  const behind = p.kind === "improver" ? 100 : 0;
  for (let n = 0; n < 100; n++) {
    const g = p.games[Math.floor(rnd() * p.games.length)]!;
    const left = p.kind === "one speed, switching" ? Math.max(0, g.gap - up) : 0;
    const w = g.gap ? left / g.gap : 0;
    e.push([0, 1].map((r) => [0, 1].map((k) => g.right[r]![k]! + (g.low[r]![k]! - g.right[r]![k]!) * w)) as unknown as Two);
    last.push((rnd() < 1 / (1 + 10 ** (-(left + behind) / 400)) ? 1 : 0) - 0.5);
    up += (q * RD2 * last.at(-1)!) / (1 + q * q * RD2 * 0.25);
    LENGTHS.forEach((k, i) => {
      if (e.length < k) return;
      const before = last.slice(0, last.length - k).slice(-o.results.games).reduce((t, x) => t + x, 0);
      const lift = Math.min(o.results.most, o.results.step * Math.max(0, before - o.results.free));
      for (const r of [0, 1]) {
        let [a, b] = [0, 0];
        for (const x of e.slice(-k)) (a += x[r]![0]), (b += x[r]![1]);
        out[r]![i]!.push([a - lift, b - o.late.least]);
      }
    });
  }
  return out;
}
const DRAWS = Number(process.env.DRAWS ?? 60);
const careers = people.map((p) => Array.from({ length: DRAWS }, () => career(p)));
/** Wrongly pooled per 1,000 over 100 games: two games, then 3 to 6 (each length's tail carried on to the bar; either reading past its own). */
function risks(which: readonly number[], bars: (readonly number[])[]): [number, number] {
  const v = LENGTHS.map((_, i) => which.flatMap((p) => careers[p]!.flatMap((c) => c[0]![i]!.map((_, n) => Math.max(...bars.map((b, r) => Math.min(c[r]![i]![n]![0] - b[i]!, c[r]![i]![n]![1])))))));
  const each = v.map((x) => 1000 * (1 - (1 - tail(x).past(0)) ** 99));
  return [each[0]!, each.slice(1).reduce((t, x) => t + x, 0)];
}
const NEVER = LENGTHS.map(() => 999);
/** Whether a career passes a reading's bars, all lowered by `down`. */
const passes = (c: ReturnType<typeof career>, r: number, bars: readonly number[], down: number) => c[r]!.some((v, i) => v.some(([a, b]) => a >= bars[i]! - down && b >= 0));
/**
 * How much of the two risks added up is left once a career both would pool counts once: read with every bar lowered until enough careers
 * pass, as at the real bars almost none do. All of it where one of the two passes nobody. (A curve through the two together came out below the first alone, which can't be.)
 */
function overlap(which: readonly number[], a: readonly number[], b: readonly number[], down: number): { a: number; b: number; left: number } {
  const n = { a: 0, b: 0, either: 0 };
  let all = 0;
  for (const p of which) for (const c of careers[p]!) { const [x, y] = [passes(c, 0, a, down), passes(c, 1, b, down)]; all++; n.a += +x; n.b += +y; n.either += +(x || y); }
  return { a: (1000 * n.a) / all, b: (1000 * n.b) / all, left: n.a && n.b ? n.either / (n.a + n.b) : 1 };
}
const second = (process.argv[2] ?? o.bars.join(",")).split("/").map((x) => x.split(",").map(Number));
const first = process.argv[3]?.split(",").map(Number) ?? [...o.bars];
const kinds = ["all but the switch", ...new Set(people.map((p) => p.kind))];
const DOWN = [4, 6, 8];
console.log(`${people.length} honest entries, ${DRAWS} careers of 100 games each: wrongly pooled per 1,000, by two games + by 3 to 6. Both: the two added, less the careers both would pool (read with the bars ${DOWN.join(", ")} lower)`);
for (const b of second) {
  console.log(`\nThe second's bars ${b.join(", ")}\n| Honest people | People | The rule as it ships | The second alone | Added up | ${DOWN.map((x) => `Left at ${x} lower (passes: rule, second)`).join(" | ")} | Both, about |\n|---|---|---|---|---|${DOWN.map(() => "---|").join("")}---|`);
  for (const kind of kinds) {
    const ps = people.flatMap((p, i) => ((kind === kinds[0] ? p.kind !== "one speed, switching" : p.kind === kind) ? [i] : []));
    const [x, y] = [risks(ps, [first, NEVER]), risks(ps, [NEVER, b])];
    const sum = x[0] + x[1] + y[0] + y[1];
    const over = DOWN.map((w) => overlap(ps, first, b, w));
    const f = (v: [number, number]) => `${v[0].toFixed(1)} + ${v[1].toFixed(1)}`;
    console.log(`| ${kind} | ${ps.length} | ${f(x)} | ${f(y)} | ${sum.toFixed(1)} | ${over.map((v) => `${pc(v.left * 100, 100)} (${v.a.toFixed(0)}, ${v.b.toFixed(0)})`).join(" | ")} | ${Math.max(x[0] + x[1], y[0] + y[1], sum * Math.max(...over.map((v) => v.left))).toFixed(1)} |`);
  }
}
if (!process.env.HONEST) {
  const halves = [whole.filter((_, i) => i % 2 === 0), whole.filter((_, i) => i % 2 === 1)];
  const fits = halves.map((_, i) => fitted(halves[1 - i]!));
  console.log(`\n| Engine | They play | The rule as it ships: by 2 / 4 / 6 | ${second.map((b) => `Both, ${b.join(" ")}`).join(" | ")} |\n|---|---|---|${second.map(() => "---|").join("")}`);
  for (const e of ENGINES) for (const h of KINDS) {
    const got: number[][] = [[], ...second.map(() => [])];
    halves.forEach((ps, i) => { for (const p of ps) for (let k = 0; k < (h.startsWith("always") ? 1 : 30); k++) {
      const g = gamesOf(p, e, h).map(live);
      const at = (d: DuelSettings) => LENGTHS.find((n) => duelOdds(g.slice(0, n).reverse(), [], d).cross) ?? 99;
      got[0]!.push(at(D));
      const base = at(withBars(D, first));
      second.forEach((b, j) => got[j + 1]!.push(Math.min(base, at(withBars(fits[i]!, b)))));
    } });
    console.log(`| ${e} | ${h} | ${got.map((v) => [2, 4, 6].map((n) => pc(v.filter((x) => x <= n).length, v.length)).join(" / ")).join(" | ")} |`);
  }
}
